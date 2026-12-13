# quarto-opr <picture><source media="(prefers-color-scheme: dark)" srcset="assets/logo-dark.svg"><img src="assets/logo.svg" alt="opr logo" align="right" height="110"></picture>

Open peer review for papers written in Quarto. Readers sign in with GitHub and
review the paper on its own web page. Each review is posted as a **GitHub
Discussion** in the paper's repository, where authors and other readers can
reply. A banner at the top of the paper shows whether the version on screen
has been reviewed, by whom, and how they assessed it.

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

4. **Render and publish** your site.

The [configurator](docs/configure.html) can check your repository and write
the `_quarto.yml` snippet for you.

## How review works

quarto-opr follows **post-publication review**: the paper is public first,
and reviews are added to its record afterwards. When you publish your own
paper you are also its editor, so the extension doesn't issue a verdict.
Instead it shows the evidence a reader needs to judge it:

- **Reviews are tied to a version.** The banner reports on the version on
  screen. Reviews of earlier versions stay visible, in grey.
- **Reviewers are named.** Each review is posted under the reviewer's GitHub
  account, with their competing interests. You can let reviewers
  [protect their identity](#protected-identity) behind a pseudonym, but each
  GitHub account still gets one review per paper.
- **Several scales, no score.** Reviewers assess the paper on a few
  independent [scales](#assessment-scales). Every reviewer's answer is shown;
  nothing is averaged.
- **Nothing disappears silently.** Authors can [hide](#moderation) a review
  that breaks the code of conduct, but the banner counts it and readers can
  still open it.

### The banner

| State | When |
|---|---|
| Not yet peer reviewed | No reviews, other than hidden ones. |
| Peer reviewed · v1.1 | Reviews of this version, none of them requesting changes or raising fundamental concerns. |
| Changes requested · v1.1 | Reviews of this version, and at least one requests changes or raises fundamental concerns. |
| Previous version reviewed | Reviews exist, but none of this version. Says "versions" when they span several. |
| No open reviews yet | No reviews, and the paper has a [published version](#published-version). |

With `open: false` the state is unchanged, and earlier reviews are still
shown; only the **Write a review** button changes, to an inactive "Not
taking new reviews".

Below the state, the banner shows the [published version](#published-version)
if there is one, names the reviewers and says whether they reviewed this
version and what reviewers of this version ask of the authors, most serious first
("Of this version’s reviewers, 1 requests changes, 2 ask for no changes."), then shows each scale:
its question, an ⓘ button that opens what each term means, and a step per
term, worst to best, with how many reviewers chose it and their faces.
Reviewers of an earlier version are counted too, with grey faces. Its buttons
read the reviews and write one; drafting needs no account, and GitHub sign-in
comes only at Submit. **Who reviewed** opens a table of the reviewers, this
version's and then earlier versions', with what each asks of the authors,
their term on each scale and their competing interests. **Read** opens one
reviewer's review in the sidebar, and **GitHub** its discussion. **History on
GitHub** opens all the review discussions.

A comment is tied to its paragraph by a hash of the paragraph's text, so it
survives other edits but not an edit to that paragraph. When the paragraph is
gone, the comment is matched by its quote to the closest paragraph of this
version and marked "edited since"; with no close match it is marked "not in
this version", and keeps the passage as the reviewer quoted it. Who reviewed
says how many of a review's passages have changed.

Versions are compared without a leading `v`, so `v1.0` and `1.0` match. If
the paper has no `version`, every review counts as a review of it.

### What a review contains

- A term for each assessment scale the reviewer chooses to answer.
- What they ask of the authors: no changes needed, optional suggestions,
  changes requested, or fundamental concerns. The paper is already published,
  so there is no accept or reject. Reviews posted with those earlier terms are
  read as their nearest match (accept as no changes needed, minor revision as
  optional suggestions, major revision as changes requested, reject as
  fundamental concerns).
- A competing-interests declaration.
- The review itself, in Markdown.

The paper's version, commit and render date are added automatically. Drafts
are saved in the reader's browser until they submit.

Each reader has one review per paper. Signed in, a returning reviewer sees
**Edit your review** and their posted review loads into the form. If they
drafted a new review before signing in, the banner asks whether to continue
the posted review or replace it with the draft; nothing is overwritten
without that choice.

## Options

All options go under `opr:`. Only `repo` is required. To turn reviews off for
one page, put `opr: false` in its front matter.

| Option     | Default              | Purpose                                                  |
|------------|----------------------|----------------------------------------------------------|
| `repo`     | —                    | Repository (`owner/name`) where reviews are posted.      |
| `version`  | document `version:`  | Paper version recorded with each review.                 |
| `scales`   | `[soundness, contribution]` | Questions reviewers answer. See [Assessment scales](#assessment-scales). |
| `open`     | `true`               | Set to `false` to stop accepting new reviews. The state is unchanged; the write button reads "Not taking new reviews". |
| `published`| none                 | The journal version of the paper. See [Published version](#published-version). |
| `conduct`  | none                 | Link to your code of conduct. Reviewers confirm they have read it before posting. |
| `guide`    | none                 | Link to your "how to review" guidance.                   |
| `category` | `General`            | Discussion category for reviews (see below).             |
| `strings`  | built in             | Replacement wording (see [Changing the wording](#changing-the-wording)). |
| `key`      | the file's path in its repository | Name the reviews are filed under. Set it to keep a document's reviews when renaming it. |
| `repo-id`  | looked up on render  | Numeric repository id. If the lookup fails, it is looked up when a reader signs in; set it to render offline. |
| `service`  | `https://opr.nectric.com.au` | Sign-in and review-index service.                |
| `client-id`| the default App's    | Client ID of the GitHub App that `service` uses.         |

A custom `category` must already exist under the repository's Discussions tab
and let anyone start a discussion, so don't use an *Announcements*-type
category.

Reviews of a document are matched by `key`: by default, its path from the
root of its git repository (`paper.qmd`, or `paper-a/index.qmd` for one of
several papers in a repository). When the document isn't in a git
repository, or isn't tracked by the one it sits in (a new file, or a copy
inside another repository), it is the path in the Quarto project instead,
and no commit is recorded with reviews.

`conduct` and `guide` take a URL or a path relative to the paper. In a
website or book project, give the source file just as you would in a navbar
(`conduct: conduct.qmd` or `CODE_OF_CONDUCT.md`): Quarto renders it and the
link goes to the rendered page. A single document rendered on its own does
not render other files or rewrite links, so use a URL there.

## Published version

If the paper was also accepted by a journal, give the DOI of the published
article and the version of your paper the journal accepted:

```yaml
opr:
  version: "1.3"
  published:
    doi: 10.1016/j.ijforecast.2026.01.004
    version: "1.2"
```

When the page renders, the DOI is looked up on [Crossref](https://www.crossref.org/),
so rendering needs a network connection. The banner then shows the journal
and year from the Crossref record in a box of its own. You give only the DOI
and the version, never the journal's name. The box says whether the journal
published its reviews: when Crossref links to them, it links to them too.

- **The journal accepted the version on screen:** the box is highlighted.
  With no open reviews, the pill reads "No open reviews yet", in indigo, the
  colour of the box, rather than the red of unreviewed text.
- **The paper has changed since:** the box is grey. If the accepted version
  has a git tag (`v1.2` or `1.2`), it links to a GitHub comparison with the
  version on screen, and the banner says the changes are unreviewed. With no
  open reviews, the pill is amber, as for reviews of an earlier version.
- **An earlier version is on screen:** the box is grey, and the banner says
  so. With no open reviews, the pill is amber.

The journal is never counted as a reviewer. It is listed first under
**Who reviewed**. If the DOI can't be found, or isn't a journal or proceedings
article, the box is left out and rendering prints a warning.

## Assessment scales

Each scale asks one question, answered with one of a few defined terms, best
first, or "Not assessed". The defaults, `soundness` and `contribution`, cover
whether the paper is right and whether it matters. Add `openness` for papers
with code and data:

```yaml
opr:
  scales: [soundness, contribution, openness]
```

Set `scales: []` to turn scales off.

| Scale | Question | Terms, best first |
|---|---|---|
| `soundness` | Do the data and analysis support the main claims, stated with appropriate certainty? | Compelling, Convincing, Solid, Incomplete, Inadequate |
| `contribution` | What does it add, relative to existing work and to its own stated aims? | Substantial, Clear, Useful, Marginal, Not evident |
| `openness` | Can others check and reuse the work? | Reproduced, Reproducible, Available, Partial, Closed |
| `clarity` | Can a reader in the field follow it and apply it? | Exemplary, Clear, Adequate, Hard to follow, Unclear |
| `elife-significance` | How significant are the findings? | Landmark, Fundamental, Important, Valuable, Useful |
| `elife-evidence` | How strong is the support for the claims? | Exceptional, Compelling, Convincing, Solid, Incomplete, Inadequate |

Each term has a one-line definition, shown on the review form and behind the
scale's ⓘ button in the banner. The `elife-`
scales use eLife's terms; their significance scale has no negative end.

### Custom scales

Built-in scales mean the same thing on every paper, so prefer them. When you
need your own, list it alongside the built-ins:

```yaml
opr:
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

- `id`: lowercase letters, digits and dashes, starting with a letter; unique,
  and not a built-in name.
- One question, answerable from the paper and its materials.
- 3 to 6 terms, best first, with a real negative end. Give each a `means`.
- "Not assessed" is added for you.

A scale that breaks these rules is left out, with a warning when you render.
Each review stores its term's label and rank, so editing scales later never
changes old reviews.

## Moderation

Set `conduct:` so reviewers agree to your code of conduct before posting.

To **hide** a review, on its GitHub discussion:

1. Add the label `opr-hidden` (create it first under Issues → Labels).
2. Post a new top-level comment giving the reason, then a sentence explaining it:

   ```
   <!-- quarto-opr-hidden {"reason":"conduct"} -->
   This review makes personal remarks about the authors.
   ```

The reason is `conduct` (abuse, harassment, discrimination), `spam` or
`off-topic`. Disagreeing with a review is not a reason. Only comments by the
repository's owner, members and collaborators count, and the latest wins.
Without one, the review is hidden with "no reason given".

The banner then says how many reviews were hidden and why ("1 review hidden by
the authors: code of conduct"). Readers can still open them, except spam,
which only links to GitHub. Remove the label to unhide. Changes take up to 5
minutes to show.

To stop someone reviewing again, block a named reviewer on GitHub. For a
pseudonymous reviewer, add their reviewer id to `blocked` (below). The id is the
`rid` in the hidden metadata at the top of their discussion (edit the
discussion to see it).

## Protected identity

Reviewers can be offered **"Protect my identity"**. Their review is then
posted by the Open Peer Review app under a pseudonym, shown as
"Pseudonymous reviewer · a3f9c2". The configuration keys keep the name
`protected`.
Turn it on in `.github/peer-review.json`:

```json
{ "origins": ["https://owner.github.io"],
  "protected": { "allow": true, "minAccountAgeDays": 180 },
  "blocked": [] }
```

| Key | Default | |
|---|---|---|
| `protected.allow` | `false` | Offer "Protect my identity" on the review form. |
| `protected.minAccountAgeDays` | `90` | Minimum GitHub account age, so throwaway reviewers are costly. |
| `blocked` | `[]` | Full 64-character reviewer ids refused on this repository. |

- The reviewer still signs in with GitHub. Each account gets one review per
  paper, pseudonymous or named.
- Reviewer ids differ between repositories, so pseudonymous reviews can't be
  linked across projects.
- It is pseudonymous, not anonymous: whoever runs the service could find out
  who wrote a review.
- A pseudonymous review can only be edited from the paper's page. Reviews edited
  by anyone other than their author are flagged.

## Changing the wording

Every reader-facing string can be replaced under `opr: strings:`. The keys and
defaults are in `S` at the top of [`opr.lua`](_extensions/opr/opr.lua) for the
banner as first rendered, and in `STRINGS` at the top of
[`review.js`](_extensions/opr/review.js) for everything else:

```yaml
opr:
  strings:
    stateUnreviewed: "Not reviewed yet"
    writeReview: "Review this paper"
```

`{name}` placeholders are filled in, and `one||other` gives singular and
plural forms.

## Troubleshooting

- **Sign-in fails or returns to the wrong page.** List the site's address in
  `.github/peer-review.json` as scheme and host only (and port), e.g.
  `https://owner.github.io`. Changes take up to 5 minutes.
- **Testing with `quarto preview`.** Use a fixed port
  (`quarto preview --port 4200`) and add `http://localhost:4200` to `origins`.
  Plain `http:` is only accepted for `localhost` and `127.0.0.1`.
- **Rendering offline, or GitHub rate limits.** Set `repo-id:` (the `id` from
  `https://api.github.com/repos/OWNER/NAME`, or from the configurator).
- **Readers asked to sign in again.** Sign-ins last 8 hours. Signing back in
  is usually automatic, and drafts are kept.
- **Banner says "Review status unavailable".** The review index couldn't be
  reached; reload later.
- **Label reviews by what they ask of the authors.** Copy
  [`templates/opr-labels.yml`](templates/opr-labels.yml) into
  `.github/workflows/`.

## How it works

The extension runs in the reader's browser and talks to the GitHub API. A
small stateless service (`service:`) does what a static site can't, using the
Open Peer Review GitHub App: completing sign-in (only for origins listed in
`peer-review.json`, with a token limited to that repository), serving the
review index the banner reads, and posting pseudonymous reviews. To host your
own, see [`server/README.md`](server/README.md) and set `service:` and
`client-id:`.

## Development

```sh
cd example && quarto render     # example/_extensions links to ../_extensions
cd server && npm install && npm test && npm run dev
```

The filter is `_extensions/opr/opr.lua`; the banner and review form are
`review.js` and `review.css` alongside it.
