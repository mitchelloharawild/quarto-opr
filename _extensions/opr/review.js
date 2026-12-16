// quarto-opr: banner review count and three-mode side-by-side review UI:
// - Hidden mode: clean paper with banner actions
// - View reviews mode: all reviewers' reviews & per-passage comment threads side by side
// - Write review mode: structured per-paragraph comment cards, summary, preview & GitHub submission
(function () {
  "use strict";

  // Every reader-facing string that opr.lua does not render; `opr: strings:`
  // overrides any of them. The page config's `strings` holds the banner's own
  // (bannerTitle, stateChecking, historyLink, writeReview, ...) and the overrides.
  var STRINGS = {
    // The banner, once the index answers.
    stateReviewed: "Peer reviewed · v{version}",
    stateReviewedNoVersion: "Peer reviewed",
    // Reviews of this version, and at least one asks for changes.
    stateRevisions: "Changes requested · v{version}",
    stateRevisionsNoVersion: "Changes requested",
    stateUnreviewed: "Not yet peer reviewed",
    stateStale: "Previous version reviewed||Previous versions reviewed",
    stateUnavailable: "Review status unavailable",
    // With a published version (`published:`): the journal's review isn't open review.
    statePublished: "No open reviews yet",
    ledePublishedChanged: "Changes since v{version} are unreviewed.",
    ledePublishedEarlier: "This is v{current}, an earlier version.",
    detailsJournal: "Journal review · accepted v{version} · {date}",
    detailsJournalNoVersion: "Journal review · {date}",
    detailsJournalReviews: "Via Crossref · the journal published its reviews",
    detailsJournalNoReviews: "Via Crossref · the journal’s reviews are not public",
    ledeNone: "Published without independent review: read it as a preprint.",
    reviewedBy: "This version has been reviewed by {names}.",
    // "||": one earlier version, or several.
    ledeMixed: "This version has been reviewed by {current}, and a previous version by {earlier}.||This version has been reviewed by {current}, and previous versions by {earlier}.",
    ledeStale: "A previous version was reviewed by {names}.||Previous versions were reviewed by {names}.",
    // What reviewers of this version ask of the authors, most serious first.
    ledeTally: "Of this version’s reviewers, {tally}.",
    tally_fundamental: "{n} raises fundamental concerns||{n} raise fundamental concerns",
    tally_requested: "{n} requests changes||{n} request changes",
    tally_optional: "{n} offers optional suggestions||{n} offer optional suggestions",
    tally_none: "{n} asks for no changes||{n} ask for no changes",
    versionEarlier: "an earlier version",
    protectedInText: "a pseudonymous reviewer",
    and: "and",
    andOthers: "{n} other||{n} others",
    writeFirstReview: "Write the first review",
    // The write button once this reader's own review is known.
    editYourReview: "Edit your review",
    // Beside the reader's own row under Who reviewed.
    youMark: "you",
    // Under the actions while no one has reviewed: only Submit needs GitHub.
    writeHint: "No account needed to start; sign in with GitHub when you submit.",
    // Opens the list of reviewers; with none, only the review model.
    details: "Who reviewed",
    detailsNone: "About open review",
    // The info button beside each scale's question.
    scaleInfo: "What the {scale} terms mean",
    // Read aloud after a step's term: who chose it.
    scaleStepWho: "{n} reviewer, {names}||{n} reviewers, {names}",
    scaleWhoEarlier: "{name} ({version})",
    legendCurrent: "Assessed this version",
    legendEarlier: "Assessed another version",
    // Who reviewed: a table for this version's reviewers, one for earlier versions'.
    detailsThisVersion: "This version · v{version}",
    detailsThisVersionNoVersion: "This version",
    detailsEarlierVersion: "Previous version · v{version}",
    detailsEarlierVersions: "Previous versions",
    detailsNoVersion: "Version not recorded",
    detailsColReviewer: "Reviewer",
    detailsNoCoi: "None",
    detailsRead: "Read",
    detailsReadLabel: "Read the review by {name}",
    detailsGitHub: "GitHub",
    detailsGitHubLabel: "The review by {name}, on GitHub",
    // Passages the review commented on whose text has changed since.
    detailsPassagesChanged: "{n} passage changed since||{n} passages changed since",
    detailsPassagesChangedTitle: "The paper has changed where this review commented: {found} found again, {lost} no longer in the paper.",
    // On a comment whose passage was edited since, or is gone.
    passageEdited: "edited since",
    passageEditedTitle: "This passage was edited after the review; shown is the closest match in this version.",
    passageLost: "not in this version",
    passageLostTitle: "This passage is no longer in the paper. The review quoted it as shown.",
    noCoi: "No competing interests",
    disclosure: "Open identities · reviews are public · managed by the authors, with no independent editor",
    disclosureProtected: " · pseudonymous reviews allowed",
    exitReview: "Exit review",
    // Write mode, signed out: the draft is safe, and GitHub waits for Submit.
    draftingTitle: "You’re drafting a review",
    draftingBody: "It’s saved in this browser. Sign in with GitHub when you submit.",
    doneForNow: "Done for now",
    continueSignIn: "Already reviewed? Sign in to continue it",
    // Signed in, with a posted review on this paper.
    editingTitle: "Editing your review",
    editingPosted: "Posted {date}",
    editingVersion: "of v{version}",
    editingVersionEarlier: "of v{version}, an earlier version",
    // Signed in with a draft that isn't the posted review: which to keep.
    conflictTitle: "You already reviewed this paper on {date}",
    conflictTitleNoDate: "You already reviewed this paper",
    conflictBody: "This draft was started before you signed in. Submitting it would replace your posted review.",
    conflictKeep: "Continue posted review",
    conflictReplace: "Replace it with this draft",
    readReviews: "Read reviews",
    reviewThanks: "Thanks for reviewing, {login}",
    reviewHow: "Click any paragraph to add a comment card in the sidebar. Your review is posted as a GitHub Discussion in {repo}.",
    reviewGuide: "How to review",
    reviewingAs: "Reviewing as {login}",
    signOut: "Sign out",
    panelTitle: "Reviews",
    modeView: "Reviews",
    modeWrite: "Write",
    resize: "Resize the review sidebar",
    hideSidebar: "Hide review sidebar",
    viewTabAll: "All reviews",
    viewTabPassages: "By passage",
    viewFilterAll: "All",
    viewLoading: "Loading reviews…",
    viewEmptyTitle: "No reviews yet",
    viewEmptyBody: "Submitted peer reviews for this paper will appear here side by side with the text.",
    viewEmptyAction: "Write the first review",
    viewPassagesEmptyTitle: "No passage comments yet",
    viewPassagesEmptyBody: "Submitted reviews have not attached comments to specific paragraphs yet.",
    viewPassagesEmptyAction: "Show all reviews",
    viewNoBody: "Full review text is hosted on GitHub.",
    viewReadOnGitHub: "Read on GitHub",
    viewDiscussion: "Discussion #{n}",
    viewReplies: "{n} reply||{n} replies",
    viewSummaryCount: "{n} review||{n} reviews",
    viewWriteCta: "Write your review",
    viewContinueCta: "Continue your draft",
    viewPassageTitle: "View {n} review comment on “{label}”||View {n} review comments on “{label}”",
    viewPassageHelp: "Press Enter to open the review comments for this passage in the sidebar.",
    scopeInView: "This section",
    scopeAll: "All",
    scopeShowing: "{section} · {visible} of {total}",
    scopeShowingAll: "All sections · {total}",
    cueAbove: "↑ {n} in earlier sections",
    cueBelow: "↓ {n} in later sections",
    inViewEmptyTitle: "No comments in “{section}”",
    inViewEmptyBody: "Scroll to another section or switch to All to see every comment.",
    inViewShowAll: "Show all comments",
    sectionFallback: "Document",
    tabComments: "Comments",
    tabSummary: "Summary",
    tabPreview: "Preview",
    statusNew: "New review",
    statusDraft: "Draft",
    statusDraftSignedOut: "Draft (sign in to submit)",
    statusSearching: "Looking for your earlier review…",
    statusConflict: "Choose which review to keep",
    statusSubmitted: "Submitted as #{n}",
    statusUnsaved: "Unsaved changes to #{n}",
    statusSignedOut: "Not signed in",
    commentsEmptyTitle: "No passage comments yet",
    commentsEmptyBody: "Click any paragraph, heading, table, or figure in the paper to start a comment card here.",
    commentsEmptyAction: "Write an overall summary instead",
    commentPlaceholder: "Add your comment on this passage…",
    commentJump: "Scroll to “{label}” in the paper",
    commentRemove: "Remove comment on “{label}”",
    commentRemoved: "Removed comment on {label}.",
    commentUndo: "Undo",
    commentCount: "{n} comment||{n} comments",
    commentBadge: "Has review comment",
    recommendation: "Request to the authors",
    recChoose: "Choose what you ask of the authors…",
    recHint: "Optional suggestions leave this version marked as peer reviewed. Changes requested or fundamental concerns mark it as changes requested.",
    rec_none: "No changes needed",
    rec_optional: "Optional suggestions",
    rec_requested: "Changes requested",
    rec_fundamental: "Fundamental concerns",
    scalesTitle: "Assessment",
    scalesHint: "Optional. Choose a term for each question you can judge.",
    scaleNotAssessed: "Not assessed",
    scaleOf: "{rank} of {of}",
    coiCheck: "I have competing interests to declare",
    coiLabel: "Competing interests",
    coiHint: "Describe any financial, professional or personal relationship relevant to this paper.",
    reviewLabel: "Overall summary",
    write: "Write",
    reviewHint: "General assessment, strengths, and weaknesses. Markdown is supported.",
    placeholder: "Summarise the paper's contribution, then its strengths, weaknesses and overall assessment.",
    count: "{n} character||{n} characters",
    minHint: "{min} min",
    refTitle: "Comment on “{label}”",
    refHelp: "Press Enter to add or edit a comment for this part of the paper.",
    refDone: "Opened comment card for {label}.",
    previewEmpty: "Nothing to preview yet. Add passage comments or an overall summary.",
    previewNoRec: "Not selected",
    previewNoCoi: "None declared",
    errRec: "Choose what you ask of the authors.",
    errCoi: "Describe your competing interests, or untick the box.",
    errShort: "Your review is too short: write at least {min} characters across your summary and comments ({n} so far).",
    submit: "Submit review",
    update: "Update review #{n}",
    submitting: "Posting…",
    submitNote: "Posted publicly under your GitHub account in {repo}. Draft saved in this browser.",
    discard: "Discard draft",
    discardConfirm: "Discard your draft review and all comment cards? This cannot be undone.",
    discardChanges: "Discard changes",
    discardChangesConfirm: "Discard your unsaved changes and go back to review #{n}?",
    editReview: "Edit",
    viewOnGitHub: "View on GitHub",
    done: "Done",
    signInSubmit: "Sign in with GitHub to submit",
    signInDenied: "Sign-in was cancelled.",
    signInFailed: "Sign-in failed ({error}).",
    signInRetry: "Sign-in did not complete. Please try again.",
    signInScope: "Sign-in could not be limited to {repo}. The opr app may not be installed there; ask the authors to check.",
    signInOrigin: "This site ({origin}) is not listed in .github/peer-review.json in {repo}. Ask the authors to add it.",
    signInAgain: "Your GitHub sign-in has expired. Sign in again to continue; your draft is kept.",
    noService: "Sign-in is not configured for this site.",
    noStorage: "This browser is not saving your draft. Keep this tab open until you post.",
    kept: "Your draft is kept.",
    errNetwork: "Could not reach GitHub. Check your connection and try again.",
    errNoAccess: "The opr app is not installed on {repo}, or your account cannot post there. Ask the authors to check the app installation.",
    errNoRepo: "The repository {repo} was not found.",
    errDisabled: "Discussions are turned off in {repo}. Ask the authors to turn them on.",
    errNoCategory: "{repo} has no “{category}” discussion category (available: {available}).",
    errNone: "none",
    errGone: "Your earlier review #{n} was not found on GitHub. Submit again to post a new one.",
    errFailed: "Your review could not be posted: {message}",
    protectedName: "Pseudonymous reviewer · {code}",
    protectedAvatar: "Pseudonymous reviewer",
    protectedCheck: "Protect my identity",
    protectedHow: "Your review is posted by the review app under a pseudonym, not under your GitHub account.",
    protectedVerified: "Your GitHub account is checked, but not shown.",
    protectedAge: "Your account must be at least {days} days old.",
    protectedOnePerPaper: "You still get one review of this paper, pseudonymous or not.",
    protectedOperator: "Whoever runs the review service could find out who you are.",
    protectedEditHere: "You can only edit it from this page, not on GitHub.",
    protectedFixed: "Your review is already posted, so this can't be changed.",
    submitNoteProtected: "Posted publicly in {repo} by the review app, without your name. Draft saved in this browser.",
    errProtNotAllowed: "This paper does not accept pseudonymous reviews. Untick “Protect my identity” to post under your GitHub account.",
    errProtTooNew: "Your GitHub account is too new for a pseudonymous review: it must be at least {days} days old.",
    errProtBlocked: "The authors have blocked pseudonymous reviews from your account on this paper.",
    errProtNamed: "You already have a review of this paper under your GitHub account. Each account gets one review: edit that one instead.",
    errProtUnavailable: "The review service does not offer pseudonymous reviews.",
    errConflict: "Choose in the banner whether to continue your posted review or replace it with this draft.",
    errOwnPaper: "You can write to {repo}, so you count as one of this paper's authors. Authors can't review their own paper.",
    editedByOther: "Edited by someone other than the reviewer",
    hiddenBanner: "{n} review hidden by the authors: {reason}||{n} reviews hidden by the authors: {reason}",
    hiddenTitle: "Hidden by the authors",
    hiddenCount: "{n} hidden",
    hiddenReason_conduct: "code of conduct",
    hiddenReason_spam: "spam",
    hiddenReason_offtopic: "off-topic",
    hiddenReason_none: "no reason given",
    hiddenShow: "Show the review",
    hiddenSpam: "Hidden as spam. It is still on GitHub.",
    conductCheck: "I have read the {link}",
    conductLink: "code of conduct",
    errConduct: "Confirm that you have read the code of conduct.",
  };

  // What a reviewer asks of the authors, least to most serious. Stored in the
  // review's `recommendation` field, the name it had before these terms.
  var RECS = ["none", "optional", "requested", "fundamental"];
  // Those that mark the version as "Changes requested".
  var RECS_CHANGES = ["requested", "fundamental"];
  // Reviews posted with the earlier accept/reject terms read as their nearest.
  var RECS_LEGACY = { accept: "none", minor: "optional", major: "requested", reject: "fundamental" };
  function recOf(v) {
    if (RECS.indexOf(v) !== -1) return v;
    return Object.prototype.hasOwnProperty.call(RECS_LEGACY, v) ? RECS_LEGACY[v] : "";
  }
  // The Discussion body is a fixed format for tooling, so it is not translated.
  var REC_BODY = { none: "No changes needed", optional: "Optional suggestions", requested: "Changes requested", fundamental: "Fundamental concerns" };
  var SCALE_ID_RE = /^[a-z][a-z0-9-]*$/;
  var REVIEW_MARKER = "<!-- quarto-opr:review -->";
  var COMMENTS_MARKER = "<!-- quarto-opr:comments -->";
  var MIN_LENGTH = 100;
  var QUOTE_LENGTH = 200;
  var EXPIRY_MARGIN = 60 * 1000; // treat a token as expired a minute early
  var SHEET = "(max-width: 991.98px)";
  var GH_API = "https://api.github.com";
  var KEY = "quarto-opr:";

  var config = null;
  var S = STRINGS;
  var mem = {};

  function load(k, dflt) {
    if (k in mem) return mem[k];
    try {
      var v = window.localStorage.getItem(KEY + k);
      return v === null ? dflt : JSON.parse(v);
    } catch (e) {
      return dflt;
    }
  }

  function save(k, v) {
    try {
      if (v === null) window.localStorage.removeItem(KEY + k);
      else window.localStorage.setItem(KEY + k, JSON.stringify(v));
      delete mem[k];
      return true;
    } catch (e) {
      if (v === null) delete mem[k];
      else mem[k] = v;
      return false;
    }
  }

  function el(tag, attrs, children) {
    var e = document.createElement(tag);
    for (var k in attrs || {}) {
      if (k === "text") e.textContent = attrs[k];
      else if (k === "class") e.className = attrs[k];
      else if (k.slice(0, 2) === "on") e.addEventListener(k.slice(2), attrs[k]);
      else if (attrs[k] !== null && attrs[k] !== undefined && attrs[k] !== false) e.setAttribute(k, attrs[k]);
    }
    (children || []).forEach(function (c) {
      if (c) e.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
    });
    return e;
  }

  function fill(s, vars) {
    var forms = String(s).split("||");
    if (forms.length === 2 && typeof vars.n === "number") {
      var one = false;
      try { one = new Intl.PluralRules(document.documentElement.lang || "en").select(vars.n) === "one"; } catch (e) { one = vars.n === 1; }
      s = one ? forms[0] : forms[1];
    }
    return String(s).replace(/\{(\w+)\}/g, function (m, k) { return k in vars ? vars[k] : m; });
  }

  var ICON_GITHUB = '<svg width="17" height="17" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"/></svg>';
  var ICON_JOURNAL = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19.5V5a2 2 0 0 1 2-2h13v15H6.5A2.5 2.5 0 0 0 4 20.5 2.5 2.5 0 0 0 6.5 23H19"/></svg>';
  var ICON_HIDE = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m13 17 5-5-5-5"/><path d="m6 17 5-5-5-5"/></svg>';
  var ICON_HIDE_DOWN = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m7 6 5 5 5-5"/><path d="m7 13 5 5 5-5"/></svg>';
  var ICON_TRASH = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>';
  var ICON_COMMENT = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>';
  var ICON_DOC = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3v4a1 1 0 0 0 1 1h4"/><path d="M17 21H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7l5 5v11a2 2 0 0 1-2 2z"/><path d="m9 15 2 2 4-4"/></svg>';
  var ICON_INFO = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg>';
  var ICON_EXTERNAL = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></svg>';
  var ICON_SUBMITTED = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path class="rv-submitted-seal" d="M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z"/><path class="rv-submitted-check" d="m8.8 12.2 2.2 2.2 4.4-4.6"/></svg>';
  var ICON_EYE = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
  var ICON_EDIT = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>';

  // A neutral silhouette for protected reviewers: no remote image.
  var ICON_PERSON = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="9" r="4.2"/><path d="M3.8 22c.6-4.6 4-7.4 8.2-7.4s7.6 2.8 8.2 7.4z"/></svg>';

  // ---- Assessment Scales ------------------------------------------------------
  // From the page config: [{id, label, question, terms: [{key, label, means}]}],
  // terms best first. A draft holds the choices as {id: key}; a review's
  // metadata holds them as {id: {term, label, rank, of}}, rank 0 being best.
  function scales() {
    return (config && Array.isArray(config.scales) ? config.scales : []).filter(function (sc) {
      return sc && typeof sc.id === "string" && Array.isArray(sc.terms) && sc.terms.length > 0;
    });
  }
  function scaleById(sid) {
    return scales().filter(function (sc) { return sc.id === sid; })[0] || null;
  }

  // Choices for this page's scales only, each a key of one of its terms.
  function cleanChoices(c) {
    var out = {};
    if (!c || typeof c !== "object") return out;
    scales().forEach(function (sc) {
      var key = c[sc.id];
      if (typeof key === "string" && sc.terms.some(function (t) { return t.key === key; })) out[sc.id] = key;
    });
    return out;
  }

  function sameChoices(a, b) {
    a = cleanChoices(a);
    b = cleanChoices(b);
    return scales().every(function (sc) { return (a[sc.id] || "") === (b[sc.id] || ""); });
  }

  // Choices as review metadata: only the scales that were assessed, or null.
  function assessmentOf(choices) {
    var c = cleanChoices(choices);
    var out = {};
    var any = false;
    scales().forEach(function (sc) {
      sc.terms.forEach(function (t, i) {
        if (t.key !== c[sc.id]) return;
        out[sc.id] = { term: t.key, label: t.label, rank: i, of: sc.terms.length };
        any = true;
      });
    });
    return any ? out : null;
  }

  // A review's metadata as choices, for reopening it: matched by term key.
  function choicesOf(assessment) {
    var a = cleanAssessment(assessment);
    var out = {};
    for (var sid in a) out[sid] = a[sid].term;
    return cleanChoices(out);
  }

  // A review's assessment as read: malformed entries are dropped.
  function cleanAssessment(a) {
    var out = {};
    if (!a || typeof a !== "object" || Array.isArray(a)) return out;
    Object.keys(a).forEach(function (sid) {
      var x = a[sid];
      if (!SCALE_ID_RE.test(sid) || !x || typeof x !== "object") return;
      var of = x.of, rank = x.rank;
      if (typeof x.term !== "string" || !x.term || typeof x.label !== "string" || !x.label) return;
      if (!Number.isInteger(of) || of < 3 || of > 6 || !Number.isInteger(rank) || rank < 0 || rank >= of) return;
      out[sid] = { term: x.term, label: x.label, rank: rank, of: of };
    });
    return out;
  }

  // [{id, name, label, rank, of}] in the page's scale order, then any others.
  function assessedList(a) {
    var ids = Object.keys(a || {});
    var order = scales().map(function (sc) { return sc.id; });
    ids.sort(function (x, y) {
      var ix = order.indexOf(x), iy = order.indexOf(y);
      return (ix === -1 ? order.length : ix) - (iy === -1 ? order.length : iy);
    });
    return ids.map(function (sid) {
      var sc = scaleById(sid);
      var name = sc ? sc.label : sid.charAt(0).toUpperCase() + sid.slice(1).replace(/-/g, " ");
      return { id: sid, name: name, label: a[sid].label, rank: a[sid].rank, of: a[sid].of };
    });
  }

  // "Convincing (2 of 5)"
  function assessedTerm(x, strings) {
    return x.label + " (" + fill((strings || S).scaleOf, { rank: x.rank + 1, of: x.of }) + ")";
  }

  function icon(svg) {
    var s = document.createElement("span");
    s.className = "rv-icon";
    s.innerHTML = svg;
    return s;
  }

  // ---- Mode State ("hidden" | "view" | "write") -------------------------------
  var mode = "hidden";

  function canWrite() { return config && config.open !== false; }
  function isWrite() { return mode === "write"; }
  function isView() { return mode === "view"; }
  function isSidebarOpen() { return mode === "view" || mode === "write"; }
  function repoName() { return config.repo; }
  function category() { return config.category || "General"; }
  function paper() { return config.paper || {}; }
  // The published version, as opr.lua resolved it from Crossref, or null.
  function published() { return config.published || null; }
  function paperTitle() {
    return String(paper().title || document.title || "").replace(/\s+/g, " ").trim();
  }
  function paperUrl() { return window.location.href.split(/[?#]/)[0]; }
  function service(route) { return config.service.replace(/\/$/, "") + route; }
  function categoryUrl() {
    var slug = category().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
    return "https://github.com/" + repoName() + "/discussions/categories/" + slug;
  }
  function reducedMotion() {
    return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function initialMode(freshAuth) {
    var q = new URLSearchParams(window.location.search).get("review");
    if (q === "1" || q === "write") return canWrite() ? "write" : "view";
    if (q === "view") return "view";
    if (q === "0" || q === "hidden") return "hidden";
    if (freshAuth && canWrite()) return "write";
    var saved = load("mode", null);
    if (saved === "write") return canWrite() ? "write" : "view";
    if (saved === "view") return "view";
    return "hidden";
  }

  function setMode(nextMode, focus) {
    if (nextMode === "write" && !canWrite()) nextMode = "view";
    if (nextMode !== "hidden" && nextMode !== "view" && nextMode !== "write") nextMode = "hidden";
    if (mode === "write" && nextMode !== "write") flushDraft();

    mode = nextMode;
    save("mode", mode === "hidden" ? null : mode);

    var url = new URL(window.location.href);
    if (mode === "write") url.searchParams.set("review", "write");
    else if (mode === "view") url.searchParams.set("review", "view");
    else url.searchParams.delete("review");
    try { window.history.replaceState(null, "", url); } catch (e) { /* file:// */ }

    document.body.classList.toggle("rv-sidebar-open", isSidebarOpen());
    document.body.classList.toggle("rv-review-on", isWrite());
    document.body.classList.toggle("rv-write-locked", isWrite() && reviewLocked);
    document.body.classList.toggle("rv-view-on", isView());

    detachBlocks();
    if (isWrite()) {
      attachWriteBlocks();
    } else if (isView()) {
      attachViewBlocks();
    }

    if (isSidebarOpen()) {
      renderPanel();
      panel.hidden = false;
      if (focus) focusPanel();
    } else if (panel) {
      panel.hidden = true;
    }

    updateToggleText();
    updateBanner();
  }

  function toggleLinks() {
    document.querySelectorAll("a.rv-review-toggle").forEach(function (a) {
      a.addEventListener("click", function (ev) {
        ev.preventDefault();
        setMode(isWrite() ? "hidden" : "write", true);
      });
    });
  }

  function updateToggleText() {
    var writing = isWrite();
    document.querySelectorAll("a.rv-review-toggle").forEach(function (a) {
      var label = a.querySelector(".rv-toggle-text") || a;
      if (!a.dataset.label) a.dataset.label = label.textContent;
      label.textContent = writing ? S.exitReview : myDiscussion() ? S.editYourReview : a.dataset.label;
      a.setAttribute("aria-pressed", writing ? "true" : "false");
    });
    // Read keeps its label; open, it shows pressed.
    document.querySelectorAll("button.rv-banner-read").forEach(function (btn) {
      btn.setAttribute("aria-pressed", isView() ? "true" : "false");
    });
  }

  // ---- Banner -----------------------------------------------------------------
  function updateBanner() {
    var a = getAuth();
    var reviewing = isWrite();
    document.querySelectorAll(".rv-banner").forEach(function (b) {
      var old = b.querySelector(".rv-banner-reviewing");
      if (old) old.parentNode.removeChild(old);
      var actions = b.querySelector(".rv-banner-actions");
      if (actions) actions.hidden = reviewing;
      if (!reviewing) return;
      var how = [fill(S.reviewHow, { repo: repoName() }) + " "];
      if (config.guide) how.push(el("a", { href: config.guide }, [S.reviewGuide]));
      var exit = function (label) {
        return el("a", { class: "rv-banner-button rv-banner-button-quiet", href: "?review=0", onclick: function (ev) { ev.preventDefault(); setMode("hidden"); } }, [label]);
      };
      if (!a) {
        b.appendChild(el("div", { class: "rv-banner-cta rv-banner-reviewing" }, [
          el("span", { class: "rv-banner-me rv-banner-me-pen", "aria-hidden": "true" }, [icon(ICON_EDIT)]),
          el("div", { class: "rv-banner-cta-text" }, [
            el("strong", {}, [S.draftingTitle]),
            el("span", {}, how),
            el("span", { class: "rv-banner-signed" }, [
              S.draftingBody,
              canSignIn() ? " " : null,
              canSignIn() ? el("button", { type: "button", class: "rv-banner-signout", onclick: signIn }, [S.continueSignIn]) : null,
            ]),
          ]),
          exit(S.doneForNow),
        ]));
        return;
      }
      if (conflict) {
        var when = conflict.disc.updated ? formatDate(conflict.disc.updated) : "";
        b.appendChild(el("div", { class: "rv-banner-cta rv-banner-reviewing rv-banner-conflict" }, [
          avatar("rv-banner-me", 40),
          el("div", { class: "rv-banner-cta-text" }, [
            el("strong", {}, [when ? fill(S.conflictTitle, { date: when }) : S.conflictTitleNoDate]),
            el("span", {}, [S.conflictBody]),
          ]),
          el("div", { class: "rv-banner-cta-actions" }, [
            el("button", { type: "button", class: "rv-banner-button", onclick: function () { resolveConflict(true); } }, [S.conflictKeep]),
            el("button", { type: "button", class: "rv-banner-button rv-banner-button-quiet", onclick: function () { resolveConflict(false); } }, [S.conflictReplace]),
          ]),
        ]));
        return;
      }
      var login = "@" + a.login;
      if (searching && !myDiscussion()) {
        b.appendChild(el("div", { class: "rv-banner-cta rv-banner-reviewing" }, [
          avatar("rv-banner-me", 40),
          el("div", { class: "rv-banner-cta-text" }, [
            el("strong", {}, [S.statusSearching]),
            el("span", { class: "rv-banner-signed" }, [fill(S.reviewingAs, { login: login })]),
          ]),
          el("span", { class: "rv-banner-spin", "aria-hidden": "true" }),
        ]));
        return;
      }
      var mine = myDiscussion();
      if (mine) {
        var bits = [];
        if (mine.updated && formatDate(mine.updated)) bits.push(fill(S.editingPosted, { date: formatDate(mine.updated) }));
        var mv = normVersion(mine.version);
        if (mv) bits.push(fill(paperVersion() && mv !== paperVersion() ? S.editingVersionEarlier : S.editingVersion, { version: mv }));
        var line = [bits.length ? bits.join(" · ") + " · " : ""];
        if (mine.url) line.push(el("a", { href: mine.url }, [S.viewOnGitHub]), " · ");
        line.push(el("button", { type: "button", class: "rv-banner-signout", onclick: signOut }, [S.signOut]));
        b.appendChild(el("div", { class: "rv-banner-cta rv-banner-reviewing" }, [
          avatar("rv-banner-me", 40),
          el("div", { class: "rv-banner-cta-text" }, [
            el("strong", {}, [S.editingTitle]),
            el("span", {}, how),
            el("span", { class: "rv-banner-signed" }, line),
          ]),
          exit(S.exitReview),
        ]));
        return;
      }
      b.appendChild(el("div", { class: "rv-banner-cta rv-banner-reviewing" }, [
        avatar("rv-banner-me", 40),
        el("div", { class: "rv-banner-cta-text" }, [
          el("strong", {}, [fill(S.reviewThanks, { login: login })]),
          el("span", {}, how),
          el("span", { class: "rv-banner-signed" }, [
            fill(S.reviewingAs, { login: login }) + " · ",
            el("button", { type: "button", class: "rv-banner-signout", onclick: signOut }, [S.signOut]),
          ]),
        ]),
        exit(S.exitReview),
      ]));
    });
    updateToggleText();
  }

  function avatar(cls, size, login, url) {
    if (url) {
      return el("img", { class: cls, src: url, alt: "", width: String(size), height: String(size) });
    }
    if (!login) {
      var a = getAuth();
      login = a && a.login;
    }
    if (!login) return null;
    return el("img", { class: cls, src: "https://avatars.githubusercontent.com/" + encodeURIComponent(login) + "?s=" + size * 2, alt: "", width: String(size), height: String(size) });
  }

  // A reviewer's picture, name and identity: protected reviewers have no login.
  function reviewerAvatar(cls, size, r) {
    if (!r.protected) return avatar(cls, size, r.login, r.avatar);
    var s = el("span", { class: (cls ? cls + " " : "") + "rv-avatar-protected", role: "img", "aria-label": S.protectedAvatar });
    s.style.width = s.style.height = size + "px";
    s.innerHTML = ICON_PERSON;
    return s;
  }
  function reviewerName(r) { return r.protected ? fill(S.protectedName, { code: r.code }) : "@" + r.login; }
  function reviewerKey(r) { return r.protected ? "code:" + r.code : "@" + String(r.login).toLowerCase(); }

  // ---- Submitted Reviews Index & Multi-User Normalization ---------------------
  var reviews = null;
  var reviewsLoading = false;
  var reviewPolicy = null; // from the index: {protected: {allow, minAccountAgeDays}}

  function normalizeSubmittedReview(r) {
    var hasBody = typeof r.body === "string" && r.body.trim().length > 0;
    var parsed = hasBody ? parseBody(r.body) : { meta: null, text: "", comments: [] };
    var meta = parsed.meta || {};
    var rec = recOf(r.recommendation) || recOf(meta.recommendation);
    var coi = typeof r.coi === "boolean" ? r.coi : !!meta.coi;
    var coiText = typeof r.coiText === "string" && r.coiText ? r.coiText : (meta.coiText || "");
    var version = r.version || meta.version || "";
    var prot = !!r.protected && !!r.code;
    var assessment = cleanAssessment(r.assessment && typeof r.assessment === "object" ? r.assessment : meta.assessment);
    return {
      protected: prot,
      code: prot ? String(r.code) : "",
      login: prot ? "" : String(r.login || ""),
      avatar: prot ? "" : r.avatar || "",
      editedByOther: !!r.editedByOther,
      url: r.url || "",
      number: Number(r.number) || null,
      recommendation: rec,
      assessment: assessment,
      coi: coi,
      coiText: coiText,
      version: version ? String(version) : "",
      updated: r.updated || r.created || "",
      replies: Number(r.replies) || 0,
      hasBody: hasBody,
      summary: parsed.text || "",
      comments: sortByDocument(relocate(parsed.comments)),
    };
  }

  var HIDDEN_REASONS = { conduct: "conduct", spam: "spam", "off-topic": "offtopic", none: "none" };

  // Reviews the authors hid: never counted or drawn as reviewers, listed apart.
  function normalizeHidden(h) {
    var prot = !!h.protected && !!h.code;
    return {
      protected: prot,
      code: prot ? String(h.code) : "",
      login: prot ? "" : String(h.login || ""),
      avatar: "",
      url: h.url || "",
      number: Number(h.number) || null,
      reason: HIDDEN_REASONS[h.reason] ? h.reason : "none",
      note: typeof h.note === "string" ? h.note : "",
      body: typeof h.body === "string" && h.reason !== "spam" ? h.body : "",
    };
  }
  function hiddenReasonLabel(reason) { return S["hiddenReason_" + (HIDDEN_REASONS[reason] || "none")]; }

  function setReviewsData(list, count, hidden) {
    var normalized = (Array.isArray(list) ? list : [])
      .filter(function (r) { return r && (r.login || (r.protected && r.code)); })
      .map(normalizeSubmittedReview);
    setReviews({
      count: typeof count === "number" ? Math.max(count, normalized.length) : normalized.length,
      reviewers: normalized,
      hidden: (Array.isArray(hidden) ? hidden : []).filter(function (h) { return h && (h.login || (h.protected && h.code)); }).map(normalizeHidden),
    });
  }

  // Replaces the reviews and redraws everything that shows them.
  function setReviews(next) {
    reviews = next;
    showReviews();
    if (isView()) {
      detachBlocks();
      attachViewBlocks();
      renderViewPanel();
    }
    updateModeCounts();
  }

  function fetchReviews() {
    if (!config.service || !window.fetch) return reviewsUnavailable();
    reviewsLoading = true;
    if (isView()) renderViewPanel();
    var q = "?repo=" + encodeURIComponent(repoName()) + "&file=" + encodeURIComponent(paper().file || "")
      + "&category=" + encodeURIComponent(category());
    fetch(service("/reviews") + q)
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (j) {
        reviewsLoading = false;
        reviewPolicy = j.policy || null;
        updateProtectOption();
        setReviewsData(j.reviewers || [], Number(j.count) || 0, j.hidden || []);
        // With a saved sign-in, find their own review now, not only in write
        // mode, so the banner can offer to edit it. After the index, which says
        // whether pseudonymous reviews are allowed.
        if (signedIn() && canWrite()) findExisting();
      })
      .catch(function (e) {
        reviewsLoading = false;
        if (window.console) console.info("quarto-opr: no review index", e);
        reviewsUnavailable();
        if (isView()) renderViewPanel();
      });
  }

  function addMyReview(disc, values) {
    var a = getAuth();
    if (!a || !a.login || (ownPaper && !disc.protected)) return;
    var list = reviews ? reviews.reviewers.slice() : [];
    var entry = normalizeSubmittedReview({
      protected: !!disc.protected,
      code: disc.code || "",
      login: a.login,
      avatar: "https://avatars.githubusercontent.com/" + encodeURIComponent(a.login) + "?s=64",
      url: disc.url,
      number: disc.number,
      recommendation: values ? values.rec : "",
      assessment: values ? assessmentOf(values.assess) : null,
      coi: values ? !!values.coi : false,
      coiText: values ? values.coiText : "",
      // A review found on GitHub keeps the version and date it was posted with.
      version: disc.version !== undefined ? disc.version : paper().version || "",
      updated: disc.updated || new Date().toISOString(),
      replies: 0,
      body: values ? discussionBody(values) : "",
    });
    var idx = -1;
    var key = reviewerKey(entry);
    for (var i = 0; i < list.length; i++) {
      if (reviewerKey(list[i]) === key) { idx = i; break; }
    }
    if (idx !== -1) list[idx] = entry;
    else list.unshift(entry);
    setReviews({ count: list.length, reviewers: list, hidden: reviews ? reviews.hidden : [] });
  }

  // ---- Banner State -----------------------------------------------------------
  // "loading" until the index (or GitHub) answers, then "ready"; "error" when
  // neither did. The banner never claims "not yet peer reviewed" while loading.
  var bannerStatus = "loading";
  var detailsOpen = false;

  // "v1.0 " and "1.0" are the same version.
  function normVersion(v) { return String(v === null || v === undefined ? "" : v).trim().replace(/^v/i, ""); }
  function paperVersion() { return normVersion(paper().version); }
  // A review of the version on screen. With no paper version, every review is.
  function isCurrent(r) {
    var pv = paperVersion();
    return !pv || normVersion(r.version) === pv;
  }
  // The most common recorded version among the reviews, or "".
  function commonVersion(list) {
    var n = {}, best = "";
    list.forEach(function (r) {
      var v = normVersion(r.version);
      if (!v) return;
      n[v] = (n[v] || 0) + 1;
      if (!best || n[v] > n[best]) best = v;
    });
    return best;
  }
  // The version they all reviewed, when it is one recorded version, else "".
  function sharedVersion(list) {
    var v = commonVersion(list);
    return v && list.every(function (r) { return normVersion(r.version) === v; }) ? v : "";
  }
  // How many versions the reviews are of; an unrecorded version counts as one.
  function versionCount(list) {
    var seen = {};
    list.forEach(function (r) { seen[normVersion(r.version)] = true; });
    return Object.keys(seen).length;
  }

  // The banner's state, computed from the reviews, `open` and the paper version.
  function bannerState() {
    if (bannerStatus !== "ready" || !reviews) return { key: bannerStatus === "error" ? "error" : "loading" };
    var list = reviews.reviewers;
    var current = list.filter(isCurrent);
    var earlier = list.filter(function (r) { return !isCurrent(r); });
    var st = { list: list, current: current, earlier: earlier, count: reviews.count };
    // "Revised after review" (blue) would go here: it needs an author response
    // linked to a version, which reviews cannot record yet.
    // The journal accepted the text on screen: reviewed, though not openly,
    // so it takes the journal's indigo rather than red.
    if (!reviews.count) st.key = published() && published().status === "current" ? "published" : "unreviewed";
    else if (current.length || !list.length) {
      // Any review of this version asking for changes: changes requested.
      // Optional suggestions don't count.
      st.key = current.some(function (r) { return RECS_CHANGES.indexOf(r.recommendation) !== -1; }) ? "revisions" : "reviewed";
    } else st.key = "stale";
    // The journal accepted another version: amber, as for reviews of an earlier one.
    // Closing reviews (`open: false`) leaves the pill alone: only the write button says so.
    st.pillKey = st.key === "unreviewed" && published() ? "stale" : st.key;
    return st;
  }

  function pillText(st) {
    var pv = paperVersion();
    if (st.key === "loading") return S.stateChecking || "";
    if (st.key === "error") return S.stateUnavailable;
    if (st.key === "published" || (st.key === "unreviewed" && published())) return S.statePublished;
    if (st.key === "unreviewed") return S.stateUnreviewed;
    if (st.key === "reviewed") return pv ? fill(S.stateReviewed, { version: pv }) : S.stateReviewedNoVersion;
    if (st.key === "revisions") return pv ? fill(S.stateRevisions, { version: pv }) : S.stateRevisionsNoVersion;
    return fill(S.stateStale, { n: versionCount(st.earlier) });
  }

  // A template filled with text or nodes: "{names}" may be a list of links.
  function fillNodes(s, vars) {
    var out = [];
    String(s).split(/(\{\w+\})/).forEach(function (part) {
      var m = /^\{(\w+)\}$/.exec(part);
      var v = m && m[1] in vars ? vars[m[1]] : part;
      if (Array.isArray(v)) out = out.concat(v);
      else if (v !== "" && v !== null && v !== undefined) out.push(typeof v === "number" ? String(v) : v);
    });
    return out;
  }

  // "@a, @b and 2 others": up to three names, each linked to their review.
  function nameList(list, total) {
    var shown = list.slice(0, 3);
    var others = Math.max(0, (total || list.length) - shown.length);
    var out = [];
    shown.forEach(function (r, i) {
      if (i > 0) out.push(i === shown.length - 1 && !others ? " " + S.and + " " : ", ");
      var name = r.protected ? S.protectedInText : "@" + r.login;
      out.push(r.url ? el("a", { href: r.url }, [name]) : name);
    });
    if (others) out.push(" " + S.and + " " + fill(S.andOthers, { n: others }));
    return out;
  }

  function ledeNodes(st) {
    var out;
    var pub = published();
    if (st.key === "published") out = [];
    else if (st.key === "unreviewed" && pub) {
      out = pub.status === "changed" ? [fill(S.ledePublishedChanged, { version: pub.version })]
        : pub.status === "earlier" ? [fill(S.ledePublishedEarlier, { current: paperVersion() })]
        : [];
    } else if (st.key === "unreviewed") out = [S.ledeNone];
    else if (st.key === "stale") {
      out = fillNodes(fill(S.ledeStale, { n: versionCount(st.earlier) }), { names: nameList(st.list, st.count) });
    } else if (st.current.length && st.earlier.length) {
      out = fillNodes(fill(S.ledeMixed, { n: versionCount(st.earlier) }), {
        current: nameList(st.current), earlier: nameList(st.earlier),
      });
    } else {
      out = fillNodes(S.reviewedBy, { names: nameList(st.list, st.count) });
    }
    // Reviews of this version: what they ask of the authors. Earlier versions' don't count.
    if (st.key === "reviewed" || st.key === "revisions") {
      var tally = recTally(st.current);
      if (tally) out.push(" " + fill(S.ledeTally, { tally: tally }));
    }
    return out;
  }

  // "2 request changes, 1 asks for no changes": counts of each request, most serious first.
  function recTally(list) {
    var n = {};
    list.forEach(function (r) { if (r.recommendation) n[r.recommendation] = (n[r.recommendation] || 0) + 1; });
    return RECS.slice().reverse().filter(function (k) { return n[k]; })
      .map(function (k) { return fill(S["tally_" + k], { n: n[k] }); }).join(", ");
  }

  // A reviewer's picture: their avatar, initials if it fails, or the silhouette.
  function face(r, size, cls) {
    var node;
    var initials = function () {
      var s = el("span", { class: "rv-face-initials" }, [String(r.login || "?").replace(/[^a-z0-9]/gi, "").slice(0, 2).toUpperCase() || "?"]);
      s.style.width = s.style.height = size + "px";
      return s;
    };
    if (r.protected) {
      node = reviewerAvatar("", size, r);
      node.removeAttribute("role");
      node.removeAttribute("aria-label");
    } else {
      var src = r.avatar || (r.login ? "https://avatars.githubusercontent.com/" + encodeURIComponent(r.login) + "?s=" + size * 2 : "");
      if (src) {
        node = el("img", { src: src, alt: "", width: String(size), height: String(size), loading: "lazy" });
        node.addEventListener("error", function () {
          var ini = initials();
          ini.className = "rv-face-initials " + node.className;
          if (node.parentNode) node.parentNode.replaceChild(ini, node);
        });
      } else {
        node = initials();
      }
    }
    node.classList.add("rv-face");
    if (cls) node.classList.add(cls);
    if (!isCurrent(r)) node.classList.add("rv-earlier");
    return node;
  }

  // Where a review sits on a scale: by term key, else by rank when the scale
  // has as many terms as when it was assessed. -1 when it is not on the scale.
  function placeOn(sc, r) {
    var a = r.assessment && r.assessment[sc.id];
    if (!a) return -1;
    for (var i = 0; i < sc.terms.length; i++) if (sc.terms[i].key === a.term) return i;
    return a.of === sc.terms.length ? a.rank : -1;
  }

  // The scales: each a row of labelled steps, worst on the left, best on the
  // right, with the faces of those who chose each step and how many did.
  // The question is the scale's caption; the info button opens what each term means.
  var scaleInfoOpen = null;  // the scale id whose term meanings are open
  var SCALE_FACES = 3;       // faces shown on a step; its count says how many chose it

  function setScaleInfo(sid, focusButton) {
    scaleInfoOpen = sid;
    document.querySelectorAll(".rv-scale-block").forEach(function (b) {
      var open = b.getAttribute("data-scale") === sid;
      var btn = b.querySelector(".rv-scale-info");
      var pop = b.querySelector(".rv-scale-pop");
      if (btn) btn.setAttribute("aria-expanded", open ? "true" : "false");
      if (pop) pop.hidden = !open;
    });
    if (focusButton) {
      var btn = document.querySelector('.rv-scale-block[data-scale="' + focusButton + '"] .rv-scale-info');
      if (btn) btn.focus();
    }
  }

  // Closed by its button again, or by Escape.
  document.addEventListener("keydown", function (ev) {
    if (ev.key === "Escape" && scaleInfoOpen) setScaleInfo(null, scaleInfoOpen);
  });

  // "@ana" or, for a review of another version, "@ana (v1)".
  function whoOnScale(r) {
    if (isCurrent(r)) return reviewerName(r);
    var v = normVersion(r.version);
    return fill(S.scaleWhoEarlier, { name: reviewerName(r), version: v ? "v" + v : S.versionEarlier });
  }

  function scaleRows(st) {
    var list = scales();
    var any = list.some(function (sc) { return st.list.some(function (r) { return placeOn(sc, r) !== -1; }); });
    if (!any) return null;
    var someEarlier = false;
    var rows = list.map(function (sc) {
      var n = sc.terms.length;
      var placed = st.list.map(function (r) { return { r: r, i: placeOn(sc, r), old: !isCurrent(r) }; })
        .filter(function (x) { return x.i !== -1; });
      if (placed.some(function (x) { return x.old; })) someEarlier = true;
      var nameId = id("scale-name");
      var head = [
        el("strong", { id: nameId }, [sc.label]),
        sc.question ? el("span", { class: "rv-scale-q" }, [sc.question]) : null,
      ];
      if (sc.terms.some(function (t) { return t.means; })) {
        var popId = id("scale-pop");
        var open = scaleInfoOpen === sc.id;
        var infoLabel = fill(S.scaleInfo, { scale: sc.label });
        head.push(el("button", {
          type: "button",
          class: "rv-scale-info",
          "aria-expanded": open ? "true" : "false",
          "aria-controls": popId,
          "aria-label": infoLabel,
          title: infoLabel,
          onclick: function () { setScaleInfo(scaleInfoOpen === sc.id ? null : sc.id); },
        }, [icon(ICON_INFO)]));
        // Best first, as the review form lists them.
        head.push(el("div", { id: popId, class: "rv-scale-pop", hidden: open ? null : "" }, [
          el("ul", {}, sc.terms.map(function (t) {
            return el("li", {}, [el("strong", {}, [t.label]), el("span", {}, [t.means || ""])]);
          })),
        ]));
      }
      var steps = [];
      for (var i = n - 1; i >= 0; i--) {
        var t = sc.terms[i];
        // This version's reviewers first, so theirs are the faces shown.
        var here = placed.filter(function (x) { return x.i === i && !x.old; })
          .concat(placed.filter(function (x) { return x.i === i && x.old; }));
        var who = here.map(function (x) { return whoOnScale(x.r); });
        var tip = t.label + (t.means ? ": " + t.means : "") + (who.length ? " (" + who.join(", ") + ")" : "");
        steps.push(el("li", { class: "rv-scale-step" + (here.length ? " rv-on" : ""), title: tip }, [
          el("span", { class: "rv-step-top" }, [
            el("span", { class: "rv-step-term" }, [t.label]),
            here.length ? el("span", { class: "rv-step-n", "aria-hidden": "true" }, [String(here.length)]) : null,
          ]),
          el("span", { class: "rv-step-faces", "aria-hidden": "true" }, here.slice(0, SCALE_FACES).map(function (x) { return face(x.r, 24); })),
          here.length ? el("span", { class: "rv-sr-only" }, [": " + fill(S.scaleStepWho, { n: here.length, names: who.join(", ") })]) : null,
        ]));
      }
      var ol = el("ol", { class: "rv-scale-steps", "aria-labelledby": nameId }, steps);
      ol.style.setProperty("--rv-steps", String(n));
      return el("div", { class: "rv-scale-block", "data-scale": sc.id }, [
        el("div", { class: "rv-scale-head" }, head),
        ol,
      ]);
    });
    var box = el("div", { class: "rv-banner-scales" }, rows);
    if (someEarlier) {
      box.appendChild(el("p", { class: "rv-scale-legend" }, [
        el("span", {}, [el("i", { class: "rv-legend-dot", "aria-hidden": "true" }), S.legendCurrent]),
        el("span", {}, [el("i", { class: "rv-legend-dot rv-earlier", "aria-hidden": "true" }), S.legendEarlier]),
      ]));
    }
    return box;
  }

  // Details: who each reviewer is, the version they reviewed, their interests.
  // The signed-in reader's own review: by login, or by code for a pseudonymous one.
  function isMine(r) {
    var login = myLogin();
    if (!login) return false;
    if (!r.protected) return String(r.login || "").toLowerCase() === login.toLowerCase();
    var d = myDiscussion();
    return !!(d && d.protected && d.code && d.code === r.code);
  }

  // Opens the read panel on one reviewer's review.
  function readReviewOf(r) {
    viewFilter = reviewerKey(r);
    viewSubTab = "all";
    viewSubTabChosen = true;
    setMode("view", true);
    if (viewUI) showViewSubTab("all");
  }

  // A term on a scale: as many bars filled as steps from the worst, and its name.
  function termCell(sc, r) {
    var i = placeOn(sc, r);
    if (i === -1) return el("td", { class: "rv-who-none" }, [el("span", { "aria-hidden": "true" }, ["–"]), el("span", { class: "rv-sr-only" }, [S.scaleNotAssessed])]);
    var n = sc.terms.length;
    var bars = [];
    for (var k = 0; k < n; k++) bars.push(el("i", { class: k < n - i ? "rv-on" : "" }));
    var t = sc.terms[i];
    return el("td", { title: t.means ? t.label + ": " + t.means : null }, [
      el("span", { class: "rv-who-term" }, [el("span", { class: "rv-who-bars", "aria-hidden": "true" }, bars), t.label]),
    ]);
  }

  // One table of reviewers: this version's, or earlier versions'.
  function whoTable(list, old) {
    var scs = scales().filter(function (sc) { return list.some(function (r) { return placeOn(sc, r) !== -1; }); });
    var anyRec = list.some(function (r) { return r.recommendation; });
    var th = function (text, title) { return el("th", { scope: "col", title: title || null }, [text]); };
    var head = [th(S.detailsColReviewer)];
    if (anyRec) head.push(th(S.recommendation));
    scs.forEach(function (sc) { head.push(th(sc.label, sc.question || null)); });
    head.push(th(S.coiLabel));
    var rows = list.map(function (r) {
      var name = reviewerName(r);
      var v = normVersion(r.version);
      var changed = (r.comments || []).filter(function (c) { return c.moved || c.lost; });
      var lost = changed.filter(function (c) { return c.lost; }).length;
      var gh = r.url ? newTabLink("rv-who-gh", r.url, [S.detailsGitHub, icon(ICON_EXTERNAL)]) : null;
      if (gh) gh.setAttribute("aria-label", fill(S.detailsGitHubLabel, { name: name }));
      var who = [
        el("span", { class: "rv-who-name" }, [
          name,
          old ? el("span", { class: "rv-who-meta" }, [v ? "v" + v : S.detailsNoVersion]) : null,
          isMine(r) ? el("span", { class: "rv-banner-you" }, [S.youMark]) : null,
        ]),
        el("span", { class: "rv-who-links" }, [
          el("button", { type: "button", class: "rv-who-read", "aria-label": fill(S.detailsReadLabel, { name: name }), onclick: function () { readReviewOf(r); } }, [S.detailsRead]),
          gh,
        ]),
        changed.length ? el("span", {
          class: "rv-who-changed",
          title: fill(S.detailsPassagesChangedTitle, { n: changed.length, found: changed.length - lost, lost: lost }),
        }, [fill(S.detailsPassagesChanged, { n: changed.length })]) : null,
        r.editedByOther ? el("span", { class: "rv-review-edited" }, [icon(ICON_EDIT), S.editedByOther]) : null,
      ];
      var cells = [el("th", { scope: "row" }, [el("div", { class: "rv-who-person" }, [face(r, 24), el("div", { class: "rv-who-text" }, who)])])];
      if (anyRec) cells.push(el("td", {}, [recPill(r.recommendation, true) || el("span", { class: "rv-who-faint" }, ["–"])]));
      scs.forEach(function (sc) { cells.push(termCell(sc, r)); });
      cells.push(el("td", { class: r.coi ? "" : "rv-who-faint" }, [r.coi ? (r.coiText || S.coiLabel) : S.detailsNoCoi]));
      return el("tr", { class: old ? "rv-earlier" : "" }, cells);
    });
    return el("div", { class: "rv-who-scroll" }, [
      el("table", { class: "rv-who" }, [el("thead", {}, [el("tr", {}, head)]), el("tbody", {}, rows)]),
    ]);
  }

  function detailsBox(st, boxId) {
    var parts = [];
    var pub = published();
    if (pub) {
      var date = pub.date;
      try {
        var dp = pub.date.split("-").map(Number);
        var lang = document.documentElement.lang || undefined;
        if (dp.length === 3) date = new Date(dp[0], dp[1] - 1, dp[2]).toLocaleDateString(lang, { day: "numeric", month: "long", year: "numeric" });
        else if (dp.length === 2) date = new Date(dp[0], dp[1] - 1, 1).toLocaleDateString(lang, { month: "long", year: "numeric" });
      } catch (e) { /* keep the ISO date */ }
      parts.push(el("ul", { class: "rv-banner-people" }, [
        el("li", { class: "rv-banner-person rv-banner-journal" + (pub.status === "current" ? "" : " rv-earlier") }, [
          el("span", { class: "rv-face rv-journal-face", "aria-hidden": "true" }, [icon(ICON_JOURNAL)]),
          el("div", { class: "rv-banner-person-text" }, [
            el("a", { class: "rv-banner-person-name", href: pub.url }, [el("cite", {}, [pub.journal])]),
            el("span", { class: "rv-banner-person-meta" }, [
              pub.version ? fill(S.detailsJournal, { version: pub.version, date: date }) : fill(S.detailsJournalNoVersion, { date: date }),
            ]),
            el("span", { class: "rv-banner-person-rec" }, [pub.reviews ? S.detailsJournalReviews : S.detailsJournalNoReviews]),
          ]),
        ]),
      ]));
    }
    var cur = st.list.filter(isCurrent);
    var old = st.list.filter(function (r) { return !isCurrent(r); });
    if (cur.length) {
      var v = paperVersion();
      parts.push(el("h3", { class: "rv-who-group" }, [v ? fill(S.detailsThisVersion, { version: v }) : S.detailsThisVersionNoVersion]));
      parts.push(whoTable(cur, false));
    }
    if (old.length) {
      var ov = sharedVersion(old);
      parts.push(el("h3", { class: "rv-who-group rv-earlier" }, [ov ? fill(S.detailsEarlierVersion, { version: ov }) : S.detailsEarlierVersions]));
      parts.push(whoTable(old, true));
    }
    var allow = reviewPolicy && reviewPolicy.protected && reviewPolicy.protected.allow;
    parts.push(el("p", { class: "rv-banner-disclosure" }, [S.disclosure + (allow ? S.disclosureProtected : "")]));
    return el("div", { class: "rv-banner-details", id: boxId, hidden: detailsOpen ? null : "" }, parts);
  }
  // "1 review hidden by the authors: code of conduct", one line per reason.
  function hiddenLine() {
    var byReason = {};
    var order = [];
    ((reviews && reviews.hidden) || []).forEach(function (h) {
      if (!byReason[h.reason]) { byReason[h.reason] = 0; order.push(h.reason); }
      byReason[h.reason]++;
    });
    if (!order.length) return null;
    return el("p", { class: "rv-banner-hidden" }, order.map(function (reason) {
      return el("button", {
        type: "button",
        class: "rv-banner-hidden-link",
        onclick: function () { setMode("view", true); },
      }, [fill(S.hiddenBanner, { n: byReason[reason], reason: hiddenReasonLabel(reason) })]);
    }));
  }

  function toggleDetails(ev) {
    detailsOpen = !detailsOpen;
    document.querySelectorAll(".rv-banner-details").forEach(function (d) { d.hidden = !detailsOpen; });
    document.querySelectorAll(".rv-banner-more-btn").forEach(function (b) { b.setAttribute("aria-expanded", detailsOpen ? "true" : "false"); });
    if (ev && ev.currentTarget) ev.currentTarget.focus();
  }

  // Fills in the banner opr.lua rendered: the state, the sentence, the scales,
  // Details, and the read and Details buttons. Its links are left in place.
  function renderBanner() {
    var st = bannerState();
    document.querySelectorAll(".rv-banner").forEach(function (b, bi) {
      b.querySelectorAll("[data-rv-dyn]").forEach(function (x) { x.parentNode.removeChild(x); });
      b.setAttribute("data-state", st.pillKey || st.key);
      var pill = b.querySelector(".rv-banner-state");
      if (pill) {
        pill.setAttribute("data-state", st.pillKey || st.key);
        pill.textContent = pillText(st);
      }
      var main = b.querySelector(".rv-banner-main") || b;
      var actions = b.querySelector(".rv-banner-actions");
      var dyn = function (node) { if (node) node.setAttribute("data-rv-dyn", ""); return node; };
      var before = function (node) { if (node) main.insertBefore(dyn(node), actions && actions.parentNode === main ? actions : null); };

      if (st.key === "loading" || st.key === "error") return;

      var lede = ledeNodes(st);
      if (lede.length) before(el("p", { class: "rv-banner-lede" }, lede));
      before(hiddenLine());
      before(scaleRows(st));
      var did = "rv-banner-details-" + bi;
      before(detailsBox(st, did));

      if (!actions) return;
      if (st.count) {
        actions.insertBefore(dyn(el("button", {
          type: "button",
          class: "rv-banner-button rv-banner-read",
          "aria-pressed": isView() ? "true" : "false",
          onclick: function () { setMode(isView() ? "hidden" : "view", true); },
        }, [
          icon(ICON_EYE),
          el("span", {}, [S.readReviews]),
          el("span", { class: "rv-banner-count" }, [String(st.count)]),
        ])), actions.firstChild);
      }
      // Read, when there are reviews, is the one filled button; Write stays outlined.
      var write = actions.querySelector("a.rv-review-toggle");
      var history = actions.querySelector(".rv-banner-history");
      (history ? history.parentNode : actions).insertBefore(dyn(el("button", {
        type: "button",
        class: "rv-banner-more-btn",
        "aria-expanded": detailsOpen ? "true" : "false",
        "aria-controls": did,
        onclick: toggleDetails,
      }, [st.count ? S.details : S.detailsNone])), history);
      if (write) write.dataset.label = st.count ? S.writeReview : S.writeFirstReview;
      if (write && !st.count && canWrite()) main.appendChild(dyn(el("p", { class: "rv-banner-hint" }, [S.writeHint])));
    });
    updateToggleText();
  }

  function showReviews() {
    bannerStatus = "ready";
    renderBanner();
  }

  // The index did not answer: say so, unless reviews came from elsewhere.
  function reviewsUnavailable() {
    if (reviews) return;
    bannerStatus = "error";
    renderBanner();
  }

  // ---- Auth -------------------------------------------------------------------
  // Sign-in goes through the quarto-opr service (`service:`). GitHub sends the
  // reader to <service>/callback, which checks that this page's origin is listed in
  // the repo's .github/peer-review.json and returns here with
  // ?pr_code=…&pr_state=…&pr_ticket=… (or ?pr_error=…&pr_state=…). The page then
  // swaps the code at <service>/token for a token that can reach only `repo`.
  // Tokens last 8 hours and are not refreshed: the reader signs in again, which is
  // usually a silent round trip through GitHub. The draft is kept throughout.
  var signInError = null;
  var authLost = false;
  var PR_PARAMS = ["pr_code", "pr_state", "pr_ticket", "pr_error"];

  function b64u(bytes) {
    var s = "";
    for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function fromB64u(s) {
    var bin = atob(String(s).replace(/-/g, "+").replace(/_/g, "/"));
    var out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function randomB64u(n) { return b64u(window.crypto.getRandomValues(new Uint8Array(n))); }

  // The PKCE verifier and the nonce live in this tab only, for one round trip.
  function pending(k, v) {
    try {
      if (v === undefined) return window.sessionStorage.getItem(KEY + k);
      if (v === null) window.sessionStorage.removeItem(KEY + k);
      else window.sessionStorage.setItem(KEY + k, v);
    } catch (e) { /* blocked: the return then fails with a state error */ }
    return null;
  }

  function canSignIn() {
    return !!(config.service && config.clientId && !repoIdFailed && window.fetch
      && window.crypto && window.crypto.subtle && window.TextEncoder && window.URL);
  }

  // The repository's numeric id, which the token is limited to. opr.lua looks
  // it up at render; when that failed, it is asked of the service, once per
  // page. Resolves to null when it can't be had, and sign-in is then off.
  var repoIdFailed = false;
  var repoIdLookup = null;
  function repoId() {
    if (config.repoId) return Promise.resolve(config.repoId);
    if (!repoIdLookup) {
      repoIdLookup = fetch(service("/categories?repo=" + encodeURIComponent(repoName())))
        .then(function (r) { return r.ok ? r.json() : {}; })
        .then(function (j) {
          var n = j && String(j.repo).toLowerCase() === repoName().toLowerCase() ? Number(j.repoId) : 0;
          return n > 0 && n % 1 === 0 ? n : null;
        }, function () { return null; })
        .then(function (n) {
          if (!n) {
            repoIdFailed = true;
            updateBanner();
            if (isSidebarOpen()) renderPanel();
          }
          return n;
        });
    }
    return repoIdLookup;
  }

  // A token reaches one repository, so each repository has its own sign-in.
  function authKey() { return "auth:" + repoName().toLowerCase(); }

  function getAuth() {
    var a = load(authKey(), null);
    if (!a || typeof a !== "object" || !a.token) return null;
    if (a.expires && a.expires - Date.now() < EXPIRY_MARGIN) {
      save(authKey(), null);
      authLost = true;
      return null;
    }
    return a;
  }
  function signedIn() { return !!getAuth(); }
  function myLogin() { var a = getAuth(); return a ? a.login : ""; }

  function signInMessage(code) {
    var vars = { repo: repoName(), origin: window.location.origin, error: code };
    if (code === "denied") return S.signInDenied;
    if (code === "scope_check_failed") return fill(S.signInScope, vars);
    if (code === "origin_not_declared") return fill(S.signInOrigin, vars);
    if (code === "bad_verification_code" || code === "invalid_ticket" || code === "state") return S.signInRetry;
    return fill(S.signInFailed, vars);
  }

  // Off to GitHub; back on this page in write review mode.
  function signIn(ev) {
    if (ev && ev.preventDefault) ev.preventDefault();
    if (!canSignIn()) return;
    flushDraft();
    var verifier = randomB64u(32);
    var nonce = randomB64u(16);
    var id = null;
    repoId().then(function (n) {
      if (!n) return null;
      id = n;
      pending("verifier", verifier);
      pending("nonce", nonce);
      return window.crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
    }).then(function (hash) {
      if (!hash) return;
      var back = new URL(window.location.href);
      PR_PARAMS.forEach(function (k) { back.searchParams.delete(k); });
      back.searchParams.set("review", "1");
      var state = b64u(new TextEncoder().encode(JSON.stringify({
        repo: repoName(), repo_id: id, return_to: back.toString(), nonce: nonce,
      })));
      var u = new URL("https://github.com/login/oauth/authorize");
      u.searchParams.set("client_id", config.clientId);
      u.searchParams.set("redirect_uri", service("/callback"));
      u.searchParams.set("state", state);
      u.searchParams.set("code_challenge", b64u(new Uint8Array(hash)));
      u.searchParams.set("code_challenge_method", "S256");
      u.searchParams.set("allow_signup", "true");
      window.location.assign(u.toString());
    });
  }

  // Back from GitHub: take the pr_* parameters off the address at once, then
  // swap the code for a token. Resolves to true when the reader is now signed in;
  // otherwise signInError says why.
  function completeSignIn() {
    var url = new URL(window.location.href);
    if (!url.searchParams.has("pr_state")) return Promise.resolve(false);
    var p = {};
    PR_PARAMS.forEach(function (k) { p[k] = url.searchParams.get(k); url.searchParams.delete(k); });
    try { window.history.replaceState(null, "", url); } catch (e) { /* file:// */ }

    var nonce = pending("nonce");
    var verifier = pending("verifier");
    pending("nonce", null);
    pending("verifier", null);
    function fail(code) {
      signInError = code;
      return false;
    }

    var state = null;
    try { state = JSON.parse(new TextDecoder().decode(fromB64u(p.pr_state))); } catch (e) { /* below */ }
    if (!state || !nonce || state.nonce !== nonce) return Promise.resolve(fail("state"));
    if (p.pr_error) return Promise.resolve(fail(p.pr_error === "access_denied" ? "denied" : p.pr_error));
    if (!p.pr_code || !p.pr_ticket || !verifier || !canSignIn() || state.repo !== repoName()) {
      return Promise.resolve(fail("state"));
    }

    var t = null;
    return repoId()
      .then(function (id) {
        // No id: sign-in is off, which the panel says, so no error of its own.
        if (!id) throw { off: true };
        if (state.repo_id !== id) throw { code: "state" };
        return fetch(service("/token"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code: p.pr_code, code_verifier: verifier, repo: state.repo, repo_id: state.repo_id, ticket: p.pr_ticket }),
        });
      })
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) {
          if (!r.ok || !j.access_token) throw { code: j.error || "http_" + r.status };
          t = j;
          return fetch(GH_API + "/user", {
            headers: { Authorization: "Bearer " + j.access_token, Accept: "application/vnd.github+json" },
          }).then(function (u) { return u.ok ? u.json() : {}; }, function () { return {}; });
        });
      })
      .then(function (u) {
        save(authKey(), {
          token: t.access_token,
          expires: Date.now() + (Number(t.expires_in) || 8 * 3600) * 1000,
          login: (u && u.login) || "",
        });
        authLost = false;
        return true;
      })
      .catch(function (e) { return e && e.off ? false : fail(e && e.code ? e.code : "network"); });
  }

  function signOut() {
    save(authKey(), null);
    reviewLocked = false;
    conflict = null;
    setMode("hidden");
  }

  function lostAuth() {
    save(authKey(), null);
    reviewLocked = false;
    conflict = null;
    authLost = true;
    updateBanner();
    if (isSidebarOpen()) renderPanel();
  }

  function ensureToken() {
    var a = getAuth();
    return a ? Promise.resolve(a.token) : Promise.reject({ signin: true });
  }

  function github(url, body) {
    return ensureToken()
      .then(function (token) {
        return fetch(url, {
          method: "POST",
          headers: { Authorization: "Bearer " + token, Accept: "application/vnd.github+json", "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }).catch(function () { throw { network: true }; });
      })
      .then(function (r) {
        if (r.status === 401) throw { signin: true };
        return r;
      });
  }

  function gql(query, variables) {
    return github(GH_API + "/graphql", { query: query, variables: variables }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (j.errors && j.errors.length) throw { errors: j.errors, status: r.status };
        if (!r.ok) throw { status: r.status, message: j.message || String(r.status) };
        return j.data || {};
      });
    });
  }

  // ---- Draft & Structured Comments --------------------------------------------
  var commentSeq = 0;
  function newCommentId() { return "c-" + Date.now().toString(36) + "-" + (++commentSeq); }

  function normalizeComments(list) {
    if (!Array.isArray(list)) return [];
    return list.filter(function (c) { return c && typeof c === "object" && c.blockId; }).map(function (c) {
      return {
        id: String(c.id || newCommentId()),
        blockId: String(c.blockId),
        label: String(c.label || c.blockId),
        quote: String(c.quote || ""),
        body: String(c.body || ""),
      };
    });
  }

  function nonEmptyComments(d) {
    return normalizeComments(d && d.comments).filter(function (c) { return c.body.trim().length > 0; });
  }

  function reviewCharCount(d) {
    var total = String((d && d.text) || "").trim().length;
    nonEmptyComments(d).forEach(function (c) { total += c.body.trim().length; });
    return total;
  }

  function draftKey() { return "draft:" + repoName() + ":" + (paper().file || window.location.pathname); }
  function readDraft() {
    var d = load(draftKey(), null);
    if (!d || typeof d !== "object") return { protected: false, rec: "", assess: {}, coi: false, coiText: "", text: "", comments: [] };
    d.comments = normalizeComments(d.comments);
    d.assess = cleanChoices(d.assess);
    // Drafts saved before the request terms replaced accept/reject.
    d.rec = recOf(d.rec);
    if (d.posted && typeof d.posted === "object") d.posted.rec = recOf(d.posted.rec);
    return d;
  }

  function valuesEmpty(d) {
    return !d.rec && !Object.keys(cleanChoices(d.assess)).length && !d.coi && !String(d.coiText || "").trim()
      && !String(d.text || "").trim() && nonEmptyComments(d).length === 0;
  }

  function sameComments(a, b) {
    var ca = nonEmptyComments(a), cb = nonEmptyComments(b);
    if (ca.length !== cb.length) return false;
    for (var i = 0; i < ca.length; i++) {
      if (ca[i].blockId !== cb[i].blockId || ca[i].body.trim() !== cb[i].body.trim()) return false;
    }
    return true;
  }

  function sameValues(a, b) {
    if (!a || !b) return false;
    return (a.rec || "") === (b.rec || "") && sameChoices(a.assess, b.assess) && !!a.coi === !!b.coi
      && (a.coi ? String(a.coiText || "").trim() === String(b.coiText || "").trim() : true)
      && String(a.text || "").trim() === String(b.text || "").trim()
      && sameComments(a, b);
  }

  function myDiscussion(d) {
    d = d || readDraft();
    var disc = d.discussion;
    if (!disc || !disc.id) return null;
    if (disc.login && myLogin() && disc.login.toLowerCase() !== myLogin().toLowerCase()) return null;
    return disc;
  }

  function writeDraft(values, meta) {
    var old = readDraft();
    meta = meta || { discussion: old.discussion || null, posted: old.posted || null };
    var d = {
      protected: !!values.protected,
      rec: values.rec || "",
      assess: cleanChoices(values.assess),
      coi: !!values.coi,
      coiText: values.coiText || "",
      text: values.text || "",
      comments: normalizeComments(values.comments),
      discussion: meta.discussion || null,
      posted: meta.posted || null,
    };
    var hasAnyCard = d.comments.length > 0;
    var ok = save(draftKey(), valuesEmpty(d) && !hasAnyCard && !d.discussion ? null : d);
    if (form) form.storage.hidden = ok;
  }

  var saveTimer = null;
  function queueSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(flushDraft, 350);
  }
  function flushDraft() {
    clearTimeout(saveTimer);
    saveTimer = null;
    if (form && !submitting) writeDraft(formValues());
  }

  window.addEventListener("pagehide", flushDraft);
  window.addEventListener("beforeunload", function (ev) {
    if (!config) return;
    flushDraft();
    var k = draftKey();
    if (k in mem && !valuesEmpty(mem[k]) && !sameValues(mem[k], mem[k].posted)) { ev.preventDefault(); ev.returnValue = ""; }
  });

  window.addEventListener("storage", function (ev) {
    if (!config || !ev.key) return;
    if (ev.key === KEY + "mode" && ev.newValue === null && isSidebarOpen()) return setMode("hidden");
    if (ev.key === KEY + authKey() && isSidebarOpen()) {
      flushDraft();
      updateBanner();
      return renderPanel();
    }
    if (ev.key === KEY + draftKey() && form && !submitting) {
      fillForm(readDraft());
      updateStatus();
      if (isWrite()) updateWriteBlockMarkers();
    }
  });

  // ---- Document Block Ordering & Highlighting ---------------------------------
  var BLOCKS = ".rv-block[id][data-rv-label]";

  // The paper's referenceable blocks in document order, not copies in the panel or banner.
  function paperBlocks() {
    return Array.prototype.filter.call(document.querySelectorAll(BLOCKS), function (b) {
      return !b.closest(".rv-panel, .rv-banner");
    });
  }

  // opr.lua marks a heading by a span around its text, and Quarto copies a
  // heading's text, span and all, into the table of contents. The copy comes
  // first in the page, so it would answer for the heading's id (a jump to the
  // heading would go to the contents) and be taken for a passage. Copies
  // outside a heading, or inside navigation, are made plain spans.
  function unmarkHeadingCopies() {
    document.querySelectorAll(".rv-heading").forEach(function (s) {
      if (s.closest("h1, h2, h3, h4, h5, h6") && !s.closest("nav, #TOC, .sidebar")) return;
      s.removeAttribute("id");
      s.removeAttribute("data-rv-label");
      s.classList.remove("rv-block", "rv-heading");
      if (!s.classList.length) s.removeAttribute("class");
    });
  }

  // Items with a blockId, sorted by where that block is in the paper; unknown blocks last.
  function sortByDocument(list) {
    var order = {};
    paperBlocks().forEach(function (b, i) { order[b.id] = i; });
    var at = function (x) { return x.blockId in order ? order[x.blockId] : 1e9; };
    return list.slice().sort(function (a, b) { return at(a) - at(b); });
  }

  function scrollToNode(node, block) {
    node.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: block });
  }

  // Replays a one-off CSS animation class on a node.
  function pulse(node, cls, ms) {
    node.classList.remove(cls);
    void node.offsetWidth;
    node.classList.add(cls);
    setTimeout(function () { node.classList.remove(cls); }, ms);
  }

  var activeBlockId = null;
  function setActiveBlock(blockId) {
    if (activeBlockId === blockId) return;
    if (activeBlockId) {
      var prev = document.getElementById(activeBlockId);
      if (prev) prev.classList.remove("rv-ref-active");
    }
    activeBlockId = blockId || null;
    if (activeBlockId) {
      var next = document.getElementById(activeBlockId);
      if (next) next.classList.add("rv-ref-active");
    }
  }

  // ---- Passages Changed Since a Review ----------------------------------------
  // A block's id is a hash of its text, so any edit to a paragraph gives it a
  // new id. A comment whose block is gone is matched by its quote to the
  // closest block in this version (`moved`), or kept with nothing to jump to
  // (`lost`). Its quote is what the reviewer saw either way.
  var blockWords = null;
  function wordsOf(s) {
    return String(s || "").replace(/…$/, "").toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
  }
  // 0 to 1: how many words two texts share, as a share of their lengths.
  function overlap(a, b) {
    if (!a.length || !b.length) return 0;
    var n = {}, common = 0;
    b.forEach(function (w) { n[w] = (n[w] || 0) + 1; });
    a.forEach(function (w) { if (n[w]) { n[w]--; common++; } });
    return 2 * common / (a.length + b.length);
  }
  var RELOCATE_MIN = 0.6;
  function relocate(comments) {
    if (!comments.length) return comments;
    if (!blockWords) {
      blockWords = { ids: {}, list: [] };
      paperBlocks().forEach(function (b) {
        blockWords.ids[b.id] = true;
        blockWords.list.push({ id: b.id, label: b.getAttribute("data-rv-label") || "", words: wordsOf(blockText(b)) });
      });
    }
    // No blocks: nothing to compare with.
    if (!blockWords.list.length) { blockWords = null; return comments; }
    return comments.map(function (c) {
      if (blockWords.ids[c.blockId]) return c;
      var words = wordsOf(c.quote);
      var best = null, score = 0;
      if (words.length >= 3) {
        blockWords.list.forEach(function (b) {
          var k = overlap(words, b.words);
          if (k > score) { score = k; best = b; }
        });
      }
      var out = {};
      for (var key in c) out[key] = c[key];
      if (best && score >= RELOCATE_MIN) {
        out.blockId = best.id;
        out.label = best.label || c.label;
        out.moved = true;
      } else {
        out.lost = true;
      }
      return out;
    });
  }

  function jumpToBlock(blockId) {
    var target = document.getElementById(blockId);
    if (!target) return;
    scrollToNode(target, "center");
    pulse(target, "rv-ref-pulse", 1100);
  }

  function attachWriteBlocks() {
    paperBlocks().forEach(function (b) {
      b.classList.add("rv-ref");
      b.setAttribute("tabindex", "0");
      b.setAttribute("title", fill(S.refTitle, { label: b.getAttribute("data-rv-label") }));
      b.setAttribute("aria-describedby", "rv-ref-help");
    });
    updateWriteBlockMarkers();
  }

  function updateWriteBlockMarkers() {
    var byBlock = {};
    commentsState.forEach(function (c) { byBlock[c.blockId] = c; });
    document.querySelectorAll(".rv-ref").forEach(function (b) {
      var c = byBlock[b.id];
      b.classList.toggle("rv-ref-commented", !!c);
      var existing = b.querySelector(":scope > .rv-block-pin");
      if (c && !existing) {
        b.appendChild(el("span", { class: "rv-block-pin", "aria-hidden": "true", title: S.commentBadge }, [icon(ICON_COMMENT)]));
      } else if (!c && existing) {
        existing.remove();
      }
    });
  }

  function groupedPassages(filterKey) {
    var list = (reviews && reviews.reviewers) || [];
    var filtered = filterKey
      ? list.filter(function (r) { return reviewerKey(r) === filterKey; })
      : list;
    var byBlock = {};
    var groups = [];
    filtered.forEach(function (r) {
      (r.comments || []).forEach(function (c) {
        if (!c.blockId || !c.body.trim()) return;
        if (!byBlock[c.blockId]) {
          byBlock[c.blockId] = { blockId: c.blockId, label: c.label, quote: c.quote, moved: !!c.moved, lost: !!c.lost, items: [] };
          groups.push(byBlock[c.blockId]);
        }
        if (!byBlock[c.blockId].quote && c.quote) byBlock[c.blockId].quote = c.quote;
        byBlock[c.blockId].items.push({ review: r, body: c.body });
      });
    });
    return sortByDocument(groups);
  }

  function attachViewBlocks() {
    var groups = groupedPassages(viewFilter);
    groups.forEach(function (g) {
      var b = document.getElementById(g.blockId);
      if (!b || b.closest(".rv-panel, .rv-banner")) return;
      var n = g.items.length;
      b.classList.add("rv-ref", "rv-ref-commented", "rv-ref-view");
      b.setAttribute("tabindex", "0");
      b.setAttribute("title", fill(S.viewPassageTitle, { n: n, label: b.getAttribute("data-rv-label") || g.label }));
      b.setAttribute("aria-describedby", "rv-view-help");
      var pinChildren = [icon(ICON_COMMENT)];
      if (n > 1) pinChildren.push(el("span", { class: "rv-block-pin-count" }, [String(n)]));
      b.appendChild(el("span", { class: "rv-block-pin rv-block-pin-view", "aria-hidden": "true" }, pinChildren));
    });
  }

  function detachBlocks() {
    setActiveBlock(null);
    document.querySelectorAll(".rv-ref").forEach(function (b) {
      b.classList.remove("rv-ref", "rv-ref-done", "rv-ref-active", "rv-ref-pulse", "rv-ref-commented", "rv-ref-view");
      b.removeAttribute("tabindex");
      b.removeAttribute("title");
      b.removeAttribute("aria-describedby");
      var pin = b.querySelector(":scope > .rv-block-pin");
      if (pin) pin.remove();
    });
  }

  // ---- Panel Shell (Shared Header + View Mode Shell + Write Mode Shell) -------
  var panel = null;
  var panelChrome = null;
  var viewUI = null;
  var viewSubTab = "all"; // "all" | "passages"
  var viewSubTabChosen = false;
  var viewFilter = null;  // null (all reviewers) | reviewerKey()
  var sectionOnly = true;
  var pinnedSectionKey = null;
  var pinnedSectionTimer = null;
  var sectionRaf = 0;
  var form = null;
  var panelTab = "comments"; // "comments" | "summary" | "preview"
  var writeLoginRendered = null;
  var commentsState = [];
  var lastRemoved = null;
  var reviewLocked = false;
  var submitting = false;
  var searching = false;
  var searchedFor = null;
  // A posted review found while the draft was another one: { disc, posted }
  // until the reader chooses which to keep.
  var conflict = null;
  var ownPaper = false;   // the signed-in reader can write to the repository
  var ownCheckedFor = null;

  // ---- Current-Section Sync (show reviews belonging to the current section) ---
  function documentSections() {
    var out = [];
    var seen = {};
    var topBlocks = [];
    paperBlocks().forEach(function (b) {
      var sec = b.closest("section[id]");
      if (!sec) {
        topBlocks.push(b);
        return;
      }
      if (seen[sec.id]) return;
      seen[sec.id] = true;
      var heading = sec.querySelector(":scope > h1, :scope > h2, :scope > h3, :scope > h4, :scope > h5, :scope > h6");
      var title = heading ? blockText(heading) : sec.id;
      out.push({ key: sec.id, title: title, el: sec });
    });
    if (topBlocks.length) {
      out.unshift({ key: "__top__", title: S.sectionFallback, el: topBlocks[0] });
    }
    return out;
  }

  function sectionKeyForBlock(blockId) {
    var node = document.getElementById(blockId);
    if (!node) return null;
    var sec = node.closest("section[id]");
    return sec ? sec.id : "__top__";
  }

  function pinSectionForBlock(blockId) {
    var key = sectionKeyForBlock(blockId);
    if (!key) return;
    pinnedSectionKey = key;
    clearTimeout(pinnedSectionTimer);
    // Keep pinned across programmatic smooth-scroll until manual scroll clears it.
    pinnedSectionTimer = setTimeout(function () { pinnedSectionTimer = null; }, 900);
  }

  function getActiveSection() {
    var sections = documentSections();
    if (!sections.length) return { key: "__top__", title: S.sectionFallback, index: 0, order: {} };
    var order = {};
    sections.forEach(function (s, idx) { order[s.key] = idx; });

    if (pinnedSectionKey && pinnedSectionKey in order) {
      var pi = order[pinnedSectionKey];
      return { key: sections[pi].key, title: sections[pi].title, index: pi, order: order };
    }

    var vh = window.innerHeight || document.documentElement.clientHeight;
    var visibleH = (isSheet() && isSidebarOpen() && panel && !panel.hidden)
      ? Math.max(120, vh - panel.offsetHeight)
      : vh;
    var scrollY = window.scrollY || window.pageYOffset || 0;
    var docH = document.documentElement.scrollHeight || 0;

    // At the top of the document, select the first section; at the bottom, the last.
    if (scrollY <= 10) {
      return { key: sections[0].key, title: sections[0].title, index: 0, order: order };
    }
    if (scrollY + vh >= docH - 10) {
      var last = sections.length - 1;
      return { key: sections[last].key, title: sections[last].title, index: last, order: order };
    }

    var focalY = Math.min(200, Math.round(visibleH * 0.3));
    var chosen = 0;
    for (var i = 0; i < sections.length; i++) {
      var r = sections[i].el.getBoundingClientRect();
      if (r.top <= focalY) chosen = i;
      else break;
    }
    return { key: sections[chosen].key, title: sections[chosen].title, index: chosen, order: order };
  }

  function setSectionOnly(on) {
    sectionOnly = !!on;
    syncSectionVisibility();
  }

  function buildScopeBar() {
    var countEl = el("span", { class: "rv-scope-count" });
    var btnSection = el("button", {
      type: "button",
      class: "rv-scope-btn",
      "aria-pressed": "true",
      onclick: function () { setSectionOnly(true); },
    }, [S.scopeInView]);
    var btnAll = el("button", {
      type: "button",
      class: "rv-scope-btn",
      "aria-pressed": "false",
      onclick: function () { setSectionOnly(false); },
    }, [S.scopeAll]);
    var bar = el("div", { class: "rv-scope-bar", hidden: "" }, [
      countEl,
      el("div", { class: "rv-scope-toggle", role: "group", "aria-label": S.scopeInView }, [btnSection, btnAll]),
    ]);
    bar.countEl = countEl;
    bar.btnSection = btnSection;
    bar.btnAll = btnAll;
    return bar;
  }

  function buildJumpCue(dir) {
    var btn = el("button", {
      type: "button",
      class: "rv-jump-cue rv-jump-cue-" + dir,
      hidden: "",
      onclick: function () {
        if (!btn.dataset.blockId) return;
        pinSectionForBlock(btn.dataset.blockId);
        jumpToBlock(btn.dataset.blockId);
        syncSectionVisibility();
      },
    });
    return btn;
  }

  function buildInViewEmpty() {
    var titleEl = el("p", { class: "rv-empty-title" }, [fill(S.inViewEmptyTitle, { section: S.sectionFallback })]);
    var box = el("div", { class: "rv-empty rv-empty-inview", hidden: "" }, [
      titleEl,
      el("p", { class: "rv-empty-body" }, [S.inViewEmptyBody]),
      el("button", {
        type: "button",
        class: "rv-empty-link",
        onclick: function () { setSectionOnly(false); },
      }, [S.inViewShowAll]),
    ]);
    box.titleEl = titleEl;
    return box;
  }

  function applySectionFilter(cards, activeSec, scopeBar, aboveBtn, belowBtn, emptyInSec) {
    var total = cards.length;
    if (!total) {
      scopeBar.hidden = true;
      if (aboveBtn) aboveBtn.hidden = true;
      if (belowBtn) belowBtn.hidden = true;
      if (emptyInSec) emptyInSec.hidden = true;
      return;
    }

    var visible = 0;
    var aboveIds = [];
    var belowIds = [];
    var activeEl = document.activeElement;

    for (var i = 0; i < total; i++) {
      var card = cards[i];
      var blockId = card.getAttribute("data-rv-block-id");
      if (!sectionOnly) {
        card.hidden = false;
        visible++;
        continue;
      }
      var keepFocused = activeEl && card.contains(activeEl);
      var bKey = sectionKeyForBlock(blockId);
      if (bKey === activeSec.key || keepFocused) {
        card.hidden = false;
        visible++;
      } else {
        card.hidden = true;
        var bIdx = bKey && (bKey in activeSec.order) ? activeSec.order[bKey] : 1e9;
        if (bIdx < activeSec.index) aboveIds.push(blockId);
        else belowIds.push(blockId);
      }
    }

    scopeBar.hidden = false;
    scopeBar.btnSection.setAttribute("aria-pressed", sectionOnly ? "true" : "false");
    scopeBar.btnAll.setAttribute("aria-pressed", sectionOnly ? "false" : "true");
    setText(scopeBar.countEl, sectionOnly
      ? fill(S.scopeShowing, { section: activeSec.title, visible: visible, total: total })
      : fill(S.scopeShowingAll, { total: total }));
    if (aboveBtn) {
      aboveBtn.hidden = !sectionOnly || !aboveIds.length;
      if (aboveIds.length) {
        setText(aboveBtn, fill(S.cueAbove, { n: aboveIds.length }));
        aboveBtn.dataset.blockId = aboveIds[aboveIds.length - 1];
      }
    }
    if (belowBtn) {
      belowBtn.hidden = !sectionOnly || !belowIds.length;
      if (belowIds.length) {
        setText(belowBtn, fill(S.cueBelow, { n: belowIds.length }));
        belowBtn.dataset.blockId = belowIds[0];
      }
    }
    if (emptyInSec) {
      if (emptyInSec.titleEl) setText(emptyInSec.titleEl, fill(S.inViewEmptyTitle, { section: activeSec.title }));
      emptyInSec.hidden = !sectionOnly || visible > 0;
    }
  }

  // The "This section / All" filter for the cards matching `selector` in `list`:
  // a scope bar, and with `cues` jump buttons to the nearest hidden cards above
  // and below and a message when the section has none. `nodes(before)` lays out
  // the filter around the list, with `before` between the top cue and the list.
  function sectionFilter(list, selector, cues) {
    var bar = buildScopeBar();
    var above = cues ? buildJumpCue("above") : null;
    var below = cues ? buildJumpCue("below") : null;
    var empty = cues ? buildInViewEmpty() : null;
    return {
      nodes: function (before) { return [bar, above].concat(before || [], [empty, list, below]); },
      apply: function (sec) { applySectionFilter(list.querySelectorAll(selector), sec, bar, above, below, empty); },
    };
  }

  function syncSectionVisibility() {
    sectionRaf = 0;
    if (!isSidebarOpen()) return;
    var activeSec = getActiveSection();
    if (isWrite() && form) {
      form.scope.apply(activeSec);
    } else if (isView() && viewUI) {
      viewUI.passagesScope.apply(activeSec);
      // In All reviews, each reviewer's passage notes follow the current section too.
      viewUI.allScope.apply(activeSec);
      viewUI.allList.querySelectorAll(".rv-review-notes").forEach(function (group) {
        group.hidden = !group.querySelector(".rv-review-note:not([hidden])");
      });
    }
  }

  function scheduleSectionSync() {
    if (sectionRaf || !isSidebarOpen()) return;
    sectionRaf = window.requestAnimationFrame(syncSectionVisibility);
  }

  window.addEventListener("scroll", function () {
    if (!pinnedSectionTimer) pinnedSectionKey = null;
    scheduleSectionSync();
  }, { passive: true });
  window.addEventListener("resize", scheduleSectionSync, { passive: true });

  function isSheet() { return window.matchMedia(SHEET).matches; }

  function ensurePanel() {
    if (panel) return;
    var size = load("panel", null) || {};
    if (size.w) document.documentElement.style.setProperty("--rv-panel-w", size.w + "px");
    if (size.h) document.documentElement.style.setProperty("--rv-sheet-h", size.h + "px");
    panel = el("aside", { class: "rv-panel", "aria-label": S.panelTitle });
    panel.hidden = true;
    panelChrome = buildPanelChrome();
    panel.appendChild(resizeHandle());
    panel.appendChild(panelChrome.head);
    panel.appendChild(panelChrome.viewHost);
    panel.appendChild(panelChrome.writeHost);
    document.body.appendChild(panel);
    followHeader();
  }

  // Quarto's fixed navbar hides on scrolling down and returns on scrolling up:
  // publish how much of the window it covers, so the panel can sit below it.
  function followHeader() {
    var header = document.querySelector("#quarto-header.fixed-top");
    if (!header) return;
    function sync() {
      var h = header.classList.contains("headroom--unpinned") ? 0 : header.offsetHeight;
      document.documentElement.style.setProperty("--rv-header-h", h + "px");
    }
    new MutationObserver(sync).observe(header, { attributes: true, attributeFilter: ["class"] });
    if (window.ResizeObserver) new ResizeObserver(sync).observe(header);
    sync();
  }

  function buildPanelChrome() {
    var c = {};
    c.viewCount = el("span", { class: "rv-mode-count", hidden: "" });
    c.writeDot = el("span", { class: "rv-mode-dot", "aria-hidden": "true", hidden: "" });

    c.btnView = el("button", {
      type: "button",
      class: "rv-mode-btn",
      "aria-pressed": "false",
      onclick: function () { setMode("view", true); },
    }, [el("span", {}, [S.modeView]), c.viewCount]);

    c.btnWrite = el("button", {
      type: "button",
      class: "rv-mode-btn",
      "aria-pressed": "false",
      onclick: function () { setMode("write", true); },
    }, [el("span", {}, [S.modeWrite]), c.writeDot]);

    var switcher = canWrite()
      ? el("div", { class: "rv-mode-switch", role: "group", "aria-label": S.panelTitle }, [c.btnView, c.btnWrite])
      : el("div", { class: "rv-panel-title-only" }, [
          el("span", { class: "rv-panel-avatar-icon", "aria-hidden": "true" }, [icon(ICON_DOC)]),
          el("strong", {}, [S.modeView]),
          c.viewCount,
        ]);

    var hideBtn = el("button", {
      type: "button",
      class: "rv-icon-btn rv-hide-btn",
      "aria-label": S.hideSidebar,
      title: S.hideSidebar,
      onclick: function () { setMode("hidden"); },
    }, [
      el("span", { class: "rv-hide-desktop" }, [icon(ICON_HIDE)]),
      el("span", { class: "rv-hide-mobile" }, [icon(ICON_HIDE_DOWN)]),
    ]);

    c.head = el("div", { class: "rv-panel-head" }, [
      switcher,
      el("div", { class: "rv-panel-head-actions" }, [hideBtn]),
    ]);
    c.viewHost = el("div", { class: "rv-mode-host", hidden: "" });
    c.writeHost = el("div", { class: "rv-mode-host", hidden: "" });
    return c;
  }

  function updateModeCounts() {
    if (!panelChrome) return;
    var count = reviews ? reviews.count : 0;
    setText(panelChrome.viewCount, count ? String(count) : "");
    panelChrome.viewCount.hidden = !count;
    var d = form ? formValues() : readDraft();
    panelChrome.writeDot.hidden = valuesEmpty(d) && !commentsState.length;
    panelChrome.btnView.setAttribute("aria-pressed", isView() ? "true" : "false");
    panelChrome.btnWrite.setAttribute("aria-pressed", isWrite() ? "true" : "false");
  }

  function resizeHandle() {
    var h = el("div", { class: "rv-panel-handle", role: "separator", tabindex: "0", "aria-label": S.resize });
    var root = document.documentElement;
    function current() { return isSheet() ? panel.offsetHeight : panel.offsetWidth; }
    function set(px) {
      var sheet = isSheet();
      var max = sheet ? window.innerHeight - 80 : Math.round(window.innerWidth * 0.62);
      px = Math.round(Math.max(sheet ? 160 : 320, Math.min(max, px)));
      root.style.setProperty(sheet ? "--rv-sheet-h" : "--rv-panel-w", px + "px");
      h.setAttribute("aria-valuenow", String(px));
      scheduleSectionSync();
      return px;
    }
    function keep() {
      var size = load("panel", null) || {};
      size[isSheet() ? "h" : "w"] = current();
      save("panel", size);
    }
    h.addEventListener("pointerdown", function (ev) {
      ev.preventDefault();
      h.setPointerCapture(ev.pointerId);
      panel.classList.add("rv-resizing");
      function move(e) { set(isSheet() ? window.innerHeight - e.clientY : window.innerWidth - e.clientX); }
      function up() {
        h.removeEventListener("pointermove", move);
        h.removeEventListener("pointerup", up);
        h.removeEventListener("pointercancel", up);
        panel.classList.remove("rv-resizing");
        keep();
      }
      h.addEventListener("pointermove", move);
      h.addEventListener("pointerup", up);
      h.addEventListener("pointercancel", up);
    });
    h.addEventListener("keydown", function (ev) {
      var grow = isSheet() ? { ArrowUp: 1, ArrowDown: -1 } : { ArrowLeft: 1, ArrowRight: -1 };
      if (!(ev.key in grow)) return;
      ev.preventDefault();
      set(current() + grow[ev.key] * 24);
      keep();
    });
    h.addEventListener("focus", function () {
      h.setAttribute("aria-orientation", isSheet() ? "horizontal" : "vertical");
      h.setAttribute("aria-valuenow", String(current()));
    });
    return h;
  }

  function renderPanel() {
    if (!isSidebarOpen()) return;
    ensurePanel();
    panelChrome.viewHost.hidden = !isView();
    panelChrome.writeHost.hidden = !isWrite();

    if (isView()) {
      if (!viewUI) {
        viewUI = buildViewUI();
        panelChrome.viewHost.appendChild(viewUI.shell);
      }
      renderViewPanel();
    } else if (isWrite()) {
      if (!form) {
        form = buildForm();
        panelChrome.writeHost.appendChild(form.form);
        fillForm(readDraft());
      }
      if (writeLoginRendered !== myLogin()) {
        writeLoginRendered = myLogin();
        renderWriteSubhead();
        fillForm(readDraft());
      }
      updateAuthNotice();
      if (signedIn()) { findExisting(); checkOwnPaper(); }
      applyLockState();
      updateStatus();
      updateWriteBlockMarkers();
      syncSectionVisibility();
    }
    updateModeCounts();
  }

  function focusPanel() {
    if (!panel || panel.hidden) return;
    if (isView() && viewUI) {
      (viewSubTab === "passages" ? viewUI.tabPassages : viewUI.tabAll).focus({ preventScroll: true });
      return;
    }
    if (isWrite() && form) {
      if (panelTab === "comments") {
        var firstCard = form.cards.querySelector("textarea");
        if (firstCard) return firstCard.focus({ preventScroll: true });
        form.tabComments.focus({ preventScroll: true });
        return;
      }
      if (panelTab === "summary") return (form.rec.value ? form.text : form.rec).focus({ preventScroll: true });
      form.previewPanel.focus({ preventScroll: true });
    }
  }

  function setText(node, s) { if (node && node.textContent !== s) node.textContent = s; }

  // ---- Pieces Shared by Cards ---------------------------------------------------
  // "¶ Label": scrolls the paper to the passage `c` ({blockId, label}) comments on.
  function passageJump(c) {
    if (c.lost) {
      return el("span", { class: "rv-card-jump rv-card-lost", title: S.passageLostTitle }, [
        el("span", { class: "rv-card-pilcrow", "aria-hidden": "true" }, ["¶"]),
        el("span", { class: "rv-card-label" }, [c.label]),
        el("span", { class: "rv-card-changed" }, [S.passageLost]),
      ]);
    }
    return el("button", {
      type: "button",
      class: "rv-card-jump",
      title: fill(S.commentJump, { label: c.label }),
      onclick: function () { jumpToBlock(c.blockId); },
    }, [
      el("span", { class: "rv-card-pilcrow", "aria-hidden": "true" }, ["¶"]),
      el("span", { class: "rv-card-label" }, [c.label]),
      c.moved ? el("span", { class: "rv-card-changed", title: S.passageEditedTitle }, [S.passageEdited]) : null,
    ]);
  }

  // The passage's text, clamped until clicked, beside a thumbnail of the
  // figure when the passage is one; null with neither.
  function quoteBlock(text, blockId) {
    var code = parseCodeQuote(text);
    if (code) {
      // Code: as it is set in the paper, line breaks and all.
      var cq = el("blockquote", {
        class: "rv-card-quote rv-card-quote-code",
        title: code.code,
        onclick: function () { cq.classList.toggle("rv-card-quote-open"); },
      }, [el("pre", {}, [el("code", {}, [code.code])])]);
      return cq;
    }
    var block = blockId && document.getElementById(blockId);
    var media = figureMedia(block);
    if (!text && !media) return null;
    var q = el("blockquote", {
      class: "rv-card-quote" + (media ? " rv-card-quote-figure" : ""),
      title: text || null,
      onclick: function () { q.classList.toggle("rv-card-quote-open"); },
    }, [
      media,
      text && el("span", { class: "rv-card-quote-text" }, mathNodes(text)),
    ]);
    if (!media) figureMediaLater(q, block);
    typesetLater(q);
    return q;
  }

  // ---- Figures and tables -----------------------------------------------------
  // A float's caption: the figure's own <figcaption>, or a table's <caption>.
  function floatCaption(b) {
    if (!b) return null;
    var fig = b.matches("figure") ? b : b.querySelector("figure");
    var cap = fig && fig.querySelector(":scope > figcaption");
    if (!cap && fig) cap = fig.querySelector("figcaption");
    if (!cap) {
      var t = b.querySelector("table");
      cap = t && t.querySelector(":scope > caption");
    }
    return cap;
  }

  // Quarto's number at the start of a caption, as it writes it ("Figure 1",
  // "Table 2.3", in the paper's language): a word and a number joined by a
  // non-breaking space.
  var FLOAT_NUMBER_RE = /^\s*([^\u00a0\n:]{1,40}\u00a0[^\s:]*[^\s:.])\s*[:.\u2014\u2013-]?\s*/;

  // Numbered figures and tables are labelled as the paper numbers them.
  function labelFloats() {
    paperBlocks().forEach(function (b) {
      var cap = floatCaption(b);
      var m = cap && FLOAT_NUMBER_RE.exec(cap.textContent);
      if (m) b.setAttribute("data-rv-label", m[1].replace(/\u00a0/g, " "));
    });
  }

  // ---- Figure thumbnails ------------------------------------------------------
  // A quote of a figure shows a small copy of it beside the caption. A figure
  // that is a picture (an image, a plot, a diagram) is copied as that picture
  // and fitted to the box. Any other figure, such as a mock-up built from HTML,
  // is copied whole: laid out at the size it has in the paper, made inert, and
  // scaled to fit. A figure a copy cannot show (a canvas, widget, frame or
  // video) has no thumbnail, and its quote shows the caption alone.
  var mediaSeq = 0;
  var LIVE_MEDIA = "canvas, iframe, object, embed, video, audio, .html-widget, .js-plotly-plot";
  // Drawn by the page after load: no thumbnail until it is (figureMediaLater).
  var PENDING_MEDIA = "pre.mermaid-js";
  // Attributes that would tie a copy to the paper: ids and what refers to
  // them, form fields' names (a copied radio button joins the paper's group,
  // and a checked one unchecks the paper's), focus and editing.
  var TIED_ATTR = /^(?:on.*|id|name|for|form|tabindex|autofocus|accesskey|contenteditable|loading|popover|popovertarget|commandfor|aria-(?:controls|describedby|labelledby|owns|activedescendant|details|flowto|errormessage))$/;
  // The paper's text settings, which the card's own would otherwise replace.
  var SCENE_TEXT = ["font-family", "font-size", "font-weight", "font-style", "line-height", "letter-spacing", "text-align", "color"];

  // The thumbnail box for a block's figure; null if it has none.
  function figureMedia(b) {
    var fig = b && b.querySelector("figure");
    if (!fig || fig.querySelector(LIVE_MEDIA + ", " + PENDING_MEDIA)) return null;
    var pic = !hasLooseText(fig) && figurePicture(fig);
    if (pic) return el("span", { class: "rv-card-quote-media mathjax_ignore tex2jax_ignore", "aria-hidden": "true" }, [pic]);
    return figureScene(fig);
  }

  // Whether a figure shows text of its own, beside its captions and drawings.
  function hasLooseText(fig) {
    var walk = document.createTreeWalker(fig, NodeFilter.SHOW_TEXT);
    for (var t = walk.nextNode(); t; t = walk.nextNode()) {
      if (!/\S/.test(t.nodeValue)) continue;
      if (t.parentNode.closest("figcaption, svg, script, style, noscript")) continue;
      return true;
    }
    return false;
  }

  // A copy of the image or drawing a figure is; null if it has none.
  function figurePicture(fig) {
    var found = Array.prototype.filter.call(fig.querySelectorAll("img, svg"), function (n) {
      return !n.closest("figcaption, mjx-container, [aria-hidden='true']") && !n.parentNode.closest("svg");
    })[0];
    if (!found) return null;
    var copy = found.cloneNode(true);
    untie(copy);
    copy.removeAttribute("style");
    copy.removeAttribute("width");
    copy.removeAttribute("height");
    copy.setAttribute("alt", "");
    return copy;
  }

  // A copy of the whole figure but its caption, scaled to fit its box; null if
  // the figure is not laid out (so has no size to copy at).
  function figureScene(fig) {
    // A table or code listing is quoted by its caption, or as code.
    if (fig.matches(".quarto-float-tbl, .quarto-float-lst")) return null;
    var parts = Array.prototype.filter.call(fig.children, function (n) { return n.tagName !== "FIGCAPTION"; });
    var top = Infinity, left = Infinity, right = -Infinity, bottom = -Infinity;
    parts.forEach(function (n) {
      var r = n.getBoundingClientRect();
      if (!r.width || !r.height) return;
      // A part that scrolls (a wide drawing on a narrow screen) is copied whole.
      top = Math.min(top, r.top);
      left = Math.min(left, r.left);
      right = Math.max(right, r.left + Math.max(r.width, n.scrollWidth));
      bottom = Math.max(bottom, r.top + Math.max(r.height, n.scrollHeight));
    });
    var w = Math.ceil(right - left), h = Math.ceil(bottom - top);
    if (!(w > 0 && h > 0)) return null;

    // The figure and the float around it, so the paper's CSS for them applies.
    var shell = fig.cloneNode(false);
    parts.forEach(function (n) { shell.appendChild(n.cloneNode(true)); });
    var float = fig.parentNode;
    var root = float && float.classList.contains("quarto-float") ? float.cloneNode(false) : document.createElement("div");
    root.appendChild(shell);
    root.querySelectorAll("script, noscript, template, " + LIVE_MEDIA).forEach(function (n) { n.remove(); });
    untie(root);
    root.removeAttribute("style");
    root.classList.add("rv-card-quote-scene-root");
    root.setAttribute("inert", "");
    var cs = getComputedStyle(fig);
    SCENE_TEXT.forEach(function (p) { root.style.setProperty(p, cs.getPropertyValue(p)); });
    root.style.width = w + "px";
    root.style.height = h + "px";
    shell.style.margin = "0";

    var box = el("span", {
      class: "rv-card-quote-media rv-card-quote-scene mathjax_ignore tex2jax_ignore",
      "aria-hidden": "true",
      style: "--rv-scene-ratio: " + w + " / " + h,
    }, [root]);
    // Scaled to the box, whichever size it is (the card's quote opens wider).
    function fit() {
      var bw = box.clientWidth, bh = box.clientHeight;
      if (!bw || !bh) return;
      var s = Math.min(bw / w, bh / h);
      root.style.transform = "translate(" + (bw - w * s) / 2 + "px," + (bh - h * s) / 2 + "px) scale(" + s + ")";
    }
    if (window.ResizeObserver) new ResizeObserver(fit).observe(box);
    else setTimeout(fit, 0);
    return box;
  }

  // Cut a copy's ties to the paper (see TIED_ATTR). A drawing that styles
  // itself by its own id (as Mermaid's do) keeps its look under a new id.
  function untie(copy) {
    var all = [copy].concat(Array.prototype.slice.call(copy.querySelectorAll("*")));
    all.forEach(function (n) {
      var id = n.getAttribute("id");
      Array.prototype.slice.call(n.attributes).forEach(function (a) {
        if (TIED_ATTR.test(a.name.toLowerCase())) n.removeAttribute(a.name);
      });
      if (id && n.tagName.toLowerCase() === "svg" && n.querySelector("style")) {
        var fresh = id + "-rv-quote-" + (++mediaSeq);
        var scope = new RegExp("#" + id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?![\\w-])", "g");
        n.setAttribute("id", fresh);
        Array.prototype.forEach.call(n.querySelectorAll("style"), function (s) {
          s.textContent = s.textContent.replace(scope, "#" + fresh);
        });
      }
    });
  }

  // A diagram the page draws after load (Mermaid) has no drawing yet when
  // its quote is first shown: watch for it, and give the quote its thumbnail
  // when it appears.
  function figureMediaLater(q, b) {
    if (!b || !b.querySelector("figure " + PENDING_MEDIA) || !window.MutationObserver) return;
    var watch = new MutationObserver(function () {
      if (b.querySelector("figure " + PENDING_MEDIA)) return;
      watch.disconnect();
      var media = figureMedia(b);
      if (!media) return;
      q.classList.add("rv-card-quote-figure");
      q.insertBefore(media, q.firstChild);
    });
    watch.observe(b, { childList: true, subtree: true });
  }

  // ---- Math in quotes ---------------------------------------------------------
  // Quotes keep the paper's math as $tex$ / $$tex$$ (as GitHub writes it), and
  // the widget shows it typeset with whatever the page renders math with.
  var MATH_RE = /\$\$([\s\S]+?)\$\$|\$(?=\S)([^$\n]*?\S)\$(?!\d)/g;

  function mathSpan(tex, display) {
    var mj = !window.katex;
    return el("span", { class: "math " + (display ? "display" : "inline") }, [
      mj ? (display ? "\\[" + tex + "\\]" : "\\(" + tex + "\\)") : tex,
    ]);
  }

  // Text with its $…$ math as Quarto-style math spans, ready to typeset.
  function mathNodes(text) {
    var out = [], last = 0, m;
    text = String(text || "");
    MATH_RE.lastIndex = 0;
    while ((m = MATH_RE.exec(text)) !== null) {
      if (m.index > last) out.push(text.slice(last, m.index));
      out.push(mathSpan(m[1] != null ? m[1] : m[2], m[1] != null));
      last = MATH_RE.lastIndex;
    }
    if (last < text.length) out.push(text.slice(last));
    return out;
  }

  // Typesets the math spans in node, once the page's MathJax or KaTeX is ready.
  function typesetLater(node) {
    setTimeout(function () {
      if (!node.querySelector("span.math")) return;
      var MJ = window.MathJax;
      if (MJ && MJ.startup && MJ.startup.promise) {
        MJ.startup.promise.then(function () {
          if (MJ.typesetPromise) return MJ.typesetPromise([node]);
        }).catch(function () {});
      } else if (window.katex) {
        node.querySelectorAll("span.math").forEach(function (s) {
          if (s.querySelector(".katex")) return;
          try {
            window.katex.render(s.textContent, s, { displayMode: s.classList.contains("display"), throwOnError: false });
          } catch (e) {}
        });
      } else if (document.readyState !== "complete") {
        // The math library (a deferred script) has not loaded yet.
        window.addEventListener("load", function () { typesetLater(node); }, { once: true });
      }
    }, 0);
  }

  // The TeX behind a rendered (or not yet rendered) math span of the paper.
  function mathTex(span, mjItems) {
    for (var i = 0; i < mjItems.length; i++) {
      var root = mjItems[i].typesetRoot;
      if (root && span.contains(root)) return String(mjItems[i].math);
    }
    var ann = span.querySelector('annotation[encoding="application/x-tex"]');
    if (ann) return ann.textContent;
    if (span.querySelector("mjx-container, .katex")) return null;
    return span.textContent.trim().replace(/^\\[(\[]([\s\S]*)\\[)\]]$/, "$1");
  }

  function mathItemsWithin(b) {
    var MJ = window.MathJax;
    try {
      if (MJ && MJ.startup && MJ.startup.document && b.querySelector("mjx-container")) {
        return MJ.startup.document.getMathItemsWithin(b) || [];
      }
    } catch (e) {}
    return [];
  }

  function recPill(rec, small) {
    if (!rec) return null;
    return el("span", { class: "rv-rec-pill" + (small ? " rv-rec-pill-sm" : ""), "data-rec": rec }, [S["rec_" + rec] || rec]);
  }

  function newTabLink(cls, href, children) {
    return el("a", { class: cls, href: href, target: "_blank", rel: "noopener" }, children);
  }

  // The reviewer's name, linked to their review when there is an address.
  function authorLink(cls, r, url) {
    return url ? newTabLink(cls, url, [reviewerName(r)]) : el("span", { class: cls }, [reviewerName(r)]);
  }

  // "Discussion #12 ↗" for a review or hidden review.
  function discussionLink(r) {
    return newTabLink("rv-review-gh-link", r.url, [
      r.number ? fill(S.viewDiscussion, { n: r.number }) : S.viewReadOnGitHub,
      icon(ICON_EXTERNAL),
    ]);
  }

  // An empty list's message: optional icon, title and action button.
  function emptyState(svg, title, body, action, onAction) {
    return el("div", { class: "rv-empty" }, [
      svg ? el("div", { class: "rv-empty-icon", "aria-hidden": "true" }, [icon(svg)]) : null,
      title ? el("p", { class: "rv-empty-title" }, [title]) : null,
      el("p", { class: "rv-empty-body" }, [body]),
      action ? el("button", { type: "button", class: "rv-empty-link", onclick: onAction }, [action]) : null,
    ]);
  }

  // Highlights the passage while the pointer is over a card about it.
  function highlightOnHover(node, blockId) {
    node.addEventListener("mouseenter", function () { setActiveBlock(blockId); });
    node.addEventListener("mouseleave", function () { setActiveBlock(null); });
  }

  // ---- View Reviews Mode (Multi-User Reader) ----------------------------------
  function formatDate(iso) {
    if (!iso) return "";
    var d = new Date(iso);
    if (isNaN(d.getTime())) return "";
    try {
      return new Intl.DateTimeFormat(document.documentElement.lang || "en", { month: "short", day: "numeric", year: "numeric" }).format(d);
    } catch (e) {
      return iso.slice(0, 10);
    }
  }

  function buildViewUI() {
    var v = {};
    var allId = id("view-all");
    var passId = id("view-passages");
    v.passagesCount = el("span", { class: "rv-tab-count", hidden: "" });

    v.tabAll = el("button", {
      type: "button", role: "tab", class: "rv-nav-tab", id: id("vtab"),
      "aria-selected": "true", "aria-controls": allId,
      onclick: function () { viewSubTabChosen = true; showViewSubTab("all"); },
    }, [el("span", {}, [S.viewTabAll])]);

    v.tabPassages = el("button", {
      type: "button", role: "tab", class: "rv-nav-tab", id: id("vtab"),
      "aria-selected": "false", "aria-controls": passId, tabindex: "-1",
      onclick: function () { viewSubTabChosen = true; showViewSubTab("passages"); },
    }, [el("span", {}, [S.viewTabPassages]), v.passagesCount]);

    var tabs = el("div", { class: "rv-tabs rv-panel-tabs rv-panel-tabs-2", role: "tablist", "aria-label": S.modeView }, [v.tabAll, v.tabPassages]);
    tabs.addEventListener("keydown", function (ev) {
      if (["ArrowLeft", "ArrowRight", "Home", "End"].indexOf(ev.key) === -1) return;
      ev.preventDefault();
      var next = (ev.key === "ArrowRight" || ev.key === "End") ? "passages" : "all";
      viewSubTabChosen = true;
      showViewSubTab(next);
      (next === "passages" ? v.tabPassages : v.tabAll).focus();
    });

    v.nav = el("div", { class: "rv-panel-nav" }, [tabs]);
    v.filterBar = el("div", { class: "rv-filter-bar", hidden: "" });

    v.allList = el("div", { class: "rv-all-list-host" });
    v.allScope = sectionFilter(v.allList, ".rv-review-note[data-rv-block-id]", false);
    v.allPane = el("div", { id: allId, role: "tabpanel", class: "rv-view", "aria-labelledby": v.tabAll.id }, v.allScope.nodes());

    v.passagesCards = el("div", { class: "rv-cards" });
    v.passagesScope = sectionFilter(v.passagesCards, ".rv-thread-card[data-rv-block-id]", true);
    v.passagesEmpty = el("div", { class: "rv-passages-empty-host" });
    v.passagesPane = el("div", { id: passId, role: "tabpanel", class: "rv-view", "aria-labelledby": v.tabPassages.id, hidden: "" },
      v.passagesScope.nodes([v.passagesEmpty]));

    v.body = el("div", { class: "rv-panel-body" }, [
      v.allPane,
      v.passagesPane,
      el("p", { id: "rv-view-help", class: "rv-sr-only" }, [S.viewPassageHelp]),
    ]);

    // Intercept anchor clicks pointing to paper blocks inside rendered summaries/comments.
    v.body.addEventListener("click", function (ev) {
      var a = ev.target.closest && ev.target.closest("a[href]");
      if (!a) return;
      var href = a.getAttribute("href") || "";
      var hashIdx = href.indexOf("#");
      if (hashIdx === -1) return;
      var targetId = href.slice(hashIdx + 1);
      if (targetId && document.getElementById(targetId)) {
        var base = href.slice(0, hashIdx);
        if (!base || base === paperUrl()) {
          ev.preventDefault();
          jumpToBlock(targetId);
        }
      }
    });

    v.footSummary = el("div", { class: "rv-view-summary" });
    v.footCta = el("button", {
      type: "button",
      class: "rv-tray-quiet rv-view-write-btn",
      onclick: function () { setMode("write", true); },
    }, [S.viewWriteCta]);
    v.footGh = el("a", {
      class: "rv-tray-link",
      href: categoryUrl(),
      target: "_blank",
      rel: "noopener",
    }, [S.viewOnGitHub]);

    v.foot = el("div", { class: "rv-tray-foot rv-panel-foot rv-view-foot" }, [
      el("div", { class: "rv-view-foot-top" }, [v.footSummary, v.footGh]),
      canWrite() ? v.footCta : null,
    ]);

    v.shell = el("div", { class: "rv-view-shell" }, [v.nav, v.filterBar, v.body, v.foot]);
    return v;
  }

  function showViewSubTab(sub) {
    if (!viewUI) return;
    viewSubTab = sub;
    var isPass = sub === "passages";
    viewUI.tabAll.setAttribute("aria-selected", isPass ? "false" : "true");
    viewUI.tabPassages.setAttribute("aria-selected", isPass ? "true" : "false");
    viewUI.tabAll.tabIndex = isPass ? -1 : 0;
    viewUI.tabPassages.tabIndex = isPass ? 0 : -1;
    viewUI.allPane.hidden = isPass;
    viewUI.passagesPane.hidden = !isPass;
    syncSectionVisibility();
  }

  // Shows one reviewer's reviews and passage pins, or everyone's (null).
  function setViewFilter(key) {
    viewFilter = key;
    renderViewPanel();
    if (isView()) { detachBlocks(); attachViewBlocks(); }
  }

  function renderFilterBar(list) {
    viewUI.filterBar.textContent = "";
    if (list.length <= 1) {
      viewUI.filterBar.hidden = true;
      return;
    }
    viewUI.filterBar.hidden = false;
    var allBtn = el("button", {
      type: "button",
      class: "rv-filter-pill",
      "aria-pressed": viewFilter === null ? "true" : "false",
      onclick: function () { setViewFilter(null); },
    }, [S.viewFilterAll + " (" + list.length + ")"]);
    viewUI.filterBar.appendChild(allBtn);

    list.forEach(function (r) {
      var active = viewFilter === reviewerKey(r);
      var pill = el("button", {
        type: "button",
        class: "rv-filter-pill",
        "aria-pressed": active ? "true" : "false",
        onclick: function () { setViewFilter(active ? null : reviewerKey(r)); },
      }, [
        reviewerAvatar("rv-filter-avatar", 18, r),
        el("span", {}, [reviewerName(r)]),
      ]);
      viewUI.filterBar.appendChild(pill);
    });
  }

  function renderReviewCard(r) {
    var metaBits = [];
    if (r.version) metaBits.push("v" + r.version.replace(/^v/i, ""));
    var dt = formatDate(r.updated);
    if (dt) metaBits.push(dt);

    var head = el("div", { class: "rv-review-card-head" }, [
      reviewerAvatar("rv-review-avatar", 30, r),
      el("div", { class: "rv-review-who" }, [
        authorLink("rv-review-author", r, r.url),
        metaBits.length ? el("span", { class: "rv-review-date" }, [metaBits.join(" · ")]) : null,
      ]),
      recPill(r.recommendation),
    ]);

    var children = [head];

    var assessed = assessedList(r.assessment);
    if (assessed.length) {
      children.push(el("p", { class: "rv-review-scales" }, assessed.map(function (x, i) {
        return el("span", { class: "rv-review-scale", title: assessedTerm(x) }, [
          i ? el("span", { class: "rv-review-scale-sep", "aria-hidden": "true" }, [" · "]) : null,
          el("span", { class: "rv-review-scale-k" }, [x.name + ": "]),
          el("strong", {}, [x.label]),
        ]);
      })));
    }

    if (r.editedByOther) {
      children.push(el("p", { class: "rv-review-edited" }, [icon(ICON_EDIT), S.editedByOther]));
    }

    if (r.coi && r.coiText) {
      children.push(el("p", { class: "rv-review-coi" }, [
        el("strong", {}, [S.coiLabel + ": "]),
        r.coiText,
      ]));
    }

    if (r.hasBody) {
      if (r.summary) {
        var mdBox = el("div", { class: "rv-review-body markdown-body" });
        renderMarkdown(mdBox, r.summary);
        children.push(mdBox);
      }
      if (r.comments.length) {
        var notesList = el("div", { class: "rv-review-notes" });
        r.comments.forEach(function (c) {
          var noteBody = el("div", { class: "rv-note-body markdown-body" });
          renderMarkdown(noteBody, c.body);
          var note = el("div", { class: "rv-review-note", "data-rv-block-id": c.blockId }, [passageJump(c), quoteBlock(c.quote, c.blockId), noteBody]);
          highlightOnHover(note, c.blockId);
          notesList.appendChild(note);
        });
        children.push(notesList);
      }
    } else {
      children.push(el("p", { class: "rv-review-fallback" }, [S.viewNoBody]));
    }

    if (r.url) {
      var footParts = [];
      if (r.replies > 0) footParts.push(el("span", { class: "rv-review-replies" }, [fill(S.viewReplies, { n: r.replies })]));
      footParts.push(discussionLink(r));
      children.push(el("div", { class: "rv-review-card-foot" }, footParts));
    }

    return el("article", { class: "rv-review-card" }, children);
  }

  function renderHiddenList(hidden) {
    var items = hidden.map(function (h) {
      var head = el("div", { class: "rv-hidden-head" }, [
        reviewerAvatar("rv-thread-avatar", 20, h),
        el("span", { class: "rv-hidden-who" }, [reviewerName(h)]),
        el("span", { class: "rv-hidden-reason", "data-reason": h.reason }, [hiddenReasonLabel(h.reason)]),
      ]);
      var children = [head];
      if (h.note) {
        var note = el("div", { class: "rv-hidden-note markdown-body" });
        renderMarkdown(note, h.note);
        children.push(note);
      }
      if (h.reason === "spam") {
        children.push(el("p", { class: "rv-review-fallback" }, [S.hiddenSpam]));
      } else if (h.body) {
        // Built only when opened: a hidden review is not shown until asked for.
        var details = el("details", { class: "rv-hidden-details" }, [el("summary", {}, [S.hiddenShow])]);
        details.addEventListener("toggle", function () {
          if (!details.open || details.dataset.built) return;
          details.dataset.built = "1";
          var parsed = parseBody(h.body);
          var box = el("div", { class: "rv-review-body markdown-body" });
          renderMarkdown(box, parsed.text);
          details.appendChild(box);
          (parsed.comments || []).forEach(function (c) {
            var nb = el("div", { class: "rv-note-body markdown-body" });
            renderMarkdown(nb, c.body);
            details.appendChild(el("div", { class: "rv-review-note" }, [
              el("span", { class: "rv-card-label" }, ["¶ " + c.label]),
              nb,
            ]));
          });
        });
        children.push(details);
      }
      if (h.url) {
        children.push(el("div", { class: "rv-review-card-foot" }, [discussionLink(h)]));
      }
      return el("article", { class: "rv-review-card rv-hidden-item", "data-reason": h.reason }, children);
    });
    return el("section", { class: "rv-hidden-list", "aria-label": S.hiddenTitle }, [
      el("p", { class: "rv-hidden-title" }, [S.hiddenTitle + " (" + hidden.length + ")"]),
    ].concat(items));
  }

  function renderPassageThreadCard(g) {
    var countLabel = el("span", { class: "rv-thread-count" }, [fill(S.commentCount, { n: g.items.length })]);

    var itemsList = el("div", { class: "rv-thread-list" }, g.items.map(function (it) {
      var body = el("div", { class: "rv-note-body markdown-body" });
      renderMarkdown(body, it.body);
      return el("div", { class: "rv-thread-item" }, [
        el("div", { class: "rv-thread-item-head" }, [
          reviewerAvatar("rv-thread-avatar", 20, it.review),
          authorLink("rv-thread-author", it.review, it.review.url),
          recPill(it.review.recommendation, true),
        ]),
        body,
      ]);
    }));

    var card = el("article", { class: "rv-card rv-thread-card", "data-rv-block-id": g.blockId }, [
      el("div", { class: "rv-card-head" }, [passageJump(g), countLabel]),
      quoteBlock(g.quote, g.blockId),
      itemsList,
    ]);
    highlightOnHover(card, g.blockId);
    return card;
  }

  function renderViewPanel() {
    if (!viewUI) return;
    var list = (reviews && reviews.reviewers) || [];
    if (viewFilter && !list.some(function (r) { return reviewerKey(r) === viewFilter; })) {
      viewFilter = null;
    }
    renderFilterBar(list);

    var filtered = viewFilter
      ? list.filter(function (r) { return reviewerKey(r) === viewFilter; })
      : list;
    var passages = groupedPassages(viewFilter);

    setText(viewUI.passagesCount, passages.length ? String(passages.length) : "");
    viewUI.passagesCount.hidden = !passages.length;
    if (!viewSubTabChosen) {
      showViewSubTab(passages.length ? "passages" : "all");
    }

    // Pane 1: All reviews
    viewUI.allList.textContent = "";
    if (reviewsLoading && !list.length) {
      viewUI.allList.appendChild(emptyState(null, null, S.viewLoading));
    } else if (!filtered.length) {
      viewUI.allList.appendChild(emptyState(ICON_DOC, S.viewEmptyTitle, S.viewEmptyBody,
        canWrite() && S.viewEmptyAction, function () { setMode("write", true); }));
    } else {
      var listWrap = el("div", { class: "rv-review-list" });
      filtered.forEach(function (r) { listWrap.appendChild(renderReviewCard(r)); });
      viewUI.allList.appendChild(listWrap);
    }

    // Hidden reviews: collapsed, at the end, never counted.
    var hidden = (reviews && reviews.hidden) || [];
    if (hidden.length && !viewFilter) viewUI.allList.appendChild(renderHiddenList(hidden));

    // Pane 2: Grouped by passage
    viewUI.passagesEmpty.textContent = "";
    viewUI.passagesCards.textContent = "";
    if (!passages.length) {
      viewUI.passagesEmpty.appendChild(emptyState(ICON_COMMENT, S.viewPassagesEmptyTitle, S.viewPassagesEmptyBody,
        list.length > 0 && S.viewPassagesEmptyAction, function () { viewSubTabChosen = true; showViewSubTab("all"); }));
    } else {
      passages.forEach(function (g) { viewUI.passagesCards.appendChild(renderPassageThreadCard(g)); });
    }

    // Footer breakdown
    var recCounts = {};
    list.forEach(function (r) {
      if (r.recommendation) recCounts[r.recommendation] = (recCounts[r.recommendation] || 0) + 1;
    });
    var summaryBits = [fill(S.viewSummaryCount, { n: list.length })];
    RECS.slice().reverse().forEach(function (k) {
      if (recCounts[k]) summaryBits.push(fill(S["tally_" + k], { n: recCounts[k] }));
    });
    if (hidden.length) summaryBits.push(fill(S.hiddenCount, { n: hidden.length }));
    setText(viewUI.footSummary, summaryBits.join(" · "));

    if (canWrite()) {
      var d = form ? formValues() : readDraft();
      var hasDraft = !valuesEmpty(d) || commentsState.length > 0;
      setText(viewUI.footCta, hasDraft ? S.viewContinueCta : S.viewWriteCta);
    }
    syncSectionVisibility();
  }

  function focusPassageThread(blockId) {
    if (!viewUI) return;
    pinSectionForBlock(blockId);
    viewSubTabChosen = true;
    showViewSubTab("passages");
    var card = viewUI.passagesCards.querySelector('.rv-thread-card[data-rv-block-id="' + blockId + '"]');
    if (!card && viewFilter) {
      viewFilter = null;
      renderViewPanel();
      card = viewUI.passagesCards.querySelector('.rv-thread-card[data-rv-block-id="' + blockId + '"]');
    }
    syncSectionVisibility();
    if (card) {
      scrollToNode(card, "nearest");
      pulse(card, "rv-card-pulse", 950);
    }
  }

  // ---- Write Review Mode (Structured Comment Cards + Summary + Preview) -------
  var uid = 0;
  function id(name) { return "rv-" + name + "-" + (++uid); }

  function autoSize(ta) {
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = Math.min(260, Math.max(72, ta.scrollHeight)) + "px";
  }

  function applyLockState() {
    if (!form) return;
    var locked = !!reviewLocked;
    form.form.classList.toggle("rv-form-locked", locked);
    document.body.classList.toggle("rv-write-locked", isWrite() && locked);
    if (!submitting) {
      form.rec.disabled = locked;
      form.scales.forEach(function (g) { g.radios.forEach(function (rd) { rd.disabled = locked; }); });
      form.coi.disabled = locked;
      form.coiText.disabled = locked;
      if (form.conduct) form.conduct.disabled = locked;
      if (form.conductField) form.conductField.hidden = locked;
      updateProtectOption();
      form.text.disabled = locked;
      form.cards.querySelectorAll("textarea.rv-card-input").forEach(function (ta) {
        ta.disabled = locked;
      });
      form.cards.querySelectorAll("button.rv-card-remove").forEach(function (btn) {
        btn.hidden = locked;
        btn.disabled = locked;
      });
    }
    if (locked && form.undoBar) {
      lastRemoved = null;
      form.undoBar.hidden = true;
    }
  }

  function renderWriteSubhead() {
    if (!form) return;
    form.subhead.textContent = "";
    var a = getAuth();
    var lead = a
      ? avatar("rv-write-avatar", 24)
      : el("span", { class: "rv-write-avatar-icon", "aria-hidden": "true" }, [icon(ICON_DOC)]);
    form.subhead.appendChild(lead);
    form.subhead.appendChild(form.mergeBadge);
    form.subhead.appendChild(form.statusEl);
    form.subhead.appendChild(form.editBtn);
    if (a) {
      form.subhead.appendChild(el("button", {
        type: "button",
        class: "rv-write-signout",
        onclick: signOut,
      }, [S.signOut]));
    }
  }

  function buildForm() {
    var f = {};

    // Compact write-mode status strip (avatar + merge badge + status + Edit + Sign out)
    f.mergeBadge = el("span", { class: "rv-merge-badge", "aria-hidden": "true", hidden: "" }, [icon(ICON_SUBMITTED)]);
    f.statusEl = el("span", { class: "rv-panel-status", "aria-live": "polite" });
    f.editBtn = el("button", {
      type: "button",
      class: "rv-write-edit",
      hidden: "",
      onclick: function () {
        reviewLocked = false;
        applyLockState();
        updateStatus();
        if (panelTab === "comments") {
          var firstTa = form.cards.querySelector(".rv-card:not([hidden]) textarea.rv-card-input")
            || form.cards.querySelector("textarea.rv-card-input");
          if (firstTa) firstTa.focus({ preventScroll: true });
        } else if (panelTab === "summary") {
          form.text.focus({ preventScroll: true });
        }
      },
    }, [icon(ICON_EDIT), el("span", {}, [S.editReview])]);
    f.subhead = el("div", { class: "rv-write-subhead" });

    // Top view switcher (segmented tabs)
    var commentsPaneId = id("pane-comments");
    var summaryPaneId = id("pane-summary");
    var previewPaneId = id("pane-preview");

    f.tabCommentsCount = el("span", { class: "rv-tab-count", hidden: "" });
    f.tabSummaryDot = el("span", { class: "rv-tab-dot", "aria-hidden": "true", hidden: "" });

    f.tabComments = el("button", {
      type: "button", role: "tab", class: "rv-nav-tab", id: id("tab"),
      "aria-selected": "true", "aria-controls": commentsPaneId,
      onclick: function () { showView("comments"); },
    }, [el("span", {}, [S.tabComments]), f.tabCommentsCount]);

    f.tabSummary = el("button", {
      type: "button", role: "tab", class: "rv-nav-tab", id: id("tab"),
      "aria-selected": "false", "aria-controls": summaryPaneId, tabindex: "-1",
      onclick: function () { showView("summary"); },
    }, [el("span", {}, [S.tabSummary]), f.tabSummaryDot]);

    f.tabPreview = el("button", {
      type: "button", role: "tab", class: "rv-nav-tab", id: id("tab"),
      "aria-selected": "false", "aria-controls": previewPaneId, tabindex: "-1",
      onclick: function () { showView("preview"); },
    }, [el("span", {}, [S.tabPreview])]);

    var navTabs = [f.tabComments, f.tabSummary, f.tabPreview];
    var navOrder = ["comments", "summary", "preview"];
    var nav = el("div", { class: "rv-panel-nav" }, [
      el("div", { class: "rv-tabs rv-panel-tabs", role: "tablist", "aria-label": S.modeWrite }, navTabs),
    ]);
    nav.addEventListener("keydown", function (ev) {
      var idx = navTabs.indexOf(document.activeElement);
      if (idx === -1) return;
      var next = idx;
      if (ev.key === "ArrowRight") next = (idx + 1) % navTabs.length;
      else if (ev.key === "ArrowLeft") next = (idx + navTabs.length - 1) % navTabs.length;
      else if (ev.key === "Home") next = 0;
      else if (ev.key === "End") next = navTabs.length - 1;
      else return;
      ev.preventDefault();
      showView(navOrder[next]);
      navTabs[next].focus();
    });

    // View 1: Per-paragraph comment cards (scoped to current section by default)
    f.undoBar = el("div", { class: "rv-undo", role: "status", hidden: "" });
    f.emptyState = emptyState(ICON_COMMENT, S.commentsEmptyTitle, S.commentsEmptyBody,
      S.commentsEmptyAction, function () { showView("summary"); form.rec.focus(); });
    f.cards = el("div", { class: "rv-cards" });
    f.scope = sectionFilter(f.cards, ".rv-card[data-rv-block-id]", true);
    f.commentsPanel = el("div", {
      id: commentsPaneId, role: "tabpanel", class: "rv-view",
      "aria-labelledby": f.tabComments.id,
    }, f.scope.nodes([f.undoBar, f.emptyState]));

    // View 2: Overall summary, request to the authors & competing interests
    var recId = id("rec");
    var recHintId = id("rec-hint");
    f.rec = el("select", { id: recId, class: "form-select rv-select", required: "", "aria-describedby": recHintId }, [el("option", { value: "" }, [S.recChoose])].concat(
      RECS.map(function (r) { return el("option", { value: r }, [S["rec_" + r]]); })));
    f.recErr = el("p", { id: id("err"), class: "rv-field-error", hidden: "" });
    var recField = el("div", { class: "rv-field" }, [
      el("label", { for: recId, class: "rv-field-label" }, [S.recommendation]),
      el("p", { id: recHintId, class: "rv-field-hint" }, [S.recHint]),
      f.rec, f.recErr,
    ]);

    // Assessment scales: one radio group each, "Not assessed" last.
    f.scales = scales().map(buildScaleField);
    var scalesField = f.scales.length
      ? el("div", { class: "rv-field rv-scales" }, [
          el("p", { class: "rv-field-label" }, [S.scalesTitle]),
          el("p", { class: "rv-field-hint" }, [S.scalesHint]),
        ].concat(f.scales.map(function (g) { return g.node; })))
      : null;

    var coiId = id("coi"), coiTextId = id("coi-text"), coiHintId = id("hint");
    f.coi = el("input", { type: "checkbox", id: coiId, "aria-controls": coiTextId });
    f.coiText = el("textarea", { id: coiTextId, class: "form-control", rows: "2", "aria-describedby": coiHintId });
    f.coiErr = el("p", { id: id("err"), class: "rv-field-error", hidden: "" });
    f.coiWrap = el("div", { class: "rv-coi-detail", hidden: "" }, [
      el("label", { for: coiTextId, class: "rv-field-label" }, [S.coiLabel]),
      el("p", { id: coiHintId, class: "rv-field-hint" }, [S.coiHint]),
      f.coiText, f.coiErr,
    ]);
    var coiField = el("div", { class: "rv-field rv-coi" }, [
      el("label", { for: coiId, class: "rv-check" }, [f.coi, el("span", {}, [S.coiCheck])]),
      f.coiWrap,
    ]);

    // Protected identity: offered only when the repository allows it.
    var protId = id("protect"), protHintId = id("hint");
    f.protect = el("input", { type: "checkbox", id: protId, "aria-describedby": protHintId });
    f.protectAge = el("li", { hidden: "" });
    f.protectFixed = el("p", { class: "rv-field-hint", hidden: "" }, [S.protectedFixed]);
    f.protectField = el("div", { class: "rv-field rv-protect", hidden: "" }, [
      el("label", { for: protId, class: "rv-check" }, [f.protect, el("span", {}, [S.protectedCheck])]),
      el("div", { id: protHintId, class: "rv-protect-detail" }, [
        el("p", { class: "rv-field-hint" }, [S.protectedHow]),
        el("ul", { class: "rv-protect-points" }, [
          el("li", {}, [S.protectedVerified]),
          f.protectAge,
          el("li", {}, [S.protectedOnePerPaper]),
          el("li", {}, [S.protectedOperator]),
          el("li", {}, [S.protectedEditHere]),
        ]),
      ]),
      f.protectFixed,
    ]);

    var textId = id("text"), hintId = id("hint");
    f.text = el("textarea", {
      id: textId, class: "form-control rv-text", rows: "8",
      "aria-describedby": hintId, placeholder: S.placeholder,
    });
    f.textErr = el("p", { id: id("err"), class: "rv-field-error", hidden: "" });
    var summaryField = el("div", { class: "rv-field rv-field-grow" }, [
      el("label", { for: textId, class: "rv-field-label" }, [S.reviewLabel]),
      f.text,
      el("p", { id: hintId, class: "rv-field-hint" }, [S.reviewHint]),
      f.textErr,
    ]);

    f.summaryPanel = el("div", {
      id: summaryPaneId, role: "tabpanel", class: "rv-view",
      "aria-labelledby": f.tabSummary.id, hidden: "",
    }, [recField, scalesField, coiField, f.protectField, summaryField]);

    // View 3: Full compiled preview
    f.previewMeta = el("div", { class: "rv-preview-meta" });
    f.preview = el("div", { class: "rv-preview markdown-body" });
    f.preview.addEventListener("click", function (ev) {
      var a = ev.target.closest && ev.target.closest("a[href]");
      if (!a) return;
      var href = a.getAttribute("href") || "";
      var hashIdx = href.indexOf("#");
      if (hashIdx === -1) return;
      var targetId = href.slice(hashIdx + 1);
      if (targetId && document.getElementById(targetId)) {
        var base = href.slice(0, hashIdx);
        if (!base || base === paperUrl()) {
          ev.preventDefault();
          jumpToBlock(targetId);
        }
      }
    });
    f.previewPanel = el("div", {
      id: previewPaneId, role: "tabpanel", class: "rv-view",
      "aria-labelledby": f.tabPreview.id, tabindex: "0", hidden: "",
    }, [f.previewMeta, f.preview]);

    f.authAlert = el("p", { class: "rv-error", role: "alert", hidden: "" });
    f.announce = el("p", { class: "rv-sr-only", "aria-live": "polite" });
    f.body = el("div", { class: "rv-panel-body" }, [
      f.authAlert,
      f.commentsPanel,
      f.summaryPanel,
      f.previewPanel,
      el("p", { id: "rv-ref-help", class: "rv-sr-only" }, [S.refHelp]),
      f.announce,
    ]);

    f.count = el("span", { class: "rv-count" });
    f.error = el("p", { class: "rv-error", role: "alert", hidden: "" });
    f.storage = el("p", { class: "rv-error", role: "alert", hidden: "" }, [S.noStorage]);
    if (config.conduct) {
      var conductId = id("conduct");
      var parts = String(S.conductCheck).split("{link}");
      f.conduct = el("input", { type: "checkbox", id: conductId, required: "" });
      f.conductErr = el("p", { id: id("err"), class: "rv-field-error", hidden: "" });
      f.conductField = el("div", { class: "rv-field rv-conduct" }, [
        el("label", { for: conductId, class: "rv-check" }, [f.conduct, el("span", {}, [
          parts[0],
          el("a", { href: config.conduct, target: "_blank", rel: "noopener" }, [S.conductLink]),
          parts.length > 1 ? parts[1] : "",
        ])]),
        f.conductErr,
      ]);
    }
    f.submit = el("button", { type: "submit", class: "rv-tray-submit" }, [icon(ICON_GITHUB), el("span", {}, [S.submit])]);
    f.signInBtn = el("a", {
      class: "rv-tray-submit",
      href: "#",
      role: "button",
      hidden: "",
      onclick: signIn,
    }, [icon(ICON_GITHUB), el("span", {}, [S.signInSubmit])]);
    f.viewGhBtn = el("a", {
      class: "rv-tray-submit rv-foot-view-gh",
      href: "#",
      target: "_blank",
      rel: "noopener",
    }, [icon(ICON_GITHUB), el("span", {}, [S.viewOnGitHub])]);
    f.doneBtn = el("button", {
      type: "button",
      class: "rv-tray-quiet rv-foot-done",
      onclick: function () { setMode("hidden"); },
    }, [S.done]);
    f.submittedActions = el("div", { class: "rv-foot-actions-row", hidden: "" }, [f.viewGhBtn, f.doneBtn]);
    f.discard = el("button", { type: "button", class: "rv-tray-link", onclick: discardDraft }, [S.discard]);

    var foot = el("div", { class: "rv-tray-foot rv-panel-foot" }, [
      el("div", { class: "rv-foot-stats" }, [f.count]),
      f.error,
      f.conductField || null,
      f.submit,
      f.signInBtn,
      f.submittedActions,
      el("div", { class: "rv-tray-note" }, [f.submitNote = el("span", {}, [fill(S.submitNote, { repo: repoName() })]), f.discard]),
      f.storage,
    ]);

    f.form = el("form", { class: "rv-form", novalidate: "", "aria-label": S.modeWrite }, [f.subhead, nav, f.body, foot]);

    f.form.addEventListener("submit", submitReview);
    f.form.addEventListener("input", function (ev) {
      clearFieldError(ev.target);
      if (f.error && !f.error.hidden) f.error.hidden = true;
      updateCoi();
      updateStatus();
      queueSave();
    });
    f.form.addEventListener("change", function (ev) {
      clearFieldError(ev.target);
      updateCoi();
      updateStatus();
      queueSave();
    });
    f.text.addEventListener("blur", flushDraft);
    return f;
  }

  function buildScaleField(sc) {
    var name = id("scale");
    var qId = id("hint"), meansId = id("hint");
    var means = el("p", { id: meansId, class: "rv-scale-means", "aria-live": "polite" });
    var opts = sc.terms.map(function (t) { return { value: t.key, label: t.label, means: t.means || "" }; })
      .concat([{ value: "", label: S.scaleNotAssessed, means: "" }]);
    var radios = [];
    var choices = opts.map(function (o) {
      var rd = el("input", { type: "radio", name: name, value: o.value, class: "rv-scale-input" });
      radios.push(rd);
      return el("label", { class: "rv-scale-option" + (o.value ? "" : " rv-scale-none"), title: o.means || null }, [
        rd, el("span", { class: "rv-scale-term" }, [o.label]),
      ]);
    });
    var node = el("fieldset", { class: "rv-scale", "data-scale": sc.id, "aria-describedby": (sc.question ? qId + " " : "") + meansId }, [
      el("legend", { class: "rv-scale-label" }, [sc.label]),
      sc.question ? el("p", { id: qId, class: "rv-scale-question" }, [sc.question]) : null,
      el("div", { class: "rv-scale-options" }, choices),
      means,
    ]);
    var g = { id: sc.id, node: node, radios: radios, means: means, opts: opts };
    node.addEventListener("change", function () { showScaleMeans(g); });
    return g;
  }

  function scaleValue(g) {
    var on = g.radios.filter(function (rd) { return rd.checked; })[0];
    return on ? on.value : "";
  }

  function showScaleMeans(g) {
    var v = scaleValue(g);
    var o = g.opts.filter(function (x) { return x.value === v; })[0];
    setText(g.means, v && o ? o.means : "");
    g.means.hidden = !(v && o && o.means);
  }

  function updateAuthNotice() {
    if (!form) return;
    form.authAlert.textContent = "";
    if (signInError) {
      form.authAlert.textContent = signInMessage(signInError);
      form.authAlert.hidden = false;
      signInError = null;
    } else if (authLost) {
      form.authAlert.textContent = S.signInAgain;
      form.authAlert.hidden = false;
    } else if (!signedIn() && !canSignIn()) {
      form.authAlert.textContent = S.noService;
      form.authAlert.hidden = false;
    } else if (signedIn() && ownPaper) {
      form.authAlert.textContent = fill(S.errOwnPaper, { repo: repoName() });
      form.authAlert.hidden = false;
    } else {
      form.authAlert.hidden = true;
    }
  }

  function updateStatus() {
    if (!form) return;
    var d = readDraft();
    var disc = myDiscussion(d);
    var v = formValues();
    var isAuthed = signedIn();
    var commentCount = commentsState.length;
    var filledComments = nonEmptyComments(v).length;

    var s;
    if (!isAuthed) {
      s = valuesEmpty(v) && !commentCount ? S.statusSignedOut : S.statusDraftSignedOut;
    } else if (conflict) {
      s = S.statusConflict;
    } else if (searching && !disc) {
      s = S.statusSearching;
    } else if (disc) {
      s = fill(sameValues(v, d.posted) ? S.statusSubmitted : S.statusUnsaved, { n: disc.number });
    } else {
      s = valuesEmpty(v) && !commentCount ? S.statusNew : S.statusDraft;
    }
    setText(form.statusEl, s);

    setText(form.tabCommentsCount, commentCount ? String(commentCount) : "");
    form.tabCommentsCount.hidden = !commentCount;
    form.tabSummaryDot.hidden = !v.rec;

    var chars = reviewCharCount(v);
    var min = MIN_LENGTH;
    var parts = [];
    if (filledComments > 0) parts.push(fill(S.commentCount, { n: filledComments }));
    parts.push(fill(S.count, { n: chars }));
    if (chars < min) parts.push(fill(S.minHint, { min: min }));
    setText(form.count, parts.join(" · "));
    form.count.classList.toggle("rv-count-short", chars < min);

    if (!submitting) {
      var showLockedActions = isAuthed && reviewLocked && !!disc;
      form.mergeBadge.hidden = !showLockedActions;
      form.editBtn.hidden = !showLockedActions;
      if (showLockedActions) {
        form.submit.hidden = true;
        form.signInBtn.hidden = true;
        form.submittedActions.hidden = false;
        form.viewGhBtn.setAttribute("href", disc.url || categoryUrl());
      } else if (isAuthed) {
        form.submittedActions.hidden = true;
        form.submit.hidden = false;
        form.signInBtn.hidden = true;
        setText(form.submit.lastChild, disc ? fill(S.update, { n: disc.number }) : S.submit);
        form.submit.disabled = (searching && !disc) || ownPaper;
      } else {
        form.submittedActions.hidden = true;
        form.submit.hidden = true;
        form.signInBtn.hidden = !canSignIn();
      }
    }

    updateProtectOption();
    setText(form.submitNote, fill(isProtected(v, disc) ? S.submitNoteProtected : S.submitNote, { repo: repoName() }));

    var revert = isAuthed && disc && d.posted;
    setText(form.discard, revert ? S.discardChanges : S.discard);
    form.discard.hidden = reviewLocked || (revert ? sameValues(v, d.posted) : (valuesEmpty(v) && commentCount === 0));
    updateModeCounts();
  }

  // Protected or named is chosen once: after posting, the review keeps its kind.
  function isProtected(values, disc) { return disc ? !!disc.protected : !!(values && values.protected); }
  function canProtect() { return !!(config.service && window.fetch && paper().file); }
  function protectAllowed() { return !!(reviewPolicy && reviewPolicy.protected && reviewPolicy.protected.allow); }

  function updateProtectOption() {
    if (!form) return;
    var disc = myDiscussion();
    if (disc) form.protect.checked = !!disc.protected;
    form.protectField.hidden = !canProtect() || !(protectAllowed() || form.protect.checked);
    form.protect.disabled = !!disc || reviewLocked || submitting;
    form.protectFixed.hidden = !disc;
    var days = protectAllowed() ? Number(reviewPolicy.protected.minAccountAgeDays) || 0 : 0;
    form.protectAge.hidden = !days;
    setText(form.protectAge, fill(S.protectedAge, { days: days }));
  }

  function showView(view) {
    if (!form) return;
    panelTab = view;
    var map = {
      comments: [form.tabComments, form.commentsPanel],
      summary: [form.tabSummary, form.summaryPanel],
      preview: [form.tabPreview, form.previewPanel],
    };
    ["comments", "summary", "preview"].forEach(function (k) {
      var active = k === view;
      map[k][0].setAttribute("aria-selected", active ? "true" : "false");
      map[k][0].tabIndex = active ? 0 : -1;
      map[k][1].hidden = !active;
    });
    if (view === "preview") renderPreview();
    if (view === "comments") {
      syncSectionVisibility();
      form.cards.querySelectorAll("textarea.rv-card-input").forEach(autoSize);
    }
  }

  function renderUndoBar() {
    if (!form) return;
    form.undoBar.textContent = "";
    if (!lastRemoved) {
      form.undoBar.hidden = true;
      return;
    }
    var item = lastRemoved;
    form.undoBar.appendChild(el("span", {}, [fill(S.commentRemoved, { label: item.comment.label })]));
    form.undoBar.appendChild(el("button", {
      type: "button",
      class: "rv-undo-btn",
      onclick: function () {
        commentsState.splice(Math.min(item.index, commentsState.length), 0, item.comment);
        commentsState = sortByDocument(commentsState);
        lastRemoved = null;
        renderCards(item.comment.id);
        if (isWrite()) updateWriteBlockMarkers();
        updateStatus();
        queueSave();
      },
    }, [S.commentUndo]));
    form.undoBar.hidden = false;
  }

  function buildCardElement(c) {
    var ta = el("textarea", {
      class: "form-control rv-card-input",
      rows: "2",
      placeholder: S.commentPlaceholder,
      "aria-label": c.label,
    });
    ta.value = c.body || "";
    ta.addEventListener("input", function () {
      c.body = ta.value;
      autoSize(ta);
      if (isWrite()) updateWriteBlockMarkers();
      updateStatus();
      queueSave();
    });
    ta.addEventListener("blur", flushDraft);

    var removeBtn = el("button", {
      type: "button",
      class: "rv-card-remove",
      title: fill(S.commentRemove, { label: c.label }),
      "aria-label": fill(S.commentRemove, { label: c.label }),
      onclick: function () { removeComment(c.id); },
    }, [icon(ICON_TRASH)]);

    var card = el("article", {
      class: "rv-card",
      "data-rv-comment-id": c.id,
      "data-rv-block-id": c.blockId,
    }, [
      el("div", { class: "rv-card-head" }, [passageJump(c), removeBtn]),
      quoteBlock(c.quote, c.blockId),
      ta,
    ]);

    card.addEventListener("mouseenter", function () { setActiveBlock(c.blockId); });
    card.addEventListener("mouseleave", function () {
      if (!card.contains(document.activeElement)) setActiveBlock(null);
    });
    card.addEventListener("focusin", function () {
      card.classList.add("rv-card-focused");
      setActiveBlock(c.blockId);
    });
    card.addEventListener("focusout", function (ev) {
      if (!card.contains(ev.relatedTarget)) {
        card.classList.remove("rv-card-focused");
        setActiveBlock(null);
        scheduleSectionSync();
      }
    });
    return card;
  }

  function renderCards(focusCommentId) {
    if (!form) return;
    form.cards.textContent = "";
    form.emptyState.hidden = commentsState.length > 0;
    renderUndoBar();
    var focusTa = null;
    commentsState.forEach(function (c) {
      var card = buildCardElement(c);
      form.cards.appendChild(card);
      var ta = card.querySelector("textarea.rv-card-input");
      autoSize(ta);
      if (focusCommentId && c.id === focusCommentId) focusTa = ta;
    });
    syncSectionVisibility();
    applyLockState();
    if (focusTa && !reviewLocked) {
      var focusCard = focusTa.closest(".rv-card");
      if (focusCard) {
        focusCard.hidden = false;
        scrollToNode(focusCard, "nearest");
        pulse(focusCard, "rv-card-pulse", 900);
      }
      focusTa.focus({ preventScroll: true });
    }
  }

  function removeComment(commentId) {
    var idx = -1;
    for (var i = 0; i < commentsState.length; i++) {
      if (commentsState[i].id === commentId) { idx = i; break; }
    }
    if (idx === -1) return;
    var removed = commentsState.splice(idx, 1)[0];
    setActiveBlock(null);
    lastRemoved = removed.body.trim() ? { comment: removed, index: idx } : null;
    renderCards();
    if (isWrite()) updateWriteBlockMarkers();
    updateStatus();
    flushDraft();
  }

  function openOrCreateComment(b) {
    var blockId = b.id;
    var label = b.getAttribute("data-rv-label") || blockId;
    var existing = commentsState.filter(function (c) { return c.blockId === blockId; })[0];
    lastRemoved = null;
    pinSectionForBlock(blockId);
    showView("comments");

    if (existing) {
      if (!existing.quote) existing.quote = blockText(b);
      syncSectionVisibility();
      var card = form.cards.querySelector('.rv-card[data-rv-comment-id="' + existing.id + '"]');
      if (card) {
        card.hidden = false;
        scrollToNode(card, "nearest");
        pulse(card, "rv-card-pulse", 900);
        if (!reviewLocked) {
          var ta = card.querySelector("textarea");
          if (ta) ta.focus({ preventScroll: true });
        }
      } else {
        renderCards(existing.id);
      }
    } else {
      if (reviewLocked) return;
      var item = {
        id: newCommentId(),
        blockId: blockId,
        label: label,
        quote: blockText(b),
        body: "",
      };
      commentsState.push(item);
      commentsState = sortByDocument(commentsState);
      renderCards(item.id);
      updateWriteBlockMarkers();
      updateStatus();
      queueSave();
    }

    form.announce.textContent = fill(S.refDone, { label: label });
    b.classList.add("rv-ref-done");
    setTimeout(function () { b.classList.remove("rv-ref-done"); }, 700);
  }

  function formValues() {
    return {
      protected: form.protect.checked,
      rec: form.rec.value,
      assess: (function () {
        var out = {};
        form.scales.forEach(function (g) { var v = scaleValue(g); if (v) out[g.id] = v; });
        return out;
      })(),
      coi: form.coi.checked,
      coiText: form.coiText.value,
      text: form.text.value,
      comments: commentsState.map(function (c) {
        return { id: c.id, blockId: c.blockId, label: c.label, quote: c.quote, body: c.body };
      }),
    };
  }

  function setValue(input, v) {
    if (input.value !== v) input.value = v;
  }

  function fillForm(d) {
    form.protect.checked = isProtected(d, myDiscussion(d));
    setValue(form.rec, recOf(d.rec));
    var choices = cleanChoices(d.assess);
    form.scales.forEach(function (g) {
      var want = choices[g.id] || "";
      g.radios.forEach(function (rd) { rd.checked = rd.value === want; });
      showScaleMeans(g);
    });
    form.coi.checked = !!d.coi;
    setValue(form.coiText, d.coiText || "");
    setValue(form.text, d.text || "");
    commentsState = sortByDocument(normalizeComments(d.comments));
    lastRemoved = null;
    var disc = myDiscussion(d);
    reviewLocked = !!(signedIn() && disc && d.posted && sameValues(d, d.posted));
    updateCoi();
    renderCards();
    applyLockState();
    if (isWrite()) updateWriteBlockMarkers();
    if (panelTab === "preview") renderPreview();
  }

  function updateCoi() {
    form.coiWrap.hidden = !form.coi.checked;
    form.coi.setAttribute("aria-expanded", form.coi.checked ? "true" : "false");
    if (form.coi.checked) form.coiText.setAttribute("required", "");
    else form.coiText.removeAttribute("required");
  }

  // ---- Compile Structured Review <-> Markdown ---------------------------------
  function compileReviewMarkdown(d) {
    var sections = [];
    var summary = String((d && d.text) || "").trim();
    if (summary) sections.push(summary);

    var comments = sortByDocument(nonEmptyComments(d));
    if (comments.length) {
      var lines = [COMMENTS_MARKER, "### Inline comments", ""];
      comments.forEach(function (c) {
        var meta = JSON.stringify({ blockId: c.blockId, label: c.label })
          .replace(/</g, "\\u003c").replace(/>/g, "\\u003e");
        var labelEsc = c.label.replace(/([\[\]])/g, "\\$1");
        var link = "[¶ " + labelEsc + "](" + paperUrl() + "#" + c.blockId + ")";
        lines.push("<!-- quarto-opr:comment " + meta + " -->");
        lines.push("> " + link);
        if (parseCodeQuote(c.quote)) {
          // Code keeps its indentation and blank lines.
          c.quote.split(/\r?\n/).forEach(function (ql) { lines.push(ql ? "> " + ql : ">"); });
        } else if (c.quote) {
          c.quote.split(/\r?\n/).forEach(function (ql) {
            if (ql.trim()) lines.push("> " + ql.trim());
          });
        }
        lines.push("");
        lines.push(c.body.trim());
        lines.push("");
      });
      sections.push(lines.join("\n").replace(/\s+$/, ""));
    }
    return sections.join("\n\n");
  }

  // ---- Safe Local Markdown Renderer (pure DOM construction) -------------------
  function safeHref(url) {
    var u = String(url || "").trim();
    if (!u) return null;
    if (/^(https?:\/\/|#|\/)/i.test(u)) return u;
    return null;
  }

  function appendInline(parent, text) {
    var re = /(\$\$[\s\S]+?\$\$|\$(?=\S)[^$\n]*?\S\$(?!\d)|`[^`]+`|\[[^\]]+\]\([^)]+\)|\*\*[^*]+\*\*|\*[^*]+\*)/g;
    var last = 0, m;
    while ((m = re.exec(text)) !== null) {
      if (m.index > last) parent.appendChild(document.createTextNode(text.slice(last, m.index)));
      var tok = m[0];
      if (tok[0] === "$") {
        mathNodes(tok).forEach(function (n) { parent.appendChild(typeof n === "string" ? document.createTextNode(n) : n); });
      } else if (tok[0] === "`") {
        parent.appendChild(el("code", {}, [tok.slice(1, -1)]));
      } else if (tok[0] === "[") {
        var lm = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(tok);
        var href = lm && safeHref(lm[2]);
        if (lm && href) {
          var lbl = lm[1].replace(/\\([\[\]])/g, "$1");
          parent.appendChild(el("a", { href: href }, [lbl]));
        } else {
          parent.appendChild(document.createTextNode(tok));
        }
      } else if (tok.slice(0, 2) === "**") {
        parent.appendChild(el("strong", {}, [tok.slice(2, -2)]));
      } else if (tok[0] === "*") {
        parent.appendChild(el("em", {}, [tok.slice(1, -1)]));
      }
      last = re.lastIndex;
    }
    if (last < text.length) parent.appendChild(document.createTextNode(text.slice(last)));
  }

  function renderMarkdown(box, md) {
    box.textContent = "";
    var cleaned = String(md || "").replace(/<!--[\s\S]*?-->/g, "").replace(/\r\n/g, "\n");
    var lines = cleaned.split("\n");
    var i = 0;
    while (i < lines.length) {
      var line = lines[i];
      if (!line.trim()) { i++; continue; }

      if (/^```/.test(line.trim())) {
        var codeLines = [];
        i++;
        while (i < lines.length && !/^```/.test(lines[i].trim())) {
          codeLines.push(lines[i]);
          i++;
        }
        i++;
        box.appendChild(el("pre", {}, [el("code", {}, [codeLines.join("\n")])]));
        continue;
      }

      var hm = /^(#{1,4})\s+(.+)$/.exec(line);
      if (hm) {
        var h = document.createElement("h" + hm[1].length);
        appendInline(h, hm[2].trim());
        box.appendChild(h);
        i++;
        continue;
      }

      if (/^>\s?/.test(line)) {
        var bq = document.createElement("blockquote");
        var qLines = [];
        while (i < lines.length && /^>\s?/.test(lines[i])) {
          qLines.push(lines[i].replace(/^>\s?/, ""));
          i++;
        }
        // Each line a paragraph (GitHub breaks lines in comments), but a fenced
        // block (quoted code) as code.
        for (var q = 0; q < qLines.length; q++) {
          var fm = /^(`{3,})/.exec(qLines[q].trim());
          if (fm) {
            var qCode = [];
            for (q++; q < qLines.length && qLines[q].trim() !== fm[1]; q++) qCode.push(qLines[q]);
            bq.appendChild(el("pre", {}, [el("code", {}, [qCode.join("\n")])]));
            continue;
          }
          if (!qLines[q].trim()) continue;
          var qp = document.createElement("p");
          appendInline(qp, qLines[q]);
          bq.appendChild(qp);
        }
        box.appendChild(bq);
        continue;
      }

      if (/^[-*+]\s+/.test(line)) {
        var ul = document.createElement("ul");
        while (i < lines.length && /^[-*+]\s+/.test(lines[i])) {
          var li = document.createElement("li");
          appendInline(li, lines[i].replace(/^[-*+]\s+/, ""));
          ul.appendChild(li);
          i++;
        }
        box.appendChild(ul);
        continue;
      }

      if (/^\d+\.\s+/.test(line)) {
        var ol = document.createElement("ol");
        while (i < lines.length && /^\d+\.\s+/.test(lines[i])) {
          var oli = document.createElement("li");
          appendInline(oli, lines[i].replace(/^\d+\.\s+/, ""));
          ol.appendChild(oli);
          i++;
        }
        box.appendChild(ol);
        continue;
      }

      var pLines = [];
      while (i < lines.length && lines[i].trim() && !/^(```|#{1,4}\s|>\s?|[-*+]\s|\d+\.\s)/.test(lines[i])) {
        pLines.push(lines[i]);
        i++;
      }
      var p = document.createElement("p");
      appendInline(p, pLines.join(" "));
      box.appendChild(p);
    }
    typesetLater(box);
  }

  // ---- Write Preview ----------------------------------------------------------
  function renderPreview() {
    var v = formValues();
    form.previewMeta.textContent = "";
    var recLabel = v.rec ? S["rec_" + v.rec] : S.previewNoRec;
    var coiSummary = v.coi ? (v.coiText.trim() || S.coiLabel) : S.previewNoCoi;
    assessedList(assessmentOf(v.assess)).forEach(function (x) {
      form.previewMeta.appendChild(el("div", { class: "rv-preview-meta-row" }, [
        el("span", { class: "rv-preview-meta-k" }, [x.name]),
        el("span", { class: "rv-preview-meta-v" }, [assessedTerm(x)]),
      ]));
    });
    form.previewMeta.appendChild(el("div", { class: "rv-preview-meta-row" }, [
      el("span", { class: "rv-preview-meta-k" }, [S.recommendation]),
      el("span", { class: "rv-preview-meta-v" + (v.rec ? "" : " rv-muted") }, [recLabel]),
    ]));
    form.previewMeta.appendChild(el("div", { class: "rv-preview-meta-row" }, [
      el("span", { class: "rv-preview-meta-k" }, [S.coiLabel]),
      el("span", { class: "rv-preview-meta-v" }, [coiSummary]),
    ]));

    var md = compileReviewMarkdown(v);
    if (md.trim()) return renderMarkdown(form.preview, md);
    form.preview.textContent = "";
    form.preview.appendChild(el("p", { class: "rv-preview-note" }, [S.previewEmpty]));
  }

  // ---- Discard, Validation & Busy State ---------------------------------------
  function discardDraft() {
    var d = readDraft();
    var disc = myDiscussion(d);
    var revert = signedIn() && disc && d.posted;
    if (!window.confirm(revert ? fill(S.discardChangesConfirm, { n: disc.number }) : S.discardConfirm)) return;
    clearTimeout(saveTimer);
    var values = revert ? d.posted : { rec: "", assess: {}, coi: false, coiText: "", text: "", comments: [] };
    writeDraft(values, revert ? { discussion: disc, posted: d.posted } : { discussion: null, posted: null });
    [form.rec, form.coiText, form.text].forEach(clearFieldError);
    form.error.hidden = true;
    fillForm(readDraft());
    showView("comments");
    updateStatus();
  }

  function fieldError(input) {
    if (input && input === form.conduct) return form.conductErr;
    return input === form.rec ? form.recErr : input === form.coiText ? form.coiErr : input === form.text ? form.textErr : null;
  }
  function setFieldError(input, msg) {
    var p = fieldError(input);
    if (!p) return;
    p.textContent = msg;
    p.hidden = false;
    input.setAttribute("aria-invalid", "true");
    var desc = (input.getAttribute("aria-describedby") || "").split(" ").filter(Boolean);
    if (desc.indexOf(p.id) === -1) desc.push(p.id);
    input.setAttribute("aria-describedby", desc.join(" "));
  }
  function clearFieldError(input) {
    var p = form && fieldError(input);
    if (!p || p.hidden) return;
    p.hidden = true;
    input.removeAttribute("aria-invalid");
    var desc = (input.getAttribute("aria-describedby") || "").split(" ").filter(function (x) { return x && x !== p.id; });
    if (desc.length) input.setAttribute("aria-describedby", desc.join(" "));
    else input.removeAttribute("aria-describedby");
  }

  function validate(d) {
    var bad = [];
    if (RECS.indexOf(d.rec) === -1) { setFieldError(form.rec, S.errRec); bad.push({ field: form.rec, tab: "summary" }); }
    if (d.coi && !d.coiText.trim()) { setFieldError(form.coiText, S.errCoi); bad.push({ field: form.coiText, tab: "summary" }); }
    var n = reviewCharCount(d);
    if (n < MIN_LENGTH) {
      var msg = fill(S.errShort, { min: MIN_LENGTH, n: n });
      form.error.textContent = msg;
      form.error.hidden = false;
      if (!commentsState.length) {
        setFieldError(form.text, msg);
        bad.push({ field: form.text, tab: "summary" });
      } else {
        var firstTa = form.cards.querySelector("textarea.rv-card-input");
        bad.push({ field: firstTa || form.text, tab: firstTa ? "comments" : "summary" });
      }
    }
    if (form.conduct && !form.conduct.checked) {
      setFieldError(form.conduct, S.errConduct);
      bad.push({ field: form.conduct, tab: null });
    }
    if (bad.length) {
      if (bad[0].tab) showView(bad[0].tab);
      if (bad[0].field) bad[0].field.focus();
    }
    return !bad.length;
  }

  function setBusy(on) {
    submitting = on;
    form.form.querySelectorAll("select, input, textarea, button").forEach(function (c) {
      if (c !== form.submit) c.disabled = on;
    });
    form.submit.disabled = on;
    if (on) {
      form.submit.setAttribute("aria-busy", "true");
      form.submit.lastChild.textContent = S.submitting;
    } else {
      form.submit.removeAttribute("aria-busy");
      updateStatus();
    }
  }

  // ---- Paper Click / Keyboard / Hover Handlers (Write + View Modes) -----------
  function refTarget(ev) {
    if ((!isWrite() && !isView()) || submitting) return null;
    var b = ev.target.closest && ev.target.closest(".rv-ref");
    if (!b) return null;
    if (ev.target.closest("a, button, input, textarea, select, label, summary")) return null;
    return b;
  }

  document.addEventListener("click", function (ev) {
    var b = refTarget(ev);
    if (!b) return;
    if (window.getSelection && String(window.getSelection()).length) return;
    if (isWrite()) openOrCreateComment(b);
    else if (isView()) focusPassageThread(b.id);
  });

  document.addEventListener("keydown", function (ev) {
    if (ev.key !== "Enter" && ev.key !== " ") return;
    var b = refTarget(ev);
    if (!b || ev.target !== b) return;
    ev.preventDefault();
    if (isWrite()) openOrCreateComment(b);
    else if (isView()) focusPassageThread(b.id);
  });

  var hoveredCard = null;
  document.addEventListener("mouseover", function (ev) {
    if (!isSidebarOpen()) return;
    var b = ev.target.closest && ev.target.closest(".rv-ref");
    var next = null;
    if (b) {
      if (isWrite() && form) next = form.cards.querySelector('.rv-card[data-rv-block-id="' + b.id + '"]');
      else if (isView() && viewUI) next = viewUI.body.querySelector('[data-rv-block-id="' + b.id + '"]');
    }
    if (next === hoveredCard) return;
    if (hoveredCard) hoveredCard.classList.remove("rv-card-hover");
    hoveredCard = next;
    if (hoveredCard) hoveredCard.classList.add("rv-card-hover");
  });

  // What a comment quotes: a figure's or table's caption (its number is the
  // label), else the passage's text.
  function blockText(b) {
    if (b.classList.contains("rv-code")) return codeQuote(b);
    var cap = floatCaption(b);
    if (cap) {
      var m = FLOAT_NUMBER_RE.exec(cap.textContent);
      var capText = nodeText(cap);
      if (m) {
        // The caption without its number: "Figure 1: Growth" quotes "Growth".
        var n = m[1].replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
        if (capText.indexOf(n) === 0) capText = capText.slice(n.length).replace(/^\s*[:.\u2014\u2013-]?\s*/, "");
      }
      return shorten(capText);
    }
    return shorten(nodeText(b));
  }

  // A node's text, with its maths as $tex$.
  function nodeText(b) {
    var c = b.cloneNode(true);
    var mathOrig = b.querySelectorAll("span.math"), mathCopy = c.querySelectorAll("span.math");
    if (mathOrig.length === mathCopy.length) {
      var items = mathItemsWithin(b);
      mathOrig.forEach(function (span, k) {
        var tex = mathTex(span, items);
        if (tex == null) return;
        var d = span.classList.contains("display") ? "$$" : "$";
        mathCopy[k].replaceWith(d + tex.replace(/\s+/g, " ").trim() + d);
      });
    }
    c.querySelectorAll("script, style, button, .anchorjs-link, .rv-badge, .rv-block-pin, .visually-hidden, .sr-only").forEach(function (x) { x.remove(); });
    return c.textContent.replace(/\s+/g, " ").trim();
  }

  // Text cut to QUOTE_LENGTH at a word, never through a formula.
  function shorten(s) {
    if (s.length <= QUOTE_LENGTH) return s;
    var limit = QUOTE_LENGTH, m;
    MATH_RE.lastIndex = 0;
    while ((m = MATH_RE.exec(s)) !== null && m.index < limit) {
      // Never cut through a formula: stop before it instead.
      if (MATH_RE.lastIndex > limit) { limit = m.index; break; }
    }
    if (limit < 1) return s.slice(0, MATH_RE.lastIndex) + "…";
    var cut = s.slice(0, limit);
    var space = cut.lastIndexOf(" ");
    return (space > limit / 2 ? cut.slice(0, space) : cut).replace(/[\s,.;:]+$/, "") + "…";
  }

  // ---- Code in quotes ---------------------------------------------------------
  // A code block is quoted as a fenced block (```r ... ```), its first
  // CODE_LINES lines, so the review on GitHub shows it as code too.
  var CODE_LINES = 12;

  function codeQuote(b) {
    var pre = b.querySelector("pre");
    if (!pre) return shorten(nodeText(b));
    var code = (pre.querySelector("code") || pre).textContent.replace(/\s+$/, "");
    var lines = code.split(/\r?\n/);
    if (lines.length > CODE_LINES) lines = lines.slice(0, CODE_LINES).concat(["…"]);
    lines = lines.map(function (l) { return l.length > QUOTE_LENGTH ? l.slice(0, QUOTE_LENGTH) + "…" : l; });
    code = lines.join("\n");
    // Pandoc puts the language as a class beside sourceCode.
    var lang = Array.prototype.filter.call(pre.classList, function (c) {
      return !/^(sourceCode|code-with-copy|cell-code|number-lines|code-overflow-\w+)$/.test(c);
    })[0] || "";
    var longest = Math.max.apply(null, (code.match(/`+/g) || [""]).map(function (t) { return t.length; }));
    var fence = new Array(Math.max(3, longest + 1) + 1).join("`");
    return fence + lang + "\n" + code + "\n" + fence;
  }

  // { lang, code } of a quote that is a fenced code block, else null.
  function parseCodeQuote(text) {
    var m = /^(`{3,})([\w.+#-]*)\n([\s\S]*)\n\1$/.exec(String(text || ""));
    return m ? { lang: m[2], code: m[3] } : null;
  }

  // ---- Existing Review Parsing & Adoption -------------------------------------
  var QUERY_SEARCH = "query($q:String!){search(type:DISCUSSION,query:$q,first:20){nodes{... on Discussion{id number url body updatedAt author{login} category{name slug}}}}}";

  function parseBody(body) {
    body = String(body || "").replace(/\r\n/g, "\n");
    var meta = null;
    var m = /<!--\s*quarto-opr\s+(\{[\s\S]*?\})\s*-->/.exec(body);
    if (m) { try { meta = JSON.parse(m[1]); } catch (e) { meta = null; } }
    var markerRe = /<!--\s*quarto-opr:review\s*-->/;
    var rm = markerRe.exec(body);
    var raw = rm ? body.slice(rm.index + rm[0].length).replace(/^\s*\n/, "").replace(/\s+$/, "") : "";

    var cmHeader = /<!--\s*quarto-opr:comments\s*-->/.exec(raw);
    if (!cmHeader) return { meta: meta, text: raw, comments: [] };

    var summaryText = raw.slice(0, cmHeader.index).replace(/\s+$/, "");
    var rest = raw.slice(cmHeader.index + cmHeader[0].length);
    var re = /<!--\s*quarto-opr:comment\s+(\{[\s\S]*?\})\s*-->/g;
    var matches = [], cm;
    while ((cm = re.exec(rest)) !== null) {
      matches.push({ json: cm[1], start: cm.index, end: re.lastIndex });
    }
    var comments = [];
    for (var k = 0; k < matches.length; k++) {
      var info = null;
      try { info = JSON.parse(matches[k].json); } catch (e) { info = null; }
      if (!info || !info.blockId) continue;
      var chunk = rest.slice(matches[k].end, k + 1 < matches.length ? matches[k + 1].start : rest.length);
      var chunkLines = chunk.replace(/^\s*\n/, "").split("\n");
      var qLines = [];
      var lineIdx = 0;
      while (lineIdx < chunkLines.length && /^>\s?/.test(chunkLines[lineIdx])) {
        qLines.push(chunkLines[lineIdx].replace(/^>\s?/, ""));
        lineIdx++;
      }
      var asCode = qLines.slice(1).join("\n").replace(/\s+$/, "");
      var quote = parseCodeQuote(asCode) ? asCode : qLines.slice(1).join(" ").trim();
      if (!quote) {
        var domBlock = document.getElementById(info.blockId);
        if (domBlock) quote = blockText(domBlock);
      }
      var commentBody = chunkLines.slice(lineIdx).join("\n").trim();
      comments.push({
        id: newCommentId(),
        blockId: String(info.blockId),
        label: String(info.label || info.blockId),
        quote: quote,
        body: commentBody,
      });
    }
    return { meta: meta, text: summaryText, comments: comments };
  }

  function isThisPaper(meta) {
    if (!meta) return false;
    return paper().file ? meta.file === paper().file : meta.url === paperUrl();
  }

  // The reader's earlier review: a named one (GitHub search, their token) or a
  // protected one (the service, which alone can tell which is theirs).
  function findExisting() {
    var login = myLogin();
    if (!login || searchedFor === login || searching) return;
    searchedFor = login;
    searching = true;
    updateStatus();
    updateBanner();
    var want = category().toLowerCase();
    function quiet(e) {
      if (e && e.signin) throw e;
      if (window.console) console.warn("quarto-opr: could not look for an earlier review", e);
      return null;
    }
    var named = gql(QUERY_SEARCH, { q: "repo:" + repoName() + " author:" + login })
      .then(function (res) {
        var remembered = myDiscussion();
        return ((res.search && res.search.nodes) || []).filter(function (n) {
          if (!n || !n.id || !n.author || n.author.login.toLowerCase() !== login.toLowerCase()) return false;
          var c = n.category || {};
          if (String(c.name || "").toLowerCase() !== want && String(c.slug || "").toLowerCase() !== want) return false;
          return isThisPaper(parseBody(n.body).meta);
        }).sort(function (a, b) {
          if (remembered) return (b.id === remembered.id) - (a.id === remembered.id) || b.number - a.number;
          return b.number - a.number;
        })[0] || null;
      })
      .catch(quiet);
    var prot = canProtect() ? protectedRequest("GET").catch(quiet) : Promise.resolve(null);
    Promise.all([named, prot])
      .then(function (res) {
        var n = res[0], p = res[1];
        searching = false;
        if (n && p) {
          // Both (the index counts only the latest): the one this browser posted, else the latest.
          var remembered = myDiscussion();
          if (remembered) n = remembered.protected ? null : n;
          else if (Date.parse(p.updated || 0) > Date.parse(n.updatedAt || 0)) n = null;
          if (n) p = null;
        }
        if (p) adopt({ id: p.id, number: p.number, url: p.url, body: p.body, updatedAt: p.updated, author: { login: login } }, p.code);
        else if (n) adopt(n);
        updateStatus();
        updateBanner();
      })
      .catch(function (e) {
        searching = false;
        updateStatus();
        updateBanner();
        if (e && e.signin) return lostAuth();
      });
  }

  // Anyone who can write to the repository is one of the paper's authors, and
  // may not review it. The service refuses them too; this tells them up front.
  var WRITE_PERMISSIONS = ["ADMIN", "MAINTAIN", "WRITE"];
  var QUERY_PERMISSION = "query($o:String!,$n:String!){repository(owner:$o,name:$n){viewerPermission}}";

  function checkOwnPaper() {
    var login = myLogin();
    if (!login || ownCheckedFor === login) return;
    ownCheckedFor = login;
    ownPaper = false;
    var parts = repoName().split("/");
    gql(QUERY_PERMISSION, { o: parts[0], n: parts[1] })
      .then(function (res) {
        if (myLogin() !== login) return;
        ownPaper = WRITE_PERMISSIONS.indexOf(res.repository && res.repository.viewerPermission) !== -1;
        // An earlier named review of theirs, added to the list on this page only.
        if (ownPaper && reviews) {
          var me = "@" + login.toLowerCase();
          var rest = reviews.reviewers.filter(function (r) { return reviewerKey(r) !== me; });
          if (rest.length !== reviews.reviewers.length) {
            setReviews({ count: Math.max(0, reviews.count - (reviews.reviewers.length - rest.length)), reviewers: rest, hidden: reviews.hidden });
          }
        }
        updateAuthNotice();
        updateStatus();
      })
      .catch(function (e) {
        ownCheckedFor = null;
        if (e && e.signin) return lostAuth();
        if (window.console) console.warn("quarto-opr: could not check repository access", e);
      });
  }

  function adopt(n, code) {
    var parsed = parseBody(n.body);
    var meta = parsed.meta || {};
    var prot = typeof code === "string" && !!code;
    var posted = {
      protected: prot,
      rec: recOf(meta.recommendation),
      assess: choicesOf(meta.assessment),
      coi: !!meta.coi,
      coiText: meta.coiText || "",
      text: parsed.text,
      comments: parsed.comments || [],
    };
    var disc = { id: n.id, number: n.number, url: n.url, login: n.author.login,
      updated: n.updatedAt || "", version: meta.version || "" };
    if (prot) { disc.protected = true; disc.code = code; }
    var d = readDraft();
    var mine = myDiscussion(d);
    // A draft tied to no review of theirs, unlike the posted one: never merge
    // it silently, or Submit would overwrite the posted review. Ask instead.
    if (!mine && !valuesEmpty(d) && !sameValues(d, posted)) {
      conflict = { disc: disc, posted: posted };
      reviewLocked = false;
      addMyReview(disc, posted);
      if (form && !submitting) applyLockState();
      updateBanner();
      return;
    }
    var local = mine && mine.id !== n.id ? { comments: [] } : d;
    var values = valuesEmpty(local) ? posted : local;
    values.protected = prot;
    writeDraft(values, { discussion: disc, posted: posted });
    reviewLocked = sameValues(values, posted);
    addMyReview(disc, posted);
    if (form && !submitting) fillForm(readDraft());
  }

  // The reader's answer to a conflict: the posted review, or this draft in its place.
  function resolveConflict(keepPosted) {
    if (!conflict) return;
    var c = conflict;
    conflict = null;
    if (form) flushDraft();
    var values = keepPosted ? c.posted : readDraft();
    values.protected = !!c.disc.protected;
    writeDraft(values, { discussion: c.disc, posted: c.posted });
    if (form) fillForm(readDraft());
    else reviewLocked = !!keepPosted;
    updateBanner();
    updateStatus();
  }

  // ---- Submit -----------------------------------------------------------------
  var QUERY_REPO = "query($owner:String!,$name:String!){repository(owner:$owner,name:$name){id viewerPermission hasDiscussionsEnabled discussionCategories(first:50){nodes{id name slug}}}}";
  var CREATE = "mutation($input:CreateDiscussionInput!){createDiscussion(input:$input){discussion{id number url}}}";
  var UPDATE = "mutation($input:UpdateDiscussionInput!){updateDiscussion(input:$input){discussion{id number url}}}";
  var COMMENT = "mutation($input:AddDiscussionCommentInput!){addDiscussionComment(input:$input){comment{id}}}";

  function submitReview(ev) {
    ev.preventDefault();
    if (submitting || searching) return;
    var values = formValues();
    clearTimeout(saveTimer);
    writeDraft(values);
    form.error.hidden = true;
    if (!validate(values)) return;
    var a = getAuth();
    if (!a) return lostAuth();
    if (conflict) {
      form.error.textContent = S.errConflict;
      form.error.hidden = false;
      return;
    }
    if (ownPaper) {
      form.error.textContent = fill(S.errOwnPaper, { repo: repoName() }) + " " + S.kept;
      form.error.hidden = false;
      return;
    }
    var d = readDraft();
    var disc = myDiscussion(d);
    var login = a.login;
    var prot = isProtected(values, disc);
    setBusy(true);
    var done = prot ? submitProtected(disc, d.posted, values)
      : disc ? updateReview(disc, d.posted, values, login) : createReview(values, login);
    done
      .then(function (posted) {
        var cleanedValues = {
          protected: prot,
          rec: values.rec,
          assess: values.assess,
          coi: values.coi,
          coiText: values.coiText,
          text: values.text,
          comments: nonEmptyComments(values),
        };
        var mine = { id: posted.id, number: posted.number, url: posted.url, login: login,
          updated: new Date().toISOString(), version: paper().version ? String(paper().version) : "" };
        if (prot) { mine.protected = true; mine.code = posted.code || (disc && disc.code) || ""; }
        var meta = { discussion: mine, posted: cleanedValues };
        writeDraft(cleanedValues, meta);
        commentsState = sortByDocument(cleanedValues.comments);
        reviewLocked = true;
        renderCards();
        setBusy(false);
        applyLockState();
        updateStatus();
        addMyReview(mine, cleanedValues);
        updateBanner();
        celebrateSubmitted(posted);
      })
      .catch(function (e) {
        setBusy(false);
        if (e && e.signin) return lostAuth();
        var msg = friendly(e);
        if (disc && e && (e.errors || []).some(function (x) { return x.type === "NOT_FOUND"; })) {
          reviewLocked = false;
          writeDraft(values, { discussion: null, posted: null });
          msg = fill(S.errGone, { n: disc.number });
          applyLockState();
          updateStatus();
        }
        form.error.textContent = msg + " " + S.kept;
        form.error.hidden = false;
        if (window.console) console.warn("quarto-opr: submit failed", e);
      });
  }

  function createReview(values, login) {
    var parts = repoName().split("/");
    return gql(QUERY_REPO, { owner: parts[0], name: parts[1] })
      .then(function (res) {
        var repo = res.repository;
        if (!repo) throw { kind: "noRepo" };
        if (WRITE_PERMISSIONS.indexOf(repo.viewerPermission) !== -1) { ownPaper = true; throw { kind: "ownPaper" }; }
        if (!repo.hasDiscussionsEnabled) throw { kind: "disabled" };
        var want = category().toLowerCase();
        var nodes = (repo.discussionCategories && repo.discussionCategories.nodes) || [];
        var cat = nodes.filter(function (c) { return c.name.toLowerCase() === want || c.slug.toLowerCase() === want; })[0];
        if (!cat) throw { kind: "noCategory", available: nodes.map(function (c) { return c.name; }).join(", ") };
        return gql(CREATE, { input: { repositoryId: repo.id, categoryId: cat.id, title: discussionTitle(login), body: discussionBody(values) } });
      })
      .then(function (res) {
        var disc = res.createDiscussion && res.createDiscussion.discussion;
        if (!disc) throw { message: "no discussion was returned" };
        return disc;
      });
  }

  function updateReview(disc, posted, values, login) {
    return gql(UPDATE, { input: { discussionId: disc.id, title: discussionTitle(login), body: discussionBody(values) } })
      .then(function (res) {
        var updated = (res.updateDiscussion && res.updateDiscussion.discussion) || disc;
        return gql(COMMENT, { input: { discussionId: disc.id, body: changeNote(posted, values) } })
          .catch(function (e) {
            if (e && e.signin) throw e;
            if (window.console) console.warn("quarto-opr: the review was updated, but the change note was not posted", e);
          })
          .then(function () { return updated; });
      });
  }

  // Protected reviews go through the service, which posts them as the App.
  function protectedRequest(method, body) {
    return ensureToken()
      .then(function (token) {
        var q = "?repo=" + encodeURIComponent(repoName());
        if (method === "GET") q += "&category=" + encodeURIComponent(category()) + "&file=" + encodeURIComponent(paper().file || "");
        var headers = { Authorization: "Bearer " + token };
        if (body) headers["Content-Type"] = "application/json";
        return fetch(service("/protected") + q, { method: method, headers: headers, body: body ? JSON.stringify(body) : undefined })
          .catch(function () { throw { network: true }; });
      })
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) {
          if (r.ok) return j;
          if (r.status === 401) throw { signin: true };
          if (method === "GET" && r.status === 404 && j.error === "not_found") return null;
          throw { kind: "protected", status: r.status, error: j.error || "", days: j.minAccountAgeDays };
        });
      });
  }

  function submitProtected(disc, posted, values) {
    return protectedRequest("POST", {
      repo: repoName(),
      category: category(),
      file: paper().file,
      title: discussionTitle(null),
      body: discussionBody(values),
      number: disc ? disc.number : undefined,
      note: disc ? changeNote(posted, values) : undefined,
    }).then(function (j) {
      if (!j || !j.number) throw { message: "no discussion was returned" };
      return j;
    });
  }

  function changeNote(before, after) {
    var p = paper();
    var version = [];
    if (p.version) version.push(String(p.version));
    if (p.commit) version.push("`" + String(p.commit).slice(0, 7) + "`");
    var s = "**Review updated**" + (version.length ? " to version " + version.join(" · ") : "");
    if (before && before.rec && before.rec !== after.rec) {
      s += " (request to the authors: " + REC_BODY[before.rec] + " -> " + REC_BODY[after.rec] + ")";
    }
    return s + ".";
  }

  function friendly(e) {
    var v = { repo: repoName(), category: category() };
    e = e || {};
    if (e.network) return S.errNetwork;
    if (e.kind === "noRepo") return fill(S.errNoRepo, v);
    if (e.kind === "disabled") return fill(S.errDisabled, v);
    if (e.kind === "ownPaper") return fill(S.errOwnPaper, v);
    if (e.kind === "noCategory") { v.available = e.available || S.errNone; return fill(S.errNoCategory, v); }
    if (e.kind === "protected") {
      if (e.error === "not_allowed") return S.errProtNotAllowed;
      if (e.error === "account_too_new") return fill(S.errProtTooNew, { days: e.days || 0 });
      if (e.error === "blocked") return S.errProtBlocked;
      if (e.error === "own_paper") { ownPaper = true; return fill(S.errOwnPaper, v); }
      if (e.error === "origin_not_declared") return fill(S.signInOrigin, { repo: repoName(), origin: window.location.origin });
      if (e.status === 409) return S.errProtNamed;
      if (e.status === 501) return S.errProtUnavailable;
      if (e.status === 404) return fill(S.errNoAccess, v);
      v.message = e.error || "HTTP " + e.status;
      return fill(S.errFailed, v);
    }
    var errs = e.errors || [];
    var types = errs.map(function (x) { return x.type; });
    var msg = errs.map(function (x) { return x.message; }).concat(e.message ? [e.message] : []).join("; ");
    if (/not accessible by integration/i.test(msg) || types.indexOf("FORBIDDEN") !== -1) return fill(S.errNoAccess, v);
    if (types.indexOf("NOT_FOUND") !== -1) return fill(S.errNoRepo, v);
    if (/discussions.*(disabled|not enabled)/i.test(msg)) return fill(S.errDisabled, v);
    v.message = msg || String(e.status || e);
    return fill(S.errFailed, v);
  }

  function discussionTitle(login) {
    var p = paper();
    var version = p.version ? " (v" + String(p.version).replace(/^v/i, "") + ")" : "";
    // A protected review's title must not name the reviewer.
    return (login ? "Review by @" + login : "Pseudonymous review") + ": " + paperTitle() + version;
  }

  function cell(s) { return String(s).replace(/\|/g, "\\|").replace(/\r?\n/g, "<br>"); }

  function discussionBody(d) {
    var p = paper();
    var url = paperUrl();
    var coiText = d.coi ? d.coiText.trim() : "";
    var meta = {
      v: 1, file: p.file || null, url: url,
      version: p.version ? String(p.version) : null, commit: p.commit || null,
      recommendation: d.rec, coi: !!d.coi, coiText: coiText,
    };
    var assessment = assessmentOf(d.assess);
    if (assessment) meta.assessment = assessment;
    var json = JSON.stringify(meta).replace(/</g, "\\u003c").replace(/>/g, "\\u003e");
    var version = [];
    if (p.version) version.push(String(p.version));
    if (p.commit) version.push("`" + String(p.commit).slice(0, 7) + "`");
    if (p.date) version.push(String(p.date));
    var title = cell(paperTitle()).replace(/([\[\]])/g, "\\$1");
    var href = url.replace(/[()\s]/g, function (c) { return c === "(" ? "%28" : c === ")" ? "%29" : "%20"; });
    var lines = [
      "<!-- quarto-opr " + json + " -->",
      "| | |",
      "|---|---|",
      "| **Paper** | [" + title + "](" + href + ") |",
    ];
    if (version.length) lines.push("| **Version** | " + cell(version.join(" · ")) + " |");
    assessedList(assessment).forEach(function (x) {
      lines.push("| **" + cell(x.name) + "** | " + cell(assessedTerm(x, STRINGS)) + " |");
    });
    lines.push(
      "| **Request to the authors** | " + REC_BODY[d.rec] + " |",
      "| **Competing interests** | " + (d.coi ? cell(coiText) : "None declared") + " |",
      "",
      REVIEW_MARKER,
      "",
      compileReviewMarkdown(d)
    );
    return lines.join("\n") + "\n";
  }

  // GitHub PR-merge-style celebration when a review is created or updated; the
  // confetti is CSS, on .rv-merge-pop.
  function celebrateSubmitted(disc) {
    if (!form) return;
    form.announce.textContent = fill(S.statusSubmitted, { n: disc.number });
    pulse(form.subhead, "rv-merge-celebrate", 1150);
    pulse(form.mergeBadge, "rv-merge-pop", 1150);
    pulse(form.viewGhBtn, "rv-merge-shimmer", 1150);
    form.viewGhBtn.focus({ preventScroll: true });
  }

  // ---- Init -------------------------------------------------------------------
  function init() {
    var node = document.getElementById("opr-config");
    if (!node) return;
    try {
      config = JSON.parse(node.textContent);
    } catch (e) {
      if (window.console) console.warn("quarto-opr: unreadable config", e);
      return;
    }
    if (!config || !config.repo) return;
    // opr.lua also writes these links as <a> elements, whose paths Quarto has
    // rewritten in a project (conduct.qmd -> conduct.html). The JSON has the
    // path as written, so the element wins.
    var links = document.querySelectorAll("#opr-links a[data-opr-link]");
    for (var i = 0; i < links.length; i++) {
      config[links[i].getAttribute("data-opr-link")] = links[i].getAttribute("href");
    }
    unmarkHeadingCopies();
    labelFloats();
    S = {};
    for (var k in STRINGS) S[k] = STRINGS[k];
    for (k in config.strings || {}) S[k] = config.strings[k];
    var signingIn = completeSignIn();
    toggleLinks();
    fetchReviews();
    signingIn.then(function (fresh) {
      var startMode = initialMode(fresh || !!signInError);
      if (startMode !== "hidden") setMode(startMode, fresh || !!signInError);
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
