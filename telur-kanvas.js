// Telur Bayangan hidup, digambar di SATU kanvas (beranda, layar selesai modul, menetas).
// Kenapa: di HP kelas menengah (diukur di HP pemilik) versi DOM patah saat diketuk karena GPU harus menyusun puluhan lapisan
// bergerak sekaligus (16 bayangan x aura, mata, transformasi), padahal kodenya sudah ringan. Satu kanvas = satu lapisan.
// Tampilan dan gerak disalin dari aturan CSS versi DOM (index.html, "Telur Bayangan"): melayang (nsDrift), goyang per family
// (nsNF/nsNT/nsSJ/nsSP), mengintip, condong ke jari, membesar dan bergetar saat marah, aura merah, mata (kelopak + warna + cahaya),
// kedip, lirik, tanda seru, gelombang perisai, nebula berputar, arus bintang. Kaca, bingkai, kilau, retakan, dan guncangan telur tetap DOM.
// Butuh KARAKTER (karakter.js) dan, dari index.html lewat argumen D: NEST_ORD, NEST_SPOT, NEST_MAD, EYE_ST, eyeGlow, hexRgb, EASE_LID, bez, calm, theme
// (skrip utama index.html terbungkus satu blok, jadi isinya tidak terlihat sebagai global).
(function (G) {
  const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const LIN = t => t;
  // Easing dibuat saat telur pertama digambar (bez didefinisikan di index.html, dimuat setelah file ini).
  let EIO, FAM, E_PEEK, E_LEAN, E_SCALE, E_BAR, E_EASE, E_OUT;
  let NEST_ORD, NEST_SPOT, NEST_MAD, EYE_ST, eyeGlow, hexRgb, EASE_LID, bez, calm, theme;

  // Sampel keyframe ala CSS: stops [[offset, [nilai...]]], easing per segmen.
  const kf = (stops, p, ease) => { for (let i = 1; i < stops.length; i++) { const [o1, v1] = stops[i], [o0, v0] = stops[i - 1]; if (p <= o1 || i === stops.length - 1) { const q = ease(clamp((p - o0) / (o1 - o0 || 1), 0, 1)); return v0.map((v, j) => v + (v1[j] - v) * q); } } return stops[0][1]; };
  // Animasi CSS berulang: d = durasi, dl = jeda (boleh negatif), alt = bolak-balik.
  const phase = (t, d, dl, alt) => { const L = (t - dl) / d, it = Math.floor(L); let f = L - it; if (alt && (it & 1)) f = 1 - f; return f; };
  const DRIFT = [[0, [0, 0, -5]], [.33, [9, -12, 4]], [.66, [-7, -4, -2]], [1, [4, 10, 6]]];
  const famDef = () => ({
    NF: {d: 3.6, e: EIO, s: [[0, [0, -2]], [.5, [-9, 2]], [1, [0, -2]]]},
    NT: {d: 3.2, e: EIO, s: [[0, [0]], [.25, [-6]], [.6, [5]], [1, [0]]]},
    SJ: {d: 3.4, e: EIO, s: [[0, [1, 1]], [.5, [1.05, .96]], [1, [1, 1]]]},
    SP: {d: 1.3, e: bez(.3, 0, .4, 1), s: [[0, [0, 1.05, .95]], [.5, [-14, .97, 1.03]], [1, [0, 1.05, .95]]]}
  });
  const prep = D => { if (EIO) return; ({NEST_ORD, NEST_SPOT, NEST_MAD, EYE_ST, eyeGlow, hexRgb, EASE_LID, bez, calm, theme} = D);
    EIO = bez(.42, 0, .58, 1); FAM = famDef(); E_PEEK = bez(.4, 0, .3, 1); E_LEAN = bez(.3, 1.5, .5, 1); E_SCALE = bez(.3, 1.6, .5, 1); E_BAR = bez(.15, .7, .3, 1); E_EASE = bez(.25, .1, .25, 1); E_OUT = bez(0, 0, .58, 1); };
  const SHIV = [[0, [0, 0]], [.25, [1.5, -1]], [.5, [-1.5, .5]], [.75, [1, 1]], [1, [0, 0]]];
  // Tween sederhana: nilai berubah dari a ke b mulai t0 selama dur detik.
  const tw = (a, b, t0, dur, ease) => ({a, b, t0, dur, ease});
  const twv = (T, t) => { if (!T) return 0; const q = T.dur ? clamp((t - T.t0) / T.dur, 0, 1) : 1; return T.a + (T.b - T.a) * T.ease(q); };
  const img = src => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });

  // Gambar statis yang dipakai ulang (dibuat sekali per ukuran): nebula, ubin bintang, gelombang perisai.
  function nebula(S) { const c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d');
    [[.30, .30, .30, .26, '185,166,255', .30], [.72, .62, .28, .24, '127,214,198', .20], [.40, .85, .30, .24, '255,184,160', .22]].forEach(([cx, cy, rx, ry, rgb, a]) => {
      x.save(); x.translate(cx * S, cy * S); x.scale(rx, ry); const g = x.createRadialGradient(0, 0, 0, 0, 0, S); g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(.7, `rgba(${rgb},0)`); x.fillStyle = g; x.beginPath(); x.arc(0, 0, S, 0, TAU); x.fill(); x.restore(); });
    return c; }
  const STARS = [[1.4, 12, 8], [1, 33, 21], [1.6, 58, 13], [1, 81, 30], [1.2, 22, 41], [1.5, 70, 46], [1, 45, 36], [1.3, 90, 9]];
  function starTile(w, h, dpr, col) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * dpr)); c.height = Math.max(1, Math.round(h * dpr)); const x = c.getContext('2d'); x.scale(dpr, dpr);
    // radial-gradient(Rpx Rpx at X% Y%, warna, transparent) di ubin setinggi telur (background-size 100% 50% dari lapisan 200%)
    STARS.forEach(([r, px, py]) => { const X = w * px / 100, Y = h * py / 100, g = x.createRadialGradient(X, Y, 0, X, Y, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(X - r, Y - r, r * 2, r * 2); });
    return c; }
  function barSprite(hot) { const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), col = hot ? 'rgba(255,80,60,.6)' : 'rgba(255,236,200,.55)';
    // repeating-conic-gradient(transparan 0 9deg, warna 9deg 11deg) + mask radial (35% bening → 60% penuh → 100% bening)
    x.fillStyle = col; for (let a = 0; a < 360; a += 11) { const a0 = (a + 9 - 90) * Math.PI / 180, a1 = (a + 11 - 90) * Math.PI / 180; x.beginPath(); x.moveTo(S / 2, S / 2); x.arc(S / 2, S / 2, S, a0, a1); x.closePath(); x.fill(); }
    x.globalCompositeOperation = 'destination-in'; const g = x.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2); g.addColorStop(.35, 'rgba(0,0,0,0)'); g.addColorStop(.6, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, S, S);
    return c; }
  let BAR = null;
  const radial = (rgb, stop) => { const S = 128, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), g = x.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    g.addColorStop(0, `rgba(${rgb},1)`); g.addColorStop(stop, `rgba(${rgb},0)`); x.fillStyle = g; x.fillRect(0, 0, S, S); return c; };
  let RAD = null;

  // n: elemen .nest.cv. o: {cap, tap:false}. Mengembalikan api {anger, aim, eyeTo, setP, info}.
  function nestCanvas(n, o = {}, D) {
    prep(D);
    const egg = n.querySelector('.ns-egg'), cv = n.querySelector('canvas.ns-cv'), x = cv.getContext('2d'), litT = n.dataset.lit || '';
    const T0 = performance.now() / 1000;
    const chs = NEST_ORD.map((t, i) => { const [px, py, fr] = NEST_SPOT[i], f = KARAKTER.fam(t);
      return {t, i, f, px: px / 100, py: py / 100, front: !!fr, lit: litT === t, d: 6 + (i * 7) % 5, dl: -((i * 1.7) % 7), spr: null, B: null, peek: null, lean: null, blink: null, qm: null}; });
    // gambar: siluet hitam (atau berwarna untuk bayangan yang menyala), diubah ke bitmap sekali; mata dari eyeGlow + EYE_ST
    let W = 0, H = 0, dpr = 1, neb = null, tile = null, tileCol = '', p = +(n.dataset.p || 0), running = false, raf = 0, visible = true;
    let mood = 0, coolT = 0, capT = 0, capBase = null, pt = null;
    const look = {x: tw(0, 0, 0, 0, LIN), y: tw(0, 0, 0, 0, LIN)}, lookT = {}, st = {scale: tw(1, 1, 0, 0, LIN), aura: tw(0, 0, 0, 0, LIN), red: tw(0, 0, 0, 0, LIN)};
    let eyeS = {k0: 0, k1: 0, t0: 0}, ripples = [];
    const size = () => { const r = egg.getBoundingClientRect(); if (r.width < 10) return false; W = r.width; H = r.height; dpr = Math.min(window.devicePixelRatio || 1, 3);
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); chs.forEach(c => { c.es = null; }); return true; };
    const loadSprites = () => chs.forEach(c => { img(KARAKTER.sil(c.t, {lit: c.lit})).then(im => { if (!im) return; const cw = W * (c.front ? .25 : .19), s = Math.max(2, Math.round(cw * dpr * 2));
      const b = document.createElement('canvas'); b.width = s; b.height = Math.round(s * 280 / 260); b.getContext('2d').drawImage(im, 0, 0, b.width, b.height); c.spr = b; if (!running) draw(performance.now() / 1000); }); });
    chs.forEach(c => { if (!c.lit) { c.E = KARAKTER.eyes(c.t); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; c.E.forEach(([ex, ey, rx, ry]) => { x0 = Math.min(x0, ex - rx * 3); x1 = Math.max(x1, ex + rx * 3); y0 = Math.min(y0, ey - ry * 3); y1 = Math.max(y1, ey + ry * 3); }); c.B = {x0, y0, w: x1 - x0, h: y1 - y0}; } });

    // ---- satu frame ----
    function draw(now) {
      const t = now - T0; x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H);
      const motion = !calm();
      // latar (nebula, arus bintang, cahaya inti, semburat merah) tetap lapisan DOM di bawah kanvas: murah karena digerakkan GPU
      const EF = eyeFrame(t);
      // bayangan: belakang dulu, lalu depan, yang menyala, lalu yang sedang mengintip paling depan
      const order = chs.slice().sort((a, b) => ((a.peekZ ? 3 : a.lit ? 2 : a.front ? 1 : 0) - (b.peekZ ? 3 : b.lit ? 2 : b.front ? 1 : 0)));
      const sc = twv(st.scale, t) || 1, aura = twv(st.aura, t), shiver = mood >= 3 && motion;
      for (const c of order) {
        if (!c.spr) continue; const cw = W * (c.front ? .25 : .19), chh = cw * 280 / 260;
        x.save(); x.globalAlpha = c.front || c.lit ? 1 : .85;
        x.translate(W * c.px - cw / 2, H * c.py - (c.front ? .14 : .105) * W);
        // melayang (nsDrift, bolak-balik, ease-in-out per segmen) di sekitar pusat kotak
        if (motion) { const [dx, dy, r] = kf(DRIFT, phase(t, c.d, c.dl, true), EIO); x.translate(cw / 2, chh / 2); x.translate(dx / 100 * cw, dy / 100 * chh); x.rotate(r * Math.PI / 180); x.translate(-cw / 2, -chh / 2); }
        // mengintip dan condong (translate + skala di sekitar pusat)
        let px = 0, py = 0, ps = 1;
        if (c.peek) { const q = clamp((t - c.peek.t0) / 3.6, 0, 1), e = E_PEEK(q); if (q >= 1) { c.peek = null; c.peekZ = false; } else { const k = kf([[0, [0, 0, 1]], [.3, [1, 1, 1.9]], [.75, [1, 1, 1.95]], [1, [0, 0, 1]]], e, LIN); px += k[0] * c.peek.tx; py += k[1] * c.peek.ty; ps = k[2]; } }
        if (c.lean) { const q = clamp((t - c.lean.t0) / .52, 0, 1); if (t >= c.lean.t0) { const e = E_LEAN(q), k = kf([[0, [0]], [.3, [1]], [1, [0]]], e, LIN)[0]; px += k * c.lean.dx; py += k * c.lean.dy; } if (q >= 1) c.lean = null; }
        if (px || py || ps !== 1) { x.translate(cw / 2 + px, chh / 2 + py); x.scale(ps, ps); x.translate(-cw / 2, -chh / 2); }
        // badan: skala marah + goyang family (atau getar saat sangat marah), titik tumpu 50% 93%
        const ox = cw * .5, oy = chh * .93; x.translate(ox, oy); if (!c.lit) x.scale(sc, sc);
        if (motion) { if (shiver && !c.lit) { const [sx, sy] = kf(SHIV, phase(t, .11, 0, false), LIN); x.translate(sx / 100 * cw, sy / 100 * chh); }
          else { const F = FAM[c.f], v = kf(F.s, phase(t, F.d, 0, false), F.e);
            if (c.f === 'NF') { x.translate(0, v[0] / 100 * chh); x.rotate(v[1] * Math.PI / 180); } else if (c.f === 'NT') x.rotate(v[0] * Math.PI / 180);
            else if (c.f === 'SJ') x.scale(v[0], v[1]); else { x.translate(0, v[0] / 100 * chh); x.scale(v[1], v[2]); } } }
        x.translate(-ox, -oy);
        // aura merah di belakang badan (inset 4% 2% -2%)
        if (!c.lit && aura > .01) { const pa = x.globalAlpha; x.globalAlpha = pa * aura * .8 * .85; x.drawImage(RAD.aura, cw * .02, chh * .04, cw * .96, chh * .98); x.globalAlpha = pa; }
        x.drawImage(c.spr, 0, 0, cw, chh);
        // mata (koordinat viewBox -30 -30 260 280), lirik = geser kotak, kedip = skala vertikal di garis mata
        if (!c.lit && c.E) { const lx = twv(lookT[c.i] && lookT[c.i].x, t), ly = twv(lookT[c.i] && lookT[c.i].y, t);
          x.save(); x.translate(lx / 100 * cw, ly / 100 * chh); x.scale(cw / 260, chh / 280); x.translate(30, 30);
          let b = 1; if (c.blink) { const q = clamp((t - c.blink) / .17, 0, 1); b = kf([[0, [1]], [.5, [.08]], [1, [1]]], q, EIO)[0]; if (q >= 1) c.blink = 0; }
          const ey0 = c.E[0][1]; if (b !== 1) { x.translate(0, ey0); x.scale(1, b); x.translate(0, -ey0); }
          if (EF.k != null) { const sp = eyeSpr(c, EF.k); x.drawImage(sp, c.B.x0, c.B.y0, c.B.w, c.B.h); } else eyePair(c.E, EF); x.restore(); }
        // tanda seru
        if (c.qm) { const q = clamp((t - c.qm.t0) / .9, 0, 1); if (t >= c.qm.t0 && q < 1) { const k = kf([[0, [0, 6]], [.3, [1, -4]], [.7, [1, -6.9]], [1, [0, -10]]], q, LIN);
            x.save(); x.globalAlpha = k[0]; x.font = `800 ${clamp(innerWidth * .036, 12, 20)}px Manrope, system-ui, sans-serif`; x.textAlign = 'center'; x.fillStyle = '#ffcf7a'; x.shadowColor = 'rgba(255,170,80,.9)'; x.shadowBlur = 10;
            x.fillText(c.qm.s, cw / 2, -.14 * chh + k[1] + 16); x.restore(); } else if (q >= 1) c.qm = null; }
        x.restore();
      }
      // gelombang perisai dari titik ketuk
      ripples = ripples.filter(r => { const q = clamp((t - r.t0) / r.dur, 0, 1), e = E_BAR(q); if (q >= 1) return false; const s = 24 * (.3 + (r.max - .3) * e);
        x.globalAlpha = 1 - e; x.drawImage(r.hot ? BAR[1] : BAR[0], r.x - s / 2, r.y - s / 2, s, s); x.globalAlpha = 1; return true; });
    }
    // Keadaan mata untuk frame ini (sama untuk semua bayangan): k = keadaan diam (pakai gambar siap pakai), atau nilai transisi.
    function eyeFrame(t) { const q = eyeS.dur ? clamp((t - eyeS.t0) / eyeS.dur, 0, 1) : 1; if (q >= 1) return {k: eyeS.k1};
      const e = EASE_LID(q), cq = q < .5 ? 2 * q * q : 1 - 2 * (1 - q) * (1 - q), A = EYE_ST[eyeS.k0], B = EYE_ST[eyeS.k1], ca = eyeS.ca || hexRgb(A[0]), cb = hexRgb(B[0]), l0 = eyeS.ld0 ?? A[1], r0 = eyeS.lr0 ?? A[2];
      return {k: null, k0: eyeS.k0, k1: eyeS.k1, q, ld: l0 + (B[1] - l0) * e, lr: r0 + (B[2] - r0) * e, cc: ca.map((v, i) => Math.round(v + (cb[i] - v) * cq))}; }
    // sepasang mata (koordinat viewBox): cahaya (campuran keadaan k0 → k1) + inti elips + kelopak, sama dengan eyeDraw
    function eyePair(E, F, X) { const g = X || x, Gl = eyeGlow();
      E.forEach(([ex, ey, rx, ry], j) => { const sd = j ? 'r' : 'l';
        for (const [k, a] of [[F.k0, 1 - F.q], [F.k1, F.q]]) if (a > .01) { const pa = g.globalAlpha; g.globalAlpha = pa * a; g.drawImage(Gl[k + sd], ex - rx * 3, ey - ry * 3, rx * 6, ry * 6); g.globalAlpha = pa; }
        g.save(); g.beginPath(); g.ellipse(ex, ey, rx, ry, 0, 0, TAU); g.clip(); g.fillStyle = `rgb(${F.cc.join(',')})`; g.fillRect(ex - rx, ey - ry, rx * 2, ry * 2);
        g.translate(ex, ey - ry * .6 + ry * 2 * F.ld / 100); g.rotate((j ? -1 : 1) * F.lr * Math.PI / 180); g.fillStyle = '#05040b'; g.fillRect(-rx * 1.8, -ry * 2, rx * 3.6, ry * 2); g.restore(); }); }
    // gambar mata siap pakai: satu per bayangan per keadaan, resolusi 2x (cukup untuk intip 1,9x)
    function eyeSpr(c, k) { c.es = c.es || {}; if (c.es[k]) return c.es[k]; const B = c.B, cw = W * (c.front ? .25 : .19), sc = cw / 260 * dpr * 2, cvs = document.createElement('canvas');
      cvs.width = Math.max(2, Math.round(B.w * sc)); cvs.height = Math.max(2, Math.round(B.h * sc)); const g = cvs.getContext('2d'); g.scale(cvs.width / B.w, cvs.height / B.h); g.translate(-B.x0, -B.y0);
      const A = EYE_ST[k]; eyePair(c.E, {k0: k, k1: k, q: 1, ld: A[1], lr: A[2], cc: hexRgb(A[0])}, g); return (c.es[k] = cvs); }
    // keadaan mata saat ini (untuk transisi yang dimulai di tengah transisi lain)
    const eyeNow = t => { const q = eyeS.dur ? clamp((t - eyeS.t0) / eyeS.dur, 0, 1) : 1, e = EASE_LID(q), cq = q < .5 ? 2 * q * q : 1 - 2 * (1 - q) * (1 - q), A = EYE_ST[eyeS.k0], B = EYE_ST[eyeS.k1], ca = eyeS.ca || hexRgb(A[0]), cb = hexRgb(B[0]);
      return {ld: (eyeS.ld0 ?? A[1]) + (B[1] - (eyeS.ld0 ?? A[1])) * e, lr: (eyeS.lr0 ?? A[2]) + (B[2] - (eyeS.lr0 ?? A[2])) * e, c: ca.map((v, i) => v + (cb[i] - v) * cq), k: q > .5 ? eyeS.k1 : eyeS.k0}; };
    const eyeTo = k => { const t = performance.now() / 1000 - T0, s = eyeNow(t); eyeS = {k0: s.k, k1: k, t0: t, dur: calm() ? 0 : .25, ld0: s.ld, lr0: s.lr, ca: s.c}; kick(); };

    // ---- putaran gambar: hanya saat terlihat ----
    const alive = () => n.isConnected;
    const idle = () => !document.hidden && visible && !document.body.classList.contains('ung-open') && !document.body.classList.contains('vid-open');
    const loop = now => { raf = 0; if (!alive()) { running = false; return; } if (!idle() || calm()) { running = false; draw(now / 1000); return; } draw(now / 1000); raf = requestAnimationFrame(loop); };
    const kick = () => { if (running || !alive()) return; running = true; raf = requestAnimationFrame(loop); };
    if ('IntersectionObserver' in window) new IntersectionObserver(es => es.forEach(e => { visible = e.isIntersecting; if (visible) kick(); })).observe(n);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) kick(); });
    new MutationObserver(() => kick()).observe(document.body, {attributes: true, attributeFilter: ['class']});
    if ('ResizeObserver' in window) new ResizeObserver(() => { if (alive() && size()) { if (!chs[0].spr && W) loadSprites(); kick(); } }).observe(egg);
    if (size()) loadSprites(); else { const iv = setInterval(() => { if (!alive()) return clearInterval(iv); if (size()) { clearInterval(iv); loadSprites(); kick(); } }, 400); }
    if (!BAR) BAR = [barSprite(false), barSprite(true)];
    if (!RAD) RAD = {core: radial('255,226,160', .7), red: radial('255,40,30', .75), aura: radial('255,40,30', 1)};
    kick();

    // ---- perilaku (sama dengan versi DOM) ----
    const now = () => performance.now() / 1000 - T0, act = () => chs.filter(c => !c.lit);
    const ctr = c => [W * c.px, H * c.py];
    const aim = (cx, cy) => { pt = cx == null ? null : [cx, cy]; const r = egg.getBoundingClientRect(), t = now();
      act().forEach(c => { let ex = 0, ey = 0; if (pt) { const [ax, ay] = ctr(c), dx = pt[0] - (r.left + ax), dy = pt[1] - (r.top + ay), L = Math.hypot(dx, dy) || 1; ex = dx / L * 4.5 / 260 * 100; ey = dy / L * 3 / 280 * 100; }
        const o = lookT[c.i], cx0 = twv(o && o.x, t), cy0 = twv(o && o.y, t); lookT[c.i] = {x: tw(cx0, ex, t, calm() ? 0 : .25, E_OUT), y: tw(cy0, ey, t, calm() ? 0 : .25, E_OUT)}; }); kick(); };
    n.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') aim(e.clientX, e.clientY); });
    n.addEventListener('pointerleave', () => setTimeout(() => { if (!mood) aim(null); }, 600));
    const blink = c => { if (!alive()) return; if (idle() && mood < 3 && !calm()) { c.blink = now(); kick(); } setTimeout(() => blink(c), 1800 + Math.random() * 5200); };
    act().forEach(c => setTimeout(() => blink(c), Math.random() * 4000));
    const peek = () => { if (!alive()) return; const a = act(); if (idle() && !mood && a.length && !calm()) { const c = a[(Math.random() * a.length) | 0], [ax, ay] = ctr(c);
        c.peek = {t0: now(), tx: (W / 2 - ax) * .6, ty: (H / 2 - ay) * .6}; c.peekZ = true; setTimeout(() => blink(c), 1300); kick(); }
      setTimeout(peek, 5000 + Math.random() * 4000); };
    setTimeout(peek, 2500);
    const say = s => { const c = o.cap; if (!c) return; if (capBase == null) capBase = c.innerHTML; c.innerHTML = s; clearTimeout(capT); capT = setTimeout(() => { if (capBase != null) { c.innerHTML = capBase; capBase = null; } }, 2600); };
    const setMood = m => { const t = now(), D = calm() ? 0 : 1; mood = m; n.classList.remove('m1', 'm2', 'm3'); if (m) n.classList.add('m' + m); eyeTo(m);
      st.scale = tw(twv(st.scale, t) || 1, m >= 3 ? 1.12 : m === 2 ? 1.06 : 1, t, .25 * D, E_SCALE); st.aura = tw(twv(st.aura, t), m >= 3 ? 1 : 0, t, .3 * D, E_EASE); st.red = tw(twv(st.red, t), m >= 3 ? 1 : 0, t, .35 * D, E_EASE); kick(); };
    const anger = (cx, cy, lv) => { if (!alive()) return; const r = egg.getBoundingClientRect(), t = now(); setMood(Math.min(3, lv || mood + 1)); aim(cx, cy); clearTimeout(coolT);
      coolT = setTimeout(() => { setMood(0); aim(null); }, 2600); if (calm()) return;
      const bx = cx - r.left, by = cy - r.top; ripples.push({x: bx, y: by, t0: t, dur: mood > 2 ? .75 : .6, hot: mood > 1, max: r.width / (mood > 2 ? 9 : 14)});
      egg.animate(mood > 2 ? [0, -3, 3, -2.5, 2.5, -1.5, 1, 0].map(d => ({transform: `rotate(${d}deg) translateX(${d * .6}px)`})) : [{transform: 'rotate(0)'}, {transform: 'rotate(-2.5deg) scale(1.015)'}, {transform: 'rotate(1.5deg)'}, {transform: 'rotate(0)'}], {duration: mood > 2 ? 560 : 420, easing: 'ease-out'});
      const near = []; act().forEach(c => { const [ax, ay] = ctr(c), dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1, f = r.width * (.025 + .025 * mood); near.push([L, c]); c.lean = {t0: t + L * .35 / 1000, dx: dx / L * f, dy: dy / L * f}; });
      if (mood > 1) near.sort((a, b) => a[0] - b[0]).slice(0, mood).forEach(([L, c]) => { c.qm = {t0: t + (L * .35 + 40) / 1000, s: mood > 2 ? '!!' : '!'}; });
      say(NEST_MAD[mood - 1]); kick(); };
    if (o.tap !== false) { const hit = e => { const b = egg.getBoundingClientRect(); anger(e.clientX || b.left + b.width / 2, e.clientY || b.top + b.height / 2); }; n.addEventListener('click', hit);
      n.tabIndex = 0; n.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); hit({}); } }); }
    const setP = v => { p = clamp(+v || 0, 0, 1); kick(); };
    return {anger, aim, eyeTo, setP, info: () => ({count: chs.length, fams: new Set(chs.map(c => c.f)).size, lit: litT || null, eyes: act().reduce((s, c) => s + (c.E ? c.E.length : 0), 0), mood, sprites: chs.filter(c => c.spr).length})};
  }
  G.nestCanvas = nestCanvas;
})(window);
