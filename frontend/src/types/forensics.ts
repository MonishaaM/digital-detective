export interface SystemHealthResponse {
  status: string;
  service: string;
  environment: string;
  timestamp: string;
  database: {
    connected: boolean;
    engine: string;
    detail: string;
  };
  ai_subsystem: {
    enabled: boolean;
    provider: string;
    mode: string;
  };
}

export interface UserProfile {
  id: string;
  email: string;
  username: string;
  is_active?: boolean;
  created_at?: string | null;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: UserProfile;
}

export interface InvestigationSummary {
  id: string;
  user_id: string;
  title: string;
  case_type: string;
  status: string;
  current_stage: string;
  created_at: string;
  updated_at: string;
  numeric_score?: number | null;
  risk_level?: 'LOW' | 'MODERATE' | 'HIGH' | 'CRITICAL' | null;
}

export interface EvidenceItem {
  id: string;
  investigation_id: string;
  evidence_type: 'url' | 'qr_image' | 'image' | 'screenshot' | 'pdf';
  original_filename: string | null;
  stored_rel_path: string | null;
  mime_type: string | null;
  byte_size: number;
  raw_url: string | null;
  sha256_hex: string;
  verified_at: string;
  uploaded_at: string;
}

export interface ExtractedSignal {
  id: string;
  evidence_id: string | null;
  signal_type: string;
  normalized_value: string;
  source_analyzer: string;
  confidence: number;
  explanation: string;
  created_at: string;
}

export interface SignalCorrelation {
  id: string;
  source_signal_id: string;
  target_signal_id: string;
  relation_type: string;
  shared_indicator: string;
  explanation: string;
  created_at: string;
}

export interface ForensicFinding {
  id: string;
  finding_code: string;
  category: string;
  severity: 'info' | 'low' | 'medium' | 'high' | 'critical';
  title: string;
  description: string;
  evidence_refs_json: string[];
  detection_method: string;
  confidence: number;
  recommendation: string;
  limitations: string;
  created_at: string;
}

export interface RiskAssessment {
  id: string;
  engine_version: string;
  numeric_score: number;
  risk_level: 'LOW' | 'MODERATE' | 'HIGH' | 'CRITICAL';
  score_breakdown_json: {
    engine_version: string;
    severity_counts: Record<string, number>;
    raw_finding_points: number;
    cross_evidence_correlations: number;
    correlation_bonus_points: number;
    capped_total_score: number;
    contributions: Array<{
      finding_code: string;
      severity: string;
      title: string;
      confidence: number;
      points_added: number;
    }>;
  };
  calculated_at: string;
}

export interface AuditEvent {
  id: number;
  action: string;
  resource_type: string;
  resource_id: string | null;
  ip_address: string | null;
  details_json: Record<string, unknown> | null;
  created_at: string;
}

export interface CaseDossier {
  generated_at: string;
  platform: string;
  investigation: InvestigationSummary;
  risk_assessment: RiskAssessment | null;
  evidence: EvidenceItem[];
  signals: ExtractedSignal[];
  correlations: SignalCorrelation[];
  findings: ForensicFinding[];
  audit_trail: AuditEvent[];
}