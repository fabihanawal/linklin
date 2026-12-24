import React, { useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { Info, Plus, Trash2, Copy, Check, ShieldCheck } from 'lucide-react';
import type {
  AnalyticsOverview,
  LinkItem,
  ShareEventItem,
  ShareChannel,
} from '../types';
import {
  logShareEventInFirestore,
  deleteShareEventInFirestore,
} from '../lib/firestoreStore';
import {
  formatBnNumber,
  formatBnDecimal,
  formatBnDateTime,
  getPlatformLabel,
  getShareSourceLabel,
  SHARE_CHANNELS,
  toBnDigits,
} from '../lib/format';

interface ShareReportViewProps {
  ownerUid: string;
  analytics: AnalyticsOverview | null;
  links: LinkItem[];
  shareEvents: ShareEventItem[];
  onRefresh: () => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
  onCopy: (text: string, label: string) => void;
}

export function ShareReportView({
  ownerUid,
  analytics,
  links,
  shareEvents,
  onRefresh,
  onNotify,
  onCopy,
}: ShareReportViewProps) {
  const [linkSlug, setLinkSlug] = useState<string>(links[0]?.slug || '');
  const [channel, setChannel] = useState<ShareChannel | 'other'>('facebook');
  const [source, setSource] = useState<'manual' | 'api' | 'webhook'>('manual');
  const [shareCount, setShareCount] = useState('1');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [copiedPayload, setCopiedPayload] = useState(false);

  const resolvedSlug = linkSlug || links[0]?.slug || '';
  const selectedLink = links.find((l) => l.slug === resolvedSlug) || links[0];

  const channelComparison = analytics?.channelComparison || [];
  const chartData = channelComparison.map((row) => ({
    name: getPlatformLabel(row.channel),
    shares: row.shares,
    clicks: row.clicks,
    ratio: row.ratio,
  }));

  const sortedTopChannels = [...channelComparison].sort(
    (a, b) => b.clicks - a.clicks || b.shares - a.shares,
  );

  async function handleLogShare(e: React.FormEvent) {
    e.preventDefault();
    const numericCount = Number(shareCount);
    if (!selectedLink) {
      onNotify('error', 'অনুগ্রহ করে একটি লিংক নির্বাচন করুন।');
      return;
    }
    if (!Number.isInteger(numericCount) || numericCount < 1) {
      onNotify('error', 'সঠিক শেয়ার সংখ্যা লিখুন (কমপক্ষে ১)।');
      return;
    }

    setSubmitting(true);
    try {
      await logShareEventInFirestore(
        {
          linkSlug: selectedLink.slug,
          linkTitle: selectedLink.title,
          channel,
          source,
          shareCount: numericCount,
          note: note.trim() || undefined,
        },
        ownerUid,
      );
      setShareCount('1');
      setNote('');
      onNotify('success', 'শেয়ার ইভেন্ট Firestore-এ সংরক্ষিত হয়েছে।');
      onRefresh();
    } catch {
      onNotify('error', 'শেয়ার ইভেন্ট সংরক্ষণ করা যায়নি।');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteEvent(ev: ShareEventItem) {
    if (!ev.docId) return;
    try {
      await deleteShareEventInFirestore(ev.docId);
      onNotify('success', 'শেয়ার লগ মুছে ফেলা হয়েছে।');
      onRefresh();
    } catch {
      onNotify('error', 'শেয়ার লগ মুছে ফেলা যায়নি।');
    }
  }

  const webhookUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/api/shares/webhook`
      : '/api/shares/webhook';
  const sampleSlug = links[0]?.slug || 'your-slug';
  const curlSnippet = `curl -X POST "${webhookUrl}" \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer YOUR_ADMIN_FIREBASE_ID_TOKEN" \\
  -d '{"slug":"${sampleSlug}","channel":"facebook","shareCount":1,"note":"গ্রুপে শেয়ার"}'`;

  return (
    <div className="space-y-6">
      {/* Transparency Notice */}
      <div className="bg-slate-100/80 border border-slate-200 rounded-xl p-4 flex items-start gap-3">
        <Info className="w-5 h-5 text-slate-600 shrink-0 mt-0.5" />
        <div className="text-sm text-slate-700 leading-relaxed">
          <span className="font-semibold text-slate-900">
            স্বচ্ছ রিপোর্টিং নীতি:{' '}
          </span>
          Facebook, X (Twitter), LinkedIn, WhatsApp ও Telegram-এর মতো প্রধান
          প্ল্যাটফর্মগুলো স্বয়ংক্রিয় পাবলিক শেয়ার সংখ্যা সীমাবদ্ধ রাখে। তাই এই রিপোর্টে{' '}
          <strong className="font-semibold text-slate-900">
            চ্যানেল-ভিত্তিক ক্লিক
          </strong>{' '}
          (বাস্তব রিডাইরেক্ট ট্র্যাকিং) এবং{' '}
          <strong className="font-semibold text-slate-900">
            লগ করা শেয়ার ইভেন্ট
          </strong>{' '}
          (ওয়েবহুক / API / ম্যানুয়াল লগ) স্পষ্টভাবে আলাদা করে দেখানো হয়েছে।
        </div>
      </div>

      {/* Separated Metrics Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-teal-700">
            ক) চ্যানেল-ভিত্তিক ক্লিক
          </div>
          <div className="text-3xl font-bold text-slate-900 font-mono tabular-nums mt-2">
            {formatBnNumber(analytics?.kpis.trackedChannelClicks)}
          </div>
          <p className="text-xs text-slate-500 mt-1.5">
            সোশ্যাল শেয়ার লিংক (?ch=) ও রেফারার থেকে প্রাপ্ত বাস্তব ক্লিক
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-blue-700">
            খ) লগ করা শেয়ার ইভেন্ট
          </div>
          <div className="text-3xl font-bold text-slate-900 font-mono tabular-nums mt-2">
            {formatBnNumber(analytics?.kpis.loggedShares)}
          </div>
          <p className="text-xs text-slate-500 mt-1.5">
            ওয়েবহুক, API অথবা ম্যানুয়ালভাবে রেকর্ডকৃত মোট শেয়ার সংখ্যা
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-600">
            শেয়ার-থেকে-ক্লিক অনুপাত
          </div>
          <div className="text-3xl font-bold text-slate-900 font-mono tabular-nums mt-2">
            {analytics?.kpis.shareToClickRatio !== null &&
            analytics?.kpis.shareToClickRatio !== undefined
              ? `${formatBnDecimal(analytics.kpis.shareToClickRatio, 2)}x`
              : '—'}
          </div>
          <p className="text-xs text-slate-500 mt-1.5">
            প্রতি ১টি লগ করা শেয়ার থেকে গড়ে কতটি চ্যানেল ক্লিক এসেছে
          </p>
        </div>
      </div>

      {/* Comparison Chart + Top Channels Table */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <section className="xl:col-span-7 bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
          <div className="mb-4">
            <h3 className="text-base font-bold text-slate-900">
              চ্যানেল অনুযায়ী শেয়ার ও ক্লিক তুলনা
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              লগ করা শেয়ার ইভেন্ট বনাম চ্যানেল-ভিত্তিক ক্লিক
            </p>
          </div>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartData}
                margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 12, fill: '#334155' }}
                  axisLine={{ stroke: '#e2e8f0' }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tickFormatter={(v) => toBnDigits(v)}
                  tick={{ fontSize: 12, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: '#f8fafc' }}
                  content={({ active, payload }) => {
                    if (!active || !payload || !payload.length) return null;
                    const row = payload[0].payload as {
                      name: string;
                      shares: number;
                      clicks: number;
                      ratio: number | null;
                    };
                    return (
                      <div className="bg-white border border-slate-200 rounded-lg px-3.5 py-2.5 text-xs space-y-1">
                        <div className="font-semibold text-slate-900">
                          {row.name}
                        </div>
                        <div className="flex justify-between gap-4 tabular-nums">
                          <span className="text-slate-600">লগড শেয়ার</span>
                          <span className="font-mono font-semibold text-blue-700">
                            {formatBnNumber(row.shares)}
                          </span>
                        </div>
                        <div className="flex justify-between gap-4 tabular-nums">
                          <span className="text-slate-600">চ্যানেল ক্লিক</span>
                          <span className="font-mono font-semibold text-teal-700">
                            {formatBnNumber(row.clicks)}
                          </span>
                        </div>
                        <div className="flex justify-between gap-4 tabular-nums pt-1 border-t border-slate-100">
                          <span className="text-slate-500">অনুপাত</span>
                          <span className="font-mono text-slate-800">
                            {row.ratio !== null
                              ? `${formatBnDecimal(row.ratio, 2)}x`
                              : '—'}
                          </span>
                        </div>
                      </div>
                    );
                  }}
                />
                <Bar
                  dataKey="shares"
                  name="লগড শেয়ার"
                  fill="#2563eb"
                  radius={[4, 4, 0, 0]}
                  barSize={18}
                />
                <Bar
                  dataKey="clicks"
                  name="চ্যানেল ক্লিক"
                  fill="#0f766e"
                  radius={[4, 4, 0, 0]}
                  barSize={18}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-3 pt-3 border-t border-slate-100 flex items-center gap-5 text-xs text-slate-600">
            <span className="inline-flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-sm bg-blue-600 inline-block" />
              লগ করা শেয়ার ইভেন্ট
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-sm bg-teal-700 inline-block" />
              চ্যানেল-ভিত্তিক ক্লিক
            </span>
          </div>
        </section>

        <section className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
          <h3 className="text-base font-bold text-slate-900 mb-4">
            শীর্ষ পারফর্মিং শেয়ার চ্যানেল
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                  <th className="py-2 pr-3">চ্যানেল</th>
                  <th className="py-2 px-3 text-right">লগড শেয়ার</th>
                  <th className="py-2 px-3 text-right">ক্লিক</th>
                  <th className="py-2 pl-3 text-right">অনুপাত</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {sortedTopChannels.map((row) => (
                  <tr key={row.channel}>
                    <td className="py-3 pr-3 font-medium text-slate-900">
                      {getPlatformLabel(row.channel)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700">
                      {formatBnNumber(row.shares)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-900 font-semibold">
                      {formatBnNumber(row.clicks)}
                    </td>
                    <td className="py-3 pl-3 text-right font-mono tabular-nums text-xs text-teal-700">
                      {row.ratio !== null
                        ? `${formatBnDecimal(row.ratio, 2)}x`
                        : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Log Share Event + API Integration */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <section className="xl:col-span-6 bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
          <h3 className="text-base font-bold text-slate-900 mb-1">
            নতুন শেয়ার ইভেন্ট লগ করুন
          </h3>
          <p className="text-xs text-slate-500 mb-4">
            বাইরে কোনো গ্রুপ, পেজ বা নিউজলেটারে শেয়ার করলে সেটি এখানে রেকর্ড করুন।
          </p>

          <form onSubmit={handleLogShare} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="share-link"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  লিংক নির্বাচন করুন
                </label>
                <select
                  id="share-link"
                  value={resolvedSlug}
                  onChange={(e) => setLinkSlug(e.target.value)}
                  disabled={links.length === 0}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                >
                  {links.length === 0 ? (
                    <option value="">কোনো লিংক নেই</option>
                  ) : (
                    links.map((l) => (
                      <option key={l.slug} value={l.slug}>
                        {l.title} (/{l.slug})
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div>
                <label
                  htmlFor="share-channel"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  প্ল্যাটফর্ম / চ্যানেল
                </label>
                <select
                  id="share-channel"
                  value={channel}
                  onChange={(e) =>
                    setChannel(e.target.value as ShareChannel | 'other')
                  }
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                >
                  {SHARE_CHANNELS.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                  <option value="other">অন্যান্য</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="share-source"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  লগের উৎস
                </label>
                <select
                  id="share-source"
                  value={source}
                  onChange={(e) =>
                    setSource(e.target.value as 'manual' | 'api' | 'webhook')
                  }
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                >
                  <option value="manual">ম্যানুয়াল লগ</option>
                  <option value="api">API কল</option>
                  <option value="webhook">ওয়েবহুক</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="share-count"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  শেয়ার সংখ্যা
                </label>
                <input
                  id="share-count"
                  type="number"
                  min={1}
                  max={100000}
                  value={shareCount}
                  onChange={(e) => setShareCount(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 font-mono text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="share-note"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                সংক্ষিপ্ত নোট (ঐচ্ছিক)
              </label>
              <input
                id="share-note"
                type="text"
                maxLength={300}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="যেমন: অফিসিয়াল পেজ ও ২টি কমিউনিটি গ্রুপে পোস্ট"
                className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting || links.length === 0}
              className="h-10 px-5 rounded-lg bg-teal-700 hover:bg-teal-800 disabled:bg-teal-700/50 text-white text-sm font-semibold inline-flex items-center gap-1.5 transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>{submitting ? 'সংরক্ষণ হচ্ছে...' : 'শেয়ার ইভেন্ট যুক্ত করুন'}</span>
            </button>
          </form>
        </section>

        <section className="xl:col-span-6 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  ওয়েবহুক ও API ইন্টিগ্রেশন
                </h3>
                <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                  বাহ্যিক API থেকে শেয়ার ইভেন্ট পাঠাতে অনুমোদিত অ্যাডমিন Firebase
                  ID Token ব্যবহার করুন। সার্ভার টোকেনটি Firestore Security Rules-এর
                  মাধ্যমেই যাচাই করে ডেটা সংরক্ষণ করে।
                </p>
              </div>
              <ShieldCheck className="w-5 h-5 text-teal-700 shrink-0 mt-0.5" />
            </div>

            <div className="relative">
              <pre className="p-3.5 rounded-lg bg-slate-900 text-slate-100 font-mono text-[11px] leading-relaxed overflow-x-auto">
                {curlSnippet}
              </pre>
              <button
                type="button"
                onClick={() => {
                  onCopy(curlSnippet, 'ওয়েবহুক কমান্ড কপি হয়েছে');
                  setCopiedPayload(true);
                  setTimeout(() => setCopiedPayload(false), 1600);
                }}
                className="absolute top-2.5 right-2.5 h-7 px-2.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] inline-flex items-center gap-1"
              >
                {copiedPayload ? (
                  <Check className="w-3 h-3 text-teal-300" />
                ) : (
                  <Copy className="w-3 h-3" />
                )}
                <span>{copiedPayload ? 'কপি' : 'কপি'}</span>
              </button>
            </div>
          </div>

          <p className="text-xs text-slate-500 leading-relaxed">
            নিরাপত্তার স্বার্থে অননুমোদিত কোনো রিকোয়েস্ট থেকে শেয়ার ইভেন্ট তৈরি করা
            যাবে না—শুধুমাত্র ভেরিফাইড অ্যাডমিন অ্যাকাউন্টই লিখতে পারবেন।
          </p>
        </section>
      </div>

      {/* Logged Share Events Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-900">
            সাম্প্রতিক লগ করা শেয়ার ইভেন্ট
          </h3>
          <span className="text-xs text-slate-500 tabular-nums">
            মোট {formatBnNumber(shareEvents.length)}টি রেকর্ড
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[700px]">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">সময়</th>
                <th className="py-3 px-4">লিংক</th>
                <th className="py-3 px-4">চ্যানেল</th>
                <th className="py-3 px-4">উৎস</th>
                <th className="py-3 px-4 text-right">সংখ্যা</th>
                <th className="py-3 px-4">নোট</th>
                <th className="py-3 px-4 text-right">মুছুন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {shareEvents.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500 text-sm">
                    এখনো কোনো শেয়ার ইভেন্ট লগ করা হয়নি।
                  </td>
                </tr>
              ) : (
                shareEvents.map((ev) => (
                  <tr key={ev.docId || ev.id} className="hover:bg-slate-50/60">
                    <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap">
                      {formatBnDateTime(ev.timestamp)}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900 truncate max-w-[200px]">
                        {ev.link_title}
                      </div>
                      <div className="font-mono text-[11px] text-teal-700">
                        /r/{ev.slug}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-slate-800 whitespace-nowrap">
                      {getPlatformLabel(ev.channel)}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                      {getShareSourceLabel(ev.source)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                      {formatBnNumber(ev.share_count)}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 max-w-[220px] truncate">
                      {ev.note || '—'}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => handleDeleteEvent(ev)}
                        aria-label="শেয়ার ইভেন্ট মুছুন"
                        className="h-8 w-8 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 inline-flex items-center justify-center"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
