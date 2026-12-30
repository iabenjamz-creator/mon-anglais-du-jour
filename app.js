/* ============================================================
   Mon anglais du jour — application
   10 minutes par jour, tout à l'oral, en mode jeu :
   chaque semaine une escale (une couleur, un tampon de passeport),
   de l'XP, des niveaux, des combos, des badges et des confettis.
   - Les leçons viennent de data/lessons.json (une par jour).
   - La progression reste dans le téléphone (localStorage), avec un code
     de sauvegarde pour la transférer sur un autre appareil.
   - La voix est celle du téléphone (speechSynthesis, voix anglaise).
   ============================================================ */

"use strict";

/* ---------- Réglages généraux ---------- */
const APP_VERSION = "2.6.0";
const DEMO = /[?&#]demo\b/.test(location.search + location.hash);
const LS_KEY = DEMO ? "mad2-demo" : "mad2";
const LS_SESSION = DEMO ? "mad2-demo-session" : "mad2-session";
const SRS_INTERVALS = [0, 1, 3, 7, 14, 30];
const THEMES = {
  1: "Les bases", 2: "Hôtel & resto", 3: "Se déplacer", 4: "Achats & soucis", 5: "Small talk",
  6: "Parler de soi", 7: "Raconter", 8: "Projets", 9: "Décrire", 10: "Donner son avis",
  11: "Expliquer un problème", 12: "Imprévus", 13: "Sorties", 14: "Rencontres", 15: "Téléphone", 16: "Révisions"
};
/* Une escale par semaine : le tampon du passeport et la couleur de la semaine. */
const DESTS = [
  ["Londres", "🇬🇧"], ["Édimbourg", "🏴󠁧󠁢󠁳󠁣󠁴󠁿"], ["Dublin", "🇮🇪"], ["New York", "🇺🇸"], ["Île Maurice", "🇲🇺"],
  ["Sydney", "🇦🇺"], ["Toronto", "🇨🇦"], ["Le Cap", "🇿🇦"], ["Malte", "🇲🇹"], ["San Francisco", "🇺🇸"],
  ["Auckland", "🇳🇿"], ["Singapour", "🇸🇬"], ["Kingston", "🇯🇲"], ["Miami", "🇺🇸"], ["Nassau", "🇧🇸"],
  ["Cardiff", "🏴󠁧󠁢󠁷󠁬󠁳󠁿"], ["Vancouver", "🇨🇦"], ["Hong Kong", "🇭🇰"], ["Melbourne", "🇦🇺"], ["Boston", "🇺🇸"],
  ["Seychelles", "🇸🇨"], ["Zanzibar", "🇹🇿"], ["Los Angeles", "🇺🇸"], ["Belfast", "🇬🇧"], ["Nairobi", "🇰🇪"],
  ["La Barbade", "🇧🇧"], ["Hawaï", "🇺🇸"], ["Gibraltar", "🇬🇮"], ["Fidji", "🇫🇯"], ["Chicago", "🇺🇸"]
];
const HUES = [195, 340, 150, 25, 265, 175, 45, 0, 215, 305, 120, 15, 230, 85, 285, 200, 160, 330, 35, 250, 185, 10, 280, 140, 55, 220, 320, 100, 240, 20];
const destOf = w => DESTS[(w - 1) % DESTS.length];
const hueOf = w => HUES[(w - 1) % HUES.length];
const LEVELS = ["Touriste débutant", "Touriste curieux", "Voyageur", "Routard", "Globe-trotter", "Baroudeur", "Explorateur",
  "Aventurier", "Navigateur", "Ambassadeur", "Citoyen du monde", "Polyglotte en herbe", "Grand voyageur", "Presque bilingue",
  "Bilingue de voyage", "Maître des escales", "Légende du voyage"];
const XP = { weekReview: 30, repeat: 5, revGood: 4, revAgain: 2, quiz: 10, comboStep: 5, build: 15, gsay: 5, day: 50, podcast: 20 };
const PODCASTS = [
  { n: "L'anglais pas à pas (MosaLingua)", d: "5 à 8 min, astuces en français", u: "https://www.mosalingua.com/podcast-anglais-pas-a-pas/" },
  { n: "Destination : anglais ! (Babbel)", d: "15-20 min, pour les francophones qui démarrent, sur Spotify ou Apple Podcasts" }
];
const CHEERS_OK = ["Bien joué !", "Exact !", "Parfait !", "Bravo !", "Yes!", "Nickel !", "Great!", "Excellent !"];
const CHEERS_KO = ["Presque !", "Pas grave, elle reviendra.", "On la retient pour la prochaine fois.", "Ça viendra !"];

/* ---------- Petits outils ---------- */
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pad = n => String(n).padStart(2, "0");
const dateKey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const todayKey = () => dateKey(new Date());
const addDays = (key, n) => { const d = new Date(key + "T12:00:00"); d.setDate(d.getDate() + n); return dateKey(d); };
function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed) { let a = hash(seed); return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function shuffle(arr, r = Math.random) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const pick = (arr, r = Math.random) => arr[Math.floor(r() * arr.length)];
const sleep = ms => new Promise(res => setTimeout(res, ms));
const ruleHtml = x => esc(x).replace(/&lt;b&gt;/g, "<b>").replace(/&lt;\/b&gt;/g, "</b>");
const plural = (n, s, p) => n > 1 ? p : s;
const reducedMotion = () => window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const SVG_PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l12-7.5z"/></svg>';
const SVG_STOP = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>';
const SVG_TICK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12.5l5 5 11-11"/></svg>';
const playBtn = (text, cls = "") => `<button class="play ${cls}" data-say="${esc(text)}" aria-label="Écouter">${SVG_PLAY}</button>`;

/* ---------- Voix ---------- */
const synth = window.speechSynthesis || null;
let voices = [];
let keepUtter = null;
let playTok = 0;
let playing = false;

function loadVoices() { try { voices = synth ? (synth.getVoices() || []) : []; } catch (e) { voices = []; } }
if (synth) { loadVoices(); try { synth.onvoiceschanged = () => { loadVoices(); if (!$("#view-bilan").hidden) renderBilan(); }; } catch (e) {} }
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
/* Lecture : d'abord le vrai fichier audio de la phrase (audio/<clé>.m4a), sinon la voix du téléphone.
   Un seul élément <audio>, lancé directement dans le geste de l'utilisateur : c'est ce qu'exige l'iPhone. */
const player = new Audio();
player.preload = "auto";
player.setAttribute("playsinline", "");
let AUDIO_KEYS = new Set();
function audioKey(text) { let h = 2166136261; const t = String(text).trim(); for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(16).padStart(8, "0"); }
async function loadAudioIndex() { try { const r = await fetch("./audio/index.json?v=" + todayKey()); if (r.ok) AUDIO_KEYS = new Set(await r.json()); } catch (e) {} }
let endWaiter = null;
function stopAll() {
  playTok++; playing = false;
  try { player.pause(); } catch (e) {}
  if (endWaiter) { endWaiter(false); endWaiter = null; }
  if (synth) { try { if (synth.speaking || synth.pending) synth.cancel(); } catch (e) {} }
  document.querySelectorAll(".now").forEach(el => el.classList.remove("now"));
  updatePlayAllButtons();
}
function speakOnce(text) {
  const key = audioKey(text);
  if (AUDIO_KEYS.has(key)) {
    return new Promise(resolve => {
      let done = false;
      const end = ok => { if (done) return; done = true; player.onended = player.onerror = null; endWaiter = null; resolve(ok); };
      endWaiter = end;
      player.onended = () => end(true);
      player.onerror = () => { end(false); synthSpeak(text); };
      player.src = "./audio/" + key + ".m4a";
      player.playbackRate = S.settings.slow ? 0.75 : 1;
      try { player.preservesPitch = true; player.webkitPreservesPitch = true; } catch (e) {}
      const pr = player.play();
      if (pr && pr.catch) pr.catch(err => { if (err && err.name === "AbortError") return; end(false); synthSpeak(text); });
    });
  }
  return new Promise(resolve => { if (!synthSpeak(text, resolve)) resolve(false); });
}
/* Voix du téléphone en secours (synchrone : pas de délai, sinon l'iPhone refuse). */
function synthSpeak(text, resolve) {
  if (!synth) return false;
  try {
    if (synth.speaking || synth.pending) synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const v = pickVoice();
    u.lang = v ? v.lang : "en-GB";
    if (v) u.voice = v;
    u.rate = S.settings.slow ? 0.72 : 0.9;
    let done = false;
    const end = ok => { if (done) return; done = true; clearTimeout(guard); if (resolve) resolve(ok); };
    u.onend = () => end(true); u.onerror = () => end(false);
    keepUtter = u;
    synth.speak(u);
    if (synth.paused) synth.resume();
    const guard = setTimeout(() => end(true), 1500 + text.split(/\s+/).length * (S.settings.slow ? 900 : 650));
    return true;
  } catch (e) { return false; }
}
/* delay : on garde le paramètre pour compatibilité, mais on lance toujours tout de suite (dans le geste). */
function speak(text) { stopAll(); speakOnce(text); }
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

/* ---------- Petits sons (générés, aucun fichier) ---------- */
let actx = null;
function tones(seq) {
  if (!S.settings.sound) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === "suspended") actx.resume();
    let t = actx.currentTime + 0.01;
    for (const [f, d, type = "sine", v = 0.09] of seq) {
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = type; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + d + 0.03);
      t += d * 0.8;
    }
  } catch (e) {}
}
const SFX = {
  ok: () => tones([[660, 0.11], [990, 0.2]]),
  tick: () => tones([[880, 0.08, "triangle", 0.06]]),
  bad: () => tones([[240, 0.22, "triangle", 0.1], [180, 0.25, "triangle", 0.08]]),
  combo: n => tones([[660, 0.08], [880, 0.08], [990 + n * 40, 0.18]]),
  level: () => tones([[523, 0.12], [659, 0.12], [784, 0.12], [1047, 0.4]]),
  win: () => tones([[523, 0.1], [659, 0.1], [784, 0.1], [659, 0.1], [784, 0.12], [1047, 0.45]]),
  stamp: () => tones([[150, 0.12, "square", 0.06], [1200, 0.25, "sine", 0.06]])
};

/* ---------- Confettis ---------- */
function confetti(amount = 140) {
  if (reducedMotion()) return;
  const c = document.createElement("canvas"); c.className = "confetti"; document.body.appendChild(c);
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const W = c.width = innerWidth * dpr, H = c.height = innerHeight * dpr;
  const ctx = c.getContext("2d");
  const hue = Number(getComputedStyle(document.documentElement).getPropertyValue("--hue")) || 195;
  const parts = Array.from({ length: amount }, () => ({
    x: W / 2 + (Math.random() - 0.5) * W * 0.3, y: H * 0.35, vx: (Math.random() - 0.5) * 16 * dpr, vy: (-Math.random() * 14 - 6) * dpr,
    s: (5 + Math.random() * 6) * dpr, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4,
    col: `hsl(${(hue + [0, 45, 90, 200, 40][Math.floor(Math.random() * 5)]) % 360} 85% 55%)`
  }));
  const start = performance.now();
  (function frame(now) {
    const t = now - start;
    ctx.clearRect(0, 0, W, H);
    for (const p of parts) { p.vy += 0.45 * dpr; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.r += p.vr; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.col; ctx.globalAlpha = Math.max(0, 1 - t / 2200); ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); ctx.restore(); }
    if (t < 2200) requestAnimationFrame(frame); else c.remove();
  })(start);
}

/* ---------- Données ---------- */
let LESSONS = [];
let ALL = [];
let QLINES = [];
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
const weekOf = d => Math.floor((d - 1) / 7) + 1;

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
function freshState() { return { v: 2, resetId: "", day: 0, started: null, done: {}, srs: {}, xp: 0, badges: {}, stats: { perfect: 0, maxCombo: 0 }, settings: { voice: "", slow: false, sound: true } }; }
function loadState() {
  try {
    const s = localStorage.getItem(LS_KEY);
    if (s) { const p = JSON.parse(s); if (p && p.v === 2) S = mergeState(p); }
  } catch (e) {}
}
function mergeState(p) {
  const f = freshState();
  return Object.assign(f, p, { settings: Object.assign(f.settings, p.settings || {}), stats: Object.assign(f.stats, p.stats || {}), badges: p.badges || {}, xp: p.xp || 0 });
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
const stampsCount = () => Math.floor(Math.max(0, S.day - 1) / 7);

/* Niveaux : chaque niveau demande un peu plus d'XP que le précédent. */
function levelInfo(xp) {
  let lvl = 1, base = 0, need = 200;
  while (xp >= base + need) { base += need; lvl++; need = 200 + (lvl - 1) * 100; }
  const title = LEVELS[Math.min(lvl - 1, LEVELS.length - 1)] + (lvl > LEVELS.length ? " ★" : "");
  return { lvl, title, into: xp - base, need, pct: Math.round((xp - base) / need * 100) };
}

/* Révision espacée (système de boîtes) */
function srsGet(key) { return S.srs[key] || { b: 0, due: todayKey() }; }
function srsKnow(key) { const c = srsGet(key); const b = Math.min(SRS_INTERVALS.length - 1, (c.b || 0) + 1); S.srs[key] = { b, due: addDays(todayKey(), SRS_INTERVALS[b]), l: c.l || 0 }; }
const isFragile = key => { const c = S.srs[key]; return !!c && (c.l || 0) > 0 && c.b <= 2; };
function srsAgain(key) { const c = srsGet(key); S.srs[key] = { b: 1, due: addDays(todayKey(), 1), l: (c.l || 0) + 1 }; }
function srsMiss(key) { const c = srsGet(key); const b = Math.max(1, (c.b || 1) - 1); S.srs[key] = { b, due: addDays(todayKey(), 1), l: (c.l || 0) + 1 }; }
function srsLearn(key) { if (!S.srs[key]) S.srs[key] = { b: 1, due: addDays(todayKey(), 1) }; }
function dueList(day) {
  const t = todayKey();
  const pool = ALL.filter(p => p.day < day);
  const due = pool.filter(p => srsGet(p.key).due <= t).sort((a, b) => (srsGet(a.key).b - srsGet(b.key).b) || (srsGet(a.key).due < srsGet(b.key).due ? -1 : 1));
  return { pool, due };
}

/* ---------- Badges ---------- */
const BADGES = [
  { id: "first", i: "👣", t: "Premier pas", d: "Finir une première journée", ok: x => x.days >= 1 },
  { id: "s3", i: "🔥", t: "3 jours de suite", d: "3 jours d'affilée", ok: x => x.streak >= 3 },
  { id: "s7", i: "📅", t: "Une semaine", d: "7 jours d'affilée", ok: x => x.streak >= 7 },
  { id: "s14", i: "💪", t: "Deux semaines", d: "14 jours d'affilée", ok: x => x.streak >= 14 },
  { id: "s30", i: "🏆", t: "Un mois !", d: "30 jours d'affilée", ok: x => x.streak >= 30 },
  { id: "s100", i: "👑", t: "100 jours", d: "100 jours d'affilée", ok: x => x.streak >= 100 },
  { id: "p100", i: "💬", t: "100 phrases", d: "100 phrases apprises", ok: x => x.learned >= 100 },
  { id: "p250", i: "🗣️", t: "250 phrases", d: "250 phrases apprises", ok: x => x.learned >= 250 },
  { id: "p500", i: "📚", t: "500 phrases", d: "500 phrases apprises", ok: x => x.learned >= 500 },
  { id: "m25", i: "🧠", t: "Mémoire", d: "25 phrases bien connues", ok: x => x.mastered >= 25 },
  { id: "m100", i: "🦉", t: "Mémoire d'éléphant", d: "100 phrases bien connues", ok: x => x.mastered >= 100 },
  { id: "perfect", i: "🎯", t: "Sans faute", d: "Un quiz parfait", ok: x => x.perfect >= 1 },
  { id: "perfect10", i: "🏹", t: "Tireur d'élite", d: "10 quiz parfaits", ok: x => x.perfect >= 10 },
  { id: "combo5", i: "⚡", t: "Combo x5", d: "5 bonnes réponses d'affilée", ok: x => x.maxCombo >= 5 },
  { id: "pod5", i: "🎧", t: "Oreille fine", d: "5 podcasts écoutés", ok: x => x.podcasts >= 5 },
  { id: "pod30", i: "📻", t: "Accro au podcast", d: "30 podcasts écoutés", ok: x => x.podcasts >= 30 },
  { id: "stamp4", i: "🛂", t: "4 escales", d: "4 tampons dans le passeport", ok: x => x.stamps >= 4 },
  { id: "stamp16", i: "🌍", t: "Tour du monde", d: "16 tampons dans le passeport", ok: x => x.stamps >= 16 },
  { id: "lvl5", i: "⭐", t: "Niveau 5", d: "Atteindre le niveau 5", ok: x => x.level >= 5 },
  { id: "lvl10", i: "🌟", t: "Niveau 10", d: "Atteindre le niveau 10", ok: x => x.level >= 10 },
  { id: "early", i: "🌅", t: "Lève-tôt", d: "Une leçon finie avant 8 h", ok: x => x.early },
  { id: "night", i: "🌙", t: "Oiseau de nuit", d: "Une leçon finie après 22 h", ok: x => x.night },
  { id: "extra", i: "🚀", t: "Rab'", d: "Deux leçons le même jour", ok: x => x.extra }
];
function badgeStats() {
  const done = Object.values(S.done);
  return {
    days: done.length, streak: streak(S.done), learned: learnedCount(), mastered: masteredCount(),
    perfect: S.stats.perfect || 0, maxCombo: S.stats.maxCombo || 0, podcasts: done.filter(d => d.podcast).length,
    stamps: stampsCount(), level: levelInfo(S.xp).lvl, early: !!S.stats.early, night: !!S.stats.night, extra: !!S.stats.extra
  };
}
function checkBadges() {
  const x = badgeStats(); const fresh = [];
  for (const b of BADGES) if (!S.badges[b.id] && b.ok(x)) { S.badges[b.id] = todayKey(); fresh.push(b); }
  if (fresh.length) save();
  return fresh;
}

/* ---------- Célébrations (une file d'attente de fenêtres) ---------- */
const celebQ = [];
let celebOpen = false;
function celebrate(item) { celebQ.push(item); if (!celebOpen) nextCeleb(); }
function nextCeleb() {
  const it = celebQ.shift();
  const ov = $("#overlay");
  if (!it) { celebOpen = false; ov.hidden = true; return; }
  celebOpen = true;
  $("#overlay-box").innerHTML = `${it.html || `<div class="big-ico">${it.icon}</div>`}<div class="eyebrow">${esc(it.kicker || "")}</div><h2>${esc(it.title)}</h2>${it.text ? `<p class="lead">${esc(it.text)}</p>` : ""}<div class="actions" style="justify-content:center"><button class="btn primary" data-celeb-close>${esc(it.cta || "Super !")}</button></div>`;
  ov.hidden = false;
  (it.sound || SFX.win)();
  confetti(it.confetti || 160);
}
function announceBadges(list) { for (const b of list) celebrate({ icon: b.i, kicker: "Nouveau badge", title: b.t, text: b.d }); }

/* ---------- XP ---------- */
let lastPoint = { x: innerWidth / 2, y: innerHeight / 2 };
function gain(n, key) {
  if (!n || !session) return;
  if (key) { if (session.awarded[key]) return; session.awarded[key] = 1; }
  const before = levelInfo(S.xp).lvl;
  S.xp += n; session.xp += n;
  save();
  floatXP(n);
  updateHeader(true);
  const after = levelInfo(S.xp);
  if (after.lvl > before) celebrate({ icon: "⭐", kicker: `Niveau ${after.lvl}`, title: after.title, text: "Tu montes de niveau. Continue comme ça !", sound: SFX.level });
}
function floatXP(n) {
  if (reducedMotion()) return;
  const el = document.createElement("div"); el.className = "xpfloat"; el.textContent = "+" + n + " XP";
  el.style.left = Math.min(innerWidth - 50, Math.max(50, lastPoint.x)) + "px"; el.style.top = (lastPoint.y - 20) + "px";
  document.body.appendChild(el); setTimeout(() => el.remove(), 1000);
}
function updateHeader(bump) {
  const L = levelInfo(S.xp);
  $("#lvl-n").textContent = L.lvl;
  $("#lvl-bar").style.width = L.pct + "%";
  $("#lvl").setAttribute("aria-label", `Niveau ${L.lvl}, ${L.title}`);
  if (bump) { const el = $("#lvl"); el.classList.remove("bump"); void el.offsetWidth; el.classList.add("bump"); }
  const st = streak(S.done);
  $("#streak-n").textContent = st;
  $("#streak").classList.toggle("off", st === 0);
}
function setHue(w) { const h = hueOf(w); document.documentElement.style.setProperty("--hue", h); document.querySelectorAll('meta[name="theme-color"]').forEach(m => m.setAttribute("content", `hsl(${h} 80% 38%)`)); }

/* ---------- La séance du jour ---------- */
let session = null;
let extraRequested = false;
let libQuery = "", libTheme = "";
let timer = { left: 600, id: null };
let welcomeDay = 0;

function newSession(day, lesson, finished) {
  return { day, lesson, sig: signature(), finished, step: finished ? 5 : 1, repeated: {}, revShown: {}, revAns: {}, qi: 0, qAns: {}, qScore: 0, gsay: {}, build: {}, combo: 0, maxCombo: 0, xp: 0, awarded: {}, news: [], review: [], quiz: [], mission: null };
}
const isWeekEnd = d => d % 7 === 0;
function buildSession() {
  const day = S.day;
  const lesson = lessonFor(day);
  const r = rng(todayKey() + "-d" + day);
  const doneToday = !!S.done[todayKey()] && !extraRequested;
  session = newSession(day, lesson, doneToday);
  if (!lesson) return session;
  session.news = phrasesOfDay(day);
  session.weekEnd = isWeekEnd(day);
  if (session.weekEnd) {
    // Fin de semaine : grande révision des phrases de la semaine (les plus fragiles d'abord), quiz sur toute la semaine.
    const week = ALL.filter(p => p.day > day - 7 && p.day < day);
    const box = k => (S.srs[k] || { b: 2 }).b;
    const weakFirst = shuffle(week, r).sort((a, b) => box(a.key) - box(b.key));
    session.review = shuffle(weakFirst.slice(0, 8), r);
    session.quiz = buildQuiz(shuffle(week.concat(session.news), r), session.review, day, r, true);
  } else {
    const { pool, due } = dueList(day);
    let review = due.slice(0, 5);
    if (review.length < 4 && pool.length) {
      const rest = shuffle(pool.filter(p => !review.includes(p)), r);
      while (review.length < Math.min(4, pool.length) && rest.length) review.push(rest.shift());
    }
    session.review = shuffle(review, r);
    session.quiz = buildQuiz(session.news, session.review, day, r);
  }
  session.mission = pick(session.news, r);
  restoreSession();
  return session;
}
const signature = () => `${S.day}|${todayKey()}|${S.done[todayKey()] ? 1 : 0}`;
function saveSession() {
  if (!session || session.finished) return;
  const { day, step, repeated, revShown, revAns, qi, qAns, qScore, gsay, build, combo, maxCombo, xp, awarded } = session;
  try { localStorage.setItem(LS_SESSION, JSON.stringify({ date: todayKey(), day, step, repeated, revShown, revAns, qi, qAns, qScore, gsay, build, combo, maxCombo, xp, awarded })); } catch (e) {}
}
function restoreSession() {
  try {
    const s = JSON.parse(localStorage.getItem(LS_SESSION) || "null");
    if (s && s.date === todayKey() && s.day === session.day && !session.finished) {
      for (const k of ["step", "repeated", "revShown", "revAns", "qi", "qAns", "qScore", "gsay", "build", "combo", "maxCombo", "xp", "awarded"]) if (s[k] !== undefined) session[k] = s[k];
    }
  } catch (e) {}
}

/* Quiz : 2 « comment dit-on », 2 « écoute », 2 « remets dans l'ordre ». */
const tokens = en => en.replace(/[.!?]+$/, "").split(/\s+/).filter(Boolean);
function buildQuiz(news, review, day, r, weekMode) {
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
  const buildQ = p => {
    const tk = tokens(p.en);
    return { kind: "build", key: p.key, en: p.en, fr: p.fr, pr: p.pr, tokens: tk, chips: shuffle(tk.map((t, i) => ({ t, i })), r) };
  };
  const buildable = list => list.filter(p => { const n = tokens(p.en).length; return n >= 3 && n <= 9; });
  const n = shuffle(news, r), rv = shuffle(review, r);
  const used = new Set();
  const take = (list, f) => { const p = list.find(x => !used.has(x.key) && (!f || f(x))); if (p) used.add(p.key); return p; };

  const s1 = take(n); if (s1) qs.push(sayQ(s1));
  const s2 = take(rv) || take(n); if (s2) qs.push(sayQ(s2));
  const todayQ = QLINES.filter(q => weekMode ? (q.day > day - 7 && q.day <= day) : q.day === day);
  if (todayQ.length) qs.push(listenQ(pick(todayQ, r), null)); else { const p = take(n); if (p) qs.push(listenQ(p, p.key)); }
  const pr = take(rv); if (pr) qs.push(listenQ(pr, pr.key)); else { const learnedQ = QLINES.filter(q => q.day < day); if (learnedQ.length) qs.push(listenQ(pick(learnedQ, r), null)); }
  const b1 = take(buildable(n)); if (b1) qs.push(buildQ(b1));
  const b2 = take(buildable(rv)) || take(buildable(n)); if (b2) qs.push(buildQ(b2));
  // Ordre : on alterne les types pour garder du rythme.
  return interleave(qs);
}
function interleave(qs) {
  const by = { say: qs.filter(q => q.kind === "say"), listen: qs.filter(q => q.kind === "listen"), build: qs.filter(q => q.kind === "build") };
  const out = [];
  while (by.say.length || by.listen.length || by.build.length) for (const k of ["say", "listen", "build"]) if (by[k].length) out.push(by[k].shift());
  return out.slice(0, 6);
}

/* ---------- Rendu ---------- */
function render() {
  if (!session || session.sig !== signature()) buildSession();
  updateHeader(false);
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
  const showDay = (s.finished && rec) ? rec.day : s.day;
  const d = lessonFor(showDay);
  const w = weekOf(showDay);
  setHue(w);
  const [city, flag] = destOf(w);
  const dateStr = new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
  const total = Math.max(maxDay(), s.day);
  const weeks = Math.ceil(total / 7);
  const doneDays = Math.min(S.day - 1, total);
  const bars = Array.from({ length: weeks }, (_, k) => { const dIn = Math.max(0, Math.min(7, doneDays - 7 * k)); const cur = w === k + 1; return `<i class="${cur ? "now" : ""}" style="--f:${Math.round(dIn / 7 * 100)}%"></i>`; }).join("");
  const dayInWeek = ((showDay - 1) % 7) + 1;
  const xpToday = (rec && rec.xp ? rec.xp : 0) + (s.finished ? 0 : s.xp);
  let html = `
  <section class="ticket" aria-label="Jour ${showDay}">
    <div class="band"><span class="flag">${flag}</span><span>Escale ${w} · ${esc(city)}</span><span class="xpday">+${xpToday} XP aujourd'hui</span></div>
    <div class="ticket-top">
      <div class="stamp"><div class="lbl">Jour</div><div class="num">${pad(showDay)}</div></div>
      <div class="ticket-info">
        <div class="eyebrow">${d ? (isWeekEnd(showDay) ? "🔁 Jour de révision · 7/7 de l'escale" : esc(themeOf(d)) + " · jour " + dayInWeek + "/7 de l'escale") : "Leçon en préparation"}</div>
        <h1>${d ? esc(d.t) : "La suite arrive"}</h1>
        <div class="date">${esc(dateStr)} · 5 à 10 min</div>
      </div>
    </div>
    <div class="ticket-cut"></div>
    <div class="ticket-bottom">
      <div class="bar" aria-hidden="true">${bars}</div>
      ${goalHtml()}
      <div class="bar-lbl"><span>${learnedCount()} ${plural(learnedCount(), "phrase apprise", "phrases apprises")}</span><span>${(() => { const left = 7 - dayInWeek + (s.finished ? 0 : 1); return left <= 0 ? `Tampon ${flag} obtenu !` : `${left} ${plural(left, "jour", "jours")} avant le tampon ${flag}`; })()}</span></div>
    </div>
  </section>`;
  if (!d && !s.finished) {
    html += `<section class="card"><div class="eyebrow">Jour ${s.day}</div><h2>La leçon du jour n'est pas encore là</h2><p class="lead">Les leçons sont ajoutées à l'avance, mais tu as rattrapé le stock. Elle sera disponible bientôt ; en attendant, révise tes phrases.</p><div class="actions"><button class="btn primary" data-tab="phrases">Revoir mes phrases</button></div></section>`;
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

/* Avant la date de départ : un compte à rebours et un avant-goût à écouter. */
function daysUntilStart() {
  if (DEMO || !META.startDate) return 0;
  return Math.round((new Date(META.startDate + "T12:00:00") - new Date(todayKey() + "T12:00:00")) / 86400000);
}
/* Objectif voyage (meta.goal) : un compte à rebours motivant. */
function goalHtml() {
  const g = META.goal; if (!g || !g.date) return "";
  const n = Math.round((new Date(g.date + "T12:00:00") - new Date(todayKey() + "T12:00:00")) / 86400000);
  if (n < 0) return "";
  return `<div class="goal">${esc(g.flag || "✈️")} <b>${esc(g.label || "Voyage")}</b> ${n === 0 ? "c'est aujourd'hui, enjoy!" : `dans ${n} ${plural(n, "jour", "jours")}`}${g.note && n > 0 ? ` · ${esc(g.note)}` : ""}</div>`;
}
function renderWelcome() {
  const wait = daysUntilStart();
  setHue(1);
  const [city, flag] = destOf(1);
  const intro = `<p class="lead">Chaque jour, 5 à 10 minutes, tout à l'oral : 5 phrases à écouter et répéter, une révision, 3 petits jeux, une règle de grammaire et l'astuce du jour. Rien à écrire. Chaque semaine, une escale dans un pays anglophone et un tampon dans ton passeport.</p>`;
  if (wait > 0) {
    const l = lessonFor(1);
    const dateTxt = new Date(META.startDate + "T12:00:00").toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
    return `<section class="card welcome c-accent">
      <div class="big-ico" style="font-size:56px">${flag}</div>
      <div class="eyebrow">Départ ${esc(dateTxt)}</div>
      <h2>Encore ${wait} ${plural(wait, "jour", "jours")} avant le décollage</h2>
      ${intro}
      ${goalHtml()}
      <div class="mission"><div class="lbl">Avant-goût · jour 1 · ${esc(city)}</div><div>Les 5 phrases joker que tu apprendras en premier :</div>
        ${l ? l.p.map(p => `<div class="en" style="font-size:17px">${esc(p[0])}</div>`).join("") : ""}</div>
      <div class="actions" style="justify-content:center"><button class="btn" data-playall="teaser">${SVG_PLAY} Écouter l'avant-goût</button></div>
      <div class="actions" style="justify-content:center"><a class="btn primary" href="./?demo">Essayer en mode démo</a></div>
      <p class="note">Le ${esc(dateTxt)}, ouvre l'app : la première leçon t'attendra ici. Le mode démo ne touche pas à ta progression.</p>
    </section>`;
  }
  return `<section class="card welcome c-accent">
    <div class="big-ico" style="font-size:56px">${flag}</div>
    <div class="eyebrow">Bienvenue à bord</div>
    <h2>C'est le grand départ !</h2>
    ${intro}
    ${goalHtml()}
    <div class="actions" style="justify-content:center"><button class="btn primary" data-start="1">Commencer le jour 1 ✈️</button></div>
    <p class="note">Première escale : ${esc(city)} ${flag}</p>
  </section>`;
}

function renderStepper() {
  const s = session;
  const steps = [["1", "Écouter"], ["2", "Réviser"], ["3", "Jouer"], ["4", "Leçon"]];
  return `<nav class="stepper" aria-label="Étapes">${steps.map(([n, l], i) => {
    const st = i + 1; const cls = st === s.step ? "cur" : (st < s.step ? "ok" : "");
    return `<button class="${cls}" data-step="${st}" ${st > s.step ? "disabled" : ""}><span class="n">${st < s.step ? "✓" : n}</span>${l}</button>`; }).join("")}</nav>`;
}

function renderNew() {
  const s = session;
  const nDone = s.news.filter((p, i) => s.repeated[i]).length;
  return `<section class="card c-accent">
    <div class="eyebrow">Étape 1 · Écouter et répéter · +${XP.repeat} XP par phrase</div>
    <div class="rowhead"><h2>5 nouvelles phrases</h2>${speedToggle()}</div>
    ${s.lesson.sc ? `<div class="tip"><div class="lbl">La scène</div>${esc(s.lesson.sc)}</div>` : ""}
    <p class="lead">Écoute, dis-la à voix haute trois fois, puis coche. Les syllabes en MAJUSCULES sont celles qu'on appuie.</p>
    <div class="actions"><button class="btn" data-playall="new">${SVG_PLAY} Tout écouter</button><span class="note">${nDone}/5 répétées</span></div>
    <ul class="phrases">${s.news.map((p, i) => `
      <li class="phrase${s.repeated[i] ? " done" : ""}" id="new-${i}">
        ${playBtn(p.en)}
        <div><div class="en">${esc(p.en)}</div><div class="fr">${esc(p.fr)}</div><div class="pron">[${esc(p.pr)}]</div>${p.q ? `<div class="note">On te dit : « ${esc(p.q)} »</div>` : ""}</div>
        <button class="tick" data-tick="${i}" aria-label="Répété trois fois" aria-pressed="${!!s.repeated[i]}">${SVG_TICK}</button>
      </li>`).join("")}</ul>
    <div class="actions"><button class="btn primary" data-next>${nDone === 5 ? "Passer à la révision" : "Continuer sans tout cocher"}</button></div>
  </section>`;
}
const speedToggle = () => `<div class="speed" role="group" aria-label="Vitesse de la voix"><button data-speed="0" aria-pressed="${!S.settings.slow}">Normal</button><button data-speed="1" aria-pressed="${!!S.settings.slow}">Lent</button></div>`;

function renderReview() {
  const s = session;
  if (!s.review.length) return `<section class="card c-accent">
    <div class="eyebrow">Étape 2 · Révision</div>
    <h2>Rien à réviser aujourd'hui</h2>
    <p class="lead">C'est ton premier jour. À partir de demain, les phrases des jours précédents reviendront ici au bon moment.</p>
    <div class="actions"><button class="btn primary" data-next>Passer aux jeux</button><button class="btn ghost" data-step="1">Retour</button></div>
  </section>`;
  const answered = s.review.every((p, i) => s.revAns[i]);
  return `<section class="card c-accent">
    <div class="eyebrow">Étape 2 · ${s.weekEnd ? "Révision de la semaine" : "Révision"} · +${XP.revGood} XP par phrase sue</div>
    <div class="rowhead"><h2>${s.weekEnd ? "La semaine en " + s.review.length + " phrases" : "Tu t'en souviens ?"}</h2>${speedToggle()}</div>
    ${s.weekEnd ? `<div class="tip"><div class="lbl">Fin d'escale</div>Avant le tampon, on repasse les phrases de la semaine, en commençant par celles qui hésitent. Révision terminée = +${XP.weekReview} XP bonus.</div>` : ""}
    <p class="lead">Dis la phrase en anglais à voix haute, puis vérifie. « À revoir » la fera revenir dès demain, « Je savais » l'éloigne.</p>
    ${s.review.map((p, i) => {
      const a = s.revAns[i]; const box = srsGet(p.key).b;
      return `<div class="rev${a === "good" ? " good" : a === "again" ? " again" : s.revShown[i] ? " open" : ""}">
        <div class="q">${esc(p.fr)}<small>Jour ${p.day}${box >= 4 ? " · bien connue" : isFragile(p.key) ? " · fragile" : ""}</small></div>
        ${s.revShown[i] ? `<div class="ans">${playBtn(p.en)}<div><div class="en">${esc(p.en)}</div><div class="pron">[${esc(p.pr)}]</div></div></div>
          ${a ? "" : `<div class="choice"><button class="btn good" data-rev="${i}" data-val="good">Je savais 👍</button><button class="btn again" data-rev="${i}" data-val="again">À revoir</button></div>`}`
        : `<div class="actions"><button class="btn" data-show="${i}">Voir la réponse</button></div>`}
      </div>`; }).join("")}
    <div class="actions"><button class="btn primary" data-next ${answered ? "" : "disabled"}>Passer aux jeux</button><button class="btn ghost" data-step="1">Retour</button></div>
  </section>`;
}

function qDots() {
  const s = session;
  return `<div class="qdots" aria-hidden="true">${s.quiz.map((q, i) => { const a = s.qAns[i]; return `<i class="${a ? (a.ok ? "ok" : "ko") : ""}${i === s.qi ? " cur" : ""}"></i>`; }).join("")}</div>`;
}
function renderQuiz() {
  const s = session;
  if (s.qi >= s.quiz.length) {
    const sc = s.qScore, n = s.quiz.length;
    const msg = sc === n ? "Sans faute !" : sc >= n - 1 ? "Très bien." : sc >= n / 2 ? "Pas mal, ça rentre." : "Ça viendra : ces phrases reviendront en révision.";
    return `<section class="card c-accent"><div class="eyebrow">Étape 3 · Jeux</div><div class="qhead"><div class="score">${sc} / ${n}</div>${qDots()}</div><h2>${msg}</h2>
      ${s.maxCombo >= 2 ? `<p class="note">Meilleur combo : x${s.maxCombo} 🔥</p>` : ""}
      <div class="actions"><button class="btn primary" data-next>Passer à la grammaire</button><button class="btn ghost" data-requiz>Rejouer</button></div></section>`;
  }
  const q = s.quiz[s.qi], ans = s.qAns[s.qi];
  const label = { say: "DIRE", listen: "COMPRENDRE", build: "CONSTRUIRE" }[q.kind];
  let body;
  if (q.kind === "say") {
    body = `<div class="qprompt">Comment dit-on :<span class="big-fr">« ${esc(q.fr)} »</span></div>
      <div class="opts">${q.opts.map((o, i) => { let cls = "opt en"; if (ans) { if (o.key === q.key) cls += " right"; else if (ans.pick === i) cls += " wrong"; } return `<button class="${cls}" data-opt="${i}" ${ans ? "disabled" : ""}>${esc(o.txt)}</button>`; }).join("")}</div>`;
  } else if (q.kind === "listen") {
    body = `<div class="qprompt">Écoute, puis choisis ce que ça veut dire.</div>
      <div class="listen"><button class="play big" data-say="${esc(q.en)}" aria-label="Écouter la phrase">${SVG_PLAY}</button><span class="hint">Réécoute autant de fois que tu veux.</span></div>
      <div class="opts">${q.opts.map((o, i) => { let cls = "opt"; if (ans) { if (o.ok) cls += " right"; else if (ans.pick === i) cls += " wrong"; } return `<button class="${cls}" data-opt="${i}" ${ans ? "disabled" : ""}>${esc(o.fr)}</button>`; }).join("")}</div>`;
  } else {
    const st = s.build[s.qi] || { picked: [], miss: 0 };
    const placed = st.picked.map(ci => q.chips[ci].t);
    const full = !!ans;
    body = `<div class="qprompt">Remets les mots dans l'ordre :<span class="big-fr">« ${esc(q.fr)} »</span></div>
      <div class="build-line${full ? " full" : ""}">${full ? q.tokens.map(t => `<span class="w">${esc(t)}</span>`).join("") : placed.map(t => `<span class="w">${esc(t)}</span>`).join("") || `<span class="note">Touche les mots dans le bon ordre…</span>`}</div>
      ${full ? "" : `<div class="bank">${q.chips.map((c, ci) => `<button class="chipw" data-chip="${ci}" ${st.picked.includes(ci) ? "disabled" : ""}>${esc(c.t)}</button>`).join("")}</div>
      <div class="actions"><button class="btn ghost" data-build-skip>Je donne ma langue au chat</button>${st.miss ? `<span class="note">${st.miss} ${plural(st.miss, "erreur", "erreurs")}</span>` : ""}</div>`}`;
  }
  const cheer = ans ? (ans.ok ? pick(CHEERS_OK) : pick(CHEERS_KO)) : "";
  return `<section class="card c-accent">
    <div class="eyebrow">Étape 3 · ${s.weekEnd ? "Grand quiz de la semaine" : "Jeux"} · +${XP.quiz} XP par bonne réponse</div>
    <div class="qhead"><span class="qcount">${s.qi + 1} / ${s.quiz.length} · ${label}</span>${s.combo >= 2 ? `<span class="combo hot">🔥 Combo x${s.combo}</span>` : ""}${qDots()}</div>
    ${body}
    ${ans ? `<div class="feedback ${ans.ok ? "ok" : "ko"}">${playBtn(q.en, "sm")}<div class="txt"><div class="en">${esc(q.en)}</div><div>${esc(cheer)} ${ans.ok ? "" : "La bonne réponse : " + esc(q.kind === "listen" ? q.fr : q.en)}</div></div></div>
      <div class="actions"><button class="btn primary" data-qnext>${s.qi + 1 < s.quiz.length ? "Suivant" : "Voir le score"}</button></div>` : ""}
  </section>`;
}

/* Fin de semaine : rappel des règles de grammaire des 6 jours précédents, avec un exemple à écouter. */
function weekRecapHtml(day) {
  const items = [];
  for (let d = day - 6; d < day; d++) { const l = lessonFor(d); if (l && l.g) items.push({ d, g: l.g }); }
  if (!items.length) return "";
  return `<div class="tip"><div class="lbl">🔁 Les règles de la semaine</div>
    <ul class="phrases" style="margin-top:8px">${items.map(it => `<li class="phrase" style="grid-template-columns:34px minmax(0,1fr)">${it.g.ex && it.g.ex[0] ? playBtn(it.g.ex[0][0], "sm") : ""}<div><div class="en" style="font-size:16px">${esc(it.g.t)}</div>${it.g.ex && it.g.ex[0] ? `<div class="fr">${esc(it.g.ex[0][0])} · ${esc(it.g.ex[0][1])}</div>` : ""}</div></li>`).join("")}</ul></div>`;
}
function tipHtml(l) {
  const t = l && l.tip; if (!t) return "";
  if (typeof t === "string") return `<div class="tip"><div class="lbl">L'astuce du jour</div>${esc(t)}</div>`;
  return `<div class="tip"><div class="lbl">L'astuce du jour · ${esc(t.cat || "Astuce")}</div>${ruleHtml(t.x || "")}
    ${t.ex ? `<div class="ans" style="display:grid;grid-template-columns:34px minmax(0,1fr);gap:10px;align-items:center;margin-top:10px">${playBtn(t.ex[0], "sm")}<div><div class="en" style="font-size:17px">${esc(t.ex[0])}</div><div class="fr">${esc(t.ex[1] || "")}</div>${t.ex[2] ? `<div class="pron">[${esc(t.ex[2])}]</div>` : ""}</div></div>` : ""}</div>`;
}
function renderGrammar() {
  const s = session, g = s.lesson.g;
  if (!g) return `<section class="card c-accent"><div class="eyebrow">Étape 4</div><h2>Pas de grammaire aujourd'hui</h2><div class="actions"><button class="btn primary" data-finish>Terminer la journée</button></div></section>`;
  const allSaid = (g.say || []).every((_, i) => s.gsay[i]);
  return `<section class="card c-accent">
    <div class="eyebrow">Étape 4 · La leçon · dernière ligne droite</div>
    <div class="rowhead"><h2>La règle du jour</h2>${speedToggle()}</div>
    <div class="rule"><div class="lbl">${esc(g.t)}</div>${ruleHtml(g.x)}</div>
    <div class="rowhead"><h3>Écoute et répète</h3><button class="btn" data-playall="gram" style="margin-left:auto">${SVG_PLAY} Tout écouter</button></div>
    <ul class="phrases">${(g.ex || []).map((e, i) => `<li class="phrase" id="gex-${i}" style="grid-template-columns:44px minmax(0,1fr)">${playBtn(e[0])}<div><div class="en">${esc(e[0])}</div><div class="fr">${esc(e[1])}</div><div class="pron">[${esc(e[2] || "")}]</div></div></li>`).join("")}</ul>
    <h3>À toi : dis-le en anglais, puis vérifie</h3>
    ${(g.say || []).map((e, i) => `<div class="rev${s.gsay[i] ? " good" : ""}"><div class="q">${esc(e[1])}</div>
      ${s.gsay[i] ? `<div class="ans">${playBtn(e[0])}<div><div class="en">${esc(e[0])}</div><div class="pron">[${esc(e[2] || "")}]</div></div></div>` : `<div class="actions"><button class="btn" data-gsay="${i}">Voir la réponse</button></div>`}</div>`).join("")}
    ${s.weekEnd ? weekRecapHtml(s.day) : ""}
    ${tipHtml(s.lesson)}
    <div class="actions"><button class="btn primary" data-finish ${allSaid ? "" : "disabled"}>Terminer la journée 🎉</button><button class="btn ghost" data-step="3">Retour</button></div>
  </section>`;
}

function renderDone() {
  const t = todayKey();
  const rec = S.done[t] || { day: S.day - 1 };
  const quiz = typeof rec.quiz === "number" ? rec.quiz : 0;
  const qn = rec.qn || 6;
  const st = streak(S.done);
  const L = levelInfo(S.xp);
  const m = Math.floor(timer.left / 60), sec = timer.left % 60;
  const nl = lessonFor(S.day);
  const news = phrasesOfDay(rec.day);
  const r = rng(t + "-mission");
  const mission = news.length ? pick(news, r) : null;
  const stampNow = rec.day % 7 === 0;
  const [city, flag] = destOf(weekOf(rec.day));
  return `<section class="card c-accent">
    <div class="done-hero">
      <div class="eyebrow">Jour ${rec.day} terminé</div>
      <div class="big">${st >= 30 ? "Un mois d'affilée !" : st >= 7 ? "Une semaine d'affilée !" : st >= 3 ? "Ça devient une habitude !" : "C'est fait pour aujourd'hui !"}</div>
      <p class="lead">Ferme, et reviens demain. Dix minutes, pas plus.</p>
    </div>
    ${stampNow ? `<div class="pstamp big" style="--h:${hueOf(weekOf(rec.day))};--r:-8deg"><span class="f">${flag}</span><span class="c">${esc(city)}</span></div><p class="note" style="text-align:center">Escale terminée : tampon ajouté à ton passeport.</p>` : ""}
    <div class="stats">
      <div class="stat gold"><div class="v">+${rec.xp || 0}</div><div class="l">XP aujourd'hui</div></div>
      <div class="stat"><div class="v">${quiz}/${qn}</div><div class="l">aux jeux</div></div>
      <div class="stat"><div class="v">${st}</div><div class="l">${plural(st, "jour d'affilée", "jours d'affilée")}</div></div>
    </div>
    <div class="levelcard"><div class="row"><span class="lv">${L.lvl}</span><span class="tt">${esc(L.title)}</span></div><div class="xptrack"><i style="width:${L.pct}%"></i></div><div class="note">${L.need - L.into} XP avant le niveau ${L.lvl + 1}</div></div>
    ${mission ? `<div class="mission"><div class="lbl">Mission du jour</div><div>Place cette phrase à voix haute dans ta journée, même seul en voiture :</div><div class="en">${esc(mission.en)}</div></div>` : ""}
    <h3>Les phrases du jour</h3>
    <div class="recap">${news.map(p => `<div class="row">${playBtn(p.en, "sm")}<div class="en">${esc(p.en)}</div></div>`).join("")}</div>
    <div class="pod">
      <h3>Bonus : 10 min de podcast (+${XP.podcast} XP)</h3>
      <ul>${PODCASTS.map(p => `<li>${p.u ? `<a href="${p.u}" target="_blank" rel="noopener">${esc(p.n)}</a>` : esc(p.n)} · ${esc(p.d)}</li>`).join("")}</ul>
      <div class="timer"><div class="clock" aria-live="polite">${m}:${pad(sec)}</div><button class="btn" data-timer>${timer.id ? "Pause" : timer.left === 600 ? "Lancer 10 min" : "Reprendre"}</button>${timer.left !== 600 && !timer.id ? `<button class="btn ghost" data-timer-reset>Remettre à zéro</button>` : ""}</div>
      <button class="toggle${rec.podcast ? " on" : ""}" data-podcast aria-pressed="${!!rec.podcast}"><span class="box">${SVG_TICK}</span>Podcast écouté aujourd'hui</button>
    </div>
    <div class="actions">${nl ? `<button class="btn" data-more>🚀 Une leçon de plus : ${esc(nl.t)}</button>` : `<span class="note">La leçon suivante arrive bientôt.</span>`}</div>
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
    const [, flag] = destOf(weekOf(d));
    html += `<section class="libday"><h3><span class="d">${flag} ${d === S.day ? "Aujourd'hui · jour " + d : "Jour " + d}</span>${esc(ld.t)}</h3><ul class="phrases">${ps.map(p => `<li class="phrase">${playBtn(p.en, "sm")}<div><div class="en">${esc(p.en)}</div><div class="fr">${esc(p.fr)}</div><div class="pron">[${esc(p.pr)}]</div></div></li>`).join("")}</ul></section>`;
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
  const L = levelInfo(S.xp);
  const weak = learnedPhrases().filter(p => isFragile(p.key)).slice(0, 8);
  const t = todayKey(); const dow = (new Date(t + "T12:00:00").getDay() + 6) % 7;
  const end = addDays(t, 6 - dow); const start = addDays(end, -16 * 7 + 1);
  const cells = [];
  for (let col = 0; col < 16; col++) for (let row = 0; row < 7; row++) { const k = addDays(start, col * 7 + row); cells.push({ k, on: !!S.done[k], future: k > t, today: k === t }); }
  const heat = `<div class="heat" style="grid-auto-flow:column;grid-template-rows:repeat(7,1fr);grid-template-columns:repeat(16,1fr)">${cells.map(c => `<i class="${c.on ? "on" : ""}${c.today ? " today" : ""}${c.future ? " future" : ""}" title="${c.k}"></i>`).join("")}</div>`;
  const stamps = stampsCount();
  const showWeeks = Math.max(16, Math.ceil((stamps + 1) / 4) * 4);
  const passport = Array.from({ length: showWeeks }, (_, i) => { const w = i + 1; const [city, flag] = destOf(w); const ok = w <= stamps; return `<div class="pstamp${ok ? "" : " locked"}" style="--h:${hueOf(w)};--r:${((w * 37) % 15) - 7}deg" title="Escale ${w}"><span class="f">${ok ? flag : "?"}</span><span class="c">${ok ? esc(city) : "Escale " + w}</span></div>`; }).join("");
  const nb = Object.keys(S.badges).length;
  const badges = BADGES.map(b => `<div class="badge${S.badges[b.id] ? "" : " locked"}" title="${esc(b.d)}"><span class="i">${b.i}</span><span class="t">${esc(S.badges[b.id] ? b.t : b.d)}</span></div>`).join("");
  const vlist = englishVoices();
  const cur = pickVoice();
  v.innerHTML = `
  <section class="card c-accent">
    <div class="eyebrow">Mon niveau</div>
    <div class="levelcard"><div class="row"><span class="lv">${L.lvl}</span><span class="tt">${esc(L.title)}</span></div><div class="xptrack"><i style="width:${L.pct}%"></i></div><div class="note">${S.xp} XP au total · encore ${L.need - L.into} XP pour le niveau ${L.lvl + 1}</div></div>
    <div class="stats">
      <div class="stat"><div class="v">${st}</div><div class="l">${plural(st, "jour d'affilée", "jours d'affilée")}</div></div>
      <div class="stat"><div class="v">${learnedCount()}</div><div class="l">phrases apprises</div></div>
      <div class="stat"><div class="v">${masteredCount()}</div><div class="l">bien connues</div></div>
    </div>
    ${heat}
    <div class="heat-lbl"><span>16 dernières semaines</span><span>${doneDays} ${plural(doneDays, "jour fait", "jours faits")}</span></div>
  </section>
  <section class="card c-accent">
    <div class="eyebrow">Mon passeport</div>
    <h3>${stamps} ${plural(stamps, "tampon", "tampons")} · une escale par semaine terminée</h3>
    <div class="passport">${passport}</div>
  </section>
  <section class="card c-accent">
    <div class="eyebrow">Mes badges</div>
    <h3>${nb} / ${BADGES.length} débloqués</h3>
    <div class="badges">${badges}</div>
  </section>
  ${weak.length ? `<section class="card"><div class="eyebrow">À travailler</div><h3>Les phrases fragiles</h3><p class="note">Elles reviendront en révision. Réécoute-les quand tu as une minute.</p>
    <ul class="phrases">${weak.map(p => `<li class="phrase" style="grid-template-columns:34px minmax(0,1fr)">${playBtn(p.en, "sm")}<div><div class="en" style="font-size:17px">${esc(p.en)}</div><div class="fr">${esc(p.fr)}</div></div></li>`).join("")}</ul></section>` : ""}
  <section class="card">
    <div class="eyebrow">Son et voix</div>
    <div class="switch"><span>Effets sonores (bonnes réponses, niveaux)</span><button data-sound aria-pressed="${!!S.settings.sound}" aria-label="Effets sonores"></button></div>
    <p class="note">Les phrases sont lues par une voix anglaise enregistrée (accent britannique), même téléphone en mode silencieux. Monte simplement le volume.</p>
    ${synth && vlist.length ? `<details><summary class="note">Voix de secours (si une phrase n'a pas d'enregistrement)</summary><div class="field"><label for="voice-sel">Voix du téléphone</label><select id="voice-sel">${vlist.map(o => `<option value="${esc(o.voiceURI)}" ${cur && o.voiceURI === cur.voiceURI ? "selected" : ""}>${esc(o.name)} (${esc(o.lang)})</option>`).join("")}</select></div></details>` : ""}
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
  const prev = S.done[t];
  if (prev) S.stats.extra = true;
  const h = new Date().getHours();
  if (h < 8) S.stats.early = true;
  if (h >= 22) S.stats.night = true;
  if (s.quiz.length && s.qScore === s.quiz.length) S.stats.perfect = (S.stats.perfect || 0) + 1;
  S.stats.maxCombo = Math.max(S.stats.maxCombo || 0, s.maxCombo || 0);
  gain(XP.day, "day");
  if (s.weekEnd) gain(XP.weekReview, "week");
  S.done[t] = { day: s.day, quiz: s.qScore, qn: s.quiz.length, xp: (prev && prev.xp || 0) + s.xp, podcast: !!(prev && prev.podcast) };
  s.news.forEach(p => srsLearn(p.key));
  if (!S.started) S.started = t;
  const finishedDay = s.day;
  S.day = s.day + 1;
  save();
  try { localStorage.removeItem(LS_SESSION); } catch (e) {}
  extraRequested = false;
  session = null;
  render();
  if (finishedDay % 7 === 0) {
    const w = weekOf(finishedDay); const [city, flag] = destOf(w);
    celebrate({ html: `<div class="pstamp big new" style="--h:${hueOf(w)};--r:-8deg"><span class="f">${flag}</span><span class="c">${esc(city)}</span></div>`, kicker: `Escale ${w} terminée`, title: `Tampon : ${city} !`, text: `Prochaine escale : ${destOf(w + 1)[0]} ${destOf(w + 1)[1]}`, sound: SFX.stamp, confetti: 220 });
  } else {
    SFX.win(); confetti(180);
  }
  announceBadges(checkBadges());
}
function startTimer() {
  if (timer.id) return;
  timer.id = setInterval(() => {
    timer.left = Math.max(0, timer.left - 1);
    if (timer.left === 0) { clearInterval(timer.id); timer.id = null; markPodcast(true); }
    if (session && (session.finished || session.step === 5) && !$("#view-today").hidden) { const c = document.querySelector(".timer .clock"); if (c) c.textContent = `${Math.floor(timer.left / 60)}:${pad(timer.left % 60)}`; if (timer.left === 0) renderToday(); }
  }, 1000);
}
function markPodcast(on) {
  const t = todayKey(); if (!S.done[t]) return;
  const was = !!S.done[t].podcast;
  S.done[t].podcast = on;
  if (on && !was && !S.done[t].podXp) { S.done[t].podXp = true; S.xp += XP.podcast; S.done[t].xp = (S.done[t].xp || 0) + XP.podcast; floatXP(XP.podcast); SFX.ok(); updateHeader(true); }
  save(); renderToday();
  announceBadges(checkBadges());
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
  const data = { v: 2, resetId: S.resetId, day: S.day, started: S.started, done: S.done, srs: S.srs, xp: S.xp, badges: S.badges, stats: S.stats, settings: S.settings };
  return "MAD2." + btoa(unescape(encodeURIComponent(JSON.stringify(data))));
}
function importCode(code) {
  const m = String(code || "").trim().match(/^MAD2\.([A-Za-z0-9+/=]+)$/);
  if (!m) return false;
  try { const d = JSON.parse(decodeURIComponent(escape(atob(m[1])))); if (!d || d.v !== 2) return false; S = mergeState(d); save(); session = null; return true; } catch (e) { return false; }
}
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch (e) {
    const ta = document.createElement("textarea"); ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0"; document.body.appendChild(ta); ta.focus(); ta.select();
    let ok = false; try { ok = document.execCommand("copy"); } catch (x) {} document.body.removeChild(ta); return ok;
  }
}

/* Réponse au quiz : bonne ou mauvaise, avec combo. */
function scoreAnswer(ok, q) {
  const s = session;
  if (ok) {
    s.qScore++; s.combo++; s.maxCombo = Math.max(s.maxCombo, s.combo);
    const bonus = s.combo >= 2 ? XP.comboStep * (s.combo - 1) : 0;
    gain((q.kind === "build" ? XP.build : XP.quiz) + bonus, "q" + s.qi);
    if (s.combo >= 2) SFX.combo(s.combo); else SFX.ok();
    if (s.combo >= 3 && s.combo === s.quiz.length) confetti(90);
  } else {
    s.combo = 0; SFX.bad();
    if (q.key && S.srs[q.key]) { srsMiss(q.key); save(); }
  }
}

document.addEventListener("pointerdown", e => { lastPoint = { x: e.clientX, y: e.clientY }; }, true);
document.addEventListener("click", async e => {
  const b = e.target.closest("button, a"); if (!b) return;
  const s = session;
  if (b.hasAttribute("data-demo-reset")) { try { localStorage.removeItem(LS_KEY); localStorage.removeItem(LS_SESSION); } catch (x) {} location.reload(); return; }
  if (b.hasAttribute("data-celeb-close")) { nextCeleb(); return; }
  if (b.dataset.tab) { location.hash = "#" + b.dataset.tab; showTab(b.dataset.tab); return; }
  if (b.dataset.say !== undefined) { speak(b.dataset.say); return; }
  if (b.dataset.speed !== undefined) { S.settings.slow = b.dataset.speed === "1"; save(); document.querySelectorAll("[data-speed]").forEach(x => x.setAttribute("aria-pressed", (x.dataset.speed === "1") === S.settings.slow)); return; }
  if (b.hasAttribute("data-sound")) { S.settings.sound = !S.settings.sound; save(); b.setAttribute("aria-pressed", S.settings.sound); if (S.settings.sound) SFX.ok(); return; }
  if (b.hasAttribute("data-playall")) {
    if (playing) { stopAll(); return; }
    const which = b.dataset.playall;
    if (which === "new") playAll(s.news.map((p, i) => ({ text: p.en, sel: "#new-" + i })));
    else if (which === "teaser") { const l = lessonFor(1); if (l) playAll(l.p.map(p => ({ text: p[0], sel: null })), 1); }
    else if (which === "gram") playAll((s.lesson.g.ex || []).map((x, i) => ({ text: x[0], sel: "#gex-" + i })), 2);
    return;
  }
  if (b.hasAttribute("data-toast-action")) { const el = $("#toast"); el.hidden = true; if (el._action) el._action(); return; }
  if (b.dataset.welcome !== undefined) { welcomeDay = Math.min(Math.max(1, (welcomeDay || META.startDay || 1) + Number(b.dataset.welcome)), Math.max(1, maxDay())); renderToday(); return; }
  if (b.dataset.start !== undefined) { S.day = Number(b.dataset.start) || 1; save(); session = null; render(); SFX.ok(); return; }
  if (b.hasAttribute("data-export")) { const ok = await copyText(exportCode()); toast(ok ? "Code copié. Colle-le dans l'autre appareil, onglet Bilan." : "Impossible de copier automatiquement."); if (!ok) { const box = $("#import-box"); if (box) { box.value = exportCode(); box.select(); } } return; }
  if (b.hasAttribute("data-import")) { const box = $("#import-box"); if (importCode(box && box.value)) { toast("Progression restaurée."); render(); location.hash = "#today"; showTab("today"); } else toast("Ce code n'est pas valide."); return; }
  if (b.dataset.dayshift !== undefined) { S.day = Math.min(Math.max(1, (S.day || 1) + Number(b.dataset.dayshift)), maxDay() + 1); save(); session = null; try { localStorage.removeItem(LS_SESSION); } catch (x) {} render(); return; }
  if (b.hasAttribute("data-reset")) { if (b.dataset.confirm === "1") { S = freshState(); save(); try { localStorage.removeItem(LS_SESSION); } catch (x) {} session = null; welcomeDay = 0; render(); location.hash = "#today"; showTab("today"); toast("Tout est remis à zéro."); } else { b.dataset.confirm = "1"; b.textContent = "Confirmer : tout effacer ?"; setTimeout(() => { b.dataset.confirm = ""; b.textContent = "Tout remettre à zéro"; }, 4000); } return; }
  if (b.dataset.theme !== undefined) { libTheme = b.dataset.theme; renderPhrases(); return; }
  if (!s) return;
  if (b.dataset.step) { stopAll(); s.step = +b.dataset.step; saveSession(); renderToday(); window.scrollTo(0, 0); return; }
  if (b.dataset.tick !== undefined) { const i = +b.dataset.tick; s.repeated[i] = !s.repeated[i]; if (s.repeated[i]) { SFX.tick(); gain(XP.repeat, "rep" + i); } saveSession(); renderToday(); return; }
  if (b.hasAttribute("data-next")) { stopAll(); s.step = Math.min(4, s.step + 1); saveSession(); renderToday(); window.scrollTo(0, 0); if (s.step === 3 && s.quiz[s.qi] && s.quiz[s.qi].kind === "listen" && !s.qAns[s.qi]) speak(s.quiz[s.qi].en, 200); return; }
  if (b.dataset.show !== undefined) { const i = +b.dataset.show; s.revShown[i] = true; saveSession(); renderToday(); speak(s.review[i].en); return; }
  if (b.dataset.rev !== undefined) { const i = +b.dataset.rev, v = b.dataset.val, p = s.review[i]; s.revAns[i] = v; if (v === "again") { srsAgain(p.key); gain(XP.revAgain, "rev" + i); } else { srsKnow(p.key); gain(XP.revGood, "rev" + i); SFX.ok(); } save(); saveSession(); renderToday(); return; }
  if (b.dataset.opt !== undefined) {
    const q = s.quiz[s.qi]; if (s.qAns[s.qi]) return; const i = +b.dataset.opt;
    const ok = q.kind === "say" ? q.opts[i].key === q.key : !!q.opts[i].ok;
    s.qAns[s.qi] = { pick: i, ok }; scoreAnswer(ok, q);
    saveSession(); renderToday(); if (q.kind === "say") speak(q.en, 350); return;
  }
  if (b.dataset.chip !== undefined) {
    const q = s.quiz[s.qi]; if (s.qAns[s.qi]) return;
    const ci = +b.dataset.chip;
    const st = s.build[s.qi] || (s.build[s.qi] = { picked: [], miss: 0 });
    const expected = q.tokens[st.picked.length];
    if (q.chips[ci].t.toLowerCase() === expected.toLowerCase()) {
      st.picked.push(ci); SFX.tick();
      if (st.picked.length === q.tokens.length) { const ok = st.miss === 0; s.qAns[s.qi] = { ok }; scoreAnswer(ok, q); speak(q.en, 350); }
      saveSession(); renderToday();
    } else {
      st.miss++; SFX.bad(); saveSession(); renderToday();
      const el = document.querySelector(`[data-chip="${ci}"]`); if (el) { el.classList.add("shake"); setTimeout(() => el.classList.remove("shake"), 450); }
    }
    return;
  }
  if (b.hasAttribute("data-build-skip")) { const q = s.quiz[s.qi]; if (s.qAns[s.qi]) return; s.qAns[s.qi] = { ok: false }; scoreAnswer(false, q); saveSession(); renderToday(); speak(q.en, 300); return; }
  if (b.hasAttribute("data-qnext")) { s.qi++; saveSession(); renderToday(); window.scrollTo(0, 0); const q = s.quiz[s.qi]; if (q && q.kind === "listen") speak(q.en, 200); return; }
  if (b.hasAttribute("data-requiz")) { s.qi = 0; s.qAns = {}; s.qScore = 0; s.build = {}; s.combo = 0; saveSession(); renderToday(); const q = s.quiz[0]; if (q && q.kind === "listen") speak(q.en, 200); return; }
  if (b.dataset.gsay !== undefined) { const i = +b.dataset.gsay; s.gsay[i] = true; gain(XP.gsay, "g" + i); saveSession(); renderToday(); speak(s.lesson.g.say[i][0]); return; }
  if (b.hasAttribute("data-finish")) { stopAll(); completeDay(); window.scrollTo(0, 0); return; }
  if (b.hasAttribute("data-podcast")) { const t = todayKey(); if (!S.done[t]) return; markPodcast(!S.done[t].podcast); return; }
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
  if (DEMO) {
    const b = document.createElement("div");
    b.className = "demo-band";
    b.innerHTML = `Mode démo · rien n'est enregistré dans ta vraie progression · <button data-demo-reset>Recommencer</button> · <a href="./">Quitter</a>`;
    document.body.prepend(b);
  }
  loadState();
  const [ok] = await Promise.all([loadLessons(), loadAudioIndex()]);
  if (!ok) { $("#view-today").innerHTML = `<section class="card"><h2>Pas de connexion</h2><p class="lead">Les leçons n'ont pas pu être chargées. Connecte-toi une première fois, ensuite l'app marche aussi hors ligne.</p></section>`; return; }
  // Remise à zéro demandée depuis le dépôt (meta.resetId) : on repart de rien, une seule fois.
  if (!DEMO && META.resetId && S.resetId !== META.resetId) { S = freshState(); S.resetId = META.resetId; save(); try { localStorage.removeItem(LS_SESSION); } catch (e) {} }
  // Avant la date de départ, pas de leçon.
  if (daysUntilStart() > 0) S.day = 0;
  if (S.day > 0 && S.day > maxDay() + 1) S.day = maxDay() + 1;
  // Les journées faites avant la version ludique rapportent leur XP rétroactivement.
  render();
  const h = location.hash.replace("#", "");
  showTab(["today", "phrases", "bilan"].includes(h) ? h : "today");
  registerSW();
  const fresh = checkBadges(); if (fresh.length) setTimeout(() => announceBadges(fresh), 600);
})();
