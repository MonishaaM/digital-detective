import axios, { AxiosError } from 'axios';
import type {
  AuthResponse,
  CaseDossier,
  EvidenceItem,
  InvestigationSummary,
  SystemHealthResponse,
  UserProfile,
} from '../types/forensics';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1';
const TOKEN_KEY = 'dd_access_token';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export const http = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
});

http.interceptors.request.use((config) => {
  const token = getStoredToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

function extractApiError(err: unknown): Error {
  if (err instanceof AxiosError) {
    const detail = err.response?.data?.detail;
    if (typeof detail === 'string' && detail.trim()) {
      return new Error(detail);
    }
    if (err.message) {
      return new Error(err.message);
    }
  }
  return err instanceof Error ? err : new Error('Unexpected network error');
}

export async function fetchSystemHealth(): Promise<SystemHealthResponse> {
  try {
    const { data } = await http.get<SystemHealthResponse>('/health');
    return data;
  } catch (err) {
    throw extractApiError(err);
  }
}

export async function registerUser(email: string, username: string, password: string): Promise<AuthResponse> {
  try {
    const { data } = await http.post<AuthResponse>('/auth/register', { email, username, password });
    setStoredToken(data.access_token);
    return data;
  } catch (err) {
    throw extractApiError(err);
  }
}

export async function loginUser(email: string, password: string): Promise<AuthResponse> {
  try {
    const { data } = await http.post<AuthResponse>('/auth/login', { email, password });
    setStoredToken(data.access_token);
    return data;
  } catch (err) {
    throw extractApiError(err);
  }
}

export async function fetchCurrentUser(): Promise<UserProfile> {
  try {
    const { data } = await http.get<UserProfile>('/auth/me');
    return data;
  } catch (err) {
    throw extractApiError(err);
  }
}

export async function listInvestigations(search = ''): Promise<InvestigationSummary[]> {
  try {
    const { data } = await http.get<{ items: InvestigationSummary[] }>('/investigations', {
      params: search.trim() ? { q: search.trim() } : undefined,
    });
    return data.items;
  } catch (err) {
    throw extractApiError(err);
  }
}

export async function createInvestigation(title: string, caseType: string): Promise<InvestigationSummary> {
  try {
    const { data } = await http.post<InvestigationSummary>('/investigations', {
      title,
      case_type: caseType,
    });
    return data;
  } catch (err) {
    throw extractApiError(err);
  }
}

export async function addUrlEvidence(investigationId: string, url: string): Promise<EvidenceItem> {
  try {
    const { data } = await http.post<EvidenceItem>(`/investigations/${investigationId}/evidence/url`, { url });
    return data;
  } catch (err) {
    throw extractApiError(err);
  }
}

export async function uploadFileEvidence(
  investigationId: string,
  evidenceType: string,
  file: File,
  onProgress?: (percent: number) => void
): Promise<EvidenceItem> {
  try {
    const formData = new FormData();
    formData.append('evidence_type', evidenceType);
    formData.append('file', file);
    const { data } = await http.post<EvidenceItem>(
      `/investigations/${investigationId}/evidence/upload`,
      formData,
      {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (evt) => {
          if (onProgress && evt.total) {
            onProgress(Math.round((evt.loaded * 100) / evt.total));
          }
        },
      }
    );
    return data;
  } catch (err) {
    throw extractApiError(err);
  }
}

export async function verifyEvidenceIntegrity(
  evidenceId: string
): Promise<{ evidence_id: string; intact: boolean; expected_sha256: string; actual_sha256: string }> {
  try {
    const { data } = await http.get(`/evidence/${evidenceId}/verify`);
    return data;
  } catch (err) {
    throw extractApiError(err);
  }
}

export async function downloadOriginalEvidence(evidenceId: string, filename: string): Promise<void> {
  try {
    const response = await http.get<Blob>(`/evidence/${evidenceId}/download`, {
      responseType: 'blob',
    });
    const url = URL.createObjectURL(response.data);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename || `evidence_${evidenceId.slice(0, 8)}`;
    link.click();
    URL.revokeObjectURL(url);
  } catch (err) {
    throw extractApiError(err);
  }
}

export async function runInvestigationAnalysis(investigationId: string, liveDns = true): Promise<unknown> {
  try {
    const { data } = await http.post(`/investigations/${investigationId}/analyze`, null, {
      params: { live_dns: liveDns },
    });
    return data;
  } catch (err) {
    throw extractApiError(err);
  }
}

export async function fetchCaseDossier(investigationId: string): Promise<CaseDossier> {
  try {
    const { data } = await http.get<CaseDossier>(`/investigations/${investigationId}/results`);
    return data;
  } catch (err) {
    throw extractApiError(err);
  }
}

export async function exportReport(
  investigationId: string,
  format: 'markdown' | 'json'
): Promise<{ report_id: string; filename: string; sha256_hex: string; content: string }> {
  try {
    const { data } = await http.get(`/investigations/${investigationId}/report`, {
      params: { format },
    });
    return data;
  } catch (err) {
    throw extractApiError(err);
  }
}

export async function generateCaseNarrative(
  investigationId: string,
  userConsented: boolean
): Promise<{
  id: string;
  provider: string;
  model_name: string;
  sanitized_prompt_hash: string;
  explanation_text: string;
}> {
  try {
    const { data } = await http.post(`/investigations/${investigationId}/explain`, {
      user_consented: userConsented,
    });
    return data;
  } catch (err) {
    throw extractApiError(err);
  }
}

export async function deleteEvidence(evidenceId: string): Promise<{ status: string; id: string }> {
  const { data } = await http.delete<{ status: string; id: string }>(`/evidence/${evidenceId}`);
  return data;
}