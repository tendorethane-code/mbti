// Video momen terungkap untuk Story (720x1280, 9:16, ±14,5 detik).
// Versi ringkas animasi terungkap di layar: telur bayangan bergetar dan pecah, 16 kotak siluet disaring sesuai urutan kecocokan
// (R.fits, yang paling tidak cocok keluar duluan, sama seperti di layar), duel dua terakhir, karakter keluar, empat huruf, family.
// Digambar di canvas oleh frame(t) yang deterministik (waktu sama = gambar sama), lalu direkam MediaRecorder bersama musik rekaman yang sama.
// Butuh: KARAKTER (karakter.js), TYPE_PAL (core.js), FAM, famOf, AX (core.js/data.js).
(function (G) {
  const W = 720, H = 1280, DUR = 14.5, FPS = 30;
  const MAP = ['INTJ', 'INTP', 'ENTJ', 'ENTP', 'INFJ', 'INFP', 'ENFJ', 'ENFP', 'ISTJ', 'ISFJ', 'ESTJ', 'ESFJ', 'ISTP', 'ISFP', 'ESTP', 'ESFP'], AXS = ['EI', 'SN', 'TF', 'JP'];
  const SPOT = [[40, 19], [61, 21], [27, 35], [50, 33], [72, 36], [19, 52], [40, 50], [61, 52], [81, 51], [22, 68], [42, 67], [62, 69], [80, 67], [33, 83], [52, 84], [69, 82]];
  const ORD = ['INFP', 'ESTJ', 'ENTP', 'ISFP', 'INTJ', 'ESFJ', 'ENFP', 'ISTP', 'ISTJ', 'ENFJ', 'ESTP', 'INTP', 'ISFJ', 'ESFP', 'INFJ', 'ENTJ'];
  const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), seg = (t, a, b) => cl((t - a) / (b - a));
  const eOut = t => 1 - Math.pow(1 - t, 3), eIn = t => t * t * t, eBack = t => { const c = 1.7; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
  const lerp = (a, b, k) => a + (b - a) * k;
  const rng = seed => { let s = seed % 2147483647 || 7; return () => (s = s * 16807 % 2147483647) / 2147483647; };
  const rgba = (h, a) => { const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`; };
  const img = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
  const svgURI = s => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);

  // Jadwal: kapan tiap tipe keluar. r = peringkat kecocokan (0 = paling cocok).
  const KILL = [[15, 2.6], [14, 2.75], [13, 2.9], [12, 3.05], [11, 3.2], [10, 3.8], [9, 3.95], [8, 4.1], [7, 4.25], [6, 4.8], [5, 5.05], [4, 5.9], [3, 6.5]];
  const CAPS = [[.2, 'Siapa yang ada di dalam?'], [2.3, 'Menyaring yang paling jauh dari jawabanmu…'], [3.55, 'Makin dekat…'], [4.55, 'Tersisa 5 yang mirip…'], [5.3, 'Siapa yang keluar?'], [5.95, 'Satu lagi…'], [6.7, 'Tinggal 3'], [7.45, null], [9.55, '']];

  // Siapkan semua gambar dan jadwal untuk satu hasil. o: {type, fits, name, site}
  async function prepare(o) {
    const t = o.type, fits = o.fits.slice();
    if (fits[0].t !== t) { const i = fits.findIndex(f => f.t === t); if (i > 0) fits.unshift(fits.splice(i, 1)[0]); }
    const rank = {}; fits.forEach((f, i) => rank[f.t] = i);
    // SVG digambar dengan ukuran intrinsik 3x supaya tetap tajam di video 1080x1920.
    // siluet digambar di kanvas pada resolusi penuh (filter SVG di dalam gambar digambar buram oleh WebKit/iPad)
    const sil = {}; await Promise.all(MAP.map(async m => { sil[m] = await KARAKTER.silCanvas(m, {eyes: true}, 780); }));
    const lit = await KARAKTER.silCanvas(t, {lit: true}, 780), chr = await img(svgURI(KARAKTER.svg(t).replace('<svg ', '<svg width="800" height="880" ')));
    const P = TYPE_PAL[t] || ['#ffe08a', '#ffffff'];
    const kill = {}; KILL.forEach(([r, k]) => { if (fits[r]) kill[fits[r].t] = k; });
    const seed = [...t].reduce((a, c) => a * 31 + c.charCodeAt(0), 7), R = rng(seed);
    const stars = Array.from({length: 70}, () => [R() * W, R() * H, .6 + R() * 1.6, R() * 6.28]);
    const conf = Array.from({length: 46}, () => [-Math.PI / 2 + (R() - .5) * 2.6, .45 + R() * .5, R() * 6.28, R() * 2 - 1, (R() * 5) | 0]);
    // sorotan meloncat sebelum dua penyaringan tunggal (urutan acak tapi tetap: pakai benih dari tipe)
    const hop = (r, n) => { const alive = fits.slice(0, r + 1).map(f => f.t), out = []; let prev = null; for (let i = 0; i < n; i++) { let c; do { c = alive[(R() * alive.length) | 0]; } while (c === prev || (i === n - 1 && c === fits[r].t)); out.push(c); prev = c; } out.push(fits[r].t); return out; };
    const tight = fits[0].v - fits[1].v < 2;
    return {t, fits, rank, sil, lit, chr, P, kill, stars, conf, hops: [hop(4, 5), hop(3, 6)], tight, name: o.name || '', site: o.site || '',
      fam: FAM[famOf(t)], words: [...t].map((L, i) => { const x = AX[AXS[i]]; return x[L === x[0] ? 2 : 3]; })};
  }

  function rr(x, X, Y, w, h, r) { x.beginPath(); if (x.roundRect) x.roundRect(X, Y, w, h, r); else x.rect(X, Y, w, h); }
  function eggPath(x, cx, top, w, h) { const yj = top + h * .62; x.beginPath(); x.moveTo(cx - w / 2, yj); x.ellipse(cx, yj, w / 2, h * .62, 0, Math.PI, 2 * Math.PI); x.ellipse(cx, yj, w / 2, h * .38, 0, 0, Math.PI); x.closePath(); }
  const F = (w, z) => `${w} ${z}px Manrope, system-ui, sans-serif`;
  function text(x, s, X, Y, font, col, al = 'center', sp = 0) { x.font = font; x.fillStyle = col; x.textAlign = al; x.textBaseline = 'alphabetic'; if (sp && 'letterSpacing' in x) x.letterSpacing = sp + 'px'; x.fillText(s, X, Y); if ('letterSpacing' in x) x.letterSpacing = '0px'; }

  // Satu frame pada waktu t (detik).
  // Skala keluaran (mis. 1,5 untuk 1080x1920) diatur pemanggil lewat setTransform; blur bayangan ikut skala itu.
  function frame(x, S, t) {
    const k = x.getTransform ? x.getTransform().a : 1;
    const cx = W / 2, cy = H * .47, ts = W * .19, g = ts * 1.17;
    // latar: langit malam bertabur bintang + semburat warna tipe yang menguat di akhir
    const bg = x.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#0b0816'); bg.addColorStop(.55, '#151029'); bg.addColorStop(1, '#0a0713'); x.fillStyle = bg; x.fillRect(0, 0, W, H);
    { const a = .25 + .35 * seg(t, 9.6, 10.6), rg = x.createRadialGradient(cx, cy, 0, cx, cy, W * .9); rg.addColorStop(0, rgba(S.P[0], a)); rg.addColorStop(1, rgba(S.P[0], 0)); x.fillStyle = rg; x.fillRect(0, 0, W, H); }
    S.stars.forEach(([sx, sy, r, ph]) => { x.fillStyle = `rgba(255,255,255,${(.35 + .35 * Math.sin(t * 2.2 + ph)).toFixed(2)})`; x.beginPath(); x.arc(sx, sy, r, 0, 6.29); x.fill(); });
    // sinar berputar setelah karakter keluar
    if (t > 9.9) { const a = seg(t, 9.9, 10.8) * .5; x.save(); x.translate(cx, H * .36); x.rotate(t * .25); for (let i = 0; i < 14; i++) { x.rotate(Math.PI * 2 / 14); const lg = x.createLinearGradient(0, 0, 0, -H * .7); lg.addColorStop(0, `rgba(255,236,190,${a})`); lg.addColorStop(1, 'rgba(255,236,190,0)'); x.fillStyle = lg; x.beginPath(); x.moveTo(-14, 0); x.lineTo(-70, -H * .7); x.lineTo(70, -H * .7); x.lineTo(14, 0); x.fill(); } x.restore(); }
    // judul atas dan alamat bawah (selalu tampil)
    text(x, 'PETA KEPRIBADIAN', cx, 92, F(800, 22), 'rgba(236,232,255,.85)', 'center', 6);
    if (S.name) text(x, S.name, cx, 128, F(700, 22), 'rgba(236,232,255,.6)');
    text(x, 'Cari tahu tipemu', cx, H - 78, F(700, 22), 'rgba(236,232,255,.65)');
    text(x, S.site, cx, H - 46, F(800, 24), 'rgba(255,226,160,.9)');

    // 1. Telur bayangan bergetar, retak, pecah
    if (t < 1.95) {
      const w = W * .62, h = w * 1.18, top = cy - h * .52, k = seg(t, 0, 1.6), burst = seg(t, 1.6, 1.95);
      x.save(); const sh = t < 1.6 ? Math.sin(t * (18 + 30 * k)) * (1 + 6 * k) : 0; x.translate(cx, top + h * .9); x.rotate(sh * .006); x.scale(1 + .3 * eOut(burst), 1 + .3 * eOut(burst)); x.translate(-cx, -(top + h * .9)); x.globalAlpha = 1 - burst;
      eggPath(x, cx, top, w, h); const gl = x.createRadialGradient(cx, top + h * .4, 10, cx, top + h * .5, w * .7); gl.addColorStop(0, 'rgba(120,100,220,.35)'); gl.addColorStop(1, 'rgba(30,22,70,.55)'); x.fillStyle = gl; x.fill();
      x.save(); eggPath(x, cx, top, w, h); x.clip();
      const core = x.createRadialGradient(cx, top + h * .58, 0, cx, top + h * .58, w * .5); core.addColorStop(0, `rgba(255,60,40,${.15 + .35 * k})`); core.addColorStop(1, 'rgba(255,60,40,0)'); x.fillStyle = core; x.fillRect(cx - w, top, 2 * w, h);
      ORD.forEach((m, i) => { const [px, py] = SPOT[i], s = w * .25, jx = Math.sin(t * 9 + i) * 3 * k; x.drawImage(S.sil[m], cx - w / 2 + w * px / 100 - s / 2 + jx, top + h * py / 100 - s * .55, s, s * 280 / 260); });
      x.restore();
      eggPath(x, cx, top, w, h); x.lineWidth = 3; x.strokeStyle = 'rgba(220,210,255,.6)'; x.stroke();
      // retakan bercahaya, bertambah tiap 0,3 detik
      const CR = [[[.27, .12], [.32, .19], [.28, .24], [.33, .29]], [[.76, .15], [.71, .22], [.75, .27], [.70, .33]], [[.04, .5], [.12, .53], [.09, .59], [.15, .63]], [[.96, .54], [.89, .58], [.92, .64], [.86, .68]], [[.3, .92], [.35, .86], [.41, .9], [.46, .84]], [[.7, .93], [.64, .87], [.59, .91], [.54, .85]]];
      CR.slice(0, Math.floor(seg(t, .2, 1.6) * CR.length + (t > .2 ? 1 : 0))).forEach(pts => { x.beginPath(); pts.forEach(([u, v], j) => x[j ? 'lineTo' : 'moveTo'](cx - w / 2 + u * w, top + v * h)); x.lineCap = 'round'; x.lineJoin = 'round'; x.strokeStyle = 'rgba(255,233,168,.35)'; x.lineWidth = 9; x.stroke(); x.strokeStyle = '#fff6d6'; x.lineWidth = 3.5; x.stroke(); });
      x.restore();
    }
    // kilatan saat pecah dan saat karakter keluar
    const flash = Math.max(1 - Math.abs(t - 1.65) / .25, 1 - Math.abs(t - 9.9) / .3, 0);

    // 2–4. Kotak siluet: terbang keluar, disaring, tiga terakhir, duel
    if (t >= 1.7 && t < 10.2) {
      const pos = (m) => { const i = MAP.indexOf(m), c = i % 4, r = (i / 4) | 0; return {x: cx + (c - 1.5) * g, y: cy + (r - 1.5) * g, s: 1, o: 1, r: 0}; };
      const top3 = S.fits.slice(0, 3).map(f => f.t).sort((a, b) => MAP.indexOf(a) - MAP.indexOf(b)), two = S.fits.slice(0, 2).map(f => f.t).sort((a, b) => MAP.indexOf(a) - MAP.indexOf(b));
      const win = S.fits[0].t, run = S.fits[1].t, third = S.fits[2].t;
      // urutan gambar: yang keluar di belakang
      const order = MAP.slice().sort((a, b) => (S.kill[a] || 99) - (S.kill[b] || 99)).reverse();
      order.forEach(m => {
        let p = pos(m); const r = S.rank[m], d = Math.hypot(p.x - cx, p.y - cy) / (g * 2.2), fly = eBack(seg(t, 1.75 + d * .12, 2.3 + d * .12));
        p = {x: lerp(cx, p.x, fly), y: lerp(cy, p.y, fly), s: lerp(.15, 1, fly), o: cl(fly * 2), r: 0};
        let warn = 0, lit = 0, fall = 0;
        const k = S.kill[m];
        if (k != null) { warn = t > k - .38 && t < k ? 1 : 0; if (warn) p.x += Math.sin(t * 90) * 3; if (t >= k) { const q = seg(t, k, k + .35); p.s *= 1 - .4 * q; p.o *= 1 - q; } }
        if (r <= 2) { const q = eBack(seg(t, 6.6, 7.1)), i = top3.indexOf(m); p.x = lerp(p.x, cx + (i - 1) * ts * 1.5, q); p.y = lerp(p.y, cy, q); p.s = lerp(p.s, 1.25, q);
          if (t > 6.8 && t < 7.4) p.s *= 1 + .08 * Math.max(0, Math.sin((t - 6.8) * Math.PI / .3)); }
        if (m === third && t >= 7.35) { fall = seg(t, 7.35, 7.9); p.y += H * .14 * eIn(fall); p.o *= 1 - fall; p.r = 14 * fall; }
        if (r <= 1) { const q = eBack(seg(t, 7.5, 8)), i = two.indexOf(m); p.x = lerp(p.x, cx + (i ? 1 : -1) * ts * .95, q); p.s = lerp(p.s, 1.55, q); }
        if (m === run && t >= 9.15) { const q = seg(t, 9.15, 9.55); p.x += (p.x < cx ? -1 : 1) * W * .3 * eIn(q); p.o *= 1 - q; }
        if (m === win && t >= 9.2) { const q = eOut(seg(t, 9.2, 9.5)); p.x = lerp(p.x, cx, q); p.y = lerp(p.y, H * .36, q); p.s = lerp(p.s, 1.75, q); const z = seg(t, 9.6, 9.95); p.s *= 1 - .9 * eIn(z); p.r = 540 * eIn(z); p.o *= 1 - z; }
        // sorotan emas: pindaian/loncatan, duel bergantian, pemenang
        const hopAt = (arr, a, b) => { const i = Math.floor(seg(t, a, b) * arr.length * .999); return t >= a && t < b && arr[Math.min(i, arr.length - 1)] === m; };
        if (hopAt(S.hops[0], 5.3, 5.52) || hopAt(S.hops[1], 5.95, 6.12)) lit = 1;
        if (t >= 8 && t < 9.05 && r <= 1) { const iv = S.tight ? 22 : 16, ph = Math.floor(Math.pow(seg(t, 8, 9.05), .7) * iv); lit = (ph % 2) === two.indexOf(m) ? 1 : 0; }
        if (m === win && t >= 9.05) lit = 1;
        if (p.o <= .01) return;
        const sz = ts * p.s; x.save(); x.globalAlpha = p.o; x.translate(p.x, p.y); x.rotate(p.r * Math.PI / 180);
        if (lit || warn) { x.shadowColor = lit ? 'rgba(255,214,120,.9)' : 'rgba(255,90,80,.85)'; x.shadowBlur = 26 * k; }
        const winNow = m === win && t >= 9.3;
        if (winNow) { const lg = x.createLinearGradient(-sz / 2, -sz / 2, sz / 2, sz / 2); lg.addColorStop(0, S.P[0]); lg.addColorStop(1, S.P[1]); x.fillStyle = lg; } else x.fillStyle = 'rgba(255,255,255,.08)';
        rr(x, -sz / 2, -sz / 2, sz, sz, sz * .22); x.fill(); x.shadowBlur = 0;
        x.lineWidth = lit || warn ? 3 : 1.5; x.strokeStyle = lit ? '#ffe2a0' : warn ? '#ff7a6b' : 'rgba(255,255,255,.18)'; x.stroke();
        const im = winNow ? S.lit : S.sil[m], iw = sz * .74; x.drawImage(im, -iw / 2, -sz * .5, iw, iw * 280 / 260);
        text(x, m, 0, sz * .4, F(800, Math.round(sz * .19)), winNow ? '#14101f' : lit ? '#fff' : warn ? '#ffd6cf' : '#d9d4ee');
        x.restore();
        // pecahan saat keluar
        if (k != null && t >= k && t < k + .75) { const q = seg(t, k, k + .75), hh = ts * .5; [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sy], j) => { x.save(); x.globalAlpha = (1 - q) * .8; x.translate(p.x + sx * hh / 2 + sx * (30 + j * 6) * q, p.y + sy * hh / 2 + (sy * 22 + 90 * q) * q); x.rotate(sx * 3 * q); x.fillStyle = 'rgba(255,255,255,.12)'; x.strokeStyle = 'rgba(255,140,120,.6)'; rr(x, -hh / 2 * .8, -hh / 2 * .8, hh * .8, hh * .8, 10); x.fill(); x.stroke(); x.restore(); }); }
      });
      // jumlah tipe tersisa
      if (t >= 2.3 && t < 6.6) { const left = 16 - KILL.filter(([r, k]) => S.fits[r] && t >= k).length, a = Math.min(seg(t, 2.3, 2.6), 1 - seg(t, 6.3, 6.6)); x.globalAlpha = a; text(x, String(left), cx, cy - g * 2 - 62, F(800, 60), '#fff'); text(x, 'tipe tersisa', cx, cy - g * 2 - 30, F(700, 20), '#bdb6d6'); x.globalAlpha = 1; }
    }
    // keterangan
    { let c = null, c0 = 0; CAPS.forEach(([a, s]) => { if (t >= a) { c = s; c0 = a; } }); if (t >= 7.45 && t < 9.55) { c = S.tight ? 'Ketat sekali!' : 'Tinggal 2'; c0 = 7.45; }
      if (c) { const a = seg(t, c0, c0 + .25), big = /^Tinggal|Ketat/.test(c); x.globalAlpha = a; text(x, c, cx, H * .79, F(800, big ? 46 : 30), '#fff'); x.globalAlpha = 1; } }

    // 5. Karakter keluar dengan konfeti
    if (t >= 9.9) {
      const q = seg(t, 9.9, 10.6), s = q < .65 ? eOut(q / .65) * 1.14 : lerp(1.14, 1, (q - .65) / .35), cw = W * .48, bob = Math.sin((t - 10.6) * 2.4) * 6 * seg(t, 10.6, 11);
      x.save(); x.translate(cx, H * .36 + bob); x.scale(s, s); x.rotate((1 - q) * -.25); x.drawImage(S.chr, -cw / 2, -cw * 220 / 200 / 2, cw, cw * 220 / 200); x.restore();
      const C = [S.P[0], S.P[1], '#ffd77a', '#fff4d0', '#ffffff'];
      S.conf.forEach(([a, v, rot, spin, ci], i) => { const u = t - 9.9 - (i % 3) * .05; if (u < 0 || u > 2.4) return; const vx = Math.cos(a) * v * W, vy = Math.sin(a) * v * W; const px = cx + vx * u * .8, py = H * .36 + vy * u * .8 + 520 * u * u; x.save(); x.globalAlpha = cl(1 - u / 2.4); x.translate(px, py); x.rotate(rot + spin * u * 6); x.fillStyle = C[ci]; x.fillRect(-7, -4, 14, 8); x.restore(); });
    }
    // 6. Huruf satu per satu, nama sumbu, lalu family + kecocokan
    if (t >= 10.6) {
      const y0 = H * .64;
      [...S.t].forEach((L, i) => { const a = 10.6 + i * .28, q = seg(t, a, a + .3); if (q <= 0) return; const X = cx + (i - 1.5) * W * .21, s = lerp(2.6, 1, eOut(q));
        x.save(); x.globalAlpha = cl(q * 1.6); x.translate(X, y0); x.scale(s, s); const lg = x.createLinearGradient(0, -110, 0, 0); lg.addColorStop(0, '#ffe9b0'); lg.addColorStop(1, S.P[0]); x.shadowColor = rgba(S.P[0], .7); x.shadowBlur = 24 * k; text(x, L, 0, 0, F(800, 128), lg); x.restore();
        const qw = seg(t, a + .2, a + .45); if (qw > 0) { x.globalAlpha = qw; text(x, S.words[i].toUpperCase(), X, y0 + 44, F(800, 19), '#ffe2a0', 'center', 2); x.globalAlpha = 1; } });
      const qp = seg(t, 11.9, 12.25);
      if (qp > 0) { x.globalAlpha = qp; const s = `${S.fam.toUpperCase()} · COCOK ${Math.round(S.fits[0].v)}%`; x.font = F(800, 26); const w = x.measureText(s).width + 64, y = y0 + 84;
        const lg = x.createLinearGradient(cx - w / 2, 0, cx + w / 2, 0); lg.addColorStop(0, '#ffe9b0'); lg.addColorStop(.5, '#ffd27a'); lg.addColorStop(1, '#ffe9b0'); x.fillStyle = lg; x.shadowColor = 'rgba(255,210,122,.5)'; x.shadowBlur = 20 * k; rr(x, cx - w / 2, y, w, 56, 28); x.fill(); x.shadowBlur = 0;
        text(x, s, cx, y + 38, F(800, 26), '#14101f', 'center', 2); text(x, `Hampir: ${S.fits[1].t} ${Math.round(S.fits[1].v)}%`, cx, y + 100, F(700, 24), '#d8d2ee'); x.globalAlpha = 1; }
    }
    if (flash > 0) { x.fillStyle = `rgba(255,248,230,${(flash * .85).toFixed(3)})`; x.fillRect(0, 0, W, H); }
    // masuk dan keluar halus
    const fade = Math.max(1 - seg(t, 0, .35), seg(t, DUR - .4, DUR));
    if (fade > 0) { x.fillStyle = `rgba(8,6,14,${fade.toFixed(3)})`; x.fillRect(0, 0, W, H); }
  }

  // Musik: potongan rekaman yang sama dengan layar, dipasang pada isyarat yang setara (intro, break saat tinggal 3, roll saat duel, anthem saat karakter keluar).
  const MUS_AT = [['intro', 0, 6.6], ['break', 6.6, 7.45], ['roll', 7.45, 9.9], ['anthem', 9.9, DUR]];
  function music(ac, dest, buf, mf, t0) {
    MUS_AT.forEach(([k, a, b]) => { const sg = mf.seg[k]; if (!sg) return; const src = ac.createBufferSource(), gn = ac.createGain(); src.buffer = buf; src.connect(gn); gn.connect(dest);
      const len = Math.min(b - a, sg[1]); gn.gain.setValueAtTime(0, t0 + a); gn.gain.linearRampToValueAtTime(mf.g, t0 + a + .03);
      const end = t0 + a + len; gn.gain.setValueAtTime(mf.g, Math.max(t0 + a + .04, end - (k === 'anthem' ? .8 : .06))); gn.gain.linearRampToValueAtTime(0, end); src.start(t0 + a, sg[0], len + .05); });
  }
  const fetchAB = async src => { try { const r = await fetch(src); return r.ok ? await r.arrayBuffer() : null; } catch (e) { return null; } };
  const decode = (ctx, ab) => new Promise((res, rej) => { const p = ctx.decodeAudioData(ab.slice(0), res, rej); if (p && p.catch) p.catch(rej); });

  // Kualitas penuh: 1080x1920 (ukuran asli Story), 30 fps, H.264 ±12 Mbps.
  const OW = 1080, OH = 1920, SC = OW / W, VBR = 12000000;

  // Jalur utama: WebCodecs. Tiap frame digambar lalu dikodekan satu per satu dengan cap waktu pasti, jadi hasilnya selalu mulus 30 fps
  // (HP lambat hanya butuh waktu lebih lama, gambarnya tidak patah). Musik dicampur di luar waktu nyata (OfflineAudioContext), lalu AAC (atau Opus).
  let muxP = null;
  const loadMuxer = () => muxP || (muxP = window.Mp4Muxer ? Promise.resolve(true) : new Promise(res => { const s = document.createElement('script'); s.src = 'vendor/mp4-muxer.js?v=5.2.2'; s.onload = () => res(!!window.Mp4Muxer); s.onerror = () => { muxP = null; res(false); }; document.head.appendChild(s); }));
  const L = (o, m) => { if (o.log) o.log.push(m); };
  const wcBasic = () => typeof VideoEncoder !== 'undefined' && typeof VideoFrame !== 'undefined';
  async function pickVideo() {
    for (const codec of ['avc1.640028', 'avc1.4d0028', 'avc1.42e028', 'avc1.42003e']) { const c = {codec, width: OW, height: OH, bitrate: VBR, framerate: FPS, avc: {format: 'avc'}};
      try { const r = await VideoEncoder.isConfigSupported(c); if (r && r.supported) return c; } catch (e) {} }
    return null;
  }
  async function pickAudio() {
    if (typeof AudioEncoder === 'undefined') return null;
    for (const [codec, bitrate, mux] of [['mp4a.40.2', 192000, 'aac'], ['opus', 160000, 'opus']]) { const c = {codec, sampleRate: 48000, numberOfChannels: 2, bitrate};
      try { const r = await AudioEncoder.isConfigSupported(c); if (r && r.supported) return {c, mux}; } catch (e) {} }
    return null;
  }
  async function mixOffline(mf) {
    const ab = await fetchAB(mf.src); if (!ab) return null;
    const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext; if (!OAC) return null;
    const ctx = new OAC(2, Math.ceil((DUR + .2) * 48000), 48000); let buf; try { buf = await decode(ctx, ab); } catch (e) { return null; }
    music(ctx, ctx.destination, buf, mf, 0); return await ctx.startRendering();
  }
  async function encodeWC(canvas, S, o) {
    if (!wcBasic() || !(await loadMuxer())) return null;
    const vc = await pickVideo(); if (!vc) { L(o, 'WebCodecs: H.264 1080x1920 tidak didukung'); return null; }
    const wantAudio = !!(o.sound && o.mus && o.mus.src);
    const [ac, mixed] = wantAudio ? await Promise.all([pickAudio(), mixOffline(o.mus)]) : [null, null];
    if (wantAudio && (!ac || !mixed)) { L(o, 'WebCodecs: ' + (!ac ? 'encoder audio tidak ada' : 'musik gagal dimuat')); return null; } // tanpa encoder audio: pakai perekaman biasa supaya musiknya tetap ada
    // Instagram paling aman dengan AAC: kalau di sini hanya ada Opus tapi perekaman biasa bisa AAC, pakai perekaman biasa.
    if (wantAudio && ac.mux === 'opus' && (/mp4a/.test(pickMime()) || /iPad|iPhone|Macintosh/.test(navigator.userAgent)) && window.MediaRecorder && HTMLCanvasElement.prototype.captureStream) { L(o, 'WebCodecs hanya Opus, pakai rekaman (AAC)'); return null; }
    L(o, `WebCodecs ${vc.codec}${mixed ? ' + ' + ac.c.codec : ' tanpa suara' + (o.sound ? '' : ' (suara dimatikan di aplikasi)')}`);
    const M = window.Mp4Muxer, muxer = new M.Muxer({target: new M.ArrayBufferTarget(), video: {codec: 'avc', width: OW, height: OH, frameRate: FPS},
      audio: mixed ? {codec: ac.mux, numberOfChannels: 2, sampleRate: 48000} : undefined, fastStart: 'in-memory', firstTimestampBehavior: 'offset'});
    let err = null;
    const venc = new VideoEncoder({output: (c, m) => muxer.addVideoChunk(c, m), error: e => { err = e; }}); venc.configure(vc);
    canvas.width = OW; canvas.height = OH; const x = canvas.getContext('2d'); x.setTransform(SC, 0, 0, SC, 0, 0);
    const N = Math.round(DUR * FPS);
    for (let i = 0; i < N; i++) {
      if (err) throw err; if (o.signal && o.signal.stop) { try { venc.close(); } catch (e) {} return null; }
      frame(x, S, i / FPS);
      const vf = new VideoFrame(canvas, {timestamp: Math.round(i * 1e6 / FPS), duration: Math.round(1e6 / FPS)}); venc.encode(vf, {keyFrame: i % (FPS * 2) === 0}); vf.close();
      if (o.onProgress) o.onProgress((i + 1) / N, 'wc');
      while (venc.encodeQueueSize > 3) await new Promise(r => setTimeout(r, 4));
      if (i % 2 === 0) await new Promise(r => setTimeout(r, 0)); // beri waktu pratinjau tampil
    }
    await venc.flush(); venc.close(); if (err) throw err;
    if (mixed) {
      // Audio dibuat sekuat mungkin untuk semua browser: data interleaved (bentuk paling umum), header ADTS dibuang kalau encoder memberinya,
      // dan konfigurasi dekoder tanpa deskripsi tidak boleh menimpa tebakan mp4-muxer (kalau tertimpa kosong, video jadi tanpa suara di iPad).
      let nC = 0, adts = false, desc = false;
      const add = (c, m) => { const b = new Uint8Array(c.byteLength); c.copyTo(b); let d = b;
        if (b.length > 7 && b[0] === 0xFF && (b[1] & 0xF6) === 0xF0) { adts = true; d = b.subarray((b[1] & 1) ? 7 : 9); }
        const dc = m && m.decoderConfig, ok = dc && dc.description && dc.description.byteLength; if (ok) desc = true;
        muxer.addAudioChunkRaw(d, c.type, c.timestamp, c.duration, ok ? m : undefined); nC++; };
      const aenc = new AudioEncoder({output: add, error: e => { err = e; }}); aenc.configure(ac.mux === 'aac' ? {...ac.c, aac: {format: 'aac'}} : ac.c);
      const CL = mixed.getChannelData(0), CR = mixed.getChannelData(1), total = Math.min(mixed.length, Math.round(DUR * 48000)), step = 4800; let peak = 0;
      for (let p = 0; p < total; p += step) { const n = Math.min(step, total - p), d = new Float32Array(n * 2);
        for (let i = 0; i < n; i++) { const l = CL[p + i], r = CR[p + i]; d[i * 2] = l; d[i * 2 + 1] = r; const a = Math.abs(l); if (a > peak) peak = a; }
        const a = new AudioData({format: 'f32', sampleRate: 48000, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round(p / 48000 * 1e6), data: d}); aenc.encode(a); a.close(); }
      await aenc.flush(); aenc.close(); if (err) throw err;
      L(o, `audio puncak ${peak.toFixed(2)}, ${nC} potong${adts ? ', ADTS dibuang' : ''}${desc ? '' : ', deskripsi ditebak'}`);
      if (!nC) throw new Error('encoder audio tidak menghasilkan data');
    }
    muxer.finalize();
    return new File([muxer.target.buffer], `peta-kepribadian-${S.t.toLowerCase()}.mp4`, {type: 'video/mp4'});
  }

  // Cadangan: rekam canvas secara langsung (MediaRecorder), juga 1080x1920. MP4 (H.264) didahulukan karena itu yang diterima Instagram; WebM terakhir.
  const pickMime = () => { if (!window.MediaRecorder || !MediaRecorder.isTypeSupported) return '';
    return ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4;codecs=avc1.42E01E,opus', 'video/mp4;codecs=avc1,opus', 'video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find(m => { try { return MediaRecorder.isTypeSupported(m); } catch (e) { return false; } }) || ''; };
  const supported = () => wcBasic() || !!(pickMime() && HTMLCanvasElement.prototype.captureStream);
  async function recordMR(canvas, S, o) {
    const mime = pickMime(); if (!mime || !canvas.captureStream) throw new Error('perekaman tidak didukung'); L(o, 'rekam ' + mime);
    canvas.width = OW; canvas.height = OH; const x = canvas.getContext('2d'); x.setTransform(SC, 0, 0, SC, 0, 0);
    const ac = o.ac; let buf = null;
    if (ac && o.sound && o.mus && o.mus.src) { const ab = await fetchAB(o.mus.src); if (ab) try { buf = await decode(ac, ab); } catch (e) { buf = null; } }
    frame(x, S, 0);
    const vs = canvas.captureStream(FPS), tracks = vs.getVideoTracks().slice();
    // Audio hanya kalau AudioContext benar-benar berjalan (tanpa ketukan, browser bisa menahannya; jangan sampai rekaman menunggu selamanya).
    let dest = null; if (ac && buf) { try { if (ac.state !== 'running') await Promise.race([ac.resume(), new Promise(r => setTimeout(r, 600))]); if (ac.state === 'running') { dest = ac.createMediaStreamDestination(); tracks.push(...dest.stream.getAudioTracks()); } } catch (e) { dest = null; } }
    L(o, !o.sound ? 'tanpa suara: suara dimatikan di aplikasi' : !ac ? 'tanpa suara: mesin suara tidak tersedia' : !buf ? 'tanpa suara: musik gagal dimuat' : !dest ? 'tanpa suara: mesin suara ' + ac.state : 'dengan suara');
    const rec = new MediaRecorder(new MediaStream(tracks), {mimeType: mime, videoBitsPerSecond: VBR, audioBitsPerSecond: 192000});
    const chunks = []; rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
    const done = new Promise((res, rej) => { rec.onstop = () => res(); rec.onerror = e => rej(e.error || e); });
    rec.start(500);
    // jam: jam audio kalau ada (musik dan gambar selalu sejalan), selain itu jam halaman
    const clock = dest ? () => ac.currentTime : () => performance.now() / 1000, t0 = clock() + .25;
    if (dest) music(ac, dest, buf, o.mus, t0);
    await new Promise(res => { const step = () => { if (o.signal && o.signal.stop) return res(); const t = clock() - t0; frame(x, S, cl(t, 0, DUR)); if (o.onProgress) o.onProgress(cl(t / DUR), 'mr'); if (t >= DUR + .15) return res(); requestAnimationFrame(step); }; requestAnimationFrame(step); });
    rec.stop(); await done; vs.getTracks().forEach(tr => tr.stop());
    if (o.signal && o.signal.stop) return null;
    const type = mime.split(';')[0];
    return new File(chunks, `peta-kepribadian-${S.t.toLowerCase()}.${type === 'video/mp4' ? 'mp4' : 'webm'}`, {type});
  }

  // Buat video. o: {type, fits, name, site, mus:{src,g,seg}, sound, ac (AudioContext dari ketukan, untuk cadangan), onProgress(0..1, 'wc'|'mr'), signal:{stop}}
  async function record(canvas, o) {
    canvas.width = OW; canvas.height = OH; { const x = canvas.getContext('2d'); x.fillStyle = '#0b0816'; x.fillRect(0, 0, OW, OH); }
    const S = await prepare(o);
    if (document.fonts && document.fonts.load) { try { await Promise.race([Promise.all([document.fonts.load(F(800, 30)), document.fonts.load(F(700, 20))]), new Promise(r => setTimeout(r, 2500))]); } catch (e) {} }
    let f = null;
    if (!o.forceMR) { try { f = await encodeWC(canvas, S, o); } catch (e) { f = null; L(o, 'WebCodecs gagal: ' + ((e && (e.name || '') + ' ' + (e.message || '')) || e)); } }
    if (o.signal && o.signal.stop) return null;
    return f || recordMR(canvas, S, o);
  }
  G.REVEAL_VIDEO = {W, H, OW, OH, DUR, frame, prepare, record, supported, pickMime};
})(window);
