# Digital Detective — Cyber Forensics & Threat Intelligence Studio

**Digital Detective** is an end-to-end digital forensics and threat-intelligence workbench built to investigate suspicious URLs, QR code specimens ("quishing"), UPI payment fraud lures, and obfuscated network indicators—without executing malicious payloads or exposing the analyst's machine.

Instead of giving a black-box "safe or unsafe" label, Digital Detective seals every submitted artifact with a **SHA-256 cryptographic digest**, decomposes obfuscated addresses across multiple radices and encodings, correlates shared indicators across separate investigations, and produces **audit-ready PDF dossiers, Sigma/STIX 2.1 detection rules, and registrar abuse takedown briefs**.

---

## Why Digital Detective?

Modern phishing and payment-fraud campaigns rarely use plain domain names. Threat actors disguise infrastructure using:
* **Obfuscated IP representations** (32-bit decimal DWORDs, hexadecimal octets, octal leading-zero notation, mixed-radix IPs, and IPv4-mapped IPv6 literals) to slip past simple keyword filters.
* **Optical QR payloads ("Quishing")** printed on parking notices, fake KYC flyers, or tampered stickers placed over legitimate merchant QR codes.
* **IDN Punycode homographs** (`xn--...`) and `@` userinfo authority-masking lures that visually mimic trusted brands.
* **UPI collect-request intents** (`upi://pay?pa=...`) engineered to trigger unauthorized fund transfers.

Digital Detective brings **static forensic parsing, pixel-level image tampering analysis (Error Level Analysis), multi-case campaign correlation, and SOC rule generation** together inside a unified 9-stage studio.

---

## System Architecture & Tech Stack

* **Backend API:** Python 3, Starlette ASGI, Uvicorn, PyMySQL, Pillow (PIL)
* **Database:** MySQL 8.0 (`users`, `investigations`, `evidence_items`, `findings`, `risk_assessments`, `audit_logs`) enforcing strict per-user dossier isolation
* **Frontend Studio:** React 18, TypeScript, Vite, Tailwind CSS, Lucide Icons, HTML5 Canvas 3D Telemetry & Graph Engines

---

## The 9-Stage Atelier Workflow

Navigate across all nine forensic stages using the left rail or press **`Ctrl + K`** to open the Command Palette:

1. **01. Constellation (Mission Overview & Campaign Radar)** — Displays active case risk metrics (`CASE AT A GLANCE`), **One-Click Autopilot Multi-IOC Triage**, and the **Cross-Case IOC Campaign Radar** (`/api/v1/campaign-radar`) linking shared hosts and payment VPAs across investigations.
2. **02. Signal Lab (Structured Indicator Ingestion)** — Parses URLs, raw IP literals, obfuscated IP encodings, Punycode domains, and UPI payment URIs (`upi://pay?...`) statically without executing remote scripts.
3. **03. Vault (Chain-of-Custody & Binary Specimen Storage)** — Seals every text indicator and uploaded QR image specimen with a unique **SHA-256 hash** and UTC timestamp.
4. **04. Examination (Deterministic Rule Engine)** — Evaluates sealed artifacts against calibrated rules for transport security, non-standard ports, IP radix obfuscation, domain spoofing, URL shorteners, and UPI collect parameters.
5. **05. Findings (Explainable Risk Breakdown)** — Outputs a calibrated **`0–100` Risk Score** (`LOW`, `MODERATE`, `HIGH`, `CRITICAL`) with plain-English explanations for every triggered rule.
6. **06. Threat Lab (Deep Pixel Forensics & SOC Defense Exports)** — Runs **Error Level Analysis (ELA)** pixel tamper heatmaps on uploaded images, traces redirects safely in a zero-execution sandbox, maps indicators to **MITRE ATT&CK** (`T1566.002`, `T1204.001`, `T1027`, `T1656`), and exports **Sigma YAML** and **STIX 2.1 JSON** rules.
7. **07. Cyber Cinema (3D Holographic Telemetry Briefing)** — Renders a multi-scene 3D holographic case briefing with one-click **`.WEBM` video export**.
8. **08. Threat Graph (Interactive 3D IOC Topology)** — Visualizes connections between cases, sealed evidence nodes, extracted hosts, and campaigns across **3D Isometric**, **Flat Tactical**, and **Deep Orbit** camera views.
9. **09. Record (Formal Dossier PDF & Abuse Takedown Kit)** — Generates print-ready light-paper **PDF forensic dossiers** with SHA-256 chain-of-custody tables and copies pre-filled **registrar abuse / cyber-crime takedown briefs**.

---

## Supported IP & Indicator Detection Matrix

| Indicator Category | Example Input Format (RFC Test Ranges) | Forensic Detection |
| :--- | :--- | :--- |
| **Standard IPv4 & Non-Standard Port** | `http://192.0.2.44:8080/auth/login` | Raw IPv4 literal host, cleartext HTTP, elevated port |
| **Private / Internal RFC 1918 IP** | `http://192.168.1.250/admin/config` | Internal LAN / SSRF target address detection |
| **Loopback / Localhost** | `http://127.0.0.1:9000/debug/dump` | Localhost interface exposure |
| **32-Bit Decimal (DWORD) IP** | `http://3221226028/wallet-connect` | Base-10 integer IP encoding (`3221226028` = `192.0.2.44`) |
| **Hexadecimal IPv4** | `http://0xc000022c/signin` | Single 32-bit hex & dotted hex octet obfuscation |
| **Octal IPv4** | `http://0300.0000.0002.0054/kyc` | Base-8 leading-zero octet obfuscation |
| **Mixed-Radix IPv4** | `http://0xc0.0000.2.44/oauth` | Hybrid hex + octal + decimal host evasion |
| **IPv6 & IPv4-Mapped IPv6** | `http://[::ffff:192.0.2.44]/portal` | Bracketed IPv6 & dual-stack transition literal parsing |
| **IDN Punycode Homograph** | `http://xn--exmple-cua.com/claim` | Internationalized lookalike domain spoofing |
| **Authority `@` Masking** | `https://login.example.com@198.51.100.77` | Credential/userinfo host-spoofing lure |
| **UPI Collect Intent** | `upi://pay?pa=refund@examplebank&am=4999` | Extracts payee VPA, merchant name, and requested amount |

---

## Local Installation & Setup

### 1. Backend (`127.0.0.1:8000`)
```bash
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
# Configure DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME, SECRET_KEY in backend/.env
python -m uvicorn app.main:app --reload --port 8000
```

### 2. Frontend (`127.0.0.1:5173`)
```bash
cd frontend
npm install
npm run dev
```

Open **`http://127.0.0.1:5173`** in your browser, register an analyst account, and press **`Ctrl + K`** inside the studio to jump between cases and forensic stages.
