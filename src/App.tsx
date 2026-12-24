import { useState, useEffect, useCallback, useMemo } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import {
  LayoutDashboard,
  Link2,
  List,
  Share2,
  Activity,
  Database,
  Trash2,
  LogOut,
  Menu,
  X,
  RefreshCw,
} from 'lucide-react';
import type {
  LinkItem,
  VisitLogItem,
  ShareEventItem,
  ShareChannel,
  TimeRange,
  VisitMetric,
  NavSection,
} from './types';
import { auth } from './lib/firebase';
import {
  syncUserAndCheckAdmin,
  fetchAllDataFromFirestore,
  buildAnalyticsOverview,
  toggleLinkStatusInFirestore,
  deleteLinkInFirestore,
  logShareEventInFirestore,
  seedDemoDataInFirestore,
  clearDemoDataInFirestore,
  exportLinksCsvClient,
  exportVisitsCsvClient,
} from './lib/firestoreStore';
import { BrandMark } from './components/BrandMark';
import { AuthScreen } from './components/AuthScreen';
import { OverviewView } from './components/OverviewView';
import { CreateLinkView } from './components/CreateLinkView';
import { LinksManagerView } from './components/LinksManagerView';
import { ShareReportView } from './components/ShareReportView';
import { VisitLogsView } from './components/VisitLogsView';
import { ShareModal } from './components/ShareModal';
import { ToastContainer, type ToastMessage } from './components/Toast';

const NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  pageTitle: string;
  icon: typeof LayoutDashboard;
}> = [
  {
    id: 'overview',
    label: 'ওভারভিউ',
    pageTitle: 'অ্যানালিটিক্স ওভারভিউ',
    icon: LayoutDashboard,
  },
  {
    id: 'create',
    label: 'লিংক তৈরি',
    pageTitle: 'ট্র্যাকিং লিংক জেনারেটর',
    icon: Link2,
  },
  {
    id: 'links',
    label: 'লিংক পরিচালনা',
    pageTitle: 'সব ট্র্যাকিং লিংক',
    icon: List,
  },
  {
    id: 'shares',
    label: 'শেয়ার রিপোর্ট',
    pageTitle: 'শেয়ার রিপোর্টিং ও চ্যানেল তুলনা',
    icon: Share2,
  },
  {
    id: 'visits',
    label: 'সাম্প্রতিক ভিজিট',
    pageTitle: 'রিডাইরেক্ট ভিজিট লগ',
    icon: Activity,
  },
];

async function copyTextSafe(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    textarea.setAttribute('readonly', '');
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    textarea.remove();
    return ok;
  } catch {
    return false;
  }
}

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isAdminUser, setIsAdminUser] = useState(false);
  const [checkingRole, setCheckingRole] = useState(false);

  const [section, setSection] = useState<NavSection>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [range, setRange] = useState<TimeRange>('30d');
  const [metric, setMetric] = useState<VisitMetric>('total');
  const [includeBots, setIncludeBots] = useState(false);
  const [selectedSlug, setSelectedSlug] = useState<string>('');

  const [links, setLinks] = useState<LinkItem[]>([]);
  const [allVisits, setAllVisits] = useState<VisitLogItem[]>([]);
  const [allShareEvents, setAllShareEvents] = useState<ShareEventItem[]>([]);

  const [loadingData, setLoadingData] = useState(false);
  const [demoBusy, setDemoBusy] = useState(false);
  const [shareModalLink, setShareModalLink] = useState<LinkItem | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback((type: 'success' | 'error', text: string) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev.slice(-3), { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3600);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const handleCopy = useCallback(
    async (text: string, label: string) => {
      const ok = await copyTextSafe(text);
      if (ok) {
        notify('success', label);
      } else {
        notify('error', 'কপি করা যায়নি। অনুগ্রহ করে ম্যানুয়ালি কপি করুন।');
      }
    },
    [notify],
  );

  // Subscribe to Firebase Auth state & sync verified admin role
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      if (!user) {
        setIsAdminUser(false);
        setCheckingRole(false);
        setAuthReady(true);
        setLinks([]);
        setAllVisits([]);
        setAllShareEvents([]);
        return;
      }

      setCheckingRole(true);
      try {
        const adminOk = await syncUserAndCheckAdmin(user);
        setIsAdminUser(adminOk);
      } catch {
        setIsAdminUser(false);
        notify('error', 'অ্যাডমিন ভূমিকা যাচাই করা যায়নি।');
      } finally {
        setCheckingRole(false);
        setAuthReady(true);
      }
    });

    return () => unsubscribe();
  }, [notify]);

  const fetchAllData = useCallback(async () => {
    if (!currentUser || !isAdminUser) return;
    setLoadingData(true);
    try {
      const data = await fetchAllDataFromFirestore();
      setLinks(data.links);
      setAllVisits(data.visits);
      setAllShareEvents(data.shareEvents);
    } catch {
      notify('error', 'Firestore থেকে ডেটা লোড করা যায়নি।');
    } finally {
      setLoadingData(false);
    }
  }, [currentUser, isAdminUser, notify]);

  useEffect(() => {
    if (authReady && currentUser && isAdminUser) {
      fetchAllData();
    }
  }, [authReady, currentUser, isAdminUser, fetchAllData]);

  const { overview: analytics, filteredVisits, filteredShares } = useMemo(
    () =>
      buildAnalyticsOverview(
        links,
        allVisits,
        allShareEvents,
        range,
        selectedSlug,
        includeBots,
      ),
    [links, allVisits, allShareEvents, range, selectedSlug, includeBots],
  );

  async function handleLogout() {
    try {
      await signOut(auth);
      setSelectedSlug('');
      setSection('overview');
    } catch {
      notify('error', 'সাইন-আউট করা যায়নি।');
    }
  }

  async function handleSeedDemo() {
    if (!currentUser) return;
    setDemoBusy(true);
    try {
      await seedDemoDataInFirestore(currentUser.uid);
      setSelectedSlug('');
      notify('success', 'বাংলা ডেমো ডেটা Firestore-এ যুক্ত হয়েছে।');
      await fetchAllData();
    } catch {
      notify('error', 'ডেমো ডেটা যুক্ত করা যায়নি।');
    } finally {
      setDemoBusy(false);
    }
  }

  async function handleClearDemo() {
    setDemoBusy(true);
    try {
      await clearDemoDataInFirestore();
      setSelectedSlug('');
      notify('success', 'সব ডেমো ডেটা Firestore থেকে মুছে ফেলা হয়েছে।');
      await fetchAllData();
    } catch {
      notify('error', 'ডেমো ডেটা মুছে ফেলা যায়নি।');
    } finally {
      setDemoBusy(false);
    }
  }

  async function handleToggleLinkStatus(link: LinkItem) {
    const nextStatus = link.status === 'active' ? 'paused' : 'active';
    try {
      await toggleLinkStatusInFirestore(link.slug, nextStatus);
      notify(
        'success',
        nextStatus === 'active'
          ? `/${link.slug} লিংকটি সক্রিয় করা হয়েছে।`
          : `/${link.slug} লিংকটি বিরতিতে রাখা হয়েছে।`,
      );
      await fetchAllData();
    } catch {
      notify('error', 'অবস্থা পরিবর্তন করা যায়নি।');
    }
  }

  async function handleDeleteLink(linkId: number) {
    const target = links.find((l) => l.id === linkId);
    if (!target) return;
    try {
      await deleteLinkInFirestore(target.slug);
      if (selectedSlug === target.slug) {
        setSelectedSlug('');
      }
      notify('success', 'লিংকটি সফলভাবে মুছে ফেলা হয়েছে।');
      await fetchAllData();
    } catch {
      notify('error', 'লিংকটি মুছে ফেলা যায়নি।');
    }
  }

  async function handleQuickLogShare(linkId: number, channel: ShareChannel) {
    if (!currentUser) return;
    const target = links.find((l) => l.id === linkId);
    if (!target) return;
    try {
      await logShareEventInFirestore(
        {
          linkSlug: target.slug,
          linkTitle: target.title,
          channel,
          source: 'manual',
          shareCount: 1,
          note: 'শেয়ার বাটন ক্লিক থেকে স্বয়ংক্রিয় লগ',
        },
        currentUser.uid,
      );
      await fetchAllData();
    } catch {
      // Non-blocking auto-log on share link click
    }
  }

  function handleExportLinksCsv() {
    exportLinksCsvClient(links);
    notify('success', 'লিংক তালিকা CSV হিসেবে ডাউনলোড হয়েছে।');
  }

  function handleExportVisitsCsv() {
    exportVisitsCsvClient(filteredVisits);
    notify('success', 'ভিজিট লগ CSV হিসেবে ডাউনলোড হয়েছে।');
  }

  if (!authReady || checkingRole) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="flex items-center gap-3 text-slate-600 text-sm">
          <BrandMark size={28} />
          <span>লিংকপাল্স মিনি লোড হচ্ছে...</span>
        </div>
      </div>
    );
  }

  if (!currentUser || !isAdminUser) {
    return (
      <>
        <AuthScreen
          signedInEmail={currentUser?.email || null}
          accessDenied={Boolean(currentUser && !isAdminUser)}
        />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  const activeNav = NAV_ITEMS.find((item) => item.id === section) || NAV_ITEMS[0];
  const showLinkFilter =
    section === 'overview' || section === 'shares' || section === 'visits';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/35 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar Navigation */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-slate-200 flex flex-col transition-transform duration-200 ease-out lg:static lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Zone */}
        <div className="h-16 px-5 border-b border-slate-200 flex items-center justify-between shrink-0">
          <button
            type="button"
            onClick={() => {
              setSection('overview');
              setMobileMenuOpen(false);
            }}
            className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0"
          >
            <BrandMark size={28} />
            <span className="text-lg font-bold tracking-tight text-slate-900">
              লিংকপাল্স মিনি
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="মেনু বন্ধ করুন"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 lg:hidden"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 p-3 space-y-1 overflow-y-auto" aria-label="প্রধান নেভিগেশন">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSection(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full h-10 px-3 rounded-lg flex items-center gap-3 text-sm font-medium whitespace-nowrap transition-colors ${
                  isActive
                    ? 'bg-teal-50 text-teal-800'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? 'text-teal-700' : 'text-slate-400'
                  }`}
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Demo Controls & Admin Account Footer */}
        <div className="p-3 border-t border-slate-200 space-y-1.5 shrink-0">
          <div className="px-2.5 py-2 mb-1 rounded-lg bg-slate-50 flex items-center gap-2.5 min-w-0">
            {currentUser.photoURL ? (
              <img
                src={currentUser.photoURL}
                alt={currentUser.displayName || 'অ্যাডমিন'}
                referrerPolicy="no-referrer"
                className="w-7 h-7 rounded-full object-cover shrink-0 border border-slate-200"
              />
            ) : (
              <div className="w-7 h-7 rounded-full bg-teal-700 text-white text-xs font-bold flex items-center justify-center shrink-0">
                {(currentUser.email || 'A').charAt(0).toUpperCase()}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-slate-900 truncate">
                অ্যাডমিন
              </div>
              <div className="text-[11px] font-mono text-slate-500 truncate">
                {currentUser.email}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSeedDemo}
            disabled={demoBusy}
            className="w-full h-9 px-3 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-50 text-slate-700 text-xs font-medium flex items-center gap-2 whitespace-nowrap transition-colors"
          >
            <Database className="w-3.5 h-3.5 text-teal-700 shrink-0" />
            <span>ডেমো ডেটা যুক্ত করুন</span>
          </button>

          {analytics.hasDemoData && (
            <button
              type="button"
              onClick={handleClearDemo}
              disabled={demoBusy}
              className="w-full h-9 px-3 rounded-lg border border-red-200 hover:bg-red-50 disabled:opacity-50 text-red-700 text-xs font-medium flex items-center gap-2 whitespace-nowrap transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5 shrink-0" />
              <span>ডেমো ডেটা মুছুন</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleLogout}
            className="w-full h-9 px-3 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 text-xs font-medium flex items-center gap-2 whitespace-nowrap transition-colors"
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
            <span>সাইন-আউট</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="মেনু খুলুন"
              className="p-2 -ml-2 rounded-lg text-slate-600 hover:bg-slate-100 lg:hidden shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-lg sm:text-xl font-bold text-slate-900 truncate">
              {activeNav.pageTitle}
            </h1>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {showLinkFilter && links.length > 0 && (
              <select
                value={selectedSlug}
                onChange={(e) => setSelectedSlug(e.target.value)}
                aria-label="নির্দিষ্ট লিংক ফিল্টার"
                className="hidden sm:block h-9 max-w-[210px] px-3 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 focus:border-teal-700 focus:outline-none truncate"
              >
                <option value="">সব লিংক</option>
                {links.map((l) => (
                  <option key={l.slug} value={l.slug}>
                    {l.title} (/{l.slug})
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={fetchAllData}
              disabled={loadingData}
              title="তথ্য রিফ্রেশ করুন"
              aria-label="তথ্য রিফ্রেশ করুন"
              className="h-9 w-9 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 inline-flex items-center justify-center shrink-0 transition-colors"
            >
              <RefreshCw
                className={`w-4 h-4 ${loadingData ? 'animate-spin text-teal-700' : ''}`}
              />
            </button>

            {section !== 'create' && (
              <button
                type="button"
                onClick={() => setSection('create')}
                className="h-9 px-3.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
              >
                লিংক তৈরি
              </button>
            )}
          </div>
        </header>

        {/* Scrollable Workspace Viewport */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1360px] w-full mx-auto">
          {showLinkFilter && links.length > 0 && (
            <div className="sm:hidden mb-4">
              <select
                value={selectedSlug}
                onChange={(e) => setSelectedSlug(e.target.value)}
                aria-label="নির্দিষ্ট লিংক ফিল্টার"
                className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm text-slate-700 focus:border-teal-700 focus:outline-none"
              >
                <option value="">সব লিংক</option>
                {links.map((l) => (
                  <option key={l.slug} value={l.slug}>
                    {l.title} (/{l.slug})
                  </option>
                ))}
              </select>
            </div>
          )}

          {section === 'overview' && (
            <OverviewView
              data={analytics}
              loading={loadingData && links.length === 0}
              range={range}
              metric={metric}
              includeBots={includeBots}
              onRangeChange={setRange}
              onMetricChange={setMetric}
              onIncludeBotsChange={setIncludeBots}
              onGoCreate={() => setSection('create')}
              onSeedDemo={handleSeedDemo}
            />
          )}

          {section === 'create' && (
            <CreateLinkView
              ownerUid={currentUser.uid}
              recentLinks={links}
              onLinkCreated={(created) => {
                notify('success', `/r/${created.slug} ট্র্যাকিং লিংক তৈরি হয়েছে।`);
                fetchAllData();
              }}
              onCopy={handleCopy}
              onQuickLogShare={handleQuickLogShare}
              onInspectLink={(id) => {
                const found = links.find((l) => l.id === id);
                if (found) setSelectedSlug(found.slug);
                setSection('overview');
              }}
            />
          )}

          {section === 'links' && (
            <LinksManagerView
              links={links}
              loading={loadingData && links.length === 0}
              onCopy={handleCopy}
              onOpenShare={(link) => setShareModalLink(link)}
              onToggleStatus={handleToggleLinkStatus}
              onDelete={handleDeleteLink}
              onInspectLink={(id) => {
                const found = links.find((l) => l.id === id);
                if (found) setSelectedSlug(found.slug);
                setSection('overview');
              }}
              onExportCsv={handleExportLinksCsv}
              onGoCreate={() => setSection('create')}
            />
          )}

          {section === 'shares' && (
            <ShareReportView
              ownerUid={currentUser.uid}
              analytics={analytics}
              links={links}
              shareEvents={filteredShares}
              onRefresh={fetchAllData}
              onNotify={notify}
              onCopy={handleCopy}
            />
          )}

          {section === 'visits' && (
            <VisitLogsView
              visits={filteredVisits}
              loading={loadingData && allVisits.length === 0}
              includeBots={includeBots}
              onIncludeBotsChange={setIncludeBots}
              onExportCsv={handleExportVisitsCsv}
            />
          )}
        </main>
      </div>

      {shareModalLink && (
        <ShareModal
          link={shareModalLink}
          onClose={() => setShareModalLink(null)}
          onCopy={handleCopy}
          onQuickLogShare={handleQuickLogShare}
        />
      )}

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
