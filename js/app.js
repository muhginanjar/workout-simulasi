/* =========================================================
   GerakQuest — Aplikasi utama
   Routing hash, state (localStorage), gamifikasi & player workout
   ========================================================= */
'use strict';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const fmt = n => Math.round(n).toLocaleString('id-ID');
const KEY = 'gerakquest.v1';

/* ---------------- Tanggal ---------------- */
function dkey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function parseKey(k) { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); }
function diffDays(a, b) { return Math.round((parseKey(b) - parseKey(a)) / 86400000); }
function addDays(k, n) { const d = parseKey(k); d.setDate(d.getDate() + n); return dkey(d); }
function weekStart(k) { const d = parseKey(k); return addDays(k, -((d.getDay() + 6) % 7)); }
const HARI = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
function prettyDate(k) { const d = parseKey(k); return `${HARI[d.getDay()]}, ${d.getDate()} ${BULAN[d.getMonth()]}`; }
function mmss(sec) { sec = Math.max(0, Math.ceil(sec)); const m = Math.floor(sec / 60), s = sec % 60; return `${m}:${String(s).padStart(2, '0')}`; }
function durText(sec) { const m = Math.round(sec / 60); return m >= 60 ? `${Math.floor(m / 60)} j ${m % 60} m` : `${m} menit`; }

/* ---------------- State ---------------- */
function defaultState() {
  return {
    v: 1,
    profile: { name: '', avatar: '🦁', weight: 65, goalDays: 3, exp: 1, theme: 'light', sound: true, tick: true, autoNext: true, voice: false, onboarded: false },
    xp: 0,
    stats: { str: 0, end: 0, flx: 0, agi: 0 },
    history: [],
    prs: {},
    lastKg: {},
    ach: {},
    streak: { cur: 0, best: 0, last: null, freezes: 0, used: 0 },
    day: null,
    questDays: 0,
    programs: {},
    activeProgram: null,
    custom: [],
    viewedEx: [],
    doneW: [],
  };
}
let S = load();
function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY));
    if (raw && raw.profile) {
      const d = defaultState();
      return { ...d, ...raw, profile: { ...d.profile, ...raw.profile }, stats: { ...d.stats, ...raw.stats }, streak: { ...d.streak, ...raw.streak } };
    }
  } catch (e) { /* abaikan */ }
  return defaultState();
}
function applyTheme() {
  const t = ['light', 'dark', 'system'].includes(S.profile.theme) ? S.profile.theme : 'light';
  document.documentElement.dataset.theme = t;
  const dark = t === 'dark' || (t === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', dark ? '#0f1115' : '#f5f6fa');
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* storage penuh/terblokir */ } }

/* ---------------- Workout lookup ---------------- */
const PROGRAM_SESSIONS = {};
PROGRAMS.forEach(p => p.sessions.forEach(s => { if (typeof s === 'object') PROGRAM_SESSIONS[s.id] = s; }));
const sessionId = s => (typeof s === 'string' ? s : s.id);
const TEMP = {};
function getWorkout(id) { return WORKOUTS.find(w => w.id === id) || PROGRAM_SESSIONS[id] || S.custom.find(w => w.id === id) || TEMP[id]; }
function getProgram(id) { return PROGRAMS.find(p => p.id === id); }

/* ---------------- Level & XP ---------------- */
const xpNeed = l => 100 + (l - 1) * 60;
function levelInfo(xp = S.xp) {
  let l = 1, rest = xp;
  while (rest >= xpNeed(l)) { rest -= xpNeed(l); l++; }
  return { level: l, cur: rest, need: xpNeed(l), pct: rest / xpNeed(l) * 100 };
}
function rankOf(level) { let r = RANKS[0]; RANKS.forEach(x => { if (level >= x.min) r = x; }); return r; }
function nextRank(level) { return RANKS.find(x => x.min > level); }
function streakMult() { return 1 + Math.min(S.streak.cur, 10) * 0.03; }
function workoutXp(min, lvl) { return Math.round((min * 8 + 30) * (1 + ((lvl || 1) - 1) * 0.15) * streakMult()); }
function statLevel(p) { const l = Math.floor(Math.sqrt(p / 3)) + 1; const a = 3 * (l - 1) ** 2, b = 3 * l ** 2; return { l, pct: (p - a) / (b - a) * 100 }; }

let EVENTS = [];
function addXp(n) {
  const before = levelInfo().level;
  S.xp += Math.max(0, Math.round(n));
  const after = levelInfo().level;
  if (after > before) {
    EVENTS.push({ type: 'level', level: after });
    const r = rankOf(after);
    if (rankOf(before) !== r) EVENTS.push({ type: 'rank', rank: r });
  }
}

/* ---------------- Hari, streak & quest harian ---------------- */
const QUESTS = [
  { id: 'q-workout', icon: '🏋️', text: 'Selesaikan 1 workout', goal: 1, xp: 40, val: d => d.workouts },
  { id: 'q-20min', icon: '⏱️', text: 'Aktif minimal 20 menit', goal: 20, xp: 40, val: d => d.min },
  { id: 'q-40min', icon: '⌛', text: 'Aktif minimal 40 menit', goal: 40, xp: 70, val: d => d.min },
  { id: 'q-cardio', icon: '🏃', text: 'Catat 1 sesi lari / sepeda / jalan', goal: 1, xp: 40, val: d => d.cardio },
  { id: 'q-mob', icon: '🧘', text: 'Lakukan 1 sesi mobilitas / yoga', goal: 1, xp: 40, val: d => d.mobility },
  { id: 'q-learn', icon: '📚', text: 'Pelajari 3 gerakan di Pustaka', goal: 3, xp: 25, val: d => d.viewed.length },
  { id: 'q-kcal', icon: '🔥', text: 'Bakar 150 kkal', goal: 150, xp: 50, val: d => d.kcal },
  { id: 'q-reps', icon: '🔢', text: 'Selesaikan 100 repetisi', goal: 100, xp: 50, val: d => d.reps },
  { id: 'q-new', icon: '🆕', text: 'Coba workout yang belum pernah kamu lakukan', goal: 1, xp: 60, val: d => d.newW },
  { id: 'q-2cats', icon: '🎨', text: 'Latihan di 2 kategori berbeda', goal: 2, xp: 60, val: d => d.cats.length },
];
const QMAP = Object.fromEntries(QUESTS.map(q => [q.id, q]));
function seeded(seed) { let x = 0; for (const c of seed) x = (x * 31 + c.charCodeAt(0)) >>> 0; return () => { x = (x * 1664525 + 1013904223) >>> 0; return x / 4294967296; }; }
function ensureDay() {
  const today = dkey();
  if (S.day && S.day.date === today) return;
  const rnd = seeded(today + (S.profile.name || ''));
  const first = rnd() < 0.5 ? 'q-workout' : 'q-20min';
  const pool = QUESTS.map(q => q.id).filter(id => !['q-workout', 'q-20min', 'q-40min'].includes(id) || (id === 'q-40min' && S.profile.exp > 1));
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  S.day = { date: today, workouts: 0, min: 0, cardio: 0, mobility: 0, kcal: 0, reps: 0, newW: 0, cats: [], viewed: [], quests: [first, ...pool.slice(0, 2)], done: [], bonus: false };
  save();
}
function checkStreak() {
  const st = S.streak, today = dkey();
  if (!st.last || st.cur === 0) return;
  const gap = diffDays(st.last, today);
  if (gap <= 1) return;
  const missed = gap - 1;
  if (st.freezes >= missed) {
    st.freezes -= missed; st.used += missed; st.last = addDays(today, -1);
    EVENTS.push({ type: 'freeze', n: missed });
  } else {
    st.cur = 0;
  }
  save();
}
function markActive() {
  const st = S.streak, today = dkey();
  if (st.last === today) return;
  st.cur = st.last && diffDays(st.last, today) === 1 ? st.cur + 1 : 1;
  st.last = today;
  st.best = Math.max(st.best, st.cur);
  if (st.cur % 7 === 0 && st.freezes < 2) { st.freezes++; EVENTS.push({ type: 'gotFreeze' }); }
}
function updateQuests() {
  ensureDay();
  const d = S.day;
  d.quests.forEach(id => {
    const q = QMAP[id];
    if (q && !d.done.includes(id) && q.val(d) >= q.goal) { d.done.push(id); addXp(q.xp); EVENTS.push({ type: 'quest', q }); }
  });
  if (!d.bonus && d.quests.every(id => d.done.includes(id))) {
    d.bonus = true; S.questDays++; addXp(75); EVENTS.push({ type: 'questBonus' });
  }
}

/* ---------------- Agregat & pencapaian ---------------- */
function agg() {
  const h = S.history, w = h.filter(x => x.kind === 'workout');
  const sum = (arr, f) => arr.reduce((a, x) => a + (f(x) || 0), 0);
  const runs = h.filter(x => x.sport === 'lari'), rides = h.filter(x => x.sport === 'sepeda');
  const cats = new Set(h.map(x => x.cat));
  const dates = new Set(h.map(x => x.date));
  let weekend = false;
  dates.forEach(k => { if (parseKey(k).getDay() === 6 && dates.has(addDays(k, 1))) weekend = true; });
  const weeks = {};
  dates.forEach(k => { const wk = weekStart(k); weeks[wk] = (weeks[wk] || 0) + 1; });
  return {
    workouts: w.length, sessions: h.length,
    min: sum(h, x => x.min), kcal: sum(h, x => x.kcal),
    runKm: sum(runs, x => x.dist), rideKm: sum(rides, x => x.dist), walkKm: sum(h.filter(x => x.sport === 'jalan'), x => x.dist),
    maxRun: Math.max(0, ...runs.map(x => x.dist || 0)), maxRide: Math.max(0, ...rides.map(x => x.dist || 0)),
    cats, early: h.some(x => x.hour < 7), night: h.some(x => x.hour >= 21), weekend,
    weeksHit: Object.values(weeks).filter(n => n >= S.profile.goalDays).length,
    prCount: Object.values(S.prs).reduce((a, p) => a + (p.count || 0), 0),
    programsDone: PROGRAMS.filter(p => (S.programs[p.id] || 0) >= p.sessions.length).length,
    variety: S.doneW.length,
  };
}
const MAIN_CATS = ['rumah', 'gym', 'kalistenik', 'beban', 'hiit', 'lari', 'sepeda', 'mobilitas'];
const ACHIEVEMENTS = [
  { id: 'first', icon: '🎉', name: 'Langkah Pertama', desc: 'Selesaikan workout pertamamu', ok: a => a.workouts >= 1 },
  { id: 'w10', icon: '🔟', name: 'Mulai Terbiasa', desc: 'Selesaikan 10 workout', ok: a => a.workouts >= 10 },
  { id: 'w25', icon: '🎖️', name: 'Disiplin', desc: 'Selesaikan 25 workout', ok: a => a.workouts >= 25 },
  { id: 'w50', icon: '🏅', name: 'Setengah Abad', desc: 'Selesaikan 50 workout', ok: a => a.workouts >= 50 },
  { id: 'w100', icon: '💯', name: 'Seratus Sesi', desc: 'Selesaikan 100 workout', ok: a => a.workouts >= 100 },
  { id: 's3', icon: '🔥', name: 'Memanas', desc: 'Streak 3 hari', ok: () => S.streak.best >= 3 },
  { id: 's7', icon: '📆', name: 'Seminggu Penuh', desc: 'Streak 7 hari', ok: () => S.streak.best >= 7 },
  { id: 's14', icon: '🌋', name: 'Tak Terbendung', desc: 'Streak 14 hari', ok: () => S.streak.best >= 14 },
  { id: 's30', icon: '☄️', name: 'Kebiasaan Baja', desc: 'Streak 30 hari', ok: () => S.streak.best >= 30 },
  { id: 's100', icon: '🌞', name: 'Seratus Hari', desc: 'Streak 100 hari', ok: () => S.streak.best >= 100 },
  { id: 'l5', icon: '⭐', name: 'Naik Kelas', desc: 'Capai level 5', ok: () => levelInfo().level >= 5 },
  { id: 'l10', icon: '🌟', name: 'Pejuang Sejati', desc: 'Capai level 10', ok: () => levelInfo().level >= 10 },
  { id: 'l20', icon: '💫', name: 'Gladiator', desc: 'Capai level 20', ok: () => levelInfo().level >= 20 },
  { id: 'l30', icon: '🏆', name: 'Sang Juara', desc: 'Capai level 30', ok: () => levelInfo().level >= 30 },
  { id: 'm300', icon: '⏳', name: '5 Jam Berkeringat', desc: 'Total 300 menit aktif', ok: a => a.min >= 300 },
  { id: 'm1500', icon: '⌛', name: '25 Jam Berkeringat', desc: 'Total 1.500 menit aktif', ok: a => a.min >= 1500 },
  { id: 'm6000', icon: '🕰️', name: '100 Jam Berkeringat', desc: 'Total 6.000 menit aktif', ok: a => a.min >= 6000 },
  { id: 'k5000', icon: '🍕', name: 'Pembakar Pizza', desc: 'Bakar total 5.000 kkal', ok: a => a.kcal >= 5000 },
  { id: 'k20000', icon: '🎂', name: 'Tungku Berjalan', desc: 'Bakar total 20.000 kkal', ok: a => a.kcal >= 20000 },
  { id: 'r5', icon: '🏁', name: 'Pelari 5K', desc: 'Lari 5 km dalam satu sesi', ok: a => a.maxRun >= 5 },
  { id: 'r10', icon: '🥇', name: 'Pelari 10K', desc: 'Lari 10 km dalam satu sesi', ok: a => a.maxRun >= 10 },
  { id: 'r21', icon: '🎽', name: 'Half Marathon', desc: 'Lari 21,1 km dalam satu sesi', ok: a => a.maxRun >= 21.1 },
  { id: 'rt100', icon: '🛣️', name: 'Seratus Kilometer', desc: 'Total lari 100 km', ok: a => a.runKm >= 100 },
  { id: 'b20', icon: '🚲', name: 'Gowes Perdana', desc: 'Bersepeda 20 km dalam satu sesi', ok: a => a.maxRide >= 20 },
  { id: 'b50', icon: '🚴', name: 'Gran Fondo Mini', desc: 'Bersepeda 50 km dalam satu sesi', ok: a => a.maxRide >= 50 },
  { id: 'b100', icon: '🏔️', name: 'Century Ride', desc: 'Bersepeda 100 km dalam satu sesi', ok: a => a.maxRide >= 100 },
  { id: 'bt500', icon: '🌏', name: 'Penjelajah', desc: 'Total bersepeda 500 km', ok: a => a.rideKm >= 500 },
  { id: 'walk50', icon: '🚶', name: 'Pejalan Tangguh', desc: 'Total jalan kaki 50 km', ok: a => a.walkKm >= 50 },
  { id: 'allcat', icon: '🌈', name: 'Serba Bisa', desc: 'Berlatih di 8 kategori berbeda', ok: a => MAIN_CATS.every(c => a.cats.has(c)) },
  { id: 'var10', icon: '🧭', name: 'Penjelajah Latihan', desc: 'Coba 10 workout berbeda', ok: a => a.variety >= 10 },
  { id: 'early', icon: '🌅', name: 'Burung Pagi', desc: 'Berlatih sebelum jam 07.00', ok: a => a.early },
  { id: 'night', icon: '🦉', name: 'Burung Hantu', desc: 'Berlatih setelah jam 21.00', ok: a => a.night },
  { id: 'weekend', icon: '🎡', name: 'Pejuang Akhir Pekan', desc: 'Berlatih Sabtu & Minggu berturut-turut', ok: a => a.weekend },
  { id: 'goal1', icon: '🎯', name: 'Tepat Sasaran', desc: 'Capai target mingguan', ok: a => a.weeksHit >= 1 },
  { id: 'goal4', icon: '📈', name: 'Sebulan Konsisten', desc: 'Capai target mingguan 4 kali', ok: a => a.weeksHit >= 4 },
  { id: 'goal12', icon: '🗿', name: 'Tak Tergoyahkan', desc: 'Capai target mingguan 12 kali', ok: a => a.weeksHit >= 12 },
  { id: 'quest1', icon: '📜', name: 'Pemburu Quest', desc: 'Selesaikan semua quest harian', ok: () => S.questDays >= 1 },
  { id: 'quest10', icon: '🗺️', name: 'Master Quest', desc: 'Sapu bersih quest harian 10 kali', ok: () => S.questDays >= 10 },
  { id: 'pr1', icon: '📊', name: 'Rekor Baru!', desc: 'Pecahkan rekor pribadi', ok: a => a.prCount >= 1 },
  { id: 'pr10', icon: '🚀', name: 'Mesin Rekor', desc: 'Pecahkan 10 rekor pribadi', ok: a => a.prCount >= 10 },
  { id: 'learn20', icon: '📚', name: 'Kutu Buku Gym', desc: 'Pelajari 20 gerakan di Pustaka', ok: () => S.viewedEx.length >= 20 },
  { id: 'learn60', icon: '🎓', name: 'Profesor Gerak', desc: 'Pelajari 60 gerakan di Pustaka', ok: () => S.viewedEx.length >= 60 },
  { id: 'custom', icon: '🛠️', name: 'Arsitek Latihan', desc: 'Buat workout kustom sendiri', ok: () => S.custom.length >= 1 },
  { id: 'prog', icon: '🎓', name: 'Lulus Program', desc: 'Tuntaskan satu program penuh', ok: a => a.programsDone >= 1 },
  { id: 'freeze', icon: '🧊', name: 'Diselamatkan Es', desc: 'Streak freeze menyelamatkan streak-mu', ok: () => S.streak.used >= 1 },
];
function checkAchievements() {
  const a = agg();
  ACHIEVEMENTS.forEach(x => {
    if (!S.ach[x.id] && x.ok(a)) { S.ach[x.id] = Date.now(); addXp(50); EVENTS.push({ type: 'ach', x }); }
  });
}

/* Catat aktivitas apa pun (workout / kardio) */
function recordActivity(entry) {
  ensureDay(); checkStreak();
  const now = new Date();
  entry.date = dkey(now); entry.t = now.getTime(); entry.hour = now.getHours(); entry.id = 'h' + now.getTime();
  const d = S.day;
  markActive();
  if (entry.kind === 'workout') d.workouts++;
  if (entry.kind === 'cardio') d.cardio++;
  if (entry.cat === 'mobilitas') d.mobility++;
  if (entry.kind === 'workout' && (entry.cat === 'lari' || entry.cat === 'sepeda')) d.cardio++;
  d.min += entry.min; d.kcal += entry.kcal; d.reps += entry.reps || 0;
  if (!d.cats.includes(entry.cat)) d.cats.push(entry.cat);
  if (entry.wid && !entry.wid.startsWith('quick-') && !S.doneW.includes(entry.wid)) { S.doneW.push(entry.wid); d.newW++; }
  Object.entries(entry.stats || {}).forEach(([k, v]) => { S.stats[k] = (S.stats[k] || 0) + v; });
  S.history.unshift(entry);
  addXp(entry.xp);
  updateQuests();
  checkAchievements();
  save();
}

/* ---------------- Estimasi workout ---------------- */
function buildSteps(w) {
  const steps = [];
  const routine = (rid, phase) => (ROUTINES[rid]?.items || []).forEach(([ex, dur]) => { if (EX[ex]) steps.push({ phase, ex, mode: 'time', dur }); });
  const mk = (b, label) => (b.reps ? { phase: 'main', ex: b.ex, mode: 'reps', reps: b.reps, label } : { phase: 'main', ex: b.ex, mode: 'time', dur: b.time || 30, label });
  routine(w.warmup, 'warmup');
  const main = [];
  const blocks = w.blocks.filter(b => EX[b.ex]);
  if (w.rounds) {
    for (let r = 1; r <= w.rounds; r++) {
      blocks.forEach((b, i) => {
        main.push(mk(b, `Ronde ${r}/${w.rounds}`));
        if (i === blocks.length - 1) { if (r < w.rounds && w.roundRest) main.push({ phase: 'main', mode: 'rest', dur: w.roundRest, label: 'Istirahat antar ronde' }); }
        else if (b.rest) main.push({ phase: 'main', mode: 'rest', dur: b.rest });
      });
    }
  } else {
    blocks.forEach(b => {
      const sets = b.sets || 1;
      for (let s = 1; s <= sets; s++) {
        main.push(mk(b, sets > 1 ? `Set ${s}/${sets}` : ''));
        if (b.rest) main.push({ phase: 'main', mode: 'rest', dur: b.rest });
      }
    });
  }
  while (main.length && main[main.length - 1].mode === 'rest') main.pop();
  steps.push(...main);
  routine(w.cooldown, 'cooldown');
  return steps;
}
const stepSec = s => (s.mode === 'reps' ? s.reps * 3 + 8 : s.dur);
function estimate(w) {
  const steps = buildSteps(w), kg = S.profile.weight || 65;
  let sec = 0, kcal = 0;
  steps.forEach(s => { const t = stepSec(s); sec += t; kcal += (s.mode === 'rest' ? 1.8 : EX[s.ex].met) * kg * t / 3600; });
  return { sec, kcal, min: sec / 60, xp: workoutXp(sec / 60, w.level), steps };
}
const isHold = e => e.type === 'time' && !e.cats.some(c => ['lari', 'sepeda', 'pemanasan', 'pendinginan'].includes(c));
const isWeighted = e => e.type === 'reps' && (e.cats.includes('beban') || e.cats.includes('gym')) && !/palang|tanpa alat/i.test(e.equip);

/* ---------------- UI helpers ---------------- */
function toast(html, cls = '') {
  const t = document.createElement('div');
  t.className = 'toast ' + cls; t.innerHTML = html;
  const box = $('#toasts'); box.appendChild(t);
  while (box.children.length > 3) box.firstElementChild.remove();
  setTimeout(() => t.classList.add('out'), 3600);
  setTimeout(() => t.remove(), 4100);
}
function flushEvents(silent = false) {
  const ev = EVENTS; EVENTS = [];
  if (!silent) ev.forEach(e => {
    if (e.type === 'quest') toast(`${e.q.icon} Quest selesai: <b>${esc(e.q.text)}</b> <span class="xp">+${e.q.xp} XP</span>`, 'good');
    if (e.type === 'questBonus') toast('📜 Semua quest hari ini beres! <span class="xp">+75 XP</span>', 'good');
    if (e.type === 'ach') toast(`🏅 Lencana baru: <b>${e.x.icon} ${esc(e.x.name)}</b> <span class="xp">+50 XP</span>`, 'gold');
    if (e.type === 'level') { toast(`⬆️ Naik ke <b>Level ${e.level}</b>!`, 'xp'); confetti(); }
    if (e.type === 'rank') toast(`${e.rank.icon} Pangkat baru: <b>${e.rank.name}</b>`, 'gold');
    if (e.type === 'freeze') toast(`🧊 Streak freeze dipakai (${e.n} hari) — streak-mu selamat!`, 'info');
    if (e.type === 'gotFreeze') toast('🧊 Kamu dapat 1 <b>Streak Freeze</b> karena streak 7 hari!', 'info');
  });
  return ev;
}
function openModal(html, cls = '') {
  closeModal();
  const m = document.createElement('div');
  m.className = 'modal-wrap'; m.id = 'modal';
  m.innerHTML = `<div class="modal ${cls}" role="dialog" aria-modal="true"><button class="modal-x" data-act="modal-close" aria-label="Tutup">✕</button>${html}</div>`;
  m.addEventListener('click', e => { if (e.target === m && !cls.includes('locked')) closeModal(); });
  document.body.appendChild(m);
  requestAnimationFrame(() => m.classList.add('show'));
}
function closeModal() { $('#modal')?.remove(); }
function confirmBox(msg, ok = 'Ya', cancel = 'Batal') {
  return new Promise(res => {
    openModal(`<div class="confirm"><p>${msg}</p><div class="row end"><button class="btn ghost" id="cf-no">${cancel}</button><button class="btn" id="cf-yes">${ok}</button></div></div>`, 'small');
    $('#cf-no').onclick = () => { closeModal(); res(false); };
    $('#cf-yes').onclick = () => { closeModal(); res(true); };
    $('.modal-x').onclick = () => { closeModal(); res(false); };
  });
}
function ring(pct, size = 120, stroke = 10, color = 'var(--accent)', inner = '') {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r, off = c * (1 - clamp(pct, 0, 100) / 100);
  return `<div class="ring" style="width:${size}px;height:${size}px"><svg viewBox="0 0 ${size} ${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" stroke="var(--line)" stroke-width="${stroke}" fill="none"/><circle class="ring-fg" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke="${color}" stroke-width="${stroke}" fill="none" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${off}" transform="rotate(-90 ${size / 2} ${size / 2})"/></svg><div class="ring-in">${inner}</div></div>`;
}
const catChip = c => `<span class="chip" style="--c:${CATEGORIES[c]?.color}">${CATEGORIES[c]?.icon} ${CATEGORIES[c]?.name}</span>`;
const lvlDots = l => `<span class="lvl" title="${LEVELS[l]}">${'●'.repeat(l)}${'○'.repeat(3 - l)} ${LEVELS[l]}</span>`;

/* ---------------- Audio & suara ---------------- */
let AC = null;
function beep(freq = 880, ms = 120, vol = 0.15) {
  if (!S.profile.sound) return;
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const o = AC.createOscillator(), g = AC.createGain();
    o.frequency.value = freq; o.type = 'sine';
    g.gain.setValueAtTime(vol, AC.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, AC.currentTime + ms / 1000);
    o.connect(g).connect(AC.destination); o.start(); o.stop(AC.currentTime + ms / 1000);
  } catch (e) { /* tidak didukung */ }
}
function speak(text) {
  if (!S.profile.voice || !('speechSynthesis' in window)) return;
  try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = 'id-ID'; u.rate = 1.05; speechSynthesis.speak(u); } catch (e) { /* abaikan */ }
}

/* ---------------- Confetti ---------------- */
function confetti() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const cv = document.createElement('canvas'); cv.className = 'confetti';
  document.body.appendChild(cv);
  const ctx = cv.getContext('2d'); cv.width = innerWidth; cv.height = innerHeight;
  const cols = ['#ff6b2c', '#ffb627', '#22c55e', '#8b5cf6', '#06b6d4', '#ec4899'];
  const ps = Array.from({ length: 140 }, () => ({ x: innerWidth / 2 + (Math.random() - 0.5) * 200, y: innerHeight * 0.35, vx: (Math.random() - 0.5) * 14, vy: -Math.random() * 14 - 4, s: Math.random() * 6 + 4, c: cols[Math.floor(Math.random() * cols.length)], r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3 }));
  let f = 0;
  (function draw() {
    ctx.clearRect(0, 0, cv.width, cv.height);
    ps.forEach(p => { p.vy += 0.35; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.r += p.vr; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c; ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); ctx.restore(); });
    if (++f < 150) requestAnimationFrame(draw); else cv.remove();
  })();
}

/* =========================================================
   ROUTER & VIEWS
   ========================================================= */
const F = { cat: 'all', lvl: 0, libCat: 'all', libLvl: 0, libQ: '' };
const B = { name: '', cat: 'rumah', mode: 'sets', rounds: 3, roundRest: 60, warmup: 'wu-umum', cooldown: 'cd-umum', items: [] };
let lastPath = '';

function parseHash() {
  const h = location.hash.replace(/^#\/?/, '') || 'beranda';
  const [path, qs] = h.split('?');
  return { parts: path.split('/'), q: new URLSearchParams(qs || '') };
}
function render() {
  ensureDay(); checkStreak();
  const { parts, q } = parseHash();
  const [page, arg] = parts;
  const views = { beranda: vHome, latihan: vWorkouts, program: vPrograms, buat: vBuilder, w: () => vWorkoutDetail(arg, q.get('prog')), p: () => vProgramDetail(arg), pustaka: vLibrary, panduan: vGuides, kardio: vCardio, saya: vProfile, lencana: vBadges, riwayat: vHistory, pengaturan: vSettings };
  const fn = views[page] || vHome;
  $('#view').innerHTML = fn();
  FIG.mount($('#view'));
  const nav = { beranda: 'beranda', latihan: 'latihan', program: 'latihan', buat: 'latihan', w: 'latihan', p: 'latihan', pustaka: 'pustaka', panduan: 'pustaka', kardio: 'kardio', saya: 'saya', lencana: 'saya', riwayat: 'saya', pengaturan: 'saya' }[page] || 'beranda';
  $$('.nav a').forEach(a => a.classList.toggle('active', a.dataset.nav === nav));
  renderTopbar();
  if (location.hash !== lastPath) { window.scrollTo(0, 0); lastPath = location.hash; }
  flushEvents();
  save();
}
function renderTopbar() {
  const li = levelInfo(), r = rankOf(li.level);
  $('#topstats').innerHTML = `
    <span class="pill" title="Streak"><span class="${S.streak.last === dkey() ? '' : 'dim'}">🔥</span> ${S.streak.cur}</span>
    <span class="pill" title="Streak freeze">🧊 ${S.streak.freezes}</span>
    <button class="pill iconpill" data-act="refresh" title="Muat ulang aplikasi" aria-label="Muat ulang">🔄</button>
    <a href="#/saya" class="pill lvlpill" title="${r.name}">${r.icon} Lv ${li.level}<span class="minibar"><i style="width:${li.pct}%"></i></span></a>`;
}
const tabs = (items, active) => `<div class="tabs">${items.map(([href, label]) => `<a href="#/${href}" class="${href === active ? 'on' : ''}">${label}</a>`).join('')}</div>`;

/* ---------------- BERANDA ---------------- */
function recommend() {
  if (S.activeProgram) {
    const p = getProgram(S.activeProgram), done = S.programs[p?.id] || 0;
    if (p && done < p.sessions.length) return { w: getWorkout(sessionId(p.sessions[done])), prog: p, n: done + 1 };
  }
  const rnd = seeded(dkey() + 'rec');
  const recentCats = S.history.slice(0, 3).map(h => h.cat);
  let pool = WORKOUTS.filter(w => w.level <= S.profile.exp + (S.history.length > 15 ? 1 : 0) && !recentCats.includes(w.cat));
  if (!pool.length) pool = WORKOUTS;
  return { w: pool[Math.floor(rnd() * pool.length)] };
}
function vHome() {
  const li = levelInfo(), r = rankOf(li.level), nr = nextRank(li.level);
  const d = S.day, st = S.streak, today = dkey();
  const activeToday = st.last === today;
  const ws = weekStart(today);
  const weekDates = new Set(S.history.filter(h => h.date >= ws).map(h => h.date));
  const goal = S.profile.goalDays, wk = weekDates.size;
  const rec = recommend(), est = rec.w ? estimate(rec.w) : null;
  const hour = new Date().getHours();
  const greet = hour < 11 ? 'Selamat pagi' : hour < 15 ? 'Selamat siang' : hour < 18 ? 'Selamat sore' : 'Selamat malam';
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const minBy = {}; S.history.forEach(h => { minBy[h.date] = (minBy[h.date] || 0) + h.min; });
  const maxMin = Math.max(30, ...days.map(k => minBy[k] || 0));
  const a = agg();
  return `
  <section class="hero card">
    <div class="hero-left">
      <div class="avatar big">${S.profile.avatar}</div>
      <div>
        <p class="muted">${greet},</p>
        <h1>${esc(S.profile.name || 'Pejuang')}!</h1>
        <p class="rank">${r.icon} <b>${r.name}</b> · Level ${li.level}</p>
      </div>
    </div>
    <div class="hero-xp">
      <div class="row between"><span>XP</span><span class="muted">${fmt(li.cur)} / ${fmt(li.need)}</span></div>
      <div class="bar xpbar"><i style="width:${li.pct}%"></i></div>
      <p class="muted small">${nr ? `${nr.icon} ${nr.name} di level ${nr.min}` : 'Pangkat tertinggi tercapai!'} · Bonus streak <b>+${Math.round((streakMult() - 1) * 100)}%</b> XP</p>
    </div>
  </section>

  <section class="grid3">
    <div class="card stat-card ${activeToday ? '' : 'warn'}">
      <div class="flame ${st.cur ? 'lit' : ''}">🔥</div>
      <div><h2>${st.cur} hari</h2><p class="muted">Streak · terbaik ${st.best}</p>
      <p class="small">${activeToday ? '✅ Aman untuk hari ini!' : st.cur ? '⚠️ Latihan hari ini agar streak tidak putus' : 'Mulai streak-mu hari ini!'}</p>
      <p class="small muted">🧊 Streak freeze: ${st.freezes}/2</p></div>
    </div>
    <div class="card stat-card">
      ${ring(wk / goal * 100, 92, 9, 'var(--good)', `<b>${wk}/${goal}</b><small>hari</small>`)}
      <div><h3>Target Minggu Ini</h3><p class="muted small">${wk >= goal ? '🎯 Target tercapai! Keren!' : `${goal - wk} hari lagi untuk mencapai target`}</p>
      <div class="weekdots">${Array.from({ length: 7 }, (_, i) => { const k = addDays(ws, i); return `<span class="${weekDates.has(k) ? 'on' : ''} ${k === today ? 'today' : ''}">${HARI[parseKey(k).getDay()][0]}</span>`; }).join('')}</div></div>
    </div>
    <div class="card stat-card totals">
      <div><b>${fmt(a.workouts)}</b><small>workout</small></div>
      <div><b>${fmt(a.min)}</b><small>menit</small></div>
      <div><b>${fmt(a.kcal)}</b><small>kkal</small></div>
      <div><b>${Object.keys(S.ach).length}</b><small>lencana</small></div>
    </div>
  </section>

  <section class="grid2">
    <div class="card">
      <div class="row between"><h2>📜 Quest Harian</h2><span class="muted small">reset tengah malam</span></div>
      <ul class="quests">${d.quests.map(id => { const q = QMAP[id]; const v = Math.min(q.val(d), q.goal); const done = d.done.includes(id); return `<li class="${done ? 'done' : ''}"><span class="qi">${done ? '✅' : q.icon}</span><div class="grow"><div class="row between"><span>${esc(q.text)}</span><span class="xp">+${q.xp} XP</span></div><div class="bar thin"><i style="width:${v / q.goal * 100}%"></i></div><small class="muted">${fmt(v)} / ${fmt(q.goal)}</small></div></li>`; }).join('')}</ul>
      <p class="small muted">${d.bonus ? '🎉 Bonus sapu bersih +75 XP sudah didapat!' : 'Selesaikan ketiganya untuk bonus <b>+75 XP</b>.'}</p>
    </div>
    <div class="card rec" style="--c:${CATEGORIES[rec.w?.cat]?.color}">
      <p class="eyebrow">${rec.prog ? `${rec.prog.icon} Program: ${esc(rec.prog.name)} · sesi ${rec.n}/${rec.prog.sessions.length}` : '✨ Rekomendasi hari ini'}</p>
      <h2>${rec.w.icon} ${esc(rec.w.name)}</h2>
      <p class="muted">${esc(rec.w.desc)}</p>
      <div class="meta"><span>⏱️ ±${Math.round(est.min)} mnt</span><span>🔥 ±${fmt(est.kcal)} kkal</span><span class="xp">+${est.xp} XP</span></div>
      <div class="row"><a class="btn" href="#/w/${rec.w.id}${rec.prog ? `?prog=${rec.prog.id}` : ''}">Lihat & Mulai ▶</a><a class="btn ghost" href="#/w/rumah-kilat">Cuma 10 menit?</a></div>
    </div>
  </section>

  <section class="card">
    <h2>Pilih Jenis Latihan</h2>
    <div class="catgrid">${MAIN_CATS.map(c => `<a href="#/latihan" data-act="set-cat" data-cat="${c}" class="cat" style="--c:${CATEGORIES[c].color}"><span>${CATEGORIES[c].icon}</span><b>${CATEGORIES[c].name}</b><small>${CATEGORIES[c].desc}</small></a>`).join('')}</div>
  </section>

  <section class="grid2">
    <div class="card">
      <h2>📊 7 Hari Terakhir</h2>
      <div class="bars">${days.map(k => `<div class="bcol"><div class="bval" style="height:${(minBy[k] || 0) / maxMin * 100}%" title="${Math.round(minBy[k] || 0)} menit"></div><small>${HARI[parseKey(k).getDay()]}</small></div>`).join('')}</div>
      <p class="muted small">Menit aktif per hari</p>
    </div>
    <div class="card">
      <div class="row between"><h2>🕑 Aktivitas Terakhir</h2><a href="#/riwayat" class="small">Semua →</a></div>
      ${S.history.length ? `<ul class="hist">${S.history.slice(0, 5).map(histItem).join('')}</ul>` : `<div class="empty">Belum ada aktivitas. Ayo mulai workout pertamamu dan raih lencana <b>🎉 Langkah Pertama</b>!</div>`}
    </div>
  </section>

  <section class="grid2">
    <a class="card linkcard" href="#/pustaka"><span>📚</span><div><b>Pustaka Gerakan</b><p class="muted small">${EXERCISES.length} gerakan lengkap dengan langkah, tips & kesalahan umum.</p></div></a>
    <a class="card linkcard" href="#/panduan"><span>🧠</span><div><b>Panduan Latihan</b><p class="muted small">Pemanasan, progressive overload, nutrisi, jadwal & keamanan.</p></div></a>
  </section>`;
}
function setText(x) { return x.sec != null ? `${x.sec} dtk` : `${x.reps} rep${x.kg ? ' @' + x.kg + ' kg' : ''}`; }
function logHtml(log) {
  return `<ul class="loglist">${log.filter(g => EX[g.ex]).map(g => `<li><span>${EX[g.ex].icon} ${esc(EX[g.ex].name)}</span><b>${g.sets.map(setText).join(' · ')}</b></li>`).join('')}</ul>`;
}
function histItem(h) {
  const c = CATEGORIES[h.cat] || {};
  const extra = h.dist ? ` · ${h.dist.toLocaleString('id-ID')} km` : '';
  return `<li><span class="hi" style="--c:${c.color}">${h.icon || c.icon}</span><div class="grow"><b>${esc(h.name)}</b><small class="muted">${prettyDate(h.date)} · ${Math.round(h.min)} mnt${extra} · ${fmt(h.kcal)} kkal ${h.feel ? '· ' + h.feel : ''}</small>${h.log?.length ? `<details class="hlog"><summary>📝 Lihat hasil tercatat</summary>${logHtml(h.log)}</details>` : ''}</div><span class="xp">+${h.xp}</span></li>`;
}

/* ---------------- LATIHAN ---------------- */
function workoutCard(w, prog) {
  const e = estimate(w), c = CATEGORIES[w.cat];
  const done = S.history.filter(h => h.wid === w.id).length;
  return `<a class="card wcard" href="#/w/${w.id}${prog ? `?prog=${prog}` : ''}" style="--c:${c.color}">
    <div class="wtop"><span class="wicon">${w.icon}</span>${done ? `<span class="badge">✓ ${done}×</span>` : `<span class="badge new">Baru</span>`}</div>
    <h3>${esc(w.name)}</h3><p class="muted small clamp2">${esc(w.desc || '')}</p>
    <div class="meta">${catChip(w.cat)} ${lvlDots(w.level)}</div>
    <div class="meta"><span>⏱️ ${Math.round(e.min)} mnt</span><span>🔥 ${fmt(e.kcal)} kkal</span><span class="xp">+${e.xp} XP</span></div>
  </a>`;
}
function vWorkouts() {
  const list = [...WORKOUTS, ...S.custom].filter(w => (F.cat === 'all' || w.cat === F.cat) && (!F.lvl || w.level === F.lvl));
  return `
  <h1 class="pagetitle">Latihan</h1>
  ${tabs([['latihan', '🏋️ Workout'], ['program', '🗓️ Program'], ['buat', '🛠️ Buat Sendiri']], 'latihan')}
  <div class="filters">
    <div class="chips">${['all', ...MAIN_CATS].map(c => `<button class="fchip ${F.cat === c ? 'on' : ''}" data-act="filter" data-k="cat" data-v="${c}">${c === 'all' ? '✨ Semua' : CATEGORIES[c].icon + ' ' + CATEGORIES[c].name}</button>`).join('')}</div>
    <div class="chips">${[0, 1, 2, 3].map(l => `<button class="fchip sm ${F.lvl === l ? 'on' : ''}" data-act="filter" data-k="lvl" data-v="${l}">${l ? LEVELS[l] : 'Semua level'}</button>`).join('')}</div>
  </div>
  ${F.cat !== 'all' ? `<p class="muted">${CATEGORIES[F.cat].icon} ${CATEGORIES[F.cat].desc}</p>` : ''}
  <div class="wgrid">${list.map(w => workoutCard(w)).join('') || '<div class="empty">Tidak ada workout untuk filter ini.</div>'}</div>`;
}
function vWorkoutDetail(id, progId) {
  const w = getWorkout(id);
  if (!w) return `<div class="empty">Workout tidak ditemukan. <a href="#/latihan">Kembali</a></div>`;
  const e = estimate(w), c = CATEGORIES[w.cat];
  const exRow = (exId, detail) => { const x = EX[exId]; return `<li><button class="exrow" data-act="ex" data-id="${exId}" style="--c:${CATEGORIES[x.cats[0]].color}"><span class="exthumb">${FIG.svg(exId, { cls: 'mini' })}</span><span class="grow"><b>${x.icon} ${esc(x.name)}</b><small class="muted">${esc(x.muscles.join(', '))}</small></span><span class="exd">${detail}</span><span class="muted">ⓘ</span></button></li>`; };
  const routineList = rid => (ROUTINES[rid]?.items || []).map(([x, d]) => exRow(x, mmss(d))).join('');
  const blocks = w.blocks.filter(b => EX[b.ex]).map(b => exRow(b.ex, `${w.rounds ? '' : (b.sets || 1) + ' × '}${b.reps ? b.reps + ' rep' : mmss(b.time)}${b.rest ? `<small>istirahat ${b.rest}d</small>` : ''}`)).join('');
  const prog = progId && getProgram(progId);
  const isCustom = S.custom.some(x => x.id === w.id);
  return `
  <a href="#/${prog ? 'p/' + prog.id : 'latihan'}" class="back">← Kembali</a>
  <section class="card detail-hero" style="--c:${c.color}">
    <div class="dh-icon">${w.icon}</div>
    <div class="grow">
      ${prog ? `<p class="eyebrow">${prog.icon} ${esc(prog.name)}</p>` : ''}
      <h1>${esc(w.name)}</h1>
      <p class="muted">${esc(w.desc || '')}</p>
      <div class="meta">${catChip(w.cat)} ${lvlDots(w.level)} ${isCustom ? '<span class="chip">🛠️ Kustom</span>' : ''}</div>
      <div class="kpis"><div><b>${Math.round(e.min)}</b><small>menit</small></div><div><b>${fmt(e.kcal)}</b><small>kkal*</small></div><div><b>${e.steps.filter(s => s.mode !== 'rest').length}</b><small>langkah</small></div><div class="xp"><b>+${e.xp}</b><small>XP</small></div></div>
      <div class="row"><button class="btn big" data-act="start" data-id="${w.id}" data-prog="${prog ? prog.id : ''}">▶ Mulai Workout</button>${isCustom ? `<button class="btn ghost" data-act="del-custom" data-id="${w.id}">🗑️ Hapus</button>` : ''}</div>
      <p class="tiny muted">*Estimasi untuk berat ${S.profile.weight} kg. Ketuk gerakan untuk melihat cara melakukannya.</p>
    </div>
  </section>
  <section class="phases">
    <div class="card phase"><h2>🔥 1. Pemanasan <small class="muted">${esc(ROUTINES[w.warmup]?.name || '')}</small></h2><ul class="exlist">${routineList(w.warmup)}</ul></div>
    <div class="card phase main"><h2>💪 2. Latihan Inti ${w.rounds ? `<small class="muted">sirkuit ${w.rounds} ronde${w.roundRest ? `, istirahat ${w.roundRest} dtk antar ronde` : ''}</small>` : ''}</h2><ul class="exlist">${blocks}</ul></div>
    <div class="card phase"><h2>❄️ 3. Pendinginan <small class="muted">${esc(ROUTINES[w.cooldown]?.name || '')}</small></h2><ul class="exlist">${routineList(w.cooldown)}</ul></div>
  </section>`;
}

/* ---------------- PROGRAM ---------------- */
function vPrograms() {
  return `
  <h1 class="pagetitle">Latihan</h1>
  ${tabs([['latihan', '🏋️ Workout'], ['program', '🗓️ Program'], ['buat', '🛠️ Buat Sendiri']], 'program')}
  <p class="muted">Program terstruktur multi-minggu. Ikuti sesi berurutan — progresmu tersimpan otomatis dan tuntaskan untuk lencana <b>🎓 Lulus Program</b>.</p>
  <div class="wgrid">${PROGRAMS.map(p => {
    const done = S.programs[p.id] || 0, tot = p.sessions.length, c = CATEGORIES[p.cat];
    return `<a class="card wcard" href="#/p/${p.id}" style="--c:${c.color}">
      <div class="wtop"><span class="wicon">${p.icon}</span>${S.activeProgram === p.id ? '<span class="badge new">Aktif</span>' : done >= tot ? '<span class="badge">🎓 Lulus</span>' : ''}</div>
      <h3>${esc(p.name)}</h3><p class="muted small">${esc(p.desc)}</p>
      <div class="meta">${catChip(p.cat)}<span>📅 ${p.weeks} minggu · ${p.perWeek}×/mgg</span></div>
      <div class="bar"><i style="width:${done / tot * 100}%"></i></div><small class="muted">${done}/${tot} sesi</small>
    </a>`;
  }).join('')}</div>`;
}
function vProgramDetail(id) {
  const p = getProgram(id);
  if (!p) return `<div class="empty">Program tidak ditemukan.</div>`;
  const done = S.programs[p.id] || 0, tot = p.sessions.length, c = CATEGORIES[p.cat];
  return `
  <a href="#/program" class="back">← Semua program</a>
  <section class="card detail-hero" style="--c:${c.color}">
    <div class="dh-icon">${p.icon}</div>
    <div class="grow"><h1>${esc(p.name)}</h1><p class="muted">${esc(p.desc)}</p>
    <div class="meta">${catChip(p.cat)}<span>📅 ${p.weeks} minggu</span><span>${p.perWeek} sesi/minggu</span></div>
    <div class="bar"><i style="width:${done / tot * 100}%"></i></div><p class="small muted">${done}/${tot} sesi selesai ${done >= tot ? '· 🎓 Program tuntas!' : ''}</p>
    <div class="row">${done < tot ? `<a class="btn big" href="#/w/${sessionId(p.sessions[done])}?prog=${p.id}">▶ ${done ? 'Lanjutkan' : 'Mulai'} Sesi ${done + 1}</a>` : ''}${S.activeProgram === p.id ? '' : `<button class="btn ghost" data-act="prog-active" data-id="${p.id}">📌 Jadikan program aktif</button>`}${done ? `<button class="btn ghost" data-act="prog-reset" data-id="${p.id}">↺ Ulang dari awal</button>` : ''}</div></div>
  </section>
  <section class="card"><h2>Daftar Sesi</h2><ol class="sessions">${p.sessions.map((s, i) => {
    const w = getWorkout(sessionId(s)); const wk = Math.floor(i / p.perWeek) + 1;
    return `<li class="${i < done ? 'done' : i === done ? 'next' : ''}"><span class="sn">${i < done ? '✓' : i + 1}</span><a href="#/w/${w.id}?prog=${p.id}" class="grow"><b>${esc(w.name)}</b><small class="muted">Minggu ${wk} · ${esc(w.desc || '')}</small></a>${i === done ? '<span class="badge new">Berikutnya</span>' : ''}</li>`;
  }).join('')}</ol></section>`;
}

/* ---------------- BUILDER ---------------- */
function vBuilder() {
  const opts = MAIN_CATS.concat(['pemanasan', 'pendinginan']).map(c => `<optgroup label="${CATEGORIES[c].icon} ${CATEGORIES[c].name}">${EXERCISES.filter(e => e.cats[0] === c).map(e => `<option value="${e.id}">${e.icon} ${esc(e.name)}</option>`).join('')}</optgroup>`).join('');
  const rOpts = (pre, sel) => Object.entries(ROUTINES).filter(([k]) => k.startsWith(pre)).map(([k, r]) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${esc(r.name)}</option>`).join('');
  return `
  <h1 class="pagetitle">Latihan</h1>
  ${tabs([['latihan', '🏋️ Workout'], ['program', '🗓️ Program'], ['buat', '🛠️ Buat Sendiri']], 'buat')}
  <section class="card">
    <h2>🛠️ Buat Workout Sendiri</h2>
    <p class="muted small">Susun latihan inti dari ${EXERCISES.length} gerakan. Pemanasan & pendinginan otomatis ditambahkan.</p>
    <div class="form">
      <label>Nama workout<input data-bind="name" value="${esc(B.name)}" placeholder="mis. Latihan Pagi Andalanku" maxlength="60"></label>
      <label>Kategori<select data-bind="cat">${MAIN_CATS.map(c => `<option value="${c}" ${B.cat === c ? 'selected' : ''}>${CATEGORIES[c].icon} ${CATEGORIES[c].name}</option>`).join('')}</select></label>
      <label>Format<select data-bind="mode" data-rerender="1"><option value="sets" ${B.mode === 'sets' ? 'selected' : ''}>Set biasa (selesaikan per gerakan)</option><option value="circuit" ${B.mode === 'circuit' ? 'selected' : ''}>Sirkuit (berputar semua gerakan)</option></select></label>
      ${B.mode === 'circuit' ? `<label>Jumlah ronde<input type="number" min="1" max="10" data-bind="rounds" value="${B.rounds}"></label><label>Istirahat antar ronde (detik)<input type="number" min="0" max="300" data-bind="roundRest" value="${B.roundRest}"></label>` : ''}
      <label>Pemanasan<select data-bind="warmup">${rOpts('wu-', B.warmup)}</select></label>
      <label>Pendinginan<select data-bind="cooldown">${rOpts('cd-', B.cooldown)}</select></label>
    </div>
  </section>
  <section class="card">
    <h2>Tambah Gerakan</h2>
    <div class="form addrow">
      <label class="wide">Gerakan<select id="b-ex">${opts}</select></label>
      ${B.mode === 'sets' ? '<label>Set<input id="b-sets" type="number" min="1" max="10" value="3"></label>' : ''}
      <label>Repetisi <small>(isi salah satu)</small><input id="b-reps" type="number" min="0" max="200" placeholder="mis. 12"></label>
      <label>atau Waktu (detik)<input id="b-time" type="number" min="0" max="3600" placeholder="mis. 30"></label>
      <label>Istirahat (detik)<input id="b-rest" type="number" min="0" max="600" value="45"></label>
      <button class="btn" data-act="b-add">＋ Tambah</button>
    </div>
    <ol class="exlist builder">${B.items.map((b, i) => `<li><div class="exrow"><span class="exi">${EX[b.ex].icon}</span><span class="grow"><b>${esc(EX[b.ex].name)}</b><small class="muted">${B.mode === 'sets' ? (b.sets || 1) + ' set × ' : ''}${b.reps ? b.reps + ' rep' : b.time + ' dtk'} · istirahat ${b.rest} dtk</small></span><button class="iconbtn" data-act="b-up" data-i="${i}" title="Naik">↑</button><button class="iconbtn" data-act="b-del" data-i="${i}" title="Hapus">✕</button></div></li>`).join('') || '<div class="empty">Belum ada gerakan. Tambahkan minimal 1.</div>'}</ol>
    <div class="row end"><button class="btn big" data-act="b-save" ${B.items.length ? '' : 'disabled'}>💾 Simpan Workout</button></div>
  </section>
  ${S.custom.length ? `<section><h2>Workout Kustom-mu</h2><div class="wgrid">${S.custom.map(w => workoutCard(w)).join('')}</div></section>` : ''}`;
}

/* ---------------- PUSTAKA ---------------- */
function libList() {
  const q = F.libQ.trim().toLowerCase();
  return EXERCISES.filter(e => (F.libCat === 'all' || e.cats.includes(F.libCat)) && (!F.libLvl || e.level === F.libLvl) && (!q || (e.name + ' ' + e.muscles.join(' ') + ' ' + e.equip).toLowerCase().includes(q)));
}
function libGrid() {
  const list = libList();
  return list.map(e => `<button class="card excard ${S.viewedEx.includes(e.id) ? 'seen' : ''}" data-act="ex" data-id="${e.id}" style="--c:${CATEGORIES[e.cats[0]].color}">
    ${FIG.svg(e.id, { animate: false, cls: 'thumb' })}<b>${e.icon} ${esc(e.name)}</b><small class="muted">${esc(e.muscles.slice(0, 3).join(' · '))}</small>
    <span class="meta">${lvlDots(e.level)}<span class="chip sm">${STATS[e.stat].icon} ${STATS[e.stat].name}</span></span>${S.viewedEx.includes(e.id) ? '<span class="seenmark">✓</span>' : ''}</button>`).join('') || '<div class="empty">Tidak ada gerakan yang cocok.</div>';
}
function vLibrary() {
  return `
  <h1 class="pagetitle">Pustaka</h1>
  ${tabs([['pustaka', '📚 Gerakan'], ['panduan', '🧠 Panduan']], 'pustaka')}
  <p class="muted">${EXERCISES.length} gerakan · sudah kamu pelajari <b>${S.viewedEx.length}</b>. Setiap gerakan baru yang kamu buka mengisi quest & lencana 📚.</p>
  <div class="filters">
    <input type="search" id="lib-q" class="search" placeholder="🔍 Cari gerakan, otot, atau alat… (mis. dada, dumbel)" value="${esc(F.libQ)}">
    <div class="chips">${['all', ...Object.keys(CATEGORIES)].map(c => `<button class="fchip ${F.libCat === c ? 'on' : ''}" data-act="libfilter" data-k="libCat" data-v="${c}">${c === 'all' ? '✨ Semua' : CATEGORIES[c].icon + ' ' + CATEGORIES[c].name}</button>`).join('')}</div>
    <div class="chips">${[0, 1, 2, 3].map(l => `<button class="fchip sm ${F.libLvl === l ? 'on' : ''}" data-act="libfilter" data-k="libLvl" data-v="${l}">${l ? LEVELS[l] : 'Semua level'}</button>`).join('')}</div>
  </div>
  <div class="exgrid" id="lib-grid">${libGrid()}</div>`;
}
function showExercise(id) {
  const e = EX[id]; if (!e) return;
  ensureDay();
  if (!S.viewedEx.includes(id)) S.viewedEx.push(id);
  if (!S.day.viewed.includes(id)) S.day.viewed.push(id);
  updateQuests(); checkAchievements(); save();
  const inR = rid => (ROUTINES[rid]?.items || []).some(([x]) => x === id);
  const inW = WORKOUTS.filter(w => w.blocks.some(b => b.ex === id) || inR(w.warmup) || inR(w.cooldown)).slice(0, 6);
  const pr = S.prs[id];
  openModal(`
    <div class="exmodal" style="--c:${CATEGORIES[e.cats[0]].color}">
      <div class="exfig">${FIG.svg(id, { cls: 'big' })}</div>
      <div class="exhead"><span class="exbig">${e.icon}</span><div><h2>${esc(e.name)}</h2><div class="meta">${e.cats.map(catChip).join(' ')}</div></div></div>
      <div class="kv">
        <div><small>Tingkat</small>${lvlDots(e.level)}</div>
        <div><small>Alat</small><b>${esc(e.equip)}</b></div>
        <div><small>Tipe</small><b>${e.type === 'reps' ? '🔢 Repetisi' : '⏱️ Durasi'}</b></div>
        <div><small>Melatih</small><b>${STATS[e.stat].icon} ${STATS[e.stat].name}</b></div>
      </div>
      <p><small class="muted">Otot yang dilatih</small><br>${e.muscles.map(m => `<span class="chip sm">${esc(m)}</span>`).join(' ')}</p>
      ${pr ? `<p class="prbox">🏆 Rekor pribadimu: ${pr.kg ? `<b>${pr.kg} kg</b> × ${pr.kgReps} rep ` : ''}${pr.reps ? `<b>${pr.reps} repetisi</b> dalam 1 set ` : ''}${pr.sec ? `<b>${pr.sec} detik</b> bertahan` : ''}</p>` : ''}
      <div class="quick card">
        <h3>▶ Latihan gerakan ini sekarang</h3>
        <p class="small muted">Atur sendiri jumlah set, repetisi/durasi & istirahat. Hasilnya tercatat ke riwayat dan rekor pribadi.</p>
        <div class="form">
          <label>Mode<select id="qk-mode"><option value="time" ${e.type === 'time' ? 'selected' : ''}>⏱️ Waktu (countdown)</option><option value="reps" ${e.type === 'reps' ? 'selected' : ''}>🔢 Repetisi</option></select></label>
          <label>Jumlah set<input id="qk-sets" type="number" min="1" max="10" value="${e.type === 'time' ? 2 : 3}"></label>
          <label>Detik / repetisi per set<input id="qk-val" type="number" min="1" max="3600" value="${e.type === 'time' ? 30 : 10}"></label>
          <label>Istirahat antar set (detik)<input id="qk-rest" type="number" min="0" max="600" value="30"></label>
        </div>
        <label class="switch"><input type="checkbox" id="qk-wu"> Sertakan pemanasan & pendinginan</label>
        <button class="btn" data-act="quick" data-id="${id}">▶ Mulai latihan</button>
      </div>
      <h3>📋 Cara melakukan</h3><ol class="steps">${e.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>
      <h3>💡 Tips</h3><ul class="tips">${e.tips.map(s => `<li>${esc(s)}</li>`).join('')}</ul>
      <h3>⚠️ Kesalahan umum</h3><ul class="mistakes">${e.mistakes.map(s => `<li>${esc(s)}</li>`).join('')}</ul>
      ${inW.length ? `<h3>Ada di workout</h3><div class="chips">${inW.map(w => `<a class="fchip" href="#/w/${w.id}" data-act="modal-close">${w.icon} ${esc(w.name)}</a>`).join('')}</div>` : ''}
    </div>`);
  FIG.mount($('#modal'));
  flushEvents();
  renderTopbar();
  const g = $('#lib-grid'); if (g) g.innerHTML = libGrid();
}
function vGuides() {
  return `
  <h1 class="pagetitle">Pustaka</h1>
  ${tabs([['pustaka', '📚 Gerakan'], ['panduan', '🧠 Panduan']], 'panduan')}
  <p class="muted">Ilmu dasar agar latihanmu aman, efektif, dan konsisten.</p>
  <div class="guides">${GUIDES.map((g, i) => `<details class="card guide" ${i === 0 ? 'open' : ''}><summary><span>${g.icon}</span>${esc(g.title)}</summary><div class="gbody">${g.body}</div></details>`).join('')}</div>`;
}

/* ---------------- KARDIO ---------------- */
const SPORTS = {
  lari: { name: 'Lari', icon: '🏃', cat: 'lari' },
  sepeda: { name: 'Bersepeda', icon: '🚴', cat: 'sepeda' },
  jalan: { name: 'Jalan kaki', icon: '🚶', cat: 'lari' },
  renang: { name: 'Renang', icon: '🏊', cat: 'hiit' },
  lainnya: { name: 'Kardio lain', icon: '🤾', cat: 'hiit' },
};
function cardioMet(sport, kmh) {
  if (sport === 'lari') return clamp(kmh * 1.0, 6, 16);
  if (sport === 'sepeda') return kmh < 16 ? 4 : kmh < 19 ? 6.8 : kmh < 22 ? 8 : kmh < 25 ? 10 : 12;
  if (sport === 'jalan') return kmh < 4 ? 2.8 : kmh < 5.5 ? 3.5 : 5;
  if (sport === 'renang') return 7;
  return 6;
}
function pace(min, km) { if (!km) return '-'; const p = min / km; return `${Math.floor(p)}:${String(Math.round((p % 1) * 60)).padStart(2, '0')}/km`; }
function vCardio() {
  const a = agg();
  const cardio = S.history.filter(h => h.sport);
  const runs = cardio.filter(h => h.sport === 'lari' && h.dist >= 3);
  const bestPace = runs.length ? runs.reduce((b, h) => (h.min / h.dist < b.min / b.dist ? h : b)) : null;
  const guided = WORKOUTS.filter(w => w.cat === 'lari' || w.cat === 'sepeda');
  return `
  <h1 class="pagetitle">Kardio: Lari & Sepeda</h1>
  <section class="grid4">
    <div class="card mini"><span>🏃</span><b>${a.runKm.toLocaleString('id-ID', { maximumFractionDigits: 1 })} km</b><small>total lari</small></div>
    <div class="card mini"><span>🚴</span><b>${a.rideKm.toLocaleString('id-ID', { maximumFractionDigits: 1 })} km</b><small>total sepeda</small></div>
    <div class="card mini"><span>🏅</span><b>${a.maxRun ? a.maxRun.toLocaleString('id-ID') + ' km' : '-'}</b><small>lari terjauh</small></div>
    <div class="card mini"><span>⚡</span><b>${bestPace ? pace(bestPace.min, bestPace.dist) : '-'}</b><small>pace terbaik (≥3 km)</small></div>
  </section>
  <section class="grid2">
    <div class="card">
      <h2>✍️ Catat Sesi Kardio</h2>
      <p class="muted small">Habis lari, gowes, jalan atau renang di luar? Catat di sini untuk dapat XP & progres lencana.</p>
      <form id="cardio-form" class="form">
        <label>Jenis<select name="sport">${Object.entries(SPORTS).map(([k, s]) => `<option value="${k}">${s.icon} ${s.name}</option>`).join('')}</select></label>
        <label>Durasi (menit)<input name="min" type="number" min="1" max="1000" step="1" required placeholder="mis. 30"></label>
        <label>Jarak (km)<input name="dist" type="number" min="0" max="1000" step="0.01" placeholder="mis. 5"></label>
        <label>Rasanya<select name="feel"><option value="😄">😄 Ringan</option><option value="🙂" selected>🙂 Pas</option><option value="😤">😤 Berat</option><option value="🥵">🥵 Sangat berat</option></select></label>
        <label class="wide">Catatan<input name="note" maxlength="80" placeholder="opsional, mis. rute GBK pagi"></label>
        <button class="btn" type="submit">💾 Simpan & Klaim XP</button>
      </form>
    </div>
    <div class="card">
      <h2>🎧 Sesi Berpemandu</h2>
      <p class="muted small">Timer interval dengan aba-aba suara — cocok untuk treadmill, lintasan, atau sepeda statis.</p>
      <ul class="hist">${guided.map(w => { const e = estimate(w); return `<li><span class="hi" style="--c:${CATEGORIES[w.cat].color}">${w.icon}</span><a class="grow" href="#/w/${w.id}"><b>${esc(w.name)}</b><small class="muted">${Math.round(e.min)} mnt · ${LEVELS[w.level]}</small></a><span class="xp">+${e.xp}</span></li>`; }).join('')}</ul>
      <a class="btn ghost" href="#/p/nol-5k">🏁 Ikuti program Nol ke 5K</a>
    </div>
  </section>
  <section class="card">
    <h2>Riwayat Kardio</h2>
    ${cardio.length ? `<div class="tablewrap"><table class="tbl"><tr><th>Tanggal</th><th>Jenis</th><th>Durasi</th><th>Jarak</th><th>Pace/Kecepatan</th><th>kkal</th><th>XP</th></tr>${cardio.slice(0, 50).map(h => `<tr><td>${prettyDate(h.date)}</td><td>${SPORTS[h.sport]?.icon} ${esc(h.name)}</td><td>${Math.round(h.min)} mnt</td><td>${h.dist ? h.dist.toLocaleString('id-ID') + ' km' : '-'}</td><td>${h.dist ? (h.sport === 'sepeda' ? (h.dist / (h.min / 60)).toFixed(1) + ' km/j' : pace(h.min, h.dist)) : '-'}</td><td>${fmt(h.kcal)}</td><td class="xp">+${h.xp}</td></tr>`).join('')}</table></div>` : '<div class="empty">Belum ada sesi kardio tercatat.</div>'}
  </section>`;
}
function submitCardio(form) {
  const fd = new FormData(form);
  const sport = fd.get('sport'), min = Number(fd.get('min')), dist = Number(fd.get('dist')) || 0;
  if (!min || min <= 0) return toast('Isi durasi terlebih dahulu.', 'info');
  const sp = SPORTS[sport];
  const kmh = dist ? dist / (min / 60) : 0;
  if (dist && ((sport === 'lari' && kmh > 25) || (sport === 'sepeda' && kmh > 60) || (sport === 'jalan' && kmh > 10))) return toast('Kecepatannya tidak masuk akal — cek lagi durasi & jarak ya.', 'info');
  const met = cardioMet(sport, kmh || (sport === 'lari' ? 8 : sport === 'sepeda' ? 17 : 4.5));
  const kcal = met * S.profile.weight * min / 60;
  const kmBonus = { lari: 10, sepeda: 3, jalan: 6, renang: 30, lainnya: 0 }[sport] * dist;
  const xp = Math.round((min * 6 + kmBonus + 20) * streakMult());
  const stats = sport === 'sepeda' ? { end: min / 60 * 3, str: min / 60 } : sport === 'renang' ? { end: min / 60 * 3, str: min / 60 } : { end: min / 60 * 3, agi: min / 60 };
  const note = String(fd.get('note') || '').trim();
  recordActivity({ kind: 'cardio', sport, cat: sp.cat, name: sp.name + (note ? ' — ' + note : ''), icon: sp.icon, min, dist, kcal, xp, stats, feel: fd.get('feel') });
  toast(`${sp.icon} Sesi tersimpan! <span class="xp">+${xp} XP</span>`, 'good');
  render();
}

/* ---------------- SAYA ---------------- */
const sayaTabs = a => tabs([['saya', '👤 Profil'], ['lencana', '🏅 Lencana'], ['riwayat', '🕑 Riwayat'], ['pengaturan', '⚙️ Pengaturan']], a);
function heatmap() {
  const today = dkey(), start = addDays(weekStart(today), -7 * 16);
  const minBy = {}; S.history.forEach(h => { minBy[h.date] = (minBy[h.date] || 0) + h.min; });
  let cols = '';
  for (let w = 0; w < 17; w++) {
    let cells = '';
    for (let d = 0; d < 7; d++) {
      const k = addDays(start, w * 7 + d), m = minBy[k] || 0;
      const lv = k > today ? 'f' : m === 0 ? 0 : m < 15 ? 1 : m < 30 ? 2 : m < 60 ? 3 : 4;
      cells += `<i class="h${lv}" title="${prettyDate(k)}: ${Math.round(m)} menit"></i>`;
    }
    cols += `<div>${cells}</div>`;
  }
  return `<div class="heat">${cols}</div><div class="heatlegend muted small">Sedikit <i class="h1"></i><i class="h2"></i><i class="h3"></i><i class="h4"></i> Banyak</div>`;
}
function vProfile() {
  const li = levelInfo(), r = rankOf(li.level), a = agg();
  const prs = Object.entries(S.prs).filter(([id]) => EX[id]);
  return `
  <h1 class="pagetitle">Saya</h1>
  ${sayaTabs('saya')}
  <section class="card hero">
    <div class="hero-left"><div class="avatar big">${S.profile.avatar}</div><div><h1>${esc(S.profile.name || 'Pejuang')}</h1><p class="rank">${r.icon} <b>${r.name}</b> · Level ${li.level} · ${fmt(S.xp)} XP total</p></div></div>
    <div class="hero-xp"><div class="bar xpbar"><i style="width:${li.pct}%"></i></div><p class="muted small">${fmt(li.need - li.cur)} XP lagi ke level ${li.level + 1}</p></div>
  </section>
  <section class="grid2">
    <div class="card">
      <h2>⚔️ Atribut Karakter</h2>
      <p class="muted small">Setiap gerakan menambah atribut sesuai jenisnya. Latih semuanya agar seimbang!</p>
      ${Object.entries(STATS).map(([k, s]) => { const sl = statLevel(S.stats[k] || 0); return `<div class="attr"><span class="ai">${s.icon}</span><div class="grow"><div class="row between"><b>${s.name}</b><span>Lv ${sl.l}</span></div><div class="bar" style="--bc:${s.color}"><i style="width:${sl.pct}%"></i></div></div></div>`; }).join('')}
    </div>
    <div class="card">
      <h2>📅 Kalender Aktivitas</h2>
      ${heatmap()}
      <div class="kpis"><div><b>${S.streak.best}</b><small>streak terbaik</small></div><div><b>${a.weeksHit}</b><small>minggu target tercapai</small></div><div><b>${a.sessions}</b><small>total sesi</small></div></div>
    </div>
  </section>
  <section class="card">
    <h2>🏆 Rekor Pribadi</h2>
    ${prs.length ? `<div class="tablewrap"><table class="tbl"><tr><th>Gerakan</th><th>Beban terberat</th><th>Repetisi terbanyak (1 set)</th><th>Tahan terlama</th></tr>${prs.map(([id, p]) => `<tr><td>${EX[id].icon} ${esc(EX[id].name)}</td><td>${p.kg ? `${p.kg} kg × ${p.kgReps}` : '-'}</td><td>${p.reps || '-'}</td><td>${p.sec ? p.sec + ' dtk' : '-'}</td></tr>`).join('')}</table></div>` : '<div class="empty">Rekor tercatat otomatis saat kamu mengisi repetisi/beban di player workout.</div>'}
  </section>`;
}
function vBadges() {
  const got = ACHIEVEMENTS.filter(x => S.ach[x.id]).length;
  return `
  <h1 class="pagetitle">Saya</h1>
  ${sayaTabs('lencana')}
  <p class="muted">${got} dari ${ACHIEVEMENTS.length} lencana terkumpul · tiap lencana +50 XP</p>
  <div class="bar"><i style="width:${got / ACHIEVEMENTS.length * 100}%"></i></div>
  <div class="badges">${ACHIEVEMENTS.map(x => `<div class="card badgecard ${S.ach[x.id] ? 'got' : ''}"><span class="bi">${S.ach[x.id] ? x.icon : '🔒'}</span><b>${esc(x.name)}</b><small class="muted">${esc(x.desc)}</small>${S.ach[x.id] ? `<small class="date">${prettyDate(dkey(new Date(S.ach[x.id])))}</small>` : ''}</div>`).join('')}</div>`;
}
function vHistory() {
  return `
  <h1 class="pagetitle">Saya</h1>
  ${sayaTabs('riwayat')}
  ${S.history.length ? `<ul class="hist card">${S.history.map(h => histItem(h).replace('</li>', `<button class="iconbtn" data-act="del-hist" data-id="${h.id}" title="Hapus">✕</button></li>`)).join('')}</ul>` : '<div class="empty">Belum ada riwayat.</div>'}`;
}
const AVATARS = ['🦁', '🐯', '🐺', '🦊', '🐼', '🐨', '🦅', '🐉', '🦈', '🐙', '🦍', '🐗', '🦄', '🐢', '🐝', '🤖'];
function vSettings() {
  const p = S.profile;
  return `
  <h1 class="pagetitle">Saya</h1>
  ${sayaTabs('pengaturan')}
  <section class="card">
    <h2>Profil</h2>
    <div class="form">
      <label>Nama<input data-set="name" value="${esc(p.name)}" maxlength="30"></label>
      <label>Berat badan (kg)<input type="number" data-set="weight" min="25" max="250" value="${p.weight}"></label>
      <label>Target hari latihan/minggu<select data-set="goalDays">${[1, 2, 3, 4, 5, 6, 7].map(n => `<option ${n === p.goalDays ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      <label>Pengalaman<select data-set="exp">${[1, 2, 3].map(n => `<option value="${n}" ${n === p.exp ? 'selected' : ''}>${LEVELS[n]}</option>`).join('')}</select></label>
    </div>
    <p class="small muted">Avatar</p>
    <div class="avatars">${AVATARS.map(a => `<button class="avatar ${a === p.avatar ? 'on' : ''}" data-act="avatar" data-v="${a}">${a}</button>`).join('')}</div>
  </section>
  <section class="card">
    <h2>Tampilan</h2>
    <div class="form"><label>Tema<select data-set="theme">${[['light', '☀️ Terang'], ['dark', '🌙 Gelap'], ['system', '🖥️ Ikuti sistem']].map(([v, l]) => `<option value="${v}" ${p.theme === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div>
  </section>
  <section class="card">
    <h2>Player Workout</h2>
    <label class="switch"><input type="checkbox" data-set="sound" ${p.sound ? 'checked' : ''}> 🔔 Suara aktif (beep mulai, 3-2-1, selesai)</label>
    <label class="switch"><input type="checkbox" data-set="tick" ${p.tick ? 'checked' : ''}> ⏲️ Bunyi “tik” setiap detik berkurang</label>
    <label class="switch"><input type="checkbox" data-set="autoNext" ${p.autoNext ? 'checked' : ''}> 🔁 Otomatis lanjut saat waktu habis <small class="muted">(matikan untuk mode manual: waktu lanjut dihitung sebagai “lebih lama” sampai kamu tekan Selesai)</small></label>
    <label class="switch"><input type="checkbox" data-set="voice" ${p.voice ? 'checked' : ''}> 🗣️ Aba-aba suara (nama gerakan dibacakan)</label>
  </section>
  <section class="card">
    <h2>Data</h2>
    <p class="muted small">Semua data tersimpan di browser ini. Ekspor untuk cadangan atau pindah perangkat.</p>
    <div class="row"><button class="btn ghost" data-act="export">⬇️ Ekspor data</button><label class="btn ghost">⬆️ Impor data<input type="file" accept="application/json" id="import-file" hidden></label><button class="btn danger" data-act="reset">🗑️ Reset semua</button></div>
  </section>
  <p class="tiny muted">GerakQuest adalah panduan latihan umum, bukan nasihat medis. Konsultasikan ke dokter bila punya kondisi kesehatan tertentu.</p>`;
}

/* =========================================================
   PLAYER WORKOUT
   ========================================================= */
let P = null, timer = null, wakeLock = null;
function startWorkout(id, progId) {
  const w = getWorkout(id); if (!w) return;
  const steps = buildSteps(w);
  steps.unshift({ phase: 'ready', mode: 'rest', dur: 5, label: 'Bersiap!' });
  P = { w, progId, steps, i: 0, elapsed: 0, paused: false, active: 0, last: performance.now(), log: steps.map(() => null), extra: 0, beeped: {}, curReps: 0, curKg: '', startedAt: Date.now() };
  document.body.classList.add('playing');
  const el = document.createElement('div'); el.id = 'player'; el.className = 'player';
  document.body.appendChild(el);
  try { navigator.wakeLock?.request('screen').then(l => { wakeLock = l; }).catch(() => {}); } catch (e) { /* abaikan */ }
  enterStep();
  timer = setInterval(tick, 200);
}
function curStep() { return P.steps[P.i]; }
function nextNonRest(from) { for (let j = from; j < P.steps.length; j++) if (P.steps[j].mode !== 'rest') return P.steps[j]; return null; }
function enterStep() {
  P.elapsed = 0; P.extra = 0; P.beeped = {}; P.over = false;
  $('#player')?.classList.remove('over');
  const s = curStep();
  if (s.mode === 'reps') {
    P.curReps = s.reps;
    P.curKg = S.lastKg[s.ex] ?? '';
  }
  if (s.mode !== 'rest') { beep(1046, 180); speak(`${EX[s.ex].name}. ${s.mode === 'reps' ? s.reps + ' repetisi' : Math.round(s.dur) + ' detik'}`); }
  else if (s.phase !== 'ready') { const n = nextNonRest(P.i + 1); speak(`Istirahat. Berikutnya ${n ? EX[n.ex].name : ''}`); }
  else { const n = nextNonRest(1); speak(`Bersiap. Mulai dengan ${n ? EX[n.ex].name : ''}`); }
  renderPlayer();
}
function recordStep() {
  const s = curStep(); const sec = P.elapsed;
  if (s.mode === 'reps') P.log[P.i] = { sec, reps: P.curReps, kg: Number(P.curKg) || 0 };
  else P.log[P.i] = { sec: s.mode === 'time' && P.over ? sec : Math.min(sec, s.dur + P.extra), target: s.dur + P.extra };
  if (s.mode === 'reps' && P.curKg !== '') S.lastKg[s.ex] = Number(P.curKg) || 0;
}
function goNext() {
  recordStep();
  if (P.i >= P.steps.length - 1) return finishWorkout(true);
  P.i++; enterStep();
}
function goPrev() { if (P.i > 1) { P.i--; P.log[P.i] = null; enterStep(); } }
function tick() {
  if (!P) return;
  const now = performance.now(), dt = (now - P.last) / 1000; P.last = now;
  if (P.paused) return;
  P.elapsed += dt; P.active += dt;
  const s = curStep();
  const clock = $('#pl-clock'); if (clock) clock.textContent = mmss(P.active);
  if (s.mode === 'reps') return;
  const total = s.dur + P.extra, rem = total - P.elapsed, prev = rem + dt;
  const t = $('#pl-time');
  const fg = $('#player .ring-fg');
  if (fg) { const c = Number(fg.getAttribute('stroke-dasharray')); fg.setAttribute('stroke-dashoffset', c * (1 - clamp(P.elapsed / total, 0, 1))); }
  // bunyi tiap detik berkurang + 3-2-1
  if (rem > 0 && Math.ceil(rem) !== Math.ceil(prev)) {
    const n = Math.ceil(rem);
    if (n <= 3) { beep(660, 130, 0.22); if (s.mode === 'time' && n === 3) speak('tiga'); }
    else if (S.profile.tick) beep(s.mode === 'rest' ? 900 : 1250, 28, s.mode === 'rest' ? 0.04 : 0.07);
  }
  if (rem > 0) { if (t) t.textContent = mmss(rem); return; }
  if (s.mode === 'rest' || S.profile.autoNext) { beep(1046, 220, 0.2); return goNext(); }
  // mode manual: waktu habis → lanjut hitung "lebih lama"
  if (!P.over) {
    P.over = true; beep(1046, 350, 0.22); speak('Waktu habis. Tahan atau tekan selesai');
    $('#player')?.classList.add('over');
    const sub = $('#pl-sub'); if (sub) sub.textContent = 'lebih lama! 💪';
  }
  if (t) t.textContent = '+' + mmss(Math.floor(-rem));
  if (Math.floor(-rem) !== Math.floor(-prev) && S.profile.tick) beep(1500, 25, 0.05);
}
const PHASES = { ready: 'Bersiap', warmup: '🔥 Pemanasan', main: '💪 Latihan Inti', cooldown: '❄️ Pendinginan' };
function renderPlayer() {
  const el = $('#player'); if (!el) return;
  const s = curStep(), w = P.w;
  const pct = P.i / (P.steps.length - 1) * 100;
  const nxt = nextNonRest(P.i + 1);
  const phaseBar = ['warmup', 'main', 'cooldown'].map(ph => `<span class="${s.phase === ph ? 'on' : ''} ${P.steps.findIndex(x => x.phase === ph) > -1 && P.steps.findLastIndex(x => x.phase === ph) < P.i ? 'done' : ''}">${PHASES[ph]}</span>`).join('');
  let body;
  if (s.mode === 'rest') {
    const isReady = s.phase === 'ready';
    const n = isReady ? nextNonRest(1) : nxt;
    body = `<div class="pl-rest">
      <p class="eyebrow">${isReady ? 'Bersiap!' : esc(s.label || 'Istirahat')}</p>
      ${ring(0, 220, 14, isReady ? 'var(--accent2)' : 'var(--info)', `<b id="pl-time">${mmss(s.dur)}</b><small>${isReady ? 'mulai dalam' : 'tarik napas'}</small>`)}
      <div class="row center">${isReady ? '' : '<button class="btn ghost" data-act="pl-add">+15 dtk</button>'}<button class="btn" data-act="pl-next">${isReady ? 'Mulai sekarang' : 'Lewati istirahat'} ⏭</button></div>
      ${n ? `<div class="upnext"><small class="muted">Berikutnya</small><div class="row"><div class="upfig">${FIG.svg(n.ex, { cls: 'small' })}</div><div><b>${EX[n.ex].icon} ${esc(EX[n.ex].name)}</b><br><small class="muted">${n.mode === 'reps' ? n.reps + ' repetisi' : mmss(n.dur)} ${n.label ? '· ' + esc(n.label) : ''}</small></div></div><p class="small muted">💡 ${esc(EX[n.ex].tips[0] || '')}</p></div>` : ''}
    </div>`;
  } else {
    const e = EX[s.ex];
    const target = s.mode === 'reps'
      ? `<div class="repbox"><button class="iconbtn big" data-act="pl-rep" data-d="-1">−</button><div><b class="reps">${P.curReps}</b><small>repetisi ${P.curReps !== s.reps ? `(target ${s.reps})` : ''}</small></div><button class="iconbtn big" data-act="pl-rep" data-d="1">＋</button></div>
         ${isWeighted(e) ? `<label class="kg">Beban <input type="number" id="pl-kg" min="0" max="500" step="0.5" value="${P.curKg}" placeholder="kg"> kg</label>` : ''}
         <button class="btn big done" data-act="pl-next">✓ Selesai</button>`
      : `${ring(0, 170, 12, CATEGORIES[e.cats[0]].color, `<b id="pl-time">${mmss(s.dur + P.extra)}</b><small id="pl-sub">${P.paused ? 'dijeda' : 'tersisa'}</small>`)}
         <div class="row center"><button class="iconbtn" data-act="pl-adj" data-d="-5" title="Kurangi 5 detik">−5</button><button class="btn done" data-act="pl-next">✓ Selesai</button><button class="iconbtn" data-act="pl-adj" data-d="5" title="Tambah 5 detik">+5</button></div>
         <small class="muted" id="pl-target">Target ${s.dur + P.extra} detik · ${S.profile.autoNext ? 'otomatis lanjut saat habis' : 'mode manual: tekan Selesai'}</small>`;
    body = `<div class="pl-ex" style="--c:${CATEGORIES[e.cats[0]].color}">
      <div class="pl-fig">${FIG.svg(s.ex, { cls: 'big' })}</div>
      <p class="eyebrow">${esc(s.label || PHASES[s.phase])}</p>
      <h2>${e.icon} ${esc(e.name)}</h2>
      <p class="muted small">${esc(e.muscles.join(' · '))}</p>
      <div class="pl-target">${target}</div>
      <details class="howto" ${s.phase === 'main' ? 'open' : ''}><summary>📋 Cara melakukan</summary><ol>${e.steps.map(x => `<li>${esc(x)}</li>`).join('')}</ol><p class="small">💡 ${esc(e.tips[0] || '')}</p><p class="small">⚠️ Hindari: ${esc(e.mistakes[0] || '')}</p></details>
      ${nxt ? `<p class="small muted">Berikutnya: ${EX[nxt.ex].icon} ${esc(EX[nxt.ex].name)}</p>` : '<p class="small muted">🏁 Gerakan terakhir!</p>'}
    </div>`;
  }
  el.innerHTML = `
    <div class="pl-top">
      <button class="iconbtn" data-act="pl-close" aria-label="Tutup">✕</button>
      <div class="pl-title"><b>${esc(w.name)}</b><small>${P.i}/${P.steps.length - 1} · ${PHASES[s.phase]}</small></div>
      <button class="pill autopill" data-act="pl-auto" title="Ganti mode lanjut">${S.profile.autoNext ? '🔁 Auto' : '✋ Manual'}</button>
      <div class="pl-clock" id="pl-clock">${mmss(P.active)}</div>
    </div>
    <div class="bar pl-bar"><i style="width:${pct}%"></i></div>
    <div class="pl-phases">${phaseBar}</div>
    <div class="pl-body">${body}</div>
    <div class="pl-controls">
      <button class="iconbtn" data-act="pl-prev" ${P.i <= 1 ? 'disabled' : ''} aria-label="Sebelumnya">⏮</button>
      <button class="iconbtn big play" data-act="pl-pause" aria-label="Jeda">${P.paused ? '▶' : '⏸'}</button>
      <button class="iconbtn" data-act="pl-next" aria-label="Berikutnya">⏭</button>
    </div>
    ${P.paused ? '<div class="pl-paused">⏸ Dijeda — ketuk ▶ untuk lanjut</div>' : ''}`;
  const kg = $('#pl-kg'); if (kg) kg.addEventListener('input', () => { P.curKg = kg.value; });
  if (P.over) el.classList.add('over');
  FIG.setPaused(P.paused);
  FIG.mount(el);
}
function closePlayer() {
  clearInterval(timer); timer = null;
  $('#player')?.remove();
  document.body.classList.remove('playing');
  FIG.setPaused(false);
  try { wakeLock?.release(); } catch (e) { /* abaikan */ }
  wakeLock = null;
  try { speechSynthesis?.cancel(); } catch (e) { /* abaikan */ }
}
async function askQuit() {
  const wasPaused = P.paused; P.paused = true; renderPlayer();
  const doneMain = P.log.filter((l, i) => l && P.steps[i].mode !== 'rest').length;
  openModal(`<div class="confirm"><h2>Akhiri workout?</h2><p class="muted">Kamu sudah aktif ${mmss(P.active)} dan menyelesaikan ${doneMain} gerakan.</p>
    <div class="col"><button class="btn" id="q-cont">💪 Lanjutkan latihan</button>${P.active >= 180 ? '<button class="btn ghost" id="q-save">💾 Simpan progres & akhiri</button>' : '<p class="small muted">Latihan minimal 3 menit untuk bisa disimpan.</p>'}<button class="btn danger ghost" id="q-drop">Buang & keluar</button></div></div>`, 'small locked');
  $('#q-cont').onclick = () => { closeModal(); P.paused = wasPaused; P.last = performance.now(); renderPlayer(); };
  $('.modal-x').onclick = $('#q-cont').onclick;
  const sv = $('#q-save'); if (sv) sv.onclick = () => { closeModal(); finishWorkout(false); };
  $('#q-drop').onclick = () => { closeModal(); closePlayer(); P = null; render(); };
}
function finishWorkout(complete) {
  if (!P) return;
  const w = P.w, kg = S.profile.weight || 65;
  let kcal = 0, reps = 0; const stats = { str: 0, end: 0, flx: 0, agi: 0 };
  const prs = [];
  const best = {};
  P.steps.forEach((s, i) => {
    const r = P.log[i]; if (!r) return;
    if (s.mode === 'rest') { kcal += 1.8 * kg * r.sec / 3600; return; }
    const e = EX[s.ex];
    kcal += e.met * kg * Math.max(r.sec, s.mode === 'reps' ? r.reps * 2 : 0) / 3600;
    if (s.mode === 'reps') {
      reps += r.reps; stats[e.stat] += r.reps * 0.12;
      const b = best[s.ex] || (best[s.ex] = { reps: 0, kg: 0, kgReps: 0, sec: 0 });
      if (isWeighted(e)) { if (r.kg > b.kg || (r.kg === b.kg && r.reps > b.kgReps)) { b.kg = r.kg; b.kgReps = r.reps; } }
      else b.reps = Math.max(b.reps, r.reps);
    } else {
      stats[e.stat] += r.sec / 60 * (s.phase === 'main' ? 1 : 0.4);
      if (s.phase === 'main' && isHold(e)) { const b = best[s.ex] || (best[s.ex] = { reps: 0, kg: 0, kgReps: 0, sec: 0 }); b.sec = Math.max(b.sec, Math.round(r.sec)); }
    }
  });
  const exlog = [];
  P.steps.forEach((s, i) => {
    const r = P.log[i]; if (!r || s.mode === 'rest' || s.phase !== 'main') return;
    let g = exlog.find(x => x.ex === s.ex); if (!g) { g = { ex: s.ex, sets: [] }; exlog.push(g); }
    g.sets.push(s.mode === 'reps' ? { reps: r.reps, kg: r.kg || 0 } : { sec: Math.round(r.sec) });
  });
  Object.entries(best).forEach(([id, b]) => {
    const old = S.prs[id] || { count: 0 };
    const n = { ...old };
    let broke = false;
    if (b.kg > 0 && (b.kg > (old.kg || 0) || (b.kg === old.kg && b.kgReps > (old.kgReps || 0)))) { if (old.kg) broke = true; n.kg = b.kg; n.kgReps = b.kgReps; }
    if (b.reps > (old.reps || 0)) { if (old.reps) broke = true; n.reps = b.reps; }
    if (b.sec > (old.sec || 0)) { if (old.sec) broke = true; n.sec = b.sec; }
    if (broke) { n.count = (old.count || 0) + 1; prs.push({ id, b }); }
    if (n.kg || n.reps || n.sec) S.prs[id] = n;
  });
  const min = P.active / 60;
  const xpBase = workoutXp(min, w.level);
  const prXp = prs.length * 25;
  const completeXp = complete ? 0 : -Math.round(xpBase * 0.25);
  const xp = Math.max(5, xpBase + prXp + completeXp);
  const prog = P.progId && getProgram(P.progId);
  let progMsg = '';
  if (prog && complete) {
    const done = S.programs[prog.id] || 0;
    if (sessionId(prog.sessions[done]) === w.id) {
      S.programs[prog.id] = done + 1; S.activeProgram = prog.id;
      progMsg = done + 1 >= prog.sessions.length ? `🎓 Program <b>${esc(prog.name)}</b> tuntas!` : `📅 Progres program: ${done + 1}/${prog.sessions.length}`;
    }
  }
  const lvBefore = levelInfo().level;
  recordActivity({ kind: 'workout', wid: w.id, name: w.name, icon: w.icon, cat: w.cat, min, kcal, reps, xp, stats, complete, log: exlog });
  const ev = flushEvents(true);
  closePlayer(); P = null;
  const li = levelInfo();
  const quests = ev.filter(e => e.type === 'quest'), achs = ev.filter(e => e.type === 'ach');
  const leveled = li.level > lvBefore;
  confetti();
  beep(784, 150); setTimeout(() => beep(1046, 250), 160);
  openModal(`
    <div class="summary">
      <div class="trophy">${complete ? '🏆' : '💪'}</div>
      <h2>${complete ? 'Workout Selesai!' : 'Progres Tersimpan!'}</h2>
      <p class="muted">${esc(w.name)}</p>
      <div class="kpis"><div><b>${mmss(min * 60)}</b><small>durasi</small></div><div><b>${fmt(kcal)}</b><small>kkal</small></div><div><b>${reps}</b><small>repetisi</small></div><div class="xp"><b>+${xp}</b><small>XP</small></div></div>
      <ul class="xpbreak"><li><span>Latihan (${mmss(min * 60)} × level ${LEVELS[w.level]})</span><b>+${xpBase}</b></li>${S.streak.cur > 1 ? `<li><span>🔥 termasuk bonus streak ${S.streak.cur} hari</span><b>×${streakMult().toFixed(2)}</b></li>` : ''}${prXp ? `<li><span>🏆 Rekor pribadi ×${prs.length}</span><b>+${prXp}</b></li>` : ''}${completeXp ? `<li><span>Tidak tuntas</span><b>${completeXp}</b></li>` : ''}${quests.map(q => `<li><span>${q.q.icon} Quest: ${esc(q.q.text)}</span><b>+${q.q.xp}</b></li>`).join('')}${ev.some(e => e.type === 'questBonus') ? '<li><span>📜 Bonus sapu bersih quest</span><b>+75</b></li>' : ''}${achs.map(a => `<li><span>${a.x.icon} Lencana: ${esc(a.x.name)}</span><b>+50</b></li>`).join('')}</ul>
      ${leveled ? `<div class="levelup">⬆️ NAIK LEVEL! Sekarang <b>Level ${li.level}</b> · ${rankOf(li.level).icon} ${rankOf(li.level).name}</div>` : ''}
      <div class="bar xpbar"><i style="width:${li.pct}%"></i></div><p class="small muted">Level ${li.level} · ${fmt(li.cur)}/${fmt(li.need)} XP</p>
      <div class="gains">${Object.entries(stats).filter(([, v]) => v > 0.05).map(([k, v]) => `<span class="chip">${STATS[k].icon} ${STATS[k].name} +${v.toFixed(1)}</span>`).join('')}</div>
      ${prs.length ? `<div class="prbox">🏆 Rekor baru: ${prs.map(p => `${EX[p.id].icon} ${esc(EX[p.id].name)} ${p.b.kg ? p.b.kg + ' kg × ' + p.b.kgReps : p.b.reps ? p.b.reps + ' rep' : p.b.sec + ' dtk'}`).join(', ')}</div>` : ''}
      ${exlog.length ? `<div class="logbox"><h3>📝 Hasil yang tercatat</h3>${logHtml(exlog)}</div>` : ''}
      ${progMsg ? `<p>${progMsg}</p>` : ''}
      <p class="small">🔥 Streak: <b>${S.streak.cur} hari</b></p>
      <p class="small muted">Bagaimana rasanya?</p>
      <div class="feel">${['😄', '🙂', '😤', '🥵'].map(f => `<button class="iconbtn big" data-act="feel" data-v="${f}">${f}</button>`).join('')}</div>
      <div class="row center"><button class="btn" data-act="modal-close">Mantap! 👊</button></div>
    </div>`, 'wide');
  ev.filter(e => e.type === 'rank' || e.type === 'freeze' || e.type === 'gotFreeze').forEach(e => { EVENTS.push(e); });
  flushEvents();
  render();
}

/* =========================================================
   EVENT HANDLERS
   ========================================================= */
const ACTIONS = {
  'modal-close': () => closeModal(),
  refresh: el => {
    if (P) return toast('Selesaikan atau tutup workout dulu sebelum refresh.', 'info');
    el.classList.add('spin'); save();
    // muat ulang dengan versi terbaru dari server (lewati cache)
    const u = new URL(location.href); u.searchParams.set('r', Date.now());
    setTimeout(() => location.replace(u.toString()), 250);
  },
  'set-cat': el => { F.cat = el.dataset.cat; },
  filter: el => { F[el.dataset.k] = el.dataset.k === 'lvl' ? Number(el.dataset.v) : el.dataset.v; render(); },
  libfilter: el => { F[el.dataset.k] = el.dataset.k === 'libLvl' ? Number(el.dataset.v) : el.dataset.v; render(); },
  ex: el => showExercise(el.dataset.id),
  start: el => startWorkout(el.dataset.id, el.dataset.prog || null),
  'prog-active': el => { S.activeProgram = el.dataset.id; save(); toast('📌 Program aktif — sesi berikutnya muncul di Beranda.', 'info'); render(); },
  'prog-reset': async el => { if (await confirmBox('Ulang program dari sesi 1?', 'Ulang')) { S.programs[el.dataset.id] = 0; save(); render(); } },
  'del-custom': async el => { if (await confirmBox('Hapus workout kustom ini?', 'Hapus')) { S.custom = S.custom.filter(w => w.id !== el.dataset.id); save(); location.hash = '#/buat'; } },
  'b-add': () => {
    const ex = $('#b-ex').value, reps = Number($('#b-reps').value) || 0, time = Number($('#b-time').value) || 0;
    const e = EX[ex];
    const item = { ex, rest: clamp(Number($('#b-rest').value) || 0, 0, 600) };
    if (reps) item.reps = clamp(reps, 1, 200);
    else if (time) item.time = clamp(time, 5, 3600);
    else if (e.type === 'reps') item.reps = 10; else item.time = 30;
    if (B.mode === 'sets') item.sets = clamp(Number($('#b-sets')?.value) || 3, 1, 10);
    B.items.push(item); render();
  },
  'b-del': el => { B.items.splice(Number(el.dataset.i), 1); render(); },
  'b-up': el => { const i = Number(el.dataset.i); if (i > 0) { [B.items[i - 1], B.items[i]] = [B.items[i], B.items[i - 1]]; render(); } },
  'b-save': () => {
    if (!B.items.length) return;
    const lvl = Math.round(B.items.reduce((a, b) => a + EX[b.ex].level, 0) / B.items.length) || 1;
    const w = { id: 'c-' + Date.now(), name: B.name.trim() || 'Workout Kustomku', cat: B.cat, level: lvl, icon: '🛠️', desc: `Workout buatanmu · ${B.items.length} gerakan`, warmup: B.warmup, cooldown: B.cooldown, blocks: B.items.map(x => ({ ...x })) };
    if (B.mode === 'circuit') { w.rounds = clamp(Number(B.rounds) || 3, 1, 10); w.roundRest = clamp(Number(B.roundRest) || 0, 0, 300); w.blocks.forEach(b => delete b.sets); }
    S.custom.push(w); B.items = []; B.name = '';
    checkAchievements(); save();
    toast('💾 Workout tersimpan!', 'good');
    location.hash = '#/w/' + w.id;
  },
  avatar: el => { S.profile.avatar = el.dataset.v; save(); render(); },
  export: () => {
    const blob = new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `gerakquest-${dkey()}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  },
  reset: async () => { if (await confirmBox('Hapus <b>semua</b> data, XP, dan lencana? Tindakan ini tidak bisa dibatalkan.', 'Hapus semua')) { localStorage.removeItem(KEY); S = defaultState(); applyTheme(); location.hash = '#/beranda'; render(); onboard(); } },
  'del-hist': async el => {
    if (!(await confirmBox('Hapus catatan ini? XP dari sesi tersebut ikut dikurangi.', 'Hapus'))) return;
    const h = S.history.find(x => x.id === el.dataset.id); if (!h) return;
    S.history = S.history.filter(x => x.id !== h.id); S.xp = Math.max(0, S.xp - (h.xp || 0));
    Object.entries(h.stats || {}).forEach(([k, v]) => { S.stats[k] = Math.max(0, (S.stats[k] || 0) - v); });
    save(); render();
  },
  feel: el => { if (S.history[0]) { S.history[0].feel = el.dataset.v; save(); } $$('.feel .iconbtn').forEach(b => b.classList.toggle('on', b === el)); },
  'pl-next': () => goNext(),
  'pl-prev': () => goPrev(),
  'pl-pause': () => { P.paused = !P.paused; P.last = performance.now(); renderPlayer(); },
  'pl-add': () => { P.extra += 15; },
  'pl-adj': el => {
    const s = curStep(); if (s.mode !== 'time') return;
    P.extra = Math.max(5 - s.dur, P.extra + Number(el.dataset.d));
    if (P.over && s.dur + P.extra > P.elapsed) { P.over = false; $('#player')?.classList.remove('over'); const sub = $('#pl-sub'); if (sub) sub.textContent = 'tersisa'; }
    const tg = $('#pl-target'); if (tg) tg.textContent = `Target ${s.dur + P.extra} detik · ${S.profile.autoNext ? 'otomatis lanjut saat habis' : 'mode manual: tekan Selesai'}`;
    beep(1000, 40, 0.08);
  },
  'pl-auto': () => { S.profile.autoNext = !S.profile.autoNext; save(); toast(S.profile.autoNext ? '🔁 Otomatis lanjut saat waktu habis' : '✋ Mode manual: waktu terus dihitung sampai kamu tekan Selesai', 'info'); renderPlayer(); },
  quick: el => {
    const e = EX[el.dataset.id]; if (!e) return;
    const mode = $('#qk-mode').value, sets = clamp(Number($('#qk-sets').value) || 1, 1, 10);
    const val = clamp(Number($('#qk-val').value) || (mode === 'time' ? 30 : 10), mode === 'time' ? 5 : 1, 3600), rest = clamp(Number($('#qk-rest').value) || 0, 0, 600);
    const cat = e.cats.find(c => MAIN_CATS.includes(c)) || 'mobilitas', wu = $('#qk-wu').checked;
    const w = { id: 'quick-' + e.id, name: `Latihan: ${e.name}`, cat, level: e.level, icon: e.icon, desc: `${sets} set × ${mode === 'time' ? val + ' detik' : val + ' repetisi'}`,
      warmup: wu ? (cat === 'lari' ? 'wu-lari' : cat === 'sepeda' ? 'wu-sepeda' : 'wu-umum') : null, cooldown: wu ? (cat === 'lari' ? 'cd-lari' : cat === 'sepeda' ? 'cd-sepeda' : 'cd-umum') : null,
      blocks: [{ ex: e.id, sets, rest, ...(mode === 'time' ? { time: val } : { reps: val }) }] };
    TEMP[w.id] = w; closeModal(); startWorkout(w.id);
  },
  'pl-rep': el => { P.curReps = clamp(P.curReps + Number(el.dataset.d), 0, 999); const r = $('#player .reps'); if (r) { renderPlayer(); } },
  'pl-close': () => askQuit(),
};
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const fn = ACTIONS[el.dataset.act];
  if (fn) { if (el.tagName === 'BUTTON') e.preventDefault(); fn(el, e); }
});
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'lib-q') { F.libQ = t.value; $('#lib-grid').innerHTML = libGrid(); }
  if (t.dataset.bind) { B[t.dataset.bind] = t.value; if (t.dataset.rerender) render(); }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.set) {
    const k = t.dataset.set, p = S.profile;
    if (t.type === 'checkbox') p[k] = t.checked;
    else if (['weight', 'goalDays', 'exp'].includes(k)) p[k] = clamp(Number(t.value) || p[k], k === 'weight' ? 25 : 1, k === 'weight' ? 250 : k === 'exp' ? 3 : 7);
    else p[k] = t.value.trim();
    save(); renderTopbar(); if (k === 'theme') applyTheme();
    toast('✅ Tersimpan', 'info');
  }
  if (t.id === 'import-file' && t.files[0]) {
    const r = new FileReader();
    r.onload = () => {
      try {
        const data = JSON.parse(r.result);
        if (!data.profile || !Array.isArray(data.history)) throw new Error('format');
        localStorage.setItem(KEY, JSON.stringify(data)); S = load(); applyTheme(); toast('⬆️ Data berhasil diimpor!', 'good'); render();
      } catch (err) { toast('File tidak valid.', 'info'); }
    };
    r.readAsText(t.files[0]);
  }
});
document.addEventListener('submit', e => {
  if (e.target.id === 'cardio-form') { e.preventDefault(); submitCardio(e.target); }
  if (e.target.id === 'onb-form') { e.preventDefault(); finishOnboard(e.target); }
});
document.addEventListener('keydown', e => {
  if (P && !$('#modal')) {
    if (['INPUT', 'BUTTON', 'SELECT', 'SUMMARY'].includes(e.target.tagName)) return;
    if (e.key === ' ') { e.preventDefault(); ACTIONS['pl-pause'](); }
    if (e.key === 'ArrowRight') { e.preventDefault(); goNext(); }
    if (e.key === 'ArrowLeft') goPrev();
    if (e.key === 'Escape') askQuit();
  } else if (e.key === 'Escape' && $('#modal') && !$('#modal .locked')) closeModal();
});
document.addEventListener('visibilitychange', () => { if (!document.hidden && wakeLock === null && P) { try { navigator.wakeLock?.request('screen').then(l => { wakeLock = l; }).catch(() => {}); } catch (e) { /* abaikan */ } } });
document.addEventListener('mouseover', e => {
  const f = e.target.closest('.excard')?.querySelector('svg.fig:not([data-anim])');
  if (f) { f.dataset.anim = '1'; FIG.mount(f.parentElement); }
});
window.addEventListener('hashchange', () => { closeModal(); render(); });

/* ---------------- Onboarding ---------------- */
function onboard() {
  if (S.profile.onboarded) return;
  openModal(`
    <form id="onb-form" class="onboard">
      <div class="trophy">🏋️‍♀️</div>
      <h2>Selamat datang di GerakQuest!</h2>
      <p class="muted">Latihan jadi petualangan: kumpulkan XP, naik level, jaga streak 🔥, selesaikan quest harian, dan buka puluhan lencana.</p>
      <div class="form">
        <label class="wide">Siapa namamu?<input name="name" required maxlength="30" placeholder="Nama panggilan"></label>
        <label>Berat badan (kg)<input name="weight" type="number" min="25" max="250" value="65"></label>
        <label>Target latihan<select name="goal">${[2, 3, 4, 5, 6].map(n => `<option value="${n}" ${n === 3 ? 'selected' : ''}>${n} hari/minggu</option>`).join('')}</select></label>
        <label class="wide">Pengalaman olahraga<select name="exp"><option value="1">🥚 Pemula — baru mulai / lama vakum</option><option value="2">💪 Menengah — rutin beberapa bulan</option><option value="3">🔥 Mahir — rutin lebih dari setahun</option></select></label>
      </div>
      <p class="small muted">Pilih avatar</p>
      <div class="avatars">${AVATARS.slice(0, 8).map((a, i) => `<label class="avatar"><input type="radio" name="avatar" value="${a}" ${i === 0 ? 'checked' : ''} hidden>${a}</label>`).join('')}</div>
      <button class="btn big" type="submit">Mulai Petualangan 🚀</button>
    </form>`, 'locked');
  $('.modal-x').style.display = 'none';
}
function finishOnboard(form) {
  const fd = new FormData(form);
  Object.assign(S.profile, { name: String(fd.get('name')).trim().slice(0, 30), weight: clamp(Number(fd.get('weight')) || 65, 25, 250), goalDays: Number(fd.get('goal')) || 3, exp: Number(fd.get('exp')) || 1, avatar: fd.get('avatar') || '🦁', onboarded: true });
  S.day = null; ensureDay();
  addXp(20); EVENTS = [];
  save(); closeModal(); render();
  toast('🎁 Bonus selamat datang <span class="xp">+20 XP</span>', 'good');
}

/* ---------------- Init ---------------- */
applyTheme();
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', applyTheme);
render();
onboard();
