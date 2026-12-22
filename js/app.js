const state = {
  manifest: null,
  glossary: [],
};

const main = document.getElementById("main");
const lightbox = document.getElementById("lightbox");
const lightboxImage = document.getElementById("lightbox-image");
const lightboxStage = document.getElementById("lightbox-stage");
const lightboxCaption = document.getElementById("lightbox-caption");

const lb = {
  pages: [],
  index: 0,
  scale: 1,
  fit: "width",
};

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function formatDate(iso) {
  const [y, m, d] = iso.split("-");
  return `${y}年${Number(m)}月${Number(d)}日`;
}

function splitHash() {
  const raw = (location.hash || "#/").replace(/^#/, "");
  const q = raw.indexOf("?");
  const path = q >= 0 ? raw.slice(0, q) : raw;
  const params = new URLSearchParams(q >= 0 ? raw.slice(q + 1) : "");
  return { path, section: params.get("s") || "" };
}

function parseRoute() {
  const { path, section } = splitHash();
  const parts = path.split("/").filter(Boolean);
  const route = parseRouteParts(parts);
  route.section = section;
  return route;
}

function parseRouteParts(parts) {
  if (parts.length === 0) return { name: "home" };
  if (parts[0] === "briefings" && parts[1]) return { name: "briefing", id: parts[1] };
  if (parts[0] === "briefings") return { name: "briefings" };
  if (parts[0] === "course" && parts[1]) return { name: "lesson", id: parts[1] };
  if (parts[0] === "course") return { name: "course" };
  if (parts[0] === "glossary") return { name: "glossary" };
  return { name: "missing" };
}

function setActiveNav(route) {
  const key =
    route.name === "briefing" || route.name === "briefings"
      ? "briefings"
      : route.name === "lesson" || route.name === "course"
        ? "course"
        : route.name === "glossary"
          ? "glossary"
          : "home";
  document.querySelectorAll("[data-nav]").forEach((el) => {
    el.classList.toggle("is-active", el.dataset.nav === key);
  });
}

function briefingsSorted() {
  return [...state.manifest.briefings].sort((a, b) => b.date.localeCompare(a.date));
}

function lessonsSorted() {
  return state.manifest.course
    .filter((item) => item.kind === "lesson")
    .sort((a, b) => b.number - a.number);
}

function outlineItem() {
  return state.manifest.course.find((item) => item.kind === "outline");
}

function courseArchive() {
  const outline = outlineItem();
  return outline ? [outline, ...lessonsSorted()] : lessonsSorted();
}

function latestBriefing() {
  return briefingsSorted()[0];
}

function latestLesson() {
  return lessonsSorted()[0];
}

function findBriefing(id) {
  return state.manifest.briefings.find((item) => item.id === id);
}

function findCourse(id) {
  return state.manifest.course.find((item) => item.id === id);
}

function pageList(item) {
  if (item.pages) return item.pages;
  if (item.image) {
    return [
      {
        src: item.image.src,
        width: item.image.width,
        height: item.image.height,
        label: item.kind === "outline" ? "课程大纲" : `第 ${item.number} 课`,
      },
    ];
  }
  return [];
}

function isLandscape(page) {
  return Number(page.width) > Number(page.height);
}

function extractLinks(text) {
  const links = [];
  const chunks = text.split("、");
  for (const chunk of chunks) {
    const match = chunk.trim().match(/^(.*?)\s+(https?:\/\/\S+)$/);
    if (!match) continue;
    const name = match[1].replace(/[：:]\s*$/, "").trim();
    if (name) links.push({ name, url: match[2] });
  }
  return links;
}

function parseSources(markdown) {
  const sections = [];
  let current = null;
  let currentItem = null;
  let numberedGroup = false;

  const ensureSection = () => {
    if (!current) {
      current = { title: "来源", items: [] };
      sections.push(current);
    }
  };

  for (const rawLine of markdown.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("# ")) continue;
    if (line.startsWith("## ")) {
      current = { title: line.slice(3).trim(), items: [] };
      sections.push(current);
      currentItem = null;
      numberedGroup = false;
      continue;
    }
    const numbered = line.match(/^\d+\.\s+(.*)$/);
    if (numbered) {
      ensureSection();
      currentItem = { title: numbered[1], links: [] };
      current.items.push(currentItem);
      numberedGroup = true;
      continue;
    }
    if (!line.startsWith("- ")) continue;
    const body = line.slice(2).trim();
    ensureSection();
    if (numberedGroup && currentItem) {
      currentItem.links.push(...extractLinks(body));
      continue;
    }
    const colonIndex = body.search(/[：:]/);
    const title = (colonIndex >= 0 ? body.slice(0, colonIndex) : body).trim();
    const links = extractLinks(colonIndex >= 0 ? body.slice(colonIndex + 1) : body);
    currentItem = { title, links };
    current.items.push(currentItem);
  }
  return sections;
}

function parseGlossary(markdown) {
  return markdown
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.startsWith("- "))
    .map((line) => {
      const body = line.slice(2);
      const match = body.match(/^(.*)（(.*)）$/);
      if (!match) return { term: body, note: "" };
      return { term: match[1], note: match[2] };
    });
}

function glossaryHref(note) {
  if (note.includes("2026-12-21")) return "#/briefings/2026-12-21";
  if (note.includes("2026-12-22")) return "#/briefings/2026-12-22";
  const date = note.match(/\d{4}-\d{2}-\d{2}/);
  return date ? `#/briefings/${date[0]}` : "#/glossary";
}

function renderHome() {
  const briefing = latestBriefing();
  const lesson = latestLesson();
  const briefingCover = briefing.pages[0];
  document.title = "阅览室";
  main.innerHTML = `
    <section class="home-intro">
      <div class="hero-rule">今日阅览</div>
      <h1>今日简报与最新一课</h1>
      <p>每日 AI 前沿简报，以及 Agent 开发课已刊出的课程大纲与讲义，都按原版放在这里阅读。</p>
    </section>
    <section class="feature-grid">
      <a class="feature" href="#/briefings/${escapeHtml(briefing.id)}">
        <div class="feature-media">
          <img src="${escapeHtml(briefingCover.src)}" alt="${escapeHtml(briefing.title)} ${escapeHtml(briefing.date)}" width="${briefingCover.width}" height="${briefingCover.height}">
        </div>
        <div class="feature-body">
          <p class="kicker">AI 前沿简报${briefing.label ? ` · ${escapeHtml(briefing.label)}` : ""}</p>
          <h2>${escapeHtml(formatDate(briefing.date))} · ${escapeHtml(briefing.weekday || "")}</h2>
          <p class="meta-line">${briefing.pages.length} 版 · 最新一期</p>
          <span class="feature-cta">打开今日简报</span>
        </div>
      </a>
      <a class="feature feature-course" href="#/course/${escapeHtml(lesson.id)}">
        ${courseCover(lesson, true)}
        <div class="feature-body">
          <p class="kicker">Agent 开发课</p>
          <h2>第 ${lesson.number} 课 · ${escapeHtml(lesson.title)}</h2>
          <p class="meta-line">${escapeHtml(lesson.stage || "")}</p>
          <span class="feature-cta">打开最新一课</span>
        </div>
      </a>
    </section>
    <div class="section-head">
      <h2>近期简报</h2>
      <a href="#/briefings">全部简报</a>
    </div>
    ${renderBriefingRows(briefingsSorted())}
    <div class="section-head">
      <h2>课程目录</h2>
      <a href="#/course">全部课程</a>
    </div>
    ${renderCourseRows(courseArchive())}
  `;
}

function renderBriefingRows(items) {
  return `<div class="issue-list">${items
    .map((item) => {
      const cover = item.pages[0];
      return `<a class="issue-row" href="#/briefings/${escapeHtml(item.id)}">
        <img src="${escapeHtml(cover.src)}" alt="" width="${cover.width}" height="${cover.height}">
        <div>
          <h3>${escapeHtml(formatDate(item.date))} ${escapeHtml(item.title)}</h3>
          <p>${escapeHtml(item.weekday || "")} · ${item.pages.length} 版</p>
        </div>
        <div class="row-side">${item.label ? `<span class="badge">${escapeHtml(item.label)}</span>` : ""}</div>
      </a>`;
    })
    .join("")}</div>`;
}

function courseNumberLabel(item) {
  return item.kind === "outline" ? "纲" : String(item.number).padStart(2, "0");
}

function courseCover(item, feature) {
  const goals = Array.isArray(item.goals) ? item.goals : [];
  const kicker = item.kind === "outline" ? "课程大纲" : `第 ${item.number} 课`;
  return `<div class="course-cover${feature ? " is-feature" : ""}">
    <div class="course-cover-top">
      <span class="course-cover-brand"><i aria-hidden="true"></i>AGENT 开发课</span>
      <span class="course-cover-kind">${item.kind === "outline" ? "总览" : "讲义"}</span>
    </div>
    <div class="course-cover-main">
      <span class="course-cover-no" aria-hidden="true">${escapeHtml(courseNumberLabel(item))}</span>
      <div class="course-cover-text">
        <span class="course-cover-kicker">${escapeHtml(item.stage || kicker)}</span>
        <strong class="course-cover-title">${escapeHtml(item.title)}</strong>
      </div>
    </div>
    ${goals.length ? `<ol class="course-cover-goals">${goals.map((g) => `<li>${escapeHtml(g)}</li>`).join("")}</ol>` : ""}
  </div>`;
}

function renderCourseRows(items) {
  return `<div class="issue-list course-list">${items
    .map((item) => {
      const title = item.kind === "outline" ? item.title : `第 ${item.number} 课 · ${item.title}`;
      const meta = item.kind === "outline" ? "课程总览" : item.stage || "";
      return `<a class="issue-row" href="#/course/${escapeHtml(item.id)}">
        <span class="course-tile${item.kind === "outline" ? " is-outline" : ""}" aria-hidden="true">
          <small>${item.kind === "outline" ? "大纲" : "第"}</small>
          <b>${item.kind === "outline" ? "纲" : item.number}</b>
          <small>${item.kind === "outline" ? "40 课" : "课"}</small>
        </span>
        <div>
          <h3>${escapeHtml(title)}</h3>
          <p>${escapeHtml(meta)}</p>
        </div>
        <div class="row-side"></div>
      </a>`;
    })
    .join("")}</div>`;
}

function renderBriefingsArchive() {
  document.title = "AI 前沿简报 · 阅览室";
  main.innerHTML = `
    <header class="page-head">
      <p class="page-kicker">归档</p>
      <h1 class="page-title">AI 前沿简报</h1>
      <p class="page-lead">按日期排列，最新一期在前。</p>
    </header>
    ${renderBriefingRows(briefingsSorted())}
  `;
}

function renderCourseArchive() {
  document.title = "Agent 开发课 · 阅览室";
  main.innerHTML = `
    <header class="page-head">
      <p class="page-kicker">归档</p>
      <h1 class="page-title">Agent 开发课</h1>
      <p class="page-lead">先列课程大纲，再按课号从新到旧排列已刊出的各课。</p>
    </header>
    ${renderCourseRows(courseArchive())}
  `;
}

function renderSheets(pages, issueTitle, options = {}) {
  const zoom = options.zoom !== false;
  const wide = pages.some(isLandscape);
  return `<div class="reader${wide ? " is-wide" : ""}">${pages
    .map((page, index) => {
      const landscape = isLandscape(page);
      const zoomButton = zoom
        ? `<button type="button" class="zoom-open" data-open-index="${index}">放大阅读</button>`
        : "";
      const openAttr = zoom ? `data-open-index="${index}"` : "";
      let hint = "";
      if (zoom) {
        hint = `<p class="zoom-hint">${landscape ? "横版页面可左右滑动，也可点图放大。" : "点图或上方按钮可放大阅读。"}</p>`;
      } else if (landscape) {
        hint = `<p class="zoom-hint">横版页面可左右滑动。</p>`;
      }
      return `<figure class="sheet">
        <figcaption class="sheet-label">
          <span>${escapeHtml(page.label || `第 ${index + 1} 页`)} · ${landscape ? "横版" : "竖版"}</span>
          ${zoomButton}
        </figcaption>
        <div class="sheet-frame${landscape ? " is-landscape" : ""}${zoom ? "" : " no-zoom"}">
          <img
            src="${escapeHtml(page.src)}"
            alt="${escapeHtml(issueTitle)} ${escapeHtml(page.label || "")}"
            width="${page.width}"
            height="${page.height}"
            ${openAttr}
            loading="${index === 0 ? "eager" : "lazy"}"
          >
        </div>
        ${hint}
      </figure>`;
    })
    .join("")}</div>`;
}

function renderSources(sections) {
  if (!sections.length) return "";
  return `<section class="sources">
    <h2>来源链接</h2>
    <p class="page-lead">报纸图片里的链接无法点击，下面是可以打开的来源。</p>
    ${sections
      .map(
        (section) => `<h3>${escapeHtml(section.title)}</h3>
        ${section.items
          .map(
            (item) => `<article class="source-item">
              <h4>${escapeHtml(item.title)}</h4>
              <div class="source-links">
                ${item.links
                  .map(
                    (link) =>
                      `<a href="${escapeHtml(link.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(link.name)}</a>`
                  )
                  .join("")}
              </div>
            </article>`
          )
          .join("")}`
      )
      .join("")}
  </section>`;
}

async function renderBriefing(id) {
  const item = findBriefing(id);
  if (!item) return renderMissing();
  const list = briefingsSorted();
  const index = list.findIndex((entry) => entry.id === id);
  const newer = list[index - 1];
  const older = list[index + 1];
  document.title = `${formatDate(item.date)} ${item.title} · 阅览室`;
  let paper = "";
  if (item.html) {
    paper = await fetch(item.html).then((res) => {
      if (!res.ok) throw new Error("briefing page");
      return res.text();
    });
    if (parseRoute().name !== "briefing" || parseRoute().id !== id) return;
  } else {
    paper = renderSheets(item.pages, `${formatDate(item.date)} ${item.title}`, { zoom: false });
  }
  main.innerHTML = `
    <header class="page-head">
      <p class="page-kicker">AI 前沿简报${item.label ? ` · ${escapeHtml(item.label)}` : ""}</p>
      <h1 class="page-title">${escapeHtml(formatDate(item.date))}</h1>
      <p class="page-lead">${escapeHtml(item.weekday || "")} · ${escapeHtml(item.title)} · ${item.pages.length} 版</p>
    </header>
    ${item.html ? `<div class="np-reader">${paper}</div>` : paper}
    <nav class="pager">
      ${older ? `<a href="#/briefings/${escapeHtml(older.id)}">上一期 ${escapeHtml(older.date)}</a>` : "<span>已是最早一期</span>"}
      ${newer ? `<a href="#/briefings/${escapeHtml(newer.id)}">下一期 ${escapeHtml(newer.date)}</a>` : "<span>已是最新一期</span>"}
    </nav>
  `;
}

async function renderLesson(id) {
  const item = findCourse(id);
  if (!item) return renderMissing();
  const lessons = lessonsSorted();
  const outline = outlineItem();
  let prev = null;
  let next = null;
  if (item.kind === "lesson") {
    const asc = [...lessons].sort((a, b) => a.number - b.number);
    const idx = asc.findIndex((entry) => entry.id === id);
    prev = idx > 0 ? asc[idx - 1] : outline;
    next = idx < asc.length - 1 ? asc[idx + 1] : null;
  } else {
    next = [...lessons].sort((a, b) => a.number - b.number)[0] || null;
  }
  const title = item.kind === "outline" ? item.title : `第 ${item.number} 课 · ${item.title}`;
  const pageHtml = await fetch(item.page).then((res) => {
    if (!res.ok) throw new Error("course page");
    return res.text();
  });
  if (parseRoute().name !== "lesson" || parseRoute().id !== id) return;
  document.title = `${title} · 阅览室`;
  main.innerHTML = `
    <nav class="crumb" aria-label="课程位置">
      <a href="#/course">Agent 开发课</a><span aria-hidden="true">/</span><span>${escapeHtml(title)}</span>
    </nav>
    <div class="lesson-layout">
      <div class="lesson-content">${pageHtml}</div>
      <aside class="toc" id="toc" aria-label="本页目录"></aside>
    </div>
    <nav class="pager">
      ${prev ? `<a href="#/course/${escapeHtml(prev.id)}">${prev.kind === "outline" ? "课程大纲" : `上一课 · 第 ${prev.number} 课`}</a>` : "<span>已是课程开头</span>"}
      ${next ? `<a href="#/course/${escapeHtml(next.id)}">${next.kind === "lesson" && item.kind === "outline" ? `第 ${next.number} 课` : `下一课 · 第 ${next.number} 课`}</a>` : "<span>已是最新一课</span>"}
    </nav>
  `;
  setupCourseToc(item);
}

let tocCleanup = null;

function anchorLabel(el) {
  if (el.classList.contains("hero")) return el.querySelector("h1")?.textContent.trim() || "开头";
  if (el.classList.contains("goals")) return el.querySelector(".lab")?.textContent.trim() || "本课目标";
  if (el.classList.contains("sec")) {
    const n = el.querySelector(".n")?.textContent.trim() || "";
    const h = el.querySelector("h2")?.textContent.trim() || "";
    return `${n}、${h}`;
  }
  if (el.classList.contains("think")) return "思考题";
  if (el.classList.contains("next")) return "下一课预告";
  if (el.classList.contains("stats")) return "课程规模";
  if (el.classList.contains("stage")) {
    const no = el.querySelector(".no")?.textContent.trim() || "";
    const h = el.querySelector("h2")?.textContent.trim() || "";
    return `${no} · ${h}`;
  }
  if (el.classList.contains("foot")) return "每课安排";
  return el.textContent.trim().slice(0, 16);
}

function anchorIndex(el, i) {
  if (el.classList.contains("sec")) return el.querySelector(".n")?.textContent.trim() || String(i);
  if (el.classList.contains("stage")) return el.querySelector(".no")?.textContent.trim().replace("第", "").replace("阶段", "") || String(i);
  if (el.classList.contains("hero")) return "首";
  if (el.classList.contains("goals")) return "标";
  if (el.classList.contains("think")) return "思";
  if (el.classList.contains("next")) return "续";
  if (el.classList.contains("stats")) return "览";
  if (el.classList.contains("foot")) return "排";
  return String(i + 1);
}

function stickyOffset() {
  const head = document.getElementById("masthead");
  const bar = document.querySelector(".toc-bar");
  let offset = (head ? head.getBoundingClientRect().height : 0) + 12;
  if (bar && getComputedStyle(bar).display !== "none") offset += bar.getBoundingClientRect().height;
  return offset;
}

function scrollToAnchor(id, smooth) {
  const el = document.getElementById(id);
  if (!el) return false;
  const top = el.getBoundingClientRect().top + window.scrollY - stickyOffset();
  window.scrollTo({ top: Math.max(0, top), behavior: smooth ? "smooth" : "auto" });
  return true;
}

function writeSectionParam(id) {
  const { path } = splitHash();
  const next = `#${path}${id ? `?s=${encodeURIComponent(id)}` : ""}`;
  if (location.hash !== next) history.replaceState(history.state, "", next);
}

function setupCourseToc(item) {
  if (tocCleanup) tocCleanup();
  const toc = document.getElementById("toc");
  const anchors = [...main.querySelectorAll("[data-anchor][id]")];
  if (!toc || !anchors.length) return;
  const entries = anchors.map((el, i) => ({
    id: el.id,
    el,
    label: anchorLabel(el),
    index: anchorIndex(el, i),
  }));
  const list = (cls) =>
    `<ol class="${cls}">${entries
      .map(
        (e) => `<li><button type="button" class="toc-link" data-target="${escapeHtml(e.id)}"><span class="toc-idx">${escapeHtml(e.index)}</span><span class="toc-text">${escapeHtml(e.label)}</span></button></li>`
      )
      .join("")}</ol>`;
  toc.innerHTML = `
    <div class="toc-bar" id="toc-bar">
      <button type="button" class="toc-toggle" aria-expanded="false" aria-controls="toc-panel">
        <span class="toc-toggle-label">目录</span>
        <span class="toc-current" id="toc-current">${escapeHtml(entries[0].label)}</span>
        <span class="toc-caret" aria-hidden="true"></span>
      </button>
      <div class="toc-panel" id="toc-panel" hidden>${list("toc-list")}</div>
    </div>
    <div class="toc-side">
      <p class="toc-title">本页目录</p>
      ${list("toc-list")}
      <button type="button" class="toc-top" data-target="${escapeHtml(entries[0].id)}">回到顶部</button>
    </div>`;
  // anchor targets get ids usable by keyboard focus
  anchors.forEach((el) => el.setAttribute("tabindex", "-1"));

  const toggle = toc.querySelector(".toc-toggle");
  const panel = toc.querySelector(".toc-panel");
  const setOpen = (open) => {
    panel.hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
    toc.classList.toggle("is-open", open);
  };
  toggle.addEventListener("click", () => setOpen(panel.hidden));

  const setCurrent = (id) => {
    toc.querySelectorAll(".toc-link").forEach((btn) => {
      const on = btn.dataset.target === id;
      btn.classList.toggle("is-current", on);
      if (on) btn.setAttribute("aria-current", "location");
      else btn.removeAttribute("aria-current");
    });
    const current = entries.find((e) => e.id === id);
    const label = toc.querySelector("#toc-current");
    if (current && label) label.textContent = current.label;
  };

  toc.addEventListener("click", (event) => {
    const btn = event.target.closest("[data-target]");
    if (!btn) return;
    const id = btn.dataset.target;
    setOpen(false);
    scrollToAnchor(id, true);
    writeSectionParam(id);
    setCurrent(id);
    const el = document.getElementById(id);
    if (el) el.focus({ preventScroll: true });
  });

  const onDocClick = (event) => {
    if (!panel.hidden && !toc.contains(event.target)) setOpen(false);
  };
  const onKey = (event) => {
    if (event.key === "Escape" && !panel.hidden) {
      setOpen(false);
      toggle.focus();
    }
  };
  document.addEventListener("click", onDocClick);
  document.addEventListener("keydown", onKey);

  let ticking = false;
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      const line = stickyOffset() + 24;
      let current = entries[0];
      for (const e of entries) {
        if (e.el.getBoundingClientRect().top <= line) current = e;
      }
      const doc = document.documentElement;
      if (window.scrollY + window.innerHeight >= doc.scrollHeight - 4) current = entries[entries.length - 1];
      setCurrent(current.id);
    });
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  tocCleanup = () => {
    document.removeEventListener("click", onDocClick);
    document.removeEventListener("keydown", onKey);
    window.removeEventListener("scroll", onScroll);
    tocCleanup = null;
  };
  onScroll();
}

function renderGlossary() {
  document.title = "名词索引 · 阅览室";
  main.innerHTML = `
    <header class="page-head">
      <p class="page-kicker">索引</p>
      <h1 class="page-title">名词索引</h1>
      <p class="glossary-note">这里只列出已经在简报里讲解过的名词。释义写在对应日期的简报中，本页不另写解释。</p>
    </header>
    <div class="glossary-list">
      ${state.glossary
        .map(
          (entry) => `<a class="glossary-item" href="${glossaryHref(entry.note)}">
            <strong>${escapeHtml(entry.term)}</strong>
            <span>${escapeHtml(entry.note)}</span>
          </a>`
        )
        .join("")}
    </div>
  `;
}

function renderMissing() {
  document.title = "未找到 · 阅览室";
  main.innerHTML = `<div class="empty"><p>没有找到这一期内容。</p><p><a href="#/">返回首页</a></p></div>`;
}

function bindSheetOpen(pages, title) {
  main.querySelectorAll("[data-open-index]").forEach((img) => {
    img.addEventListener("click", () => openLightbox(pages, Number(img.dataset.openIndex), title));
  });
}

function openLightbox(pages, index, title) {
  lb.pages = pages.map((page) => ({ ...page, issueTitle: title }));
  lb.index = index;
  lb.fit = "width";
  lb.scale = window.innerWidth < 760 ? 1.45 : 1;
  lightbox.hidden = false;
  document.body.style.overflow = "hidden";
  showLightboxPage();
}

function closeLightbox() {
  lightbox.hidden = true;
  document.body.style.overflow = "";
}

function showLightboxPage() {
  const page = lb.pages[lb.index];
  if (!page) return;
  lightboxImage.src = page.src;
  lightboxImage.alt = `${page.issueTitle} ${page.label || ""}`;
  lightboxCaption.textContent = `${page.issueTitle} · ${page.label || `第 ${lb.index + 1} 页`} · ${lb.index + 1}/${lb.pages.length}`;
  lightboxImage.onload = () => applyLightboxScale();
  applyLightboxScale();
}

function applyLightboxScale() {
  const page = lb.pages[lb.index];
  if (!page) return;
  const stageWidth = Math.max(240, lightboxStage.clientWidth - 8);
  const stageHeight = Math.max(240, lightboxStage.clientHeight - 8);
  const naturalW = lightboxImage.naturalWidth || page.width;
  const naturalH = lightboxImage.naturalHeight || page.height;
  let base = stageWidth;
  if (lb.fit === "screen") {
    const scale = Math.min(stageWidth / naturalW, stageHeight / naturalH, 1);
    base = naturalW * scale;
  }
  const width = Math.max(160, base * lb.scale);
  lightboxImage.style.width = `${width}px`;
  lightboxImage.style.height = "auto";
}

function stepLightbox(delta) {
  const next = lb.index + delta;
  if (next < 0 || next >= lb.pages.length) return;
  lb.index = next;
  lb.scale = 1;
  showLightboxPage();
}

lightbox.addEventListener("click", (event) => {
  const action = event.target.closest("[data-lb]")?.dataset.lb;
  if (!action) return;
  if (action === "close") closeLightbox();
  if (action === "prev") stepLightbox(-1);
  if (action === "next") stepLightbox(1);
  if (action === "zoom-in") {
    lb.scale = Math.min(4, lb.scale + 0.25);
    applyLightboxScale();
  }
  if (action === "zoom-out") {
    lb.scale = Math.max(0.5, lb.scale - 0.25);
    applyLightboxScale();
  }
  if (action === "fit") {
    lb.fit = lb.fit === "width" ? "screen" : "width";
    lb.scale = 1;
    applyLightboxScale();
  }
});

document.addEventListener("keydown", (event) => {
  if (lightbox.hidden) return;
  if (event.key === "Escape") closeLightbox();
  if (event.key === "ArrowLeft") stepLightbox(-1);
  if (event.key === "ArrowRight") stepLightbox(1);
});

let pinchStart = 0;
let pinchScale = 1;
lightboxStage.addEventListener(
  "touchstart",
  (event) => {
    if (event.touches.length === 2) {
      const [a, b] = event.touches;
      pinchStart = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
      pinchScale = lb.scale;
    }
  },
  { passive: true }
);
lightboxStage.addEventListener(
  "touchmove",
  (event) => {
    if (event.touches.length === 2 && pinchStart) {
      const [a, b] = event.touches;
      const dist = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
      lb.scale = Math.min(4, Math.max(0.5, pinchScale * (dist / pinchStart)));
      applyLightboxScale();
    }
  },
  { passive: true }
);

async function render() {
  const route = parseRoute();
  setActiveNav(route);
  main.innerHTML = `<div class="empty"><p>正在打开阅览室…</p></div>`;
  try {
    if (route.name === "home") renderHome();
    else if (route.name === "briefings") renderBriefingsArchive();
    else if (route.name === "briefing") await renderBriefing(route.id);
    else if (route.name === "course") renderCourseArchive();
    else if (route.name === "lesson") renderLesson(route.id);
    else if (route.name === "glossary") renderGlossary();
    else renderMissing();
  } catch (error) {
    main.innerHTML = `<div class="error"><p>内容暂时无法打开，请稍后重试。</p></div>`;
  }
  if (tocCleanup && route.name !== "lesson") tocCleanup();
  if (route.name === "lesson" && route.section && scrollToAnchor(route.section, false)) {
    requestAnimationFrame(() => scrollToAnchor(route.section, false));
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        const now = parseRoute();
        if (now.name === "lesson" && now.section === route.section) scrollToAnchor(route.section, false);
      });
    }
    return;
  }
  window.scrollTo(0, 0);
}

async function boot() {
  const manifest = await fetch("content/manifest.json").then((res) => {
    if (!res.ok) throw new Error("manifest");
    return res.json();
  });
  state.manifest = manifest;
  if (manifest.glossary) {
    const glossaryText = await fetch(manifest.glossary).then((res) => res.text());
    state.glossary = parseGlossary(glossaryText);
  }
  if (!location.hash) location.hash = "#/";
  await render();
}

document.getElementById("skip-main").addEventListener("click", () => {
  main.focus();
});

window.addEventListener("hashchange", () => {
  render();
});

function syncMastheadHeight() {
  const head = document.getElementById("masthead");
  if (head) document.documentElement.style.setProperty("--mast-h", `${Math.round(head.getBoundingClientRect().height)}px`);
}
syncMastheadHeight();
window.addEventListener("resize", syncMastheadHeight);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(syncMastheadHeight);
window.addEventListener("resize", () => {
  if (!lightbox.hidden) applyLightboxScale();
});

boot().catch(() => {
  main.innerHTML = `<div class="error"><p>阅览室未能载入内容清单。</p></div>`;
});
