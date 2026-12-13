-- quarto-opr filter: writes the page's review configuration into <head>
-- as JSON, renders the peer-review banner, and loads the reviewer-mode assets.
-- review.js reads the JSON config and the rv-block ids written here.

-- The quarto-opr service (server/): sign-in and the review index, for one GitHub App.
local DEFAULT_SERVICE = "https://opr.nectric.com.au"
local DEFAULT_CLIENT_ID = "Iv23li95X3wV9nPUqBjh"  -- its GitHub App (Open Peer Review)
local DEFAULT_CATEGORY = "General"

-- Strings for the banner as rendered, before review.js loads the index.
-- `opr: strings:` overrides them. They reach review.js through the page
-- config, merged with the overrides, so it has no copies of its own.
local S = {
  bannerLabel = "Peer review",
  bannerTitle = "Open peer review",
  stateChecking = "Checking reviews…",
  historyLink = "History on GitHub",
  writeReview = "Write a review",
  -- In place of the write button when `open: false`.
  writeClosed = "Not taking new reviews",
  -- The published version (`published:`), from its Crossref record.
  publishedIn = "Published in {journal} ({year})",
  publishedAccepted = "Accepted v{version}",
  publishedReviews = "Journal’s reviews",
  publishedNoReviews = "Journal’s reviews not public",
  publishedChanges = "Changes since v{version}",
}

local ICON_REVIEW = '<svg class="rv-banner-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
  .. '<path d="M14 3v4a1 1 0 0 0 1 1h4"/><path d="M17 21H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7l5 5v11a2 2 0 0 1-2 2z"/><path d="m9 15 2 2 4-4"/></svg>'
local ICON_JOURNAL = '<svg class="rv-pub-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
  .. '<path d="M4 19.5V5a2 2 0 0 1 2-2h13v15H6.5A2.5 2.5 0 0 0 4 20.5 2.5 2.5 0 0 0 6.5 23H19"/><path d="M8 7h7"/><path d="M8 11h5"/></svg>'
local ICON_LOCK = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>'
local ICON_EXTERNAL = '<svg class="rv-ext-icon" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7"/><path d="M8 7h9v9"/></svg>'
local ICON_PEN = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>'

local str = pandoc.utils.stringify

local function esc(s)
  return (tostring(s):gsub("[&<>\"]", { ["&"] = "&amp;", ["<"] = "&lt;", [">"] = "&gt;", ['"'] = "&quot;" }))
end

-- A metadata value as a Lua string, or nil when absent or empty.
local function text(v)
  if v == nil then return nil end
  local t = pandoc.utils.type(v)
  if t == "boolean" then return tostring(v) end
  local s = str(v)
  return s ~= "" and s or nil
end

local function bool(v, default)
  if v == nil then return default end
  if type(v) == "boolean" then return v end
  local s = str(v)
  if s == "false" or s == "no" then return false end
  return true
end

-- GitHub's category slug: lowercase, runs of other characters become "-".
local function slug(name)
  return (name:lower():gsub("[^%w]+", "-"):gsub("^-+", ""):gsub("-+$", ""))
end

-- Built-in assessment scales: one question and its terms, best first, each
-- with what it means. The single source for the form and the review metadata.
local BUILTIN_SCALES = {
  soundness = {
    label = "Soundness",
    question = "Do the data and analysis support the main claims, stated with appropriate certainty?",
    terms = {
      { "Compelling", "Rigorous beyond the field's usual standard; claims are carefully hedged." },
      { "Convincing", "Appropriate methods that clearly support the claims." },
      { "Solid", "Broadly supports the claims, with minor weaknesses." },
      { "Incomplete", "Supports the main claims only in part, or overstates them." },
      { "Inadequate", "Does not support the main claims." },
    },
  },
  contribution = {
    label = "Contribution",
    question = "What does it add, relative to existing work and to its own stated aims?",
    terms = {
      { "Substantial", "Changes how others will approach the problem." },
      { "Clear", "A definite advance, replication or negative result others should know about." },
      { "Useful", "Adds something of value to a narrower audience." },
      { "Marginal", "Little beyond what is already known." },
      { "Not evident", "The paper does not establish what it adds." },
    },
  },
  openness = {
    label = "Openness",
    question = "Can others check and reuse the work?",
    terms = {
      { "Reproduced", "The reviewer re-ran the analysis and obtained the reported results." },
      { "Reproducible", "Code and data are shared and run; results not fully regenerated." },
      { "Available", "Code and data are shared but were not run in review." },
      { "Partial", "Some materials needed to check the work are missing." },
      { "Closed", "Materials are not shared, or not shareable without explanation." },
    },
  },
  clarity = {
    label = "Clarity",
    question = "Can a reader in the field follow it and apply it?",
    terms = {
      { "Exemplary", "A model of clear writing and presentation." },
      { "Clear", "Easy to follow; figures support the text." },
      { "Adequate", "Followable with some effort." },
      { "Hard to follow", "Key steps or definitions are missing or confusing." },
      { "Unclear", "The main argument cannot be followed." },
    },
  },
  ["elife-significance"] = {
    label = "Significance",
    question = "How significant are the findings?",
    terms = {
      { "Landmark", "Profound implications, expected to have widespread influence." },
      { "Fundamental", "Substantially advances understanding." },
      { "Important", "Implications beyond a single subfield." },
      { "Valuable", "Implications for a subfield." },
      { "Useful", "Focused importance and scope." },
    },
  },
  ["elife-evidence"] = {
    label = "Strength of evidence",
    question = "How strong is the support for the claims?",
    terms = {
      { "Exceptional", "Exemplary use of methods; sets a new standard." },
      { "Compelling", "Rigorous methods that go beyond the current state of the art." },
      { "Convincing", "Appropriate and validated methods in line with the current state of the art." },
      { "Solid", "Broadly supports the claims, with minor weaknesses." },
      { "Incomplete", "Main claims only partially supported." },
      { "Inadequate", "Fails to support the main claims." },
    },
  },
}
local DEFAULT_SCALES = { "soundness", "contribution" }
local MIN_TERMS, MAX_TERMS = 3, 6

-- A scale as written to the page config: terms get a key, a slug of the term.
local function scale_out(id, label, question, terms)
  local out, seen = {}, {}
  for i, t in ipairs(terms) do
    local key = slug(t[1])
    if key == "" then key = "term-" .. i end
    if seen[key] then
      return nil, "two terms share the key `" .. key .. "`"
    end
    seen[key] = true
    out[i] = { key = key, label = t[1], means = t[2] }
  end
  return { id = id, label = label, question = question, terms = out }
end

local function builtin_scale(id)
  local b = BUILTIN_SCALES[id]
  return scale_out(id, b.label, b.question, b.terms)
end

local function custom_scale(m, n)
  local where = "opr: scales: item " .. n
  local id = text(m.id)
  if not id then return nil, where .. " has no `id`" end
  where = "opr: scale `" .. id .. "`"
  if not id:match("^[a-z][a-z0-9-]*$") then
    return nil, where .. ": an id is lowercase letters, digits and dashes, starting with a letter"
  end
  if BUILTIN_SCALES[id] then
    return nil, where .. " is a built-in scale; give it only by name, or choose another id"
  end
  local label = text(m.label)
  if not label then
    quarto.log.warning(where .. " has no `label`; using its id")
    label = id
  end
  local question = text(m.question)
  if not question then quarto.log.warning(where .. " has no `question`; one is recommended") end
  local list = m.terms
  if pandoc.utils.type(list) ~= "List" then return nil, where .. " needs a list of `terms`" end
  if #list < MIN_TERMS or #list > MAX_TERMS then
    return nil, where .. " has " .. #list .. " terms; give " .. MIN_TERMS .. " to " .. MAX_TERMS .. ", best first"
  end
  local terms, vague = {}, false
  for i, t in ipairs(list) do
    local term, means
    if pandoc.utils.type(t) == "table" then
      term, means = text(t.term), text(t.means)
    else
      term = text(t)
    end
    if not term then return nil, where .. ": term " .. i .. " has no `term`" end
    if not means then vague = true end
    terms[i] = { term, means }
  end
  if vague then
    quarto.log.warning(where .. ": give every term a `means`, a one-line definition")
  end
  local s, err = scale_out(id, label, question, terms)
  if not s then return nil, where .. ": " .. err end
  return s
end

-- `opr: scales:` resolved to a list of scales. Omitted: the default pair.
-- `[]`: none. A bad entry is skipped with a warning.
local function scales(v)
  if v == nil then
    local out = {}
    for _, id in ipairs(DEFAULT_SCALES) do out[#out + 1] = builtin_scale(id) end
    return out
  end
  local t = pandoc.utils.type(v)
  local list = t == "List" and v or { v }
  local out, seen = {}, {}
  for n, item in ipairs(list) do
    local s, err
    if pandoc.utils.type(item) == "table" then
      s, err = custom_scale(item, n)
    else
      local name = text(item)
      if name and BUILTIN_SCALES[name] then
        s = builtin_scale(name)
      else
        local names = {}
        for k in pairs(BUILTIN_SCALES) do names[#names + 1] = k end
        table.sort(names)
        err = "opr: scales: `" .. tostring(name) .. "` is not a built-in scale (built-ins: "
          .. table.concat(names, ", ") .. ")"
      end
    end
    if s and seen[s.id] then
      s, err = nil, "opr: scale `" .. s.id .. "` is listed twice"
    end
    if s then
      seen[s.id] = true
      out[#out + 1] = s
    else
      quarto.log.warning(err .. "; skipping it")
    end
  end
  return out
end

-- A review key as the service accepts it: a relative path, at most 300
-- characters, no leading "/", no ".." segment, no backslash or NUL.
local function valid_key(s)
  return type(s) == "string" and s ~= "" and #s <= 300 and not s:match("^[/%s]")
    and not s:find("[\\\0]") and not ("/" .. s .. "/"):find("/%.%./")
end

-- The git repository the document belongs to: `file`, its path from the
-- repository root; `commit`, HEAD; `dir`, for further git commands. nil
-- unless the document is tracked there or in HEAD's tree, so a copy rendered
-- inside another repository's checkout never takes that repository's facts.
local function git_repo()
  local input = quarto.doc.input_file
  if not input then return nil end
  if not pandoc.path.is_absolute(input) then
    input = pandoc.path.join({ pandoc.system.get_working_directory(), input })
  end
  local dir, name = pandoc.path.directory(input), pandoc.path.filename(input)
  local function git(...)
    local ok, out = pcall(pandoc.pipe, "git", { "--literal-pathspecs", "-C", dir, ... }, "")
    return ok and out or nil
  end
  local prefix = git("rev-parse", "--show-prefix")
  if not prefix then return nil end
  local file = prefix:gsub("\n$", "") .. name
  local commit = (git("rev-parse", "--verify", "-q", "HEAD") or ""):gsub("%s+$", "")
  commit = commit:match("^%x+$") and commit or nil
  -- Paths in this output are relative to dir, as `name` is.
  local function lists(out) return out == name .. "\0" end
  local tracked = lists(git("ls-files", "-z", "--", name))
    or commit and lists(git("ls-tree", "-z", "--name-only", commit, "--", name))
  if not tracked or not valid_key(file) then return nil end
  return { file = file, commit = commit, dir = dir }
end

-- The repository's numeric id, which sign-in binds the token to. Taken from
-- `repo-id:` when given, else looked up from the GitHub API at render time.
local function repo_id(r, repo)
  local given = text(r["repo-id"])
  if given then
    local n = math.tointeger(tonumber(given))
    if n and n > 0 then return n end
    quarto.log.warning("opr: `repo-id` must be a positive whole number, got " .. given)
    return nil
  end
  local ok, _, body = pcall(pandoc.mediabag.fetch, "https://api.github.com/repos/" .. repo)
  local j = ok and body and select(2, pcall(quarto.json.decode, body))
  local n = type(j) == "table" and math.tointeger(j.id)
  if n and n > 0 then return n end
  quarto.log.warning("opr: could not look up the id of " .. repo
    .. " (is it public?). It will be looked up when a reader signs in; set `repo-id:` to the `id` from https://api.github.com/repos/"
    .. repo .. " to avoid that")
  return nil
end

-- Versions as the banner compares them: no leading "v".
local function norm_version(v)
  return v and (tostring(v):gsub("^%s*[vV]", ""):gsub("%s+$", "")) or nil
end

-- -1, 0 or 1 comparing dotted versions part by part, numbers as numbers;
-- nil when they can't be ordered.
local function compare_versions(a, b)
  if a == b then return 0 end
  local pa, pb = {}, {}
  for x in a:gmatch("[^.]+") do pa[#pa + 1] = tonumber(x) end
  for x in b:gmatch("[^.]+") do pb[#pb + 1] = tonumber(x) end
  if select(2, a:gsub("[^.]+", "")) ~= #pa or select(2, b:gsub("[^.]+", "")) ~= #pb then return nil end
  for i = 1, math.max(#pa, #pb) do
    local x, y = pa[i] or 0, pb[i] or 0
    if x ~= y then return x < y and -1 or 1 end
  end
  return 0
end

-- The tag naming a version in the document's repository ("v1.2" or "1.2"), if any.
local function version_tag(v, git)
  if not git then return nil end
  for _, t in ipairs({ "v" .. v, v }) do
    local ok, out = pcall(pandoc.pipe, "git", { "-C", git.dir, "rev-parse", "--verify", "-q", "refs/tags/" .. t .. "^{commit}" }, "")
    if ok and out:match("%x") then return t end
  end
  return nil
end

-- A DOI on its own: no resolver prefix or "doi:".
local function bare_doi(s)
  s = s:gsub("^%s+", ""):gsub("%s+$", "")
  s = s:gsub("^[hH][tT][tT][pP][sS]?://[^/]*doi%.org/", ""):gsub("^[dD][oO][iI]:%s*", "")
  return s:match("^10%.%d+/%S+$") and s or nil
end

local function url_encode(s)
  return (s:gsub("[^%w%-%._~/]", function (c) return string.format("%%%02X", c:byte()) end))
end

local CROSSREF_TYPES = { ["journal-article"] = true, ["proceedings-article"] = true }

-- `published:` resolved against Crossref. The author gives only the DOI and
-- the version the journal accepted; the journal, date and any published
-- reviews come from the DOI's record, so the banner shows nothing typed.
-- Anything that can't be confirmed is left out, with a warning.
local function published(v, repo, paper_version, git)
  if v == nil or v == false then return nil end
  local doi_in, version
  if pandoc.utils.type(v) == "table" then
    doi_in, version = text(v.doi), text(v.version)
  else
    doi_in = text(v)
  end
  local doi = doi_in and bare_doi(doi_in)
  if not doi then
    quarto.log.warning("opr: `published` needs a `doi`, such as 10.1016/j.ijforecast.2026.01.004"
      .. (doi_in and ", got " .. doi_in or ""))
    return nil
  end
  local ok, _, body = pcall(pandoc.mediabag.fetch, "https://api.crossref.org/works/" .. url_encode(doi))
  local j = ok and body and select(2, pcall(quarto.json.decode, body))
  local m = type(j) == "table" and type(j.message) == "table" and j.message or nil
  if not m then
    quarto.log.warning("opr: could not find " .. doi .. " on Crossref; the published version is not shown")
    return nil
  end
  if not CROSSREF_TYPES[m.type] then
    quarto.log.warning("opr: " .. doi .. " is a " .. tostring(m.type)
      .. ", not a journal or proceedings article; the published version is not shown")
    return nil
  end
  local journal = type(m["container-title"]) == "table" and m["container-title"][1]
  local issued = (m.published or m.issued or {})["date-parts"]
  local parts = type(issued) == "table" and issued[1] or {}
  if not journal or not parts[1] then
    quarto.log.warning("opr: the Crossref record for " .. doi .. " has no journal or date; the published version is not shown")
    return nil
  end
  local reviews = {}
  local rel = type(m.relation) == "table" and m.relation["has-review"] or {}
  for _, r in ipairs(type(rel) == "table" and rel or {}) do
    if r["id-type"] == "doi" and r.id then reviews[#reviews + 1] = "https://doi.org/" .. r.id
    elseif r["id-type"] == "uri" and r.id then reviews[#reviews + 1] = r.id end
  end
  version = norm_version(version)
  if not version then
    quarto.log.warning("opr: `published` has no `version`, so the banner can't say whether the journal accepted the version on screen")
  end
  -- Where the version on screen stands against the one accepted.
  local pv = norm_version(paper_version)
  local status = "unknown"
  if version and not pv then status = "current"
  elseif version then
    local c = compare_versions(pv, version)
    status = c == 0 and "current" or c == -1 and "earlier" or "changed"
  end
  local changes
  if status == "changed" then
    local tag = version_tag(version, git)
    if tag then
      changes = "https://github.com/" .. repo .. "/compare/" .. url_encode(tag) .. "..." .. (git.commit or "HEAD")
    end
  end
  local date = string.format("%04d", parts[1])
    .. (parts[2] and string.format("-%02d", parts[2]) or "")
    .. (parts[2] and parts[3] and string.format("-%02d", parts[3]) or "")
  return {
    doi = doi,
    url = "https://doi.org/" .. doi,
    journal = journal,
    year = string.format("%d", parts[1]),
    date = date,
    version = version,
    status = status,
    changes = changes,
    -- One review links to itself; several, to the article, which lists them.
    reviews = #reviews == 1 and reviews[1] or #reviews > 1 and ("https://doi.org/" .. doi) or nil,
    reviewCount = #reviews,
  }
end

-- The document's review key: `key:` as given, else its path in its git
-- repository, else its path in the Quarto project, else its file name.
local function input_file(r, git)
  local key = text(r.key)
  if key then
    if valid_key(key) then return key end
    quarto.log.warning("opr: `key` must be a relative path without `..` or backslashes, at most 300 characters, got "
      .. key .. "; ignoring it")
  end
  if git then return git.file end
  local file = quarto.doc.input_file
  local dir = quarto.project and quarto.project.directory
  if file and dir and file:sub(1, #dir + 1) == dir .. "/" then return file:sub(#dir + 2) end
  return file and pandoc.path.filename(file) or nil
end

local function config(meta)
  local r = meta.opr
  if r == nil or r == false or pandoc.utils.type(r) ~= "table" then return nil end
  local repo = text(r.repo)
  if not repo or not repo:match("^[%w-]+/[%w._-]+$") then
    if repo then quarto.log.warning("opr: `repo` must be owner/name, got " .. repo) end
    return nil
  end
  local strings = {}
  for k, v in pairs(S) do strings[k] = v end
  if pandoc.utils.type(r.strings) == "table" then
    for k, v in pairs(r.strings) do strings[k] = str(v) end
  end
  local open = bool(r.open, true)
  local version = text(r.version) or text(meta.version)
  local git = git_repo()
  local service = (text(r.service) or DEFAULT_SERVICE):gsub("/+$", "")
  return {
    repo = repo,
    -- Only needed to take reviews, so a closed paper does no lookup.
    repoId = open and repo_id(r, repo) or nil,
    category = text(r.category) or DEFAULT_CATEGORY,
    service = service,
    clientId = text(r["client-id"]) or DEFAULT_CLIENT_ID,
    open = open,
    guide = text(r.guide),
    -- A code of conduct reviewers confirm they have read before posting.
    conduct = text(r.conduct),
    strings = strings,
    -- Assessment scales for the review form, in the order given.
    scales = scales(r.scales),
    published = published(r.published, repo, version, git),
    paper = {
      title = text(meta.title) or text(meta.pagetitle) or "",
      file = input_file(r, git),
      version = version,
      date = text(meta.date),
      commit = git and git.commit,
    },
  }
end

-- The neutral banner: status line, the write button and "History on GitHub".
-- It claims nothing about the reviews; review.js fills in the state once the
-- index answers. Without JavaScript the links still work.
local function banner(c)
  local function s(k) return c.strings[k] end
  local link = "https://github.com/" .. c.repo .. "/discussions/categories/" .. slug(c.category)
  local head = '<div class="rv-banner-head">' .. ICON_REVIEW
    .. '<span class="rv-banner-title">' .. esc(s("bannerTitle")) .. "</span>"
    .. '<span class="rv-banner-state" data-state="loading">' .. esc(s("stateChecking")) .. "</span></div>"
  local pub = ""
  local p = c.published
  if p then
    local function fill(k, vars)
      return (s(k):gsub("{(%w+)}", function (n) return vars[n] or "{" .. n .. "}" end))
    end
    -- The journal's name is italic: "{journal}" is split out to wrap it.
    local before, after = fill("publishedIn", { year = p.year }):match("^(.-){journal}(.*)$")
    local lead = before and (esc(before) .. "<cite>" .. esc(p.journal) .. "</cite>" .. esc(after))
      or esc(fill("publishedIn", { journal = p.journal, year = p.year }))
    -- The short items after the DOI don't break, so each "·" stays with its item.
    local function item(html) return ' <span class="rv-pub-item">' .. html .. "</span>" end
    local line = lead .. ' · <a href="' .. esc(p.url) .. '">doi:' .. esc(p.doi) .. "</a>"
    if p.version then
      line = line .. item('<span class="rv-pub-chip">' .. esc(fill("publishedAccepted", { version = p.version })) .. "</span>")
    end
    line = line .. item("· " .. (p.reviews
      and ('<a class="rv-pub-link" href="' .. esc(p.reviews) .. '">' .. esc(s("publishedReviews")) .. "</a>")
      or ('<span class="rv-pub-faint">' .. esc(s("publishedNoReviews")) .. "</span>")))
    if p.changes then
      line = line .. item('· <a class="rv-pub-link" href="' .. esc(p.changes) .. '">'
        .. esc(fill("publishedChanges", { version = p.version })) .. "</a>")
    end
    pub = '<div class="rv-banner-pub" data-status="' .. esc(p.status) .. '">' .. ICON_JOURNAL
      .. "<p>" .. line .. "</p></div>"
  end
  local write
  if c.open then
    -- A neutral outline, never filled: Read carries the state's colour.
    write = '<a class="rv-review-toggle rv-banner-button rv-banner-button-secondary" href="?review=1">' .. ICON_PEN
      .. '<span class="rv-toggle-text">' .. esc(s("writeReview")) .. "</span></a>"
  else
    -- Closed: the button stays, inactive, and says so; the state pill is unchanged.
    write = '<span class="rv-banner-button rv-banner-closed">' .. ICON_LOCK
      .. "<span>" .. esc(s("writeClosed")) .. "</span></span>"
  end
  -- The doors into the sidebar on the left (review.js puts Read before Write);
  -- quiet controls on the right.
  local actions = '<div class="rv-banner-actions">' .. write
    .. '<span class="rv-banner-spacer"></span>'
    .. '<span class="rv-banner-quiet"><a class="rv-banner-history" href="' .. esc(link) .. '">'
    .. esc(s("historyLink")) .. ICON_EXTERNAL .. "</a></span></div>"
  return '<section class="rv-banner" data-state="loading" aria-label="' .. esc(s("bannerLabel")) .. '">'
    .. '<div class="rv-banner-main">' .. head .. pub .. actions .. "</div></section>"
end

-- Referenceable blocks: `rv-block`, an id from a hash of the block's text, and
-- a label "<Section> · para <n>" for references inserted into reviews. Figures
-- and tables are "<Section> · figure <n>" / "· table <n>", numbered apart from
-- the paragraphs; review.js puts Quarto's own number ("Figure 1") in its place.
-- Code is "· code <n>" (a cell's printed output "· output <n>"); it and
-- listings are marked `rv-code` so review.js quotes them as code.
local WRAP = {
  Para = true, Plain = true, BulletList = true, OrderedList = true, DefinitionList = true,
  BlockQuote = true, LineBlock = true, Table = true, Figure = true,
}
-- Cross-referenced divs (figures, tables, theorems...) are referenced whole.
local function is_xref(id)
  return id and id:match("^%a+%-") ~= nil and id:match("^rv%-") == nil
end

local function tag_blocks(blocks)
  local seen, section, n, floats = {}, "Introduction", 0, {}
  local function id_for(text)
    local base = "rv-" .. pandoc.utils.sha1(text):sub(1, 6)
    local id, k = base, 1
    while seen[id] do
      k = k + 1
      id = base .. "-" .. k
    end
    seen[id] = true
    return id
  end
  local function label(kind)
    if kind then
      floats[kind] = (floats[kind] or 0) + 1
      return section .. " · " .. kind .. " " .. floats[kind]
    end
    n = n + 1
    return section .. " · para " .. n
  end
  local function float_kind(b)
    local id = b.identifier or ""
    if (b.attributes or {})["__quarto_custom_type"] == "FloatRefTarget" then
      -- Quarto's float: its type (Figure, Table, ...) is in its custom data,
      -- read with an internal API, so failing that it is taken as a figure.
      local ok, f = pcall(function() return quarto._quarto.ast.resolve_custom_data(b) end)
      local t = ok and f and f.type
      if t == "Table" then return "table" end
      if t == "Listing" then return "listing" end
      id = ok and f and f.identifier or id
      if t or not (id:match("^tbl%-") or id:match("^lst%-")) then return "figure" end
    end
    if id:match("^lst%-") then return "listing" end
    if b.t == "Table" or id:match("^tbl%-") then return "table" end
    if b.t == "Figure" or id:match("^fig%-") then return "figure" end
    return nil
  end
  local function walk(list, output)
    local out = pandoc.Blocks({})
    for _, b in ipairs(list) do
      if b.t == "Header" then
        section, n, floats = str(b.content), 0, {}
        local attr = pandoc.Attr(id_for("h:" .. section), { "rv-block", "rv-heading" }, { ["data-rv-label"] = section })
        b.content = pandoc.Inlines({ pandoc.Span(b.content, attr) })
        out:insert(b)
      elseif b.t == "Div" and b.attributes["__quarto_custom"] then
        -- Quarto's own nodes (floats, callouts, ...): referenced whole, inside a
        -- wrapper, so their internal structure is left as Quarto expects it.
        local kind = float_kind(b)
        local attr = pandoc.Attr(id_for(str(b)), { "rv-block", kind == "listing" and "rv-code" or nil },
          { ["data-rv-label"] = label(kind) })
        out:insert(pandoc.Div({ b }, attr))
      elseif b.t == "Div" and not is_xref(b.identifier) then
        -- A computational cell's printed output is in a `cell-output` div.
        local out_div = output
        for _, cl in ipairs(b.classes) do
          if cl:match("^cell%-output") then out_div = true end
        end
        b.content = walk(b.content, out_div)
        out:insert(b)
      elseif b.t == "Div" or ((b.t == "Table" or b.t == "Figure") and b.identifier ~= "") then
        -- Keep the element's own id so cross-references still resolve.
        local kind = float_kind(b)
        b.classes:insert("rv-block")
        if kind == "listing" then b.classes:insert("rv-code") end
        b.attributes["data-rv-label"] = label(kind)
        out:insert(b)
      elseif b.t == "CodeBlock" and b.text:match("%S") then
        -- (stringify gives a code block no text, so it is matched before WRAP)
        local attr = pandoc.Attr(id_for("code:" .. b.text), { "rv-block", "rv-code" },
          { ["data-rv-label"] = label(output and "output" or "code") })
        out:insert(pandoc.Div({ b }, attr))
      elseif WRAP[b.t] and (str(b) ~= "" or b.t == "Figure") then
        local attr = pandoc.Attr(id_for(str(b)), { "rv-block" }, { ["data-rv-label"] = label(float_kind(b)) })
        out:insert(pandoc.Div({ b }, attr))
      else
        out:insert(b)
      end
    end
    return out
  end
  return walk(blocks)
end

-- After the first level-1 heading when it opens the document (book chapters),
-- else at the top of the body (below Quarto's title block). Only raw blocks
-- may come before that heading: a heading after other content (a callout, a
-- paragraph) is a section, and the banner stays above it.
local function place(blocks, html)
  local at = 1
  for i, b in ipairs(blocks) do
    if b.t == "Header" and b.level == 1 then
      at = i + 1
      break
    end
    if b.t ~= "RawBlock" then break end
  end
  blocks:insert(at, pandoc.RawBlock("html", html))
end

return {
  {
    Pandoc = function(doc)
      if not quarto.doc.is_format("html") then return nil end
      local c = config(doc.meta)
      if not c then return nil end
      quarto.doc.add_html_dependency({
        name = "quarto-opr",
        version = "0.4.0",
        scripts = { "review.js" },
        stylesheets = { "review.css" },
      })
      -- "</" is escaped so the JSON cannot close its script element.
      local json = quarto.json.encode(c):gsub("</", "<\\/")
      quarto.doc.include_text("in-header", '<script type="application/json" id="opr-config">' .. json .. "</script>")
      -- The links are written again as <a> elements, which review.js prefers.
      -- In a website or book, Quarto rewrites the path of every <a> (as it
      -- does in a navbar: conduct.qmd becomes conduct.html), but not a path
      -- inside the JSON above.
      local links = {}
      for _, k in ipairs({ "conduct", "guide" }) do
        if c[k] then links[#links + 1] = '<a data-opr-link="' .. k .. '" href="' .. esc(c[k]) .. '"></a>' end
      end
      if #links > 0 then
        quarto.doc.include_text("after-body", '<div id="opr-links" hidden>' .. table.concat(links) .. "</div>")
      end
      doc.blocks = tag_blocks(doc.blocks)
      place(doc.blocks, banner(c))
      return doc
    end,
  },
}
