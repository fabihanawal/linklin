import type { ShareChannel } from '../types';

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

export function toBnDigits(value: string | number): string {
  return String(value).replace(/\d/g, (d) => BN_DIGITS[Number(d)]);
}

const bnNumberFormatter = new Intl.NumberFormat('bn-BD');

export function formatBnNumber(value: number | null | undefined): string {
  const num = Number(value || 0);
  if (!Number.isFinite(num)) return '০';
  return bnNumberFormatter.format(Math.round(num));
}

export function formatBnDecimal(
  value: number | null | undefined,
  decimals = 2,
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '—';
  }
  return toBnDigits(value.toFixed(decimals));
}

export function formatBnPercent(
  part: number,
  total: number,
  decimals = 1,
): string {
  if (!total || total <= 0) return '০%';
  return `${toBnDigits(((part / total) * 100).toFixed(decimals))}%`;
}

export function formatBnShortDate(isoDate: string): string {
  try {
    const parts = isoDate.split('-');
    const date =
      parts.length === 3
        ? new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]))
        : new Date(isoDate);
    if (Number.isNaN(date.getTime())) return isoDate;
    return new Intl.DateTimeFormat('bn-BD', {
      day: 'numeric',
      month: 'short',
    }).format(date);
  } catch {
    return isoDate;
  }
}

export function formatBnDate(isoString: string): string {
  try {
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return isoString;
    return new Intl.DateTimeFormat('bn-BD', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(date);
  } catch {
    return isoString;
  }
}

export function formatBnDateTime(isoString: string): string {
  try {
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return isoString;
    return new Intl.DateTimeFormat('bn-BD', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  } catch {
    return isoString;
  }
}

export const PLATFORM_META: Record<
  string,
  { label: string; shortLabel: string; color: string }
> = {
  facebook: { label: 'Facebook', shortLabel: 'Facebook', color: '#2563eb' },
  x: { label: 'X (Twitter)', shortLabel: 'X', color: '#0f172a' },
  linkedin: { label: 'LinkedIn', shortLabel: 'LinkedIn', color: '#0369a1' },
  whatsapp: { label: 'WhatsApp', shortLabel: 'WhatsApp', color: '#16a34a' },
  telegram: { label: 'Telegram', shortLabel: 'Telegram', color: '#0284c7' },
  google: { label: 'Google সার্চ', shortLabel: 'Google', color: '#d97706' },
  direct: { label: 'ডাইরেক্ট / সরাসরি', shortLabel: 'ডাইরেক্ট', color: '#64748b' },
  other: { label: 'অন্যান্য রেফারার', shortLabel: 'অন্যান্য', color: '#94a3b8' },
};

export function getPlatformLabel(platform: string | null | undefined): string {
  if (!platform) return 'ডাইরেক্ট / সরাসরি';
  return PLATFORM_META[platform]?.label || platform;
}

export function getPlatformColor(platform: string | null | undefined): string {
  if (!platform) return '#64748b';
  return PLATFORM_META[platform]?.color || '#64748b';
}

export const DEVICE_LABELS: Record<string, string> = {
  mobile: 'মোবাইল',
  desktop: 'ডেস্কটপ',
  tablet: 'ট্যাবলেট',
};

export function getDeviceLabel(deviceType: string): string {
  return DEVICE_LABELS[deviceType] || deviceType;
}

export const SHARE_SOURCE_LABELS: Record<string, string> = {
  manual: 'ম্যানুয়াল লগ',
  webhook: 'ওয়েবহুক',
  api: 'API কল',
};

export function getShareSourceLabel(source: string): string {
  return SHARE_SOURCE_LABELS[source] || source;
}

export const SHARE_CHANNELS: Array<{
  id: ShareChannel;
  label: string;
  color: string;
}> = [
  { id: 'facebook', label: 'Facebook', color: '#2563eb' },
  { id: 'x', label: 'X (Twitter)', color: '#0f172a' },
  { id: 'linkedin', label: 'LinkedIn', color: '#0369a1' },
  { id: 'whatsapp', label: 'WhatsApp', color: '#16a34a' },
  { id: 'telegram', label: 'Telegram', color: '#0284c7' },
];

export function buildTrackedUrl(slug: string, channel?: ShareChannel): string {
  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'http://localhost:3000';
  const base = `${origin}/r/${encodeURIComponent(slug)}`;
  return channel ? `${base}?ch=${channel}` : base;
}

export function buildSocialShareHref(
  channel: ShareChannel,
  trackedUrl: string,
  title: string,
): string {
  const encodedUrl = encodeURIComponent(trackedUrl);
  const encodedText = encodeURIComponent(title);
  switch (channel) {
    case 'facebook':
      return `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`;
    case 'x':
      return `https://twitter.com/intent/tweet?url=${encodedUrl}&text=${encodedText}`;
    case 'linkedin':
      return `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`;
    case 'whatsapp':
      return `https://wa.me/?text=${encodeURIComponent(`${title} ${trackedUrl}`)}`;
    case 'telegram':
      return `https://t.me/share/url?url=${encodedUrl}&text=${encodedText}`;
  }
}

export function truncateHash(hash: string): string {
  if (!hash || hash.length <= 10) return hash;
  return `${hash.slice(0, 6)}…${hash.slice(-4)}`;
}
