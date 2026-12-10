-- quarto-opr filter: writes the page's review configuration into <head>
-- as JSON, renders the peer-review banner, and loads the reviewer-mode assets.
-- review.js reads the JSON config and the rv-block ids written here.

-- The quarto-opr service (server/): sign-in and the review index, for one GitHub App.
local DEFAULT_SERVICE = "https://opr.nectric.com.au"
local DEFAULT_CLIENT_ID = "Iv23li95X3wV9nPUqBjh"  -- its GitHub App (Open Peer Review)
local DEFAULT_CATEGORY = "General"

local S = {
  bannerLabel = "Peer review",
  bannerTitle = "Open peer review",
  stateOpen = "Open for review",
  stateClosed = "Closed",
  reviewsLink = "Reviews on GitHub",
  bannerBodyOpen = "This paper is open to public review. Reviews are posted as GitHub Discussions in {repo}.",
  bannerBodyClosed = "This paper is not taking new reviews. Earlier reviews are in GitHub Discussions in {repo}.",
  ctaTitle = "Review this paper",
  ctaBody = "Sign in with GitHub to write a review. Your review is posted publicly under your GitHub account.",
  ctaButton = "Write a review",
}

local ICON_REVIEW = '<svg class="rv-banner-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
  .. '<path d="M14 3v4a1 1 0 0 0 1 1h4"/><path d="M17 21H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7l5 5v11a2 2 0 0 1-2 2z"/><path d="m9 15 2 2 4-4"/></svg>'
local ICON_GITHUB = '<svg width="18" height="18" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"/></svg>'

local str = pandoc.utils.stringify

local function esc(s)
  return (tostring(s):gsub("[&<>\"]", { ["&"] = "&amp;", ["<"] = "&lt;", [">"] = "&gt;", ['"'] = "&quot;" }))
end

local function fill(s, vars)
  return (s:gsub("{(%w+)}", function(k) return vars[k] or ("{" .. k .. "}") end))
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

local function git_commit()
  local ok, out = pcall(pandoc.pipe, "git", { "rev-parse", "--verify", "-q", "HEAD" }, "")
  if not ok then return nil end
  out = out:gsub("%s+$", "")
  return out:match("^%x+$") and out or nil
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
    .. " (is it public?). Sign-in is off; set `repo-id:` to the `id` from https://api.github.com/repos/" .. repo)
  return nil
end

local function input_file()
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
  if pandoc.utils.type(r.strings) == "table" then
    for k, v in pairs(r.strings) do strings[k] = str(v) end
  end
  local open = bool(r.open, true)
  local service = (text(r.service) or DEFAULT_SERVICE):gsub("/+$", "")
  return {
    repo = repo,
    -- Only needed to take reviews, so a closed paper does no lookup.
    repoId = open and repo_id(r, repo) or nil,
    category = text(r.category) or DEFAULT_CATEGORY,
    service = service,
    signin = (text(r.signin) or service):gsub("/+$", ""),
    clientId = text(r["client-id"]) or DEFAULT_CLIENT_ID,
    open = open,
    guide = text(r.guide),
    -- A code of conduct reviewers confirm they have read before posting.
    conduct = text(r.conduct),
    strings = next(strings) and strings or nil,
    -- Assessment scales for the review form, in the order given.
    scales = scales(r.scales),
    paper = {
      title = text(meta.title) or text(meta.pagetitle) or "",
      file = input_file(),
      version = text(r.version) or text(meta.version),
      date = text(meta.date),
      commit = git_commit(),
    },
  }
end

local function banner(c)
  local s = setmetatable(c.strings or {}, { __index = S })
  local state = c.open and "open" or "closed"
  local link = "https://github.com/" .. c.repo .. "/discussions/categories/" .. slug(c.category)
  local head = '<div class="rv-banner-head">' .. ICON_REVIEW
    .. '<span class="rv-banner-title">' .. esc(s.bannerTitle) .. "</span>"
    .. '<span class="rv-banner-state" data-state="' .. state .. '">' .. esc(c.open and s.stateOpen or s.stateClosed) .. "</span>"
    .. '<a class="rv-original" href="' .. esc(link) .. '">' .. esc(s.reviewsLink) .. "</a></div>"
  local body = '<p class="rv-banner-people">'
    .. esc(fill(c.open and s.bannerBodyOpen or s.bannerBodyClosed, { repo = c.repo })) .. "</p>"
  local cta = ""
  if c.open then
    cta = '<div class="rv-banner-cta"><div class="rv-banner-cta-text"><strong>' .. esc(s.ctaTitle) .. "</strong>"
      .. "<span>" .. esc(s.ctaBody) .. "</span></div>"
      .. '<a class="rv-review-toggle rv-banner-button" href="?review=1">' .. ICON_GITHUB
      .. '<span class="rv-toggle-text">' .. esc(s.ctaButton) .. "</span></a></div>"
  end
  return '<section class="rv-banner" data-state="' .. state .. '" aria-label="' .. esc(s.bannerLabel) .. '">'
    .. '<div class="rv-banner-main">' .. head .. body .. "</div>" .. cta .. "</section>"
end

-- Referenceable blocks: `rv-block`, an id from a hash of the block's text, and
-- a label "<Section> · para <n>" for references inserted into reviews.
local WRAP = {
  Para = true, Plain = true, BulletList = true, OrderedList = true, DefinitionList = true,
  BlockQuote = true, CodeBlock = true, LineBlock = true, Table = true, Figure = true,
}
-- Cross-referenced divs (figures, tables, theorems...) are referenced whole.
local function is_xref(id)
  return id and id:match("^%a+%-") ~= nil and id:match("^rv%-") == nil
end

local function tag_blocks(blocks)
  local seen, section, n = {}, "Introduction", 0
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
  local function label()
    n = n + 1
    return section .. " · para " .. n
  end
  local function walk(list)
    local out = pandoc.Blocks({})
    for _, b in ipairs(list) do
      if b.t == "Header" then
        section, n = str(b.content), 0
        local attr = pandoc.Attr(id_for("h:" .. section), { "rv-block", "rv-heading" }, { ["data-rv-label"] = section })
        b.content = pandoc.Inlines({ pandoc.Span(b.content, attr) })
        out:insert(b)
      elseif b.t == "Div" and b.attributes["__quarto_custom"] then
        -- Quarto's own nodes (floats, callouts, ...): referenced whole, inside a
        -- wrapper, so their internal structure is left as Quarto expects it.
        local attr = pandoc.Attr(id_for(str(b)), { "rv-block" }, { ["data-rv-label"] = label() })
        out:insert(pandoc.Div({ b }, attr))
      elseif b.t == "Div" and not is_xref(b.identifier) then
        b.content = walk(b.content)
        out:insert(b)
      elseif b.t == "Div" or ((b.t == "Table" or b.t == "Figure") and b.identifier ~= "") then
        -- Keep the element's own id so cross-references still resolve.
        b.classes:insert("rv-block")
        b.attributes["data-rv-label"] = label()
        out:insert(b)
      elseif WRAP[b.t] and str(b) ~= "" then
        local attr = pandoc.Attr(id_for(str(b)), { "rv-block" }, { ["data-rv-label"] = label() })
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
-- else at the top of the body (below Quarto's title block).
local function place(blocks, html)
  local at = 1
  for i, b in ipairs(blocks) do
    if b.t == "Header" and b.level == 1 then
      at = i + 1
      break
    end
    if i > 3 then break end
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
        version = "0.1.0",
        scripts = { "review.js" },
        stylesheets = { "review.css" },
      })
      -- "</" is escaped so the JSON cannot close its script element.
      local json = quarto.json.encode(c):gsub("</", "<\\/")
      quarto.doc.include_text("in-header", '<script type="application/json" id="opr-config">' .. json .. "</script>")
      doc.blocks = tag_blocks(doc.blocks)
      place(doc.blocks, banner(c))
      return doc
    end,
  },
}
