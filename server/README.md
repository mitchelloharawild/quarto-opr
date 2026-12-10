# quarto-opr service

One small, stateless service that does what a static paper page can't, using
a single GitHub App (the one installed on paper repositories):

| Route | |
|---|---|
| `GET /callback` | GitHub returns here after sign-in. Checks the page's origin against the repo's `.github/peer-review.json`, then sends the reader back with `?pr_code&pr_state&pr_ticket` (or `?pr_error`). |
| `POST /token` | `{code, code_verifier, repo, repo_id, ticket}` → `{access_token, expires_in}`: the reader's token, limited to that one repository. CORS for the page's origin only. |
| `GET /reviews?repo&file&category` | public review index for the banner (CORS `*`, cached 5 min). |
| `GET /categories?repo` | repo id and discussion categories, for the configurator. |
| `GET /protected?repo&category&file` | The caller's own protected review of `file`: `{id, number, url, body, code}`, or 404. |
| `POST /protected?repo` | `{repo, category, file, title, body, number?, note?}`: creates or updates the caller's protected review. |
| `GET /healthz` | `ok` |

Nothing is stored. The ticket from `/callback` is signed and ties the code to
the repository and origin that were checked, so `/token` can't be talked into
anything else. Tokens are never logged.

### Protected reviews

A protected review is posted by the App, so GitHub doesn't show who wrote
it. Both `/protected` routes take the reader's token
(`Authorization: Bearer …`) and answer only origins listed in the repo's
`.github/peer-review.json`. Put `repo` in the query, so the CORS preflight
can check the origin.

The service reads the reader's GitHub user id from their token and works out
a **reviewer id**: `rid = HMAC-SHA256(RID_KEY, "opr-rid:v1:" + repo id + ":" + user id)`.
The rid goes in the review's hidden metadata. Only the service can compute
it, it stays the same for one account in one repository, and it differs
between repositories.

`POST /protected` refuses with:

- 403 `not_allowed`, `account_too_new` or `blocked`, from the repo's policy;
- 409 `named_review_exists` if the account already has a named review of the file;
- 501 `protected_unavailable` if `RID_KEY` is not set;
- 503 `too_many_discussions` if the category holds more than 2,000
  discussions, since it could not check them all for an existing review
  (`GET /protected` too).

Otherwise it updates the account's protected review of the file (and posts
the `note`, a short "Review updated" comment), or creates one. It writes
`"protected": true` and the `rid` into the metadata, and drops any `rid`,
`protected` or `login` the client sent. The body is limited to 65,536
characters.

Both routes read every discussion in the category, 100 at a time. Requests
from one account for one file are handled one at a time, and after creating a
review the service looks again: if another instance created one at the same
moment, it keeps the earliest, gives it the new content, and closes the other
as a duplicate (GraphQL `closeDiscussion`, reason `DUPLICATE`). The index
ignores protected reviews closed as duplicates.

`GET /reviews` counts one review per account: protected reviews by rid, named
ones by login and, with `RID_KEY`, by rid too, so a named and a protected
review from one account count once: the one most recently edited or created. Comments, such as a hide comment, do not count as edits. It also lists reviews
labelled `opr-hidden` under `hidden`, flags reviews edited by someone other
than their author, and returns the repo's policy. If the App's name (from `GET /app`, remembered for a day) can't be looked up, the index leaves out reviews claiming to be protected and adds `"incomplete": true`, as it does past 2,000 discussions.

### peer-review.json

```json
{ "origins": ["https://owner.github.io"],
  "protected": { "allow": true, "minAccountAgeDays": 180 },
  "blocked": ["<rid>"] }
```

| Key | |
|---|---|
| `origins` | Pages that may sign in, as scheme, host and port. |
| `protected.allow` | Accept protected reviews. Off unless `true`. |
| `protected.minAccountAgeDays` | Minimum GitHub account age for a protected review. Default 90. |
| `blocked` | Full reviewer ids (optionally `rid:`-prefixed) refused protected reviews. |

The service caches the file for 5 minutes.

## 1. Create the GitHub App

GitHub → Settings → Developer settings → GitHub Apps → New GitHub App:

- **Callback URL**: `https://opr.nectric.com.au/callback` (your `PUBLIC_URL`
  followed by `/callback`). Add `http://localhost:8080/callback` too if you
  will run the service locally.
- **Expire user authorization tokens**: on.
- **Request user authorization (OAuth) during installation**: off.
- **Webhook**: off.
- **Repository permissions**: Discussions: Read and write. Metadata: Read-only
  (set automatically). Nothing else.
- **Where can this GitHub App be installed?** Any account, if other people's
  papers will use it.

Then, on the App's page: note the **App ID** and **Client ID**, generate a
**client secret**, and generate a **private key** (downloads a `.pem`).
Install the App on each paper repository.

## 2. Run it with Docker

The image is published to `ghcr.io/mitchelloharawild/opr-service` (amd64 and
arm64) by [`.github/workflows/service-image.yml`](../.github/workflows/service-image.yml):
`:main` follows the main branch, and a `v1.2.3` tag publishes `:1.2.3`, `:1.2`
and `:latest`.

On a machine that `opr.nectric.com.au` resolves to, with ports 80 and 443
open, no checkout needed:

```sh
mkdir quarto-opr && cd quarto-opr
base=https://raw.githubusercontent.com/mitchelloharawild/quarto-opr/main/server
curl -fsSLO $base/docker-compose.yml -fsSLO $base/Caddyfile
curl -fsSL $base/.env.example -o .env     # fill in the App ID, client ID and secret
cp ~/Downloads/<app>.private-key.pem app.pem
docker compose up -d
curl https://opr.nectric.com.au/healthz    # ok
```

`docker-compose.yml` runs two containers: the service and
[Caddy](https://caddyserver.com), which gets and renews the HTTPS certificate
(kept in the `caddy_data` volume). For another hostname, set `OPR_HOST` and
`PUBLIC_URL` in `.env`. To pin a version, set `OPR_TAG` (e.g. `OPR_TAG=0.1`
or `OPR_TAG=main`).

Already running a reverse proxy? Run just the service and proxy to port 8080:

```sh
docker run -d --restart unless-stopped --read-only --env-file .env \
  -e GITHUB_APP_PRIVATE_KEY_FILE=/run/secrets/app.pem \
  -v "$PWD/app.pem:/run/secrets/app.pem:ro" -p 127.0.0.1:8080:8080 \
  ghcr.io/mitchelloharawild/opr-service:latest
```

Logs: `docker compose logs -f opr`. Update: `docker compose pull && docker compose up -d`.

## 3. Point papers at it

In the extension, `service:` defaults to `https://opr.nectric.com.au` and
sign-in uses the same address. Set `DEFAULT_CLIENT_ID` in
`_extensions/opr/opr.lua` to your App's client ID, or per paper:

```yaml
opr:
  repo: owner/name
  service: https://opr.nectric.com.au
  client-id: Iv23…
```

## Configuration

All from the environment (see `.env.example`):

| Variable | |
|---|---|
| `PUBLIC_URL` | Address readers reach the service at. Must match the App's callback URL. |
| `GITHUB_APP_ID`, `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | From the App's settings page. |
| `GITHUB_APP_PRIVATE_KEY_FILE` | Path to the App's `.pem` (GitHub's file works as downloaded). Or `GITHUB_APP_PRIVATE_KEY` with the key inline, `\n` for line breaks. |
| `STATE_KEY` | Optional. Signs sign-in tickets; random at startup if unset. Set it if you run more than one instance. |
| `RID_KEY` | Optional. Turns on protected reviews. At least 32 characters (`openssl rand -base64 32`). Keep it: a new key gives every protected reviewer a new id, so they could review again and `blocked` stops working. Without it, `/protected` returns 501 and the index reports protected reviews as not allowed. |
| `PORT` | Optional, default `8080`. |

## Develop

Node 24 runs the TypeScript directly.

```sh
npm install          # TypeScript and Node types, for typecheck only
npm test
npm run typecheck
cp .env.example .env && npm run dev    # PUBLIC_URL=http://localhost:8080
docker build -t opr-service .
```
