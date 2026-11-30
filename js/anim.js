/* =========================================================
   GerakQuest — Animasi figur gerakan (SVG stick figure)
   Rig 2D berbasis sudut (forward kinematics) + keyframe.
   Konvensi sudut: 0 = ke bawah, 90 = ke depan (kanan),
   180 = ke atas, -90 = ke belakang (kiri).
   ========================================================= */
'use strict';

const FIG = (() => {
  const RIG = { torso: 40, neck: 5, head: 8, ua: 22, fa: 20, th: 28, sh: 28 };
  const GROUND = 150;
  const D = Math.PI / 180;
  const BASE = { t: 180, hd: 0, c: 0, ua1: 8, fa1: 14, ua2: -6, fa2: 4, th1: 3, sh1: 0, th2: -3, sh2: 0, lift: 0, dx: 0, an1: 0, an2: 0 };
  const vec = (a, l) => [Math.sin(a * D) * l, Math.cos(a * D) * l];
  const add = (p, v, k = 1) => [p[0] + v[0] * k, p[1] + v[1] * k];

  /* ---------- Pose helper ---------- */
  const p = o => ({ ...BASE, ...o });
  const arms = (ua, fa) => ({ ua1: ua, fa1: fa, ua2: ua, fa2: fa });
  const legs = (th, sh) => ({ th1: th, sh1: sh, th2: th, sh2: sh });
  const mirror = o => { const r = { ...o }; ['ua1', 'fa1', 'th1', 'sh1', 'ua2', 'fa2', 'th2', 'sh2'].forEach(k => { if (k in o) r[k] = -o[k]; }); return r; };
  const sym = o => ({ ...o, ua2: -o.ua1, fa2: -o.fa1, th2: -(o.th1 ?? 3), sh2: -(o.sh1 ?? 0) });

  /* Posisi dasar yang sering dipakai */
  const STAND = p({});
  const ARMS_FWD = arms(90, 90);
  const SQ_BOTTOM = { t: 140, ...legs(85, -20) };
  const PUSH_TOP = p({ t: 116, ...legs(-64, -64), ...arms(0, 0) });
  const PUSH_BOT = p({ t: 100, ...legs(-80, -80), ...arms(-87, 41) });
  const PLANK = p({ t: 103, ...legs(-77, -77), ...arms(0, 90) });
  const SUPINE = { t: -90, ...arms(90, 90) };
  const KNEES_UP = { th1: 140, sh1: 15, th2: 140, sh2: 15 };
  const PRONE = { t: 90, ...legs(-90, -90) };
  const QUAD = { t: 70, ...arms(0, 0), ...legs(0, -90) };
  const SEATED = { t: 180, ...legs(90, 90), ...arms(0, 0) };
  const HANG = p({ t: 180, ...arms(180, 180), ...legs(5, -15) });

  /* ---------- Pola gerakan ----------
     f: keyframes, ms: durasi siklus, anchor: titik tumpu, ax/ay: posisi tumpu,
     front: tampak depan, props: alat peraga, w: bobot durasi tiap segmen */
  const PAT = {
    stand:      { f: [STAND, p({ t: 178, ua1: 12, ua2: -10 })], ms: 3000, anchor: 'foot1' },
    march:      { f: [p({ th1: 60, sh1: -10, ua1: -30, fa1: -10, ua2: 30, fa2: 60 }), p({ th2: 60, sh2: -10, ua2: -30, fa2: -10, ua1: 30, fa1: 60 })], ms: 1100 },
    walk:       { f: [p({ th1: 25, sh1: 5, th2: -20, sh2: -30, ua1: -25, fa1: -15, ua2: 25, fa2: 45 }), p({ th2: 25, sh2: 5, th1: -20, sh1: -30, ua2: -25, fa2: -15, ua1: 25, fa1: 45 })], ms: 1100 },
    run:        { f: [p({ t: 170, th1: 50, sh1: -25, th2: -35, sh2: -100, ua1: -40, fa1: 45, ua2: 40, fa2: 130 }), p({ t: 170, th2: 50, sh2: -25, th1: -35, sh1: -100, ua2: -40, fa2: 45, ua1: 40, fa1: 130 })], ms: 700 },
    sprint:     { f: [p({ t: 165, th1: 75, sh1: -10, th2: -40, sh2: -120, ua1: -60, fa1: 30, ua2: 70, fa2: 150 }), p({ t: 165, th2: 75, sh2: -10, th1: -40, sh1: -120, ua2: -60, fa2: 30, ua1: 70, fa1: 150 })], ms: 450 },
    highknees:  { f: [p({ th1: 95, sh1: 0, ua1: -30, fa1: 60, ua2: 45, fa2: 140, lift: 3 }), p({ th2: 95, sh2: 0, ua2: -30, fa2: 60, ua1: 45, fa1: 140, lift: 3 })], ms: 520 },
    buttkick:   { f: [p({ th1: -5, sh1: -160, ua1: 30, fa1: 120, ua2: -30, fa2: 60, lift: 2 }), p({ th2: -5, sh2: -160, ua2: 30, fa2: 120, ua1: -30, fa1: 60, lift: 2 })], ms: 520 },
    askip:      { f: [p({ th1: 90, sh1: 0, ua1: -40, fa1: 40, ua2: 60, fa2: 140, lift: 6 }), STAND, p({ th2: 90, sh2: 0, ua2: -40, fa2: 40, ua1: 60, fa1: 140, lift: 6 }), STAND], ms: 1000 },
    jjack:      { f: [p(sym({ ua1: 20, fa1: 20, th1: 4 })), p(sym({ ua1: 165, fa1: 175, th1: 22, lift: 6 }))], ms: 800, front: true },
    armcircle:  { f: [p(sym({ ua1: 75, fa1: 75 })), p(sym({ ua1: 95, fa1: 95, lift: 0 })), p(sym({ ua1: 110, fa1: 110 })), p(sym({ ua1: 90, fa1: 90 }))], ms: 1200, front: true, anchor: 'foot1' },
    shoulderroll: { f: [p({ ...arms(4, 4), t: 180 }), p({ ...arms(-4, -2), t: 182, lift: 2 })], ms: 1400 },
    hipcircle:  { f: [p(sym({ t: 172, ua1: 40, fa1: -50, th1: 8, dx: -4 })), p(sym({ t: 188, ua1: 40, fa1: -50, th1: 8, dx: 4 }))], ms: 1400, front: true },
    twist:      { f: [p(sym({ ua1: 60, fa1: -40, th1: 10 })), p({ ...sym({ th1: 10 }), ua1: 100, fa1: 100, ua2: 40, fa2: 120 }), p(sym({ ua1: 60, fa1: -40, th1: 10 })), p({ ...sym({ th1: 10 }), ua2: -100, fa2: -100, ua1: -40, fa1: -120 })], ms: 1600, front: true },
    legswing:   { f: [p({ th1: -45, sh1: -55, ua2: 70, fa2: 90, ua1: 40, fa1: 70 }), p({ th1: 70, sh1: 60, ua2: 70, fa2: 90, ua1: -30, fa1: -10 })], ms: 1200, anchor: 'foot2', props: ['wall'], wall: 150 },
    legswingside: { f: [p({ ...sym({ ua1: 35, fa1: 35, th1: 3 }), th1: -18, sh1: -18 }), p({ ...sym({ ua1: 35, fa1: 35, th1: 3 }), th1: 45, sh1: 45 })], ms: 1200, front: true, anchor: 'foot2' },
    squat:      { f: [p({ ...ARMS_FWD, ua1: 80, ua2: 80 }), p({ ...SQ_BOTTOM, ...ARMS_FWD })], ms: 1800, anchor: 'foot1' },
    jumpsquat:  { f: [p({ ...SQ_BOTTOM, ...ARMS_FWD }), p({ ...arms(170, 175), lift: 22 }), p({ ...SQ_BOTTOM, ...ARMS_FWD })], ms: 1100, w: [1, 1.2] },
    goblet:     { f: [p(arms(30, 160)), p({ ...SQ_BOTTOM, t: 150, ...arms(40, 160) })], ms: 2000, anchor: 'foot1', props: ['db1'] },
    backsquat:  { f: [p(arms(-40, 150)), p({ ...SQ_BOTTOM, t: 145, ...arms(-50, 145) })], ms: 2200, anchor: 'foot1', props: ['plate'] },
    wallsit:    { f: [p({ t: 180, ...legs(90, 0), ...arms(90, 90) }), p({ t: 180, ...legs(90, 0), ...arms(88, 92), lift: 1 })], ms: 2400, anchor: 'foot1', props: ['wall'], wall: 70 },
    deepsquat:  { f: [p({ t: 155, ...legs(70, -40), ...arms(60, 150) }), p({ t: 160, ...legs(70, -40), ...arms(60, 150), lift: 1 })], ms: 2600, anchor: 'foot1' },
    pistol:     { f: [p({ th1: 60, sh1: 60, ...ARMS_FWD }), p({ t: 140, th2: 85, sh2: -25, th1: 95, sh1: 95, ...ARMS_FWD })], ms: 2400, anchor: 'foot2' },
    lunge:      { f: [p({ th1: 25, sh1: -2, th2: -25, sh2: -25, ...arms(20, -30) }), p({ th1: 75, sh1: -2, th2: -8, sh2: -85, ...arms(20, -30) })], ms: 1800, anchor: 'foot1' },
    dblunge:    { f: [p({ th1: 25, sh1: -2, th2: -25, sh2: -25, ...arms(0, 0) }), p({ th1: 75, sh1: -2, th2: -8, sh2: -85, ...arms(0, 0) })], ms: 1800, anchor: 'foot1', props: ['db1'] },
    split:      { f: [p({ th1: 30, sh1: -5, th2: -30, sh2: -115, ...arms(0, 0) }), p({ t: 175, th1: 80, sh1: -5, th2: 5, sh2: -100, ...arms(0, 0) })], ms: 1800, anchor: 'foot1', props: ['bench'], bench: [20, 118, 40] },
    stepup:     { f: [p({ th1: 70, sh1: -10, ua1: -20, ua2: 20 }), p({ th1: 0, sh1: 0, th2: -10, sh2: -60, ua1: 20, ua2: -20 })], ms: 2000, anchor: 'foot1', ay: GROUND - 19, props: ['box'], box: [95, 19, 44] },
    calfraise:  { f: [p({}), p({ an1: -50, an2: -50 })], ms: 1400 },
    hinge:      { f: [p({ ...arms(0, 0), ...legs(6, -4) }), p({ t: 100, ...arms(0, 0), ...legs(18, -12) })], ms: 2200, anchor: 'foot1', props: ['plate'] },
    deadlift:   { f: [p({ ...arms(0, 0), ...legs(6, -4) }), p({ t: 112, ...arms(0, 0), ...legs(50, -25) })], ms: 2400, anchor: 'foot1', props: ['plate'] },
    kbswing:    { f: [p({ t: 112, ...legs(25, -10), ...arms(-25, -30) }), p({ t: 184, ...arms(92, 95) })], ms: 1300, anchor: 'foot1', props: ['kb'] },
    pushup:     { f: [PUSH_TOP, PUSH_BOT], ms: 1700, anchor: 'foot1', ax: 50 },
    kneepush:   { f: [p({ t: 128, th1: -52, sh1: -140, th2: -52, sh2: -140, ...arms(0, 0) }), p({ t: 104, th1: -76, sh1: -150, th2: -76, sh2: -150, ...arms(-87, 41) })], ms: 1700 },
    inclinepush: { f: [p({ t: 135, ...legs(-45, -45), ...arms(10, 10) }), p({ t: 120, ...legs(-60, -60), ...arms(-80, 50) })], ms: 1700, anchor: 'foot1', props: ['box'], box: [158, 34, 30] },
    pikepush:   { f: [p({ t: 45, ...legs(-35, -35), ...arms(15, 15), hd: 0 }), p({ t: 62, ...legs(-35, -35), ...arms(-50, 35) })], ms: 1800 },
    dips:       { f: [p({ ...arms(0, 0), ...legs(10, -70) }), p({ t: 168, ...arms(-60, 20), ...legs(10, -70) })], ms: 1800, anchor: 'hand1', ay: 70, props: ['pbars'] },
    benchdips:  { f: [p({ ...arms(-10, -10), ...legs(80, 10) }), p({ t: 175, ...arms(-80, 25), ...legs(70, 25) })], ms: 1800, anchor: 'hand1', ay: 112, props: ['box'], box: [70, 38, 36] },
    plank:      { f: [PLANK, p({ ...PLANK, t: 104, lift: 1 })], ms: 2400 },
    sideplank:  { f: [p({ ...PLANK, ua2: 180, fa2: 180 }), p({ ...PLANK, t: 105, ua2: 178, fa2: 178, lift: 2 })], ms: 2400 },
    hollow:     { f: [p({ t: -105, ...legs(105, 105), ...arms(-110, -110) }), p({ t: -108, ...legs(108, 108), ...arms(-112, -112) })], ms: 2400 },
    mclimber:   { f: [p({ ...PUSH_TOP, th1: 40, sh1: -50 }), p({ ...PUSH_TOP, th2: 40, sh2: -50 })], ms: 520, anchor: 'hand1' },
    burpee:     { f: [STAND, p({ t: 120, ...legs(95, -30), ...arms(10, 10) }), PUSH_TOP, p({ t: 120, ...legs(95, -30), ...arms(10, 10) }), p({ ...arms(175, 178), lift: 20 })], ms: 2600 },
    inchworm:   { f: [STAND, p({ t: 30, ...arms(60, 60), ...legs(8, -8) }), PUSH_TOP, p({ t: 30, ...arms(60, 60), ...legs(8, -8) })], ms: 4000 },
    bridge:     { f: [p({ ...SUPINE, ...KNEES_UP }), p({ t: -70, ...arms(90, 90), th1: 110, sh1: 0, th2: 110, sh2: 0 })], ms: 1800, anchor: 'foot1', props: ['mat'] },
    sbridge:    { f: [p({ ...SUPINE, th2: 140, sh2: 15, th1: 140, sh1: 140 }), p({ t: -70, ...arms(90, 90), th2: 110, sh2: 0, th1: 110, sh1: 110 })], ms: 1800, anchor: 'foot2', props: ['mat'] },
    hipthrust:  { f: [p({ t: -120, th1: 160, sh1: 10, th2: 160, sh2: 10, ...arms(150, 150) }), p({ t: -90, th1: 95, sh1: 0, th2: 95, sh2: 0, ...arms(110, 110) })], ms: 1900, anchor: 'foot1', props: ['bench', 'plate'], bench: [28, 115, 34] },
    crunch:     { f: [p({ ...SUPINE, ...KNEES_UP, ...arms(-150, 60) }), p({ ...SUPINE, t: -125, ...KNEES_UP, ...arms(-150, 60) })], ms: 1600, props: ['mat'] },
    bicycle:    { f: [p({ t: -120, th1: 100, sh1: 100, th2: 160, sh2: 60, ...arms(-150, 60) }), p({ t: -120, th2: 100, sh2: 100, th1: 160, sh1: 60, ...arms(-150, 60) })], ms: 1400, props: ['mat'] },
    legraise:   { f: [p({ ...SUPINE, ...legs(98, 98) }), p({ ...SUPINE, ...legs(175, 175) })], ms: 2000, props: ['mat'] },
    deadbug:    { f: [p({ t: -90, ...arms(180, 180), ...legs(180, 90) }), p({ t: -90, ua1: -105, fa1: -105, ua2: 180, fa2: 180, th1: 180, sh1: 90, th2: 100, sh2: 100 }), p({ t: -90, ...arms(180, 180), ...legs(180, 90) }), p({ t: -90, ua2: -105, fa2: -105, ua1: 180, fa1: 180, th2: 180, sh2: 90, th1: 100, sh1: 100 })], ms: 3200, props: ['mat'] },
    birddog:    { f: [p(QUAD), p({ ...QUAD, ua1: 100, fa1: 100, th2: -100, sh2: -100 }), p(QUAD), p({ ...QUAD, ua2: 100, fa2: 100, th1: -100, sh1: -100 })], ms: 3600, props: ['mat'] },
    catcow:     { f: [p({ ...QUAD, c: 7, hd: 40 }), p({ ...QUAD, c: -9, hd: -45 })], ms: 3000, props: ['mat'] },
    superman:   { f: [p({ ...PRONE, ...arms(90, 90) }), p({ t: 105, ...legs(-105, -105), ...arms(110, 110) })], ms: 1800, props: ['mat'] },
    cobra:      { f: [p({ ...PRONE, ...arms(-30, 80) }), p({ t: 145, ...legs(-90, -90), ...arms(20, -10), hd: 10 })], ms: 3000, props: ['mat'] },
    childpose:  { f: [p({ t: 60, th1: 60, sh1: -90, th2: 60, sh2: -90, ...arms(95, 92) }), p({ t: 64, th1: 60, sh1: -90, th2: 60, sh2: -90, ...arms(97, 92), lift: 1 })], ms: 3400, props: ['mat'] },
    downdog:    { f: [p({ t: 47, ...arms(47, 47), ...legs(-10, -10) }), p({ t: 47, ...arms(47, 47), th1: 10, sh1: -25, th2: -10, sh2: -10 }), p({ t: 47, ...arms(47, 47), th2: 10, sh2: -25, th1: -10, sh1: -10 })], ms: 3000, props: ['mat'] },
    seatedfold: { f: [p({ ...SEATED, ...arms(120, 120) }), p({ ...SEATED, t: 115, ...arms(100, 95), c: -4 })], ms: 3400, props: ['mat'] },
    quadstretch: { f: [p({ th1: -5, sh1: -165, ua1: -25, fa1: -35, ua2: 80, fa2: 90 }), p({ th1: -10, sh1: -168, ua1: -28, fa1: -38, ua2: 80, fa2: 90, t: 178 })], ms: 3000, anchor: 'foot2' },
    calfstretch: { f: [p({ t: 150, ...arms(100, 100), th1: 40, sh1: -5, th2: -30, sh2: -30 }), p({ t: 145, ...arms(98, 98), th1: 45, sh1: -2, th2: -32, sh2: -32 })], ms: 3000, anchor: 'foot1', props: ['wall'], wall: 160 },
    chestwall:  { f: [p({ ua1: -90, fa1: -170, ua2: 5, fa2: 10, th1: 20, sh1: 0 }), p({ ua1: -92, fa1: -172, ua2: 5, fa2: 10, th1: 22, sh1: 0, t: 177 })], ms: 3000, anchor: 'foot1', props: ['wall'], wall: 68 },
    tricepstretch: { f: [p({ ua1: 170, fa1: -20, ua2: 150, fa2: -160 }), p({ ua1: 172, fa1: -25, ua2: 152, fa2: -162 })], ms: 3000, anchor: 'foot1' },
    shoulderstretch: { f: [p({ ...sym({ th1: 4 }), ua1: -70, fa1: -95, ua2: -20, fa2: 60 }), p({ ...sym({ th1: 4 }), ua1: -74, fa1: -98, ua2: -22, fa2: 62 })], ms: 3000, front: true, anchor: 'foot1' },
    butterfly:  { f: [p({ t: 180, th1: 70, sh1: -60, th2: -70, sh2: 60, ...sym({ ua1: 15, fa1: -15 }) }), p({ t: 180, th1: 85, sh1: -70, th2: -85, sh2: 70, ...sym({ ua1: 15, fa1: -15 }) })], ms: 1600, front: true, props: ['mat'] },
    breathe:    { f: [p({ t: 180, th1: 78, sh1: -85, th2: -78, sh2: 85, ...sym({ ua1: 35, fa1: 10 }) }), p({ t: 180, th1: 78, sh1: -85, th2: -78, sh2: 85, ...sym({ ua1: 40, fa1: 14 }), lift: 2 })], ms: 4500, front: true, props: ['mat'] },
    hipflexor:  { f: [p({ th1: 90, sh1: 0, th2: -10, sh2: -90, ...arms(175, 178) }), p({ th1: 75, sh1: 5, th2: -30, sh2: -90, ...arms(178, 180), t: 175 })], ms: 3000, props: ['mat'] },
    pigeon:     { f: [p({ t: 165, th1: 70, sh1: -85, th2: -95, sh2: -95, ...arms(20, 20) }), p({ t: 110, th1: 70, sh1: -85, th2: -95, sh2: -95, ...arms(80, 80) })], ms: 4000, props: ['mat'] },
    spinaltwist: { f: [p({ ...SUPINE, th1: 150, sh1: 20, ...legs(90, 90), ua1: 180, fa1: 180 }), p({ ...SUPINE, th1: 150, sh1: 20, th2: 90, sh2: 90, ua1: -175, fa1: -175 })], ms: 3400, props: ['mat'] },
    openbook:   { f: [p({ ...SUPINE, th1: 150, sh1: 20, th2: 150, sh2: 20, ua1: 95, fa1: 95, ua2: 95, fa2: 95 }), p({ ...SUPINE, th1: 150, sh1: 20, th2: 150, sh2: 20, ua1: -95, fa1: -95, ua2: 95, fa2: 95 })], ms: 3400, props: ['mat'] },
    hip9090:    { f: [p({ ...SEATED, th1: 90, sh1: -90, th2: 60, sh2: 120, ...arms(10, 10) }), p({ ...SEATED, t: 140, th1: 90, sh1: -90, th2: 60, sh2: 120, ...arms(60, 60) })], ms: 3400, props: ['mat'] },
    tree:       { f: [p({ ...sym({ ua1: 30, fa1: -130 }), th1: 115, sh1: -150, th2: -2, sh2: 0 }), p({ ...sym({ ua1: 160, fa1: -170 }), th1: 115, sh1: -150, th2: -2, sh2: 0 })], ms: 4000, front: true, anchor: 'foot2' },
    warrior:    { f: [p({ ...sym({ ua1: 90, fa1: 90 }), th1: 75, sh1: 0, th2: -45, sh2: -45 }), p({ ...sym({ ua1: 92, fa1: 92 }), th1: 80, sh1: 2, th2: -47, sh2: -47, lift: 1 })], ms: 3400, front: true },
    sunsal:     { f: [p(arms(175, 178)), p({ t: 25, ...arms(50, 50), ...legs(5, -5) }), PUSH_TOP, p({ t: 145, ...legs(-90, -90), ...arms(20, -10) }), p({ t: 47, ...arms(47, 47), ...legs(-10, -10) }), p({ t: 25, ...arms(50, 50), ...legs(5, -5) })], ms: 9000, props: ['mat'] },
    skater:     { f: [p({ ...sym({ th1: 3 }), dx: -18, th1: -28, sh1: -45, th2: -8, sh2: 5, ua1: -60, fa1: -60, ua2: -30, fa2: -30 }), p({ ...sym({ th1: 3 }), dx: 18, th2: 28, sh2: 45, th1: 8, sh1: -5, ua2: 60, fa2: 60, ua1: 30, fa1: 30 })], ms: 1100, front: true },
    russian:    { f: [p({ t: -155, th1: 120, sh1: 70, th2: 120, sh2: 70, ...arms(60, 30) }), p({ t: -155, th1: 120, sh1: 70, th2: 120, sh2: 70, ...arms(110, 120) })], ms: 1200, props: ['mat'] },
    pullup:     { f: [HANG, p({ t: 182, ...arms(20, 175), ...legs(15, -30) })], ms: 2200, anchor: 'hand1', ay: 20, props: ['bar'] },
    negpull:    { f: [p({ t: 182, ...arms(20, 175), ...legs(15, -30) }), HANG], ms: 4000, w: [3, 1], anchor: 'hand1', ay: 20, props: ['bar'] },
    hang:       { f: [HANG, p({ ...HANG, t: 176, th1: 8, th2: 2 })], ms: 2600, anchor: 'hand1', ay: 20, props: ['bar'] },
    scappull:   { f: [HANG, p({ ...HANG, ua1: 172, ua2: 172, fa1: 178, fa2: 178 })], ms: 1600, anchor: 'hand1', ay: 20, props: ['bar'] },
    kneeraise:  { f: [HANG, p({ ...HANG, ...legs(105, 5) })], ms: 1800, anchor: 'hand1', ay: 20, props: ['bar'] },
    muscleup:   { f: [p({ t: 178, ...arms(0, 0), ...legs(5, -10) }), p({ t: 170, ...arms(-90, 160), ...legs(10, -20) }), HANG], ms: 3600, w: [1, 1.4], anchor: 'hand1', ay: 60, props: ['bar'] },
    arow:       { f: [p({ t: -105, ...legs(75, 75), ...arms(180, 180) }), p({ t: -98, ...legs(82, 82), ...arms(150, -150) })], ms: 1800, anchor: 'hand1', ay: 78, props: ['bar'] },
    lsit:       { f: [p({ t: 180, ...arms(0, 0), ...legs(150, 15) }), p({ t: 180, ...arms(0, 0), ...legs(90, 90) })], ms: 3000, anchor: 'hand1', props: ['blocks'] },
    handstand:  { f: [p({ t: 0, ...arms(0, 0), ...legs(180, 180) }), p({ t: 2, ...arms(0, 0), th1: 178, sh1: 178, th2: 182, sh2: 182 })], ms: 2600, anchor: 'hand1', props: ['wall'], wall: 75 },
    pulldown:   { f: [p({ ...SEATED, th1: 90, sh1: 0, th2: 90, sh2: 0, ...arms(170, 175) }), p({ ...SEATED, t: 175, th1: 90, sh1: 0, th2: 90, sh2: 0, ...arms(30, 165) })], ms: 2000, anchor: 'hip', ay: 118, props: ['seat', 'cableup'] },
    seatedrow:  { f: [p({ ...SEATED, th1: 85, sh1: 70, th2: 85, sh2: 70, ...arms(88, 90), t: 170 }), p({ ...SEATED, th1: 85, sh1: 70, th2: 85, sh2: 70, ...arms(-25, 85), t: 182 })], ms: 2000, props: ['cablefwd'] },
    press:      { f: [p(arms(20, 165)), p(arms(178, 180))], ms: 1800, anchor: 'foot1', props: ['plate'] },
    dbpress:    { f: [p({ ...SEATED, th1: 90, sh1: 0, th2: 90, sh2: 0, ...arms(20, 165) }), p({ ...SEATED, th1: 90, sh1: 0, th2: 90, sh2: 0, ...arms(178, 180) })], ms: 1800, anchor: 'hip', ay: 118, props: ['seat', 'db1'] },
    machpress:  { f: [p({ ...SEATED, th1: 90, sh1: 0, th2: 90, sh2: 0, ...arms(20, 165) }), p({ ...SEATED, th1: 90, sh1: 0, th2: 90, sh2: 0, ...arms(178, 180) })], ms: 1800, anchor: 'hip', ay: 118, props: ['seat', 'handle'] },
    chestpress: { f: [p({ ...SEATED, th1: 90, sh1: 0, th2: 90, sh2: 0, ...arms(-40, 90) }), p({ ...SEATED, th1: 90, sh1: 0, th2: 90, sh2: 0, ...arms(88, 90) })], ms: 1800, anchor: 'hip', ay: 118, props: ['seat', 'handle'] },
    fly:        { f: [p(sym({ ua1: 100, fa1: 95, th1: 8 })), p(sym({ ua1: 25, fa1: -25, th1: 8 }))], ms: 2000, front: true, props: ['handle2'] },
    legpress:   { f: [p({ t: -140, th1: 150, sh1: 40, th2: 150, sh2: 40, ...arms(80, 80) }), p({ t: -140, th1: 125, sh1: 125, th2: 125, sh2: 125, ...arms(80, 80) })], ms: 2000, anchor: 'hip', ax: 80, ay: 118, props: ['recline', 'plate2'] },
    legext:     { f: [p({ ...SEATED, th1: 90, sh1: 5, th2: 90, sh2: 5, ...arms(15, 15) }), p({ ...SEATED, th1: 90, sh1: 90, th2: 90, sh2: 90, ...arms(15, 15) })], ms: 1800, anchor: 'hip', ay: 118, props: ['seat'] },
    legcurl:    { f: [p({ ...PRONE, ...arms(90, 90) }), p({ ...PRONE, sh1: -165, sh2: -165, ...arms(90, 90) })], ms: 1800, anchor: 'hip', ay: 112, props: ['benchlong'] },
    pushdown:   { f: [p({ t: 174, ...arms(8, 150) }), p({ t: 174, ...arms(8, 4) })], ms: 1600, anchor: 'foot1', props: ['cableup'] },
    facepull:   { f: [p({ ...arms(95, 95), th1: 15, sh1: 0 }), p({ ...arms(-115, 150), th1: 15, sh1: 0 })], ms: 1800, anchor: 'foot2', props: ['cablefwdhigh'] },
    curl:       { f: [p(arms(4, 4)), p(arms(4, 160))], ms: 1600, anchor: 'foot1', props: ['db1'] },
    ohtricep:   { f: [p(arms(172, -20)), p(arms(176, 178))], ms: 1800, anchor: 'foot1', props: ['db1'] },
    lateral:    { f: [p(sym({ ua1: 15, fa1: 15 })), p(sym({ ua1: 88, fa1: 85 }))], ms: 1800, front: true, props: ['db2'] },
    benchpress: { f: [p({ t: -90, ...legs(90, 0), ...arms(180, 180) }), p({ t: -90, ...legs(90, 0), ...arms(25, 168) })], ms: 2000, anchor: 'hip', ay: 112, props: ['benchlong', 'plate'] },
    dbbench:    { f: [p({ t: -90, ...legs(90, 0), ...arms(180, 180) }), p({ t: -90, ...legs(90, 0), ...arms(25, 168) })], ms: 2000, anchor: 'hip', ay: 112, props: ['benchlong', 'db1'] },
    row:        { f: [p({ t: 108, ...legs(25, -15), ...arms(2, 2) }), p({ t: 108, ...legs(25, -15), ...arms(-65, 25) })], ms: 1700, anchor: 'foot1', props: ['plate'] },
    dbrow:      { f: [p({ t: 95, th1: 25, sh1: -10, th2: 25, sh2: -10, ua1: 2, fa1: 2, ua2: 0, fa2: 0 }), p({ t: 95, th1: 25, sh1: -10, th2: 25, sh2: -10, ua1: -70, fa1: 15, ua2: 0, fa2: 0 })], ms: 1700, anchor: 'foot1', props: ['db1'] },
    farmer:     { f: [p({ th1: 25, sh1: 5, th2: -20, sh2: -30, ...arms(3, 3) }), p({ th2: 25, sh2: 5, th1: -20, sh1: -30, ...arms(3, 3) })], ms: 1100, props: ['db1'] },
    bike:       { proc: 'bike', ms: 1000 },
    bikefast:   { proc: 'bike', ms: 560 },
    bikeclimb:  { proc: 'bikestand', ms: 1500 },
  };

  /* ---------- Peta gerakan → pola ---------- */
  const MAP = {
    'jalan-di-tempat': 'march', 'jumping-jack': 'jjack', 'putar-lengan': 'armcircle', 'putar-bahu': 'shoulderroll', 'putar-pinggul': 'hipcircle',
    'putar-pergelangan': 'calfraise', 'ayun-kaki-depan': 'legswing', 'ayun-kaki-samping': 'legswingside', 'putar-badan': 'twist', 'high-knees': 'highknees',
    'butt-kicks': 'buttkick', 'inchworm': 'inchworm', 'worlds-greatest': 'lunge', 'cat-cow': 'catcow', 'glute-bridge-aktivasi': 'bridge', 'squat-pemanasan': 'squat',
    'scap-pushup': 'plank', 'jalan-pelan': 'walk', 'stretch-hamstring': 'seatedfold', 'stretch-quad': 'quadstretch', 'stretch-betis': 'calfstretch',
    'childs-pose': 'childpose', 'cobra': 'cobra', 'pigeon': 'pigeon', 'stretch-dada': 'chestwall', 'stretch-trisep': 'tricepstretch', 'stretch-bahu': 'shoulderstretch',
    'butterfly': 'butterfly', 'hip-flexor': 'hipflexor', 'spinal-twist': 'spinaltwist', 'napas-dalam': 'breathe',
    'push-up': 'pushup', 'push-up-lutut': 'kneepush', 'push-up-incline': 'inclinepush', 'push-up-diamond': 'pushup', 'pike-push-up': 'pikepush', 'push-up-decline': 'pushup',
    'archer-push-up': 'pushup', 'squat': 'squat', 'jump-squat': 'jumpsquat', 'lunge': 'lunge', 'reverse-lunge': 'lunge', 'bulgarian-split-squat': 'split', 'glute-bridge': 'bridge',
    'single-leg-bridge': 'sbridge', 'wall-sit': 'wallsit', 'calf-raise': 'calfraise', 'plank': 'plank', 'side-plank': 'sideplank', 'mountain-climber': 'mclimber', 'burpee': 'burpee',
    'bicycle-crunch': 'bicycle', 'dead-bug': 'deadbug', 'bird-dog': 'birddog', 'superman': 'superman', 'leg-raise': 'legraise', 'russian-twist': 'russian', 'dips-kursi': 'benchdips',
    'skater-jump': 'skater', 'step-up': 'stepup', 'hollow-hold': 'hollow',
    'dead-hang': 'hang', 'scap-pull': 'scappull', 'australian-row': 'arow', 'pull-up': 'pullup', 'negative-pull-up': 'negpull', 'chin-up': 'pullup', 'dips': 'dips',
    'hanging-knee-raise': 'kneeraise', 'l-sit': 'lsit', 'pistol-squat': 'pistol', 'wall-handstand': 'handstand', 'muscle-up-negatif': 'muscleup',
    'lat-pulldown': 'pulldown', 'seated-row': 'seatedrow', 'leg-press': 'legpress', 'leg-extension': 'legext', 'leg-curl': 'legcurl', 'chest-press': 'chestpress',
    'shoulder-press-mesin': 'machpress', 'cable-fly': 'fly', 'triceps-pushdown': 'pushdown', 'face-pull': 'facepull', 'hip-abductor': 'legswingside',
    'back-squat': 'backsquat', 'deadlift': 'deadlift', 'rdl': 'hinge', 'bench-press': 'benchpress', 'ohp': 'press', 'barbell-row': 'row', 'db-bench': 'dbbench',
    'db-shoulder-press': 'dbpress', 'db-row': 'dbrow', 'goblet-squat': 'goblet', 'db-lunge': 'dblunge', 'bicep-curl': 'curl', 'hammer-curl': 'curl',
    'overhead-tricep': 'ohtricep', 'lateral-raise': 'lateral', 'hip-thrust': 'hipthrust', 'farmer-carry': 'farmer', 'kb-swing': 'kbswing',
    'jalan-cepat': 'walk', 'jogging': 'run', 'lari-tempo': 'run', 'lari-sprint': 'sprint', 'lari-stride': 'sprint', 'lari-santai': 'run', 'drill-a-skip': 'askip',
    'gowes-santai': 'bike', 'gowes-zona2': 'bike', 'gowes-keras': 'bikefast', 'gowes-tanjakan': 'bikeclimb', 'gowes-kadens': 'bikefast',
    'downward-dog': 'downdog', 'warrior-2': 'warrior', 'deep-squat-hold': 'deepsquat', 'hip-9090': 'hip9090', 'thoracic-rotation': 'openbook',
    'sun-salutation': 'sunsal', 'tree-pose': 'tree',
  };

  /* ---------- Kinematika ---------- */
  const DEPTH = [-3, -2.5]; // geser sisi tubuh yang jauh agar tetap terlihat
  function fk(q, front) {
    const hip = [0, 0];
    const neck = add(hip, vec(q.t, RIG.torso));
    const head = add(neck, vec(q.t + q.hd, RIG.neck + RIG.head));
    const right = vec(q.t - 90, 1);
    const s1 = front ? add(neck, right, 10) : neck, s2 = front ? add(neck, right, -10) : add(neck, DEPTH);
    const p1 = front ? add(hip, right, 6) : hip, p2 = front ? add(hip, right, -6) : add(hip, DEPTH);
    const e1 = add(s1, vec(q.ua1, RIG.ua)), w1 = add(e1, vec(q.fa1, RIG.fa));
    const e2 = add(s2, vec(q.ua2, RIG.ua)), w2 = add(e2, vec(q.fa2, RIG.fa));
    const k1 = add(p1, vec(q.th1, RIG.th)), f1 = add(k1, vec(q.sh1, RIG.sh));
    const k2 = add(p2, vec(q.th2, RIG.th)), f2 = add(k2, vec(q.sh2, RIG.sh));
    // telapak tangan (di ujung lengan bawah) & sepatu (tegak lurus tulang kering)
    const h1 = add(w1, vec(q.fa1, 3.5)), h2 = add(w2, vec(q.fa2, 3.5));
    const sole1 = add(f1, vec(q.sh1 + q.an1 * 0, 4.5)), sole2 = add(f2, vec(q.sh2, 4.5));
    const toe1 = add(f1, vec(q.sh1 + 90 + q.an1, 10)), toe2 = add(f2, vec(q.sh2 + 90 + q.an2, 10));
    const heel1 = add(f1, vec(q.sh1 + 90 + q.an1, -3)), heel2 = add(f2, vec(q.sh2 + 90 + q.an2, -3));
    const toeB1 = add(toe1, vec(q.sh1 + q.an1, 4.5)), toeB2 = add(toe2, vec(q.sh2 + q.an2, 4.5));
    const heelB1 = add(heel1, vec(q.sh1 + q.an1, 4.5)), heelB2 = add(heel2, vec(q.sh2 + q.an2, 4.5));
    const headTop = add(head, vec(q.t + q.hd, 9));
    return { hip, neck, head, headTop, s1, s2, p1, p2, e1, w1, e2, w2, h1, h2, k1, f1, k2, f2, sole1, sole2, toeB1, toeB2, heelB1, heelB2 };
  }
  function ik(hip, target, bendFwd = true) {
    const dx = target[0] - hip[0], dy = target[1] - hip[1];
    const L = Math.min(Math.hypot(dx, dy), RIG.th + RIG.sh - 0.01);
    const base = Math.atan2(dx, dy) / D;
    const a = Math.acos((RIG.th ** 2 + L ** 2 - RIG.sh ** 2) / (2 * RIG.th * L)) / D;
    const th = base + (bendFwd ? a : -a);
    const knee = add(hip, vec(th, RIG.th));
    const sh = Math.atan2(target[0] - knee[0], target[1] - knee[1]) / D;
    return { th, sh };
  }

  /* Pola prosedural: sepeda */
  function bikePose(u, stand) {
    const crank = [22, stand ? 38 : 44], r = 10, ang = u * 2 * Math.PI;
    const t1 = [crank[0] + Math.cos(ang) * r, crank[1] + Math.sin(ang) * r];
    const t2 = [crank[0] - Math.cos(ang) * r, crank[1] - Math.sin(ang) * r];
    const hip = stand ? [8 + Math.sin(ang) * 2, 0] : [0, 0];
    const l1 = ik(hip, t1), l2 = ik(hip, t2);
    return p({ t: stand ? 150 : 135, ua1: 110, fa1: 70, ua2: 110, fa2: 70, th1: l1.th, sh1: l1.sh, th2: l2.th, sh2: l2.sh, dx: hip[0], lift: stand ? 10 + Math.cos(ang * 2) * 1.5 : 0, _crank: crank });
  }

  const ease = x => 0.5 - 0.5 * Math.cos(Math.PI * x);
  function poseAt(pat, u) {
    if (pat.proc) return bikePose(u, pat.proc === 'bikestand');
    const f = pat.f, n = f.length;
    const w = pat.w ? [...pat.w, ...Array(n).fill(1)].slice(0, n) : Array(n).fill(1);
    const tot = w.reduce((a, b) => a + b, 0);
    let x = u * tot, i = 0;
    while (i < n - 1 && x > w[i]) { x -= w[i]; i++; }
    const a = f[i], b = f[(i + 1) % n], k = ease(Math.min(1, x / w[i]));
    const out = {};
    for (const key in BASE) out[key] = (a[key] ?? BASE[key]) + ((b[key] ?? BASE[key]) - (a[key] ?? BASE[key])) * k;
    return out;
  }

  /* ---------- Render (gaya blocky / voxel) ---------- */
  const f1 = n => n.toFixed(1);
  function frame(pat, u, vb) {
    const q = poseAt(pat, u);
    const P = fk(q, pat.front);
    const anchor = pat.anchor || (pat.proc ? 'hip' : 'ground');
    const ax = pat.ax ?? 100, ay = pat.ay ?? GROUND;
    const body = ['hip', 'neck', 'headTop', 'e1', 'w1', 'e2', 'w2', 'h1', 'h2', 'k1', 'k2', 'toeB1', 'toeB2', 'heelB1', 'heelB2'];
    let tx, ty;
    if (anchor === 'ground') { tx = ax - P.hip[0]; ty = GROUND - Math.max(...body.map(k => P[k][1]), P.head[1] + 9); }
    else if (anchor === 'hip') { tx = ax; ty = pat.proc ? 92 : ay; }
    else { const k = { foot1: 'sole1', foot2: 'sole2', hand1: 'h1' }[anchor]; tx = ax - P[k][0]; ty = ay - P[k][1]; }
    tx += q.dx; ty -= q.lift;
    if (pat.proc) tx = 92 + q.dx;
    for (const k in P) P[k] = [P[k][0] + tx, P[k][1] + ty];

    const pts = [];                        // titik untuk menghitung bingkai (auto-zoom)
    const mark = (...xy) => { for (let i = 0; i < xy.length; i += 2) pts.push([xy[i], xy[i + 1]]); };
    const L = (x1, y1, x2, y2, cls) => { mark(x1, y1, x2, y2); return `<line x1="${f1(x1)}" y1="${f1(y1)}" x2="${f1(x2)}" y2="${f1(y2)}" class="${cls}"/>`; };
    const Rc = (x, y, w, h, cls, rx = 2) => { w = Math.max(0, w); h = Math.max(0, h); mark(x, y, x + w, y + h); return `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" rx="${rx}" class="${cls}"/>`; };
    const C = (x, y, r, cls) => { mark(x - r, y - r, x + r, y + r); return `<circle cx="${f1(x)}" cy="${f1(y)}" r="${r}" class="${cls}"/>`; };
    const poly = (cs, cls) => { cs.forEach(c => mark(c[0], c[1])); return `<polygon points="${cs.map(c => f1(c[0]) + ',' + f1(c[1])).join(' ')}" class="${cls}"/>`; };
    // balok dari A ke B dengan lebar w (ujung sedikit memanjang)
    const block = (A, B, w, cls, ext = 1.5) => {
      const dx = B[0] - A[0], dy = B[1] - A[1], l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l, nx = -uy * w / 2, ny = ux * w / 2;
      const a = [A[0] - ux * ext, A[1] - uy * ext], b = [B[0] + ux * ext, B[1] + uy * ext];
      return poly([[a[0] + nx, a[1] + ny], [b[0] + nx, b[1] + ny], [b[0] - nx, b[1] - ny], [a[0] - nx, a[1] - ny]], cls);
    };
    // kotak berputar: pusat c, arah atas angle, ukuran w×h
    const box = (c, angle, w, h, cls, off = [0, 0]) => {
      const up = vec(angle, 1), rt = vec(angle - 90, 1);
      const cc = [c[0] + up[0] * off[1] + rt[0] * off[0], c[1] + up[1] * off[1] + rt[1] * off[0]];
      return poly([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [cc[0] + rt[0] * i * w / 2 + up[0] * j * h / 2, cc[1] + rt[1] * i * w / 2 + up[1] * j * h / 2]), cls);
    };

    /* ---- alat peraga ---- */
    let back = '', fore = '';
    (pat.proc ? [] : pat.props || []).forEach(pr => {
      const W = P.h1;
      if (pr === 'bar') back += L(W[0] - 38, W[1], W[0] + 38, W[1], 'prop thick') + L(W[0] - 38, W[1], W[0] - 38, GROUND, 'prop') + L(W[0] + 38, W[1], W[0] + 38, GROUND, 'prop');
      if (pr === 'pbars') back += L(W[0] - 28, W[1] + 2, W[0] + 28, W[1] + 2, 'prop thick') + L(W[0] - 22, W[1], W[0] - 22, GROUND, 'prop') + L(W[0] + 22, W[1], W[0] + 22, GROUND, 'prop');
      if (pr === 'wall') back += Rc(pat.wall, 20, 7, GROUND - 20, 'propfill', 1);
      if (pr === 'box') { const [x, h, w] = pat.box; back += Rc(x, GROUND - h, w, h, 'propfill', 3); }
      if (pr === 'bench') { const [x, y, w] = pat.bench; back += Rc(x, y, w, 6, 'propfill', 3) + L(x + 6, y, x + 6, GROUND, 'prop') + L(x + w - 6, y, x + w - 6, GROUND, 'prop'); }
      if (pr === 'benchlong') back += Rc(P.hip[0] - 50, P.hip[1] + 6, 80, 6, 'propfill', 3) + L(P.hip[0] - 40, P.hip[1] + 6, P.hip[0] - 40, GROUND, 'prop') + L(P.hip[0] + 20, P.hip[1] + 6, P.hip[0] + 20, GROUND, 'prop');
      if (pr === 'seat') back += Rc(P.hip[0] - 16, P.hip[1] + 6, 30, 6, 'propfill', 3) + L(P.hip[0], P.hip[1] + 6, P.hip[0], GROUND, 'prop') + L(P.hip[0] - 15, P.hip[1] + 4, P.hip[0] - 19, P.hip[1] - 44, 'prop thick');
      if (pr === 'recline') back += L(P.hip[0] + 6, P.hip[1] + 8, P.hip[0] - 34, P.hip[1] - 30, 'prop thick') + L(P.hip[0], P.hip[1] + 8, P.hip[0], GROUND, 'prop');
      if (pr === 'blocks') back += Rc(W[0] - 6, W[1] + 3, 12, GROUND - W[1] - 3, 'propfill', 2);
      if (pr === 'cableup') back += L(W[0], W[1], P.s1[0] + 6, P.neck[1] - 60, 'cable') + C(P.s1[0] + 6, P.neck[1] - 60, 4, 'propfill');
      if (pr === 'cablefwd') back += L(W[0], W[1], P.hip[0] + 95, W[1] + 6, 'cable') + Rc(P.hip[0] + 93, P.neck[1] - 30, 8, GROUND - P.neck[1] + 30, 'propfill', 1);
      if (pr === 'cablefwdhigh') back += L(W[0], W[1], P.hip[0] + 80, P.neck[1] - 4, 'cable') + Rc(P.hip[0] + 78, P.neck[1] - 30, 8, GROUND - P.neck[1] + 30, 'propfill', 1);
      if (pr === 'plate2') back += L(P.toeB1[0] - 6, P.toeB1[1] + 14, P.toeB1[0] + 8, P.toeB1[1] - 14, 'prop thick');
      if (pr === 'plate') fore += C(W[0], W[1], 11, 'plate') + C(W[0], W[1], 3, 'propfill');
      if (pr === 'db1') fore += box(P.h2, 0, 16, 7, 'weight far') + box(P.h1, 0, 16, 7, 'weight');
      if (pr === 'db2') fore += box(P.h1, 90, 16, 7, 'weight') + box(P.h2, 90, 16, 7, 'weight');
      if (pr === 'kb') fore += C(W[0], W[1] + 9, 8, 'weight') + `<path d="M${f1(W[0] - 5)} ${f1(W[1] + 3)} Q${f1(W[0])} ${f1(W[1] - 5)} ${f1(W[0] + 5)} ${f1(W[1] + 3)}" class="prop"/>`;
      if (pr === 'handle') fore += C(W[0], W[1], 4, 'weight');
      if (pr === 'handle2') fore += C(W[0], W[1], 4, 'weight') + C(P.h2[0], P.h2[1], 4, 'weight');
    });
    if (pat.proc) {
      const c = [92 + q._crank[0], 92 + q._crank[1]], rw = GROUND - 15;
      const rear = [50, rw], front = [152, rw], seat = [90, 98], bar = [140, 70];
      back += C(rear[0], rear[1], 16, 'wheel') + C(front[0], front[1], 16, 'wheel')
        + L(rear[0], rear[1], c[0], c[1], 'frame') + L(c[0], c[1], seat[0], seat[1], 'frame') + L(seat[0], seat[1], rear[0], rear[1], 'frame')
        + L(c[0], c[1], bar[0], bar[1] + 6, 'frame') + L(seat[0], seat[1], bar[0], bar[1] + 6, 'frame') + L(bar[0], bar[1], front[0], front[1], 'frame')
        + Rc(seat[0] - 10, seat[1] - 5, 18, 5, 'propfill', 2) + Rc(bar[0] - 2, bar[1] - 3, 12, 5, 'propfill', 2) + C(c[0], c[1], 5, 'propfill');
    }

    /* ---- figur ---- */
    const ta = q.t, ha = q.t + q.hd;
    const mid = (() => { const m = [(P.hip[0] + P.neck[0]) / 2, (P.hip[1] + P.neck[1]) / 2]; const r = vec(ta - 90, q.c * 1.6); return [m[0] + r[0], m[1] + r[1]]; })();
    const arm = (s, e, w, h, fa, far) => `<g class="${far ? 'far' : ''}">${block(s, e, 8, 'vx-shirt')}${block(e, w, 6.5, 'vx-skin')}${box(h, fa + 180, 7, 7.5, 'vx-skin hand')}</g>`;
    const leg = (pp, k, f, toeB, heelB, sh, an, far) => {
      const dir = vec(sh + 90 + an, 1), dn = vec(sh + an, 1);
      const heelT = [heelB[0] - dn[0] * 5, heelB[1] - dn[1] * 5], toeT = [toeB[0] - dn[0] * 5, toeB[1] - dn[1] * 5];
      return `<g class="${far ? 'far' : ''}">${block(pp, k, 10, 'vx-pants')}${block(k, f, 8.5, 'vx-pants')}${poly([heelT, toeT, toeB, heelB], 'vx-shoe')}</g>`;
    };
    const headSvg = () => {
      let h = box(P.head, ha, 17, 17, 'vx-skin head');
      if (pat.front) {
        h += box(P.head, ha, 17, 5, 'vx-hair', [0, 6]);
        h += box(P.head, ha, 2.6, 3.4, 'vx-eye', [-3.6, 0.5]) + box(P.head, ha, 2.6, 3.4, 'vx-eye', [3.6, 0.5]);
      } else {
        h += box(P.head, ha, 17, 5, 'vx-hair', [0, 6]) + box(P.head, ha, 5, 13, 'vx-hair', [-6, 2]);
        h += box(P.head, ha, 2.6, 3.6, 'vx-eye', [4.6, 0.8]) + box(P.head, ha, 2, 2, 'vx-mouth', [5.5, -4.5]);
      }
      return h;
    };
    const torso = block(P.hip, mid, 15, 'vx-shirt', 2) + block(mid, P.neck, 16, 'vx-shirt', 2) + block(P.hip, add(P.hip, vec(Math.atan2(mid[0] - P.hip[0], mid[1] - P.hip[1]) / D, 6)), 15.5, 'vx-pants', 2.5);
    const neck = block(P.neck, add(P.neck, vec(ha, 5)), 6, 'vx-skin', 0);
    let fig;
    if (pat.front) {
      fig = leg(P.p2, P.k2, P.f2, P.toeB2, P.heelB2, q.sh2, q.an2) + leg(P.p1, P.k1, P.f1, P.toeB1, P.heelB1, q.sh1, q.an1)
        + torso + neck + headSvg() + arm(P.s2, P.e2, P.w2, P.h2, q.fa2) + arm(P.s1, P.e1, P.w1, P.h1, q.fa1);
    } else {
      fig = arm(P.s2, P.e2, P.w2, P.h2, q.fa2, true) + leg(P.p2, P.k2, P.f2, P.toeB2, P.heelB2, q.sh2, q.an2, true)
        + torso + neck + headSvg() + leg(P.p1, P.k1, P.f1, P.toeB1, P.heelB1, q.sh1, q.an1) + arm(P.s1, P.e1, P.w1, P.h1, q.fa1);
    }
    const v = vb || [0, 0, 200, 160];
    const groundSvg = `<rect x="${v[0] - 5}" y="${GROUND + 1}" width="${v[2] + 10}" height="${v[1] + v[3] - GROUND + 5}" class="floor"/><line x1="${v[0] - 5}" y1="${GROUND + 1}" x2="${v[0] + v[2] + 5}" y2="${GROUND + 1}" class="ground"/>`;
    const mat = (pat.props || []).includes('mat') ? `<rect x="${v[0] + v[2] * 0.08}" y="${GROUND - 2}" width="${v[2] * 0.84}" height="4" rx="2" class="mat"/>` : '';
    return { svg: groundSvg + back + mat + fig + fore, pts };
  }

  /* Bingkai otomatis: gabungan semua frame agar gerakan tidak terpotong & tidak kekecilan */
  const VB = {};
  function viewBoxOf(name) {
    if (VB[name]) return VB[name];
    const pat = PAT[name];
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = GROUND + 4;
    for (let i = 0; i < 24; i++) frame(pat, i / 24).pts.forEach(([x, y]) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); });
    const pad = 9; x0 -= pad; y0 -= pad; x1 += pad; y1 += 6;
    let w = x1 - x0, h = y1 - y0;
    const R = 1.25; // rasio 200:160
    if (w / h > R) { const nh = w / R; y0 -= (nh - h) * 0.7; h = nh; } else { const nw = h * R; x0 -= (nw - w) / 2; w = nw; }
    if (w < 120) { const k = 120 / w; x0 -= (w * k - w) / 2; y0 -= (h * k - h) * 0.85; w *= k; h *= k; }
    return (VB[name] = [x0, y0, w, h]);
  }

  function nameOf(id) { return PAT[MAP[id]] ? MAP[id] : 'stand'; }

  /* ---------- API ---------- */
  const live = new Set();
  let raf = null, paused = false;
  function svg(id, { cls = '', animate = true, still = 0.5 } = {}) {
    const name = nameOf(id), vb = viewBoxOf(name);
    return `<svg class="fig ${cls}" viewBox="${vb.map(f1).join(' ')}" data-fig="${id}" ${animate ? 'data-anim="1"' : ''} role="img" aria-label="Animasi gerakan">${frame(PAT[name], still, vb).svg}</svg>`;
  }
  const last = new WeakMap();
  const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => { e.target._vis = e.isIntersecting; }), { rootMargin: '80px' }) : null;
  function loop(ts) {
    raf = null;
    live.forEach(el => {
      if (!el.isConnected) { live.delete(el); io?.unobserve(el); return; }
      if (paused && el.closest('.player')) return;
      if (io && el._vis === false) return;
      // figur kecil cukup ±30 fps agar ringan di HP
      if (el.classList.contains('mini') && ts - (last.get(el) || 0) < 33) return;
      last.set(el, ts);
      const name = nameOf(el.dataset.fig), pat = PAT[name];
      el.innerHTML = frame(pat, (ts % pat.ms) / pat.ms, viewBoxOf(name)).svg;
    });
    if (live.size) raf = requestAnimationFrame(loop);
  }
  function mount(root = document) {
    if (!root || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    root.querySelectorAll('svg.fig[data-anim]').forEach(el => { if (!live.has(el)) { live.add(el); io?.observe(el); } });
    if (live.size && !raf) raf = requestAnimationFrame(loop);
  }
  return { svg, mount, setPaused: v => { paused = v; }, PAT, MAP };
})();
