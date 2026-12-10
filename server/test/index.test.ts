import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_DISCUSSIONS, handle, hiddenReason, parseOrigins, parsePolicy, readAssessment, resetCaches, reviewerId, validOrigin } from '../src/index.ts';

const kp = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']) as CryptoKeyPair;
const pkcs8 = Buffer.from(await crypto.subtle.exportKey('pkcs8', kp.privateKey)).toString('base64');
const env = {
  GITHUB_APP_ID: '123',
  GITHUB_CLIENT_ID: 'cid',
  GITHUB_CLIENT_SECRET: 'sec',
  GITHUB_APP_PRIVATE_KEY: `-----BEGIN PRIVATE KEY-----\n${pkcs8}\n-----END PRIVATE KEY-----`,
  STATE_KEY: 'k'.repeat(32),
};
const S = 'https://opr.test';
const call = (path: string, init?: RequestInit) => handle(new Request(S + path, init), env);

const realFetch = globalThis.fetch;
let calls: { url: string; init?: RequestInit }[] = [];
function mock(routes: Record<string, (init?: RequestInit, url?: string) => Response | Promise<Response>>) {
  calls = [];
  globalThis.fetch = (async (input: any, init?: RequestInit) => {
    const url = String(input?.url ?? input);
    calls.push({ url, init });
    const f = Object.entries(routes).find(([k]) => url.startsWith(k));
    return f ? f[1](init, url) : new Response('not found', { status: 404 });
  }) as typeof fetch;
}
beforeEach(() => resetCaches());
afterEach(() => {
  globalThis.fetch = realFetch;
});

// ---- sign-in ----

const PAGE = 'https://paper.example.org';
const ORIGINS = 'https://raw.githubusercontent.com/o/r/HEAD/.github/peer-review.json';
const stateFor = (o: Record<string, unknown> = {}) =>
  Buffer.from(JSON.stringify({ repo: 'o/r', repo_id: 42, return_to: `${PAGE}/a.html?review=1#frag`, nonce: 'n', ...o })).toString('base64url');
const declared = (origins: string[] = [PAGE]) => ({ [ORIGINS]: () => Response.json({ origins }) });
const back = (r: Response) => new URL(r.headers.get('location')!);

async function signIn(code = 'c0de', state = stateFor()) {
  const r = await call(`/callback?code=${code}&state=${state}`);
  return back(r).searchParams.get('pr_ticket')!;
}
const tokenCall = (body: Record<string, unknown>, origin = PAGE) =>
  call('/token', { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
const githubOk = (fullName = 'o/r') => ({
  'https://github.com/login/oauth/access_token': () => Response.json({ access_token: 'user', expires_in: 28800, refresh_token: 'rt' }),
  'https://api.github.com/applications/cid/token/scoped': () => Response.json({ token: 'scoped' }),
  'https://api.github.com/repositories/42': () => Response.json({ id: 42, full_name: fullName }),
});

test('healthz', async () => {
  const r = await call('/healthz');
  assert.equal(r.status, 200);
  assert.equal(await r.text(), 'ok');
});

test('callback: a bad state is a page, not a redirect', async () => {
  mock(declared());
  for (const st of ['', 'garbage', stateFor({ repo: 'a/b/c' }), stateFor({ repo_id: 'x' }), stateFor({ return_to: 'javascript:alert(1)' })]) {
    const r = await call(`/callback?code=c&state=${st}`);
    assert.equal(r.status, 400);
    assert.equal(r.headers.get('location'), null);
  }
});

test('callback: an undeclared origin goes back with origin_not_declared', async () => {
  mock(declared(['https://other.example']));
  const st = stateFor();
  const u = back(await call(`/callback?code=c&state=${st}`));
  assert.equal(u.origin, PAGE);
  assert.equal(u.searchParams.get('pr_error'), 'origin_not_declared');
  assert.equal(u.searchParams.get('pr_state'), st);
  assert.equal(u.searchParams.get('pr_code'), null);
});

test('callback: plain http is refused outside localhost, even if listed', async () => {
  mock(declared(['http://paper.example.org']));
  const r = await call(`/callback?code=c&state=${stateFor({ return_to: 'http://paper.example.org/a' })}`);
  assert.equal(r.status, 400);
  assert.equal(r.headers.get('location'), null);
});

test('callback: denied sign-in goes back with access_denied', async () => {
  mock(declared());
  const u = back(await call(`/callback?error=access_denied&state=${stateFor()}`));
  assert.equal(u.searchParams.get('pr_error'), 'access_denied');
});

test('callback: returns the code, state and ticket, keeping the query and dropping the hash', async () => {
  mock(declared([PAGE, 'http://localhost:4200']));
  const st = stateFor();
  const u = back(await call(`/callback?code=c0de&state=${st}`));
  assert.equal(u.origin + u.pathname, `${PAGE}/a.html`);
  assert.equal(u.hash, '');
  assert.equal(u.searchParams.get('review'), '1');
  assert.equal(u.searchParams.get('pr_code'), 'c0de');
  assert.equal(u.searchParams.get('pr_state'), st);
  assert.ok(u.searchParams.get('pr_ticket')!.includes('.'));
  // origins are cached
  await call(`/callback?code=c&state=${st}`);
  assert.equal(calls.filter((c) => c.url === ORIGINS).length, 1);
});

test('token: exchanges, limits to the repository and checks it', async () => {
  mock(declared());
  const ticket = await signIn();
  mock(githubOk());
  const r = await tokenCall({ code: 'c0de', code_verifier: 'v', repo: 'o/r', repo_id: 42, ticket });
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('access-control-allow-origin'), PAGE);
  assert.deepEqual(await r.json(), { access_token: 'scoped', token_type: 'bearer', expires_in: 28800 });

  const ex = JSON.parse(String(calls[0].init!.body));
  assert.equal(ex.code, 'c0de');
  assert.equal(ex.code_verifier, 'v');
  assert.equal(ex.client_secret, 'sec');
  assert.equal(ex.redirect_uri, `${S}/callback`);
  const sc = calls[1];
  assert.equal((sc.init!.headers as any).Authorization, `Basic ${btoa('cid:sec')}`);
  assert.deepEqual(JSON.parse(String(sc.init!.body)), { access_token: 'user', target: 'o', repository_ids: [42] });
  assert.equal((calls[2].init!.headers as any).Authorization, 'Bearer scoped');
});

test('token: a ticket only works for its own code, repo, id and origin', async () => {
  mock(declared());
  const ticket = await signIn();
  mock(githubOk());
  const good = { code: 'c0de', code_verifier: 'v', repo: 'o/r', repo_id: 42, ticket };
  for (const [body, origin] of [
    [{ ...good, ticket: 'x.y' }, PAGE],
    [{ ...good, ticket: undefined }, PAGE],
    [{ ...good, code: 'other' }, PAGE],
    [{ ...good, repo: 'o/other' }, PAGE],
    [{ ...good, repo_id: 43 }, PAGE],
    [good, 'https://evil.example'],
  ] as const) {
    const r = await tokenCall(body, origin);
    assert.equal(r.status, 400);
    assert.equal(((await r.json()) as any).error, 'invalid_ticket');
  }
  assert.equal(calls.length, 0);
  // no CORS for another origin, so it cannot read the reply
  const r = await tokenCall(good, 'https://evil.example');
  assert.equal(r.headers.get('access-control-allow-origin'), null);
  // repo names are not case sensitive
  assert.equal((await tokenCall({ ...good, repo: 'O/R' })).status, 200);
});

test('token: expired tickets are refused', async () => {
  mock(declared());
  const ticket = await signIn();
  const real = Date.now;
  Date.now = () => real() + 601_000;
  try {
    const r = await tokenCall({ code: 'c0de', code_verifier: 'v', repo: 'o/r', repo_id: 42, ticket });
    assert.equal(((await r.json()) as any).error, 'invalid_ticket');
  } finally {
    Date.now = real;
  }
});

test('token: GitHub exchange errors pass through', async () => {
  mock(declared());
  const ticket = await signIn();
  mock({ 'https://github.com/login/oauth/access_token': () => Response.json({ error: 'bad_verification_code' }) });
  const r = await tokenCall({ code: 'c0de', code_verifier: 'v', repo: 'o/r', repo_id: 42, ticket });
  assert.equal(r.status, 400);
  assert.equal(((await r.json()) as any).error, 'bad_verification_code');
});

test('token: scope_check_failed when the App is not installed', async () => {
  mock(declared());
  const ticket = await signIn();
  mock({ ...githubOk(), 'https://api.github.com/applications/cid/token/scoped': () => Response.json({ message: 'Unprocessable' }, { status: 422 }) });
  const r = await tokenCall({ code: 'c0de', code_verifier: 'v', repo: 'o/r', repo_id: 42, ticket });
  assert.equal(r.status, 403);
  assert.equal(((await r.json()) as any).error, 'scope_check_failed');
});

test('token: scope_check_failed when the id belongs to another repository', async () => {
  mock(declared());
  const ticket = await signIn();
  mock(githubOk('someone/else'));
  const r = await tokenCall({ code: 'c0de', code_verifier: 'v', repo: 'o/r', repo_id: 42, ticket });
  assert.equal(((await r.json()) as any).error, 'scope_check_failed');
});

test('token: preflight', async () => {
  const r = await call('/token', { method: 'OPTIONS', headers: { Origin: PAGE } });
  assert.equal(r.status, 204);
  assert.equal(r.headers.get('access-control-allow-origin'), PAGE);
});

test('origins: parsing and validation', () => {
  assert.deepEqual(parseOrigins('{"origins": ["https://a.org/x", "http://localhost:4200", "http://b.org", "nope", 3]}'), ['https://a.org', 'http://localhost:4200']);
  assert.deepEqual(parseOrigins('not json'), []);
  assert.deepEqual(parseOrigins('{"origins": "https://a.org"}'), []);
  assert.equal(validOrigin('http://127.0.0.1:8000/x'), 'http://127.0.0.1:8000');
  assert.equal(validOrigin('ftp://a.org'), undefined);
});

// ---- review index ----

const meta = (file: string, rec = 'minor', extra: Record<string, unknown> = {}) =>
  `<!-- quarto-opr ${JSON.stringify({ v: 1, file, recommendation: rec, ...extra })} -->\n| | |\n\n<!-- quarto-opr:review -->\n\nReview body text.\n`;
const node = (n: number, login: string, body: string, updatedAt = '2026-01-01T00:00:00Z', replies = 0) => ({
  number: n, url: `https://github.com/o/r/discussions/${n}`, createdAt: updatedAt, updatedAt, body,
  comments: { totalCount: replies },
  author: { login, avatarUrl: `https://a/${login}` },
});
// GET /repos/o/r/collaborators/{login}/permission: a permission, or an HTTP status
const permRoute = (perms: Record<string, string | number> = {}) => ({
  'https://api.github.com/repos/o/r/collaborators/': (_: RequestInit | undefined, url = '') => {
    const p = perms[decodeURIComponent(url.split('/collaborators/')[1].split('/')[0])];
    if (typeof p === 'number') return Response.json({ message: 'Server Error' }, { status: p });
    return p ? Response.json({ permission: p, role_name: p }) : Response.json({ message: 'Not Found' }, { status: 404 });
  },
});
function ghMock(nodes: unknown[], opts: { installed?: boolean; cats?: unknown[]; perms?: Record<string, string | number> } = {}) {
  mock({
    ...permRoute(opts.perms),
    'https://api.github.com/repos/o/r/installation': () => (opts.installed === false ? new Response('{"message":"Not Found"}', { status: 404 }) : Response.json({ id: 7 })),
    'https://api.github.com/app/installations/7/access_tokens': () => Response.json({ token: 'it', expires_at: new Date(Date.now() + 3600_000).toISOString() }),
    'https://api.github.com/graphql': () => Response.json({ data: { repository: { discussionCategories: { nodes: opts.cats ?? [{ id: 'C1', name: 'Reviews', slug: 'reviews' }] }, discussions: { nodes } } } }),
  });
}

test('reviews: counts, dedupes per author and filters by file', async () => {
  const legacyMeta = `<!-- quarto-reviewer ${JSON.stringify({ v: 1, file: 'paper.qmd', recommendation: 'accept' })} -->\n| | |\n\n<!-- quarto-reviewer:review -->\n\nLegacy review.\n`;
  ghMock([
    node(5, 'ann', meta('paper.qmd', 'major', { coi: true, coiText: 'Advisor', version: '0.2' }), '2026-01-02T00:00:00Z', 3),
    node(4, 'bob', meta('other.qmd')),
    node(3, 'ann', meta('paper.qmd')),
    node(2, 'cy', 'no metadata'),
    node(1, 'dee', legacyMeta),
  ]);
  const r = await call('/reviews?repo=o/r&file=paper.qmd&category=reviews');
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('access-control-allow-origin'), '*');
  const j: any = await r.json();
  assert.equal(j.count, 2);
  assert.deepEqual(j.reviewers.map((x: any) => [x.login, x.number, x.recommendation]), [['ann', 5, 'major'], ['dee', 1, 'accept']]);
  assert.equal(j.reviewers[0].avatar, 'https://a/ann');
  assert.equal(j.reviewers[0].coi, true);
  assert.equal(j.reviewers[0].coiText, 'Advisor');
  assert.equal(j.reviewers[0].version, '0.2');
  assert.equal(j.reviewers[0].replies, 3);
  assert.ok(j.reviewers[0].body.includes('Review body text.'));
  assert.ok(j.reviewers[1].body.includes('Legacy review.'));
  // the JWT is signed with the App key
  const jwt = String((calls[0].init!.headers as any).Authorization).slice(7);
  assert.equal(JSON.parse(Buffer.from(jwt.split('.')[1], 'base64url').toString()).iss, '123');
  // cached: a second call reaches nothing
  const n = calls.length;
  assert.equal((await call('/reviews?repo=o/r&file=paper.qmd&category=reviews')).status, 200);
  assert.equal(calls.length, n);
});

test('reviews: the authors\' own reviews are neither counted nor listed', async () => {
  const hidden = { labels: { nodes: [{ name: 'opr-hidden' }] } };
  ghMock(
    [
      node(5, 'Owner', meta('paper.qmd', 'accept')),
      { ...node(4, 'maint', meta('paper.qmd', 'accept')), ...hidden },
      node(3, 'reader', meta('paper.qmd', 'major')),
      node(2, 'triager', meta('paper.qmd')),
    ],
    { perms: { Owner: 'admin', maint: 'write', reader: 'read', triager: 'read' } },
  );
  const j: any = await (await call('/reviews?repo=o/r&file=paper.qmd&category=reviews')).json();
  assert.equal(j.count, 2);
  assert.deepEqual(j.reviewers.map((x: any) => x.login), ['reader', 'triager']);
  assert.deepEqual(j.hidden, []);
  assert.ok(calls.some((c) => c.url === 'https://api.github.com/repos/o/r/collaborators/Owner/permission'));
  // the index is cached as usual
  const n = calls.length;
  await call('/reviews?repo=o/r&file=paper.qmd&category=reviews');
  assert.equal(calls.length, n);
});

test('reviews: when write access cannot be checked, the author association decides', async () => {
  ghMock(
    [
      { ...node(3, 'own', meta('paper.qmd')), authorAssociation: 'OWNER' },
      { ...node(2, 'collab', meta('paper.qmd')), authorAssociation: 'COLLABORATOR' },
      { ...node(1, 'member', meta('paper.qmd')), authorAssociation: 'MEMBER' },
    ],
    { perms: { own: 500, collab: 500, member: 500 } },
  );
  const j: any = await (await call('/reviews?repo=o/r&file=paper.qmd&category=reviews')).json();
  // MEMBER alone is not write access
  assert.deepEqual(j.reviewers.map((x: any) => x.login), ['member']);
});

test('reviews: browsers keep the index no longer than the service does', async () => {
  const maxAge = (r: Response) => Number(/max-age=(\d+)/.exec(r.headers.get('cache-control') ?? '')![1]);
  ghMock([node(1, 'ann', meta('paper.qmd'))]);
  const fresh = await call('/reviews?repo=o/r&file=paper.qmd&category=reviews');
  assert.ok(maxAge(fresh) > 290 && maxAge(fresh) <= 300);
  // from the cache: what is left of its lifetime
  const realNow = Date.now;
  try {
    Date.now = () => realNow() + 200_000;
    const hit = await call('/reviews?repo=o/r&file=paper.qmd&category=reviews');
    assert.ok(maxAge(hit) > 90 && maxAge(hit) <= 100, String(maxAge(hit)));
  } finally {
    Date.now = realNow;
  }
  // an index kept for a minute only is kept by browsers for a minute only
  resetCaches();
  ghMock([{ ...node(1, 'ann', meta('paper.qmd')), authorAssociation: 'NONE' }], { perms: { ann: 500 } });
  assert.ok(maxAge(await call('/reviews?repo=o/r&file=paper.qmd&category=reviews')) <= 60);
});

const SOUND = { term: 'convincing', label: 'Convincing', rank: 1, of: 5 };

test('reviews: assessments pass through, and reviews without one have none', async () => {
  ghMock([
    node(3, 'ann', meta('paper.qmd', 'minor', { assessment: { soundness: SOUND, 'elife-evidence': { term: 'solid', label: 'Solid', rank: 3, of: 6 } } })),
    node(2, 'bob', meta('paper.qmd', 'major', { assessment: { soundness: { ...SOUND, rank: 7 } } })),
    node(1, 'cy', meta('paper.qmd')),
  ]);
  const j: any = await (await call('/reviews?repo=o/r&file=paper.qmd&category=reviews')).json();
  assert.deepEqual(j.reviewers.map((x: any) => x.login), ['ann', 'bob', 'cy']);
  assert.deepEqual(j.reviewers[0].assessment, { soundness: SOUND, 'elife-evidence': { term: 'solid', label: 'Solid', rank: 3, of: 6 } });
  // nothing valid left, or nothing given: no assessment at all
  assert.equal('assessment' in j.reviewers[1], false);
  assert.equal('assessment' in j.reviewers[2], false);
});

test('assessment: malformed entries are dropped', () => {
  for (const bad of [null, 'soundness', [SOUND], 3]) assert.equal(readAssessment(bad), undefined);
  const got = readAssessment({
    soundness: SOUND,
    'Bad Id': SOUND,
    '1st': SOUND,
    none: null,
    text: 'convincing',
    'no-term': { label: 'X', rank: 0, of: 3 },
    'empty-term': { ...SOUND, term: '' },
    'num-term': { ...SOUND, term: 2 },
    'num-label': { ...SOUND, label: 2 },
    'str-rank': { ...SOUND, rank: '1' },
    'frac-rank': { ...SOUND, rank: 1.5 },
    'neg-rank': { ...SOUND, rank: -1 },
    'rank-past-end': { ...SOUND, rank: 5 },
    'of-2': { ...SOUND, rank: 0, of: 2 },
    'of-7': { ...SOUND, of: 7 },
    'last-of-3': { term: 'no', label: 'No', rank: 2, of: 3, extra: 'dropped' },
    'first-of-6': { term: 'a', label: 'A', rank: 0, of: 6 },
  });
  assert.deepEqual(got, {
    soundness: SOUND,
    'last-of-3': { term: 'no', label: 'No', rank: 2, of: 3 },
    'first-of-6': { term: 'a', label: 'A', rank: 0, of: 6 },
  });
});

test('reviews: category not found is 404', async () => {
  ghMock([], { cats: [{ id: 'C2', name: 'Other', slug: 'other' }] });
  const r = await call('/reviews?repo=o/r&file=paper.qmd&category=Nope');
  assert.equal(r.status, 404);
  assert.ok(((await r.json()) as any).error);
  assert.equal(r.headers.get('access-control-allow-origin'), '*');
});

test('reviews: App not installed is 404', async () => {
  ghMock([], { installed: false });
  assert.equal((await call('/reviews?repo=o/r&file=paper.qmd')).status, 404);
});

test('reviews: validates repo and file', async () => {
  assert.equal((await call('/reviews?repo=bad&file=a.qmd')).status, 400);
  assert.equal((await call('/reviews?repo=o/r')).status, 400);
  assert.equal((await call('/reviews?repo=o/r&file=../x.qmd')).status, 400);
  assert.equal((await call('/reviews?repo=o/r&file=/etc/x')).status, 400);
});

test('categories: lists the repo id and discussion categories', async () => {
  mock({
    'https://api.github.com/repos/o/r/installation': () => Response.json({ id: 7 }),
    'https://api.github.com/app/installations/7/access_tokens': () => Response.json({ token: 'it', expires_at: new Date(Date.now() + 3600_000).toISOString() }),
    'https://api.github.com/graphql': () => Response.json({ data: { repository: { databaseId: 42, isPrivate: false, hasDiscussionsEnabled: true, discussionCategories: { nodes: [{ name: 'General', slug: 'general', emoji: ':speech_balloon:', description: '' }] } } } }),
  });
  const r = await call('/categories?repo=o/r');
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('access-control-allow-origin'), '*');
  const j: any = await r.json();
  assert.equal(j.repoId, 42);
  assert.deepEqual(j.categories.map((c: any) => c.name), ['General']);
});

test('categories: validates repo', async () => {
  assert.equal((await call('/categories?repo=bad')).status, 400);
});

test('unknown routes are 404', async () => {
  assert.equal((await call('/auth/login')).status, 404);
  assert.equal((await call('/token')).status, 404);
});

// ---- policy and reviewer ids ----

test('policy: protected reviews are off unless allowed', () => {
  assert.deepEqual(parsePolicy('{"origins": ["https://a.org"]}'), { origins: ['https://a.org'], protected: { allow: false, minAccountAgeDays: 90 }, blocked: [] });
  assert.deepEqual(parsePolicy('not json'), { origins: [], protected: { allow: false, minAccountAgeDays: 90 }, blocked: [] });
  assert.equal(parsePolicy('{"protected": {"allow": "yes"}}').protected.allow, false);
  assert.equal(parsePolicy('{"protected": true}').protected.allow, false);
});

test('policy: minAccountAgeDays defaults to 90 and must be a non-negative number', () => {
  assert.deepEqual(parsePolicy('{"protected": {"allow": true}}').protected, { allow: true, minAccountAgeDays: 90 });
  assert.deepEqual(parsePolicy('{"protected": {"allow": true, "minAccountAgeDays": 180}}').protected, { allow: true, minAccountAgeDays: 180 });
  assert.equal(parsePolicy('{"protected": {"allow": true, "minAccountAgeDays": 0}}').protected.minAccountAgeDays, 0);
  assert.equal(parsePolicy('{"protected": {"allow": true, "minAccountAgeDays": 30.7}}').protected.minAccountAgeDays, 30);
  for (const bad of ['-1', '"180"', 'null']) {
    assert.equal(parsePolicy(`{"protected": {"allow": true, "minAccountAgeDays": ${bad}}}`).protected.minAccountAgeDays, 90);
  }
});

test('policy: blocked keeps full reviewer ids only, with or without rid:', () => {
  const a = 'a'.repeat(64), b = 'B'.repeat(64);
  const p = parsePolicy(JSON.stringify({ blocked: [a, `rid:${b}`, 'rid:a3f9', 'a3f9c2', 7, a] }));
  assert.deepEqual(p.blocked, [a, 'b'.repeat(64)]);
  assert.deepEqual(parsePolicy('{"blocked": "x"}').blocked, []);
});

test('reviewer ids: stable per repository and user, different across both and keys', async () => {
  const r = await reviewerId('key', 42, 1001);
  assert.match(r, /^[0-9a-f]{64}$/);
  assert.equal(await reviewerId('key', 42, 1001), r);
  assert.notEqual(await reviewerId('key', 43, 1001), r);
  assert.notEqual(await reviewerId('key', 42, 1002), r);
  assert.notEqual(await reviewerId('other', 42, 1001), r);
  // HMAC-SHA256(key, "opr-rid:v1:42:1001")
  const { createHmac } = await import('node:crypto');
  assert.equal(r, createHmac('sha256', 'key').update('opr-rid:v1:42:1001').digest('hex'));
});

// ---- protected reviews ----

const RID_KEY = 'r'.repeat(32);
const penv = { ...env, RID_KEY };
const pcall = (path: string, init?: RequestInit, e: object = penv) => handle(new Request(S + path, init), e as typeof env);
const ME = { id: 1001, login: 'ann', created_at: '2020-01-01T00:00:00Z' };
const ridOf = (userId = ME.id, repoId = 42) => reviewerId(RID_KEY, repoId, userId);
const BOT = { __typename: 'Bot', login: 'opr-app', avatarUrl: 'https://a/bot' };
const user = (login: string, databaseId: number) => ({ __typename: 'User', login, avatarUrl: `https://a/${login}`, databaseId });
const disc = (n: number, author: object, body: string, updatedAt = '2026-01-01T00:00:00Z', extra: object = {}) => ({
  id: `D${n}`, number: n, url: `https://github.com/o/r/discussions/${n}`, createdAt: updatedAt, updatedAt, body, author, editor: null,
  comments: { totalCount: 0, nodes: [] }, labels: { nodes: [] }, ...extra,
});
const POLICY = { origins: [PAGE], protected: { allow: true, minAccountAgeDays: 180 } };

let mutations: { query: string; input: any }[] = [];
let store: any[] = [];
function protectedMock(nodes: unknown[], opts: { policy?: object; me?: object | null; repoId?: number; app?: () => Response; onCreate?: () => void; delay?: number; perms?: Record<string, string | number> } = {}) {
  mutations = [];
  store = [...nodes];
  let next = 99;
  resetCaches();
  mock({
    [ORIGINS]: () => Response.json(opts.policy ?? POLICY),
    ...permRoute(opts.perms),
    'https://api.github.com/user': () => (opts.me === null ? Response.json({ message: 'Bad credentials' }, { status: 401 }) : Response.json(opts.me ?? ME)),
    'https://api.github.com/repos/o/r/installation': () => Response.json({ id: 7 }),
    'https://api.github.com/app/installations/7/access_tokens': () => Response.json({ token: 'it', expires_at: new Date(Date.now() + 3600_000).toISOString() }),
    'https://api.github.com/app': () => (opts.app ? opts.app() : Response.json({ slug: 'opr-app' })),
    'https://api.github.com/graphql': async (init) => {
      const { query, variables } = JSON.parse(String(init!.body));
      if (query.startsWith('mutation')) {
        mutations.push({ query, input: variables.input });
        if (query.includes('createDiscussion')) {
          opts.onCreate?.();
          const n = next++;
          const at = new Date().toISOString();
          store.push(disc(n, BOT, variables.input.body, at));
          return Response.json({ data: { createDiscussion: { discussion: { id: `D${n}`, number: n, url: `https://github.com/o/r/discussions/${n}`, createdAt: at } } } });
        }
        const n = Number(variables.input.discussionId.slice(1));
        if (query.includes('updateDiscussion')) return Response.json({ data: { updateDiscussion: { discussion: { id: variables.input.discussionId, number: n, url: `https://github.com/o/r/discussions/${n}` } } } });
        if (query.includes('closeDiscussion')) {
          const d = store.find((x) => x.id === variables.input.discussionId);
          if (d) Object.assign(d, { closed: true, stateReason: variables.input.reason });
          return Response.json({ data: { closeDiscussion: { discussion: { id: variables.input.discussionId } } } });
        }
        return Response.json({ data: { addDiscussionComment: { comment: { id: 'C1' } } } });
      }
      // a discussion's comments, latest first, 100 at a time; the cursor is the index to read back from
      if (query.includes('node(id:')) {
        const all = store.find((x) => x.id === variables.id)?.comments?.nodes ?? [];
        const end = variables.b ? Number(variables.b) : all.length;
        const start = Math.max(0, end - 100);
        return Response.json({ data: { node: { comments: { nodes: all.slice(start, end), pageInfo: { hasPreviousPage: start > 0, startCursor: String(start) } } } } });
      }
      // discussions a page at a time; the cursor is the next index
      const start = variables.a ? Number(variables.a) : 0;
      const page = { nodes: store.slice(start, start + 100), pageInfo: { hasNextPage: start + 100 < store.length, endCursor: String(start + 100) } };
      // a read can take a while to come back, so concurrent requests interleave as they would against GitHub
      if (opts.delay) await new Promise((r) => setTimeout(r, opts.delay));
      return Response.json({ data: { repository: { id: 'R1', databaseId: opts.repoId ?? 42, isPrivate: false, discussionCategories: { nodes: [{ id: 'C1', name: 'Reviews', slug: 'reviews' }] }, discussions: page } } });
    },
  });
}
const pbody = (extra: Record<string, unknown> = {}) => meta('paper.qmd', 'minor', extra);
const post = (body: Record<string, unknown>, origin = PAGE, token = 'user-token') =>
  pcall('/protected?repo=o/r', {
    method: 'POST',
    headers: { Origin: origin, 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify({ repo: 'o/r', category: 'Reviews', file: 'paper.qmd', title: 'Protected review: A paper', body: pbody(), ...body }),
  });
const getMine = (origin = PAGE) =>
  pcall('/protected?repo=o/r&category=Reviews&file=paper.qmd', { headers: { Origin: origin, Authorization: 'Bearer user-token' } });

test('protected: creates with the App, marking the metadata and dropping client fields', async () => {
  protectedMock([]);
  const r = await post({ body: pbody({ rid: 'f'.repeat(64), protected: false, login: 'ann' }) });
  assert.equal(r.status, 201);
  assert.equal(r.headers.get('access-control-allow-origin'), PAGE);
  const j: any = await r.json();
  const rid = await ridOf();
  assert.equal(j.number, 99);
  assert.equal(j.code, rid.slice(0, 6));
  assert.equal(mutations.length, 1);
  const { input } = mutations[0];
  assert.deepEqual([input.repositoryId, input.categoryId, input.title], ['R1', 'C1', 'Protected review: A paper']);
  const m = JSON.parse(/^<!-- quarto-opr (\{.*?\}) -->/.exec(input.body)![1]);
  assert.equal(m.protected, true);
  assert.equal(m.rid, rid);
  assert.equal(m.login, undefined);
  assert.equal(m.file, 'paper.qmd');
  assert.ok(input.body.endsWith('Review body text.\n'));
  // the user token only identifies the reader; GitHub is written to with the installation token
  assert.equal((calls.find((c) => c.url === 'https://api.github.com/user')!.init!.headers as any).Authorization, 'Bearer user-token');
  for (const c of calls.filter((c) => c.url.endsWith('/graphql'))) assert.equal((c.init!.headers as any).Authorization, 'Bearer it');
});

test('protected: the marker keeps the assessment', async () => {
  protectedMock([]);
  const assessment = { soundness: SOUND, contribution: { term: 'clear', label: 'Clear', rank: 1, of: 5 } };
  assert.equal((await post({ body: pbody({ assessment }) })).status, 201);
  const m = JSON.parse(/^<!-- quarto-opr (\{.*?\}) -->/.exec(mutations[0].input.body)![1]);
  assert.deepEqual(m.assessment, assessment);
  assert.equal(m.protected, true);
  // and the index reads it back
  const j: any = await (await pcall('/reviews?repo=o/r&file=paper.qmd&category=Reviews')).json();
  assert.deepEqual(j.reviewers[0].assessment, assessment);
});

test('protected: updates the caller\'s review and posts the change note', async () => {
  const rid = await ridOf();
  protectedMock([
    disc(8, BOT, pbody({ protected: true, rid: 'e'.repeat(64) }), '2026-01-05T00:00:00Z'),
    disc(7, BOT, pbody({ protected: true, rid }), '2026-01-04T00:00:00Z'),
    disc(6, BOT, pbody({ protected: true, rid }), '2026-01-03T00:00:00Z'),
  ]);
  // a number that is not the caller's review is ignored
  const r = await post({ number: 8, note: '**Review updated** to version 0.2. <!-- quarto-opr-hidden {"reason":"spam"} -->' });
  assert.equal(r.status, 200);
  assert.equal(((await r.json()) as any).number, 7);
  assert.deepEqual(mutations.map((m) => m.input.discussionId), ['D7', 'D7']);
  assert.ok(mutations[0].query.includes('updateDiscussion'));
  assert.ok(mutations[1].query.includes('addDiscussionComment'));
  assert.ok(mutations[1].input.body.startsWith('**Review updated** to version 0.2.'));
  assert.ok(!mutations[1].input.body.includes('<!--'));
  // the caller's own number is used when it matches
  protectedMock([disc(7, BOT, pbody({ protected: true, rid }), '2026-01-04T00:00:00Z'), disc(6, BOT, pbody({ protected: true, rid }), '2026-01-03T00:00:00Z')]);
  await post({ number: 6 });
  assert.equal(mutations[0].input.discussionId, 'D6');
  assert.equal(mutations[1].input.body, '**Review updated**.');
});

test('protected: a protected marker by anyone but the App is not the caller\'s review', async () => {
  const rid = await ridOf();
  protectedMock([disc(5, user('mallory', 2002), pbody({ protected: true, rid }))]);
  assert.equal((await getMine()).status, 404);
  assert.equal((await post({})).status, 201);
  assert.ok(mutations[0].query.includes('createDiscussion'));
});

test('protected: refused when not allowed, too new, blocked or already named', async () => {
  const rid = await ridOf();
  const err = async (r: Response) => [r.status, ((await r.json()) as any).error];
  protectedMock([], { policy: { origins: [PAGE] } });
  assert.deepEqual(await err(await post({})), [403, 'not_allowed']);
  protectedMock([], { me: { ...ME, created_at: new Date(Date.now() - 100 * 86_400_000).toISOString() } });
  assert.deepEqual(await err(await post({})), [403, 'account_too_new']);
  protectedMock([], { policy: { ...POLICY, blocked: [`rid:${rid}`] } });
  assert.deepEqual(await err(await post({})), [403, 'blocked']);
  protectedMock([disc(3, user('ann', ME.id), pbody()), disc(2, user('bob', 2002), pbody())]);
  assert.deepEqual(await err(await post({})), [409, 'named_review_exists']);
  // a named review of another paper does not count
  protectedMock([disc(3, user('ann', ME.id), meta('other.qmd'))]);
  assert.equal((await post({})).status, 201);
  assert.equal(mutations.length, 1);
});

test('protected: the authors may not review their own paper', async () => {
  const err = async (r: Response) => [r.status, ((await r.json()) as any).error];
  for (const p of ['admin', 'maintain', 'write']) {
    protectedMock([], { perms: { ann: p } });
    assert.deepEqual(await err(await post({})), [403, 'own_paper'], p);
    assert.equal(mutations.length, 0);
  }
  // read or triage access, or none, is not authorship
  for (const p of ['read', 'triage']) {
    protectedMock([], { perms: { ann: p } });
    assert.equal((await post({})).status, 201, p);
  }
  // fails closed when GitHub can't say
  protectedMock([], { perms: { ann: 500 } });
  assert.deepEqual(await err(await post({})), [502, 'github_error']);
  assert.equal(mutations.length, 0);
  // looking up one's own review is still allowed
  protectedMock([], { perms: { ann: 'write' } });
  assert.equal((await getMine()).status, 404);
});

test('protected: checks origin, token, inputs and RID_KEY', async () => {
  protectedMock([]);
  const evil = await post({}, 'https://evil.example');
  assert.equal(evil.status, 403);
  assert.equal(evil.headers.get('access-control-allow-origin'), null);
  assert.equal((await post({}, PAGE, '')).status, 401);
  protectedMock([], { me: null });
  assert.equal((await post({})).status, 401);
  protectedMock([]);
  for (const bad of [{ file: '../x.qmd' }, { category: '' + '\n' }, { title: '' }, { title: 'a\nb' }, { body: 'x'.repeat(65_537) }, { body: 'no metadata' }, { body: meta('other.qmd') }, { number: -1 }, { note: 3 }]) {
    const r = await post(bad);
    assert.equal(r.status, 400, JSON.stringify(bad).slice(0, 80));
    assert.equal(r.headers.get('access-control-allow-origin'), PAGE);
  }
  assert.equal(mutations.length, 0);
  const noKey = await pcall('/protected?repo=o/r', { method: 'POST', headers: { Origin: PAGE, Authorization: 'Bearer t' }, body: JSON.stringify({ repo: 'o/r', file: 'paper.qmd' }) }, env);
  assert.equal(noKey.status, 501);
  assert.equal(noKey.headers.get('access-control-allow-origin'), PAGE);
  // the query's repo, there for the preflight, must match the body's
  const other = await pcall('/protected?repo=o/other', { method: 'POST', headers: { Origin: PAGE }, body: JSON.stringify({ repo: 'o/r' }) });
  assert.equal(other.status, 400);
});

test('protected: GET returns the caller\'s own review, or 404', async () => {
  const rid = await ridOf();
  protectedMock([disc(4, BOT, pbody({ protected: true, rid: await ridOf(2002) })), disc(3, BOT, pbody({ protected: true, rid }))]);
  const r = await getMine();
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('access-control-allow-origin'), PAGE);
  const j: any = await r.json();
  assert.deepEqual([j.id, j.number, j.code], ['D3', 3, rid.slice(0, 6)]);
  assert.ok(j.body.includes('Review body text.'));
  assert.equal(mutations.length, 0);
  protectedMock([disc(4, BOT, pbody({ protected: true, rid: await ridOf(2002) }))]);
  assert.equal((await getMine()).status, 404);
  // the rid is per repository
  protectedMock([disc(3, BOT, pbody({ protected: true, rid }))], { repoId: 43 });
  assert.equal((await getMine()).status, 404);
  assert.equal((await getMine('https://evil.example')).status, 403);
});

test('protected: preflight only for a listed origin', async () => {
  protectedMock([]);
  const ok = await pcall('/protected?repo=o/r&file=paper.qmd', { method: 'OPTIONS', headers: { Origin: PAGE } });
  assert.equal(ok.status, 204);
  assert.equal(ok.headers.get('access-control-allow-origin'), PAGE);
  assert.ok(ok.headers.get('access-control-allow-headers')!.includes('Authorization'));
  const evil = await pcall('/protected?repo=o/r', { method: 'OPTIONS', headers: { Origin: 'https://evil.example' } });
  assert.equal(evil.headers.get('access-control-allow-origin'), null);
  const norepo = await pcall('/protected', { method: 'OPTIONS', headers: { Origin: PAGE } });
  assert.equal(norepo.headers.get('access-control-allow-origin'), null);
});

// ---- review index: protected, hidden, edited ----

const index = async (e: object = penv) => (await pcall('/reviews?repo=o/r&file=paper.qmd&category=Reviews', undefined, e)).json() as Promise<any>;
const hide = (reason: string | null, note = 'Explained.', assoc = 'OWNER', createdAt = '2026-02-01T00:00:00Z') => ({
  body: reason === null ? note : `<!-- quarto-opr-hidden ${JSON.stringify({ reason })} -->\n${note}`, authorAssociation: assoc, createdAt,
});
const hiddenWith = (...comments: object[]) => ({ labels: { nodes: [{ name: 'opr-hidden' }] }, comments: { totalCount: comments.length, nodes: comments } });

test('reviews: protected reviewers are shown by code, deduplicated by rid', async () => {
  const rid = await ridOf(), other = await ridOf(2002);
  protectedMock([
    disc(9, BOT, pbody({ protected: true, rid }), '2026-01-09T00:00:00Z'),
    disc(8, BOT, pbody({ protected: true, rid }), '2026-01-08T00:00:00Z'),
    disc(7, BOT, pbody({ protected: true, rid: other }), '2026-01-07T00:00:00Z'),
    disc(6, user('mallory', 3003), pbody({ protected: true, rid: 'c'.repeat(64) }), '2026-01-06T00:00:00Z'),
    disc(5, BOT, pbody({ protected: true, rid: 'not-a-rid' }), '2026-01-05T00:00:00Z'),
  ]);
  const j = await index();
  assert.equal(j.count, 4);
  const [a, b, c, d] = j.reviewers;
  assert.deepEqual([a.number, a.protected, a.code, a.rid, a.login, a.avatar], [9, true, rid.slice(0, 6), rid, null, null]);
  assert.ok(a.body.includes('Review body text.'));
  assert.equal(b.number, 7);
  // a protected marker on someone else's discussion is a named review
  assert.deepEqual([c.number, c.login, c.protected], [6, 'mallory', undefined]);
  // and so is one with a bad rid, even from the App
  assert.deepEqual([d.number, d.login], [5, 'opr-app']);
  assert.deepEqual(j.hidden, []);
  assert.deepEqual(j.policy, { protected: { allow: true, minAccountAgeDays: 180 } });
});

test('reviews: a named and a protected review from one account count once, the latest', async () => {
  const rid = await ridOf();
  const nodes = [
    disc(9, user('ann', ME.id), pbody(), '2026-01-09T00:00:00Z'),
    disc(8, BOT, pbody({ protected: true, rid }), '2026-01-08T00:00:00Z'),
    disc(7, user('ann', ME.id), pbody(), '2026-01-07T00:00:00Z'),
  ];
  protectedMock(nodes);
  let j = await index();
  assert.deepEqual(j.reviewers.map((r: any) => r.number), [9]);
  protectedMock([nodes[1], nodes[0]].map((n, i) => ({ ...n, createdAt: `2026-01-0${9 - i}T00:00:00Z` })));
  j = await index();
  assert.deepEqual(j.reviewers.map((r: any) => [r.number, !!r.protected]), [[8, true]]);
  // without RID_KEY the index cannot tell, and protected reviews are not offered
  protectedMock(nodes);
  j = await index(env);
  assert.deepEqual(j.reviewers.map((r: any) => r.number), [9, 8]);
  assert.equal(j.policy.protected.allow, false);
});

test('reviews: edits by someone other than the reviewer are flagged', async () => {
  protectedMock([
    disc(3, user('ann', 1), pbody(), '2026-01-03T00:00:00Z', { editor: { login: 'owner' } }),
    disc(2, user('bob', 2), pbody(), '2026-01-02T00:00:00Z', { editor: { login: 'bob' } }),
    disc(1, BOT, pbody({ protected: true, rid: await ridOf() }), '2026-01-01T00:00:00Z', { editor: { login: 'opr-app[bot]' } }),
  ]);
  const j = await index();
  assert.deepEqual(j.reviewers.map((r: any) => !!r.editedByOther), [true, false, false]);
});

test('reviews: hidden reviews are listed apart, with the authors\' reason', async () => {
  const rid = await ridOf();
  protectedMock([
    disc(9, user('ann', 1), pbody(), '2026-01-09T00:00:00Z', hiddenWith(hide('off-topic', 'Old.', 'MEMBER', '2026-01-01T00:00:00Z'), hide('conduct', 'Personal attacks.', 'COLLABORATOR'))),
    disc(8, user('bob', 2), pbody(), '2026-01-08T00:00:00Z', hiddenWith(hide('spam', 'Ads.'))),
    disc(7, BOT, pbody({ protected: true, rid }), '2026-01-07T00:00:00Z', hiddenWith(hide('conduct', 'Not by the authors.', 'NONE'), hide('nonsense'), hide(null, 'Just a reply'))),
    disc(6, user('cy', 3), pbody(), '2026-01-06T00:00:00Z', { labels: { nodes: [{ name: 'minor' }] } }),
    // ann's older review stays out: hiding does not bring it back
    disc(5, user('ann', 1), pbody(), '2026-01-05T00:00:00Z'),
  ]);
  const j = await index();
  assert.equal(j.count, 1);
  assert.deepEqual(j.reviewers.map((r: any) => r.login), ['cy']);
  assert.equal(j.hidden.length, 3);
  const [a, b, c] = j.hidden;
  assert.deepEqual([a.number, a.reason, a.note, a.protected, a.login], [9, 'conduct', 'Personal attacks.', false, 'ann']);
  assert.ok(a.body.includes('Review body text.'));
  assert.deepEqual([b.number, b.reason, b.note, 'body' in b], [8, 'spam', 'Ads.', false]);
  assert.deepEqual([c.number, c.reason, c.note, c.protected, c.code, c.login], [7, 'none', '', true, rid.slice(0, 6), undefined]);
});

test('hiddenReason: the latest valid marker by the authors', () => {
  assert.deepEqual(hiddenReason([]), { reason: 'none', note: '' });
  assert.deepEqual(hiddenReason([hide('spam', 'x', 'OWNER', '2026-01-02T00:00:00Z'), hide('conduct', 'y', 'OWNER', '2026-01-01T00:00:00Z')]), { reason: 'spam', note: 'x' });
  assert.deepEqual(hiddenReason([{ body: '  <!--quarto-opr-hidden {"reason":"off-topic"}-->  Not about this paper.  ', authorAssociation: 'MEMBER', createdAt: '' }]), { reason: 'off-topic', note: 'Not about this paper.' });
  assert.deepEqual(hiddenReason([{ body: 'Text first <!-- quarto-opr-hidden {"reason":"spam"} -->', authorAssociation: 'OWNER' }]), { reason: 'none', note: '' });
  assert.deepEqual(hiddenReason([{ body: '<!-- quarto-opr-hidden {bad json} -->', authorAssociation: 'OWNER' }, null]), { reason: 'none', note: '' });
});

// ---- one review per account: every discussion, locks and duplicates ----

const filler = (count: number, from = 1000) => Array.from({ length: count }, (_, i) => disc(from + i, user(`u${i}`, 5000 + i), meta('other.qmd'), '2027-01-01T00:00:00Z'));

test('protected: finds the caller\'s review past the first page of discussions', async () => {
  const rid = await ridOf();
  protectedMock([...filler(250), disc(7, BOT, pbody({ protected: true, rid }), '2025-01-01T00:00:00Z')]);
  assert.equal(((await (await getMine()).json()) as any).number, 7);
  const r = await post({});
  assert.equal(r.status, 200);
  assert.equal(mutations[0].input.discussionId, 'D7');
  // and an old named review past the first page still counts
  protectedMock([...filler(250), disc(7, user('ann', ME.id), pbody(), '2025-01-01T00:00:00Z')]);
  assert.equal(((await (await post({})).json()) as any).error, 'named_review_exists');
  assert.equal(mutations.length, 0);
});

test('protected: refuses with 503 rather than risk a duplicate when a category has too many discussions', async () => {
  protectedMock(filler(MAX_DISCUSSIONS + 50));
  const r = await post({});
  assert.equal(r.status, 503);
  assert.deepEqual(await r.json(), { error: 'too_many_discussions', max: MAX_DISCUSSIONS });
  assert.equal(mutations.length, 0);
  assert.equal((await getMine()).status, 503);
});

test('reviews: past the cap the index carries on, marked incomplete', async () => {
  protectedMock([...filler(MAX_DISCUSSIONS + 50, 3000).map((d, i) => (i === 0 ? { ...d, body: pbody() } : d))]);
  const warn = console.warn;
  const logged: string[] = [];
  console.warn = (m: string) => logged.push(m);
  try {
    const j = await index();
    assert.equal(j.count, 1);
    assert.equal(j.incomplete, true);
    assert.ok(logged.some((m) => m.includes('more than')));
  } finally {
    console.warn = warn;
  }
});

test('protected: two submissions at once from one account create one review', async () => {
  protectedMock([], { delay: 30 });
  const [a, b] = await Promise.all([post({}), post({})]);
  assert.deepEqual([a.status, b.status].sort(), [200, 201]);
  const creates = mutations.filter((m) => m.query.includes('createDiscussion'));
  assert.equal(creates.length, 1);
  assert.ok(mutations.some((m) => m.query.includes('updateDiscussion') && m.input.discussionId === 'D99'));
});

test('protected: a duplicate made elsewhere at the same time is merged into the earliest and closed', async () => {
  const rid = await ridOf();
  // another instance creates the account's review while this one is creating
  protectedMock([], { onCreate: () => store.push(disc(98, BOT, pbody({ protected: true, rid }), '2026-01-01T00:00:00Z')) });
  const r = await post({ body: pbody({ recommendation: 'accept' }) });
  assert.equal(r.status, 200);
  assert.equal(((await r.json()) as any).number, 98);
  const [create, update, close] = mutations;
  assert.ok(create.query.includes('createDiscussion'));
  assert.ok(update.query.includes('updateDiscussion'));
  assert.equal(update.input.discussionId, 'D98');
  assert.equal(update.input.body, create.input.body);
  assert.ok(close.query.includes('closeDiscussion'));
  assert.deepEqual(close.input, { discussionId: 'D99', reason: 'DUPLICATE' });
  // the closed copy is ignored by the index and by GET
  const j = await index();
  assert.deepEqual(j.reviewers.map((x: any) => x.number), [98]);
  assert.equal(((await (await getMine()).json()) as any).number, 98);
});

test('reviews: only protected reviews closed as duplicates are left out', async () => {
  const rid = await ridOf();
  protectedMock([
    disc(9, BOT, pbody({ protected: true, rid }), '2026-01-09T00:00:00Z', { closed: true, stateReason: 'DUPLICATE' }),
    disc(8, BOT, pbody({ protected: true, rid }), '2026-01-08T00:00:00Z'),
    disc(7, user('bob', 2), pbody(), '2026-01-07T00:00:00Z', { closed: true, stateReason: 'DUPLICATE' }),
    disc(6, BOT, pbody({ protected: true, rid: await ridOf(2002) }), '2026-01-06T00:00:00Z', { closed: true, stateReason: 'RESOLVED' }),
  ]);
  const j = await index();
  assert.deepEqual(j.reviewers.map((x: any) => x.number), [8, 7, 6]);
});

// ---- which review wins: written, not updated ----

test('reviews: a hide comment does not change which review wins', async () => {
  const rid = await ridOf();
  const later = '2026-03-01T00:00:00Z'; // when the maintainer commented
  const hiddenLater = (d: any) => ({ ...d, updatedAt: later, ...hiddenWith(hide('conduct', 'x', 'OWNER', later)) });
  // per login: ann's newer review (9) is hidden; the comment bumps its updatedAt, and the older one (5) gets a reply too
  protectedMock([
    hiddenLater(disc(9, user('ann', 1), pbody(), '2026-01-09T00:00:00Z')),
    { ...disc(5, user('ann', 1), pbody(), '2026-01-05T00:00:00Z'), updatedAt: '2026-04-01T00:00:00Z' },
  ]);
  let j = await index();
  assert.deepEqual([j.count, j.hidden.map((h: any) => h.number)], [0, [9]]);
  // per rid: the older protected review is the one hidden, and its comment is the latest activity
  protectedMock([
    disc(8, BOT, pbody({ protected: true, rid }), '2026-01-08T00:00:00Z'),
    hiddenLater(disc(4, BOT, pbody({ protected: true, rid }), '2026-01-04T00:00:00Z')),
  ]);
  j = await index();
  assert.deepEqual([j.reviewers.map((r: any) => r.number), j.hidden], [[8], []]);
  // named vs protected: an edit counts, a comment does not
  protectedMock([
    hiddenLater(disc(7, user('ann', ME.id), pbody(), '2026-01-07T00:00:00Z')),
    disc(6, BOT, pbody({ protected: true, rid }), '2026-01-06T00:00:00Z', { lastEditedAt: '2026-01-10T00:00:00Z' }),
  ]);
  j = await index();
  assert.deepEqual([j.reviewers.map((r: any) => [r.number, r.protected]), j.hidden], [[[6, true]], []]);
});

// ---- the App's name ----

test('reviews: if the App\'s name cannot be looked up, the rest are listed and protected claims left out', async () => {
  const rid = await ridOf();
  let fail = true;
  protectedMock(
    [
      disc(9, BOT, pbody({ protected: true, rid }), '2026-01-09T00:00:00Z'),
      disc(8, user('mallory', 3), pbody({ protected: true, rid: 'c'.repeat(64) }), '2026-01-08T00:00:00Z'),
      disc(7, user('bob', 2), pbody(), '2026-01-07T00:00:00Z'),
    ],
    { app: () => (fail ? Response.json({ message: 'Server Error' }, { status: 500 }) : Response.json({ slug: 'opr-app' })) },
  );
  const error = console.error;
  const logged: string[] = [];
  console.error = (m: string) => logged.push(m);
  try {
    const r = await pcall('/reviews?repo=o/r&file=paper.qmd&category=Reviews');
    assert.equal(r.status, 200);
    const j: any = await r.json();
    assert.deepEqual(j.reviewers.map((x: any) => x.login), ['bob']);
    assert.equal(j.count, 1);
    assert.equal(j.incomplete, true);
    assert.ok(logged.some((m) => m.includes("App's name")));
  } finally {
    console.error = error;
  }
  // kept for a minute only; then the name is found, remembered, and the index is whole
  fail = false;
  const real = Date.now;
  Date.now = () => real() + 61_000;
  try {
    const j = await index();
    assert.deepEqual(j.reviewers.map((x: any) => x.number), [9, 8, 7]);
    assert.equal('incomplete' in j, false);
  } finally {
    Date.now = real;
  }
});

test('reviews: the App\'s name is looked up once and remembered', async () => {
  protectedMock([disc(9, BOT, pbody({ protected: true, rid: await ridOf() }))]);
  await index();
  await pcall('/reviews?repo=o/r&file=other.qmd&category=Reviews');
  assert.equal(await getMine().then((r) => r.status), 200);
  assert.equal(calls.filter((c) => c.url === 'https://api.github.com/app').length, 1);
});

// ---- hide reasons further back ----

test('reviews: a hide reason is found behind many later comments, without reading other reviews\' comments', async () => {
  const chatter = Array.from({ length: 250 }, (_, i) => hide(null, `reply ${i}`, 'NONE', `2026-03-01T00:${String(i % 60).padStart(2, '0')}:00Z`));
  protectedMock([
    disc(9, user('ann', 1), pbody(), '2026-01-09T00:00:00Z', hiddenWith(hide('conduct', 'Personal attacks.', 'OWNER', '2026-02-01T00:00:00Z'), ...chatter)),
    disc(8, user('bob', 2), pbody(), '2026-01-08T00:00:00Z', hiddenWith(...chatter)),
    disc(7, user('cy', 3), pbody(), '2026-01-07T00:00:00Z', { comments: { totalCount: 4, nodes: chatter.slice(0, 4) } }),
  ]);
  const j = await index();
  assert.deepEqual(j.hidden.map((h: any) => [h.number, h.reason, h.note]), [[9, 'conduct', 'Personal attacks.'], [8, 'none', '']]);
  assert.equal(j.reviewers[0].replies, 4);
  const reads = calls.filter((c) => String(c.init?.body).includes('node(id:')).map((c) => JSON.parse(String(c.init!.body)).variables.id);
  // 9: three pages back to the reason; 8: all three pages; 7: none
  assert.deepEqual(reads, ['D9', 'D9', 'D9', 'D8', 'D8', 'D8']);
});
