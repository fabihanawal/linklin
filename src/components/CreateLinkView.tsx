import React, { useState } from 'react';
import { Copy, Check, ExternalLink, Link2, ArrowUpRight, RotateCcw } from 'lucide-react';
import type { LinkItem, ShareChannel } from '../types';
import { createLinkInFirestore } from '../lib/firestoreStore';
import {
  SHARE_CHANNELS,
  buildTrackedUrl,
  buildSocialShareHref,
} from '../lib/format';

interface CreateLinkViewProps {
  ownerUid: string;
  recentLinks: LinkItem[];
  onLinkCreated: (link: LinkItem) => void;
  onCopy: (text: string, label: string) => void;
  onQuickLogShare: (linkId: number, channel: ShareChannel) => void;
  onInspectLink: (linkId: number) => void;
}

export function CreateLinkView({
  ownerUid,
  recentLinks,
  onLinkCreated,
  onCopy,
  onQuickLogShare,
  onInspectLink,
}: CreateLinkViewProps) {
  const [title, setTitle] = useState('');
  const [destinationUrl, setDestinationUrl] = useState('');
  const [slug, setSlug] = useState('');
  const [utmSource, setUtmSource] = useState('');
  const [utmMedium, setUtmMedium] = useState('');
  const [utmCampaign, setUtmCampaign] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdLink, setCreatedLink] = useState<LinkItem | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const previewSlug = slug
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);

  function handleCopy(text: string, key: string, label: string) {
    onCopy(text, label);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!title.trim()) {
      setError('অনুগ্রহ করে লিংকের একটি সহজ শিরোনাম লিখুন।');
      return;
    }
    if (!destinationUrl.trim()) {
      setError('অনুগ্রহ করে গন্তব্য URL লিখুন।');
      return;
    }
    try {
      const parsed = new URL(destinationUrl.trim());
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        setError('শুধুমাত্র http:// বা https:// লিংক অনুমোদিত।');
        return;
      }
    } catch {
      setError('সঠিক URL ফরম্যাট দিন (যেমন: https://example.com/page)।');
      return;
    }

    setSubmitting(true);
    try {
      const created = await createLinkInFirestore(
        {
          title: title.trim(),
          destinationUrl: destinationUrl.trim(),
          slug: previewSlug || undefined,
          utmSource: utmSource.trim() || undefined,
          utmMedium: utmMedium.trim() || undefined,
          utmCampaign: utmCampaign.trim() || undefined,
        },
        ownerUid,
      );
      setCreatedLink(created);
      onLinkCreated(created);
      setTitle('');
      setDestinationUrl('');
      setSlug('');
      setUtmSource('');
      setUtmMedium('');
      setUtmCampaign('');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'লিংক তৈরি করা যায়নি। আবার চেষ্টা করুন।',
      );
    } finally {
      setSubmitting(false);
    }
  }

  const activePreviewLink = createdLink || recentLinks[0] || null;

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Form */}
        <section className="xl:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
          <div className="mb-6">
            <h2 className="text-lg font-bold text-slate-900">
              নতুন ট্র্যাকিং লিংক তৈরি করুন
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              গন্তব্য URL, কাস্টম শর্ট কোড এবং ঐচ্ছিক UTM প্যারামিটার দিয়ে রিডাইরেক্ট
              লিংক তৈরি করুন।
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label
                htmlFor="link-title"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                লিংকের শিরোনাম <span className="text-red-600">*</span>
              </label>
              <input
                id="link-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="যেমন: বৈশাখী বিশেষ অফার ক্যাম্পেইন"
                maxLength={140}
                className="w-full h-11 px-3.5 rounded-lg border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/15"
              />
            </div>

            <div>
              <label
                htmlFor="destination-url"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                গন্তব্য URL (Destination URL) <span className="text-red-600">*</span>
              </label>
              <input
                id="destination-url"
                type="url"
                value={destinationUrl}
                onChange={(e) => setDestinationUrl(e.target.value)}
                placeholder="https://example.com/your-article-or-product"
                className="w-full h-11 px-3.5 rounded-lg border border-slate-300 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/15"
              />
            </div>

            <div>
              <label
                htmlFor="custom-slug"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                কাস্টম স্লাগ / শর্ট কোড{' '}
                <span className="text-slate-400 font-normal">(ঐচ্ছিক)</span>
              </label>
              <div className="flex items-stretch rounded-lg border border-slate-300 overflow-hidden focus-within:border-teal-700 focus-within:ring-2 focus-within:ring-teal-700/15">
                <span className="px-3 bg-slate-50 border-r border-slate-200 font-mono text-xs text-slate-600 flex items-center whitespace-nowrap">
                  /r/
                </span>
                <input
                  id="custom-slug"
                  type="text"
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  placeholder="summer-offer (ফাঁকা রাখলে স্বয়ংক্রিয়ভাবে তৈরি হবে)"
                  maxLength={60}
                  className="flex-1 h-11 px-3 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
                />
              </div>
              {previewSlug && (
                <p className="mt-1.5 text-xs text-slate-500 font-mono truncate">
                  প্রিভিউ: {buildTrackedUrl(previewSlug)}
                </p>
              )}
            </div>

            {/* Optional UTM parameters */}
            <div className="pt-4 border-t border-slate-200">
              <div className="text-sm font-semibold text-slate-800 mb-3">
                UTM ট্র্যাকিং প্যারামিটার{' '}
                <span className="text-slate-400 font-normal text-xs">
                  (ঐচ্ছিক — গন্তব্য URL-এ স্বয়ংক্রিয়ভাবে যুক্ত হবে)
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label
                    htmlFor="utm-source"
                    className="block text-xs font-medium text-slate-600 mb-1"
                  >
                    utm_source
                  </label>
                  <input
                    id="utm-source"
                    type="text"
                    value={utmSource}
                    onChange={(e) => setUtmSource(e.target.value)}
                    placeholder="facebook"
                    maxLength={80}
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="utm-medium"
                    className="block text-xs font-medium text-slate-600 mb-1"
                  >
                    utm_medium
                  </label>
                  <input
                    id="utm-medium"
                    type="text"
                    value={utmMedium}
                    onChange={(e) => setUtmMedium(e.target.value)}
                    placeholder="social"
                    maxLength={80}
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="utm-campaign"
                    className="block text-xs font-medium text-slate-600 mb-1"
                  >
                    utm_campaign
                  </label>
                  <input
                    id="utm-campaign"
                    type="text"
                    value={utmCampaign}
                    onChange={(e) => setUtmCampaign(e.target.value)}
                    placeholder="eid_2026"
                    maxLength={100}
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="px-3.5 py-2.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800"
              >
                {error}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="submit"
                disabled={submitting}
                className="h-11 px-6 rounded-lg bg-teal-700 hover:bg-teal-800 disabled:bg-teal-700/60 text-white text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap transition-colors"
              >
                <Link2 className="w-4 h-4" />
                <span>
                  {submitting ? 'তৈরি হচ্ছে...' : 'ট্র্যাকিং লিংক তৈরি করুন'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setTitle('');
                  setDestinationUrl('');
                  setSlug('');
                  setUtmSource('');
                  setUtmMedium('');
                  setUtmCampaign('');
                  setError(null);
                }}
                className="h-11 px-4 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-sm font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>ফর্ম পরিষ্কার করুন</span>
              </button>
            </div>
          </form>
        </section>

        {/* Share Output & Channel Links */}
        <section className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-6">
          {activePreviewLink ? (
            <div className="space-y-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-medium text-teal-700">
                    {createdLink
                      ? 'সফলভাবে তৈরি হয়েছে'
                      : 'সর্বশেষ তৈরি লিংকের শেয়ার টুল'}
                  </div>
                  <h3 className="text-lg font-bold text-slate-900 mt-0.5 truncate">
                    {activePreviewLink.title}
                  </h3>
                  <p className="text-xs text-slate-500 font-mono truncate mt-0.5">
                    {activePreviewLink.destination_url}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onInspectLink(activePreviewLink.id)}
                  className="text-xs font-medium text-teal-700 hover:text-teal-800 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  <span>রিপোর্ট</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Base tracked URL */}
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-600">
                  মূল শর্ট লিংক
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={buildTrackedUrl(activePreviewLink.slug)}
                    aria-label="মূল শর্ট লিংক"
                    className="flex-1 h-10 px-3 rounded-lg border border-slate-200 bg-slate-50 font-mono text-xs text-slate-800"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      handleCopy(
                        buildTrackedUrl(activePreviewLink.slug),
                        `main-${activePreviewLink.id}`,
                        'শর্ট লিংক কপি হয়েছে',
                      )
                    }
                    className="h-10 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                  >
                    {copiedKey === `main-${activePreviewLink.id}` ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {copiedKey === `main-${activePreviewLink.id}`
                        ? 'কপি হয়েছে'
                        : 'কপি করুন'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Channel-specific share buttons */}
              <div className="pt-2 border-t border-slate-200">
                <div className="text-xs font-medium text-slate-600 mb-3">
                  চ্যানেল-ভিত্তিক ট্র্যাকড শেয়ার বাটন (প্রতিটি প্ল্যাটফর্মের ক্লিক
                  আলাদাভাবে গণনা হবে)
                </div>

                <div className="space-y-2.5">
                  {SHARE_CHANNELS.map((ch) => {
                    const trackedUrl = buildTrackedUrl(activePreviewLink.slug, ch.id);
                    const shareHref = buildSocialShareHref(
                      ch.id,
                      trackedUrl,
                      activePreviewLink.title,
                    );
                    const key = `${activePreviewLink.id}-${ch.id}`;

                    return (
                      <div
                        key={ch.id}
                        className="flex items-center justify-between gap-2.5 py-2.5 px-3 rounded-lg border border-slate-200 bg-slate-50/60"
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
                            ?ch={ch.id}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              handleCopy(
                                trackedUrl,
                                key,
                                `${ch.label} ট্র্যাকড লিংক কপি হয়েছে`,
                              )
                            }
                            className="h-8 px-2.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap"
                          >
                            {copiedKey === key ? (
                              <Check className="w-3.5 h-3.5 text-teal-700" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                            <span>{copiedKey === key ? 'কপি' : 'কপি'}</span>
                          </button>

                          <a
                            href={shareHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => onQuickLogShare(activePreviewLink.id, ch.id)}
                            className="h-8 px-3 rounded-md text-white text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap hover:opacity-90 transition-opacity"
                            style={{ backgroundColor: ch.color }}
                          >
                            <span>শেয়ার</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <div className="py-12 text-center space-y-2">
              <Link2 className="w-8 h-8 text-slate-300 mx-auto" />
              <h3 className="text-base font-semibold text-slate-800">
                এখনো কোনো লিংক তৈরি করা হয়নি
              </h3>
              <p className="text-sm text-slate-500 max-w-xs mx-auto">
                বাম পাশের ফর্ম পূরণ করে প্রথম ট্র্যাকিং লিংক তৈরি করলে এখানে কপি ও
                সোশ্যাল শেয়ার বাটনগুলো দেখা যাবে।
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
