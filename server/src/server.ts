// Runs the service on Node's built-in HTTP server: `node src/server.ts`.
// Configuration comes from the environment; see .env.example.

import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { createPrivateKey, randomBytes } from 'node:crypto';
import { handle, type Env } from './index.ts';

// A protected review's body can be up to GitHub's 65,536 characters, as JSON.
const MAX_BODY = 512 * 1024;

function need(name: string): string {
  const v = process.env[name]?.trim();
  if (!v) {
    console.error(`Missing ${name}; see .env.example.`);
    process.exit(1);
  }
  return v;
}

// GitHub hands out PKCS#1 keys; Web Crypto wants PKCS#8. Accept either, from a
// file (GITHUB_APP_PRIVATE_KEY_FILE) or inline with `\n` escapes.
const keyFile = process.env.GITHUB_APP_PRIVATE_KEY_FILE?.trim();
const pem = keyFile ? readFileSync(keyFile, 'utf8') : need('GITHUB_APP_PRIVATE_KEY').replace(/\\n/g, '\n');

const env: Env = {
  GITHUB_APP_ID: need('GITHUB_APP_ID'),
  GITHUB_CLIENT_ID: need('GITHUB_CLIENT_ID'),
  GITHUB_CLIENT_SECRET: need('GITHUB_CLIENT_SECRET'),
  GITHUB_APP_PRIVATE_KEY: createPrivateKey(pem).export({ type: 'pkcs8', format: 'pem' }).toString(),
  // Tickets live for ten minutes, so a key made at startup is fine for one instance.
  STATE_KEY: process.env.STATE_KEY?.trim() || randomBytes(32).toString('base64'),
  // Protected reviews need a fixed key: a new one would give every reviewer a new id.
  RID_KEY: process.env.RID_KEY?.trim() || undefined,
};
if (env.RID_KEY && env.RID_KEY.length < 32) {
  console.error('RID_KEY is too short; use at least 32 random characters (openssl rand -base64 32).');
  process.exit(1);
}
if (!env.RID_KEY) console.log('RID_KEY is not set: protected reviews are off.');

// The address readers reach the service at. GitHub's redirect_uri is built from
// it, so it must match the GitHub App's callback URL.
const base = new URL(need('PUBLIC_URL'));
const port = Number(process.env.PORT) || 8080;

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? '/', base);
    let body: string | undefined;
    if (req.method === 'POST') {
      const chunks: Buffer[] = [];
      let size = 0;
      for await (const c of req) {
        size += c.length;
        if (size > MAX_BODY) {
          res.writeHead(413).end();
          return;
        }
        chunks.push(c);
      }
      body = Buffer.concat(chunks).toString('utf8');
    }
    const headers = new Headers();
    for (const h of ['origin', 'content-type', 'authorization']) {
      const v = req.headers[h];
      if (typeof v === 'string') headers.set(h, v);
    }
    const r = await handle(new Request(url, { method: req.method, headers, body }), env);
    res.writeHead(r.status, Object.fromEntries(r.headers));
    res.end(Buffer.from(await r.arrayBuffer()));
  } catch (e) {
    console.error(`${req.method} ${req.url}: ${(e as Error).message}`);
    if (!res.headersSent) res.writeHead(500);
    res.end();
  }
});

server.listen(port, () => console.log(`quarto-opr service on :${port}, public at ${base.origin}`));

for (const sig of ['SIGTERM', 'SIGINT'] as const) {
  process.on(sig, () => server.close(() => process.exit(0)));
}
