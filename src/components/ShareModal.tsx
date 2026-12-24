import { useState } from 'react';
import { X, Copy, Check, ExternalLink } from 'lucide-react';
import type { LinkItem, ShareChannel } from '../types';
import {
  SHARE_CHANNELS,
  buildTrackedUrl,
  buildSocialShareHref,
} from '../lib/format';

interface ShareModalProps {
  link: LinkItem;
  onClose: () => void;
  onCopy: (text: string, label: string) => void;
  onQuickLogShare: (linkId: number, channel: ShareChannel) => void;
}

export function ShareModal({
  link,
  onClose,
  onCopy,
  onQuickLogShare,
}: ShareModalProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const baseUrl = buildTrackedUrl(link.slug);

  function handleCopy(text: string, key: string, label: string) {
    onCopy(text, label);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-modal-title"
      onClick={onClose}
    >
      <div
        className="bg-white border border-slate-200 rounded-xl w-full max-w-xl max-h-[90vh] overflow-y-auto p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200">
          <div className="min-w-0">
            <h2
              id="share-modal-title"
              className="text-lg font-bold text-slate-900 truncate"
            >
              চ্যানেল-ভিত্তিক শেয়ার লিংক
            </h2>
            <p className="text-sm text-slate-600 mt-0.5 truncate">{link.title}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="বন্ধ করুন"
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-5 space-y-5">
          {/* Primary short link */}
          <div>
            <div className="text-xs font-medium text-slate-500 mb-1.5">
              মূল ট্র্যাকিং লিংক
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={baseUrl}
                aria-label="মূল ট্র্যাকিং লিংক"
                className="flex-1 h-10 px-3 rounded-lg border border-slate-200 bg-slate-50 font-mono text-xs text-slate-800"
              />
              <button
                type="button"
                onClick={() => handleCopy(baseUrl, 'base', 'মূল লিংক কপি হয়েছে')}
                className="h-10 px-4 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
              >
                {copiedKey === 'base' ? (
                  <Check className="w-4 h-4" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
                <span>{copiedKey === 'base' ? 'কপি হয়েছে' : 'কপি করুন'}</span>
              </button>
            </div>
          </div>

          {/* Per-channel URLs */}
          <div>
            <div className="text-xs font-medium text-slate-500 mb-2">
              প্রতিটি প্ল্যাটফর্মের আলাদা ট্র্যাকড লিংক (ক্লিক উৎস স্বয়ংক্রিয়ভাবে আলাদা হবে)
            </div>
            <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
              {SHARE_CHANNELS.map((ch) => {
                const trackedUrl = buildTrackedUrl(link.slug, ch.id);
                const shareHref = buildSocialShareHref(ch.id, trackedUrl, link.title);
                const isCopied = copiedKey === ch.id;

                return (
                  <div
                    key={ch.id}
                    className="p-3 flex flex-col sm:flex-row sm:items-center gap-2.5"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                        <span
                          className="w-2.5 h-2.5 rounded-sm shrink-0"
                          style={{ backgroundColor: ch.color }}
                        />
                        <span>{ch.label}</span>
                      </div>
                      <div className="font-mono text-[11px] text-slate-500 truncate mt-0.5">
                        {trackedUrl}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          handleCopy(
                            trackedUrl,
                            ch.id,
                            `${ch.label} ট্র্যাকড লিংক কপি হয়েছে`,
                          )
                        }
                        className="h-9 px-3 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                      >
                        {isCopied ? (
                          <Check className="w-3.5 h-3.5 text-teal-700" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>{isCopied ? 'কপি হয়েছে' : 'কপি'}</span>
                      </button>
                      <a
                        href={shareHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => onQuickLogShare(link.id, ch.id)}
                        className="h-9 px-3 rounded-lg text-white text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 hover:opacity-90 transition-opacity"
                        style={{ backgroundColor: ch.color }}
                      >
                        <span>শেয়ার</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <p className="text-xs text-slate-500 leading-relaxed">
            টিপস: প্রতিটি শেয়ার বোতামে ক্লিক করলে সংশ্লিষ্ট চ্যানেলের আলাদা{' '}
            <code className="font-mono text-[11px] text-slate-700">?ch=...</code>{' '}
            লিংকসহ প্ল্যাটফর্ম ওপেন হবে এবং স্বয়ংক্রিয়ভাবে একটি শেয়ার লগ সংরক্ষিত হবে।
          </p>
        </div>
      </div>
    </div>
  );
}
