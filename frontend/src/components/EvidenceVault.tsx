import { useState, type DragEvent, type FormEvent } from 'react';
import {
  FileText,
  Image as ImageIcon,
  QrCode,
  Link2,
  Download, Trash2,
  Check,
  Copy,
  FolderPlus,
} from 'lucide-react';
import {
  addUrlEvidence,
  downloadOriginalEvidence,
  uploadFileEvidence,
  verifyEvidenceIntegrity, deleteEvidence,
} from '../services/apiClient';
import { AtelierFrameArtwork } from './ui/AtelierFrameArtwork';
import { EvidenceSpecimenThumb } from './ui/EvidenceSpecimenThumb';
import type { EvidenceItem } from '../types/forensics';

interface Props {
  investigationId: string;
  evidence: EvidenceItem[];
  onEvidenceAdded: () => Promise<void>;
  onInteractionStateChange?: (active: boolean) => void;
  onError: (msg: string) => void;
}

export function EvidenceVault({
  investigationId,
  evidence,
  onEvidenceAdded,
  onInteractionStateChange,
  onError,
}: Props) {
  const [urlInput, setUrlInput] = useState('');
  const [addingUrl, setAddingUrl] = useState(false);

  const [evidenceType, setEvidenceType] = useState<'screenshot' | 'pdf' | 'qr_image' | 'image'>('screenshot');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadPercent, setUploadPercent] = useState<number>(0);

  const [verifiedMap, setVerifiedMap] = useState<Record<string, boolean>>({});
  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const [expandedHashId, setExpandedHashId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const inferTypeFromFile = (file: File) => {
    const name = file.name.toLowerCase();
    if (name.endsWith('.pdf') || file.type === 'application/pdf') {
      setEvidenceType('pdf');
    } else if (name.includes('qr')) {
      setEvidenceType('qr_image');
    } else {
      setEvidenceType('screenshot');
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) {
      setSelectedFile(dropped);
      inferTypeFromFile(dropped);
      onInteractionStateChange?.(true);
    }
  };

  const handleFileUpload = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedFile) return;
    setUploading(true);
    setUploadPercent(0);
    try {
      await uploadFileEvidence(investigationId, evidenceType, selectedFile, (pct) => setUploadPercent(pct));
      setSelectedFile(null);
      await onEvidenceAdded();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Artifact upload rejected');
    } finally {
      setUploading(false);
      setUploadPercent(0);
      onInteractionStateChange?.(false);
    }
  };

  const handleAddUrl = async (e: FormEvent) => {
    e.preventDefault();
    if (!urlInput.trim()) return;
    setAddingUrl(true);
    try {
      await addUrlEvidence(investigationId, urlInput.trim());
      setUrlInput('');
      await onEvidenceAdded();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to seal URL specimen');
    } finally {
      setAddingUrl(false);
      onInteractionStateChange?.(false);
    }
  };

  const handleVerifyHash = async (evId: string) => {
    setVerifyingId(evId);
    try {
      const res = await verifyEvidenceIntegrity(evId);
      setVerifiedMap((prev) => ({ ...prev, [evId]: res.intact }));
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Integrity verification failed');
    } finally {
      setVerifyingId(null);
    }
  };

  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [previewSpecimen, setPreviewSpecimen] = useState<{ url: string; title: string } | null>(null);

  const handleDeleteEvidence = async (evId: string) => {
    setDeletingId(evId);
    try {
      await deleteEvidence(evId);
      await onEvidenceAdded();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to delete evidence item');
    } finally {
      setDeletingId(null);
    }
  };

  const ringCirc = 2 * Math.PI * 36;
  const ringOffset = ringCirc - (uploadPercent / 100) * ringCirc;

  return (
    <div className="space-y-6">
      {/* Recessed Archival Drop Tray + Sealed Archival Tray Artwork */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
      <form onSubmit={(e) => void handleFileUpload(e)} className="lg:col-span-8">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={handleDrop}
          className={`rounded-2xl p-6 border transition flex flex-col lg:flex-row items-center justify-between gap-6 ${
            dragActive
              ? 'bg-[#1E2B26] border-[#9CC9B5]'
              : 'bg-[#141D19] border-[#C9A96E]/40 shadow-[inset_0_2px_18px_rgba(0,0,0,0.65)]'
          }`}
        >
          <div className="flex-1 space-y-3 w-full">
            <div className="flex items-center gap-2.5">
              <FolderPlus className="w-5 h-5 text-[#C9A96E]" />
              <h3 className="font-editorial text-xl text-[#F1E9D8]">
                Drop evidence or choose files
              </h3>
            </div>
            <p className="text-xs text-[#A7AEA1]">
              Supports PNG, JPEG, WebP, GIF screenshots, QR images, and PDF forensic containers (max 25 MB).
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <label className="px-4 py-2 rounded-lg bg-[#1A2420] hover:border-[#C9A96E] border border-[#C9A96E]/40 text-xs font-mono-code uppercase tracking-wider text-[#F1E9D8] cursor-pointer">
                <span>{selectedFile ? selectedFile.name : 'Choose Files'}</span>
                <input
                  type="file"
                  accept=".png,.jpg,.jpeg,.webp,.gif,.pdf"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0] || null;
                    setSelectedFile(f);
                    if (f) {
                      inferTypeFromFile(f);
                      onInteractionStateChange?.(true);
                    }
                  }}
                />
              </label>

              <select
                value={evidenceType}
                onChange={(e) => setEvidenceType(e.target.value as typeof evidenceType)}
                className="px-3 py-2 rounded-lg bg-[#111815] border border-[#C9A96E]/25 text-xs text-[#F1E9D8]"
              >
                <option value="screenshot">Screenshot</option>
                <option value="pdf">PDF Document</option>
                <option value="qr_image">QR Code Image</option>
                <option value="image">General Image</option>
              </select>

              {selectedFile && (
                <button
                  type="submit"
                  disabled={uploading}
                  className="px-4 py-2 rounded-lg bg-[#C9A96E] hover:bg-[#d7b87e] text-[#111815] font-semibold text-xs cursor-pointer disabled:opacity-50"
                >
                  {uploading ? `Sealing ${uploadPercent}%…` : 'Seal in Vault'}
                </button>
              )}
            </div>
          </div>

          {/* Right-Mounted Brass Optical Lens Aperture */}
          <div className="relative w-24 h-24 shrink-0 flex items-center justify-center rounded-full bg-[#111815] border-2 border-[#C9A96E]/60 shadow-[inset_0_0_24px_rgba(201,169,110,0.22)]">
            <svg viewBox="0 0 88 88" className="w-24 h-24 -rotate-90">
              <circle cx="44" cy="44" r="36" stroke="#C9A96E" strokeOpacity="0.25" strokeWidth="2" fill="none" />
              {uploading && (
                <circle
                  cx="44"
                  cy="44"
                  r="36"
                  stroke="#9CC9B5"
                  strokeWidth="3"
                  fill="none"
                  strokeDasharray={ringCirc}
                  strokeDashoffset={ringOffset}
                />
              )}
            </svg>
            <div className="absolute inset-4 rounded-full border border-[#C9A96E]/35 bg-[radial-gradient(circle_at_35%_35%,rgba(201,169,110,0.32),rgba(17,24,21,0.95))] flex items-center justify-center">
              <span className="font-mono-code text-[10px] text-[#F1E9D8]">
                {uploading ? `${uploadPercent}%` : 'SHA-256'}
              </span>
            </div>
          </div>
        </div>
      </form>
      <div className="lg:col-span-4">
        <AtelierFrameArtwork slug="sealed-archival-tray" alt="Sealed archival evidence tray" aspectClass="h-full min-h-[175px]" />
      </div>
      </div>

      {/* Inline URL Specimen Strip */}
      <form
        onSubmit={(e) => void handleAddUrl(e)}
        className="px-4 py-3 rounded-xl bg-[#111815] border border-[#C9A96E]/25 flex flex-col sm:flex-row items-center gap-3"
      >
        <span className="text-[11px] font-mono-code uppercase text-[#C9A96E] shrink-0">
          URL Specimen:
        </span>
        <input
          type="text"
          required
          value={urlInput}
          onChange={(e) => setUrlInput(e.target.value)}
          placeholder="https://suspicious-link.example/redirect"
          className="flex-1 w-full px-3 py-1.5 rounded-lg bg-[#1A2420] border border-[#C9A96E]/20 text-xs text-[#F1E9D8] font-mono-code focus:border-[#9CC9B5] focus:outline-none"
        />
        <button
          type="submit"
          disabled={addingUrl}
          className="px-3.5 py-1.5 rounded-lg bg-[#1A2420] hover:border-[#9CC9B5] border border-[#C9A96E]/35 text-xs font-medium text-[#F1E9D8] cursor-pointer shrink-0"
        >
          {addingUrl ? 'Sealing…' : 'Seal URL'}
        </button>
      </form>

      {/* EVIDENCE LEDGER (Matches Reference 3 Row Layout) */}
      <div className="space-y-2.5">
        <p className="text-[11px] font-mono-code uppercase tracking-[0.18em] text-[#C9A96E]">
          Evidence Ledger ({evidence.length} {evidence.length === 1 ? 'file' : 'files'})
        </p>

        {evidence.length === 0 ? (
          <div className="p-6 rounded-xl bg-[#111815] border border-[#C9A96E]/15 text-xs text-[#A7AEA1]">
            No specimens sealed in this dossier yet. Drop a file or seal a URL above to begin.
          </div>
        ) : (
          <div className="rounded-2xl bg-[#141C19] border border-[#C9A96E]/25 divide-y divide-[#C9A96E]/15">
            {evidence.map((ev) => {
              const intact = verifiedMap[ev.id];
              const isExpanded = expandedHashId === ev.id;
              return (
                <div
                  key={ev.id}
                  className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-[#1A2420]/55 transition"
                >
                  {/* Thumbnail Badge + Filename & Hash */}
                  <div className="flex items-center gap-3.5 min-w-0">
                    <EvidenceSpecimenThumb item={ev} onPreviewImage={(url, title) => setPreviewSpecimen({ url, title })} />

                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#F1E9D8] truncate">
                        {ev.raw_url || ev.original_filename}
                      </p>
                      <div className="flex items-center gap-2 text-[11px] font-mono-code text-[#A7AEA1] mt-0.5">
                        <button
                          type="button"
                          onClick={() => setExpandedHashId(isExpanded ? null : ev.id)}
                          className="hover:text-[#F1E9D8] break-all text-left cursor-pointer"
                        >
                          {isExpanded ? ev.sha256_hex : `${ev.sha256_hex.slice(0, 8)}…${ev.sha256_hex.slice(-4)}`} SHA-256
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            void navigator.clipboard?.writeText(ev.sha256_hex);
                            setCopiedId(ev.id);
                            setTimeout(() => setCopiedId(null), 1500);
                          }}
                          className="text-[#C9A96E] hover:underline cursor-pointer"
                          title="Copy SHA-256"
                        >
                          {copiedId === ev.id ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Timestamp + Custody Seal + Verified Stamp */}
                  <div className="flex flex-wrap items-center gap-4 shrink-0">
                    <span className="text-[11px] font-mono-code text-[#A7AEA1]">
                      {(ev as { uploaded_at?: string; created_at?: string }).uploaded_at || (ev as { created_at?: string }).created_at || 'SEALED'}
                    </span>

                    <span className="text-[10px] font-mono-code uppercase tracking-widest text-[#C9A96E]">
                      Custody Seal
                    </span>

                    {ev.stored_rel_path && (
                      <button
                        type="button"
                        onClick={() => void downloadOriginalEvidence(ev.id, ev.original_filename || 'artifact')}
                        className="p-1.5 rounded-lg bg-[#1A2420] border border-[#C9A96E]/25 text-[#F1E9D8] hover:border-[#C9A96E] cursor-pointer"
                        title="Download Original"
                      >
                        <Download className="w-3.5 h-3.5 text-[#C9A96E]" />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => void handleVerifyHash(ev.id)}
                      disabled={verifyingId === ev.id}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer border transition ${
                        intact === true
                          ? 'bg-[#9CC9B5] text-[#111815] border-[#9CC9B5] font-semibold'
                          : 'bg-[#1A2420] text-[#9CC9B5] border-[#9CC9B5]/40 hover:bg-[#9CC9B5]/15'
                      }`}
                    >
                      {verifyingId === ev.id ? 'Checking…' : intact === true ? '✓ Verified' : 'Verify Seal'}
                    </button>
                    <button
                      type="button"
                      disabled={deletingId === ev.id}
                      onClick={() => void handleDeleteEvidence(ev.id)}
                      title="Delete specimen from vault"
                      className="px-2.5 py-1.5 rounded-lg bg-[#1A2420] hover:bg-[#E77B68]/15 border border-[#E77B68]/40 text-[#E77B68] text-xs font-medium inline-flex items-center gap-1 transition cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{deletingId === ev.id ? 'Removing…' : 'Delete'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {previewSpecimen && (
        <div
          onClick={() => setPreviewSpecimen(null)}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-6"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-2xl w-full rounded-2xl border border-[#9CC9B5]/35 bg-[#111815] p-4 shadow-2xl space-y-3"
          >
            <div className="flex items-center justify-between border-b border-[#9CC9B5]/15 pb-2">
              <span className="text-xs font-mono-code text-[#9CC9B5] truncate">
                SEALED SPECIMEN // {previewSpecimen.title}
              </span>
              <button
                type="button"
                onClick={() => setPreviewSpecimen(null)}
                className="px-2.5 py-1 rounded-md text-xs font-mono-code bg-[#1A2420] text-[#E6ECE8] hover:bg-[#9CC9B5]/20 cursor-pointer"
              >
                Close [ESC]
              </button>
            </div>
            <div className="max-h-[70vh] overflow-auto flex items-center justify-center bg-[#0B100E] rounded-xl p-3">
              <img
                src={previewSpecimen.url}
                alt={previewSpecimen.title}
                className="max-h-[64vh] w-auto object-contain rounded-lg"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}