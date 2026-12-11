// quarto-opr service: GitHub sign-in for review pages, and the public review
// index. Both use one GitHub App, the one installed on the paper repositories:
//
//   GET  /callback    GitHub returns here after sign-in. Checks the page's origin
//                     against the repo's .github/peer-review.json and sends the
//                     reader back with ?pr_code&pr_state&pr_ticket (or ?pr_error).
//   POST /token       {code, code_verifier, repo, repo_id, ticket} -> a user token
//                     limited to that one repository: {access_token, expires_in}.
//   GET  /reviews     public, cached review index for the banner.
//   GET  /categories  repo id and discussion categories, for the configurator.
//   GET  /protected   the caller's own protected review of a file (user token).
//   POST /protected   create or update it; the App posts it, so the reviewer is
//                     not named. Needs RID_KEY and the repo's permission.
//   GET  /healthz
//
// Nothing is stored: tickets are signed, caches live in memory. Named reviews are
// written in the reader's browser against api.github.com with their own token.

export interface Env {
  GITHUB_APP_ID: string;
  GITHUB_CLIENT_ID: string;
  GITHUB_CLIENT_SECRET: string;
  GITHUB_APP_PRIVATE_KEY: string; // PKCS#8 PEM
  STATE_KEY: string; // HMAC key for sign-in tickets
  // HMAC key for protected reviewers' ids. Optional: without it there are no
  // protected reviews. Kept apart from STATE_KEY so rotating that keeps rids.
  RID_KEY?: string;
}

const UA = 'quarto-opr-service';
const API = 'https://api.github.com';
const REPO_RE = /^[A-Za-z0-9-]+\/[A-Za-z0-9._-]+$/;
const FILE_RE = /^(?!\/)(?!.*(?:^|\/)\.\.(?:\/|$))[^\\\0\s][^\\\0]*$/;
const CAT_RE = /^[^\0\n]{1,100}$/;
const TICKET_TTL = 600_000;
const CACHE_TTL = 300_000;

const enc = new TextEncoder();

// ---- small helpers ------------------------------------------------------------

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const html = (status: number, title: string, body: string) =>
  new Response(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><style>body{font:16px/1.5 system-ui,sans-serif;max-width:40rem;margin:3rem auto;padding:0 16px}</style></head><body><h1>${esc(title)}</h1>${body}</body></html>`,
    { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } },
  );
const json = (status: number, body: unknown, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...extra } });
const redirect = (to: string) => new Response(null, { status: 302, headers: { Location: to, 'Cache-Control': 'no-store' } });

const b64url = (b: ArrayBuffer | Uint8Array | string) => {
  const u = typeof b === 'string' ? enc.encode(b) : new Uint8Array(b);
  let s = '';
  for (const c of u) s += String.fromCharCode(c);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const unb64url = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const sha256 = async (s: string) => b64url(await crypto.subtle.digest('SHA-256', enc.encode(s)));
const hmac = async (key: string, data: string) =>
  new Uint8Array(await crypto.subtle.sign('HMAC', await crypto.subtle.importKey('raw', enc.encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']), enc.encode(data)));

function equal(a: Uint8Array, b: Uint8Array): boolean {
  let d = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) d |= (a[i] ?? 0) ^ (b[i] ?? 0);
  return d === 0;
}

/** A small in-memory cache with expiry; the oldest entry goes when it is full. */
class Cache<V> {
  map = new Map<string, { v: V; exp: number }>();
  max: number;
  constructor(max = 1000) {
    this.max = max;
  }
  get(k: string): V | undefined {
    return this.entry(k)?.v;
  }
  /** The value and when it expires (ms since the epoch). */
  entry(k: string): { v: V; exp: number } | undefined {
    const e = this.map.get(k);
    if (!e) return undefined;
    if (e.exp > Date.now()) return e;
    this.map.delete(k);
    return undefined;
  }
  set(k: string, v: V, ttl = CACHE_TTL) {
    this.map.delete(k);
    if (this.map.size >= this.max) this.map.delete(this.map.keys().next().value!);
    this.map.set(k, { v, exp: Date.now() + ttl });
  }
  delete(k: string) {
    this.map.delete(k);
  }
}

const policyCache = new Cache<Policy>();
const reviewsCache = new Cache<string>();
const tokens = new Cache<string>();
const appSlugCache = new Cache<string>(1);

/** Clear every cache (tests). */
export function resetCaches() {
  for (const c of [policyCache, reviewsCache, tokens, appSlugCache]) c.map.clear();
}

// ---- allowed origins (.github/peer-review.json) ---------------------------------

/** An origin a page may sign in from: https, or http on localhost/127.0.0.1. */
export function validOrigin(s: unknown): string | undefined {
  if (typeof s !== 'string') return undefined;
  try {
    const u = new URL(s);
    if (u.protocol === 'https:' || (u.protocol === 'http:' && /^(localhost|127\.0\.0\.1)$/.test(u.hostname))) return u.origin;
  } catch {}
  return undefined;
}

/** What a repository allows, from its .github/peer-review.json. */
export interface Policy {
  origins: string[];
  protected: { allow: boolean; minAccountAgeDays: number };
  blocked: string[]; // reviewer ids, lower case
}

const RID_RE = /^[0-9a-f]{64}$/;
const MIN_AGE_DAYS = 90;

/** A reviewer id as written in `blocked`: the full hex rid, optionally "rid:"-prefixed. */
function normRid(s: unknown): string | undefined {
  if (typeof s !== 'string') return undefined;
  const r = s.trim().toLowerCase().replace(/^rid:/, '');
  return RID_RE.test(r) ? r : undefined;
}

/** A peer-review.json file, normalised. Anything invalid is left out; protected reviews are off unless allowed. */
export function parsePolicy(text: string): Policy {
  let j: any;
  try {
    j = JSON.parse(text);
  } catch {}
  if (!j || typeof j !== 'object') j = {};
  const p = j.protected && typeof j.protected === 'object' ? j.protected : {};
  const age = p.minAccountAgeDays;
  return {
    origins: Array.isArray(j.origins) ? j.origins.map(validOrigin).filter((o: string | undefined): o is string => !!o) : [],
    protected: {
      allow: p.allow === true,
      minAccountAgeDays: typeof age === 'number' && Number.isFinite(age) && age >= 0 ? Math.floor(age) : MIN_AGE_DAYS,
    },
    blocked: Array.isArray(j.blocked) ? [...new Set(j.blocked.map(normRid).filter((r: string | undefined): r is string => !!r))] as string[] : [],
  };
}

async function repoPolicy(repo: string): Promise<Policy> {
  const key = repo.toLowerCase();
  const hit = policyCache.get(key);
  if (hit) return hit;
  let policy = parsePolicy('');
  try {
    const r = await fetch(`https://raw.githubusercontent.com/${repo}/HEAD/.github/peer-review.json`, { headers: { 'User-Agent': UA } });
    if (r.ok) policy = parsePolicy(await r.text());
  } catch {}
  policyCache.set(key, policy);
  return policy;
}

const repoOrigins = async (repo: string) => (await repoPolicy(repo)).origins;

/**
 * A protected reviewer's id: stable for one account in one repository, different
 * between repositories, and only computable with RID_KEY.
 */
export async function reviewerId(key: string, repoId: number, userId: number): Promise<string> {
  return Array.from(await hmac(key, `opr-rid:v1:${repoId}:${userId}`), (b) => b.toString(16).padStart(2, '0')).join('');
}

// ---- sign-in ----------------------------------------------------------------------

// The page's state, passed through GitHub untouched: base64url(JSON). The page
// checks its nonce on return; here it only says where to go and for which repo.
interface PageState {
  repo: string;
  repo_id: number;
  return_to: string;
}

function readState(s: string): PageState | undefined {
  if (!s || s.length > 4096) return undefined;
  try {
    const j = JSON.parse(new TextDecoder().decode(unb64url(s)));
    if (typeof j?.repo !== 'string' || !REPO_RE.test(j.repo)) return undefined;
    if (!Number.isSafeInteger(j.repo_id) || j.repo_id <= 0) return undefined;
    if (typeof j.return_to !== 'string' || !/^https?:\/\//.test(j.return_to)) return undefined;
    new URL(j.return_to);
    return j;
  } catch {
    return undefined;
  }
}

// A ticket ties a code to the repo, repo id and origin that /callback checked,
// so /token cannot be asked to limit it to anything else.
interface Ticket {
  repo: string; // lower case
  id: number;
  origin: string;
  code: string; // sha256 of the code
  exp: number;
}

async function sealTicket(key: string, t: Ticket) {
  const body = b64url(JSON.stringify(t));
  return `${body}.${b64url(await hmac(key, body))}`;
}

async function openTicket(key: string, s: unknown): Promise<Ticket | undefined> {
  if (typeof s !== 'string') return undefined;
  const [body, sig, extra] = s.split('.');
  if (!body || !sig || extra !== undefined) return undefined;
  try {
    if (!equal(await hmac(key, body), unb64url(sig))) return undefined;
    const t = JSON.parse(new TextDecoder().decode(unb64url(body)));
    return typeof t?.exp === 'number' && t.exp > Date.now() ? t : undefined;
  } catch {
    return undefined;
  }
}

async function callback(url: URL, env: Env): Promise<Response> {
  const raw = url.searchParams.get('state') ?? '';
  const st = readState(raw);
  if (!st) return html(400, 'Sign-in could not continue', '<p>The sign-in link was incomplete. Go back to the paper and sign in again.</p>');
  const back = new URL(st.return_to);
  back.hash = '';
  const origin = validOrigin(back.origin);
  const send = (params: Record<string, string>) => {
    for (const [k, v] of Object.entries(params)) back.searchParams.set(k, v);
    back.searchParams.set('pr_state', raw);
    return redirect(back.toString());
  };
  if (!origin || !(await repoOrigins(st.repo)).includes(origin)) {
    if (!origin) return html(400, 'Sign-in could not continue', `<p><code>${esc(back.origin)}</code> cannot sign in: use <code>https:</code>, or <code>http:</code> only on localhost.</p>`);
    return send({ pr_error: 'origin_not_declared' });
  }
  const error = url.searchParams.get('error');
  if (error) return send({ pr_error: error === 'access_denied' ? 'access_denied' : 'failed' });
  const code = url.searchParams.get('code');
  if (!code) return send({ pr_error: 'failed' });
  const ticket = await sealTicket(env.STATE_KEY, { repo: st.repo.toLowerCase(), id: st.repo_id, origin, code: await sha256(code), exp: Date.now() + TICKET_TTL });
  return send({ pr_code: code, pr_ticket: ticket });
}

/** CORS for one origin: /token takes JSON, /protected also the reader's token. */
const cors = (o: string, withAuth = false) => ({
  'Access-Control-Allow-Origin': o,
  'Access-Control-Allow-Methods': withAuth ? 'GET, POST, OPTIONS' : 'POST, OPTIONS',
  'Access-Control-Allow-Headers': withAuth ? 'Authorization, Content-Type' : 'Content-Type',
  'Access-Control-Max-Age': '600',
  Vary: 'Origin',
});

async function token(req: Request, url: URL, env: Env): Promise<Response> {
  const o = req.headers.get('Origin') ?? '';
  let b: any;
  try {
    b = await req.json();
  } catch {
    b = undefined;
  }
  const t = await openTicket(env.STATE_KEY, b?.ticket);
  const repo = typeof b?.repo === 'string' ? b.repo : '';
  const code = typeof b?.code === 'string' ? b.code : '';
  const verifier = typeof b?.code_verifier === 'string' ? b.code_verifier : '';
  if (!t || !o || t.origin !== o || t.repo !== repo.toLowerCase() || t.id !== b?.repo_id || !code || t.code !== (await sha256(code))) {
    // CORS only for the origin the ticket was made for, so others can't read the reply.
    return json(400, { error: 'invalid_ticket' }, t && t.origin === o ? cors(o) : {});
  }
  const h = cors(o);
  const fail = (status: number, error: string) => json(status, { error }, h);
  try {
    // 1. The code, with the page's PKCE verifier, for the reader's token.
    const r = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'User-Agent': UA },
      body: JSON.stringify({
        client_id: env.GITHUB_CLIENT_ID,
        client_secret: env.GITHUB_CLIENT_SECRET,
        code,
        code_verifier: verifier,
        redirect_uri: `${url.origin}/callback`,
      }),
    });
    const x: any = await r.json().catch(() => ({}));
    if (!r.ok || !x.access_token) return fail(400, typeof x.error === 'string' ? x.error : 'exchange_failed');

    // 2. A copy of it that reaches only this repository. GitHub refuses when the
    //    App is not installed there.
    const [owner] = repo.split('/');
    const s = await fetch(`${API}/applications/${env.GITHUB_CLIENT_ID}/token/scoped`, {
      method: 'POST',
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Basic ${btoa(`${env.GITHUB_CLIENT_ID}:${env.GITHUB_CLIENT_SECRET}`)}`,
        'Content-Type': 'application/json',
        'User-Agent': UA,
        'X-GitHub-Api-Version': '2022-11-28',
      },
      body: JSON.stringify({ access_token: x.access_token, target: owner, repository_ids: [t.id] }),
    });
    const sj: any = await s.json().catch(() => ({}));
    if (!s.ok || !sj.token) {
      console.error(`token ${repo}: scoping failed ${s.status} ${sj?.message ?? ''}`);
      return fail(403, 'scope_check_failed');
    }

    // 3. The repo id must be the repo the origin check was done for.
    const g = await fetch(`${API}/repositories/${t.id}`, {
      headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${sj.token}`, 'User-Agent': UA, 'X-GitHub-Api-Version': '2022-11-28' },
    });
    const gj: any = await g.json().catch(() => ({}));
    if (!g.ok || String(gj.full_name ?? '').toLowerCase() !== t.repo) {
      console.error(`token ${repo}: repository ${t.id} is ${gj?.full_name ?? g.status}`);
      return fail(403, 'scope_check_failed');
    }

    const expiresIn = Number(x.expires_in) || 0;
    return json(200, { access_token: sj.token, token_type: 'bearer', ...(expiresIn ? { expires_in: expiresIn } : {}) }, h);
  } catch (e) {
    console.error(`token ${repo}: ${(e as Error).message}`);
    return fail(502, 'github_unreachable');
  }
}

// ---- GitHub App (installation tokens) -----------------------------------------------

/** A 9-minute App JWT (RS256), backdated a minute for clock drift. */
async function appJwt(env: Env): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const der = Uint8Array.from(atob(env.GITHUB_APP_PRIVATE_KEY.replace(/-----[^-]+-----|\s|\\n/g, '')), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const head = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claims = b64url(JSON.stringify({ iat: now - 60, exp: now + 540, iss: String(env.GITHUB_APP_ID) }));
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, enc.encode(`${head}.${claims}`));
  return `${head}.${claims}.${b64url(sig)}`;
}

class GhError extends Error {
  status: number;
  constructor(status: number, msg: string) {
    super(msg);
    this.status = status;
  }
}

async function gh(tok: string, method: string, path: string, body?: unknown): Promise<any> {
  const r = await fetch(API + path, {
    method,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${tok}`,
      'User-Agent': UA,
      'X-GitHub-Api-Version': '2022-11-28',
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const j: any = await r.json().catch(() => ({}));
  if (!r.ok) throw new GhError(r.status, `${method} ${path}: ${r.status} ${j?.message ?? ''}`);
  return j;
}

/** Installation token for a repo, reused until five minutes before it expires. */
async function installToken(env: Env, repo: string): Promise<string> {
  const key = repo.toLowerCase();
  const hit = tokens.get(key);
  if (hit) return hit;
  const jwt = await appJwt(env);
  const inst = await gh(jwt, 'GET', `/repos/${repo}/installation`);
  const t = await gh(jwt, 'POST', `/app/installations/${inst.id}/access_tokens`);
  tokens.set(key, t.token, Math.max(0, Date.parse(t.expires_at) - Date.now() - 300_000));
  return t.token;
}

// ---- discussions ---------------------------------------------------------------------

const META_RE = /^\s*<!--\s*quarto-opr\s+(\{.*?\})\s*-->/;
const MAX_BODY = 65_536; // GitHub's limit for a discussion body
const MAX_TITLE = 256;
const MAX_NOTE = 1_000;

/** The metadata at the top of a review's body, or undefined. */
function readMeta(body: unknown): Record<string, any> | undefined {
  try {
    const m = META_RE.exec(typeof body === 'string' ? body : '');
    const j = m && JSON.parse(m[1]);
    return j && typeof j === 'object' && !Array.isArray(j) ? j : undefined;
  } catch {
    return undefined;
  }
}

export type Assessment = Record<string, { term: string; label: string; rank: number; of: number }>;
const SCALE_ID_RE = /^[a-z][a-z0-9-]*$/;

/**
 * A review's `assessment`: scale id -> the term chosen, its label, its 0-based
 * rank (best first) and the scale's length. Malformed entries are left out;
 * undefined when none is left.
 */
export function readAssessment(a: unknown): Assessment | undefined {
  if (!a || typeof a !== 'object' || Array.isArray(a)) return undefined;
  const out: Assessment = {};
  for (const [id, x] of Object.entries(a as Record<string, any>)) {
    if (!SCALE_ID_RE.test(id) || !x || typeof x !== 'object') continue;
    const { term, label, rank, of } = x;
    if (typeof term !== 'string' || !term || typeof label !== 'string' || !label) continue;
    if (!Number.isInteger(of) || of < 3 || of > 6 || !Number.isInteger(rank) || rank < 0 || rank >= of) continue;
    out[id] = { term, label, rank, of };
  }
  return Object.keys(out).length ? out : undefined;
}

/** The App's slug, which is its bot's login. */
async function appSlug(env: Env): Promise<string> {
  const hit = appSlugCache.get('slug');
  if (hit) return hit;
  const app = await gh(await appJwt(env), 'GET', '/app');
  if (typeof app?.slug !== 'string' || !app.slug) throw new GhError(502, 'GET /app: no slug');
  appSlugCache.set('slug', app.slug, 86_400_000);
  return app.slug;
}

/**
 * Whether a discussion was written by this App's bot. GitHub's GraphQL reference
 * describes Bot.login only as "The username of the actor", without saying whether
 * it carries the "[bot]" suffix that REST and git show, so both `slug` and
 * `slug[bot]` are accepted (https://docs.github.com/en/graphql/reference/apps).
 */
const byApp = (author: any, slug: string) =>
  author?.__typename === 'Bot' && typeof author.login === 'string' && author.login.replace(/\[bot\]$/i, '').toLowerCase() === slug.toLowerCase();

/** A protected review: protected metadata with a valid rid, posted by the App. Anything else is named. */
const isProtected = (n: any, meta: Record<string, any> | undefined, slug: string | undefined) =>
  !!slug && meta?.protected === true && typeof meta.rid === 'string' && RID_RE.test(meta.rid) && byApp(n.author, slug);

// The legacy base role GitHub reports for a user on a repository; maintain shows
// as write (https://docs.github.com/en/rest/collaborators/collaborators#get-repository-permissions-for-a-user).
const WRITERS = ['admin', 'maintain', 'write'];

/**
 * Whether a GitHub user can write to the repository, as its owner, a
 * collaborator, or through an organisation team or base role: then they are
 * one of the paper's authors and may not review it. 404 (no such user) is no.
 */
async function canPush(tok: string, repo: string, login: string): Promise<boolean> {
  try {
    const p = await gh(tok, 'GET', `/repos/${repo}/collaborators/${encodeURIComponent(login)}/permission`);
    return WRITERS.includes(p?.permission) || WRITERS.includes(p?.role_name);
  } catch (e) {
    if (e instanceof GhError && e.status === 404) return false;
    throw e;
  }
}

/** Without the permission lookup: the discussion author's association with the repository. */
const AUTHOR_ASSOCIATIONS = ['OWNER', 'COLLABORATOR'];

const gql = (tok: string, query: string, variables: object) =>
  gh(tok, 'POST', '/graphql', { query, variables }).then((j) => {
    if (j.errors?.length) throw new GhError(j.errors.some((e: any) => e.type === 'NOT_FOUND') ? 404 : 502, String(j.errors[0].message));
    return j.data;
  });

// Discussion.editor is "The actor who edited the comment" and lastEditedAt "The
// moment the editor made the last edit"; closed and stateReason say whether it
// was closed, and why (https://docs.github.com/en/graphql/reference/discussions).
// The reference does not say whether a title-only edit sets them: see the manual
// checks in README.md.
const DISCUSSION = 'id number url createdAt updatedAt lastEditedAt closed stateReason body author{__typename login avatarUrl ... on User{databaseId}} editor{login}';

/** How many discussions of a category are read at most. Past this the lookup is incomplete. */
export const MAX_DISCUSSIONS = 2000;
const PAGE = 100;

interface Discussions {
  repoNodeId: string;
  repoId: number;
  isPrivate: boolean;
  categoryId: string;
  nodes: any[]; // most recently written first (see `written`)
  truncated: boolean; // the category has more than MAX_DISCUSSIONS
}

/**
 * Every discussion in a category, up to MAX_DISCUSSIONS, read 100 at a time
 * with the App's installation token. `truncated` says some were left unread.
 */
async function categoryDiscussions(tok: string, repo: string, category: string, extra = ''): Promise<Discussions> {
  const [owner, name] = repo.split('/');
  const cats = await gql(tok, 'query($o:String!,$n:String!){repository(owner:$o,name:$n){id databaseId isPrivate discussionCategories(first:50){nodes{id name slug}}}}', { o: owner, n: name });
  const r = cats?.repository;
  if (!r) throw new GhError(404, `${repo} not found`);
  const want = category.toLowerCase();
  const cat = r.discussionCategories?.nodes?.find((c: any) => c.name.toLowerCase() === want || c.slug.toLowerCase() === want);
  if (!cat) throw new GhError(404, `discussion category "${category}" not found in ${repo}`);
  const nodes: any[] = [];
  let after: string | null = null;
  let truncated = false;
  for (;;) {
    const d = await gql(
      tok,
      `query($o:String!,$n:String!,$c:ID!,$a:String){repository(owner:$o,name:$n){discussions(first:${PAGE},after:$a,categoryId:$c,orderBy:{field:UPDATED_AT,direction:DESC}){pageInfo{hasNextPage endCursor} nodes{${DISCUSSION} ${extra}}}}}`,
      { o: owner, n: name, c: cat.id, a: after },
    );
    const page = d.repository?.discussions;
    nodes.push(...(page?.nodes ?? []).filter(Boolean));
    const next = page?.pageInfo?.hasNextPage && typeof page.pageInfo.endCursor === 'string' ? page.pageInfo.endCursor : null;
    if (!next) break;
    if (nodes.length >= MAX_DISCUSSIONS) {
      truncated = true;
      break;
    }
    after = next;
  }
  // Most recently written first, whatever order GitHub returned (sort is stable).
  nodes.sort((a, b) => written(b) - written(a));
  return { repoNodeId: r.id, repoId: Number(r.databaseId), isPrivate: !!r.isPrivate, categoryId: cat.id, nodes, truncated };
}

/**
 * When a review was last written: its last edit to the title or body, or its
 * creation. Not `updatedAt`, which moves whenever anyone comments, including a
 * maintainer's hide comment, and would change which review wins a collision.
 */
const written = (n: any) => Date.parse(n?.lastEditedAt ?? n?.createdAt ?? '') || 0;

/** A discussion closed as a duplicate, as /protected does to the newer of two protected reviews. */
const closedDuplicate = (n: any) => n?.closed === true && n.stateReason === 'DUPLICATE';

/** Runs `fn` after every earlier call with the same key has finished (one process only). */
const locks = new Map<string, Promise<unknown>>();
async function withLock<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const prev = locks.get(key) ?? Promise.resolve();
  const run = prev.then(fn, fn);
  const tail = run.catch(() => {});
  locks.set(key, tail);
  try {
    return await run;
  } finally {
    if (locks.get(key) === tail) locks.delete(key);
  }
}

// ---- public review index (GET /reviews) ---------------------------------------------

const HIDDEN_LABEL = 'opr-hidden';
const HIDDEN_RE = /^\s*<!--\s*quarto-opr-hidden\s+(\{.*?\})\s*-->/;
const REASONS = ['conduct', 'spam', 'off-topic'];
// DiscussionComment.authorAssociation is a CommentAuthorAssociation
// (https://docs.github.com/en/graphql/reference/discussions). OWNER is the
// repository's owner, MEMBER a member of the organisation that owns it, and
// COLLABORATOR someone invited to collaborate on it
// (https://docs.github.com/en/graphql/reference/issues). MEMBER does not imply
// write access, but only triage access or above can add the opr-hidden label.
const MODERATORS = ['OWNER', 'MEMBER', 'COLLABORATOR'];

/**
 * Why the authors hid a review: the latest comment by an owner, member or
 * collaborator that starts with the quarto-opr-hidden marker. The rest of that
 * comment is the note. Without one, the reason is "none".
 */
export function hiddenReason(comments: any[]): { reason: string; note: string } {
  const latest = comments.filter(Boolean).sort((a, b) => (Date.parse(b.createdAt ?? '') || 0) - (Date.parse(a.createdAt ?? '') || 0));
  for (const c of latest) {
    if (!MODERATORS.includes(c.authorAssociation) || typeof c.body !== 'string') continue;
    const m = HIDDEN_RE.exec(c.body);
    let reason: unknown;
    try {
      reason = m && JSON.parse(m[1])?.reason;
    } catch {}
    if (typeof reason === 'string' && REASONS.includes(reason)) return { reason, note: c.body.slice(m![0].length).trim().slice(0, 2000) };
  }
  return { reason: 'none', note: '' };
}

const HIDE_PAGES = 10; // pages of 100 comments searched for a hidden review's reason

/**
 * The reason for hiding a review, searching its comments from the latest back,
 * 100 at a time, up to 1,000. Only hidden reviews are searched, so the index
 * itself fetches no comment bodies. Only top-level comments count, not replies.
 */
async function hideReasonOf(tok: string, repo: string, n: any): Promise<{ reason: string; note: string }> {
  let before: string | null = null;
  try {
    for (let i = 0; i < HIDE_PAGES; i++) {
      const d = await gql(
        tok,
        'query($id:ID!,$b:String){node(id:$id){... on Discussion{comments(last:100,before:$b){pageInfo{hasPreviousPage startCursor} nodes{body authorAssociation createdAt}}}}}',
        { id: n.id, b: before },
      );
      const c = d?.node?.comments;
      const found = hiddenReason(c?.nodes ?? []);
      if (found.reason !== 'none') return found;
      if (!c?.pageInfo?.hasPreviousPage || typeof c.pageInfo.startCursor !== 'string') break;
      before = c.pageInfo.startCursor;
    }
  } catch (e) {
    console.error(`reviews ${repo}#${n.number}: hide reason not read: ${(e as Error).message}`);
  }
  return { reason: 'none', note: '' };
}

const bare = (login: unknown) => String(login ?? '').replace(/\[bot\]$/i, '').toLowerCase();

async function listReviews(env: Env, repo: string, category: string, file: string) {
  const tok = await installToken(env, repo);
  const found = await categoryDiscussions(tok, repo, category, `authorAssociation labels(first:20){nodes{name}} comments{totalCount}`);
  // The index is public: never expose a private repository's reviews.
  if (found.isPrivate) throw new GhError(404, `${repo} is not a public repository`);
  if (found.truncated) console.warn(`reviews ${repo}: more than ${MAX_DISCUSSIONS} discussions in "${category}"; the index reads only the latest ${found.nodes.length}`);
  const candidates = found.nodes
    .map((n) => ({ n, meta: readMeta(n.body)! }))
    .filter((x) => x.meta?.file === file && typeof x.n.author?.login === 'string' && x.n.author.login);
  // Only ask GitHub who the App is when something claims to be protected. If
  // that fails, show the rest and leave out the claims that cannot be checked.
  let slug: string | undefined;
  let unverified = false;
  if (candidates.some((x) => x.meta.protected === true)) {
    try {
      slug = await appSlug(env);
    } catch (e) {
      unverified = true;
      console.error(`reviews ${repo}: protected reviews left out, the App's name is unknown: ${(e as Error).message}`);
    }
  }
  const ridKey = env.RID_KEY && Number.isSafeInteger(found.repoId) && found.repoId > 0 ? env.RID_KEY : undefined;

  // The authors may not review their own paper: a named review by anyone who can
  // write to the repository is left out, neither counted nor listed. When GitHub
  // can't say, the discussion's author association decides, and the index is
  // kept for a minute only. (/protected refuses the authors' protected reviews.)
  const writers = new Map<string, boolean>();
  let unchecked = false;
  const byAuthors = async (n: any) => {
    const login = n.author.login.toLowerCase();
    if (!writers.has(login)) {
      try {
        writers.set(login, await canPush(tok, repo, n.author.login));
      } catch (e) {
        unchecked = true;
        console.error(`reviews ${repo}: write access of ${n.author.login} not checked: ${(e as Error).message}`);
        return AUTHOR_ASSOCIATIONS.includes(n.authorAssociation);
      }
    }
    return writers.get(login)!;
  };

  // One review per account, the most recently written: named reviews by login,
  // protected ones by rid, and with RID_KEY a named reviewer's rid too, so a
  // named and a protected review from one account count once.
  const seen = new Set<string>();
  const kept: { n: any; meta: Record<string, any>; prot: boolean }[] = [];
  for (const { n, meta } of candidates) {
    if (unverified && meta.protected === true) continue;
    const prot = isProtected(n, meta, slug);
    if (!prot && (await byAuthors(n))) continue;
    // The newer copy of a protected review that /protected closed as a duplicate.
    if (prot && closedDuplicate(n)) continue;
    const keys = prot ? [`rid:${meta.rid}`] : [`login:${n.author.login.toLowerCase()}`];
    if (!prot && ridKey && Number.isSafeInteger(n.author.databaseId)) keys.push(`rid:${await reviewerId(ridKey, found.repoId, n.author.databaseId)}`);
    const dup = keys.some((k) => seen.has(k));
    for (const k of keys) seen.add(k);
    if (!dup) kept.push({ n, meta, prot });
  }

  // Hiding comes after, so hiding a review never brings back an older one.
  const reviewers: object[] = [];
  const hidden: object[] = [];
  for (const { n, meta, prot } of kept) {
    const who = prot
      ? { protected: true, code: meta.rid.slice(0, 6), rid: meta.rid, login: null, avatar: null }
      : { login: n.author.login, avatar: n.author.avatarUrl };
    const body = typeof n.body === 'string' ? n.body : '';
    if ((n.labels?.nodes ?? []).some((l: any) => String(l?.name).toLowerCase() === HIDDEN_LABEL)) {
      const { reason, note } = await hideReasonOf(tok, repo, n);
      hidden.push({
        number: n.number,
        url: n.url,
        reason,
        note,
        protected: prot,
        ...(prot ? { code: meta.rid.slice(0, 6), rid: meta.rid } : { login: n.author.login }),
        updated: n.updatedAt,
        ...(reason === 'spam' ? {} : { body }),
      });
      continue;
    }
    const editor = n.editor?.login;
    const assessment = readAssessment(meta.assessment);
    reviewers.push({
      ...who,
      url: n.url,
      number: n.number,
      recommendation: meta.recommendation ?? null,
      ...(assessment ? { assessment } : {}),
      coi: !!meta.coi,
      coiText: typeof meta.coiText === 'string' ? meta.coiText : '',
      version: meta.version ?? null,
      commit: meta.commit ?? null,
      created: n.createdAt ?? null,
      updated: n.updatedAt,
      replies: Number(n.comments?.totalCount) || 0,
      body,
      ...(editor && bare(editor) !== bare(n.author.login) ? { editedByOther: true } : {}),
    });
  }
  const policy = await repoPolicy(repo);
  const index = {
    count: reviewers.length,
    reviewers,
    hidden,
    // Some reviews may be missing: too many discussions, or protected ones unchecked.
    ...(found.truncated || unverified ? { incomplete: true } : {}),
    policy: { protected: { allow: policy.protected.allow && !!env.RID_KEY, minAccountAgeDays: policy.protected.minAccountAgeDays } },
  };
  // An index missing protected reviews because of a failed lookup is kept for a minute only.
  return { index, ttl: unverified || unchecked ? 60_000 : CACHE_TTL };
}

// ---- protected reviews (GET/POST /protected) ----------------------------------------
//
// A protected review is posted by the App, not the reviewer, so GitHub does not
// show who wrote it. Its metadata carries the reviewer id (rid), which only this
// service can compute, so it can find and update the reviewer's review, keep to
// one review per account and refuse blocked reviewers, without storing anything.

/** The client's body with its metadata marked protected by `rid`; undefined if it has none for `file`. */
function protectedBody(body: string, file: string, rid: string): string | undefined {
  const m = META_RE.exec(body);
  const meta = m && readMeta(body);
  if (!m || !meta || meta.file !== file) return undefined;
  const { rid: _r, protected: _p, login: _l, ...rest } = meta;
  const json = JSON.stringify({ ...rest, protected: true, rid }).replace(/</g, '\\u003c').replace(/>/g, '\\u003e');
  return `<!-- quarto-opr ${json} -->` + body.slice(m[0].length);
}

const reviewsKey = (repo: string, category: string, file: string) => `${repo.toLowerCase()}\n${category.toLowerCase()}\n${file}`;

/** OPTIONS /protected?repo=…: CORS only for an origin the repository lists. */
async function protectedPreflight(req: Request, url: URL): Promise<Response> {
  const o = req.headers.get('Origin') ?? '';
  const repo = url.searchParams.get('repo') ?? '';
  const ok = !!o && REPO_RE.test(repo) && (await repoOrigins(repo)).includes(o);
  return new Response(null, { status: 204, headers: ok ? cors(o, true) : { Vary: 'Origin' } });
}

async function protectedReview(req: Request, url: URL, env: Env): Promise<Response> {
  const post = req.method === 'POST';
  let b: any = {};
  if (post) {
    try {
      b = await req.json();
    } catch {
      b = undefined;
    }
    if (!b || typeof b !== 'object') return json(400, { error: 'invalid_request' });
  }
  const arg = (k: string) => (post ? b[k] : url.searchParams.get(k) ?? undefined);
  const repo = arg('repo');
  const q = url.searchParams.get('repo');
  if (typeof repo !== 'string' || !REPO_RE.test(repo) || (q !== null && q.toLowerCase() !== repo.toLowerCase())) return json(400, { error: 'invalid_repo' });

  // CORS, and so any answer at all, only for an origin the repository lists.
  const o = req.headers.get('Origin') ?? '';
  const policy = await repoPolicy(repo);
  if (!o || !policy.origins.includes(o)) return json(403, { error: 'origin_not_declared' });
  const h = cors(o, true);
  const fail = (status: number, error: string, extra: object = {}) => json(status, { error, ...extra }, h);
  if (!env.RID_KEY) return fail(501, 'protected_unavailable');

  const category = arg('category') || 'General';
  const file = arg('file');
  if (typeof category !== 'string' || !CAT_RE.test(category)) return fail(400, 'invalid_category');
  if (typeof file !== 'string' || !file || file.length > 300 || !FILE_RE.test(file)) return fail(400, 'invalid_file');
  const { title, body, number, note } = post ? b : ({} as any);
  if (post) {
    if (typeof title !== 'string' || !title.trim() || title.length > MAX_TITLE || /[\r\n]/.test(title)) return fail(400, 'invalid_title');
    if (typeof body !== 'string' || body.length > MAX_BODY) return fail(400, 'invalid_body');
    if (number !== undefined && number !== null && !(Number.isSafeInteger(number) && number > 0)) return fail(400, 'invalid_number');
    if (note !== undefined && note !== null && (typeof note !== 'string' || note.length > MAX_NOTE)) return fail(400, 'invalid_note');
  }

  // Who is asking: the reader's own token, as sign-in gave it to the page.
  const bearer = /^Bearer\s+(\S+)$/i.exec(req.headers.get('Authorization') ?? '')?.[1];
  if (!bearer) return fail(401, 'unauthorized');
  let user: any;
  try {
    user = await gh(bearer, 'GET', '/user');
  } catch (e) {
    if (e instanceof GhError && (e.status === 401 || e.status === 403)) return fail(401, 'unauthorized');
    console.error(`protected ${repo}: ${(e as Error).message}`);
    return fail(502, 'github_unreachable');
  }
  if (!Number.isSafeInteger(user?.id) || user.id <= 0) return fail(401, 'unauthorized');

  if (post) {
    if (!policy.protected.allow) return fail(403, 'not_allowed');
    const age = (Date.now() - Date.parse(user.created_at)) / 86_400_000;
    if (!(age >= policy.protected.minAccountAgeDays)) return fail(403, 'account_too_new', { minAccountAgeDays: policy.protected.minAccountAgeDays });
  }

  try {
    const tok = await installToken(env, repo);
    // The repository id is needed for the rid, and so for the lock key, before the scan.
    const info = await gql(tok, 'query($o:String!,$n:String!){repository(owner:$o,name:$n){databaseId}}', { o: repo.split('/')[0], n: repo.split('/')[1] });
    const repoId = Number(info?.repository?.databaseId);
    if (!info?.repository) throw new GhError(404, `${repo} not found`);
    if (!Number.isSafeInteger(repoId) || repoId <= 0) throw new GhError(502, `${repo}: no repository id`);
    const rid = await reviewerId(env.RID_KEY, repoId, user.id);
    const slug = await appSlug(env);
    if (post && policy.blocked.includes(rid)) return fail(403, 'blocked');
    // The authors may not review their own paper, protected or not.
    if (post && (typeof user.login !== 'string' || (await canPush(tok, repo, user.login)))) return fail(403, 'own_paper');
    const text = post ? protectedBody(body, file, rid) : undefined;

    /** Every discussion in the category about this file, and the caller's protected ones. */
    const scan = async () => {
      const found = await categoryDiscussions(tok, repo, category);
      if (found.repoId !== repoId) throw new GhError(502, `${repo}: repository id changed`);
      const reviews = found.nodes.map((n) => ({ n, meta: readMeta(n.body) })).filter((x) => x.meta?.file === file);
      const mine = reviews.filter((x) => isProtected(x.n, x.meta, slug) && x.meta!.rid === rid && !closedDuplicate(x.n)).map((x) => x.n);
      return { found, reviews, mine };
    };
    const ctx: ProtectedCtx = { repo, category, file, user, tok, rid, slug, h, fail, scan };
    if (!post) return await findProtected(ctx);
    if (!text) return fail(400, 'invalid_body');
    return await saveProtected(ctx, { title: title.trim(), text, number, note });
  } catch (e) {
    if (e instanceof GhError && e.status === 404) {
      tokens.delete(repo.toLowerCase());
      return fail(404, 'not_installed');
    }
    console.error(`protected ${repo}: ${(e as Error).message}`);
    return fail(502, 'github_error');
  }
}

/** A /protected request that passed every check, and how to read the paper's reviews. */
interface ProtectedCtx {
  repo: string;
  category: string;
  file: string;
  user: any; // GitHub's /user for the caller
  tok: string; // the App's installation token
  rid: string; // the caller's reviewer id
  slug: string; // the App's slug
  h: Record<string, string>; // CORS headers
  fail: (status: number, error: string, extra?: object) => Response;
  scan: () => Promise<{ found: Discussions; reviews: { n: any; meta: Record<string, any> | undefined }[]; mine: any[] }>;
}

// Fail closed: past MAX_DISCUSSIONS an older review could go unseen and be duplicated.
function tooMany(ctx: ProtectedCtx): Response {
  console.error(`protected ${ctx.repo}: more than ${MAX_DISCUSSIONS} discussions in "${ctx.category}"; refused`);
  return ctx.fail(503, 'too_many_discussions', { max: MAX_DISCUSSIONS });
}

/** GET /protected: the caller's own protected review of the file. */
async function findProtected(ctx: ProtectedCtx): Promise<Response> {
  const { found, mine } = await ctx.scan();
  if (found.truncated) return tooMany(ctx);
  const n = mine[0];
  if (!n) return ctx.fail(404, 'not_found');
  return json(200, { id: n.id, number: n.number, url: n.url, body: n.body, updated: n.updatedAt, code: ctx.rid.slice(0, 6) }, ctx.h);
}

/**
 * POST /protected: update the caller's protected review, or create it. Find-then-
 * create runs under a lock, so two submissions from one account at once in this
 * process cannot both create; settleDuplicates covers other processes.
 */
async function saveProtected(ctx: ProtectedCtx, input: { title: string; text: string; number?: number | null; note?: string | null }): Promise<Response> {
  const { repo, category, file, user, tok, rid, slug, h, fail, scan } = ctx;
  const { title, text, number, note } = input;
  return withLock(`${repo.toLowerCase()}\n${rid}\n${file}`, async () => {
    const { found, reviews, mine } = await scan();
    if (found.truncated) return tooMany(ctx);
    // One review per account per paper: a named one already counts.
    if (reviews.some((x) => !isProtected(x.n, x.meta, slug) && x.n.author?.databaseId === user.id)) return fail(409, 'named_review_exists');

    const update = (id: string) =>
      gql(tok, 'mutation($input:UpdateDiscussionInput!){updateDiscussion(input:$input){discussion{id number url}}}', {
        input: { discussionId: id, title, body: text },
      });
    const target = (number && mine.find((n) => n.number === number)) || mine[0];
    let disc: any;
    let merged = false;
    if (target) {
      const u = await update(target.id);
      disc = u.updateDiscussion?.discussion ?? target;
      // The change note the client posts for a named review; neutralised so it cannot pass for a marker.
      const said = (typeof note === 'string' && note.trim()) || '**Review updated**.';
      try {
        await gql(tok, 'mutation($input:AddDiscussionCommentInput!){addDiscussionComment(input:$input){comment{id}}}', {
          input: { discussionId: target.id, body: said.replace(/<!--/g, '&lt;!--') },
        });
      } catch (e) {
        console.error(`protected ${repo}#${target.number}: change note not posted: ${(e as Error).message}`);
      }
    } else {
      const c = await gql(tok, 'mutation($input:CreateDiscussionInput!){createDiscussion(input:$input){discussion{id number url createdAt}}}', {
        input: { repositoryId: found.repoNodeId, categoryId: found.categoryId, title, body: text },
      });
      disc = c.createDiscussion?.discussion;
      if (!disc) throw new GhError(502, 'createDiscussion returned nothing');
      const kept = await settleDuplicates(tok, repo, disc, scan, update);
      if (kept.id !== disc.id) {
        disc = kept;
        merged = true;
      }
    }
    reviewsCache.delete(reviewsKey(repo, category, file));
    return json(target || merged ? 200 : 201, { id: disc.id, number: disc.number, url: disc.url, body: text, code: rid.slice(0, 6) }, h);
  });
}

/**
 * After creating a protected review, look again: if the account now has more
 * than one for the file (another instance of the service created one at the
 * same moment), keep the earliest created, give it this content, and close the
 * others as duplicates, which the index then ignores. Returns the one kept.
 * A failure here is logged, not raised: the review was created either way.
 */
async function settleDuplicates(
  tok: string,
  repo: string,
  created: any,
  scan: () => Promise<{ found: Discussions; mine: any[] }>,
  update: (id: string) => Promise<unknown>,
): Promise<any> {
  try {
    const { found, mine } = await scan();
    if (found.truncated) {
      console.warn(`protected ${repo}#${created.number}: too many discussions to re-check for duplicates`);
      return created;
    }
    const all = mine.some((n) => n.id === created.id) ? [...mine] : [...mine, created];
    if (all.length < 2) return created;
    const time = (n: any) => Date.parse(n.createdAt ?? '') || Infinity;
    all.sort((a, b) => time(a) - time(b) || (a.number ?? Infinity) - (b.number ?? Infinity));
    const [keep, ...rest] = all;
    if (keep.id !== created.id) await update(keep.id);
    for (const n of rest) {
      try {
        // https://docs.github.com/en/graphql/reference/discussions (closeDiscussion, DiscussionCloseReason.DUPLICATE)
        await gql(tok, 'mutation($input:CloseDiscussionInput!){closeDiscussion(input:$input){discussion{id}}}', { input: { discussionId: n.id, reason: 'DUPLICATE' } });
        console.warn(`protected ${repo}#${n.number}: closed as a duplicate of #${keep.number}`);
      } catch (e) {
        console.error(`protected ${repo}#${n.number}: duplicate not closed: ${(e as Error).message}`);
      }
    }
    return keep;
  } catch (e) {
    console.error(`protected ${repo}#${created.number}: duplicate re-check failed: ${(e as Error).message}`);
    return created;
  }
}

const PUBLIC = { 'Access-Control-Allow-Origin': '*' };

async function reviews(url: URL, env: Env): Promise<Response> {
  const repo = url.searchParams.get('repo') ?? '';
  const file = url.searchParams.get('file') ?? '';
  const category = url.searchParams.get('category') || 'General';
  if (!REPO_RE.test(repo)) return json(400, { error: 'invalid repo' }, PUBLIC);
  if (!file || file.length > 300 || !FILE_RE.test(file)) return json(400, { error: 'invalid file' }, PUBLIC);
  if (!CAT_RE.test(category)) return json(400, { error: 'invalid category' }, PUBLIC);
  const key = reviewsKey(repo, category, file);
  // Browsers and CDNs keep the index only as long as this cache still will, so
  // a change is never shown later than the server's own lifetime allows.
  const ok = (body: string, exp: number) =>
    new Response(body, {
      headers: { 'Content-Type': 'application/json', 'Cache-Control': `public, max-age=${Math.max(0, Math.floor((exp - Date.now()) / 1000))}`, ...PUBLIC },
    });
  const hit = reviewsCache.entry(key);
  if (hit) return ok(hit.v, hit.exp);
  try {
    const { index, ttl } = await listReviews(env, repo, category, file);
    const body = JSON.stringify(index);
    reviewsCache.set(key, body, ttl);
    return ok(body, Date.now() + ttl);
  } catch (e) {
    if (e instanceof GhError && e.status === 404) {
      tokens.delete(repo.toLowerCase());
      return json(404, { error: `not found: the GitHub App must be installed on ${repo}, and the category must exist` }, PUBLIC);
    }
    console.error(`reviews ${repo}: ${(e as Error).message}`);
    return json(502, { error: 'GitHub error' }, PUBLIC);
  }
}

/** Public repository facts the configurator needs: numeric id and discussion categories. */
async function categories(url: URL, env: Env): Promise<Response> {
  const repo = url.searchParams.get('repo') ?? '';
  if (!REPO_RE.test(repo)) return json(400, { error: 'invalid repo' }, PUBLIC);
  try {
    const tok = await installToken(env, repo);
    const [owner, name] = repo.split('/');
    const d = await gql(
      tok,
      'query($o:String!,$n:String!){repository(owner:$o,name:$n){databaseId isPrivate hasDiscussionsEnabled discussionCategories(first:50){nodes{name slug emoji description}}}}',
      { o: owner, n: name },
    );
    const r = d?.repository;
    if (!r || r.isPrivate) throw new GhError(404, `${repo} is not a public repository`);
    return json(200, { repo, repoId: r.databaseId, discussions: r.hasDiscussionsEnabled, categories: r.discussionCategories.nodes }, PUBLIC);
  } catch (e) {
    if (e instanceof GhError && e.status === 404) {
      tokens.delete(repo.toLowerCase());
      return json(404, { error: `not found: ${repo} must be public with the GitHub App installed` }, PUBLIC);
    }
    console.error(`categories ${repo}: ${(e as Error).message}`);
    return json(502, { error: 'GitHub error' }, PUBLIC);
  }
}

// ---- routing ------------------------------------------------------------------------

export async function handle(req: Request, env: Env): Promise<Response> {
  const url = new URL(req.url);
  const route = `${req.method} ${url.pathname}`;
  try {
    switch (route) {
      case 'GET /healthz':
        return new Response('ok', { headers: { 'Content-Type': 'text/plain' } });
      case 'GET /reviews':
        return await reviews(url, env);
      case 'GET /categories':
        return await categories(url, env);
      case 'GET /callback':
        return await callback(url, env);
      case 'POST /token':
        return await token(req, url, env);
      case 'GET /protected':
      case 'POST /protected':
        return await protectedReview(req, url, env);
      case 'OPTIONS /protected':
        return await protectedPreflight(req, url);
      case 'OPTIONS /token': {
        // Preflight grants nothing by itself: /token checks the origin against the ticket.
        const o = req.headers.get('Origin');
        return new Response(null, { status: 204, headers: o ? cors(o) : {} });
      }
    }
    return new Response('not found', { status: 404, headers: { 'Content-Type': 'text/plain' } });
  } catch (e) {
    console.error(`${route}: ${(e as Error).message}`);
    return json(500, { error: 'internal error' });
  }
}
