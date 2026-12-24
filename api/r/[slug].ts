import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';

type VercelReq = IncomingMessage & {
  query?: Record<string, string | string[] | undefined>;
};

type VercelRes = ServerResponse & {
  status: (code: number) => VercelRes;
  send: (body: string) => VercelRes;
};

interface FirebaseConfigFile {
  projectId: string;
  apiKey: string;
  firestoreDatabaseId: string;
}

const COUNTRY_NAMES_BN: Record<string, string> = {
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

function loadFirebaseConfig(): FirebaseConfigFile {
  const envProjectId = process.env.FIREBASE_PROJECT_ID?.trim();
  const envApiKey = process.env.FIREBASE_API_KEY?.trim();
  const envDbId = process.env.FIREBASE_DATABASE_ID?.trim();
  if (envProjectId && envApiKey && envDbId) {
    return {
      projectId: envProjectId,
      apiKey: envApiKey,
      firestoreDatabaseId: envDbId,
    };
  }
  const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  return JSON.parse(fs.readFileSync(configPath, 'utf8')) as FirebaseConfigFile;
}

function getHeader(req: IncomingMessage, name: string): string {
  const val = req.headers[name];
  if (typeof val === 'string') return val.trim();
  if (Array.isArray(val) && val[0]) return val[0].trim();
  return '';
}

function decodeHeaderText(raw: string): string {
  if (!raw) return '';
  try {
    return decodeURIComponent(raw).slice(0, 80);
  } catch {
    return raw.slice(0, 80);
  }
}

function isValidHttpUrl(input: string): boolean {
  try {
    const parsed = new URL(input.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function normalizeSlug(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);
}

function normalizeChannel(input: string | null | undefined): string | null {
  if (!input) return null;
  const val = input.trim().toLowerCase();
  if (val === 'twitter' || val === 'x') return 'x';
  if (val === 'fb' || val === 'facebook') return 'facebook';
  if (val === 'li' || val === 'linkedin') return 'linkedin';
  if (val === 'wa' || val === 'whatsapp') return 'whatsapp';
  if (val === 'tg' || val === 'telegram') return 'telegram';
  if (val === 'other') return 'other';
  return null;
}

function getStringField(
  fields: Record<string, Record<string, unknown>> | undefined,
  key: string,
): string | null {
  const entry = fields?.[key];
  return entry && typeof entry.stringValue === 'string' ? entry.stringValue : null;
}

function toFirestoreValue(value: string | boolean | null): Record<string, unknown> {
  if (value === null || value === undefined) return { nullValue: null };
  if (typeof value === 'boolean') return { booleanValue: value };
  return { stringValue: value };
}

function detectIsBot(ua: string): boolean {
  if (!ua || ua.trim().length < 8) return true;
  if (/whatsapp/i.test(ua) && !/mozilla\/5\.0/i.test(ua)) return true;
  return BOT_PATTERNS.some((p) => p.test(ua));
}

function detectPlatform(
  explicitChannel: string | null,
  referrerUrl: string | null,
  userAgent: string,
): string {
  if (explicitChannel) return explicitChannel;
  const ref = (referrerUrl || '').toLowerCase();
  const ua = (userAgent || '').toLowerCase();
  if (
    ref.includes('facebook.com') ||
    ref.includes('fb.com') ||
    ref.includes('fb.me') ||
    ua.includes('fban') ||
    ua.includes('fbav')
  ) {
    return 'facebook';
  }
  if (ref.includes('t.co') || ref.includes('twitter.com') || ref.includes('x.com')) {
    return 'x';
  }
  if (ref.includes('linkedin.com') || ref.includes('lnkd.in')) return 'linkedin';
  if (ref.includes('whatsapp.com') || ref.includes('wa.me') || ua.includes('whatsapp')) {
    return 'whatsapp';
  }
  if (ref.includes('t.me') || ref.includes('telegram.org') || ua.includes('telegram')) {
    return 'telegram';
  }
  if (ref.includes('google.') || ref.includes('bing.com') || ref.includes('duckduckgo.com')) {
    return 'google';
  }
  return ref.trim().length > 0 ? 'other' : 'direct';
}

function parseUserAgent(ua: string): {
  deviceType: 'mobile' | 'desktop' | 'tablet';
  browser: string;
  os: string;
} {
  let deviceType: 'mobile' | 'desktop' | 'tablet' = 'desktop';
  if (/ipad|tablet|playbook|silk|(android(?!.*mobile))/i.test(ua)) {
    deviceType = 'tablet';
  } else if (/mobile|iphone|ipod|android|blackberry|iemobile|opera mini|windows phone/i.test(ua)) {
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

function isPublicIp(ip: string): boolean {
  const cleaned = ip.replace(/^::ffff:/, '').trim();
  const ver = net.isIP(cleaned);
  if (ver === 0) return false;
  if (ver === 4) {
    const [a, b] = cleaned.split('.').map(Number);
    if (a === 10 || a === 127 || a === 0 || a >= 224) return false;
    if (a === 169 && b === 254) return false;
    if (a === 172 && b >= 16 && b <= 31) return false;
    if (a === 192 && b === 168) return false;
    if (a === 100 && b >= 64 && b <= 127) return false;
    return true;
  }
  const lower = cleaned.toLowerCase();
  return !(
    lower === '::1' ||
    lower === '::' ||
    lower.startsWith('fc') ||
    lower.startsWith('fd') ||
    lower.startsWith('fe80:')
  );
}

async function resolveGeo(req: IncomingMessage, clientIp: string) {
  const code = (
    getHeader(req, 'x-vercel-ip-country') ||
    getHeader(req, 'cf-ipcountry') ||
    getHeader(req, 'x-geo-country')
  )
    .toUpperCase()
    .slice(0, 2);
  const region = decodeHeaderText(
    getHeader(req, 'x-vercel-ip-country-region') || getHeader(req, 'cf-region'),
  );
  const city = decodeHeaderText(
    getHeader(req, 'x-vercel-ip-city') || getHeader(req, 'cf-ipcity'),
  );

  if (code && code !== 'XX' && code !== 'T1') {
    return {
      countryCode: code,
      countryName: COUNTRY_NAMES_BN[code] || code,
      region,
      city: city || 'অজানা',
    };
  }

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
    const resp = await fetch(`https://ipwho.is/${encodeURIComponent(cleanIp)}`, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    clearTimeout(timer);
    if (resp.ok) {
      const data = (await resp.json()) as {
        success?: boolean;
        country_code?: string;
        region?: string;
        city?: string;
      };
      if (data?.success && data.country_code) {
        const c = String(data.country_code).toUpperCase().slice(0, 2);
        return {
          countryCode: c,
          countryName: COUNTRY_NAMES_BN[c] || c,
          region: data.region ? String(data.region).slice(0, 80) : '',
          city: data.city ? String(data.city).slice(0, 80) : 'অজানা',
        };
      }
    }
  } catch {
    // Graceful fallback
  }

  return {
    countryCode: 'XX',
    countryName: 'অজানা',
    region: '',
    city: 'অজানা',
  };
}

function renderHtml(title: string, message: string): string {
  const esc = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return `<!doctype html>
<html lang="bn">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${esc(title)} — লিংকপাল্স মিনি</title>
  <link href="https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;600;700&display=swap" rel="stylesheet" />
  <style>
    body { margin: 0; font-family: 'Hind Siliguri', sans-serif; background: #f8fafc; color: #0f172a; display: flex; align-items: center; justify-content: center; min-height: 100vh; padding: 24px; }
    .card { max-width: 440px; width: 100%; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 32px; text-align: center; }
    h1 { font-size: 22px; margin: 0 0 10px; font-weight: 700; }
    p { font-size: 15px; color: #475569; margin: 0 0 24px; line-height: 1.6; }
    a { display: inline-block; padding: 10px 20px; background: #0f766e; color: #ffffff; text-decoration: none; border-radius: 8px; font-size: 14px; font-weight: 600; }
  </style>
</head>
<body>
  <div class="card">
    <h1>${esc(title)}</h1>
    <p>${esc(message)}</p>
    <a href="/">ড্যাশবোর্ডে ফিরে যান</a>
  </div>
</body>
</html>`;
}

export default async function handler(
  req: VercelReq,
  res: VercelRes,
): Promise<void> {
  try {
    const firebaseConfig = loadFirebaseConfig();
    const firestoreBase = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      firebaseConfig.projectId,
    )}/databases/${encodeURIComponent(firebaseConfig.firestoreDatabaseId)}`;

    const rawSlugParam = req.query?.slug;
    const rawSlug = Array.isArray(rawSlugParam) ? rawSlugParam[0] : rawSlugParam;
    const urlObj = new URL(req.url || '/', 'http://localhost');
    const pathSlug = urlObj.pathname.startsWith('/r/')
      ? urlObj.pathname.slice(3)
      : '';
    const slug = normalizeSlug(String(rawSlug || pathSlug || ''));

    if (!slug) {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.status(404).send(
        renderHtml(
          'লিংক পাওয়া যায়নি',
          'আপনার অনুসন্ধানকৃত শর্ট লিংকটি সঠিক নয় বা মুছে ফেলা হয়েছে।',
        ),
      );
      return;
    }

    const linkResp = await fetch(
      `${firestoreBase}/documents/links/${encodeURIComponent(slug)}?key=${encodeURIComponent(
        firebaseConfig.apiKey,
      )}`,
      { headers: { Accept: 'application/json' } },
    );

    if (linkResp.status === 404 || !linkResp.ok) {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.status(404).send(
        renderHtml(
          'লিংক পাওয়া যায়নি',
          'এই শর্ট লিংকটি Firestore ডেটাবেজে নিবন্ধিত নেই।',
        ),
      );
      return;
    }

    const doc = (await linkResp.json()) as {
      fields?: Record<string, Record<string, unknown>>;
    };
    const fields = doc.fields;
    const destinationUrl = getStringField(fields, 'destinationUrl');
    const status = getStringField(fields, 'status') || 'paused';
    const title = getStringField(fields, 'title') || slug;
    const utmSource = getStringField(fields, 'utmSource');
    const utmMedium = getStringField(fields, 'utmMedium');
    const utmCampaign = getStringField(fields, 'utmCampaign');

    if (!destinationUrl || !isValidHttpUrl(destinationUrl)) {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.status(400).send(
        renderHtml(
          'অবৈধ গন্তব্য লিংক',
          'নিরাপত্তার কারণে এই গন্তব্য লিংকে রিডাইরেক্ট করা সম্ভব নয়।',
        ),
      );
      return;
    }

    if (status !== 'active') {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.status(410).send(
        renderHtml(
          'লিংকটি সাময়িকভাবে বিরতিতে আছে',
          'লিংক মালিক এই ট্র্যাকিং লিংকটি বর্তমানে বন্ধ রেখেছেন। অনুগ্রহ করে পরে আবার চেষ্টা করুন।',
        ),
      );
      return;
    }

    const rawCh = req.query?.ch || req.query?.channel || urlObj.searchParams.get('ch') || urlObj.searchParams.get('channel');
    const explicitChannel = normalizeChannel(Array.isArray(rawCh) ? rawCh[0] : rawCh);

    const target = new URL(destinationUrl);
    const resolvedSource = explicitChannel || utmSource;
    if (resolvedSource && !target.searchParams.has('utm_source')) {
      target.searchParams.set('utm_source', resolvedSource);
    }
    if (utmMedium && !target.searchParams.has('utm_medium')) {
      target.searchParams.set('utm_medium', utmMedium);
    } else if (explicitChannel && !target.searchParams.has('utm_medium')) {
      target.searchParams.set('utm_medium', 'social');
    }
    if (utmCampaign && !target.searchParams.has('utm_campaign')) {
      target.searchParams.set('utm_campaign', utmCampaign);
    }

    const ua = getHeader(req, 'user-agent').slice(0, 512);
    const rawRef = (getHeader(req, 'referer') || getHeader(req, 'referrer')).slice(0, 512);
    const safeReferrer = rawRef && isValidHttpUrl(rawRef) ? rawRef : null;
    const isBot = detectIsBot(ua);
    const { deviceType, browser, os } = parseUserAgent(ua);
    const platform = detectPlatform(explicitChannel, safeReferrer, ua);

    const forwarded = getHeader(req, 'x-forwarded-for');
    const clientIp =
      (forwarded ? forwarded.split(',')[0].trim() : '') ||
      getHeader(req, 'x-real-ip') ||
      req.socket?.remoteAddress ||
      '';

    const salt =
      process.env.VISITOR_HASH_SALT?.trim() ||
      crypto
        .createHash('sha256')
        .update(`${firebaseConfig.projectId}:${firebaseConfig.firestoreDatabaseId}`)
        .digest('hex');

    const visitorHash = crypto
      .createHmac('sha256', salt)
      .update(`${clientIp}|${ua.slice(0, 200)}`)
      .digest('hex')
      .slice(0, 24);

    const geo = isBot
      ? {
          countryCode: 'XX',
          countryName: 'বট / ক্রলার',
          region: '',
          city: 'স্বয়ংক্রিয়',
        }
      : await resolveGeo(req, clientIp);

    const visitId = `vr_${crypto.randomBytes(10).toString('hex')}`;
    const docName = `projects/${firebaseConfig.projectId}/databases/${firebaseConfig.firestoreDatabaseId}/documents/visits/${visitId}`;

    await fetch(
      `${firestoreBase}/documents:commit?key=${encodeURIComponent(firebaseConfig.apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          writes: [
            {
              update: {
                name: docName,
                fields: {
                  linkSlug: toFirestoreValue(slug),
                  linkTitle: toFirestoreValue(title.slice(0, 140)),
                  referrerUrl: toFirestoreValue(safeReferrer),
                  platform: toFirestoreValue(platform),
                  shareChannel: toFirestoreValue(explicitChannel),
                  countryCode: toFirestoreValue(geo.countryCode),
                  countryName: toFirestoreValue(geo.countryName),
                  region: toFirestoreValue(geo.region),
                  city: toFirestoreValue(geo.city),
                  deviceType: toFirestoreValue(deviceType),
                  browser: toFirestoreValue(browser),
                  os: toFirestoreValue(os),
                  visitorHash: toFirestoreValue(visitorHash),
                  isBot: toFirestoreValue(isBot),
                  isDemo: toFirestoreValue(false),
                },
              },
              updateTransforms: [
                {
                  fieldPath: 'timestamp',
                  setToServerValue: 'REQUEST_TIME',
                },
              ],
              currentDocument: { exists: false },
            },
          ],
        }),
      },
    ).catch((e) => console.error('Visit commit error:', e));

    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.setHeader('Location', target.toString());
    res.statusCode = 302;
    res.end();
  } catch (err) {
    console.error('Vercel redirect error:', err);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.status(500).send(
      renderHtml(
        'সার্ভার ত্রুটি',
        'রিডাইরেক্ট প্রক্রিয়া সম্পন্ন করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।',
      ),
    );
  }
}
