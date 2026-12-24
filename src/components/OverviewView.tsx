import { useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  BarChart,
  Bar,
  Cell,
} from 'recharts';
import { Plus, Database, Smartphone, Monitor, Tablet } from 'lucide-react';
import type { AnalyticsOverview, TimeRange, VisitMetric } from '../types';
import {
  formatBnNumber,
  formatBnPercent,
  formatBnShortDate,
  getPlatformLabel,
  getPlatformColor,
  getDeviceLabel,
  toBnDigits,
} from '../lib/format';

interface OverviewViewProps {
  data: AnalyticsOverview | null;
  loading: boolean;
  range: TimeRange;
  metric: VisitMetric;
  includeBots: boolean;
  onRangeChange: (range: TimeRange) => void;
  onMetricChange: (metric: VisitMetric) => void;
  onIncludeBotsChange: (include: boolean) => void;
  onGoCreate: () => void;
  onSeedDemo: () => void;
}

export function OverviewView({
  data,
  loading,
  range,
  metric,
  includeBots,
  onRangeChange,
  onMetricChange,
  onIncludeBotsChange,
  onGoCreate,
  onSeedDemo,
}: OverviewViewProps) {
  const [geoTab, setGeoTab] = useState<'countries' | 'cities'>('countries');
  const [techTab, setTechTab] = useState<'browsers' | 'os'>('browsers');

  const kpis = data?.kpis;
  const totalCount =
    metric === 'total' ? kpis?.totalVisits || 0 : kpis?.uniqueVisitors || 0;

  const isEmpty = !loading && data && data.totalLinks === 0;

  if (isEmpty) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl px-6 py-16 text-center max-w-2xl mx-auto mt-4">
        <h2 className="text-xl font-bold text-slate-900">
          আপনার ড্যাশবোর্ড এখন প্রস্তুত
        </h2>
        <p className="text-sm text-slate-600 mt-2 max-w-md mx-auto leading-relaxed">
          বাস্তব ভিজিট ও শেয়ার ট্র্যাক করতে প্রথম শর্ট লিংক তৈরি করুন অথবা এখনই
          সম্পূর্ণ ইন্টারফেস পরীক্ষা করতে বাংলা ডেমো ডেটা যুক্ত করুন।
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={onGoCreate}
            className="h-10 px-5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>প্রথম লিংক তৈরি করুন</span>
          </button>
          <button
            type="button"
            onClick={onSeedDemo}
            className="h-10 px-5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-sm font-medium inline-flex items-center gap-2 transition-colors"
          >
            <Database className="w-4 h-4 text-teal-700" />
            <span>ডেমো ডেটা যুক্ত করুন</span>
          </button>
        </div>
      </div>
    );
  }

  const timeSeriesData = (data?.timeSeries || []).map((item) => ({
    ...item,
    label: formatBnShortDate(item.date),
  }));

  const platformChartData = (data?.platforms || []).slice(0, 7).map((item) => ({
    platform: item.platform,
    label: getPlatformLabel(item.platform),
    value: metric === 'total' ? item.total : item.unique,
    color: getPlatformColor(item.platform),
  }));

  const deviceTotal = (data?.devices || []).reduce(
    (sum, d) => sum + (metric === 'total' ? d.total : d.unique),
    0,
  );

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">মোট ভিজিট</div>
          <div className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-2">
            {loading ? '—' : formatBnNumber(kpis?.totalVisits)}
          </div>
          <div className="text-xs text-slate-500 mt-1.5 tabular-nums">
            {includeBots
              ? 'বটসহ সব ভিজিট'
              : `বট বাদে (${formatBnNumber(kpis?.botVisits)}টি বট ফিল্টারকৃত)`}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">ইউনিক ভিজিটর</div>
          <div className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-2">
            {loading ? '—' : formatBnNumber(kpis?.uniqueVisitors)}
          </div>
          <div className="text-xs text-slate-500 mt-1.5 tabular-nums">
            মোট ভিজিটের{' '}
            {formatBnPercent(kpis?.uniqueVisitors || 0, kpis?.totalVisits || 0)}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">লগড শেয়ার</div>
          <div className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-2">
            {loading ? '—' : formatBnNumber(kpis?.loggedShares)}
          </div>
          <div className="text-xs text-slate-500 mt-1.5 tabular-nums">
            চ্যানেল ক্লিক: {formatBnNumber(kpis?.trackedChannelClicks)}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">শীর্ষ দেশ</div>
          <div className="text-xl font-bold text-slate-900 mt-2 truncate">
            {loading ? '—' : kpis?.topCountry?.name || 'তথ্য নেই'}
          </div>
          <div className="text-xs text-slate-500 mt-1.5 tabular-nums">
            {kpis?.topCountry
              ? `${formatBnNumber(kpis.topCountry.total)}টি ভিজিট`
              : 'এখনো ভিজিট আসেনি'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 sm:col-span-2 lg:col-span-1">
          <div className="text-xs font-medium text-slate-500">শীর্ষ প্ল্যাটফর্ম</div>
          <div className="text-xl font-bold text-slate-900 mt-2 truncate">
            {loading
              ? '—'
              : kpis?.topPlatform
                ? getPlatformLabel(kpis.topPlatform.platform)
                : 'তথ্য নেই'}
          </div>
          <div className="text-xs text-slate-500 mt-1.5 tabular-nums">
            {kpis?.topPlatform
              ? `${formatBnNumber(kpis.topPlatform.total)}টি ক্লিক`
              : 'এখনো ভিজিট আসেনি'}
          </div>
        </div>
      </div>

      {/* Main Time Series Chart */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              সময় অনুযায়ী ভিজিট
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {metric === 'total'
                ? 'নির্বাচিত সময়ের মোট ভিজিট প্রবণতা'
                : 'নির্বাচিত সময়ের ইউনিক ভিজিটর প্রবণতা'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Total vs Unique toggle */}
            <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => onMetricChange('total')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                  metric === 'total'
                    ? 'bg-white text-slate-900'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                মোট ভিজিট
              </button>
              <button
                type="button"
                onClick={() => onMetricChange('unique')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                  metric === 'unique'
                    ? 'bg-white text-slate-900'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                ইউনিক ভিজিটর
              </button>
            </div>

            {/* Time Range segmented control */}
            <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg">
              {(
                [
                  { id: '7d', label: 'গত ৭ দিন' },
                  { id: '30d', label: '৩০ দিন' },
                  { id: 'all', label: 'সর্বমোট' },
                ] as const
              ).map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => onRangeChange(r.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                    range === r.id
                      ? 'bg-white text-slate-900'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>

            {/* Bot filter toggle */}
            <label className="inline-flex items-center gap-2 text-xs text-slate-600 select-none cursor-pointer pl-1">
              <input
                type="checkbox"
                checked={includeBots}
                onChange={(e) => onIncludeBotsChange(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-slate-300 text-teal-700 focus:ring-teal-700"
              />
              <span className="whitespace-nowrap">বটসহ দেখুন</span>
            </label>
          </div>
        </div>

        <div className="h-[290px] w-full">
          {timeSeriesData.length === 0 ? (
            <div className="h-full flex items-center justify-center text-sm text-slate-500">
              এই সময়সীমায় কোনো ভিজিট ডেটা পাওয়া যায়নি।
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={timeSeriesData}
                margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="visitFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0f766e" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#0f766e" stopOpacity={0.01} />
                  </linearGradient>
                  <linearGradient id="uniqueFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2563eb" stopOpacity={0.18} />
                    <stop offset="95%" stopColor="#2563eb" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 12, fill: '#64748b' }}
                  axisLine={{ stroke: '#e2e8f0' }}
                  tickLine={false}
                  minTickGap={20}
                />
                <YAxis
                  allowDecimals={false}
                  tickFormatter={(v) => toBnDigits(v)}
                  tick={{ fontSize: 12, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload || payload.length === 0) return null;
                    const row = payload[0].payload as {
                      date: string;
                      total: number;
                      unique: number;
                    };
                    return (
                      <div className="bg-white border border-slate-200 rounded-lg px-3.5 py-2.5 text-xs">
                        <div className="font-semibold text-slate-900 mb-1.5">
                          {formatBnShortDate(row.date)}
                        </div>
                        <div className="space-y-1 tabular-nums">
                          <div className="flex items-center justify-between gap-4">
                            <span className="text-slate-600">মোট ভিজিট</span>
                            <span className="font-mono font-semibold text-teal-700">
                              {formatBnNumber(row.total)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-4">
                            <span className="text-slate-600">ইউনিক ভিজিটর</span>
                            <span className="font-mono font-semibold text-blue-700">
                              {formatBnNumber(row.unique)}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  }}
                />
                {metric === 'total' ? (
                  <>
                    <Area
                      type="monotone"
                      dataKey="total"
                      stroke="#0f766e"
                      strokeWidth={2.2}
                      fill="url(#visitFill)"
                      activeDot={{ r: 4, fill: '#0f766e', stroke: '#fff', strokeWidth: 2 }}
                    />
                    <Area
                      type="monotone"
                      dataKey="unique"
                      stroke="#2563eb"
                      strokeWidth={1.6}
                      strokeDasharray="4 3"
                      fill="url(#uniqueFill)"
                      activeDot={{ r: 3.5, fill: '#2563eb' }}
                    />
                  </>
                ) : (
                  <Area
                    type="monotone"
                    dataKey="unique"
                    stroke="#2563eb"
                    strokeWidth={2.2}
                    fill="url(#uniqueFill)"
                    activeDot={{ r: 4, fill: '#2563eb', stroke: '#fff', strokeWidth: 2 }}
                  />
                )}
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>

        {metric === 'total' && (
          <div className="mt-3 pt-3 border-t border-slate-100 flex items-center gap-5 text-xs text-slate-600">
            <span className="inline-flex items-center gap-2">
              <span className="w-3 h-0.5 bg-teal-700 inline-block" />
              মোট ভিজিট
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="w-3 h-0.5 border-t-2 border-dashed border-blue-600 inline-block" />
              ইউনিক ভিজিটর
            </span>
          </div>
        )}
      </section>

      {/* Breakdown Row 1: Platform & Geo */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Platform / Referrer Chart */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                প্ল্যাটফর্ম ও রেফারার অনুযায়ী ভিজিট
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                চ্যানেল প্যারামিটার (?ch=) ও রেফারার হেডার থেকে শনাক্তকৃত উৎস
              </p>
            </div>
          </div>

          {platformChartData.length === 0 ? (
            <div className="h-[240px] flex items-center justify-center text-sm text-slate-500">
              প্ল্যাটফর্ম ডেটা এখনো নেই।
            </div>
          ) : (
            <div className="h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={platformChartData}
                  layout="vertical"
                  margin={{ top: 4, right: 28, left: 10, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
                  <XAxis
                    type="number"
                    allowDecimals={false}
                    tickFormatter={(v) => toBnDigits(v)}
                    tick={{ fontSize: 12, fill: '#64748b' }}
                    axisLine={{ stroke: '#e2e8f0' }}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="label"
                    width={108}
                    tick={{ fontSize: 12, fill: '#334155' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: '#f8fafc' }}
                    content={({ active, payload }) => {
                      if (!active || !payload || !payload.length) return null;
                      const item = payload[0].payload as {
                        label: string;
                        value: number;
                      };
                      return (
                        <div className="bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs">
                          <div className="font-semibold text-slate-900">
                            {item.label}
                          </div>
                          <div className="text-slate-600 tabular-nums mt-0.5">
                            {formatBnNumber(item.value)}টি (
                            {formatBnPercent(item.value, totalCount)})
                          </div>
                        </div>
                      );
                    }}
                  />
                  <Bar dataKey="value" radius={[0, 4, 4, 0]} barSize={20}>
                    {platformChartData.map((entry) => (
                      <Cell key={entry.platform} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        {/* Country & City Table */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h3 className="text-base font-bold text-slate-900">দেশ ও শহর</h3>
            <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setGeoTab('countries')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                  geoTab === 'countries'
                    ? 'bg-white text-slate-900'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                দেশ
              </button>
              <button
                type="button"
                onClick={() => setGeoTab('cities')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                  geoTab === 'cities'
                    ? 'bg-white text-slate-900'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                শহর
              </button>
            </div>
          </div>

          <div className="divide-y divide-slate-100 flex-1 overflow-y-auto max-h-[260px]">
            {geoTab === 'countries' ? (
              (data?.countries || []).length === 0 ? (
                <p className="text-sm text-slate-500 py-10 text-center">
                  কোনো ভৌগোলিক তথ্য পাওয়া যায়নি।
                </p>
              ) : (
                (data?.countries || []).map((c) => {
                  const count = metric === 'total' ? c.total : c.unique;
                  const pct = totalCount > 0 ? Math.min(100, (count / totalCount) * 100) : 0;
                  return (
                    <div key={c.code + c.name} className="py-2.5">
                      <div className="flex items-center justify-between gap-3 text-sm">
                        <span className="text-slate-800 truncate">{c.name}</span>
                        <span className="font-mono tabular-nums text-xs text-slate-700 shrink-0">
                          {formatBnNumber(count)} · {formatBnPercent(count, totalCount)}
                        </span>
                      </div>
                      <div className="h-1.5 w-full bg-slate-100 rounded-full mt-1.5 overflow-hidden">
                        <div
                          className="h-full bg-teal-600 rounded-full"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })
              )
            ) : (data?.cities || []).length === 0 ? (
              <p className="text-sm text-slate-500 py-10 text-center">
                কোনো শহরের তথ্য পাওয়া যায়নি।
              </p>
            ) : (
              (data?.cities || []).map((c) => {
                const count = metric === 'total' ? c.total : c.unique;
                const pct = totalCount > 0 ? Math.min(100, (count / totalCount) * 100) : 0;
                return (
                  <div key={`${c.code}-${c.city}`} className="py-2.5">
                    <div className="flex items-center justify-between gap-3 text-sm">
                      <span className="text-slate-800 truncate">
                        {c.city}{' '}
                        <span className="text-xs text-slate-400">
                          · {c.countryName}
                        </span>
                      </span>
                      <span className="font-mono tabular-nums text-xs text-slate-700 shrink-0">
                        {formatBnNumber(count)}
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-slate-100 rounded-full mt-1.5 overflow-hidden">
                      <div
                        className="h-full bg-teal-600 rounded-full"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>

      {/* Breakdown Row 2: Device & Browser/OS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
          <h3 className="text-base font-bold text-slate-900 mb-4">
            ডিভাইসের ধরন
          </h3>
          {(data?.devices || []).length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">
              ডিভাইস ডেটা নেই।
            </p>
          ) : (
            <div className="space-y-4">
              {(['mobile', 'desktop', 'tablet'] as const).map((type) => {
                const found = data?.devices.find((d) => d.deviceType === type);
                const count = found
                  ? metric === 'total'
                    ? found.total
                    : found.unique
                  : 0;
                const pct = deviceTotal > 0 ? (count / deviceTotal) * 100 : 0;
                const Icon =
                  type === 'mobile'
                    ? Smartphone
                    : type === 'tablet'
                      ? Tablet
                      : Monitor;
                return (
                  <div key={type}>
                    <div className="flex items-center justify-between text-sm mb-1.5">
                      <span className="inline-flex items-center gap-2 text-slate-800 font-medium">
                        <Icon className="w-4 h-4 text-slate-500" />
                        <span>{getDeviceLabel(type)}</span>
                      </span>
                      <span className="font-mono tabular-nums text-xs text-slate-700">
                        {formatBnNumber(count)} · {formatBnPercent(count, deviceTotal)}
                      </span>
                    </div>
                    <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full bg-slate-800"
                        style={{
                          width: `${pct}%`,
                          backgroundColor:
                            type === 'mobile'
                              ? '#0f766e'
                              : type === 'desktop'
                                ? '#334155'
                                : '#0284c7',
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3 mb-4">
            <h3 className="text-base font-bold text-slate-900">
              ব্রাউজার ও অপারেটিং সিস্টেম
            </h3>
            <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setTechTab('browsers')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                  techTab === 'browsers'
                    ? 'bg-white text-slate-900'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                ব্রাউজার
              </button>
              <button
                type="button"
                onClick={() => setTechTab('os')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                  techTab === 'os'
                    ? 'bg-white text-slate-900'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                অপারেটিং সিস্টেম
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                  <th className="py-2 pr-4">
                    {techTab === 'browsers' ? 'ব্রাউজার' : 'অপারেটিং সিস্টেম'}
                  </th>
                  <th className="py-2 px-4 text-right">ভিজিট</th>
                  <th className="py-2 pl-4 text-right">অনুপাত</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {(techTab === 'browsers'
                  ? data?.browsers || []
                  : data?.operatingSystems || []
                ).length === 0 ? (
                  <tr>
                    <td colSpan={3} className="py-8 text-center text-slate-500 text-sm">
                      তথ্য পাওয়া যায়নি।
                    </td>
                  </tr>
                ) : (
                  (techTab === 'browsers'
                    ? (data?.browsers || []).map((b) => ({
                        name: b.browser,
                        count: metric === 'total' ? b.total : b.unique,
                      }))
                    : (data?.operatingSystems || []).map((o) => ({
                        name: o.os,
                        count: metric === 'total' ? o.total : o.unique,
                      }))
                  ).map((row) => (
                    <tr key={row.name}>
                      <td className="py-2.5 pr-4 text-slate-800">{row.name}</td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-900">
                        {formatBnNumber(row.count)}
                      </td>
                      <td className="py-2.5 pl-4 text-right font-mono tabular-nums text-slate-500 text-xs">
                        {formatBnPercent(row.count, totalCount)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
