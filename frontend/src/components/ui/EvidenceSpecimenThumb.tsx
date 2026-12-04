import React, { useEffect, useState } from 'react';
import { FileText, Globe, QrCode, Image as ImageIcon } from 'lucide-react';
import type { EvidenceItem } from '../../types/forensics';

interface Props {
  item: EvidenceItem;
  onPreviewImage?: (url: string, title: string) => void;
}

export const EvidenceSpecimenThumb: React.FC<Props> = ({ item, onPreviewImage }) => {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const isVisual = ['qr_image', 'image', 'screenshot'].includes(item.evidence_type);

  useEffect(() => {
    if (!isVisual) return;
    let active = true;
    let objectUrl: string | null = null;

    const token =
      localStorage.getItem('token') ||
      localStorage.getItem('access_token') ||
      sessionStorage.getItem('token') ||
      '';

    fetch(`/api/v1/evidence/${item.id}/download`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
      .then((res) => (res.ok ? res.blob() : null))
      .then((blob) => {
        if (!active || !blob) return;
        objectUrl = URL.createObjectURL(blob);
        setBlobUrl(objectUrl);
      })
      .catch(() => {});

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [item.id, isVisual]);

  if (isVisual && blobUrl) {
    return (
      <button
        type="button"
        onClick={() => onPreviewImage?.(blobUrl, item.original_filename || 'Specimen Preview')}
        title="Click to inspect full-resolution sealed specimen"
        className="relative w-14 h-14 rounded-lg overflow-hidden border border-[#9CC9B5]/35 bg-[#0D1311] shrink-0 group cursor-pointer shadow-inner"
      >
        <img
          src={blobUrl}
          alt={item.original_filename || 'Sealed evidence'}
          className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300"
        />
        <span className="absolute bottom-0 inset-x-0 bg-[#0D1311]/85 text-[9px] font-mono-code text-[#9CC9B5] text-center py-0.5 uppercase tracking-wider">
          {item.evidence_type === 'qr_image' ? 'QR' : 'IMG'}
        </span>
      </button>
    );
  }

  if (item.evidence_type === 'url') {
    let host = 'URL';
    let proto = 'HTTP';
    try {
      const parsed = new URL(item.raw_url || '');
      host = parsed.hostname.replace(/^www\./, '').slice(0, 12);
      proto = parsed.protocol.replace(':', '').toUpperCase();
    } catch {}

    return (
      <div className="w-14 h-14 rounded-lg border border-[#9CC9B5]/25 bg-[#121916] flex flex-col items-center justify-center px-1 shrink-0 text-center">
        <span className="text-[9px] font-mono-code px-1 rounded bg-[#9CC9B5]/15 text-[#9CC9B5] font-semibold">
          {proto}
        </span>
        <Globe className="w-3.5 h-3.5 text-[#9CC9B5]/80 my-0.5" />
        <span className="text-[9px] font-mono-code text-[#C8D3CD] truncate w-full">{host}</span>
      </div>
    );
  }

  return (
    <div className="w-14 h-14 rounded-lg border border-[#9CC9B5]/25 bg-[#121916] flex flex-col items-center justify-center shrink-0">
      {item.evidence_type === 'qr_image' ? (
        <QrCode className="w-5 h-5 text-[#9CC9B5]" />
      ) : item.evidence_type === 'pdf' ? (
        <FileText className="w-5 h-5 text-[#E77B68]" />
      ) : (
        <ImageIcon className="w-5 h-5 text-[#9CC9B5]" />
      )}
      <span className="text-[9px] font-mono-code text-[#8A9A92] uppercase mt-1">
        {item.evidence_type}
      </span>
    </div>
  );
};