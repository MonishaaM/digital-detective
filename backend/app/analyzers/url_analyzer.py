import ipaddress
import re
import socket
from urllib.parse import urlparse
import dns.resolver
import idna
import tldextract
from app.analyzers.models import AnalyzerFinding, AnalyzerOutput, ExtractedSignal

SHORTENER_DOMAINS = {
    "bit.ly", "tinyurl.com", "t.co", "goo.gl", "ow.ly", "is.gd", "buff.ly",
    "cutt.ly", "rb.gy", "shorturl.at", "tiny.cc", "rebrand.ly",
}

HIGH_RISK_TLDS = {
    "zip", "mov", "tk", "ml", "ga", "cf", "gq", "top", "xyz", "click", "link", "work", "support",
}

PHISHING_KEYWORDS = {
    "login", "signin", "verify", "secure", "account", "update", "banking",
    "wallet", "kyc", "password", "auth", "confirm", "suspend", "billing",
}

PROTECTED_BRANDS = {
    "google", "microsoft", "apple", "amazon", "paypal", "netflix", "github",
    "sbi", "hdfc", "icici", "axisbank", "npci", "uidai", "whatsapp", "instagram",
}

OFFLINE_TLD_EXTRACTOR = tldextract.TLDExtract(suffix_list_urls=())


def is_private_or_reserved_ip(host: str) -> bool:
    try:
        ip_obj = ipaddress.ip_address(host.strip("[]"))
        return (
            ip_obj.is_private
            or ip_obj.is_loopback
            or ip_obj.is_link_local
            or ip_obj.is_multicast
            or ip_obj.is_reserved
            or ip_obj.is_unspecified
        )
    except ValueError:
        return False


def _levenshtein(a: str, b: str) -> int:
    if len(a) < len(b):
        return _levenshtein(b, a)
    if not b:
        return len(a)
    prev = list(range(len(b) + 1))
    for i, ca in enumerate(a):
        curr = [i + 1]
        for j, cb in enumerate(b):
            curr.append(min(prev[j + 1] + 1, curr[j] + 1, prev[j] + (ca != cb)))
        prev = curr
    return prev[-1]


def _check_dns_records(domain: str) -> dict:
    resolver = dns.resolver.Resolver()
    resolver.lifetime = 2.5
    resolver.timeout = 2.0
    result = {"a_records": [], "mx_records": [], "resolved_private_ip": False}
    try:
        answers = resolver.resolve(domain, "A")
        for rdata in answers:
            ip_str = rdata.to_text()
            result["a_records"].append(ip_str)
            if is_private_or_reserved_ip(ip_str):
                result["resolved_private_ip"] = True
    except Exception:
        pass

    try:
        mx_answers = resolver.resolve(domain, "MX")
        for rdata in mx_answers:
            result["mx_records"].append(rdata.exchange.to_text().rstrip("."))
    except Exception:
        pass
    return result


def analyze_url(raw_url: str, evidence_id: str, perform_dns: bool = True) -> AnalyzerOutput:
    out = AnalyzerOutput(analyzer_name="url_analyzer")
    candidate = raw_url.strip()
    if "://" not in candidate:
        candidate = f"http://{candidate}"

    parsed = urlparse(candidate)
    scheme = (parsed.scheme or "").lower()
    host = (parsed.hostname or "").lower().strip(".")
    path_and_query = f"{parsed.path or ''}?{parsed.query or ''}".lower()

    out.signals.append(
        ExtractedSignal(
            signal_type="url",
            normalized_value=candidate,
            source_analyzer="url_analyzer",
            confidence=1.0,
            explanation="Normalized URL submitted for deterministic lexical and infrastructure inspection.",
        )
    )

    if scheme not in {"http", "https"}:
        out.findings.append(
            AnalyzerFinding(
                finding_code="URL_NON_HTTP_SCHEME",
                category="url_security",
                severity="high",
                title=f"Non-standard URI scheme detected ({scheme or 'empty'})",
                description=f"The target uses '{scheme}' instead of standard HTTPS/HTTP web transport.",
                detection_method="RFC 3986 URI scheme inspection",
                confidence=0.98,
                recommendation="Do not invoke custom URI handlers from untrusted sources.",
                limitations="Custom app schemes can be legitimate in trusted mobile deep-links.",
                evidence_refs=[evidence_id],
            )
        )
        return out

    if scheme == "http":
        out.findings.append(
            AnalyzerFinding(
                finding_code="URL_UNENCRYPTED_HTTP",
                category="transport_security",
                severity="medium",
                title="Unencrypted HTTP transport scheme",
                description="Traffic over plain HTTP is vulnerable to interception and credential sniffing.",
                detection_method="URI scheme check",
                confidence=1.0,
                recommendation="Verify whether an HTTPS endpoint exists and avoid entering credentials.",
                limitations="Some internal or legacy endpoints only serve HTTP.",
                evidence_refs=[evidence_id],
            )
        )

    if not host:
        out.findings.append(
            AnalyzerFinding(
                finding_code="URL_MALFORMED_HOST",
                category="url_security",
                severity="medium",
                title="Malformed URL missing valid hostname",
                description="The submitted URL could not be parsed into a valid domain or host.",
                detection_method="URL parser validation",
                confidence=1.0,
                recommendation="Inspect the raw string for obfuscation or encoding tricks.",
                limitations="Partial URL fragments lack host context.",
                evidence_refs=[evidence_id],
            )
        )
        return out

    # SSRF Protection: Block internal/loopback/private IP literals immediately
    if is_private_or_reserved_ip(host) or host in {"localhost", "ip6-localhost"}:
        out.signals.append(
            ExtractedSignal(
                signal_type="ip_address",
                normalized_value=host,
                source_analyzer="url_analyzer",
                confidence=1.0,
                explanation="Private, loopback, or reserved IP literal detected.",
            )
        )
        out.findings.append(
            AnalyzerFinding(
                finding_code="URL_PRIVATE_OR_LOOPBACK_TARGET",
                category="ssrf_and_network",
                severity="high",
                title="Private, loopback, or link-local address in URL",
                description=f"Host '{host}' points to an internal or non-routable network address (SSRF/local probing risk).",
                detection_method="RFC 1918 / RFC 4193 / Loopback IP range check",
                confidence=1.0,
                recommendation="Block external links pointing to localhost, LAN, or cloud metadata IPs (169.254.169.254).",
                limitations="Expected only when testing local development environments.",
                evidence_refs=[evidence_id],
            )
        )
        out.telemetry["ssrf_blocked"] = True
        return out

    # Public IP literal check
    try:
        ipaddress.ip_address(host.strip("[]"))
        out.signals.append(
            ExtractedSignal(
                signal_type="ip_address",
                normalized_value=host,
                source_analyzer="url_analyzer",
                confidence=1.0,
                explanation="Direct public IPv4/IPv6 host used instead of a domain name.",
            )
        )
        out.findings.append(
            AnalyzerFinding(
                finding_code="URL_RAW_IP_HOST",
                category="url_security",
                severity="high",
                title="Direct IP address used instead of domain name",
                description=f"Legitimate consumer services rarely serve login or payment pages directly from raw IP '{host}'.",
                detection_method="IP literal host detection",
                confidence=0.95,
                recommendation="Treat raw-IP URLs with high suspicion and check threat intelligence feeds.",
                limitations="Administrative consoles or temporary staging servers occasionally use raw IPs.",
                evidence_refs=[evidence_id],
            )
        )
        return out
    except ValueError:
        pass

    ext = OFFLINE_TLD_EXTRACTOR(host)
    registered_domain = f"{ext.domain}.{ext.suffix}".strip(".") if ext.suffix else host
    out.signals.append(
        ExtractedSignal(
            signal_type="domain",
            normalized_value=registered_domain,
            source_analyzer="url_analyzer",
            confidence=1.0,
            explanation="Extracted registered domain via Public Suffix List rules.",
        )
    )

    # IDN / Punycode Homograph detection
    try:
        ascii_host = idna.encode(host).decode("ascii")
    except Exception:
        ascii_host = host

    if "xn--" in ascii_host or ascii_host != host:
        out.findings.append(
            AnalyzerFinding(
                finding_code="URL_IDN_PUNYCODE_HOMOGRAPH",
                category="spoofing",
                severity="high",
                title="Internationalized Domain Name (Punycode / Homograph indicator)",
                description=f"Domain '{host}' encodes to Punycode '{ascii_host}', which can disguise lookalike Unicode characters.",
                detection_method="IDNA / Punycode xn-- label inspection",
                confidence=0.92,
                recommendation="Inspect the Punycode representation carefully to verify brand authenticity.",
                limitations="Legitimate non-Latin script domains also use IDNA Punycode.",
                evidence_refs=[evidence_id],
            )
        )

    # URL Shortener detection
    if registered_domain in SHORTENER_DOMAINS:
        out.findings.append(
            AnalyzerFinding(
                finding_code="URL_SHORTENER_OBFUSCATION",
                category="obfuscation",
                severity="medium",
                title="URL shortening service obscures final destination",
                description=f"Domain '{registered_domain}' masks the true target URL until redirection occurs.",
                detection_method="Known URL shortener domain list",
                confidence=0.99,
                recommendation="Expand the shortened link in an isolated sandbox before visiting.",
                limitations="Shorteners are also widely used in marketing and social media.",
                evidence_refs=[evidence_id],
            )
        )

    # High-risk TLD check
    if ext.suffix.lower() in HIGH_RISK_TLDS:
        out.findings.append(
            AnalyzerFinding(
                finding_code="URL_HIGH_ABUSE_TLD",
                category="domain_reputation",
                severity="medium",
                title=f"High-abuse Top-Level Domain (.{ext.suffix})",
                description=f"The '.{ext.suffix}' TLD exhibits elevated phishing and malware registration rates.",
                detection_method="TLD risk heuristic",
                confidence=0.80,
                recommendation="Correlate with domain age and TLS certificate transparency logs.",
                limitations="A TLD alone is not proof of malicious intent.",
                evidence_refs=[evidence_id],
            )
        )

    # Typosquatting / Brand impersonation check
    clean_sld = re.sub(r"[^a-z0-9]", "", ext.domain.lower())
    for brand in PROTECTED_BRANDS:
        if clean_sld == brand:
            continue
        if brand in clean_sld or _levenshtein(clean_sld, brand) == 1:
            out.findings.append(
                AnalyzerFinding(
                    finding_code="URL_BRAND_LOOKALIKE",
                    category="spoofing",
                    severity="high",
                    title=f"Potential brand impersonation / typosquatting ({brand})",
                    description=f"Domain label '{ext.domain}' closely resembles protected brand '{brand}'.",
                    detection_method="Levenshtein edit-distance & brand substring matching",
                    confidence=0.88,
                    recommendation="Verify official domain ownership before submitting credentials.",
                    limitations="Coincidental short domain names can occasionally match within edit distance 1.",
                    evidence_refs=[evidence_id],
                )
            )
            break

    # Excessive subdomains or credential keywords
    subdomain_parts = [p for p in ext.subdomain.split(".") if p]
    if len(subdomain_parts) >= 3:
        out.findings.append(
            AnalyzerFinding(
                finding_code="URL_DEEP_SUBDOMAIN_CHAIN",
                category="obfuscation",
                severity="medium",
                title="Deeply nested subdomain chain detected",
                description=f"Hostname '{host}' contains {len(subdomain_parts)} subdomain levels, often used to hide the true root domain.",
                detection_method="Subdomain depth count",
                confidence=0.85,
                recommendation="Read the domain from right to left to identify the actual registered owner.",
                limitations="Enterprise cloud infrastructure occasionally uses multi-level subdomains.",
                evidence_refs=[evidence_id],
            )
        )

    matched_kw = [kw for kw in PHISHING_KEYWORDS if kw in path_and_query or kw in ext.subdomain.lower()]
    if matched_kw:
        out.findings.append(
            AnalyzerFinding(
                finding_code="URL_CREDENTIAL_LURE_KEYWORDS",
                category="phishing_lure",
                severity="medium",
                title="Credential or account-verification keywords in URL",
                description=f"URL contains sensitive action terms: {', '.join(sorted(matched_kw)[:5])}.",
                detection_method="Lexical lure token matcher",
                confidence=0.82,
                recommendation="Confirm the domain matches the official organization before entering account details.",
                limitations="Legitimate authentication portals also contain login/verify paths.",
                evidence_refs=[evidence_id],
            )
        )

    if "@" in parsed.netloc:
        out.findings.append(
            AnalyzerFinding(
                finding_code="URL_AT_SYMBOL_AUTHORITY_TRICK",
                category="obfuscation",
                severity="high",
                title="Deceptive '@' userinfo delimiter in URL authority",
                description="Browsers ignore text before '@' in the authority section, redirecting users to the domain after '@'.",
                detection_method="RFC 3986 netloc userinfo check",
                confidence=0.98,
                recommendation="Treat URLs containing '@' in the host section as deceptive phishing links.",
                limitations="Rarely used in modern HTTP URLs.",
                evidence_refs=[evidence_id],
            )
        )

    # DNS resolution check (with SSRF DNS-rebinding guard)
    if perform_dns:
        dns_info = _check_dns_records(host)
        out.telemetry["dns"] = dns_info
        if dns_info["resolved_private_ip"]:
            out.findings.append(
                AnalyzerFinding(
                    finding_code="URL_DNS_REBINDING_PRIVATE_IP",
                    category="ssrf_and_network",
                    severity="critical",
                    title="Domain resolves to a private or loopback IP address",
                    description=f"DNS resolution for '{host}' returned an internal IP ({dns_info['a_records']}).",
                    detection_method="DNS A-record private IP inspection",
                    confidence=1.0,
                    recommendation="Block outbound connections to prevent DNS rebinding / SSRF attacks.",
                    limitations="Split-horizon corporate DNS may resolve internal hosts privately.",
                    evidence_refs=[evidence_id],
                )
            )
        elif not dns_info["a_records"]:
            out.findings.append(
                AnalyzerFinding(
                    finding_code="URL_NO_DNS_A_RECORD",
                    category="infrastructure",
                    severity="low",
                    title="Domain has no active IPv4 (A) DNS record",
                    description=f"No public IPv4 address resolved for '{host}'. It may be parked, taken down, or typoed.",
                    detection_method="DNS A-record query",
                    confidence=0.85,
                    recommendation="Check passive DNS history to see if the domain was recently suspended.",
                    limitations="IPv6-only hosts use AAAA records.",
                    evidence_refs=[evidence_id],
                )
            )
        else:
            for ip_addr in dns_info["a_records"]:
                out.signals.append(
                    ExtractedSignal(
                        signal_type="ip_address",
                        normalized_value=ip_addr,
                        source_analyzer="url_analyzer",
                        confidence=0.95,
                        explanation=f"Resolved DNS A record for {host}.",
                    )
                )

    return out