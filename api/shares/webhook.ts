import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { z } from 'zod';

type VercelReq = IncomingMessage & {
  body?: unknown;
};

type VercelRes = ServerResponse & {
  status: (code: number) => VercelRes;
  json: (body: unknown) => VercelRes;
};

interface FirebaseConfigFile {
  projectId: string;
  apiKey: string;
  firestoreDatabaseId: string;
}

const webhookSchema = z.object({
  slug: z.string().min(1).max(60),
  channel: z.string().min(1).max(30),
  shareCount: z.number().int().min(1).max(100000).optional(),
  note: z.string().max(300).optional(),
  externalRef: z.string().max(120).optional(),
});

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

function normalizeSlug(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);
}

function normalizeChannel(input: string): string {
  const val = input.trim().toLowerCase();
  if (val === 'twitter' || val === 'x') return 'x';
  if (val === 'fb' || val === 'facebook') return 'facebook';
  if (val === 'li' || val === 'linkedin') return 'linkedin';
  if (val === 'wa' || val === 'whatsapp') return 'whatsapp';
  if (val === 'tg' || val === 'telegram') return 'telegram';
  return 'other';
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

export default async function handler(
  req: VercelReq,
  res: VercelRes,
): Promise<void> {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'শুধুমাত্র POST অনুরোধ গ্রহণযোগ্য।' });
    return;
  }

  try {
    const firebaseConfig = loadFirebaseConfig();
    const firestoreBase = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      firebaseConfig.projectId,
    )}/databases/${encodeURIComponent(firebaseConfig.firestoreDatabaseId)}`;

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
    const lookupResp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(
        firebaseConfig.apiKey,
      )}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      },
    );

    if (!lookupResp.ok) {
      res.status(401).json({ error: 'অবৈধ Firebase টোকেন।' });
      return;
    }

    const lookupData = (await lookupResp.json()) as {
      users?: Array<{ localId?: string; emailVerified?: boolean }>;
    };
    const user = lookupData.users?.[0];
    if (!user?.localId || !user.emailVerified) {
      res.status(401).json({ error: 'যাচাইবিহীন বা অবৈধ Firebase টোকেন।' });
      return;
    }

    const body =
      typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    const parsed = webhookSchema.safeParse(body);
    if (!parsed.success) {
      res.status(400).json({ error: 'ওয়েবহুক পেলোড সঠিক নয়।' });
      return;
    }

    const slug = normalizeSlug(parsed.data.slug);
    const linkResp = await fetch(
      `${firestoreBase}/documents/links/${encodeURIComponent(slug)}?key=${encodeURIComponent(
        firebaseConfig.apiKey,
      )}`,
      { headers: { Accept: 'application/json' } },
    );

    if (!linkResp.ok) {
      res.status(404).json({ error: 'নির্দিষ্ট স্লাগের কোনো লিংক পাওয়া যায়নি।' });
      return;
    }

    const linkDoc = (await linkResp.json()) as {
      fields?: Record<string, Record<string, unknown>>;
    };
    const titleField = linkDoc.fields?.title;
    const linkTitle =
      titleField && typeof titleField.stringValue === 'string'
        ? titleField.stringValue
        : slug;

    const channel = normalizeChannel(parsed.data.channel);
    const eventId = `wh_${crypto.randomBytes(10).toString('hex')}`;
    const docName = `projects/${firebaseConfig.projectId}/databases/${firebaseConfig.firestoreDatabaseId}/documents/shareEvents/${eventId}`;

    const commitResp = await fetch(
      `${firestoreBase}/documents:commit?key=${encodeURIComponent(
        firebaseConfig.apiKey,
      )}`,
      {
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
                  linkSlug: toFirestoreValue(slug),
                  linkTitle: toFirestoreValue(linkTitle.slice(0, 140)),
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
                  ownerUid: toFirestoreValue(user.localId),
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
    );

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
    console.error('Vercel webhook error:', err);
    res.status(500).json({ error: 'ওয়েবহুক প্রক্রিয়া সম্পন্ন করা যায়নি।' });
  }
}
