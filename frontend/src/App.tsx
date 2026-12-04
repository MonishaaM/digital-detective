import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Play,
  AlertTriangle,
  CheckCircle2,
  Globe,
  Link2,
  FileText,
  FileCode,
  ChevronDown,
  Copy,
  Check,
  List,
  Compass,
} from 'lucide-react';
import { AuthPanel } from './components/AuthPanel';
import { EvidenceVault } from './components/EvidenceVault';
import { ForensicResults } from './components/ForensicResults';
import { ThreatLabPanel } from './components/ThreatLabPanel';
import { CyberCinemaFrame } from './components/CyberCinemaFrame';
import { ThreatGraphFrame } from './components/ThreatGraphFrame';
import { TacticalCommandPalette } from './components/TacticalCommandPalette';
import { MultiCaseCampaignPanel } from './components/MultiCaseCampaignPanel';
import { PdfAndTakedownKit } from './components/PdfAndTakedownKit';
import { CyberEntrySweep } from './components/holographic/CyberEntrySweep';
import { AtelierPageTransition, AtelierFrameTransition, AtelierTextReveal } from './components/holographic/AtelierChoreography';
import { AtelierShell, ATELIER_FRAMES, type AtelierFrameId } from './components/navigation/AtelierShell';
import { playAtelierClick } from './services/atelierAcoustics';
import { CommandPalette } from './components/navigation/CommandPalette';
import { AtelierFrameArtwork } from './components/ui/AtelierFrameArtwork';
import { OpticalLensArtwork } from './components/ui/OpticalLensArtwork';
import { LandingHero } from './features/landing/LandingHero';
import { DetectiveSentinel, type SentinelState } from './scenes/detective/DetectiveSentinel';
import { ScanningRadarEnvironment } from './scenes/scanning/ScanningRadarEnvironment';
import {
  addUrlEvidence,
  createInvestigation,
  exportReport,
  fetchCaseDossier,
  fetchCurrentUser,
  fetchSystemHealth,
  getStoredToken,
  listInvestigations,
  runInvestigationAnalysis,
  setStoredToken,
} from './services/apiClient';
import type {
  CaseDossier,
  InvestigationSummary,
  SystemHealthResponse,
  UserProfile,
} from './types/forensics';

const DigitalGlobeScene = lazy(() => import('./scenes/globe/DigitalGlobeScene'));

function parseUrlAnatomy(raw: string) {
  try {
    const u = new URL(raw.trim());
    return {
      valid: true,
      scheme: u.protocol.replace(':', ''),
      host: u.hostname,
      isPunycode: u.hostname.includes('xn--'),
      path: u.pathname || '/',
      query: u.search || '(none)',
      normalized: u.toString(),
    };
  } catch {
    return { valid: false, scheme: '', host: '', isPunycode: false, path: '', query: '', normalized: '' };
  }
}

export default function App() {
  const [health, setHealth] = useState<SystemHealthResponse | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [booting, setBooting] = useState(true);
  const [showLanding, setShowLanding] = useState(true);

  const [activeFrame, setActiveFrame] = useState<AtelierFrameId>('hub');
  const [cases, setCases] = useState<InvestigationSummary[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCaseId, setSelectedCaseId] = useState<string | null>(null);
  const [dossier, setDossier] = useState<CaseDossier | null>(null);

  // Frame 01 Constellation list fallback toggle
  const [constellationListMode, setConstellationListMode] = useState(false);

  // Frame 02 URL Specimen Tray state
  const [urlSpecimen, setUrlSpecimen] = useState('');
  const [revealAnatomy, setRevealAnatomy] = useState(true);
  const [sealingUrl, setSealingUrl] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  // Frame 04 Examination state
  const [liveDns, setLiveDns] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [isIngestingInput, setIsIngestingInput] = useState(false);

  // Frame 06 Report export folio state
  const [previewStructureOpen, setPreviewStructureOpen] = useState(false);
  const [savedReport, setSavedReport] = useState<{ filename: string; sha256: string } | null>(null);
  const [copiedReportHash, setCopiedReportHash] = useState(false);

  const [paletteOpen, setPaletteOpen] = useState(false);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [bannerInfo, setBannerInfo] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (user) setPaletteOpen((prev) => !prev);
      }
      if (e.altKey && user) {
        const idx = Number(e.key) - 1;
        if (idx >= 0 && idx < ATELIER_FRAMES.length) {
          e.preventDefault();
          setActiveFrame(ATELIER_FRAMES[idx].id);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [user]);

  const refreshCases = useCallback(
    async (query = searchQuery, preferredId?: string) => {
      const items = await listInvestigations(query);
      setCases(items);
      if (preferredId) {
        setSelectedCaseId(preferredId);
      } else if (items.length > 0 && !items.some((c) => c.id === selectedCaseId)) {
        setSelectedCaseId(items[0].id);
      } else if (items.length === 0) {
        setSelectedCaseId(null);
        setDossier(null);
      }
    },
    [searchQuery, selectedCaseId]
  );

  const loadDossier = useCallback(async (caseId: string) => {
    try {
      const data = await fetchCaseDossier(caseId);
      setDossier(data);
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Unable to load investigation dossier');
    }
  }, []);

  useEffect(() => {
    const init = async () => {
      try {
        const h = await fetchSystemHealth();
        setHealth(h);
      } catch {
        // Offline handled cleanly
      }
      if (getStoredToken()) {
        try {
          const profile = await fetchCurrentUser();
          setUser(profile);
          setShowLanding(false);
          const items = await listInvestigations();
          setCases(items);
          if (items.length > 0) setSelectedCaseId(items[0].id);
        } catch {
          setStoredToken(null);
        }
      }
      setBooting(false);
    };
    void init();
  }, []);

  useEffect(() => {
    if (!user) return;
    const timer = setTimeout(() => {
      void refreshCases(searchQuery);
    }, 200);
    return () => clearTimeout(timer);
  }, [user, searchQuery, refreshCases]);

  useEffect(() => {
    if (user && selectedCaseId) {
      void loadDossier(selectedCaseId);
    }
  }, [user, selectedCaseId, loadDossier]);

  const handleAuthenticated = async (profile: UserProfile) => {
    setUser(profile);
    setShowLanding(false);
    setActiveFrame('hub');
    setBannerError(null);
    const items = await listInvestigations();
    setCases(items);
    if (items.length > 0) setSelectedCaseId(items[0].id);
  };

  const handleLogout = () => {
    setStoredToken(null);
    setUser(null);
    setCases([]);
    setSelectedCaseId(null);
    setDossier(null);
    setShowLanding(true);
  };

  const handleCreateCase = async (title: string, caseType: string) => {
    setBannerError(null);
    const created = await createInvestigation(title, caseType);
    await refreshCases(searchQuery, created.id);
    await loadDossier(created.id);
    setBannerInfo(`Opened dossier "${created.title}".`);
    setActiveFrame('vault');
  };

  const handleUrlSpecimenSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCaseId || !urlSpecimen.trim()) return;
    setSealingUrl(true);
    setBannerError(null);
    try {
      await addUrlEvidence(selectedCaseId, urlSpecimen.trim());
      setUrlSpecimen('');
      await loadDossier(selectedCaseId);
      await refreshCases(searchQuery, selectedCaseId);
      setBannerInfo('URL specimen sealed with SHA-256 hash.');
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Unable to seal URL specimen');
    } finally {
      setSealingUrl(false);
    }
  };

  const handleRunAnalysis = async () => {
    if (!selectedCaseId) return;
    setActiveFrame('scanner');
    setAnalyzing(true);
    setBannerError(null);
    setBannerInfo(null);
    try {
      await runInvestigationAnalysis(selectedCaseId, liveDns);
      await loadDossier(selectedCaseId);
      await refreshCases(searchQuery, selectedCaseId);
      setBannerInfo('Deterministic examination complete.');
      setActiveFrame('results');
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Examination failed');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleExportRecord = async (fmt: 'markdown' | 'json') => {
    if (!selectedCaseId) return;
    try {
      const rep = await exportReport(selectedCaseId, fmt);
      setSavedReport({ filename: rep.filename, sha256: rep.sha256_hex });
      const blob = new Blob([rep.content], {
        type: fmt === 'json' ? 'application/json' : 'text/markdown;charset=utf-8',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = rep.filename;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Export failed');
    }
  };

  const sentinelState: SentinelState = analyzing
    ? 'processing'
    : isIngestingInput || sealingUrl
      ? 'listening'
      : dossier?.risk_assessment
        ? 'responding'
        : 'idle';

  if (booting) {
    return (
      <div className="min-h-screen bg-[#111815] text-[#C9A96E] flex items-center justify-center font-mono-code text-xs">
        Preparing Forensic Field Atelier…
      </div>
    );
  }

  const anatomy = parseUrlAnatomy(urlSpecimen);

  return (
    <>
      <AnimatePresence mode="wait">
      {showLanding ? (
        <AtelierPageTransition key="page-landing" pageKey="page-landing" variant="landing">
          <LandingHero health={health} onStartInvestigation={() => setShowLanding(false)} />
        </AtelierPageTransition>
      ) : !user ? (
        <AtelierPageTransition key="page-auth" pageKey="page-auth" variant="auth">
          <AuthPanel health={health} onAuthenticated={(u) => void handleAuthenticated(u)} />
        </AtelierPageTransition>
      ) : (
        <AtelierPageTransition key="page-workspace" pageKey="page-workspace" variant="workspace">
      <AtelierShell
        user={user}
        cases={cases}
        selectedCaseId={selectedCaseId}
        dossier={dossier}
        activeFrame={activeFrame}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onSelectFrame={(f) => { playAtelierClick(540); setActiveFrame(f); }}
        onSelectCase={(id) => {
          setSelectedCaseId(id);
          setSavedReport(null);
          setBannerError(null);
          setBannerInfo(null);
        }}
        onCreateCase={handleCreateCase}
        onOpenPalette={() => setPaletteOpen(true)}
        onReturnLanding={() => setShowLanding(true)}
        onLogout={handleLogout}
      >
        <DetectiveSentinel
          state={sentinelState}
          dossier={dossier}
          aiExternalEnabled={health?.ai_subsystem.enabled}
        />

        {bannerError && (
          <div role="alert" className="p-3.5 rounded-xl bg-[#E77B68]/15 border border-[#E77B68]/55 text-xs text-[#F1E9D8] flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-[#E77B68] shrink-0" />
            <span>{bannerError}</span>
          </div>
        )}

        {bannerInfo && (
          <div className="p-3.5 rounded-xl bg-[#9CC9B5]/15 border border-[#9CC9B5]/50 text-xs text-[#F1E9D8] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#9CC9B5] shrink-0" />
            <span>{bannerInfo}</span>
          </div>
        )}

        {!dossier ? (
          <div className="p-10 rounded-2xl atelier-panel text-center space-y-2">
            <h2 className="font-editorial text-2xl text-[#F1E9D8]">Open an investigation dossier</h2>
            <p className="text-xs text-[#A7AEA1] max-w-md mx-auto">
              Select <strong className="text-[#C9A96E]">Case Dossier</strong> in the header to create a case or load an existing archive.
            </p>
          </div>
        ) : (
          <AnimatePresence mode="wait">
            <AtelierFrameTransition key={activeFrame} frameId={activeFrame}>
            {/* 01. CASE CONSTELLATION */}
            {activeFrame === 'hub' && (
              <motion.section
                key="hub"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.24 }}
                className="space-y-6"
              >
                <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_340px] gap-6 items-stretch">
                  <div className="min-w-0 rounded-2xl atelier-panel p-4 flex flex-col justify-between">
                    <div className="flex items-center justify-between pb-3 border-b border-[#C9A96E]/15">
                      <span className="text-[11px] font-mono-code uppercase tracking-wider text-[#C9A96E]">
                        Archive Constellation ({cases.length} Dossier{cases.length === 1 ? '' : 's'})
                      </span>
                      <button
                        type="button"
                        onClick={() => setConstellationListMode((prev) => !prev)}
                        className="inline-flex items-center gap-1.5 text-xs text-[#9CC9B5] hover:underline cursor-pointer"
                      >
                        {constellationListMode ? <Compass className="w-3.5 h-3.5" /> : <List className="w-3.5 h-3.5" />}
                        <span>{constellationListMode ? '3D Globe View' : 'Text / List View'}</span>
                      </button>
                    </div>

                    {constellationListMode ? (
                      <div className="py-4 space-y-2 max-h-[340px] overflow-y-auto">
                        {cases.map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => setSelectedCaseId(c.id)}
                            className={`w-full text-left p-3 rounded-xl border flex items-center justify-between cursor-pointer ${
                              c.id === selectedCaseId
                                ? 'bg-[#111815] border-[#9CC9B5]'
                                : 'bg-[#111815]/60 border-[#C9A96E]/20'
                            }`}
                          >
                            <span className="text-xs font-medium text-[#F1E9D8]">{c.title}</span>
                            <span className="text-[11px] font-mono-code text-[#C9A96E]">{c.risk_level || c.status}</span>
                          </button>
                        ))}
                      </div>
                    ) : (
                      <div className="relative rounded-xl overflow-hidden mt-3 bg-[#111815] border border-[#C9A96E]/20">
                        <AtelierFrameArtwork slug="evidence-constellation" alt="Intelligence Hub evidence constellation" fit="contain" aspectClass="max-h-[420px]" />
                        {/* Interactive Investigation Node Markers overlaid on Constellation */}
                        <div className="p-3 bg-[#111815]/90 border-t border-[#C9A96E]/20 flex flex-wrap items-center gap-2">
                          <span className="text-[10px] font-mono-code uppercase text-[#C9A96E]">Active Nodes:</span>
                          {cases.slice(0, 6).map((c) => (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => {
                                setSelectedCaseId(c.id);
                                setBannerInfo(`Loaded dossier "${c.title}" from constellation.`);
                              }}
                              className={`px-2.5 py-1 rounded-full text-[11px] font-mono-code border transition cursor-pointer ${
                                c.id === selectedCaseId
                                  ? 'bg-[#9CC9B5]/20 border-[#9CC9B5] text-[#9CC9B5]'
                                  : 'bg-[#1A2420] border-[#C9A96E]/30 text-[#F1E9D8] hover:border-[#C9A96E]'
                              }`}
                            >
                              ● {c.title}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Case at a Glance Folio (Sequential Beat 3 after Constellation Image) */}
                  <AtelierTextReveal order={1} className="w-full xl:w-[340px] shrink-0 rounded-2xl atelier-panel p-5 flex flex-col justify-between space-y-5">
                    <div className="space-y-3">
                      <p className="text-[11px] font-mono-code uppercase tracking-wider text-[#C9A96E]">
                        Case at a Glance
                      </p>
                      <h2 className="font-editorial text-2xl text-[#F1E9D8]">{dossier.investigation.title}</h2>
                      <p className="text-xs text-[#A7AEA1]">
                        Classification: <strong className="text-[#F1E9D8]">{dossier.investigation.case_type}</strong>
                      </p>
                    </div>

                    {/* Three Distinct Framed Editorial Metric Cards */}
                    <div className="grid grid-cols-3 gap-2.5 pt-3 border-t border-[#C9A96E]/20">
                      <div className="rounded-xl bg-[#111815]/90 border border-[#C9A96E]/20 px-3 py-2.5 min-w-0">
                        <p className="font-editorial text-2xl text-[#F1E9D8] leading-tight">{dossier.evidence.length}</p>
                        <p className="text-[10px] font-mono-code uppercase tracking-wider text-[#A7AEA1] mt-1 truncate">Artifacts</p>
                      </div>
                      <div className="rounded-xl bg-[#111815]/90 border border-[#C9A96E]/20 px-3 py-2.5 min-w-0">
                        <p className="font-editorial text-2xl text-[#F1E9D8] leading-tight">{dossier.findings.length}</p>
                        <p className="text-[10px] font-mono-code uppercase tracking-wider text-[#A7AEA1] mt-1 truncate">Findings</p>
                      </div>
                      <div className="rounded-xl bg-[#111815]/90 border border-[#9CC9B5]/30 px-3 py-2.5 min-w-0">
                        <p className="font-editorial text-2xl text-[#9CC9B5] leading-tight">
                          {dossier.risk_assessment ? dossier.risk_assessment.numeric_score : '—'}
                        </p>
                        <p className="text-[10px] font-mono-code uppercase tracking-wider text-[#A7AEA1] mt-1 truncate">Risk /100</p>
                      </div>
                    </div>

                    {/* Narrow Next-Step Strip */}
                    <AtelierTextReveal order={2} className="pt-3 border-t border-[#C9A96E]/20 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setActiveFrame('vault')}
                        className="px-3 py-1.5 rounded-lg bg-[#111815] border border-[#C9A96E]/35 hover:border-[#9CC9B5] text-xs text-[#F1E9D8] cursor-pointer"
                      >
                        Add evidence
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveFrame('scanner')}
                        className="px-3 py-1.5 rounded-lg bg-[#111815] border border-[#C9A96E]/35 hover:border-[#9CC9B5] text-xs text-[#F1E9D8] cursor-pointer"
                      >
                        Run scan
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveFrame('results')}
                        className="px-3 py-1.5 rounded-lg bg-[#111815] border border-[#C9A96E]/35 hover:border-[#9CC9B5] text-xs text-[#F1E9D8] cursor-pointer"
                      >
                        View findings
                      </button>
                    </AtelierTextReveal>
                  </AtelierTextReveal>
                </div>
              <div className="mt-6"><MultiCaseCampaignPanel onSelectCase={(id) => setSelectedCaseId(id)} onBatchTriageComplete={async (newId) => { await refreshCases(searchQuery, newId); setSelectedCaseId(newId); await loadDossier(newId); setActiveFrame('results'); }} /></div>
              </motion.section>
            )}

            {/* 02. INSPECT A SIGNAL (URL & QR SPECIMEN TRAY) */}
            {activeFrame === 'url-qr' && (
              <motion.section
                key="url-qr"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.24 }}
                className="space-y-6"
              >
                <div className="rounded-2xl atelier-panel p-6 space-y-5">
                  <AtelierFrameArtwork slug="specimen-lens" alt="Optical specimen lens inspecting URL signal" fit="contain" aspectClass="max-h-[360px]" />

                  <form onSubmit={(e) => void handleUrlSpecimenSubmit(e)} className="space-y-3">
                    <label htmlFor="url-specimen-input" className="block text-xs font-semibold text-[#F1E9D8]">
                      URL Specimen Tray
                    </label>
                    <div className="flex flex-col sm:flex-row gap-2.5">
                      <input
                        id="url-specimen-input"
                        type="text"
                        required
                        value={urlSpecimen}
                        onChange={(e) => setUrlSpecimen(e.target.value)}
                        placeholder="http://xn--paypa1-secure-login.tk/verify?session=1"
                        className="flex-1 px-4 py-3 rounded-xl bg-[#111815] border border-[#C9A96E]/35 text-xs text-[#F1E9D8] font-mono-code focus:border-[#9CC9B5] focus:outline-none"
                      />
                      {urlSpecimen && (
                        <button
                          type="button"
                          onClick={() => setUrlSpecimen('')}
                          className="px-3.5 py-3 rounded-xl bg-[#111815] border border-[#C9A96E]/25 text-xs text-[#A7AEA1] hover:text-[#F1E9D8] cursor-pointer"
                        >
                          Clear
                        </button>
                      )}
                      <button
                        type="submit"
                        disabled={sealingUrl}
                        className="px-5 py-3 rounded-xl bg-[#C9A96E] hover:bg-[#d7b87e] text-[#111815] font-semibold text-xs cursor-pointer disabled:opacity-50"
                      >
                        {sealingUrl ? 'Sealing…' : 'Add to case'}
                      </button>
                    </div>
                  </form>

                  {/* Live URL Anatomy Disclosure */}
                  <div className="pt-3 border-t border-[#C9A96E]/20 space-y-3">
                    <div className="flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => setRevealAnatomy((prev) => !prev)}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#9CC9B5] cursor-pointer"
                      >
                        <Link2 className="w-3.5 h-3.5" />
                        <span>Reveal URL anatomy</span>
                        <ChevronDown className={`w-3.5 h-3.5 transition-transform ${revealAnatomy ? 'rotate-180' : ''}`} />
                      </button>
                      <span className="text-[11px] text-[#A7AEA1]">
                        Analysis does not execute until you trigger the Examination frame.
                      </span>
                    </div>

                    {revealAnatomy && urlSpecimen.trim() && (
                      <div className="p-4 rounded-xl bg-[#111815] border border-[#C9A96E]/25 text-xs font-mono-code space-y-2">
                        {!anatomy.valid ? (
                          <p className="text-[#E77B68]">Enter a complete scheme (e.g., http:// or https://) to inspect components.</p>
                        ) : (
                          <>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 min-w-0 lg:grid-cols-4 gap-2">
                              <div>
                                <span className="text-[#A7AEA1] block text-[10px]">SCHEME</span>
                                <span className="text-[#F1E9D8]">{anatomy.scheme}</span>
                              </div>
                              <div>
                                <span className="text-[#A7AEA1] block text-[10px]">HOST</span>
                                <span className={anatomy.isPunycode ? 'text-[#E77B68]' : 'text-[#9CC9B5]'}>
                                  {anatomy.host} {anatomy.isPunycode ? '(IDNA Punycode)' : ''}
                                </span>
                              </div>
                              <div>
                                <span className="text-[#A7AEA1] block text-[10px]">PATH</span>
                                <span className="text-[#F1E9D8] break-all">{anatomy.path}</span>
                              </div>
                              <div>
                                <span className="text-[#A7AEA1] block text-[10px]">QUERY</span>
                                <span className="text-[#F1E9D8] break-all">{anatomy.query}</span>
                              </div>
                            </div>
                            <div className="pt-2 border-t border-[#C9A96E]/15 flex items-center justify-between gap-2">
                              <span className="text-[11px] text-[#A7AEA1] truncate">
                                Normalized: {anatomy.normalized}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  void navigator.clipboard?.writeText(anatomy.normalized);
                                  setCopiedUrl(true);
                                  setTimeout(() => setCopiedUrl(false), 1500);
                                }}
                                className="inline-flex items-center gap-1 text-[#C9A96E] hover:underline shrink-0 cursor-pointer"
                              >
                                {copiedUrl ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                                <span>Copy</span>
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </motion.section>
            )}

            {/* 03. EVIDENCE, SEALED (CHAIN-OF-CUSTODY VAULT) */}
            {activeFrame === 'vault' && (
              <motion.section
                key="vault"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.24 }}
                className="rounded-2xl atelier-panel p-6"
              >
                <EvidenceVault
                  investigationId={dossier.investigation.id}
                  evidence={dossier.evidence}
                  onEvidenceAdded={async () => {
                    await loadDossier(dossier.investigation.id);
                    await refreshCases(searchQuery, dossier.investigation.id);
                  }}
                  onInteractionStateChange={(active) => setIsIngestingInput(active)}
                  onError={(msg) => setBannerError(msg)}
                />
              </motion.section>
            )}

            {/* 04. THE EXAMINATION (SIX-STAGE SCANNER) */}
            {activeFrame === 'scanner' && (
              <motion.section
                key="scanner"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.24 }}
                className="rounded-2xl atelier-panel p-6 space-y-5"
              >
                {/* Separated Network Scope Control before Run Button */}
                <div className="p-4 rounded-xl bg-[#111815] border border-[#C9A96E]/25 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-[11px] font-mono-code uppercase tracking-wider text-[#C9A96E]">
                      Network Scope
                    </p>
                    <label className="inline-flex items-center gap-2 text-xs text-[#F1E9D8] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={liveDns}
                        onChange={(e) => setLiveDns(e.target.checked)}
                        className="accent-[#9CC9B5]"
                      />
                      <Globe className="w-3.5 h-3.5 text-[#9CC9B5]" />
                      <span>Perform live DNS A/MX lookup (uncheck for air-gapped examination)</span>
                    </label>
                  </div>

                  <button
                    type="button"
                    disabled={analyzing || dossier.evidence.length === 0}
                    onClick={() => void handleRunAnalysis()}
                    className="px-5 py-2.5 rounded-xl bg-[#C9A96E] hover:bg-[#d7b87e] text-[#111815] font-semibold text-xs inline-flex items-center gap-2 cursor-pointer disabled:opacity-45 self-start sm:self-auto"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>{analyzing ? 'Examining specimens…' : 'Begin examination'}</span>
                  </button>
                </div>

                <ScanningRadarEnvironment
                  isAnalyzing={analyzing}
                  isCompleted={Boolean(dossier.risk_assessment)}
                  evidenceCount={dossier.evidence.length}
                  aiExternalEnabled={Boolean(health?.ai_subsystem.enabled)}
                />
              </motion.section>
            )}

            {/* 05. SHOW YOUR WORKING (RISK & PROVENANCE) */}
            {activeFrame === 'results' && (
              <motion.section
                key="results"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.24 }}
                className="rounded-2xl atelier-panel p-6"
              >
                <ForensicResults dossier={dossier} onError={(msg) => setBannerError(msg)} />
              </motion.section>
            )}

                        {/* 06. BREAKTHROUGH THREAT LAB (HEATMAPS, REDIRECT SANDBOX & MITRE KILL-CHAIN) */}
            {activeFrame === 'threat-lab' && (
              <motion.section
                key="threat-lab"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.24 }}
              >
                <ThreatLabPanel
                  investigationId={dossier.investigation.id}
                  caseTitle={dossier.investigation.title}
                  riskScore={dossier.risk_assessment?.numeric_score ?? 0}
                  riskLevel={dossier.risk_assessment?.risk_level ?? dossier.investigation.risk_level ?? 'MODERATE'}
                />
              </motion.section>
            )}

            {/* 07. CYBER CINEMA (CASE-ADAPTIVE VIDEO & 3D ATTACK GRAPH) */}
            {activeFrame === 'cyber-cinema' && (
              <motion.section
                key="cyber-cinema"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.24 }}
              >
                <CyberCinemaFrame
                  investigationId={dossier.investigation.id}
                  caseTitle={dossier.investigation.title}
                  riskScore={dossier.risk_assessment?.numeric_score ?? 0}
                  riskLevel={dossier.risk_assessment?.risk_level ?? dossier.investigation.risk_level ?? 'MODERATE'}
                />
              </motion.section>
            )}

            {/* 08. 3D THREAT GRAPH (INTERACTIVE NODE CONSTELLATION) */}
            {activeFrame === 'threat-graph' && (
              <motion.section
                key="threat-graph"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.24 }}
              >
                <ThreatGraphFrame investigationId={dossier.investigation.id} />
              </motion.section>
            )}

            {/* 08. A RECORD THAT TRAVELS (REPORTS & AUDIT) */}
            {activeFrame === 'reports' && (
              <motion.section
                key="reports"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.24 }}
                className="space-y-6"
              >
                <div className="rounded-2xl atelier-panel p-6 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-mono-code uppercase tracking-wider text-[#C9A96E]">
                        Hash-Sealed Dossier Covers
                      </p>
                      <h2 className="font-editorial text-xl text-[#F1E9D8]">Exportable Case Records</h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPreviewStructureOpen((prev) => !prev)}
                      className="text-xs text-[#9CC9B5] hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>Preview report structure</span>
                      <ChevronDown className={`w-3.5 h-3.5 transition-transform ${previewStructureOpen ? 'rotate-180' : ''}`} />
                    </button>
                  </div>

                  {previewStructureOpen && (
                    <div className="p-4 rounded-xl bg-[#111815] border border-[#C9A96E]/25 text-xs text-[#A7AEA1] space-y-1">
                      <p className="text-[#F1E9D8] font-medium">Included Dossier Sections:</p>
                      <p>1. Case Metadata &amp; Engine Version &bull; 2. Sealed Evidence Ledger (SHA-256) &bull; 3. Risk Score Breakdown &bull; 4. Explainable Findings &amp; Remediation &bull; 5. Cross-Evidence Correlations &amp; Audit Trail</p>
                    </div>
                  )}

                  {/* Document Chronicle Plate + Two Typographic Document Covers */}
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                    <AtelierFrameArtwork slug="document-chronicle" alt="Forensic document chronicle cover" aspectClass="min-h-[220px] h-full" />
                    <div className="p-6 rounded-2xl bg-[#111815] border border-[#C9A96E]/35 atelier-card-hover flex flex-col justify-between space-y-5">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-mono-code uppercase px-2 py-0.5 rounded border border-[#C9A96E]/40 text-[#C9A96E]">
                            Editorial Dossier // .MD
                          </span>
                          <FileText className="w-4 h-4 text-[#C9A96E]" />
                        </div>
                        <h3 className="font-editorial text-2xl text-[#F1E9D8]">Forensic Narrative Report</h3>
                        <p className="text-xs text-[#A7AEA1] leading-relaxed">
                          Formatted Markdown dossier suitable for incident review boards, executive briefings, and archival documentation.
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={!dossier.risk_assessment}
                        onClick={() => void handleExportRecord('markdown')}
                        className="w-full py-2.5 rounded-xl bg-[#C9A96E] hover:bg-[#d7b87e] text-[#111815] font-semibold text-xs cursor-pointer disabled:opacity-40"
                      >
                        Export hash-sealed Markdown
                      </button>
                    </div>

                    <div className="p-6 rounded-2xl bg-[#111815] border border-[#C9A96E]/35 atelier-card-hover flex flex-col justify-between space-y-5">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-mono-code uppercase px-2 py-0.5 rounded border border-[#9CC9B5]/40 text-[#9CC9B5]">
                            Structured Ledger // .JSON
                          </span>
                          <FileCode className="w-4 h-4 text-[#9CC9B5]" />
                        </div>
                        <h3 className="font-editorial text-2xl text-[#F1E9D8]">Machine-Readable Evidence Ledger</h3>
                        <p className="text-xs text-[#A7AEA1] leading-relaxed">
                          Complete normalized signals, correlation graph edges, severity contributions, and audit trail records.
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={!dossier.risk_assessment}
                        onClick={() => void handleExportRecord('json')}
                        className="w-full py-2.5 rounded-xl bg-[#1A2420] hover:border-[#9CC9B5] border border-[#C9A96E]/45 text-[#F1E9D8] font-semibold text-xs cursor-pointer disabled:opacity-40"
                      >
                        Export hash-sealed JSON
                      </button>
                    </div>
                  </div>

                  {savedReport && (
                    <div className="p-3.5 rounded-xl bg-[#9CC9B5]/15 border border-[#9CC9B5]/50 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="text-[#F1E9D8] font-mono-code">
                        Saved: {savedReport.filename} &bull; SHA-256: {savedReport.sha256.slice(0, 18)}…
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard?.writeText(savedReport.sha256);
                          setCopiedReportHash(true);
                          setTimeout(() => setCopiedReportHash(false), 1500);
                        }}
                        className="inline-flex items-center gap-1 text-[#9CC9B5] hover:underline cursor-pointer"
                      >
                        {copiedReportHash ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>Copy hash</span>
                      </button>
                    </div>
                  )}
                </div>

                <PdfAndTakedownKit dossier={dossier} />

                  {/* Case Chronology */}
                <div className="rounded-2xl atelier-panel p-6 space-y-3">
                  <h3 className="font-editorial text-lg text-[#F1E9D8]">
                    Case Chronology ({dossier.audit_trail.length} events)
                  </h3>
                  <div className="pl-4 border-l border-[#C9A96E]/35 space-y-2 max-h-72 overflow-y-auto">
                    {dossier.audit_trail.map((ev) => (
                      <div
                        key={ev.id}
                        className="p-2.5 rounded-lg bg-[#111815] border border-[#C9A96E]/15 flex items-center justify-between gap-2 text-xs font-mono-code"
                      >
                        <span className="text-[#9CC9B5]">{ev.action}</span>
                        <span className="text-[11px] text-[#A7AEA1]">{ev.created_at}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </motion.section>
            )}
            </AtelierFrameTransition>
          </AnimatePresence>
        )}
      </AtelierShell>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        cases={cases}
        hasActiveCase={Boolean(dossier)}
        canAnalyze={Boolean(dossier && dossier.evidence.length > 0 && !analyzing)}
        hasResults={Boolean(dossier?.risk_assessment)}
        onSelectCase={(id) => setSelectedCaseId(id)}
        onRunAnalysis={() => void handleRunAnalysis()}
        onExportMarkdown={() => void handleExportRecord('markdown')}
        onExportJson={() => void handleExportRecord('json')}
        onToggleGlobeModal={() => setActiveFrame('hub')}
        onLogout={handleLogout}
      />
        </AtelierPageTransition>
      )}
      </AnimatePresence>
    </>
  );
}