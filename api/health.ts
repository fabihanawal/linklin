import type { IncomingMessage, ServerResponse } from 'node:http';

type VercelRes = ServerResponse & {
  status: (code: number) => VercelRes;
  json: (body: unknown) => VercelRes;
};

export default function handler(_req: IncomingMessage, res: VercelRes): void {
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({ ok: true, database: 'firestore', runtime: 'vercel' });
}
