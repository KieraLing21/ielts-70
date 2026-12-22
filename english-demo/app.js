/* English Demo Scripts And Logs — bản mẫu mobile (Demo + Logs) */
(function () {
  "use strict";

  const D = window.DATA;
  const DEMOS = [
    { id: "c0", order: 0, title: "Mở đầu buổi Demo", minutes: 1, steps: [D.opening].filter(Boolean) },
    ...D.demos,
  ];
  const WORDS = D.sessions.flatMap((s) => s.words);
  const FIXES = D.sessions.flatMap((s) => s.fixes.map((f) => ({ ...f, session: s.date })));
  const PHRASES = D.sessions.flatMap((s) => s.phrases);
  const GROUPS = D.errorGroups;

  /* ---------------- Lưu tiến độ trên máy ---------------- */
  const KEY = "eds.v1";
  const DEFAULT = { words: {}, steps: {}, last: null, settings: { vi: false, qr: true, rate: 0.9 } };
  let S;
  try { S = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { S = {}; }
  S = { ...DEFAULT, ...S, settings: { ...DEFAULT.settings, ...(S.settings || {}) } };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
  const today = () => new Date().toLocaleDateString("sv-SE");

  /* ---------------- Tiện ích ---------------- */
  const $ = (sel) => document.querySelector(sel);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  function md(s, opts = {}) {
    let h = esc(s);
    h = h.replace(/`([^`]+)`/g, "<code>$1</code>");
    h = h.replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
    if (opts.noItalic) h = h.replace(/\*/g, "");
    else h = h.replace(/\*([^*]+)\*/g, "<i>$1</i>").replace(/\*/g, "");
    return h;
  }
  const plain = (s) => String(s || "")
    .replace(/[`*]/g, "")
    .replace(/[—–]/g, ", ")
    .replace(/\(\s*[^\x00-\x7F]+\s*\)/g, "")
    .replace(/[^\x00-\x7F\u00C0-\u024F]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const shortTitle = (t) => t.replace(/\s*\(([^)]*)\)\s*$/, "").replace(/^[\d.&\s]+\.?\s*/, "").replace(/^Bước \d+:\s*/, "");

  let toastT;
  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toastT);
    toastT = setTimeout(() => t.classList.remove("show"), 1800);
  }

  /* ---------------- Đọc mẫu (giọng có sẵn của máy) ---------------- */
  let voice = null;
  let speakToken = 0;
  function pickVoice() {
    if (!("speechSynthesis" in window)) return;
    const vs = speechSynthesis.getVoices().filter((v) => /^en[-_]/i.test(v.lang));
    voice = vs.find((v) => /Samantha|Ava|Google US English|Aria|Jenny/i.test(v.name))
      || vs.find((v) => /en[-_]US/i.test(v.lang)) || vs[0] || null;
  }
  if ("speechSynthesis" in window) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
  function stopSpeak() { speakToken++; if ("speechSynthesis" in window) speechSynthesis.cancel(); }
  function speak(text, { rate, onend } = {}) {
    if (!("speechSynthesis" in window)) { toast("Máy này chưa hỗ trợ đọc mẫu"); return; }
    stopSpeak();
    const my = speakToken;
    const u = new SpeechSynthesisUtterance(plain(text));
    u.lang = "en-US";
    if (voice) u.voice = voice;
    u.rate = rate || S.settings.rate;
    u.onend = () => { if (my === speakToken && onend) onend(); };
    speechSynthesis.speak(u);
  }
  function speakSeq(texts, onEach, onDone) {
    // Mỗi speak() mới sẽ huỷ chuỗi cũ (token đổi) nên chạm chỗ khác là dừng.
    let i = 0;
    const next = () => {
      if (i >= texts.length) { onDone && onDone(); return; }
      onEach && onEach(i);
      speak(texts[i++], { onend: next });
    };
    next();
  }

  /* ---------------- Router (hash) ---------------- */
  let route = { tab: "demo", parts: [] };
  function parseHash() {
    const h = location.hash.replace(/^#\/?/, "");
    const parts = h ? h.split("/") : [];
    return { tab: parts[0] || "demo", parts: parts.slice(1) };
  }
  const go = (h) => { location.hash = h; };
  window.addEventListener("hashchange", () => { stopSpeak(); closeDry(); render(); });

  /* ================= DEMO ================= */
  const stepKey = (cid, i) => `${cid}:${i}`;
  const doneCount = (c) => c.steps.reduce((n, _, i) => n + (S.steps[stepKey(c.id, i)] ? 1 : 0), 0);

  function viewDemoHome() {
    const last = S.last && DEMOS.find((c) => c.id === S.last.cid);
    const totalSteps = D.demos.reduce((n, c) => n + c.steps.length, 0);
    const totalDone = D.demos.reduce((n, c) => n + doneCount(c), 0);
    const totalMin = D.demos.reduce((n, c) => n + c.minutes, 0);
    let h = `<header class="brand"><h1>English Demo<br>Scripts &amp; Logs</h1>
      <p>Luyện nói demo cho khách · ${totalMin} phút · ${D.demos.length} chặng</p></header>`;

    h += `<section class="hero">`;
    if (last) {
      const st = last.steps[S.last.i] || last.steps[0];
      h += `<div class="k">Đang luyện dở</div>
        <div class="h">${esc(last.order ? `Chặng ${last.order} · ` : "")}${esc(last.title)}</div>
        <div class="s">Bước ${S.last.i + 1}/${last.steps.length}: ${md(shortTitle(st.title), { noItalic: true })}</div>
        <button class="btn" data-go="demo/${last.id}/${S.last.i}">Luyện tiếp →</button>`;
    } else {
      h += `<div class="k">Bắt đầu</div><div class="h">Luyện từ phần Mở đầu</div>
        <div class="s">Mỗi bước: đọc thao tác, nói to từng câu, bấm 🔊 để nghe mẫu.</div>
        <button class="btn" data-go="demo/c0/0">Bắt đầu →</button>`;
    }
    h += `<div class="formula"><span>Before…</span><span>→ Now…</span><span>→ Look here / When I click…</span></div></section>`;

    h += `<div class="section-title">Tiến độ: ${totalDone}/${totalSteps} bước đã luyện</div>`;
    for (const c of DEMOS) {
      const dn = doneCount(c);
      const pct = c.steps.length ? Math.round((dn / c.steps.length) * 100) : 0;
      const all = dn === c.steps.length && dn > 0;
      h += `<button class="card tapcard" data-go="demo/${c.id}/0"><div class="chang">
        <div class="num ${all ? "done" : ""}">${all ? "✓" : c.order || "▶"}</div>
        <div class="grow"><div class="name">${esc(c.title)}</div>
          <div class="meta">${c.order ? `⏱ ${c.minutes} phút · ` : ""}${c.steps.length} bước · đã luyện ${dn}</div>
          <div class="bar"><i style="width:${pct}%"></i></div></div></div></button>`;
    }
    return h;
  }

  function viewStep(cid, i) {
    const c = DEMOS.find((x) => x.id === cid);
    if (!c) return viewDemoHome();
    i = Math.max(0, Math.min(c.steps.length - 1, i | 0));
    S.last = { cid, i }; save();
    const st = c.steps[i];
    const done = !!S.steps[stepKey(cid, i)];

    let h = `<div class="subbar">
      <button class="iconbtn" data-go="demo" aria-label="Quay lại">‹</button>
      <div class="t">${esc(c.title)}<small>${c.order ? `Chặng ${c.order} · ` : ""}Bước ${i + 1}/${c.steps.length}</small></div>
      <button class="pillbtn" data-act="dry" data-cid="${cid}" data-i="${i}">▶ Dry-run</button></div>`;

    if (c.steps.length > 1) {
      h += `<div class="stepnav">` + c.steps.map((_, k) =>
        `<button class="${k === i ? "on" : ""} ${S.steps[stepKey(cid, k)] ? "done" : ""}" data-go="demo/${cid}/${k}">${k + 1}</button>`).join("") + `</div>`;
    }
    if (st.group && st.group !== st.title && st.group !== "Mở đầu") h += `<div class="group-label">${md(shortTitle(st.group))}</div>`;
    else h += `<div style="height:14px"></div>`;
    h += `<h2 class="step-title">${md(st.title)}</h2>`;

    if (st.action) {
      h += `<button class="action collapsed tapcard" data-act="expand"><span class="ic">🖱️</span><span class="tx">${md(st.action)}</span></button>`;
    }

    h += `<div class="toolbar">
      <button class="chip ${S.settings.qr ? "on" : ""}" data-act="toggle" data-k="qr">🔊 Đọc nhanh</button>
      <button class="chip" data-act="rate">Tốc độ ${S.settings.rate}x</button>
      <button class="chip" data-act="playall">▶ Nghe cả bước</button></div>`;

    h += `<div class="card say">` + st.en.map((t, k) =>
      `<button class="line" data-act="say" data-k="${k}"><span class="spk">🔊</span><span>${md(t)}</span></button>`).join("");
    if (st.quickRead && S.settings.qr) h += `<div class="qr"><span class="k">🔊 Đọc nhanh:</span> ${md(st.quickRead, { noItalic: true })}</div>`;
    h += `</div>`;

    if (st.vi && st.vi.length) {
      h += `<button class="vi-toggle" data-act="toggle" data-k="vi"><span>🇻🇳 Nghĩa tiếng Việt</span><span>${S.settings.vi ? "Ẩn ▴" : "Hiện ▾"}</span></button>`;
      if (S.settings.vi) h += `<div class="vi">` + st.vi.map((p) => `<p>${md(p, { noItalic: true })}</p>`).join("") + `</div>`;
    }

    const last = i === c.steps.length - 1;
    h += `<div class="dock"><div class="in">
      <button class="btn ghost sq" data-go="demo/${cid}/${i - 1}" ${i === 0 ? "disabled style='opacity:.35'" : ""}>‹</button>
      <button class="btn ${done ? "ok" : "primary"}" data-act="donestep" data-cid="${cid}" data-i="${i}">
        ${done ? "✓ Đã luyện" : "Đã nói xong"}${last ? "" : " · Tiếp →"}</button></div></div>`;
    return h;
  }

  /* ---------- Dry-run (teleprompter) ---------- */
  let dry = null;
  function openDry(cid, startStep) {
    const c = DEMOS.find((x) => x.id === cid);
    const lines = [];
    let html = "";
    c.steps.forEach((st, si) => {
      html += `<div class="sh">${si + 1}. ${md(shortTitle(st.title), { noItalic: true })}${st.action ? `<span class="ac">🖱️ ${md(st.action, { noItalic: true })}</span>` : ""}</div>`;
      st.en.forEach((t) => {
        html += `<button class="dl" data-li="${lines.length}">${md(t)}</button>`;
        lines.push({ text: t, si });
      });
      if (st.vi && st.vi.length) html += `<div class="dv vi-dry" ${S.settings.vi ? "" : "hidden"}>${st.vi.map((p) => md(p, { noItalic: true })).join("<br>")}</div>`;
    });
    const el = document.createElement("div");
    el.className = "dry";
    el.innerHTML = `<div class="top"><button class="iconbtn" data-act="closedry">✕</button>
      <div class="t"><div class="a">Dry-run · nói to thành tiếng</div><div class="b">${esc(c.title)}</div></div>
      <div class="timer" id="drytimer">0:00 / ${c.minutes}:00</div></div>
      <div class="scroll" id="dryscroll"><div class="pad"></div>${html}<div class="pad"></div></div>
      <div class="ctrl"><div class="opts">
        <button class="chip ${S.settings.vi ? "on" : ""}" data-act="dryvi">🇻🇳 Nghĩa</button>
        <button class="chip" data-act="rate">Tốc độ ${S.settings.rate}x</button></div>
        <div class="main"><button data-act="dryprev">⏮</button><button class="play" data-act="dryplay" id="dryplay">▶</button><button data-act="drynext">⏭</button></div>
        <div class="hint">▶ = nghe mẫu tự chạy · ⏭ = tự nói xong thì sang câu · chạm 1 câu để nhảy tới</div></div>`;
    document.body.appendChild(el);
    document.body.classList.add("hide-tabs");
    const startLine = Math.max(0, lines.findIndex((l) => l.si === (startStep | 0)));
    dry = { c, lines, el, cur: -1, playing: false, t0: Date.now(), timer: null };
    dry.timer = setInterval(tickDry, 500);
    setDryCur(startLine, true);
  }
  function tickDry() {
    if (!dry) return;
    const s = Math.floor((Date.now() - dry.t0) / 1000);
    const t = $("#drytimer");
    t.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")} / ${dry.c.minutes}:00`;
    t.classList.toggle("over", s > dry.c.minutes * 60);
  }
  function setDryCur(i, instant) {
    if (!dry) return;
    i = Math.max(0, Math.min(dry.lines.length - 1, i));
    const prev = dry.el.querySelector(".dl.cur");
    if (prev) prev.classList.remove("cur");
    const node = dry.el.querySelector(`.dl[data-li="${i}"]`);
    node.classList.add("cur");
    const box = dry.el.querySelector(".scroll");
    box.scrollTo({ top: node.offsetTop - box.offsetTop - box.clientHeight / 2 + node.offsetHeight / 2, behavior: instant ? "auto" : "smooth" });
    dry.cur = i;
  }
  function dryPlayFrom(i) {
    if (!dry) return;
    if (i >= dry.lines.length) { dryStop(); toast("Xong cả chặng 🎉"); return; }
    setDryCur(i);
    speak(dry.lines[i].text, { onend: () => { if (dry && dry.playing) setTimeout(() => dry && dry.playing && dryPlayFrom(dry.cur + 1), 350); } });
  }
  function dryStop() { if (!dry) return; dry.playing = false; stopSpeak(); $("#dryplay").textContent = "▶"; }
  function closeDry() {
    if (!dry) return;
    stopSpeak(); clearInterval(dry.timer); dry.el.remove(); dry = null;
    document.body.classList.remove("hide-tabs");
  }

  /* ================= LOGS ================= */
  const wstate = (term) => S.words[term] || { extra: 0, streak: 0, lastDay: null, lastWrongDay: null };
  const errCount = (w) => w.errorCount + (wstate(w.term).extra || 0);
  const mastered = (w) => (wstate(w.term).streak || 0) >= 3;

  function mark(term, ok) {
    const st = { ...wstate(term) };
    const d = today();
    if (ok) {
      if (st.lastDay !== d) { st.streak = (st.streak || 0) + 1; st.lastDay = d; }
    } else {
      st.streak = 0; st.lastDay = d;
      if (st.lastWrongDay !== d) { st.extra = (st.extra || 0) + 1; st.lastWrongDay = d; }
    }
    S.words[term] = st; save();
    return st;
  }

  function syllables(w) {
    const groups = w.groups || [];
    const words = w.easy.split(/\s+/).filter(Boolean);
    const out = [];
    words.forEach((wd, wi) => {
      if (wi) out.push({ gap: true });
      const parts = wd.split("-").filter(Boolean);
      parts.forEach((p, pi) => {
        const letters = p.replace(/[^A-Za-zÀ-ỹĐđ]/g, "");
        const stressed = parts.length > 1 && letters && letters === letters.toUpperCase() && /[A-ZÀ-ỸĐ]/.test(letters);
        let role = parts.length === 1 ? "1 âm" : stressed ? "nhấn ở đây" : "đọc nhẹ";
        const isEnd = pi === parts.length - 1;
        let end = false;
        if (isEnd && groups.includes(1) && wi === words.length - 1) { role = "bật âm cuối"; end = true; }
        if (isEnd && groups.includes(5) && /ed\b/i.test(w.term.split(/\s+/)[wi] || "")) { role = "đuôi -ed"; end = true; }
        if (groups.includes(3) && /th/i.test(p)) role = "lưỡi giữa răng";
        out.push({ text: p, stressed, role, end });
      });
    });
    return out;
  }

  let logsSeg = "practice";
  let listFilter = "all";
  let deck = null;

  function buildDeck(filter, all) {
    let ws = WORDS.filter((w) => !mastered(w));
    if (filter && filter !== "all") ws = ws.filter((w) => w.groups.includes(+filter));
    ws.sort((a, b) => errCount(b) - errCount(a) || (wstate(a.term).streak || 0) - (wstate(b.term).streak || 0)
      || String(wstate(a.term).lastDay || "").localeCompare(String(wstate(b.term).lastDay || "")));
    return { words: all ? ws : ws.slice(0, 10), i: 0, revealed: false, ok: 0, bad: 0, filter };
  }

  function viewLogs() {
    const totalErr = WORDS.filter((w) => errCount(w) >= 2 && !mastered(w)).length;
    const mast = WORDS.filter(mastered).length;
    let h = `<header class="brand"><h1>Logs</h1><p>Sổ lỗi phát âm &amp; câu cần sửa · buổi ${D.sessions.map((s) => s.date.split("-").reverse().slice(0, 2).join("/")).join(", ")}</p></header>`;
    h += `<div class="seg">
      <button class="${logsSeg === "practice" ? "on" : ""}" data-act="seg" data-k="practice">Luyện từ</button>
      <button class="${logsSeg === "fixes" ? "on" : ""}" data-act="seg" data-k="fixes">Câu cần sửa</button>
      <button class="${logsSeg === "list" ? "on" : ""}" data-act="seg" data-k="list">Sổ từ</button></div>`;

    if (logsSeg === "practice") {
      h += `<div class="stats">
        <div class="stat"><div class="n">${WORDS.length}</div><div class="l">từ trong sổ</div></div>
        <div class="stat rose"><div class="n">${totalErr}</div><div class="l">sai ≥ 2 lần</div></div>
        <div class="stat teal"><div class="n">${mast}</div><div class="l">đã ổn ✅</div></div></div>`;
      h += `<div class="section-title">Chọn nhóm lỗi để luyện</div><div class="chips">
        <button class="chip ${listFilter === "all" ? "on" : ""}" data-act="filter" data-k="all">Tất cả</button>` +
        GROUPS.map((g) => `<button class="chip ${listFilter === String(g.id) ? "on" : ""}" data-act="filter" data-k="${g.id}">${g.id}. ${esc(g.title)}</button>`).join("") + `</div>`;
      const left = WORDS.filter((w) => !mastered(w) && (listFilter === "all" || w.groups.includes(+listFilter))).length;
      h += `<div class="card" style="margin-top:8px">
        <div class="row"><div class="grow"><div style="font-weight:700;font-size:17px">Lượt luyện hôm nay</div>
        <div class="muted small">${Math.min(10, left)} từ, ưu tiên từ sai nhiều nhất · còn ${left} từ chưa ổn</div></div></div>
        <div style="display:grid;gap:8px;margin-top:14px">
          <button class="btn primary" data-act="start">Bắt đầu luyện 10 từ →</button>
          <button class="btn ghost" data-act="start" data-all="1">Luyện hết ${left} từ</button></div></div>`;
      h += `<div class="section-title">5 lỗi hay gặp — đọc lại trước buổi demo</div>`;
      h += GROUPS.map((g) => `<div class="card err-group"><div class="gnum">${g.id}</div><div class="grow">
        <div class="gt">${esc(g.title)}</div><div class="gf">${md(g.fix)}</div>
        <div class="small muted" style="margin-top:6px">${g.words.map(esc).join(" · ")}</div></div></div>`).join("");
      h += `<p class="small muted" style="margin:16px 4px 0">Quy tắc: đọc sai thì tăng số lần <b>Sai</b> (tối đa 1 lần/ngày). Đọc đúng <b>3 buổi liên tiếp</b> thì thành ✅ Đã ổn.</p>`;
    } else if (logsSeg === "fixes") {
      h += FIXES.map((f, fi) => `<div class="card fix">
        <div class="code">${esc(f.code)} · ${esc(f.session.split("-").reverse().join("/"))}</div>
        <div class="tt">${esc(f.title)}</div>
        <div class="said"><span class="lb">❌ ĐÃ NÓI</span>${md(f.said, { noItalic: true })}</div>
        <div class="better"><span class="lb">✅ NÓI LẠI</span>` +
          f.better.map((b, bi) => `<button class="bl" data-act="sayfix" data-f="${fi}" data-b="${bi}"><span class="spk">🔊</span><span>${md(b, { noItalic: true })}</span></button>`).join("") +
          f.alt.map((a) => `<div class="alt">Hoặc: ${md(a, { noItalic: true })}</div>`).join("") + `</div>
        <ul class="why">${f.why.map((w) => `<li>${md(w)}</li>`).join("")}</ul>
        ${f.quickRead ? `<div class="qr" style="margin:10px 0 0"><span class="k">🔊 Đọc nhanh:</span> ${md(f.quickRead, { noItalic: true })}</div>` : ""}</div>`).join("");
      if (PHRASES.length) {
        h += `<div class="section-title">Câu ngắn dùng lại được</div><div class="card">` +
          PHRASES.map((p, pi) => `<button class="line" data-act="sayphrase" data-k="${pi}"><span class="spk">🔊</span><span>${md(p.en)}<br><span class="small muted">${esc(p.vi)}</span></span></button>`).join("") + `</div>`;
      }
    } else {
      h += `<div class="chips" style="margin-top:12px">` +
        [["all", "Tất cả"], ["prio", "Sai ≥ 2"], ["ok", "Đã ổn"], ...GROUPS.map((g) => [String(g.id), `${g.id}. ${g.title}`])]
          .map(([k, l]) => `<button class="chip ${listFilter === k ? "on" : ""}" data-act="filter" data-k="${k}">${esc(l)}</button>`).join("") + `</div>`;
      let ws = WORDS.slice();
      if (listFilter === "prio") ws = ws.filter((w) => errCount(w) >= 2 && !mastered(w));
      else if (listFilter === "ok") ws = ws.filter(mastered);
      else if (listFilter !== "all") ws = ws.filter((w) => w.groups.includes(+listFilter));
      ws.sort((a, b) => errCount(b) - errCount(a));
      h += `<div class="card" style="padding:4px 14px;margin-top:8px">` + (ws.length ? ws.map((w) => {
        const st = wstate(w.term);
        const e = errCount(w);
        return `<button class="wordrow" data-act="openword" data-t="${esc(w.term)}"><div class="grow">
          <div class="w">${esc(w.term)}</div><div class="e">${esc(w.easy)} · ${esc(w.ipa)}</div></div>
          ${mastered(w) ? `<span class="badge teal">✅ Đã ổn</span>` : `<div class="dots">${[0, 1, 2].map((k) => `<i class="${k < (st.streak || 0) ? "on" : ""}"></i>`).join("")}</div>
          <span class="badge ${e >= 2 ? "rose" : "grey"}">Sai ${e}</span>`}</button>`;
      }).join("") : `<p class="muted" style="padding:14px 0">Chưa có từ nào ở mục này.</p>`) + `</div>`;
    }
    return h;
  }

  function viewPractice() {
    if (!deck) deck = buildDeck("all");
    if (!deck.words.length) {
      return `<div class="subbar"><button class="iconbtn" data-go="logs">‹</button><div class="t">Luyện từ</div></div>
        <div class="done-screen"><div class="big">🎉</div><h2>Không còn từ nào cần luyện</h2>
        <p class="muted">Tất cả từ ở nhóm này đã ổn.</p><button class="btn primary" data-go="logs">Về Logs</button></div>`;
    }
    if (deck.i >= deck.words.length) {
      return `<div class="subbar"><button class="iconbtn" data-go="logs">‹</button><div class="t">Xong lượt luyện</div></div>
        <div class="done-screen"><div class="big">${deck.bad ? "💪" : "🎉"}</div><h2>Xong ${deck.words.length} từ!</h2>
        <p class="muted">✅ Đúng ${deck.ok} · 😕 Còn sai ${deck.bad}</p>
        <div style="display:grid;gap:8px;margin-top:20px">
        <button class="btn primary" data-act="start">Luyện lượt nữa</button>
        <button class="btn ghost" data-go="logs">Về Logs</button></div></div>`;
    }
    const w = deck.words[deck.i];
    const st = wstate(w.term);
    const pct = Math.round((deck.i / deck.words.length) * 100);
    const groupNames = w.groups.map((g) => GROUPS.find((x) => x.id === g)).filter(Boolean);
    let h = `<div class="subbar"><button class="iconbtn" data-go="logs">‹</button>
      <div class="t">Luyện phát âm<small>Từ ${deck.i + 1}/${deck.words.length}</small></div>
      <span class="badge ${errCount(w) >= 2 ? "rose" : "grey"}">Sai ${errCount(w)}</span></div>
      <div class="pc-top"><div class="grow bar"><i style="width:${pct}%"></i></div><span>${pct}%</span></div>
      <div class="pc"><div class="row"><span class="lab grow">${deck.revealed ? "Giải phẫu âm tiết" : "Thử thách · tự đọc trước"}</span>
      <div class="dots">${[0, 1, 2].map((k) => `<i class="${k < (st.streak || 0) ? "on" : ""}"></i>`).join("")}</div></div>
      <div class="word">${esc(w.term)}</div>
      <div class="ex">${md(w.example)}</div>`;

    if (!deck.revealed) {
      h += `<div class="ask">🗣️ <b>Đọc to từ này 2 lần.</b><br>Từ này có mấy âm tiết? Nhấn ở âm nào?` +
        (groupNames.length ? `<br><span class="small">Bạn hay mắc: ${groupNames.map((g) => `<b>${esc(g.title)}</b>`).join(", ")}</span>` : "") + `</div>
        <div class="spacer"></div>
        <button class="btn primary" style="margin-top:18px" data-act="reveal">Xem cách đọc chuẩn</button></div>`;
    } else {
      const syl = syllables(w);
      h += `<div class="syl">` + syl.map((s) => s.gap ? `<span class="gap"></span>` :
        `<div class="c ${s.stressed ? "st" : ""} ${s.end ? "end" : ""}"><div class="x">${esc(s.text)}</div><div class="r">${esc(s.role)}</div></div>`).join("") + `</div>
        <div class="tipbox"><span class="k">💡 Lưu ý:</span> ${md(w.tip)}<br><span class="k">Nhấn:</span> ${esc(w.stress)}</div>
        <div class="spacer"></div>
        <div class="std"><div class="grow"><div class="k">ĐỌC CHUẨN</div><div class="v">${esc(w.ipa)}</div></div>
          <button data-act="sayword" data-r="0.6">🐢 Chậm</button><button data-act="sayword" data-r="0.95">🔊</button></div>
        <button class="btn ghost" style="margin-top:10px;height:44px;font-size:14px" data-act="sayex">🔊 Nghe câu mẫu</button></div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px">
          <button class="btn bad" data-act="grade" data-ok="0">😕 Vẫn sai</button>
          <button class="btn ok" data-act="grade" data-ok="1">✅ Đọc đúng</button></div>`;
    }
    return h;
  }

  /* ================= Tab sắp có ================= */
  function viewSoon(name, icon, desc) {
    return `<header class="brand"><h1>${esc(name)}</h1></header><div class="soon"><div class="big">${icon}</div>
      <h3>Sắp có</h3><p>${esc(desc)}</p></div>`;
  }

  /* ================= Render ================= */
  function render() {
    route = parseHash();
    const v = $("#view");
    let html = "";
    const p = route.parts;
    if (route.tab === "demo") html = p[0] ? viewStep(p[0], parseInt(p[1] || "0", 10)) : viewDemoHome();
    else if (route.tab === "logs") html = p[0] === "practice" ? viewPractice() : viewLogs();
    else if (route.tab === "qa") html = viewSoon("Q&A", "💬", "Đề 1 cá nhân hóa (40 câu), Đề 2–6 và 7 Communication Topics, dạng thẻ luyện nói A1 / A1–A2 / A2+.");
    else if (route.tab === "journal") html = viewSoon("Journal", "📔", "4 bài nhật ký song ngữ và bài ADLC, luyện kiểu Shadowing cuộn từng câu.");
    else html = viewSoon("Thêm", "📚", "Profile & lộ trình, 360 động từ bất quy tắc, tình huống công sở.");
    v.innerHTML = html;
    v.classList.toggle("has-subbar", !!v.querySelector(".subbar"));
    document.body.classList.toggle("hide-tabs", !!v.querySelector(".dock") || (route.tab === "logs" && p[0] === "practice"));
    document.querySelectorAll(".tabs button").forEach((b) => b.classList.toggle("on", b.dataset.tab === route.tab));
  }
  const rerender = () => { const y = window.scrollY; render(); window.scrollTo(0, y); };

  /* ================= Sự kiện ================= */
  document.addEventListener("click", (e) => {
    const t = e.target.closest("[data-go],[data-act],[data-tab]");
    if (!t || t.disabled) return;
    if (t.dataset.tab) { go(t.dataset.tab); window.scrollTo(0, 0); return; }
    if (t.dataset.go) {
      const g = t.dataset.go;
      const m = g.match(/^demo\/(c\d+)\/(-?\d+)$/);
      if (m && (+m[2] < 0)) return;
      go(g); window.scrollTo(0, 0); return;
    }
    const a = t.dataset.act;
    const cur = route.parts;
    switch (a) {
      case "expand": t.classList.toggle("collapsed"); break;
      case "toggle": S.settings[t.dataset.k] = !S.settings[t.dataset.k]; save(); rerender(); break;
      case "rate": {
        const rates = [0.75, 0.9, 1];
        S.settings.rate = rates[(rates.indexOf(S.settings.rate) + 1) % rates.length]; save();
        document.querySelectorAll('[data-act="rate"]').forEach((b) => { b.textContent = `Tốc độ ${S.settings.rate}x`; });
        break;
      }
      case "say": {
        const st = DEMOS.find((c) => c.id === cur[0]).steps[parseInt(cur[1] || "0", 10)];
        document.querySelectorAll(".line.speaking").forEach((n) => n.classList.remove("speaking"));
        t.classList.add("speaking");
        speak(st.en[+t.dataset.k], { onend: () => t.classList.remove("speaking") });
        break;
      }
      case "playall": {
        const st = DEMOS.find((c) => c.id === cur[0]).steps[parseInt(cur[1] || "0", 10)];
        const nodes = document.querySelectorAll(".say .line");
        speakSeq(st.en, (k) => { nodes.forEach((n) => n.classList.remove("speaking")); nodes[k].classList.add("speaking"); nodes[k].scrollIntoView({ block: "center", behavior: "smooth" }); },
          () => nodes.forEach((n) => n.classList.remove("speaking")));
        break;
      }
      case "donestep": {
        const c = DEMOS.find((x) => x.id === t.dataset.cid);
        const i = +t.dataset.i;
        S.steps[stepKey(c.id, i)] = today(); save();
        if (i < c.steps.length - 1) { go(`demo/${c.id}/${i + 1}`); window.scrollTo(0, 0); }
        else {
          const nx = DEMOS[DEMOS.indexOf(c) + 1];
          toast(nx ? `Xong ${c.title}! Sang chặng tiếp theo` : "Xong toàn bộ kịch bản 🎉");
          go(nx ? `demo/${nx.id}/0` : "demo"); window.scrollTo(0, 0);
        }
        break;
      }
      case "dry": stopSpeak(); openDry(t.dataset.cid, +t.dataset.i); break;
      case "closedry": closeDry(); rerender(); break;
      case "dryvi":
        S.settings.vi = !S.settings.vi; save();
        t.classList.toggle("on", S.settings.vi);
        dry.el.querySelectorAll(".vi-dry").forEach((n) => { n.hidden = !S.settings.vi; });
        break;
      case "dryplay":
        if (dry.playing) dryStop();
        else { dry.playing = true; t.textContent = "⏸"; dryPlayFrom(dry.cur); }
        break;
      case "drynext": if (dry.playing) { stopSpeak(); dryPlayFrom(dry.cur + 1); } else setDryCur(dry.cur + 1); break;
      case "dryprev": if (dry.playing) { stopSpeak(); dryPlayFrom(dry.cur - 1); } else setDryCur(dry.cur - 1); break;
      case "seg": logsSeg = t.dataset.k; listFilter = "all"; rerender(); break;
      case "filter": listFilter = t.dataset.k; rerender(); break;
      case "start": {
        const f = ["all", "1", "2", "3", "4", "5"].includes(listFilter) ? listFilter : "all";
        deck = buildDeck(f, t.dataset.all === "1");
        go("logs/practice"); if (location.hash === "#logs/practice") render(); window.scrollTo(0, 0);
        break;
      }
      case "openword": {
        const w = WORDS.find((x) => x.term === t.dataset.t);
        deck = { words: [w], i: 0, revealed: true, ok: 0, bad: 0, filter: "all" };
        go("logs/practice"); window.scrollTo(0, 0);
        break;
      }
      case "reveal": deck.revealed = true; rerender(); speak(deck.words[deck.i].term, { rate: 0.8 }); break;
      case "sayword": speak(deck.words[deck.i].term, { rate: +t.dataset.r }); break;
      case "sayex": speak(deck.words[deck.i].example); break;
      case "grade": {
        const ok = t.dataset.ok === "1";
        const w = deck.words[deck.i];
        const st = mark(w.term, ok);
        if (ok) deck.ok++; else deck.bad++;
        if (ok && st.streak >= 3) toast(`✅ ${w.term} — đã ổn!`);
        else if (ok) toast(`Đúng ${st.streak}/3 buổi`);
        deck.i++; deck.revealed = false; stopSpeak(); render(); window.scrollTo(0, 0);
        break;
      }
      case "sayfix": speak(FIXES[+t.dataset.f].better[+t.dataset.b]); break;
      case "sayphrase": speak(PHRASES[+t.dataset.k].en); break;
    }
  });

  document.addEventListener("click", (e) => {
    const l = e.target.closest(".dry .dl");
    if (!l || !dry) return;
    const i = +l.dataset.li;
    if (dry.playing) { stopSpeak(); dryPlayFrom(i); } else setDryCur(i);
  });

  if ("serviceWorker" in navigator && location.protocol === "https:") {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
  render();
})();
