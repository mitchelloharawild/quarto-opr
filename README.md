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
   - Install the [**Open Peer Review** GitHub App](https://github.com/apps/open-peer-review) on it.
   - Add `.github/peer-review.json` on the default branch, listing the
     address your paper is published at:

     ```json
     { "origins": ["https://owner.github.io"] }
     ```

4. **Render and publish** your site. Readers will see a [review
   banner](#the-banner) on the paper and can sign in to leave a review.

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
| `conduct`  | none                 | Link to your code of conduct. Reviewers must confirm they have read it before posting. |
| `scales`   | `[soundness, contribution]` | Questions reviewers answer with a defined term. See [Assessment scales](#assessment-scales). |
| `repo-id`  | looked up on render  | Numeric repository id; set it to render offline.         |
| `service`  | `https://opr.nectric.com.au` | Service for sign-in and the review index.        |
| `client-id`| the default App's    | Client ID of the GitHub App that `service` uses.         |

To turn reviews off for one page, put `opr: false` in its front matter.

### Using a custom category

Reviews go in the **General** discussion category unless you set `category:`.
To use your own (e.g. "Reviews"), create it under the repository's Discussions
tab first. It must let anyone start a discussion, so don't use an
*Announcements*-type category.

## The banner

A banner above the paper says whether the version on screen has been
reviewed. It has a status line with the state and the reviewers' faces, one
sentence naming the reviewers, the [assessment scales](#assessment-scales)
with each reviewer's term, and links to read the reviews, see the review
history on GitHub, open **Details** and write a review. Details lists each
reviewer's version, competing interests and recommendation.

| State | When |
|---|---|
| Not yet peer reviewed | No reviews, other than hidden ones. |
| Peer reviewed · v1.1 | At least one review of this version. |
| Reviews apply to v1.0 | Reviews exist, but none of this version. |
| Not taking new reviews | `open: false`. Earlier reviews are still shown. |

Versions are compared without a leading `v`, so `v1.0` and `1.0` match. If
the paper has no `version`, every review counts as a review of it. Reviews of
another version are shown in grey and named as such in the text.

Until the review index answers, the banner says "Checking reviews…". If it
can't be reached, it says "Review status unavailable".

### Changing the wording

Every reader-facing string can be changed under `opr: strings:`, by key.
The keys and default text are in `STRINGS` at the top of
[`review.js`](_extensions/opr/review.js). For example:

```yaml
opr:
  repo: owner/name
  strings:
    stateUnreviewed: "Not reviewed yet"
    writeReview: "Review this paper"
```

`{name}` placeholders are filled in, and `one||other` gives singular and
plural forms. The banner's first render uses `bannerTitle`, `stateChecking`,
`historyLink` and `writeReview`.

## What a review contains

- A recommendation: accept, minor revision, major revision, or reject.
- A term for each [assessment scale](#assessment-scales) the reviewer
  chose to answer.
- A competing-interests declaration.
- The review itself, written in Markdown.

The paper's version, commit and render date are added automatically. Drafts
are saved in the reader's browser until they submit, so nothing is lost if
they close the page.

Optionally, copy [`templates/opr-labels.yml`](templates/opr-labels.yml) into
`.github/workflows/` to label each review discussion with its recommendation.

## Assessment scales

Each scale asks reviewers one question. They answer with one of a few
defined terms, best first, or leave it as "Not assessed". Every scale is
optional for the reviewer.

By default, papers use `soundness` and `contribution`:

```yaml
opr:
  repo: owner/name
  scales: [soundness, contribution, openness]
```

We suggest adding `openness` for papers with code and data. Set
`scales: []` to turn scales off.

### Built-in scales

| Scale | Question | Terms, best first |
|---|---|---|
| `soundness` | Do the data and analysis support the main claims, stated with appropriate certainty? | Compelling, Convincing, Solid, Incomplete, Inadequate |
| `contribution` | What does it add, relative to existing work and to its own stated aims? | Substantial, Clear, Useful, Marginal, Not evident |
| `openness` | Can others check and reuse the work? | Reproduced, Reproducible, Available, Partial, Closed |
| `clarity` | Can a reader in the field follow it and apply it? | Exemplary, Clear, Adequate, Hard to follow, Unclear |
| `elife-significance` | How significant are the findings? | Landmark, Fundamental, Important, Valuable, Useful |
| `elife-evidence` | How strong is the support for the claims? | Exceptional, Compelling, Convincing, Solid, Incomplete, Inadequate |

Each term has a one-line definition, shown on the review form. The
`elife-` scales use eLife's terms. Their significance scale has no negative
end.

### Custom scales

Custom scales sit alongside built-ins:

```yaml
opr:
  repo: owner/name
  scales:
    - soundness
    - id: practice
      label: Use in practice
      question: Could a forecaster apply this to their own data?
      terms:
        - term: Ready to use
          means: Works as described on typical data, with code provided.
        - term: Usable with care
          means: Works, but needs tuning or expertise to apply.
        - term: Promising
          means: Not yet practical outside the paper's setting.
        - term: Not usable
          means: Cannot be applied as described.
```

Rules:

- `id` is lowercase letters, digits and dashes, starting with a letter. It
  must be unique and can't be a built-in name.
- Ask one question, answerable from the paper and its materials.
- Give 3 to 6 terms, best first, with a real negative end.
- Give each term a `means`. It is optional, but reviewers see it when they
  choose the term.
- "Not assessed" is added for you.

A scale that breaks these rules is left out, with a warning when you
render.

Each review stores the term's label, its rank and the scale's length. So
editing the scales later never changes old reviews. Built-in scales mean
the same thing on every paper; custom ones don't, so prefer the built-ins.

## Moderation

Set `conduct:` to your code of conduct (for example your repository's
`CODE_OF_CONDUCT.md`) so reviewers agree to it before posting.

To **hide** a review, on the review's GitHub discussion:

1. Add the label `opr-hidden`. Create it first under Issues → Labels.
2. Post a comment that starts with the reason, then a sentence explaining it:

   ```
   <!-- quarto-opr-hidden {"reason":"conduct"} -->
   This review makes personal remarks about the authors.
   ```

The reason is one of `conduct` (abuse, harassment, discrimination), `spam`
or `off-topic`. Disagreeing with a review is not a reason. Only comments by
the repository's owner, members and collaborators count; the latest one
wins. Post it as a new comment, not a reply to another comment, and among
the discussion's latest 1,000 comments. Without one, the review is still
hidden, as "no reason given".

A hidden review is not counted or shown with the others. The banner says
how many were hidden and why ("1 review hidden by the authors: code of
conduct"), and readers can still open them, except spam,
which only links to GitHub. To **unhide** a review, remove the label.
Changes can take up to 5 minutes to show.

To stop someone reviewing again:

- **Named reviewers:** block them from your account or organisation on
  GitHub.
- **Protected reviewers:** add their reviewer id to `blocked` in
  `.github/peer-review.json`. The id is the `rid` in the hidden metadata at
  the top of the review's discussion (edit the discussion to see it).

  ```json
  { "origins": ["https://owner.github.io"],
    "protected": { "allow": true },
    "blocked": ["3f9a…the full 64-character rid…"] }
  ```

  The service then refuses that account on this repository, without anyone
  learning who it is.

## Protected identity

Reviews are posted under the reviewer's GitHub account. You can also let
reviewers **protect their identity**: their review is then posted by the
Open Peer Review app and shown as "Protected reviewer · a3f9c2". Turn it on
in `.github/peer-review.json`:

```json
{ "origins": ["https://owner.github.io"],
  "protected": { "allow": true, "minAccountAgeDays": 180 } }
```

| Key | Default | |
|---|---|---|
| `protected.allow` | `false` | Offer "Protect my identity" on the review form. |
| `protected.minAccountAgeDays` | `90` | How old a GitHub account must be to post a protected review. Old accounts make throwaway reviewers costly. |
| `blocked` | `[]` | Reviewer ids refused protected reviews (see Moderation). |

What it does and does not do:

- The reviewer still signs in with GitHub, and the service checks their
  account. Each account gets one review per paper, protected or named.
- The reviewer id is different in every repository, so protected reviews
  can't be linked across projects.
- It is protected, not anonymous: whoever runs the service could find out
  who wrote a review.
- The reviewer can only edit a protected review from the paper's page, not
  on GitHub.
- Maintainers can edit any discussion. Reviews edited by someone other than
  their author are flagged.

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
does the two things a static site can't, both with the Open Peer Review GitHub App:

- **Sign-in.** Completing GitHub sign-in needs the App's secret. The service
  only returns sign-ins to origins listed in `.github/peer-review.json`, and
  the token it hands the page reaches only that one repository.
- **Review index.** The reviews the banner summarises, read with the App's
  installation on the repository so it works for readers who aren't signed in.
- **Protected reviews.** Posted with the App's installation, so the reviewer
  isn't named.

To host your own, see [`server/README.md`](server/README.md), then set
`service:` and `client-id:` (your App's client ID) under `opr:`.

## Development

```sh
cd example && quarto render     # example/_extensions links to ../_extensions
cd server && npm install && npm test && npm run dev
```
