export type AuthMode = 'env' | 'claimed' | 'unclaimed';

export interface AuthStatus {
  mode: AuthMode;
  authenticated: boolean;
  envConfigured: boolean;
  hasClaimed: boolean;
}

export type TimeRange = '7d' | '30d' | 'all';
export type VisitMetric = 'total' | 'unique';
export type ShareChannel = 'facebook' | 'x' | 'linkedin' | 'whatsapp' | 'telegram';
export type NavSection = 'overview' | 'create' | 'links' | 'shares' | 'visits';

export interface LinkItem {
  id: number;
  slug: string;
  title: string;
  destination_url: string;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  status: 'active' | 'paused';
  is_demo: number;
  created_at: string;
  updated_at: string;
  total_visits?: number;
  unique_visitors?: number;
  bot_visits?: number;
  logged_shares?: number;
}

export interface AnalyticsOverview {
  range: TimeRange;
  includeBots: boolean;
  hasDemoData: boolean;
  totalLinks: number;
  kpis: {
    totalVisits: number;
    uniqueVisitors: number;
    botVisits: number;
    loggedShares: number;
    trackedChannelClicks: number;
    shareToClickRatio: number | null;
    topCountry: {
      code: string;
      name: string;
      total: number;
    } | null;
    topPlatform: {
      platform: string;
      total: number;
    } | null;
  };
  timeSeries: Array<{
    date: string;
    total: number;
    unique: number;
  }>;
  platforms: Array<{
    platform: string;
    total: number;
    unique: number;
  }>;
  countries: Array<{
    code: string;
    name: string;
    total: number;
    unique: number;
  }>;
  cities: Array<{
    code: string;
    countryName: string;
    city: string;
    total: number;
    unique: number;
  }>;
  devices: Array<{
    deviceType: string;
    total: number;
    unique: number;
  }>;
  browsers: Array<{
    browser: string;
    total: number;
    unique: number;
  }>;
  operatingSystems: Array<{
    os: string;
    total: number;
    unique: number;
  }>;
  channelComparison: Array<{
    channel: ShareChannel;
    clicks: number;
    uniqueClicks: number;
    shares: number;
    ratio: number | null;
  }>;
}

export interface VisitLogItem {
  id: number;
  docId?: string;
  link_id: number;
  slug: string;
  link_title: string;
  timestamp: string;
  referrer_url: string | null;
  platform: string;
  share_channel: string | null;
  country_code: string;
  country_name: string;
  region: string;
  city: string;
  device_type: 'mobile' | 'desktop' | 'tablet';
  browser: string;
  os: string;
  visitor_hash: string;
  is_bot: number;
  is_demo: number;
}

export interface ShareEventItem {
  id: number;
  docId?: string;
  link_id: number;
  slug: string;
  link_title: string;
  channel: string;
  source: 'manual' | 'webhook' | 'api';
  share_count: number;
  note: string | null;
  external_ref: string | null;
  timestamp: string;
  is_demo: number;
}

export interface WebhookStatus {
  configured: boolean;
  hint: string | null;
}
