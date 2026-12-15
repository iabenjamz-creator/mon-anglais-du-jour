/* ============================================================
   Mon anglais du jour — application
   10 minutes par jour, tout à l'oral.
   - Les leçons viennent de data/lessons.json (une par jour).
   - La progression reste dans le téléphone (localStorage), avec un code
     de sauvegarde pour la transférer sur un autre appareil.
   - La voix est celle du téléphone (speechSynthesis, voix anglaise).
   ============================================================ */

"use strict";

/* ---------- Réglages généraux ---------- */
const APP_VERSION = "2.0.0";
const LS_KEY = "mad2";               // progression
const LS_SESSION = "mad2-session";   // la séance en cours (pour reprendre après une interruption)
const SRS_INTERVALS = [0, 1, 3, 7, 14, 30];   // jours avant de revoir une phrase, selon sa « boîte »
const THEMES = {
  1: "Les bases", 2: "Hôtel & resto", 3: "Se déplacer", 4: "Achats & soucis", 5: "Small talk",
  6: "Parler de soi", 7: "Raconter", 8: "Projets", 9: "Décrire", 10: "Donner son avis",
  11: "Expliquer un problème", 12: "Téléphone", 13: "Sorties", 14: "Rencontres", 15: "Imprévus", 16: "Révisions"
};
const PODCASTS = [
  { n: "L'anglais pas à pas (MosaLingua)", d: "5 à 8 min, astuces en français", u: "https://www.mosalingua.com/podcast-anglais-pas-a-pas/" },
  { n: "Destination : anglais ! (Babbel)", d: "15-20 min, pour les francophones qui démarrent, sur Spotify ou Apple Podcasts" }
];

/* ---------- Petits outils ---------- */
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pad = n => String(n).padStart(2, "0");
const dateKey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const todayKey = () => dateKey(new Date());
const addDays = (key, n) => { const d = new Date(key + "T12:00:00"); d.setDate(d.getDate() + n); return dateKey(d); };
const daysBetween = (a, b) => Math.round((new Date(b + "T12:00:00") - new Date(a + "T12:00:00")) / 86400000);
function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed) { let a = hash(seed); return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function shuffle(arr, r = Math.random) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const sleep = ms => new Promise(res => setTimeout(res, ms));
const ruleHtml = x => esc(x).replace(/&lt;b&gt;/g, "<b>").replace(/&lt;\/b&gt;/g, "</b>");
const plural = (n, s, p) => n > 1 ? p : s;

const SVG_PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l12-7.5z"/></svg>';
const SVG_STOP = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>';
const SVG_TICK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12.5l5 5 11-11"/></svg>';
const playBtn = (text, cls = "") => `<button class="play ${cls}" data-say="${esc(text)}" aria-label="Écouter">${SVG_PLAY}</button>`;

/* ---------- Voix ---------- */
const synth = window.speechSynthesis || null;
let voices = [];
let keepUtter = null;      // garder une référence : sinon Safari peut couper la voix en plein milieu
let playTok = 0;           // jeton pour arrêter une lecture en série
let playing = false;

function loadVoices() { try { voices = synth ? (synth.getVoices() || []) : []; } catch (e) { voices = []; } }
if (synth) { loadVoices(); try { synth.onvoiceschanged = () => { loadVoices(); if (location.hash === "#bilan") renderBilan(); }; } catch (e) {} }
function englishVoices() { return voices.filter(v => /^en([-_]|$)/i.test(v.lang)); }
function pickVoice() {
  const list = englishVoices();
  if (!list.length) return null;
  const pref = S.settings.voice && list.find(v => v.voiceURI === S.settings.voice || v.name === S.settings.voice);
  if (pref) return pref;
  const gb = list.filter(v => /^en[-_]GB/i.test(v.lang));
  return gb.find(v => /Daniel|Kate|Serena|Oliver|Arthur|Martha|Google UK English Female/i.test(v.name)) || gb[0]
    || list.find(v => /^en[-_](US|AU|IE)/i.test(v.lang)) || list[0];
}
function stopAll() { playTok++; playing = false; if (synth) { try { synth.cancel(); } catch (e) {} } document.querySelectorAll(".now").forEach(el => el.classList.remove("now")); updatePlayAllButtons(); }
function speakOnce(text) {
  return new Promise(resolve => {
    if (!synth) return resolve(false);
    let finished = false;
    const end = ok => { if (finished) return; finished = true; clearTimeout(guard); resolve(ok); };
    try {
      synth.cancel();
      const u = new SpeechSynthesisUtterance(text);
      const v = pickVoice();
      u.lang = v ? v.lang : "en-GB";
      if (v) u.voice = v;
      u.rate = S.settings.slow ? 0.72 : 0.9;
      u.pitch = 1;
      u.onend = () => end(true);
      u.onerror = () => end(false);
      keepUtter = u;
      // Petite pause après cancel() : sur iPhone, parler immédiatement après annule parfois la phrase.
      setTimeout(() => { try { synth.speak(u); if (synth.paused) synth.resume(); } catch (e) { end(false); } }, 60);
    } catch (e) { end(false); }
    // Garde-fou : si onend ne vient jamais (bug connu d'iOS), on libère quand même.
    const guard = setTimeout(() => end(true), 1500 + text.split(/\s+/).length * (S.settings.slow ? 900 : 650));
  });
}
function speak(text) { stopAll(); speakOnce(text); }
/* Lecture en série : chaque phrase est lue, puis un silence pour la répéter, puis relue. */
async function playAll(items, repeats = 2) {
  stopAll();
  const tok = playTok;
  playing = true; updatePlayAllButtons();
  for (const it of items) {
    for (let r = 0; r < repeats; r++) {
      if (tok !== playTok) return;
      highlight(it.sel);
      await speakOnce(it.text);
      if (tok !== playTok) return;
      await sleep(Math.max(2200, it.text.split(/\s+/).length * 520));
    }
  }
  if (tok === playTok) { playing = false; highlight(null); updatePlayAllButtons(); }
}
function highlight(sel) { document.querySelectorAll(".now").forEach(el => el.classList.remove("now")); if (sel) { const el = document.querySelector(sel); if (el) { el.classList.add("now"); el.scrollIntoView({ block: "nearest", behavior: "smooth" }); } } }
function updatePlayAllButtons() { document.querySelectorAll("[data-playall]").forEach(b => { b.innerHTML = playing ? SVG_STOP + " Stop" : SVG_PLAY + " Tout écouter"; }); }

/* ---------- Données ---------- */
let LESSONS = [];        // toutes les leçons, triées par jour
let ALL = [];            // toutes les phrases : {key, day, en, fr, pr, q, qf}
let QLINES = [];         // ce que les gens disent à Ben : {day, en, fr}
let META = { startDay: 1 };

function indexLessons(list) {
  LESSONS = list.filter(l => l && Number.isInteger(l.day) && Array.isArray(l.p)).sort((a, b) => a.day - b.day);
  ALL = []; QLINES = [];
  for (const l of LESSONS) {
    l.p.forEach((p, i) => {
      ALL.push({ key: `d${l.day}p${i + 1}`, day: l.day, en: p[0], fr: p[1], pr: p[2] || "", q: p[3] || "", qf: p[4] || "" });
      if (p[3] && p[4]) QLINES.push({ day: l.day, en: p[3], fr: p[4] });
    });
  }
}
const lessonFor = d => LESSONS.find(l => l.day === d) || null;
const maxDay = () => LESSONS.length ? LESSONS[LESSONS.length - 1].day : 0;
const phrasesOfDay = d => ALL.filter(p => p.day === d);
const themeOf = l => l.theme || THEMES[l.w] || "Suite";

async function loadLessons() {
  const url = "./data/lessons.json?v=" + todayKey();
  try {
    const r = await fetch(url, { cache: "no-store" });
    if (!r.ok) throw new Error(r.status);
    const j = await r.json();
    META = Object.assign({ startDay: 1 }, j.meta || {});
    indexLessons(j.lessons || []);
    try { localStorage.setItem("mad2-lessons", JSON.stringify(j)); } catch (e) {}
    return true;
  } catch (e) {
    try { const s = localStorage.getItem("mad2-lessons"); if (s) { const j = JSON.parse(s); META = Object.assign({ startDay: 1 }, j.meta || {}); indexLessons(j.lessons || []); return true; } } catch (x) {}
    return false;
  }
}

/* ---------- Progression ---------- */
let S = freshState();
function freshState() { return { v: 2, day: 0, started: null, done: {}, srs: {}, settings: { voice: "", slow: false }, lastQuiz: [] }; }
function loadState() {
  try { const s = localStorage.getItem(LS_KEY); if (s) { const p = JSON.parse(s); if (p && p.v === 2) S = Object.assign(freshState(), p, { settings: Object.assign({ voice: "", slow: false }, p.settings || {}) }); } } catch (e) {}
}
function save() { try { localStorage.setItem(LS_KEY, JSON.stringify(S)); } catch (e) {} }
function streak(done) {
  let n = 0; let d = todayKey();
  if (!done[d]) { d = addDays(d, -1); if (!done[d]) return 0; }
  while (done[d]) { n++; d = addDays(d, -1); }
  return n;
}
const learnedPhrases = () => ALL.filter(p => p.day < S.day);
const learnedCount = () => learnedPhrases().length;
const masteredCount = () => learnedPhrases().filter(p => (S.srs[p.key] || {}).b >= 4).length;

/* Révision espacée (système de boîtes) */
function srsGet(key) { return S.srs[key] || { b: 0, due: todayKey() }; }
function srsKnow(key) { const c = srsGet(key); const b = Math.min(SRS_INTERVALS.length - 1, (c.b || 0) + 1); S.srs[key] = { b, due: addDays(todayKey(), SRS_INTERVALS[b]) }; }
function srsAgain(key) { S.srs[key] = { b: 1, due: addDays(todayKey(), 1) }; }
function srsMiss(key) { const c = srsGet(key); const b = Math.max(1, (c.b || 1) - 1); S.srs[key] = { b, due: addDays(todayKey(), 1) }; }
function srsLearn(key) { if (!S.srs[key]) S.srs[key] = { b: 1, due: addDays(todayKey(), 1) }; }
function dueList(day) {
  const t = todayKey();
  const pool = ALL.filter(p => p.day < day);
  const due = pool.filter(p => srsGet(p.key).due <= t).sort((a, b) => (srsGet(a.key).b - srsGet(b.key).b) || (srsGet(a.key).due < srsGet(b.key).due ? -1 : 1));
  return { pool, due };
}

/* ---------- La séance du jour ---------- */
let session = null;
let extraRequested = false;   // « Faire une leçon de plus » après une journée déjà faite
let libQuery = "", libTheme = "";
let timer = { left: 600, id: null };

function buildSession() {
  const day = S.day;
  const lesson = lessonFor(day);
  const r = rng(todayKey() + "-d" + day);
  // La journée est « faite » dès qu'une leçon a été terminée aujourd'hui, sauf si on en a demandé une de plus.
  const doneToday = !!S.done[todayKey()] && !extraRequested;
  session = { day, lesson, sig: signature(), finished: doneToday, step: doneToday ? 5 : 1, repeated: {}, revShown: {}, revAns: {}, qi: 0, qAns: {}, qScore: 0, gsay: {}, news: [], review: [], quiz: [] };
  if (!lesson) return session;
  session.news = phrasesOfDay(day);
  // Révision : d'abord ce qui est dû, puis on complète avec des phrases anciennes.
  const { pool, due } = dueList(day);
  let review = due.slice(0, 6);
  if (review.length < 4 && pool.length) {
    const rest = shuffle(pool.filter(p => !review.includes(p)), r);
    while (review.length < Math.min(4, pool.length) && rest.length) review.push(rest.shift());
  }
  session.review = shuffle(review, r);
  session.quiz = buildQuiz(session.news, session.review, day, r);
  restoreSession();
  return session;
}
const signature = () => `${S.day}|${todayKey()}|${S.done[todayKey()] ? 1 : 0}`;
function saveSession() {
  if (!session || session.finished) return;
  const { day, step, repeated, revShown, revAns, qi, qAns, qScore, gsay } = session;
  try { localStorage.setItem(LS_SESSION, JSON.stringify({ date: todayKey(), day, step, repeated, revShown, revAns, qi, qAns, qScore, gsay })); } catch (e) {}
}
function restoreSession() {
  try {
    const s = JSON.parse(localStorage.getItem(LS_SESSION) || "null");
    if (s && s.date === todayKey() && s.day === session.day && !session.finished) Object.assign(session, { step: s.step, repeated: s.repeated || {}, revShown: s.revShown || {}, revAns: s.revAns || {}, qi: s.qi || 0, qAns: s.qAns || {}, qScore: s.qScore || 0, gsay: s.gsay || {} });
  } catch (e) {}
}

/* Quiz : 3 questions « comment dit-on » (on lit la réponse), 2 questions d'écoute (on choisit le sens). */
function buildQuiz(news, review, day, r) {
  const qs = [];
  const sayQ = p => {
    const others = shuffle(ALL.filter(o => o.key !== p.key && o.en !== p.en && o.day <= day), r);
    const near = others.filter(o => o.day === p.day).slice(0, 2);
    const dis = near.concat(others.filter(o => !near.includes(o))).slice(0, 3);
    return { kind: "say", key: p.key, en: p.en, fr: p.fr, pr: p.pr, opts: shuffle([p, ...dis], r).map(o => ({ key: o.key, txt: o.en })) };
  };
  const listenQ = (item, key) => {
    const srcs = QLINES.filter(q => q.day <= day && q.en !== item.en).concat(ALL.filter(p => p.day <= day && p.en !== item.en).map(p => ({ en: p.en, fr: p.fr })));
    const dis = []; const seen = new Set([item.fr]);
    for (const o of shuffle(srcs, r)) { if (!seen.has(o.fr)) { seen.add(o.fr); dis.push(o); } if (dis.length === 2) break; }
    return { kind: "listen", key, en: item.en, fr: item.fr, opts: shuffle([{ fr: item.fr, ok: true }, ...dis.map(o => ({ fr: o.fr, ok: false }))], r) };
  };
  const n = shuffle(news, r), rv = shuffle(review, r);
  n.slice(0, 2).forEach(p => qs.push(sayQ(p)));
  if (rv[0]) qs.push(sayQ(rv[0])); else if (n[2]) qs.push(sayQ(n[2]));
  // Écoute : une réplique qu'on pourrait te dire aujourd'hui, et une phrase apprise.
  const todayQ = QLINES.filter(q => q.day === day);
  if (todayQ.length) qs.push(listenQ(shuffle(todayQ, r)[0], null)); else if (n[3]) qs.push(listenQ(n[3], n[3].key));
  const learnedQ = QLINES.filter(q => q.day < day);
  if (rv[1]) qs.push(listenQ(rv[1], rv[1].key)); else if (learnedQ.length) qs.push(listenQ(shuffle(learnedQ, r)[0], null)); else if (n[4]) qs.push(listenQ(n[4], n[4].key));
  return qs.slice(0, 5);
}

/* ---------- Rendu ---------- */
function render() {
  if (!session || session.sig !== signature()) buildSession();
  const st = streak(S.done);
  $("#streak-n").textContent = st;
  $("#streak").classList.toggle("off", st === 0);
  renderToday();
  renderPhrases();
  renderBilan();
}

function renderToday() {
  const v = $("#view-today");
  if (!LESSONS.length) { v.innerHTML = `<section class="card"><h2>Pas de leçons</h2><p class="lead">Le fichier des leçons n'a pas pu être chargé. Vérifie la connexion et recharge la page.</p></section>`; return; }
  if (!S.day) { v.innerHTML = renderWelcome(); return; }
  const s = session;
  const rec = S.done[todayKey()];
  const showDay = (s.finished && rec) ? rec.day : s.day;   // une fois la journée faite, le ticket reste sur la leçon terminée
  const d = lessonFor(showDay);
  const dateStr = new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
  const total = Math.max(maxDay(), s.day);
  const weeks = Math.ceil(total / 7);
  const doneDays = Math.min(S.day - 1, total);
  const bars = Array.from({ length: weeks }, (_, k) => { const dIn = Math.max(0, Math.min(7, doneDays - 7 * k)); const cur = Math.ceil(showDay / 7) === k + 1; return `<i class="${cur ? "now" : ""}" style="--f:${Math.round(dIn / 7 * 100)}%"></i>`; }).join("");
  const learned = learnedCount();
  let html = `
  <section class="ticket" aria-label="Jour ${showDay}">
    <div class="ticket-top">
      <div class="stamp"><div class="lbl">Jour</div><div class="num">${pad(showDay)}</div></div>
      <div class="ticket-info">
        <div class="eyebrow">${d ? "Semaine " + d.w + " · " + esc(themeOf(d)) : "Leçon en préparation"}</div>
        <h1>${d ? esc(d.t) : "La suite arrive"}</h1>
        <div class="date">${esc(dateStr)} · 10 min</div>
      </div>
    </div>
    <div class="ticket-cut"></div>
    <div class="ticket-bottom">
      <div class="bar" aria-hidden="true">${bars}</div>
      <div class="bar-lbl"><span>${learned} ${plural(learned, "phrase apprise", "phrases apprises")}</span><span>${doneDays} / ${total} jours</span></div>
    </div>
  </section>`;
  if (!d && !s.finished) {
    html += `<section class="card"><div class="eyebrow">Jour ${s.day}</div><h2>La leçon du jour n'est pas encore là</h2><p class="lead">Les leçons sont ajoutées à l'avance, mais tu as rattrapé le stock. Elle sera disponible demain matin ; en attendant, révise tes phrases.</p><div class="actions"><button class="btn primary" data-tab="phrases">Revoir mes phrases</button></div></section>`;
  } else if (s.finished || s.step === 5) {
    html += renderDone();
  } else {
    html += renderStepper();
    if (s.step === 1) html += renderNew();
    else if (s.step === 2) html += renderReview();
    else if (s.step === 3) html += renderQuiz();
    else if (s.step === 4) html += renderGrammar();
  }
  v.innerHTML = html;
  updatePlayAllButtons();
}

function renderWelcome() {
  const start = Math.min(Math.max(1, welcomeDay || META.startDay || 1), Math.max(1, maxDay()));
  const l = lessonFor(start);
  return `<section class="card welcome">
    <div class="eyebrow">Bienvenue</div>
    <h2>10 minutes par jour, tout à l'oral</h2>
    <p class="lead">Chaque jour : 5 phrases à écouter et répéter, une révision de celles d'avant, un petit quiz d'écoute et une règle de grammaire. Rien à écrire.</p>
    <div class="field"><label>On commence au jour</label>
      <div class="counter"><button data-welcome="-1" aria-label="Jour précédent">−</button><span class="v">${start}</span><button data-welcome="1" aria-label="Jour suivant">+</button></div>
      <div class="note">${l ? esc(l.t) + " · " + esc(themeOf(l)) : ""}</div>
    </div>
    <div class="actions" style="justify-content:center"><button class="btn primary" data-start="${start}">C'est parti</button></div>
    <p class="note">Tu as déjà un code de sauvegarde ? Tu pourras le coller dans l'onglet Bilan.</p>
  </section>`;
}
let welcomeDay = 0;

function renderStepper() {
  const s = session;
  const steps = [["1", "Écouter"], ["2", "Réviser"], ["3", "Quiz"], ["4", "Grammaire"]];
  return `<nav class="stepper" aria-label="Étapes">${steps.map(([n, l], i) => {
    const st = i + 1; const cls = st === s.step ? "cur" : (st < s.step ? "ok" : "");
    return `<button class="${cls}" data-step="${st}" ${st > s.step ? "disabled" : ""}><span class="n">${st < s.step ? "✓" : n}</span>${l}</button>`; }).join("")}</nav>`;
}

function renderNew() {
  const s = session;
  const allDone = s.news.every((p, i) => s.repeated[i]);
  return `<section class="card">
    <div class="eyebrow">Étape 1 · 3 min</div>
    <div class="rowhead"><h2>5 nouvelles phrases</h2>${speedToggle()}</div>
    <p class="lead">Écoute chaque phrase, puis dis-la à voix haute trois fois. Coche quand c'est fait. Les syllabes en MAJUSCULES sont celles qu'on appuie.</p>
    ${s.lesson.sc ? `<p class="note">${esc(s.lesson.sc)}</p>` : ""}
    <div class="actions"><button class="btn" data-playall="new">${SVG_PLAY} Tout écouter</button><span class="note">chaque phrase deux fois, avec une pause pour la répéter</span></div>
    <ul class="phrases">${s.news.map((p, i) => `
      <li class="phrase${s.repeated[i] ? " done" : ""}" id="new-${i}">
        ${playBtn(p.en)}
        <div><div class="en">${esc(p.en)}</div><div class="fr">${esc(p.fr)}</div><div class="pron">[${esc(p.pr)}]</div>${p.q ? `<div class="note">On te dit : « ${esc(p.q)} »</div>` : ""}</div>
        <button class="tick" data-tick="${i}" aria-label="Répété trois fois" aria-pressed="${!!s.repeated[i]}">${SVG_TICK}</button>
      </li>`).join("")}</ul>
    <div class="actions"><button class="btn primary" data-next>${allDone ? "Passer à la révision" : "Continuer sans tout cocher"}</button></div>
  </section>`;
}
const speedToggle = () => `<div class="speed" role="group" aria-label="Vitesse de la voix"><button data-speed="0" aria-pressed="${!S.settings.slow}">Normal</button><button data-speed="1" aria-pressed="${!!S.settings.slow}">Lent</button></div>`;

function renderReview() {
  const s = session;
  if (!s.review.length) return `<section class="card">
    <div class="eyebrow">Étape 2 · Révision</div>
    <h2>Rien à réviser aujourd'hui</h2>
    <p class="lead">C'est ton premier jour. À partir de demain, les phrases des jours précédents reviendront ici au bon moment : vite si tu hésites, plus tard si tu les connais.</p>
    <div class="actions"><button class="btn primary" data-next>Passer au quiz</button><button class="btn ghost" data-step="1">Retour</button></div>
  </section>`;
  const answered = s.review.every((p, i) => s.revAns[i]);
  return `<section class="card">
    <div class="eyebrow">Étape 2 · 2 min</div>
    <div class="rowhead"><h2>Révision</h2>${speedToggle()}</div>
    <p class="lead">Dis la phrase en anglais à voix haute, puis vérifie. Sois honnête : « À revoir » la fera revenir dès demain, « Je savais » l'éloigne.</p>
    ${s.review.map((p, i) => {
      const a = s.revAns[i]; const box = srsGet(p.key).b;
      return `<div class="rev${a === "good" ? " good" : a === "again" ? " again" : s.revShown[i] ? " open" : ""}">
        <div class="q">${esc(p.fr)}<small>Jour ${p.day}${box >= 4 ? " · bien connue" : box <= 1 ? " · fragile" : ""}</small></div>
        ${s.revShown[i] ? `<div class="ans">${playBtn(p.en)}<div><div class="en">${esc(p.en)}</div><div class="pron">[${esc(p.pr)}]</div></div></div>
          ${a ? "" : `<div class="choice"><button class="btn good" data-rev="${i}" data-val="good">Je savais</button><button class="btn again" data-rev="${i}" data-val="again">À revoir</button></div>`}`
        : `<div class="actions"><button class="btn" data-show="${i}">Voir la réponse</button></div>`}
      </div>`; }).join("")}
    <div class="actions"><button class="btn primary" data-next ${answered ? "" : "disabled"}>Passer au quiz</button><button class="btn ghost" data-step="1">Retour</button></div>
  </section>`;
}

function renderQuiz() {
  const s = session;
  if (s.qi >= s.quiz.length) {
    const sc = s.qScore, n = s.quiz.length;
    const msg = sc === n ? "Sans faute !" : sc >= n - 1 ? "Très bien." : sc >= 3 ? "Pas mal, ça rentre." : "Ça viendra : ces phrases reviendront en révision.";
    return `<section class="card"><div class="eyebrow">Étape 3 · Quiz</div><div class="score">${sc} / ${n}</div><h2>${msg}</h2>
      <div class="actions"><button class="btn primary" data-next>Passer à la grammaire</button><button class="btn ghost" data-requiz>Refaire le quiz</button></div></section>`;
  }
  const q = s.quiz[s.qi], ans = s.qAns[s.qi];
  let body;
  if (q.kind === "say") {
    body = `<div class="qprompt">Comment dit-on :<span class="big-fr">« ${esc(q.fr)} »</span></div>
      <div class="opts">${q.opts.map((o, i) => { let cls = "opt en"; if (ans) { if (o.key === q.key) cls += " right"; else if (ans.pick === i) cls += " wrong"; } return `<button class="${cls}" data-opt="${i}" ${ans ? "disabled" : ""}>${esc(o.txt)}</button>`; }).join("")}</div>`;
  } else {
    body = `<div class="qprompt">Écoute, puis choisis ce que ça veut dire.</div>
      <div class="listen"><button class="play big" data-say="${esc(q.en)}" aria-label="Écouter la phrase">${SVG_PLAY}</button><span class="hint">Tu peux réécouter autant de fois que tu veux.</span></div>
      <div class="opts">${q.opts.map((o, i) => { let cls = "opt"; if (ans) { if (o.ok) cls += " right"; else if (ans.pick === i) cls += " wrong"; } return `<button class="${cls}" data-opt="${i}" ${ans ? "disabled" : ""}>${esc(o.fr)}</button>`; }).join("")}</div>`;
  }
  return `<section class="card">
    <div class="eyebrow">Étape 3 · 2 min</div>
    <div class="qcount">QUESTION ${s.qi + 1} / ${s.quiz.length} · ${q.kind === "say" ? "DIRE" : "COMPRENDRE"}</div>
    ${body}
    ${ans ? `<div class="feedback ${ans.ok ? "ok" : "ko"}">${playBtn(q.en, "sm")}<div class="txt"><div class="en">${esc(q.en)}</div><div>${ans.ok ? "Exact." : "La bonne réponse : " + esc(q.kind === "say" ? q.en : q.fr)}</div></div></div>
      <div class="actions"><button class="btn primary" data-qnext>${s.qi + 1 < s.quiz.length ? "Question suivante" : "Voir le score"}</button></div>` : ""}
  </section>`;
}

function renderGrammar() {
  const s = session, g = s.lesson.g;
  if (!g) return `<section class="card"><div class="eyebrow">Étape 4</div><h2>Pas de grammaire aujourd'hui</h2><div class="actions"><button class="btn primary" data-finish>Terminer la journée</button></div></section>`;
  const allSaid = (g.say || []).every((_, i) => s.gsay[i]);
  return `<section class="card">
    <div class="eyebrow">Étape 4 · 3 min</div>
    <div class="rowhead"><h2>La règle du jour</h2>${speedToggle()}</div>
    <div class="rule"><div class="lbl">${esc(g.t)}</div>${ruleHtml(g.x)}</div>
    <div class="rowhead"><h3>Écoute et répète</h3><button class="btn" data-playall="gram" style="margin-left:auto">${SVG_PLAY} Tout écouter</button></div>
    <ul class="phrases">${(g.ex || []).map((e, i) => `<li class="phrase" id="gex-${i}" style="grid-template-columns:44px minmax(0,1fr)">${playBtn(e[0])}<div><div class="en">${esc(e[0])}</div><div class="fr">${esc(e[1])}</div><div class="pron">[${esc(e[2] || "")}]</div></div></li>`).join("")}</ul>
    <h3>À toi : dis-le en anglais, puis vérifie</h3>
    ${(g.say || []).map((e, i) => `<div class="rev${s.gsay[i] ? " open" : ""}"><div class="q">${esc(e[1])}</div>
      ${s.gsay[i] ? `<div class="ans">${playBtn(e[0])}<div><div class="en">${esc(e[0])}</div><div class="pron">[${esc(e[2] || "")}]</div></div></div>` : `<div class="actions"><button class="btn" data-gsay="${i}">Voir la réponse</button></div>`}</div>`).join("")}
    <div class="actions"><button class="btn primary" data-finish ${allSaid ? "" : "disabled"}>Terminer la journée</button><button class="btn ghost" data-step="3">Retour</button></div>
  </section>`;
}

function renderDone() {
  const t = todayKey();
  const rec = S.done[t] || { day: S.day - 1 };
  const quiz = typeof rec.quiz === "number" ? rec.quiz : 0;
  const st = streak(S.done);
  const m = Math.floor(timer.left / 60), sec = timer.left % 60;
  const nl = lessonFor(S.day);
  const news = phrasesOfDay(rec.day);
  return `<section class="card">
    <div class="done-hero">
      <div class="eyebrow">Jour ${rec.day} terminé</div>
      <div class="big">${st >= 30 ? "Un mois d'affilée." : st >= 7 ? "Une semaine d'affilée." : st >= 3 ? "Ça devient une habitude." : "C'est fait pour aujourd'hui."}</div>
      <p class="lead">Ferme, et reviens demain. Dix minutes, pas plus.</p>
    </div>
    <div class="stats">
      <div class="stat"><div class="v">${st}</div><div class="l">${plural(st, "jour d'affilée", "jours d'affilée")}</div></div>
      <div class="stat"><div class="v">${quiz}/5</div><div class="l">au quiz</div></div>
      <div class="stat"><div class="v">${learnedCount()}</div><div class="l">phrases apprises</div></div>
    </div>
    <h3>Les phrases du jour</h3>
    <div class="recap">${news.map(p => `<div class="row">${playBtn(p.en, "sm")}<div class="en">${esc(p.en)}</div></div>`).join("")}</div>
    <div class="pod">
      <h3>Et maintenant, 10 min de podcast</h3>
      <ul>${PODCASTS.map(p => `<li>${p.u ? `<a href="${p.u}" target="_blank" rel="noopener">${esc(p.n)}</a>` : esc(p.n)} · ${esc(p.d)}</li>`).join("")}</ul>
      <div class="timer"><div class="clock" aria-live="polite">${m}:${pad(sec)}</div><button class="btn" data-timer>${timer.id ? "Pause" : timer.left === 600 ? "Lancer 10 min" : "Reprendre"}</button>${timer.left !== 600 && !timer.id ? `<button class="btn ghost" data-timer-reset>Remettre à zéro</button>` : ""}</div>
      <button class="toggle${rec.podcast ? " on" : ""}" data-podcast aria-pressed="${!!rec.podcast}"><span class="box">${SVG_TICK}</span>Podcast écouté aujourd'hui</button>
    </div>
    <div class="actions">${nl ? `<button class="btn ghost" data-more>Faire une leçon de plus : ${esc(nl.t)}</button>` : `<span class="note">La leçon suivante arrive demain matin.</span>`}</div>
  </section>`;
}

/* ---------- Mes phrases ---------- */
function renderPhrases() {
  const v = $("#view-phrases");
  const top = Math.min(S.day || 0, maxDay());
  const q = libQuery.trim().toLowerCase();
  const themes = []; for (let d = 1; d <= top; d++) { const l = lessonFor(d); if (l) { const th = themeOf(l); if (!themes.includes(th)) themes.push(th); } }
  let html = `<input class="search" id="lib-search" type="search" placeholder="Chercher une phrase (français ou anglais)…" value="${esc(libQuery)}" aria-label="Chercher">`;
  if (themes.length > 1) html += `<div class="chips"><button class="chip" data-theme="" aria-pressed="${libTheme === ""}">Tout</button>${themes.map(th => `<button class="chip" data-theme="${esc(th)}" aria-pressed="${libTheme === th}">${esc(th)}</button>`).join("")}</div>`;
  let count = 0;
  for (let d = top; d >= 1; d--) {
    const ld = lessonFor(d); if (!ld) continue;
    if (libTheme && themeOf(ld) !== libTheme) continue;
    const ps = phrasesOfDay(d).filter(p => !q || p.en.toLowerCase().includes(q) || p.fr.toLowerCase().includes(q));
    if (!ps.length) continue; count += ps.length;
    html += `<section class="libday"><h3><span class="d">${d === S.day ? "Aujourd'hui · jour " + d : "Jour " + d}</span>${esc(ld.t)}</h3><ul class="phrases">${ps.map(p => `<li class="phrase">${playBtn(p.en, "sm")}<div><div class="en">${esc(p.en)}</div><div class="fr">${esc(p.fr)}</div><div class="pron">[${esc(p.pr)}]</div></div></li>`).join("")}</ul></section>`;
  }
  if (!count) html += `<p class="empty">${q || libTheme ? "Aucune phrase ne correspond." : "Tes phrases apparaîtront ici au fil des jours."}</p>`;
  v.innerHTML = html;
  const inp = $("#lib-search");
  if (inp) inp.addEventListener("input", e => { libQuery = e.target.value; const pos = inp.selectionStart; renderPhrases(); const n = $("#lib-search"); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (x) {} } });
}

/* ---------- Bilan ---------- */
function renderBilan() {
  const v = $("#view-bilan");
  const st = streak(S.done);
  const doneDays = Object.keys(S.done).length;
  const learned = learnedCount(), mastered = masteredCount();
  const weak = learnedPhrases().filter(p => srsGet(p.key).b <= 1).slice(0, 8);
  const scores = Object.values(S.done).map(r => r.quiz).filter(x => typeof x === "number");
  const avg = scores.length ? (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1) : "–";
  // Carte des 16 dernières semaines (une colonne par semaine, lundi en haut)
  const t = todayKey(); const todayD = new Date(t + "T12:00:00"); const dow = (todayD.getDay() + 6) % 7; // 0 = lundi
  const end = addDays(t, 6 - dow); const start = addDays(end, -16 * 7 + 1);
  const cells = [];
  for (let col = 0; col < 16; col++) for (let row = 0; row < 7; row++) { const k = addDays(start, col * 7 + row); cells.push({ k, on: !!S.done[k], future: k > t, today: k === t }); }
  const heat = `<div class="heat" style="grid-auto-flow:column;grid-template-rows:repeat(7,1fr);grid-template-columns:repeat(16,1fr)">${cells.map(c => `<i class="${c.on ? "on" : ""}${c.today ? " today" : ""}${c.future ? " future" : ""}" title="${c.k}"></i>`).join("")}</div>`;
  const vlist = englishVoices();
  const cur = pickVoice();
  v.innerHTML = `
  <section class="card">
    <div class="eyebrow">Bilan</div>
    <h2>${doneDays ? `${doneDays} ${plural(doneDays, "jour fait", "jours faits")}` : "Première journée à faire"}</h2>
    <div class="stats">
      <div class="stat"><div class="v">${st}</div><div class="l">${plural(st, "jour d'affilée", "jours d'affilée")}</div></div>
      <div class="stat"><div class="v">${learned}</div><div class="l">phrases apprises</div></div>
      <div class="stat"><div class="v">${mastered}</div><div class="l">bien connues</div></div>
    </div>
    ${heat}
    <div class="heat-lbl"><span>16 dernières semaines</span><span>quiz : ${avg} / 5 en moyenne</span></div>
  </section>
  ${weak.length ? `<section class="card"><div class="eyebrow">À travailler</div><h3>Les phrases fragiles</h3><p class="note">Elles reviendront en révision. Réécoute-les quand tu as une minute.</p>
    <ul class="phrases">${weak.map(p => `<li class="phrase" style="grid-template-columns:34px minmax(0,1fr)">${playBtn(p.en, "sm")}<div><div class="en" style="font-size:17px">${esc(p.en)}</div><div class="fr">${esc(p.fr)}</div></div></li>`).join("")}</ul></section>` : ""}
  <section class="card">
    <div class="eyebrow">Voix</div>
    <h3>La voix anglaise du téléphone</h3>
    ${synth ? (vlist.length ? `<div class="field"><label for="voice-sel">Voix</label><select id="voice-sel">${vlist.map(o => `<option value="${esc(o.voiceURI)}" ${cur && o.voiceURI === cur.voiceURI ? "selected" : ""}>${esc(o.name)} (${esc(o.lang)})</option>`).join("")}</select></div>`
      : `<p class="note">Aucune voix anglaise trouvée pour le moment. Sur iPhone : Réglages → Accessibilité → Contenu énoncé → Voix → Anglais, puis télécharge une voix (Daniel ou Kate, en anglais britannique).</p>`)
      : `<p class="note">Ce navigateur ne sait pas lire à voix haute. Ouvre la page dans Safari.</p>`}
    <div class="actions"><button class="btn" data-say="Hello! Nice to meet you. How are you today?">${SVG_PLAY} Tester la voix</button>${speedToggle()}</div>
  </section>
  <section class="card">
    <div class="eyebrow">Sauvegarde</div>
    <h3>Garder ma progression</h3>
    <p class="note">La progression reste dans ce téléphone. Pour la transférer (nouveau téléphone, ordinateur), copie le code ci-dessous puis colle-le dans l'autre appareil.</p>
    <div class="actions"><button class="btn" data-export>Copier mon code de sauvegarde</button></div>
    <div class="field"><label for="import-box">Restaurer depuis un code</label><textarea id="import-box" placeholder="Colle ici un code de sauvegarde…"></textarea></div>
    <div class="actions"><button class="btn" data-import>Restaurer</button></div>
  </section>
  <section class="card">
    <div class="eyebrow">Réglages</div>
    <h3>Changer de jour</h3>
    <p class="note">Si tu veux avancer ou revenir en arrière dans le programme.</p>
    <div class="counter"><button data-dayshift="-1" aria-label="Jour précédent">−</button><span class="v">${S.day || 1}</span><button data-dayshift="1" aria-label="Jour suivant">+</button></div>
    <div class="actions"><button class="btn danger" data-reset>Tout remettre à zéro</button></div>
    <p class="note">Version ${APP_VERSION} · ${LESSONS.length} leçons disponibles</p>
  </section>`;
  const sel = $("#voice-sel");
  if (sel) sel.addEventListener("change", e => { S.settings.voice = e.target.value; save(); speak("Hello! This is my voice."); });
}

/* ---------- Actions ---------- */
function completeDay() {
  const s = session, t = todayKey();
  const prev = S.done[t] || {};
  S.done[t] = { day: s.day, quiz: s.qScore, podcast: !!prev.podcast };
  s.news.forEach(p => srsLearn(p.key));
  if (!S.started) S.started = t;
  S.day = s.day + 1;
  save();
  try { localStorage.removeItem(LS_SESSION); } catch (e) {}
  extraRequested = false;
  session = null;
  render();
}
function startTimer() {
  if (timer.id) return;
  timer.id = setInterval(() => {
    timer.left = Math.max(0, timer.left - 1);
    if (timer.left === 0) { clearInterval(timer.id); timer.id = null; const t = todayKey(); if (S.done[t] && !S.done[t].podcast) { S.done[t].podcast = true; save(); } }
    if (session && (session.finished || session.step === 5)) renderToday();
  }, 1000);
}
function showTab(name) {
  ["today", "phrases", "bilan"].forEach(n => { $("#view-" + n).hidden = n !== name; $("#tab-" + n).setAttribute("aria-selected", n === name); });
  if (name === "phrases") renderPhrases(); if (name === "bilan") renderBilan();
  window.scrollTo(0, 0);
}
function toast(msg, action) {
  const el = $("#toast");
  el.innerHTML = esc(msg) + (action ? ` <button data-toast-action>${esc(action.label)}</button>` : "");
  el.hidden = false;
  el._action = action ? action.fn : null;
  clearTimeout(el._t); el._t = setTimeout(() => { el.hidden = true; }, action ? 15000 : 3500);
}
function exportCode() {
  const data = { v: 2, day: S.day, started: S.started, done: S.done, srs: S.srs, settings: S.settings };
  return "MAD2." + btoa(unescape(encodeURIComponent(JSON.stringify(data))));
}
function importCode(code) {
  const m = String(code || "").trim().match(/^MAD2\.([A-Za-z0-9+/=]+)$/);
  if (!m) return false;
  try { const d = JSON.parse(decodeURIComponent(escape(atob(m[1])))); if (!d || d.v !== 2) return false; S = Object.assign(freshState(), d, { settings: Object.assign({ voice: "", slow: false }, d.settings || {}) }); save(); session = null; return true; } catch (e) { return false; }
}
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch (e) {
    const ta = document.createElement("textarea"); ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0"; document.body.appendChild(ta); ta.focus(); ta.select();
    let ok = false; try { ok = document.execCommand("copy"); } catch (x) {} document.body.removeChild(ta); return ok;
  }
}

document.addEventListener("click", async e => {
  const b = e.target.closest("button, a"); if (!b) return;
  const s = session;
  if (b.dataset.tab) { location.hash = "#" + b.dataset.tab; showTab(b.dataset.tab); return; }
  if (b.dataset.say !== undefined) { speak(b.dataset.say); return; }
  if (b.dataset.speed !== undefined) { S.settings.slow = b.dataset.speed === "1"; save(); document.querySelectorAll("[data-speed]").forEach(x => x.setAttribute("aria-pressed", (x.dataset.speed === "1") === S.settings.slow)); return; }
  if (b.hasAttribute("data-playall")) {
    if (playing) { stopAll(); return; }
    const which = b.dataset.playall;
    if (which === "new") playAll(s.news.map((p, i) => ({ text: p.en, sel: "#new-" + i })));
    else if (which === "gram") playAll((s.lesson.g.ex || []).map((x, i) => ({ text: x[0], sel: "#gex-" + i })), 2);
    return;
  }
  if (b.hasAttribute("data-toast-action")) { const el = $("#toast"); el.hidden = true; if (el._action) el._action(); return; }
  if (b.dataset.welcome !== undefined) { welcomeDay = Math.min(Math.max(1, (welcomeDay || META.startDay || 1) + Number(b.dataset.welcome)), Math.max(1, maxDay())); renderToday(); return; }
  if (b.dataset.start !== undefined) { S.day = Number(b.dataset.start) || 1; save(); session = null; render(); return; }
  if (b.hasAttribute("data-export")) { const ok = await copyText(exportCode()); toast(ok ? "Code copié. Colle-le dans l'autre appareil, onglet Bilan." : "Impossible de copier automatiquement."); if (!ok) { const box = $("#import-box"); if (box) { box.value = exportCode(); box.select(); } } return; }
  if (b.hasAttribute("data-import")) { const box = $("#import-box"); if (importCode(box && box.value)) { toast("Progression restaurée."); render(); location.hash = "#today"; showTab("today"); } else toast("Ce code n'est pas valide."); return; }
  if (b.dataset.dayshift !== undefined) { S.day = Math.min(Math.max(1, (S.day || 1) + Number(b.dataset.dayshift)), maxDay() + 1); save(); session = null; try { localStorage.removeItem(LS_SESSION); } catch (x) {} render(); return; }
  if (b.hasAttribute("data-reset")) { if (b.dataset.confirm === "1") { S = freshState(); save(); try { localStorage.removeItem(LS_SESSION); } catch (x) {} session = null; welcomeDay = 0; render(); location.hash = "#today"; showTab("today"); toast("Tout est remis à zéro."); } else { b.dataset.confirm = "1"; b.textContent = "Confirmer : tout effacer ?"; setTimeout(() => { b.dataset.confirm = ""; b.textContent = "Tout remettre à zéro"; }, 4000); } return; }
  if (b.dataset.theme !== undefined) { libTheme = b.dataset.theme; renderPhrases(); return; }
  if (!s) return;
  if (b.dataset.step) { stopAll(); s.step = +b.dataset.step; saveSession(); renderToday(); window.scrollTo(0, 0); return; }
  if (b.dataset.tick !== undefined) { const i = +b.dataset.tick; s.repeated[i] = !s.repeated[i]; saveSession(); renderToday(); return; }
  if (b.hasAttribute("data-next")) { stopAll(); s.step = Math.min(4, s.step + 1); saveSession(); renderToday(); window.scrollTo(0, 0); if (s.step === 3 && s.quiz[0] && s.quiz[0].kind === "listen") speak(s.quiz[0].en); return; }
  if (b.dataset.show !== undefined) { const i = +b.dataset.show; s.revShown[i] = true; saveSession(); renderToday(); speak(s.review[i].en); return; }
  if (b.dataset.rev !== undefined) { const i = +b.dataset.rev, v = b.dataset.val, p = s.review[i]; s.revAns[i] = v; if (v === "again") srsAgain(p.key); else srsKnow(p.key); save(); saveSession(); renderToday(); return; }
  if (b.dataset.opt !== undefined) {
    const q = s.quiz[s.qi]; if (s.qAns[s.qi]) return; const i = +b.dataset.opt;
    const ok = q.kind === "say" ? q.opts[i].key === q.key : !!q.opts[i].ok;
    s.qAns[s.qi] = { pick: i, ok }; if (ok) s.qScore++; else if (q.key && S.srs[q.key]) { srsMiss(q.key); save(); }
    saveSession(); renderToday(); if (q.kind === "say") speak(q.en); return;
  }
  if (b.hasAttribute("data-qnext")) { s.qi++; saveSession(); renderToday(); window.scrollTo(0, 0); const q = s.quiz[s.qi]; if (q && q.kind === "listen") speak(q.en); return; }
  if (b.hasAttribute("data-requiz")) { s.qi = 0; s.qAns = {}; s.qScore = 0; saveSession(); renderToday(); const q = s.quiz[0]; if (q && q.kind === "listen") speak(q.en); return; }
  if (b.dataset.gsay !== undefined) { const i = +b.dataset.gsay; s.gsay[i] = true; saveSession(); renderToday(); speak(s.lesson.g.say[i][0]); return; }
  if (b.hasAttribute("data-finish")) { stopAll(); completeDay(); window.scrollTo(0, 0); return; }
  if (b.hasAttribute("data-podcast")) { const t = todayKey(); if (!S.done[t]) return; S.done[t].podcast = !S.done[t].podcast; save(); renderToday(); return; }
  if (b.hasAttribute("data-timer")) { if (timer.id) { clearInterval(timer.id); timer.id = null; } else startTimer(); renderToday(); return; }
  if (b.hasAttribute("data-timer-reset")) { timer.left = 600; renderToday(); return; }
  if (b.hasAttribute("data-more")) { extraRequested = true; try { localStorage.removeItem(LS_SESSION); } catch (x) {} session = null; render(); window.scrollTo(0, 0); return; }
});
window.addEventListener("hashchange", () => { const h = location.hash.replace("#", ""); if (["today", "phrases", "bilan"].includes(h)) showTab(h); });
document.addEventListener("visibilitychange", () => { if (document.hidden) stopAll(); });

/* ---------- Mise à jour de l'app (service worker) ---------- */
function registerSW() {
  if (!("serviceWorker" in navigator)) return;
  navigator.serviceWorker.register("./sw.js").then(reg => {
    reg.addEventListener("updatefound", () => {
      const nw = reg.installing; if (!nw) return;
      nw.addEventListener("statechange", () => { if (nw.state === "installed" && navigator.serviceWorker.controller) toast("Une nouvelle version est prête.", { label: "Recharger", fn: () => { nw.postMessage({ type: "SKIP_WAITING" }); } }); });
    });
    try { reg.update(); } catch (e) {}
  }).catch(() => {});
  let reloading = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (reloading) return; reloading = true; location.reload(); });
}

/* ---------- Démarrage ---------- */
(async function boot() {
  loadState();
  const ok = await loadLessons();
  if (!ok) { $("#view-today").innerHTML = `<section class="card"><h2>Pas de connexion</h2><p class="lead">Les leçons n'ont pas pu être chargées. Connecte-toi une première fois, ensuite l'app marche aussi hors ligne.</p></section>`; return; }
  if (S.day > 0 && S.day > maxDay() + 1) S.day = maxDay() + 1;
  render();
  const h = location.hash.replace("#", "");
  showTab(["today", "phrases", "bilan"].includes(h) ? h : "today");
  registerSW();
})();
