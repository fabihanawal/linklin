import { Download } from 'lucide-react';
import type { VisitLogItem } from '../types';
import {
  formatBnDateTime,
  formatBnNumber,
  getPlatformLabel,
  getDeviceLabel,
  truncateHash,
} from '../lib/format';

interface VisitLogsViewProps {
  visits: VisitLogItem[];
  loading: boolean;
  includeBots: boolean;
  onIncludeBotsChange: (include: boolean) => void;
  onExportCsv: () => void;
}

export function VisitLogsView({
  visits,
  loading,
  includeBots,
  onIncludeBotsChange,
  onExportCsv,
}: VisitLogsViewProps) {
  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            সাম্প্রতিক রিডাইরেক্ট ভিজিট লগ
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            কোনো কাঁচা IP সংরক্ষণ করা হয় না—প্রতিটি ভিজিটর সল্টেড হ্যাশ আইডি দ্বারা
            শনাক্তকৃত।
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={includeBots}
              onChange={(e) => onIncludeBotsChange(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-700"
            />
            <span className="whitespace-nowrap">বট / ক্রলার ভিজিট দেখান</span>
          </label>

          <button
            type="button"
            onClick={onExportCsv}
            disabled={visits.length === 0}
            className="h-9 px-3.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-50 text-slate-700 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>CSV রপ্তানি</span>
          </button>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[880px]">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">সময়</th>
                <th className="py-3 px-4">লিংক / স্লাগ</th>
                <th className="py-3 px-4">প্ল্যাটফর্ম</th>
                <th className="py-3 px-4">দেশ ও শহর</th>
                <th className="py-3 px-4">ডিভাইস</th>
                <th className="py-3 px-4">ব্রাউজার / OS</th>
                <th className="py-3 px-4">ভিজিটর হ্যাশ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loading ? (
                Array.from({ length: 6 }).map((_, idx) => (
                  <tr key={idx} className="animate-pulse">
                    <td className="py-3 px-4" colSpan={7}>
                      <div className="h-4 w-full bg-slate-100 rounded" />
                    </td>
                  </tr>
                ))
              ) : visits.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-sm text-slate-500">
                    কোনো ভিজিট লগ পাওয়া যায়নি। কোনো শর্ট লিংক (/r/:slug) ভিজিট করলে
                    এখানে রেকর্ড দেখা যাবে।
                  </td>
                </tr>
              ) : (
                visits.map((v) => (
                  <tr key={v.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 text-xs text-slate-600 whitespace-nowrap tabular-nums">
                      {formatBnDateTime(v.timestamp)}
                    </td>
                    <td className="py-2.5 px-4 max-w-[210px]">
                      <div className="text-slate-900 font-medium truncate">
                        {v.link_title}
                      </div>
                      <div className="font-mono text-[11px] text-teal-700">
                        /r/{v.slug}
                      </div>
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-800 whitespace-nowrap">
                      <span>{getPlatformLabel(v.platform)}</span>
                      {v.is_bot === 1 && (
                        <span className="text-amber-700 ml-1.5">· বট</span>
                      )}
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-700 whitespace-nowrap">
                      {v.city} · <span className="text-slate-500">{v.country_name}</span>
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-700 whitespace-nowrap">
                      {getDeviceLabel(v.device_type)}
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                      {v.browser} · {v.os}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                      {truncateHash(v.visitor_hash)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="px-4 py-3 border-t border-slate-100 bg-slate-50/50 text-xs text-slate-500 tabular-nums">
          সর্বশেষ {formatBnNumber(visits.length)}টি ভিজিট প্রদর্শিত হচ্ছে
        </div>
      </div>
    </div>
  );
}
