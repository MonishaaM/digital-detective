import { describe, expect, it, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { getStoredToken, setStoredToken } from '../src/services/apiClient';
import { DetectiveSentinel } from '../src/scenes/detective/DetectiveSentinel';
import { ScanningRadarEnvironment } from '../src/scenes/scanning/ScanningRadarEnvironment';
import { ForensicResults } from '../src/components/ForensicResults';
import type { CaseDossier } from '../src/types/forensics';

const memoryStorage = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', {
  value: {
    getItem: (k: string) => memoryStorage.get(k) ?? null,
    setItem: (k: string, v: string) => {
      memoryStorage.set(k, String(v));
    },
    removeItem: (k: string) => {
      memoryStorage.delete(k);
    },
    clear: () => {
      memoryStorage.clear();
    },
  },
  configurable: true,
});

describe('API Client Token Storage', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('persists and clears JWT access tokens cleanly', () => {
    expect(getStoredToken()).toBeNull();
    setStoredToken('eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.test');
    expect(getStoredToken()).toBe('eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.test');
    setStoredToken(null);
    expect(getStoredToken()).toBeNull();
  });
});

describe('DetectiveSentinel & 6-Stage Scanning Radar', () => {
  it('renders deterministic guide mode when external AI is disabled', () => {
    render(<DetectiveSentinel state="idle" aiExternalEnabled={false} />);
    expect(screen.getByText(/STANDBY \/\/ OBSERVING/i)).toBeTruthy();
    expect(screen.getByText(/Deterministic Guide Mode/i)).toBeTruthy();
  });

  it('marks optional AI stage as skipped when AI is disabled in ScanningRadarEnvironment', () => {
    render(
      <ScanningRadarEnvironment
        isAnalyzing={false}
        isCompleted={true}
        evidenceCount={2}
        aiExternalEnabled={false}
      />
    );
    expect(screen.getByText(/6-Stage Forensic Analysis Telemetry/i)).toBeTruthy();
    expect(screen.getByText(/Optional AI Skipped \(Rule Engine Active\)/i)).toBeTruthy();
  });
});

describe('ForensicResults Radial Risk & Opt-In AI Consent Gate', () => {
  const sampleDossier: CaseDossier = {
    generated_at: '2026-11-27T12:00:00Z',
    platform: 'AI Digital Detective',
    investigation: {
      id: 'inv-1234',
      user_id: 'user-1',
      title: 'Phishing Lure Case',
      case_type: 'multi_evidence',
      status: 'completed',
      current_stage: 'risk_assessed',
      created_at: '2026-11-27T11:55:00Z',
      updated_at: '2026-11-27T12:00:00Z',
      numeric_score: 85,
      risk_level: 'CRITICAL',
    },
    risk_assessment: {
      id: 'risk-1',
      engine_version: '1.0.0-deterministic',
      numeric_score: 85,
      risk_level: 'CRITICAL',
      score_breakdown_json: {
        engine_version: '1.0.0-deterministic',
        severity_counts: { critical: 1, high: 1, medium: 0, low: 0, info: 0 },
        raw_finding_points: 77,
        cross_evidence_correlations: 1,
        correlation_bonus_points: 8,
        capped_total_score: 85,
        contributions: [
          {
            finding_code: 'PDF_EMBEDDED_JAVASCRIPT',
            severity: 'critical',
            title: 'Embedded JavaScript Detected',
            confidence: 0.98,
            points_added: 40,
          },
        ],
      },
      calculated_at: '2026-11-27T12:00:00Z',
    },
    evidence: [],
    signals: [],
    correlations: [],
    findings: [
      {
        id: 'find-1',
        finding_code: 'PDF_EMBEDDED_JAVASCRIPT',
        category: 'document_malware',
        severity: 'critical',
        title: 'Embedded JavaScript Detected',
        description: 'Active /JavaScript dictionary found in PDF catalog.',
        evidence_refs_json: [],
        detection_method: 'PDF stream keyword scanner',
        confidence: 0.98,
        recommendation: 'Quarantine PDF and block sender.',
        limitations: 'Static stream inspection only.',
        created_at: '2026-11-27T12:00:00Z',
      },
    ],
    audit_trail: [],
  };

  it('displays deterministic risk score and keeps Generate Briefing disabled without consent', () => {
    render(<ForensicResults dossier={sampleDossier} onError={() => {}} />);
    expect(screen.getByText('85')).toBeTruthy();
    expect(screen.getByText(/CRITICAL THREAT/i)).toBeTruthy();
    const briefBtn = screen.getByRole('button', { name: /Generate Briefing/i }) as HTMLButtonElement;
    expect(briefBtn.disabled).toBe(true);
  });
});