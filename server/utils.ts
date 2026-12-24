import crypto from 'node:crypto';
import net from 'node:net';
import type { Request } from 'express';

export const ALLOWED_CHANNELS = [
  'facebook',
  'x',
  'linkedin',
  'whatsapp',
  'telegram',
  'other',
] as const;

export type ShareChannel = (typeof ALLOWED_CHANNELS)[number];

export const COUNTRY_NAMES_BN: Record<string, string> = {
  BD: 'বাংলাদেশ',
  IN: 'ভারত',
  US: 'যুক্তরাষ্ট্র',
  GB: 'যুক্তরাজ্য',
  CA: 'কানাডা',
  AU: 'অস্ট্রেলিয়া',
  MY: 'মালয়েশিয়া',
  SG: 'সিঙ্গাপুর',
  AE: 'সংযুক্ত আরব আমিরাত',
  SA: 'সৌদি আরব',
  QA: 'কাতার',
  KW: 'কুয়েত',
  OM: 'ওমান',
  DE: 'জার্মানি',
  FR: 'ফ্রান্স',
  IT: 'ইতালি',
  JP: 'জাপান',
  KR: 'দক্ষিণ কোরিয়া',
  NL: 'নেদারল্যান্ডস',
  SE: 'সুইডেন',
  XX: 'অজানা',
};

export function countryNameBn(code: string | null | undefined): string {
  if (!code) return 'অজানা';
  const upper = code.trim().toUpperCase();
  return COUNTRY_NAMES_BN[upper] || upper;
}

export function isValidHttpUrl(input: string): boolean {
  try {
    const parsed = new URL(input.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function normalizeSlug(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);
}

export function generateRandomSlug(length = 6): string {
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
  const bytes = crypto.randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i++) {
    out += alphabet[bytes[i] % alphabet.length];
  }
  return out;
}

export function normalizeChannel(input: unknown): ShareChannel | null {
  if (typeof input !== 'string') return null;
  const val = input.trim().toLowerCase();
  if (val === 'twitter' || val === 'x') return 'x';
  if (val === 'fb' || val === 'facebook') return 'facebook';
  if (val === 'li' || val === 'linkedin') return 'linkedin';
  if (val === 'wa' || val === 'whatsapp') return 'whatsapp';
  if (val === 'tg' || val === 'telegram') return 'telegram';
  if (val === 'other') return 'other';
  return null;
}

export function buildRedirectTargetUrl(
  destinationUrl: string,
  utmSource: string | null,
  utmMedium: string | null,
  utmCampaign: string | null,
  channel: ShareChannel | null,
): string | null {
  if (!isValidHttpUrl(destinationUrl)) {
    return null;
  }
  const target = new URL(destinationUrl);
  const resolvedSource = channel || utmSource;
  if (resolvedSource && !target.searchParams.has('utm_source')) {
    target.searchParams.set('utm_source', resolvedSource);
  }
  if (utmMedium && !target.searchParams.has('utm_medium')) {
    target.searchParams.set('utm_medium', utmMedium);
  } else if (channel && !target.searchParams.has('utm_medium')) {
    target.searchParams.set('utm_medium', 'social');
  }
  if (utmCampaign && !target.searchParams.has('utm_campaign')) {
    target.searchParams.set('utm_campaign', utmCampaign);
  }
  if (target.protocol !== 'http:' && target.protocol !== 'https:') {
    return null;
  }
  return target.toString();
}

export function detectPlatform(
  explicitChannel: ShareChannel | null,
  referrerUrl: string | null,
  userAgent: string,
): string {
  if (explicitChannel) {
    return explicitChannel;
  }

  const refLower = (referrerUrl || '').toLowerCase();
  const uaLower = (userAgent || '').toLowerCase();

  if (
    refLower.includes('facebook.com') ||
    refLower.includes('fb.com') ||
    refLower.includes('fb.me') ||
    refLower.includes('l.facebook.com') ||
    refLower.includes('m.facebook.com') ||
    uaLower.includes('fban') ||
    uaLower.includes('fbav')
  ) {
    return 'facebook';
  }
  if (
    refLower.includes('t.co') ||
    refLower.includes('twitter.com') ||
    refLower.includes('x.com') ||
    uaLower.includes('twitterandroid')
  ) {
    return 'x';
  }
  if (
    refLower.includes('linkedin.com') ||
    refLower.includes('lnkd.in') ||
    uaLower.includes('linkedinapp')
  ) {
    return 'linkedin';
  }
  if (
    refLower.includes('whatsapp.com') ||
    refLower.includes('wa.me') ||
    uaLower.includes('whatsapp')
  ) {
    return 'whatsapp';
  }
  if (
    refLower.includes('t.me') ||
    refLower.includes('telegram.org') ||
    refLower.includes('telegram.me') ||
    uaLower.includes('telegram')
  ) {
    return 'telegram';
  }
  if (
    refLower.includes('google.') ||
    refLower.includes('bing.com') ||
    refLower.includes('duckduckgo.com')
  ) {
    return 'google';
  }
  if (refLower.trim().length > 0) {
    return 'other';
  }
  return 'direct';
}

const BOT_PATTERNS = [
  /bot\b/i,
  /crawler/i,
  /spider/i,
  /slurp/i,
  /facebookexternalhit/i,
  /facebot/i,
  /twitterbot/i,
  /linkedinbot/i,
  /telegrambot/i,
  /discordbot/i,
  /slackbot/i,
  /pinterest/i,
  /preview/i,
  /headless/i,
  /lighthouse/i,
  /pagespeed/i,
  /uptimerobot/i,
  /pingdom/i,
  /curl\//i,
  /wget\//i,
  /python-requests/i,
  /axios\//i,
  /node-fetch/i,
  /go-http-client/i,
  /java\//i,
  /postmanruntime/i,
];

export function detectIsBot(userAgent: string): boolean {
  if (!userAgent || userAgent.trim().length < 8) {
    return true;
  }
  // WhatsApp in-app browser shares have "WhatsApp" but real mobile browsers have Mozilla/AppleWebKit.
  if (/whatsapp/i.test(userAgent) && !/mozilla\/5\.0/i.test(userAgent)) {
    return true;
  }
  for (const pattern of BOT_PATTERNS) {
    if (pattern.test(userAgent)) {
      return true;
    }
  }
  return false;
}

export function parseUserAgent(userAgent: string): {
  deviceType: 'mobile' | 'desktop' | 'tablet';
  browser: string;
  os: string;
} {
  const ua = userAgent || '';

  let deviceType: 'mobile' | 'desktop' | 'tablet' = 'desktop';
  if (/ipad|tablet|playbook|silk|(android(?!.*mobile))/i.test(ua)) {
    deviceType = 'tablet';
  } else if (
    /mobile|iphone|ipod|android|blackberry|iemobile|opera mini|windows phone/i.test(
      ua,
    )
  ) {
    deviceType = 'mobile';
  }

  let browser = 'অন্যান্য';
  if (/edg\//i.test(ua)) browser = 'Edge';
  else if (/opr\/|opera/i.test(ua)) browser = 'Opera';
  else if (/samsungbrowser/i.test(ua)) browser = 'Samsung Internet';
  else if (/fban|fbav/i.test(ua)) browser = 'Facebook App';
  else if (/firefox|fxios/i.test(ua)) browser = 'Firefox';
  else if (/chrome|crios/i.test(ua)) browser = 'Chrome';
  else if (/safari/i.test(ua)) browser = 'Safari';
  else if (/curl|wget|python|bot|spider|crawler/i.test(ua)) browser = 'Bot / Script';

  let os = 'অন্যান্য';
  if (/windows nt/i.test(ua)) os = 'Windows';
  else if (/iphone|ipad|ipod/i.test(ua)) os = 'iOS';
  else if (/android/i.test(ua)) os = 'Android';
  else if (/mac os x|macintosh/i.test(ua)) os = 'macOS';
  else if (/cros/i.test(ua)) os = 'ChromeOS';
  else if (/linux/i.test(ua)) os = 'Linux';

  return { deviceType, browser, os };
}

export function computeVisitorHash(
  ip: string,
  userAgent: string,
  salt: string,
): string {
  const normalizedIp = (ip || 'unknown').trim();
  const normalizedUa = (userAgent || '').trim().slice(0, 200);
  return crypto
    .createHmac('sha256', salt)
    .update(`${normalizedIp}|${normalizedUa}`)
    .digest('hex')
    .slice(0, 24);
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const keyBuf = Buffer.from(keyHex, 'hex');
    if (derived.length !== keyBuf.length) return false;
    return crypto.timingSafeEqual(derived, keyBuf);
  } catch {
    return false;
  }
}

export function timingSafeStringEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) {
    // Compare against itself to minimize timing leakage
    crypto.timingSafeEqual(bufA, bufA);
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function isPublicIp(ip: string): boolean {
  const cleaned = ip.replace(/^::ffff:/, '').trim();
  const ipVersion = net.isIP(cleaned);
  if (ipVersion === 0) return false;

  if (ipVersion === 4) {
    const parts = cleaned.split('.').map(Number);
    if (parts.length !== 4) return false;
    const [a, b] = parts;
    if (a === 10 || a === 127 || a === 0) return false;
    if (a === 169 && b === 254) return false;
    if (a === 172 && b >= 16 && b <= 31) return false;
    if (a === 192 && b === 168) return false;
    if (a === 100 && b >= 64 && b <= 127) return false;
    if (a >= 224) return false;
    return true;
  }

  // IPv6 loopback / private / link-local
  const lower = cleaned.toLowerCase();
  if (
    lower === '::1' ||
    lower === '::' ||
    lower.startsWith('fc') ||
    lower.startsWith('fd') ||
    lower.startsWith('fe80:')
  ) {
    return false;
  }
  return true;
}

export function extractClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim().length > 0) {
    const first = forwarded.split(',')[0].trim();
    if (first) return first;
  }
  const realIp = req.headers['x-real-ip'];
  if (typeof realIp === 'string' && realIp.trim().length > 0) {
    return realIp.trim();
  }
  return req.ip || req.socket.remoteAddress || '';
}

function headerStr(req: Request, name: string): string {
  const val = req.headers[name];
  if (typeof val === 'string') return val.trim();
  return '';
}

function decodeHeaderCity(raw: string): string {
  if (!raw) return '';
  try {
    return decodeURIComponent(raw).slice(0, 80);
  } catch {
    return raw.slice(0, 80);
  }
}

export interface GeoResult {
  countryCode: string;
  countryName: string;
  region: string;
  city: string;
}

export async function resolveGeoFromRequest(
  req: Request,
  clientIp: string,
): Promise<GeoResult> {
  // Prefer proxy / CDN geo headers first (zero outbound latency)
  const headerCountry = (
    headerStr(req, 'cf-ipcountry') ||
    headerStr(req, 'x-vercel-ip-country') ||
    headerStr(req, 'x-appengine-country') ||
    headerStr(req, 'x-geo-country') ||
    ''
  )
    .toUpperCase()
    .slice(0, 2);

  const headerRegion = decodeHeaderCity(
    headerStr(req, 'cf-region') ||
      headerStr(req, 'x-vercel-ip-country-region') ||
      headerStr(req, 'x-appengine-region'),
  );

  const headerCity = decodeHeaderCity(
    headerStr(req, 'cf-ipcity') ||
      headerStr(req, 'x-vercel-ip-city') ||
      headerStr(req, 'x-appengine-city') ||
      headerStr(req, 'x-geo-city'),
  );

  if (headerCountry && headerCountry !== 'XX' && headerCountry !== 'T1') {
    return {
      countryCode: headerCountry,
      countryName: countryNameBn(headerCountry),
      region: headerRegion,
      city: headerCity || 'অজানা',
    };
  }

  // Fallback safe lookup only for strictly validated public IPs
  const cleanIp = clientIp.replace(/^::ffff:/, '').trim();
  if (!isPublicIp(cleanIp)) {
    return {
      countryCode: 'XX',
      countryName: 'স্থানীয় / অজানা',
      region: '',
      city: 'স্থানীয় নেটওয়ার্ক',
    };
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1400);
    const url = new URL(`https://ipwho.is/${encodeURIComponent(cleanIp)}`);
    const resp = await fetch(url.toString(), {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    clearTimeout(timer);
    if (!resp.ok) {
      throw new Error('geo lookup failed');
    }
    const data = (await resp.json()) as {
      success?: boolean;
      country_code?: string;
      region?: string;
      city?: string;
    };
    if (data && data.success && data.country_code) {
      const code = String(data.country_code).toUpperCase().slice(0, 2);
      return {
        countryCode: code,
        countryName: countryNameBn(code),
        region: data.region ? String(data.region).slice(0, 80) : '',
        city: data.city ? String(data.city).slice(0, 80) : 'অজানা',
      };
    }
  } catch {
    // Graceful fallback if outbound geo lookup is unavailable or times out
  }

  return {
    countryCode: 'XX',
    countryName: 'অজানা',
    region: '',
    city: 'অজানা',
  };
}

export function escapeCsvCell(value: unknown): string {
  const str = value === null || value === undefined ? '' : String(value);
  // Prevent CSV formula injection
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  const escaped = safe.replace(/"/g, '""');
  return `"${escaped}"`;
}
