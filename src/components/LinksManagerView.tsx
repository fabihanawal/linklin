import { useState } from 'react';
import {
  Search,
  Copy,
  Check,
  Share2,
  Download,
  BarChart3,
  Trash2,
  PauseCircle,
  PlayCircle,
  Plus,
} from 'lucide-react';
import type { LinkItem } from '../types';
import {
  buildTrackedUrl,
  formatBnNumber,
  formatBnDate,
} from '../lib/format';

interface LinksManagerViewProps {
  links: LinkItem[];
  loading: boolean;
  onCopy: (text: string, label: string) => void;
  onOpenShare: (link: LinkItem) => void;
  onToggleStatus: (link: LinkItem) => void;
  onDelete: (linkId: number) => void;
  onInspectLink: (linkId: number) => void;
  onExportCsv: () => void;
  onGoCreate: () => void;
}

export function LinksManagerView({
  links,
  loading,
  onCopy,
  onOpenShare,
  onToggleStatus,
  onDelete,
  onInspectLink,
  onExportCsv,
  onGoCreate,
}: LinksManagerViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'paused'>('all');
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  const normalizedQuery = search.trim().toLowerCase();
  const filtered = links.filter((link) => {
    if (statusFilter !== 'all' && link.status !== statusFilter) {
      return false;
    }
    if (!normalizedQuery) return true;
    return (
      link.slug.toLowerCase().includes(normalizedQuery) ||
      link.title.toLowerCase().includes(normalizedQuery) ||
      link.destination_url.toLowerCase().includes(normalizedQuery) ||
      (link.utm_campaign || '').toLowerCase().includes(normalizedQuery)
    );
  });

  function handleCopyRow(link: LinkItem) {
    onCopy(buildTrackedUrl(link.slug), `/${link.slug} লিংক কপি হয়েছে`);
    setCopiedId(link.id);
    setTimeout(() => setCopiedId(null), 1600);
  }

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center gap-3 justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="স্লাগ, শিরোনাম বা মূল লিংক খুঁজুন..."
            className="w-full h-10 pl-9 pr-3.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/15"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg">
            {(
              [
                { id: 'all', label: 'সব লিংক' },
                { id: 'active', label: 'সক্রিয়' },
                { id: 'paused', label: 'বিরতি' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setStatusFilter(opt.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                  statusFilter === opt.id
                    ? 'bg-white text-slate-900'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onExportCsv}
            disabled={links.length === 0}
            className="h-10 px-3.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-50 text-slate-700 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>CSV রপ্তানি</span>
          </button>

          <button
            type="button"
            onClick={onGoCreate}
            className="h-10 px-4 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>নতুন লিংক</span>
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[820px]">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">শিরোনাম ও স্লাগ</th>
                <th className="py-3 px-4">অবস্থা</th>
                <th className="py-3 px-4 text-right">মোট ভিজিট</th>
                <th className="py-3 px-4 text-right">ইউনিক</th>
                <th className="py-3 px-4 text-right">লগড শেয়ার</th>
                <th className="py-3 px-4">তৈরির তারিখ</th>
                <th className="py-3 px-4 text-right">কাজ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loading ? (
                Array.from({ length: 5 }).map((_, idx) => (
                  <tr key={idx} className="animate-pulse">
                    <td className="py-3.5 px-4">
                      <div className="h-4 w-48 bg-slate-100 rounded mb-1.5" />
                      <div className="h-3 w-32 bg-slate-100 rounded" />
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="h-4 w-14 bg-slate-100 rounded" />
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="h-4 w-10 bg-slate-100 rounded ml-auto" />
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="h-4 w-10 bg-slate-100 rounded ml-auto" />
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="h-4 w-10 bg-slate-100 rounded ml-auto" />
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="h-4 w-20 bg-slate-100 rounded" />
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="h-7 w-28 bg-slate-100 rounded ml-auto" />
                    </td>
                  </tr>
                ))
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 px-4 text-center">
                    <p className="text-sm font-medium text-slate-700">
                      {links.length === 0
                        ? 'এখনো কোনো ট্র্যাকিং লিংক যুক্ত করা হয়নি।'
                        : 'আপনার খোঁজার সাথে মেলে এমন কোনো লিংক পাওয়া যায়নি।'}
                    </p>
                    {links.length === 0 && (
                      <button
                        type="button"
                        onClick={onGoCreate}
                        className="mt-3 h-9 px-4 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>প্রথম লিংক তৈরি করুন</span>
                      </button>
                    )}
                  </td>
                </tr>
              ) : (
                filtered.map((link) => (
                  <tr
                    key={link.id}
                    className="hover:bg-slate-50/70 transition-colors"
                  >
                    <td className="py-3 px-4 max-w-[320px]">
                      <div className="font-semibold text-slate-900 truncate">
                        {link.title}
                      </div>
                      <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5 min-w-0">
                        <span className="font-mono text-teal-700 shrink-0">
                          /r/{link.slug}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate font-mono">
                          {link.destination_url}
                        </span>
                        {link.is_demo === 1 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-slate-400 shrink-0">ডেমো</span>
                          </>
                        )}
                      </div>
                    </td>

                    <td className="py-3 px-4 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onToggleStatus(link)}
                        title={
                          link.status === 'active'
                            ? 'বিরতি দিতে ক্লিক করুন'
                            : 'সক্রিয় করতে ক্লিক করুন'
                        }
                        className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                          link.status === 'active'
                            ? 'text-green-700 hover:text-green-800'
                            : 'text-amber-700 hover:text-amber-800'
                        }`}
                      >
                        {link.status === 'active' ? (
                          <PlayCircle className="w-3.5 h-3.5 shrink-0" />
                        ) : (
                          <PauseCircle className="w-3.5 h-3.5 shrink-0" />
                        )}
                        <span>
                          {link.status === 'active' ? 'সক্রিয়' : 'বিরতি'}
                        </span>
                      </button>
                    </td>

                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900">
                      {formatBnNumber(link.total_visits)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                      {formatBnNumber(link.unique_visitors)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                      {formatBnNumber(link.logged_shares)}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap">
                      {formatBnDate(link.created_at)}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => handleCopyRow(link)}
                          title="কপি করুন"
                          aria-label={`${link.title} কপি করুন`}
                          className="h-8 px-2 rounded-md text-slate-600 hover:text-slate-900 hover:bg-slate-100 inline-flex items-center gap-1 text-xs font-medium"
                        >
                          {copiedId === link.id ? (
                            <Check className="w-3.5 h-3.5 text-teal-700" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          <span>{copiedId === link.id ? 'কপি' : 'কপি'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onOpenShare(link)}
                          title="চ্যানেল শেয়ার"
                          aria-label={`${link.title} শেয়ার লিংক`}
                          className="h-8 px-2 rounded-md text-slate-600 hover:text-slate-900 hover:bg-slate-100 inline-flex items-center gap-1 text-xs font-medium"
                        >
                          <Share2 className="w-3.5 h-3.5" />
                          <span>শেয়ার</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onInspectLink(link.id)}
                          title="অ্যানালিটিক্স দেখুন"
                          aria-label={`${link.title} অ্যানালিটিক্স`}
                          className="h-8 w-8 rounded-md text-slate-600 hover:text-teal-700 hover:bg-teal-50 inline-flex items-center justify-center"
                        >
                          <BarChart3 className="w-3.5 h-3.5" />
                        </button>

                        {confirmDeleteId === link.id ? (
                          <div className="inline-flex items-center gap-1 pl-1">
                            <button
                              type="button"
                              onClick={() => {
                                onDelete(link.id);
                                setConfirmDeleteId(null);
                              }}
                              className="h-8 px-2 rounded-md bg-red-600 hover:bg-red-700 text-white text-xs font-semibold"
                            >
                              নিশ্চিত
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="h-8 px-2 rounded-md border border-slate-200 text-slate-600 text-xs"
                            >
                              না
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(link.id)}
                            title="মুছে ফেলুন"
                            aria-label={`${link.title} মুছে ফেলুন`}
                            className="h-8 w-8 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 inline-flex items-center justify-center"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="px-4 py-3 border-t border-slate-100 bg-slate-50/50 text-xs text-slate-500 flex items-center justify-between">
          <span className="tabular-nums">
            মোট {formatBnNumber(filtered.length)}টি লিংক প্রদর্শিত হচ্ছে
          </span>
          <span className="hidden sm:inline">
            সক্রিয় / বিরতি অবস্থায় ক্লিক করে তাৎক্ষণিক পরিবর্তন করুন
          </span>
        </div>
      </div>
    </div>
  );
}
