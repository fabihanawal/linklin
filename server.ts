import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import {
  isValidHttpUrl,
  normalizeSlug,
  normalizeChannel,
  buildRedirectTargetUrl,
  detectPlatform,
  detectIsBot,
  parseUserAgent,
  computeVisitorHash,
  extractClientIp,
  resolveGeoFromRequest,
} from './server/utils.ts';

interface FirebaseConfigFile {
  projectId: string;
  apiKey: string;
  firestoreDatabaseId: string;
}

const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
const firebaseConfig = JSON.parse(
  fs.readFileSync(configPath, 'utf8'),
) as FirebaseConfigFile;

const FIRESTORE_BASE = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
  firebaseConfig.projectId,
)}/databases/${encodeURIComponent(firebaseConfig.firestoreDatabaseId)}`;

const VISITOR_HASH_SALT =
  process.env.VISITOR_HASH_SALT?.trim() || crypto.randomBytes(32).toString('hex');

const app = express();
const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(express.json({ limit: '128kb' }));

function getStringField(
  fields: Record<string, Record<string, unknown>> | undefined,
  key: string,
): string | null {
  const entry = fields?.[key];
  if (entry && typeof entry.stringValue === 'string') {
    return entry.stringValue;
  }
  return null;
}

function toFirestoreValue(value: string | number | boolean | null): Record<string, unknown> {
  if (value === null || value === undefined) return { nullValue: null };
  if (typeof value === 'boolean') return { booleanValue: value };
  if (typeof value === 'number') {
    return Number.isInteger(value)
      ? { integerValue: String(value) }
      : { doubleValue: value };
  }
  return { stringValue: value };
}

function generateFirestoreId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(10).toString('hex')}`;
}

async function fetchPublicLinkBySlug(slug: string): Promise<{
  slug: string;
  title: string;
  destinationUrl: string;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  status: string;
} | null> {
  const url = `${FIRESTORE_BASE}/documents/links/${encodeURIComponent(slug)}?key=${encodeURIComponent(
    firebaseConfig.apiKey,
  )}`;
  const resp = await fetch(url, {
    headers: { Accept: 'application/json' },
  });
  if (resp.status === 404) {
    return null;
  }
  if (!resp.ok) {
    const text = await resp.text().catch(() => '');
    throw new Error(`Firestore get link failed (${resp.status}): ${text.slice(0, 200)}`);
  }
  const doc = (await resp.json()) as {
    fields?: Record<string, Record<string, unknown>>;
  };
  const fields = doc.fields;
  const destinationUrl = getStringField(fields, 'destinationUrl');
  if (!destinationUrl) return null;

  return {
    slug: getStringField(fields, 'slug') || slug,
    title: getStringField(fields, 'title') || slug,
    destinationUrl,
    utmSource: getStringField(fields, 'utmSource'),
    utmMedium: getStringField(fields, 'utmMedium'),
    utmCampaign: getStringField(fields, 'utmCampaign'),
    status: getStringField(fields, 'status') || 'paused',
  };
}

async function commitVisitToFirestore(payload: {
  linkSlug: string;
  linkTitle: string;
  referrerUrl: string | null;
  platform: string;
  shareChannel: string | null;
  countryCode: string;
  countryName: string;
  region: string;
  city: string;
  deviceType: 'mobile' | 'desktop' | 'tablet';
  browser: string;
  os: string;
  visitorHash: string;
  isBot: boolean;
}): Promise<void> {
  const visitId = generateFirestoreId('vr');
  const docName = `projects/${firebaseConfig.projectId}/databases/${firebaseConfig.firestoreDatabaseId}/documents/visits/${visitId}`;
  const commitUrl = `${FIRESTORE_BASE}/documents:commit?key=${encodeURIComponent(
    firebaseConfig.apiKey,
  )}`;

  const body = {
    writes: [
      {
        update: {
          name: docName,
          fields: {
            linkSlug: toFirestoreValue(payload.linkSlug),
            linkTitle: toFirestoreValue(payload.linkTitle.slice(0, 140)),
            referrerUrl: toFirestoreValue(
              payload.referrerUrl ? payload.referrerUrl.slice(0, 512) : null,
            ),
            platform: toFirestoreValue(payload.platform),
            shareChannel: toFirestoreValue(payload.shareChannel),
            countryCode: toFirestoreValue(payload.countryCode.slice(0, 2)),
            countryName: toFirestoreValue(payload.countryName.slice(0, 80)),
            region: toFirestoreValue(payload.region.slice(0, 80)),
            city: toFirestoreValue(payload.city.slice(0, 80)),
            deviceType: toFirestoreValue(payload.deviceType),
            browser: toFirestoreValue(payload.browser.slice(0, 60)),
            os: toFirestoreValue(payload.os.slice(0, 60)),
            visitorHash: toFirestoreValue(payload.visitorHash.slice(0, 64)),
            isBot: toFirestoreValue(payload.isBot),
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
  };

  const resp = await fetch(commitUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!resp.ok) {
    const text = await resp.text().catch(() => '');
    console.error('Firestore visit commit failed:', resp.status, text.slice(0, 300));
  }
}

async function verifyFirebaseIdTokenViaRest(
  idToken: string,
): Promise<{ uid: string; email: string; emailVerified: boolean } | null> {
  const url = `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(
    firebaseConfig.apiKey,
  )}`;
  const resp = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ idToken }),
  });
  if (!resp.ok) return null;
  const data = (await resp.json()) as {
    users?: Array<{
      localId?: string;
      email?: string;
      emailVerified?: boolean;
    }>;
  };
  const user = data.users?.[0];
  if (!user?.localId || !user?.email) return null;
  return {
    uid: user.localId,
    email: user.email,
    emailVerified: Boolean(user.emailVerified),
  };
}

function renderStatusHtml(title: string, message: string): string {
  const safeTitle = title
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  const safeMessage = message
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  return `<!doctype html>
<html lang="bn">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${safeTitle} — লিংকপাল্স মিনি</title>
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
    <h1>${safeTitle}</h1>
    <p>${safeMessage}</p>
    <a href="/">ড্যাশবোর্ডে ফিরে যান</a>
  </div>
</body>
</html>`;
}

// ============================================================
// PUBLIC REDIRECT ENDPOINT (Reads link & writes visit via Firestore REST under rules)
// ============================================================
app.get('/r/:slug', async (req: Request, res: Response) => {
  try {
    const slug = normalizeSlug(String(req.params.slug || ''));
    if (!slug) {
      res
        .status(404)
        .type('html')
        .send(
          renderStatusHtml(
            'লিংক পাওয়া যায়নি',
            'আপনার অনুসন্ধানকৃত শর্ট লিংকটি সঠিক নয় বা মুছে ফেলা হয়েছে।',
          ),
        );
      return;
    }

    const link = await fetchPublicLinkBySlug(slug);
    if (!link) {
      res
        .status(404)
        .type('html')
        .send(
          renderStatusHtml(
            'লিংক পাওয়া যায়নি',
            'এই শর্ট লিংকটি Firestore ডেটাবেজে নিবন্ধিত নেই।',
          ),
        );
      return;
    }

    if (link.status !== 'active') {
      res
        .status(410)
        .type('html')
        .send(
          renderStatusHtml(
            'লিংকটি সাময়িকভাবে বিরতিতে আছে',
            'লিংক মালিক এই ট্র্যাকিং লিংকটি বর্তমানে বন্ধ রেখেছেন। অনুগ্রহ করে পরে আবার চেষ্টা করুন।',
          ),
        );
      return;
    }

    const explicitChannel = normalizeChannel(req.query.ch || req.query.channel);
    const targetUrl = buildRedirectTargetUrl(
      link.destinationUrl,
      link.utmSource,
      link.utmMedium,
      link.utmCampaign,
      explicitChannel,
    );

    if (!targetUrl) {
      res
        .status(400)
        .type('html')
        .send(
          renderStatusHtml(
            'অবৈধ গন্তব্য লিংক',
            'নিরাপত্তার কারণে এই গন্তব্য লিংকে রিডাইরেক্ট করা সম্ভব নয়।',
          ),
        );
      return;
    }

    const userAgent = String(req.headers['user-agent'] || '').slice(0, 512);
    const rawReferrer = String(
      req.headers.referer || req.headers.referrer || '',
    ).slice(0, 512);
    const safeReferrer =
      rawReferrer && isValidHttpUrl(rawReferrer) ? rawReferrer : null;
    const isBot = detectIsBot(userAgent);
    const { deviceType, browser, os } = parseUserAgent(userAgent);
    const platform = detectPlatform(explicitChannel, safeReferrer, userAgent);
    const clientIp = extractClientIp(req);
    const visitorHash = computeVisitorHash(
      clientIp,
      userAgent,
      VISITOR_HASH_SALT,
    );
    const geo = isBot
      ? {
          countryCode: 'XX',
          countryName: 'বট / ক্রলার',
          region: '',
          city: 'স্বয়ংক্রিয়',
        }
      : await resolveGeoFromRequest(req, clientIp);

    await commitVisitToFirestore({
      linkSlug: link.slug,
      linkTitle: link.title,
      referrerUrl: safeReferrer,
      platform,
      shareChannel: explicitChannel,
      countryCode: geo.countryCode,
      countryName: geo.countryName,
      region: geo.region,
      city: geo.city,
      deviceType,
      browser,
      os,
      visitorHash,
      isBot,
    });

    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.redirect(302, targetUrl);
  } catch (err) {
    console.error('Redirect error:', err);
    res
      .status(500)
      .type('html')
      .send(
        renderStatusHtml(
          'সার্ভার ত্রুটি',
          'রিডাইরেক্ট প্রক্রিয়া সম্পন্ন করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।',
        ),
      );
  }
});

// ============================================================
// PUBLIC HEALTH CHECK
// ============================================================
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true, database: 'firestore' });
});

// ============================================================
// ADMIN-AUTHENTICATED SHARE WEBHOOK (Forwards Firebase ID Token to Firestore rules)
// ============================================================
const webhookShareSchema = z.object({
  slug: z.string().min(1).max(60),
  channel: z.string().min(1).max(30),
  shareCount: z.number().int().min(1).max(100000).optional(),
  note: z.string().max(300).optional(),
  externalRef: z.string().max(120).optional(),
});

app.post('/api/shares/webhook', async (req: Request, res: Response) => {
  try {
    const authHeader = req.headers.authorization;
    if (
      typeof authHeader !== 'string' ||
      !authHeader.toLowerCase().startsWith('bearer ')
    ) {
      res.status(401).json({
        error: 'অননুমোদিত অনুরোধ। Authorization: Bearer <Firebase ID Token> প্রয়োজন।',
      });
      return;
    }

    const idToken = authHeader.slice(7).trim();
    const user = await verifyFirebaseIdTokenViaRest(idToken);
    if (!user || !user.emailVerified) {
      res.status(401).json({ error: 'অবৈধ বা যাচাইবিহীন Firebase টোকেন।' });
      return;
    }

    const parsed = webhookShareSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'ওয়েবহুক পেলোড সঠিক নয়।' });
      return;
    }

    const slug = normalizeSlug(parsed.data.slug);
    const link = await fetchPublicLinkBySlug(slug);
    if (!link) {
      res.status(404).json({ error: 'নির্দিষ্ট স্লাগের কোনো লিংক পাওয়া যায়নি।' });
      return;
    }

    const channel = normalizeChannel(parsed.data.channel) || 'other';
    const eventId = generateFirestoreId('wh');
    const docName = `projects/${firebaseConfig.projectId}/databases/${firebaseConfig.firestoreDatabaseId}/documents/shareEvents/${eventId}`;
    const commitUrl = `${FIRESTORE_BASE}/documents:commit?key=${encodeURIComponent(
      firebaseConfig.apiKey,
    )}`;

    const commitResp = await fetch(commitUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({
        writes: [
          {
            update: {
              name: docName,
              fields: {
                linkSlug: toFirestoreValue(link.slug),
                linkTitle: toFirestoreValue(link.title.slice(0, 140)),
                channel: toFirestoreValue(channel),
                source: toFirestoreValue('webhook'),
                shareCount: toFirestoreValue(parsed.data.shareCount ?? 1),
                note: toFirestoreValue(
                  parsed.data.note?.trim() || 'ওয়েবহুক থেকে লগ করা হয়েছে',
                ),
                externalRef: toFirestoreValue(
                  parsed.data.externalRef?.trim() || null,
                ),
                isDemo: toFirestoreValue(false),
                ownerUid: toFirestoreValue(user.uid),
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
    });

    if (!commitResp.ok) {
      res.status(commitResp.status === 403 ? 403 : 500).json({
        error:
          commitResp.status === 403
            ? 'শুধুমাত্র অ্যাডমিন অ্যাকাউন্ট শেয়ার ইভেন্ট লগ করতে পারবেন।'
            : 'Firestore-এ শেয়ার ইভেন্ট সংরক্ষণ করা যায়নি।',
      });
      return;
    }

    res.status(201).json({ ok: true, id: eventId });
  } catch (err) {
    console.error('Webhook error:', err);
    res.status(500).json({ error: 'ওয়েবহুক প্রক্রিয়া সম্পন্ন করা যায়নি।' });
  }
});

app.use('/api', (_req: Request, res: Response) => {
  res.status(404).json({ error: 'API রুট পাওয়া যায়নি।' });
});

async function startServer(): Promise<void> {
  if (isProduction) {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(503).send('Build output not found. Run npm run build.');
      }
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`LinkPulse Mini (Firestore) listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
