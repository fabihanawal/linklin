import type { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  writeBatch,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import {
  db,
  PRIMARY_ADMIN_EMAIL,
  OperationType,
  handleFirestoreError,
} from './firebase';
import type {
  AnalyticsOverview,
  LinkItem,
  ShareChannel,
  ShareEventItem,
  TimeRange,
  VisitLogItem,
} from '../types';

export interface AdminMember {
  uid: string;
  email: string;
  role: 'admin';
  createdAt: string;
}

function tsToIso(value: unknown): string {
  if (!value) return new Date().toISOString();
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (typeof value === 'object' && value !== null && 'toDate' in value) {
    const fn = (value as { toDate: () => Date }).toDate;
    if (typeof fn === 'function') return fn().toISOString();
  }
  if (typeof value === 'string') return value;
  return new Date().toISOString();
}

export function isValidSlugClient(slug: string): boolean {
  return /^[a-z0-9][a-z0-9_-]{0,59}$/.test(slug);
}

export function normalizeSlugClient(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);
}

function generateSlug(length = 6): string {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  const buf = new Uint8Array(length);
  crypto.getRandomValues(buf);
  return Array.from(buf, (b) => chars[b % chars.length]).join('');
}

function generateDocId(prefix: string): string {
  const buf = new Uint8Array(10);
  crypto.getRandomValues(buf);
  const hex = Array.from(buf, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${prefix}_${hex}`;
}

export async function syncUserAndCheckAdmin(user: User): Promise<boolean> {
  if (!user.email || !user.emailVerified) {
    return false;
  }

  const userPath = `users/${user.uid}`;
  try {
    await setDoc(
      doc(db, 'users', user.uid),
      {
        uid: user.uid,
        email: user.email,
        displayName: (user.displayName || '').slice(0, 120),
        photoURL: (user.photoURL || '').slice(0, 1024),
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }

  const isPrimaryAdmin =
    user.email.trim().toLowerCase() === PRIMARY_ADMIN_EMAIL.toLowerCase();

  const adminRef = doc(db, 'admins', user.uid);
  const adminPath = `admins/${user.uid}`;

  if (isPrimaryAdmin) {
    try {
      const existingAdmin = await getDoc(adminRef);
      if (!existingAdmin.exists()) {
        await setDoc(adminRef, {
          uid: user.uid,
          email: user.email,
          role: 'admin',
          createdAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, adminPath);
    }
    return true;
  }

  try {
    const adminSnap = await getDoc(adminRef);
    return adminSnap.exists();
  } catch {
    return false;
  }
}

export async function fetchAllDataFromFirestore(): Promise<{
  links: LinkItem[];
  visits: VisitLogItem[];
  shareEvents: ShareEventItem[];
}> {
  let rawLinks: LinkItem[] = [];
  let rawVisits: VisitLogItem[] = [];
  let rawShares: ShareEventItem[] = [];

  try {
    const linksSnap = await getDocs(
      query(collection(db, 'links'), orderBy('createdAt', 'desc'), limit(200)),
    );
    rawLinks = linksSnap.docs.map((d, idx) => {
      const data = d.data();
      const slug = String(data.slug || d.id);
      return {
        id: idx + 1,
        slug,
        title: String(data.title || slug),
        destination_url: String(data.destinationUrl || ''),
        utm_source: data.utmSource ? String(data.utmSource) : null,
        utm_medium: data.utmMedium ? String(data.utmMedium) : null,
        utm_campaign: data.utmCampaign ? String(data.utmCampaign) : null,
        status: data.status === 'paused' ? 'paused' : 'active',
        is_demo: data.isDemo ? 1 : 0,
        created_at: tsToIso(data.createdAt),
        updated_at: tsToIso(data.updatedAt),
        total_visits: 0,
        unique_visitors: 0,
        bot_visits: 0,
        logged_shares: 0,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'links');
  }

  const slugToId = new Map(rawLinks.map((l) => [l.slug, l.id]));
  const slugToTitle = new Map(rawLinks.map((l) => [l.slug, l.title]));

  try {
    const visitsSnap = await getDocs(
      query(collection(db, 'visits'), orderBy('timestamp', 'desc'), limit(1500)),
    );
    rawVisits = visitsSnap.docs.map((d, idx) => {
      const data = d.data();
      const slug = String(data.linkSlug || '');
      return {
        id: idx + 1,
        docId: d.id,
        link_id: slugToId.get(slug) || 0,
        slug,
        link_title: String(data.linkTitle || slugToTitle.get(slug) || slug),
        timestamp: tsToIso(data.timestamp),
        referrer_url: data.referrerUrl ? String(data.referrerUrl) : null,
        platform: String(data.platform || 'direct'),
        share_channel: data.shareChannel ? String(data.shareChannel) : null,
        country_code: String(data.countryCode || 'XX'),
        country_name: String(data.countryName || 'অজানা'),
        region: String(data.region || ''),
        city: String(data.city || 'অজানা'),
        device_type:
          data.deviceType === 'mobile' || data.deviceType === 'tablet'
            ? data.deviceType
            : 'desktop',
        browser: String(data.browser || 'অন্যান্য'),
        os: String(data.os || 'অন্যান্য'),
        visitor_hash: String(data.visitorHash || ''),
        is_bot: data.isBot ? 1 : 0,
        is_demo: data.isDemo ? 1 : 0,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'visits');
  }

  try {
    const sharesSnap = await getDocs(
      query(
        collection(db, 'shareEvents'),
        orderBy('timestamp', 'desc'),
        limit(500),
      ),
    );
    rawShares = sharesSnap.docs.map((d, idx) => {
      const data = d.data();
      const slug = String(data.linkSlug || '');
      return {
        id: idx + 1,
        docId: d.id,
        link_id: slugToId.get(slug) || 0,
        slug,
        link_title: String(data.linkTitle || slugToTitle.get(slug) || slug),
        channel: String(data.channel || 'other'),
        source:
          data.source === 'webhook' || data.source === 'api'
            ? data.source
            : 'manual',
        share_count: Number(data.shareCount || 1),
        note: data.note ? String(data.note) : null,
        external_ref: data.externalRef ? String(data.externalRef) : null,
        timestamp: tsToIso(data.timestamp),
        is_demo: data.isDemo ? 1 : 0,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'shareEvents');
  }

  // Aggregate per-link stats cleanly
  const visitsBySlug = new Map<
    string,
    { total: number; bots: number; uniques: Set<string> }
  >();
  for (const v of rawVisits) {
    let agg = visitsBySlug.get(v.slug);
    if (!agg) {
      agg = { total: 0, bots: 0, uniques: new Set() };
      visitsBySlug.set(v.slug, agg);
    }
    if (v.is_bot === 1) {
      agg.bots++;
    } else {
      agg.total++;
      if (v.visitor_hash) agg.uniques.add(v.visitor_hash);
    }
  }

  const sharesBySlug = new Map<string, number>();
  for (const s of rawShares) {
    sharesBySlug.set(s.slug, (sharesBySlug.get(s.slug) || 0) + s.share_count);
  }

  const links = rawLinks.map((l) => {
    const vAgg = visitsBySlug.get(l.slug);
    return {
      ...l,
      total_visits: vAgg?.total || 0,
      unique_visitors: vAgg?.uniques.size || 0,
      bot_visits: vAgg?.bots || 0,
      logged_shares: sharesBySlug.get(l.slug) || 0,
    };
  });

  return { links, visits: rawVisits, shareEvents: rawShares };
}

export function buildAnalyticsOverview(
  links: LinkItem[],
  allVisits: VisitLogItem[],
  allShareEvents: ShareEventItem[],
  range: TimeRange,
  selectedSlug: string,
  includeBots: boolean,
): {
  overview: AnalyticsOverview;
  filteredVisits: VisitLogItem[];
  filteredShares: ShareEventItem[];
} {
  const now = Date.now();
  const cutoffMs =
    range === '7d'
      ? now - 7 * 24 * 60 * 60 * 1000
      : range === '30d'
        ? now - 30 * 24 * 60 * 60 * 1000
        : 0;

  const scopedVisitsAll = allVisits.filter((v) => {
    if (selectedSlug && v.slug !== selectedSlug) return false;
    if (cutoffMs && new Date(v.timestamp).getTime() < cutoffMs) return false;
    return true;
  });

  const filteredVisits = scopedVisitsAll.filter((v) =>
    includeBots ? true : v.is_bot === 0,
  );

  const filteredShares = allShareEvents.filter((s) => {
    if (selectedSlug && s.slug !== selectedSlug) return false;
    if (cutoffMs && new Date(s.timestamp).getTime() < cutoffMs) return false;
    return true;
  });

  const botVisits = scopedVisitsAll.filter((v) => v.is_bot === 1).length;
  const totalVisits = filteredVisits.length;
  const uniqueSet = new Set(
    filteredVisits.map((v) => v.visitor_hash).filter(Boolean),
  );
  const uniqueVisitors = uniqueSet.size;
  const loggedShares = filteredShares.reduce((sum, s) => sum + s.share_count, 0);

  const socialChannels: ShareChannel[] = [
    'facebook',
    'x',
    'linkedin',
    'whatsapp',
    'telegram',
  ];
  const socialSet = new Set<string>(socialChannels);
  const trackedChannelClicks = filteredVisits.filter((v) =>
    socialSet.has(v.platform),
  ).length;
  const shareToClickRatio =
    loggedShares > 0
      ? Number((trackedChannelClicks / loggedShares).toFixed(2))
      : null;

  // Time series
  const dailyMap = new Map<string, { total: number; uniques: Set<string> }>();
  for (const v of filteredVisits) {
    const dayKey = v.timestamp.slice(0, 10);
    let bucket = dailyMap.get(dayKey);
    if (!bucket) {
      bucket = { total: 0, uniques: new Set() };
      dailyMap.set(dayKey, bucket);
    }
    bucket.total++;
    if (v.visitor_hash) bucket.uniques.add(v.visitor_hash);
  }

  let timeSeries: Array<{ date: string; total: number; unique: number }> = [];
  if (range === '7d' || range === '30d') {
    const days = range === '7d' ? 7 : 30;
    const today = new Date();
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(today.getTime() - i * 24 * 60 * 60 * 1000);
      const key = d.toISOString().slice(0, 10);
      const bucket = dailyMap.get(key);
      timeSeries.push({
        date: key,
        total: bucket?.total || 0,
        unique: bucket?.uniques.size || 0,
      });
    }
  } else {
    timeSeries = [...dailyMap.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, bucket]) => ({
        date,
        total: bucket.total,
        unique: bucket.uniques.size,
      }));
  }

  const groupCounts = (
    items: VisitLogItem[],
    keyFn: (v: VisitLogItem) => string,
  ) => {
    const m = new Map<string, { total: number; uniques: Set<string>; sample: VisitLogItem }>();
    for (const v of items) {
      const k = keyFn(v);
      let entry = m.get(k);
      if (!entry) {
        entry = { total: 0, uniques: new Set(), sample: v };
        m.set(k, entry);
      }
      entry.total++;
      if (v.visitor_hash) entry.uniques.add(v.visitor_hash);
    }
    return [...m.entries()].sort((a, b) => b[1].total - a[1].total);
  };

  const platforms = groupCounts(filteredVisits, (v) => v.platform).map(
    ([platform, info]) => ({
      platform,
      total: info.total,
      unique: info.uniques.size,
    }),
  );

  const countries = groupCounts(
    filteredVisits,
    (v) => `${v.country_code}|${v.country_name}`,
  )
    .slice(0, 12)
    .map(([, info]) => ({
      code: info.sample.country_code,
      name: info.sample.country_name,
      total: info.total,
      unique: info.uniques.size,
    }));

  const cities = groupCounts(
    filteredVisits,
    (v) => `${v.country_code}|${v.city}`,
  )
    .slice(0, 12)
    .map(([, info]) => ({
      code: info.sample.country_code,
      countryName: info.sample.country_name,
      city: info.sample.city,
      total: info.total,
      unique: info.uniques.size,
    }));

  const devices = groupCounts(filteredVisits, (v) => v.device_type).map(
    ([deviceType, info]) => ({
      deviceType,
      total: info.total,
      unique: info.uniques.size,
    }),
  );

  const browsers = groupCounts(filteredVisits, (v) => v.browser)
    .slice(0, 8)
    .map(([browser, info]) => ({
      browser,
      total: info.total,
      unique: info.uniques.size,
    }));

  const operatingSystems = groupCounts(filteredVisits, (v) => v.os)
    .slice(0, 8)
    .map(([os, info]) => ({
      os,
      total: info.total,
      unique: info.uniques.size,
    }));

  const shareCountByChannel = new Map<string, number>();
  for (const s of filteredShares) {
    shareCountByChannel.set(
      s.channel,
      (shareCountByChannel.get(s.channel) || 0) + s.share_count,
    );
  }
  const platformMap = new Map(platforms.map((p) => [p.platform, p]));

  const channelComparison = socialChannels.map((channel) => {
    const p = platformMap.get(channel);
    const clicks = p?.total || 0;
    const uniqueClicks = p?.unique || 0;
    const shares = shareCountByChannel.get(channel) || 0;
    return {
      channel,
      clicks,
      uniqueClicks,
      shares,
      ratio: shares > 0 ? Number((clicks / shares).toFixed(2)) : null,
    };
  });

  const hasDemoData = links.some((l) => l.is_demo === 1);

  return {
    overview: {
      range,
      includeBots,
      hasDemoData,
      totalLinks: links.length,
      kpis: {
        totalVisits,
        uniqueVisitors,
        botVisits,
        loggedShares,
        trackedChannelClicks,
        shareToClickRatio,
        topCountry: countries[0]
          ? {
              code: countries[0].code,
              name: countries[0].name,
              total: countries[0].total,
            }
          : null,
        topPlatform: platforms[0]
          ? {
              platform: platforms[0].platform,
              total: platforms[0].total,
            }
          : null,
      },
      timeSeries,
      platforms,
      countries,
      cities,
      devices,
      browsers,
      operatingSystems,
      channelComparison,
    },
    filteredVisits,
    filteredShares,
  };
}

export async function createLinkInFirestore(
  input: {
    title: string;
    destinationUrl: string;
    slug?: string;
    utmSource?: string;
    utmMedium?: string;
    utmCampaign?: string;
  },
  ownerUid: string,
): Promise<LinkItem> {
  const reserved = new Set(['api', 'r', 'assets', 'src', 'favicon']);
  let slug = input.slug ? normalizeSlugClient(input.slug) : '';

  if (slug) {
    if (!isValidSlugClient(slug) || reserved.has(slug)) {
      throw new Error('অবৈধ স্লাগ। শুধুমাত্র ইংরেজি ছোট হাতের অক্ষর, সংখ্যা, - ও _ ব্যবহার করুন।');
    }
    const existing = await getDoc(doc(db, 'links', slug));
    if (existing.exists()) {
      throw new Error('এই শর্ট কোড / স্লাগটি ইতিমধ্যে ব্যবহৃত হচ্ছে। অন্য একটি স্লাগ দিন।');
    }
  } else {
    slug = generateSlug(6);
    for (let i = 0; i < 4; i++) {
      const existing = await getDoc(doc(db, 'links', slug));
      if (!existing.exists()) break;
      slug = generateSlug(7);
    }
  }

  const linkPath = `links/${slug}`;
  try {
    await setDoc(doc(db, 'links', slug), {
      slug,
      title: input.title.trim().slice(0, 140),
      destinationUrl: input.destinationUrl.trim().slice(0, 2048),
      utmSource: input.utmSource?.trim().slice(0, 80) || null,
      utmMedium: input.utmMedium?.trim().slice(0, 80) || null,
      utmCampaign: input.utmCampaign?.trim().slice(0, 100) || null,
      status: 'active',
      isDemo: false,
      ownerUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, linkPath);
  }

  const nowIso = new Date().toISOString();
  return {
    id: Date.now(),
    slug,
    title: input.title.trim(),
    destination_url: input.destinationUrl.trim(),
    utm_source: input.utmSource?.trim() || null,
    utm_medium: input.utmMedium?.trim() || null,
    utm_campaign: input.utmCampaign?.trim() || null,
    status: 'active',
    is_demo: 0,
    created_at: nowIso,
    updated_at: nowIso,
    total_visits: 0,
    unique_visitors: 0,
    bot_visits: 0,
    logged_shares: 0,
  };
}

export async function toggleLinkStatusInFirestore(
  slug: string,
  nextStatus: 'active' | 'paused',
): Promise<void> {
  const path = `links/${slug}`;
  try {
    await updateDoc(doc(db, 'links', slug), {
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteLinkInFirestore(slug: string): Promise<void> {
  const path = `links/${slug}`;
  try {
    await deleteDoc(doc(db, 'links', slug));
    const [visitsSnap, sharesSnap] = await Promise.all([
      getDocs(query(collection(db, 'visits'), where('linkSlug', '==', slug), limit(400))),
      getDocs(query(collection(db, 'shareEvents'), where('linkSlug', '==', slug), limit(200))),
    ]);
    const refs = [
      ...visitsSnap.docs.map((d) => d.ref),
      ...sharesSnap.docs.map((d) => d.ref),
    ];
    for (let i = 0; i < refs.length; i += 400) {
      const batch = writeBatch(db);
      for (const ref of refs.slice(i, i + 400)) {
        batch.delete(ref);
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function logShareEventInFirestore(
  input: {
    linkSlug: string;
    linkTitle: string;
    channel: ShareChannel | 'other';
    source: 'manual' | 'webhook' | 'api';
    shareCount: number;
    note?: string;
  },
  ownerUid: string,
): Promise<void> {
  const id = generateDocId('sh');
  const path = `shareEvents/${id}`;
  try {
    await setDoc(doc(db, 'shareEvents', id), {
      linkSlug: input.linkSlug,
      linkTitle: input.linkTitle.slice(0, 140),
      channel: input.channel,
      source: input.source,
      shareCount: Math.max(1, Math.min(100000, Math.round(input.shareCount))),
      note: input.note?.trim().slice(0, 300) || null,
      externalRef: null,
      timestamp: serverTimestamp(),
      isDemo: false,
      ownerUid,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteShareEventInFirestore(docId: string): Promise<void> {
  const path = `shareEvents/${docId}`;
  try {
    await deleteDoc(doc(db, 'shareEvents', docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// Quota-conscious Bengali demo dataset seeder & clearer
const DEMO_LINKS = [
  {
    slug: 'eid-offer-2026',
    title: 'ঈদ উৎসব বিশেষ ছাড় ক্যাম্পেইন',
    destinationUrl: 'https://example.com/eid-offer',
    utmSource: 'social',
    utmMedium: 'campaign',
    utmCampaign: 'eid_festival_2026',
    status: 'active' as const,
  },
  {
    slug: 'bangla-seo-guide',
    title: 'বাংলা এসইও ও কনটেন্ট গাইড',
    destinationUrl: 'https://example.com/blog/bangla-seo-guide',
    utmSource: 'newsletter',
    utmMedium: 'email',
    utmCampaign: 'seo_guide_q4',
    status: 'active' as const,
  },
  {
    slug: 'product-launch-live',
    title: 'নতুন প্রোডাক্ট লঞ্চ লাইভ সেশন',
    destinationUrl: 'https://example.com/launch-event',
    utmSource: 'facebook',
    utmMedium: 'social',
    utmCampaign: 'product_launch_2026',
    status: 'active' as const,
  },
  {
    slug: 'tech-podcast-ep12',
    title: 'টেক পডকাস্ট পর্ব ১২: ওয়েব স্পিড',
    destinationUrl: 'https://example.com/podcast/episode-12',
    utmSource: 'telegram',
    utmMedium: 'community',
    utmCampaign: 'podcast_s1',
    status: 'active' as const,
  },
  {
    slug: 'annual-report-bn',
    title: 'বার্ষিক ডিজিটাল মার্কেটিং রিপোর্ট',
    destinationUrl: 'https://example.com/reports/annual-2026',
    utmSource: 'linkedin',
    utmMedium: 'social',
    utmCampaign: 'annual_report',
    status: 'active' as const,
  },
  {
    slug: 'beta-signup-closed',
    title: 'বেটা টেস্টিং সাইনআপ (বিরতিতে)',
    destinationUrl: 'https://example.com/beta',
    utmSource: 'x',
    utmMedium: 'social',
    utmCampaign: 'beta_v1',
    status: 'paused' as const,
  },
];

const DEMO_LOCS = [
  { code: 'BD', name: 'বাংলাদেশ', region: 'Dhaka', city: 'ঢাকা', w: 42 },
  { code: 'BD', name: 'বাংলাদেশ', region: 'Chattogram', city: 'চট্টগ্রাম', w: 14 },
  { code: 'BD', name: 'বাংলাদেশ', region: 'Sylhet', city: 'সিলেট', w: 8 },
  { code: 'BD', name: 'বাংলাদেশ', region: 'Rajshahi', city: 'রাজশাহী', w: 5 },
  { code: 'IN', name: 'ভারত', region: 'West Bengal', city: 'কলকাতা', w: 10 },
  { code: 'GB', name: 'যুক্তরাজ্য', region: 'London', city: 'লন্ডন', w: 6 },
  { code: 'US', name: 'যুক্তরাষ্ট্র', region: 'New York', city: 'নিউ ইয়র্ক', w: 5 },
  { code: 'MY', name: 'মালয়েশিয়া', region: 'Kuala Lumpur', city: 'কুয়ালালামপুর', w: 5 },
  { code: 'AE', name: 'সংযুক্ত আরব আমিরাত', region: 'Dubai', city: 'দুবাই', w: 5 },
];

const DEMO_PLATS = [
  { p: 'facebook', r: 'https://l.facebook.com/', w: 34 },
  { p: 'whatsapp', r: 'https://wa.me/', w: 22 },
  { p: 'linkedin', r: 'https://www.linkedin.com/', w: 13 },
  { p: 'telegram', r: 'https://t.me/', w: 12 },
  { p: 'x', r: 'https://t.co/', w: 9 },
  { p: 'google', r: 'https://www.google.com/', w: 5 },
  { p: 'direct', r: null, w: 5 },
];

const DEMO_DEVS = [
  { t: 'mobile' as const, b: 'Chrome', o: 'Android', w: 40 },
  { t: 'mobile' as const, b: 'Facebook App', o: 'Android', w: 14 },
  { t: 'mobile' as const, b: 'Safari', o: 'iOS', w: 12 },
  { t: 'desktop' as const, b: 'Chrome', o: 'Windows', w: 18 },
  { t: 'desktop' as const, b: 'Safari', o: 'macOS', w: 7 },
  { t: 'desktop' as const, b: 'Firefox', o: 'Windows', w: 5 },
  { t: 'tablet' as const, b: 'Safari', o: 'iOS', w: 4 },
];

function pickW<T extends { w: number }>(items: T[]): T {
  const total = items.reduce((s, i) => s + i.w, 0);
  let r = Math.random() * total;
  for (const item of items) {
    r -= item.w;
    if (r <= 0) return item;
  }
  return items[0];
}

export async function clearDemoDataInFirestore(): Promise<void> {
  try {
    const [visitsSnap, sharesSnap, linksSnap] = await Promise.all([
      getDocs(query(collection(db, 'visits'), where('isDemo', '==', true), limit(500))),
      getDocs(query(collection(db, 'shareEvents'), where('isDemo', '==', true), limit(200))),
      getDocs(query(collection(db, 'links'), where('isDemo', '==', true), limit(100))),
    ]);

    const refs = [
      ...visitsSnap.docs.map((d) => d.ref),
      ...sharesSnap.docs.map((d) => d.ref),
      ...linksSnap.docs.map((d) => d.ref),
    ];

    for (let i = 0; i < refs.length; i += 400) {
      const batch = writeBatch(db);
      for (const ref of refs.slice(i, i + 400)) {
        batch.delete(ref);
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'demo_cleanup');
  }
}

export async function seedDemoDataInFirestore(ownerUid: string): Promise<void> {
  await clearDemoDataInFirestore();

  const nowMs = Date.now();
  try {
    // 1. Seed demo links first (so visits/shareEvents pass exists() rule check!)
    const linksBatch = writeBatch(db);
    for (let i = 0; i < DEMO_LINKS.length; i++) {
      const item = DEMO_LINKS[i];
      const createdAt = Timestamp.fromMillis(
        nowMs - (30 - i * 3) * 24 * 60 * 60 * 1000,
      );
      linksBatch.set(doc(db, 'links', item.slug), {
        slug: item.slug,
        title: item.title,
        destinationUrl: item.destinationUrl,
        utmSource: item.utmSource,
        utmMedium: item.utmMedium,
        utmCampaign: item.utmCampaign,
        status: item.status,
        isDemo: true,
        ownerUid,
        createdAt,
        updatedAt: serverTimestamp(),
      });
    }
    await linksBatch.commit();

    // 2. Seed compact realistic 30-day visits (180 records)
    const visitorPool = Array.from({ length: 110 }, (_, i) =>
      `demo_${i.toString(16).padStart(4, '0')}a1b2c3d4`,
    );
    const visitsBatch = writeBatch(db);
    for (let dayOffset = 29; dayOffset >= 0; dayOffset--) {
      const count = dayOffset < 7 ? 8 : 5;
      for (let v = 0; v < count; v++) {
        const link = DEMO_LINKS[(dayOffset + v * 2) % (DEMO_LINKS.length - 1)];
        const loc = pickW(DEMO_LOCS);
        const plat = pickW(DEMO_PLATS);
        const dev = pickW(DEMO_DEVS);
        const isBot = Math.random() < 0.08;
        const tsMs =
          nowMs -
          dayOffset * 24 * 60 * 60 * 1000 -
          Math.floor(Math.random() * 14 * 60 * 60 * 1000);
        const safeTsMs = Math.min(tsMs, nowMs - 2000);
        const visitId = generateDocId('vd');
        const visitorHash = isBot
          ? `bot_${visitId.slice(-12)}`
          : visitorPool[Math.floor(Math.random() * visitorPool.length)];
        const social =
          plat.p === 'facebook' ||
          plat.p === 'whatsapp' ||
          plat.p === 'linkedin' ||
          plat.p === 'telegram' ||
          plat.p === 'x';

        visitsBatch.set(doc(db, 'visits', visitId), {
          linkSlug: link.slug,
          linkTitle: link.title,
          timestamp: Timestamp.fromMillis(safeTsMs),
          referrerUrl: plat.r,
          platform: plat.p,
          shareChannel: social ? plat.p : null,
          countryCode: loc.code,
          countryName: loc.name,
          region: loc.region,
          city: loc.city,
          deviceType: dev.t,
          browser: isBot ? 'Bot / Script' : dev.b,
          os: isBot ? 'অন্যান্য' : dev.o,
          visitorHash,
          isBot,
          isDemo: true,
        });
      }
    }
    await visitsBatch.commit();

    // 3. Seed logged share events
    const demoShares: Array<{
      slug: string;
      title: string;
      channel: ShareChannel;
      source: 'manual' | 'webhook' | 'api';
      count: number;
      note: string;
      daysAgo: number;
    }> = [
      { slug: 'eid-offer-2026', title: 'ঈদ উৎসব বিশেষ ছাড় ক্যাম্পেইন', channel: 'facebook', source: 'manual', count: 14, note: 'মূল পেজ ও ৩টি কমিউনিটি গ্রুপে শেয়ার', daysAgo: 2 },
      { slug: 'eid-offer-2026', title: 'ঈদ উৎসব বিশেষ ছাড় ক্যাম্পেইন', channel: 'whatsapp', source: 'manual', count: 18, note: 'ব্রডকাস্ট লিস্টে পাঠানো হয়েছে', daysAgo: 4 },
      { slug: 'eid-offer-2026', title: 'ঈদ উৎসব বিশেষ ছাড় ক্যাম্পেইন', channel: 'telegram', source: 'webhook', count: 9, note: 'অটো-পোস্ট চ্যানেল ওয়েবহুক', daysAgo: 1 },
      { slug: 'bangla-seo-guide', title: 'বাংলা এসইও ও কনটেন্ট গাইড', channel: 'linkedin', source: 'api', count: 11, note: 'টিম মেম্বারদের প্রোফাইল শেয়ার', daysAgo: 6 },
      { slug: 'bangla-seo-guide', title: 'বাংলা এসইও ও কনটেন্ট গাইড', channel: 'x', source: 'manual', count: 7, note: 'থ্রেড আকারে পোস্ট করা হয়েছে', daysAgo: 5 },
      { slug: 'product-launch-live', title: 'নতুন প্রোডাক্ট লঞ্চ লাইভ সেশন', channel: 'facebook', source: 'webhook', count: 10, note: 'লাইভ ইভেন্ট রিমাইন্ডার', daysAgo: 3 },
      { slug: 'product-launch-live', title: 'নতুন প্রোডাক্ট লঞ্চ লাইভ সেশন', channel: 'whatsapp', source: 'manual', count: 12, note: 'গ্রাহক গ্রুপে শেয়ার', daysAgo: 7 },
      { slug: 'tech-podcast-ep12', title: 'টেক পডকাস্ট পর্ব ১২: ওয়েব স্পিড', channel: 'telegram', source: 'webhook', count: 15, note: 'পডকাস্ট সাবস্ক্রাইবার চ্যানেল', daysAgo: 12 },
      { slug: 'annual-report-bn', title: 'বার্ষিক ডিজিটাল মার্কেটিং রিপোর্ট', channel: 'linkedin', source: 'manual', count: 9, note: 'বার্ষিক রিপোর্ট সারাংশ পোস্ট', daysAgo: 18 },
    ];

    const sharesBatch = writeBatch(db);
    for (const s of demoShares) {
      const id = generateDocId('sd');
      const tsMs = nowMs - s.daysAgo * 24 * 60 * 60 * 1000 - 3600000;
      sharesBatch.set(doc(db, 'shareEvents', id), {
        linkSlug: s.slug,
        linkTitle: s.title,
        channel: s.channel,
        source: s.source,
        shareCount: s.count,
        note: s.note,
        externalRef: s.source === 'webhook' ? `wh_${id.slice(-8)}` : null,
        timestamp: Timestamp.fromMillis(tsMs),
        isDemo: true,
        ownerUid,
      });
    }
    await sharesBatch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'demo_seed');
  }
}

// Formula-safe CSV export helpers with UTF-8 BOM for Bengali support in Excel
function escapeCsvCell(value: unknown): string {
  const str = value === null || value === undefined ? '' : String(value);
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

function triggerCsvDownload(csvText: string, filename: string): void {
  const blob = new Blob([`\uFEFF${csvText}`], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportLinksCsvClient(links: LinkItem[]): void {
  const headers = [
    'স্লাগ',
    'শিরোনাম',
    'মূল URL',
    'UTM Source',
    'UTM Medium',
    'UTM Campaign',
    'অবস্থা',
    'মোট ভিজিট',
    'ইউনিক ভিজিটর',
    'লগড শেয়ার',
    'তৈরির সময়',
  ];
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...links.map((l) =>
      [
        l.slug,
        l.title,
        l.destination_url,
        l.utm_source || '',
        l.utm_medium || '',
        l.utm_campaign || '',
        l.status === 'active' ? 'সক্রিয়' : 'বিরতি',
        l.total_visits || 0,
        l.unique_visitors || 0,
        l.logged_shares || 0,
        l.created_at,
      ]
        .map(escapeCsvCell)
        .join(','),
    ),
  ];
  triggerCsvDownload(lines.join('\r\n'), 'linkpulse-links.csv');
}

export function exportVisitsCsvClient(visits: VisitLogItem[]): void {
  const headers = [
    'সময়',
    'স্লাগ',
    'লিংক শিরোনাম',
    'প্ল্যাটফর্ম',
    'শেয়ার চ্যানেল',
    'রেফারার URL',
    'দেশ',
    'শহর',
    'ডিভাইস',
    'ব্রাউজার',
    'অপারেটিং সিস্টেম',
    'বট/ক্রলার',
    'ভিজিটর হ্যাশ',
  ];
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...visits.map((v) =>
      [
        v.timestamp,
        v.slug,
        v.link_title,
        v.platform,
        v.share_channel || '',
        v.referrer_url || '',
        v.country_name,
        v.city,
        v.device_type === 'mobile'
          ? 'মোবাইল'
          : v.device_type === 'tablet'
            ? 'ট্যাবলেট'
            : 'ডেস্কটপ',
        v.browser,
        v.os,
        v.is_bot === 1 ? 'হ্যাঁ' : 'না',
        v.visitor_hash,
      ]
        .map(escapeCsvCell)
        .join(','),
    ),
  ];
  triggerCsvDownload(lines.join('\r\n'), 'linkpulse-visits.csv');
}
