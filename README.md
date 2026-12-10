# quarto-opr

Open peer review for papers written in Quarto. Readers sign in with GitHub and
write a review directly on the paper's web page. Each review is posted as a
**GitHub Discussion** in the paper's repository, where authors and other
readers can reply.

Status: in development. Licence: MIT.

## Quick start

1. **Add the extension** to your Quarto project:

   ```sh
   quarto add mitchelloharawild/quarto-opr
   ```

2. **Turn it on** in `_quarto.yml` (or a single document's front matter):

   ```yaml
   filters:
     - opr

   opr:
     repo: owner/name   # the GitHub repository that will hold the reviews
   ```

3. **Prepare the repository** on GitHub:
   - Make it public and enable **Discussions** (Settings → Features).
   - Install the [**quarto-opr** GitHub App](https://github.com/apps/APP-SLUG) on it.<!-- TODO: app link -->
   - Add `.github/peer-review.json` on the default branch, listing the
     address your paper is published at:

     ```json
     { "origins": ["https://owner.github.io"] }
     ```

4. **Render and publish** your site. Readers will see a review banner on
   the paper and can sign in to leave a review.

The [configurator](docs/configure.html) can check your repository and write
the `_quarto.yml` snippet for you.

## Options

All options go under `opr:`. Only `repo` is required.

| Option     | Default              | Purpose                                                  |
|------------|----------------------|----------------------------------------------------------|
| `repo`     | —                    | Repository (`owner/name`) where reviews are posted.      |
| `category` | `General`            | Discussion category for reviews.                         |
| `version`  | document `version:`  | Paper version recorded with each review.                 |
| `open`     | `true`               | Set to `false` to stop accepting new reviews.            |
| `guide`    | none                 | Link to your "how to review" guidance.                   |
| `repo-id`  | looked up on render  | Numeric repository id; set it to render offline.         |
| `service`  | `https://opr.nectric.com.au` | Service for sign-in and the review index.        |
| `client-id`| the default App's    | Client ID of the GitHub App that `service` uses.         |

To turn reviews off for one page, put `opr: false` in its front matter.

### Using a custom category

Reviews go in the **General** discussion category unless you set `category:`.
To use your own (e.g. "Reviews"), create it under the repository's Discussions
tab first. It must let anyone start a discussion, so don't use an
*Announcements*-type category.

## What a review contains

- A recommendation: accept, minor revision, major revision, or reject.
- A competing-interests declaration.
- The review itself, written in Markdown.

The paper's version, commit and render date are added automatically. Drafts
are saved in the reader's browser until they submit, so nothing is lost if
they close the page.

Optionally, copy [`templates/opr-labels.yml`](templates/opr-labels.yml) into
`.github/workflows/` to label each review discussion with its recommendation.

## Troubleshooting

- **Sign-in fails or returns to the wrong page.** Check the site's address is
  listed in `.github/peer-review.json`. List only the scheme and host (and
  port), with no path, e.g. `https://owner.github.io`. Changes can take up to
  5 minutes to apply.
- **Testing with `quarto preview`.** Preview on a fixed port
  (`quarto preview --port 4200`) and add `http://localhost:4200` to
  `origins`. Plain `http:` is only accepted for `localhost` and `127.0.0.1`.
- **Rendering offline, or hitting GitHub rate limits.** Set `repo-id:` (the
  `id` from `https://api.github.com/repos/OWNER/NAME`, or from the
  configurator) so the render doesn't need to look it up.
- **Readers asked to sign in again.** Sign-ins last 8 hours. Signing back in
  is usually automatic, and drafts are kept.

## How it works

Most of the extension runs in the reader's browser, talking directly to the
GitHub API. A small service (`service:`, default `https://opr.nectric.com.au`)
does the two things a static site can't, both with the quarto-opr GitHub App:

- **Sign-in.** Completing GitHub sign-in needs the App's secret. The service
  only returns sign-ins to origins listed in `.github/peer-review.json`, and
  the token it hands the page reaches only that one repository.
- **Review index.** The banner's "Reviewed by …" list, read with the App's
  installation on the repository so it works for readers who aren't signed in.

To host your own, see [`server/README.md`](server/README.md), then set
`service:` and `client-id:` (your App's client ID) under `opr:`.

## Development

```sh
cd example && quarto render     # example/_extensions links to ../_extensions
cd server && npm install && npm test && npm run dev
```
