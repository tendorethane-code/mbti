// Tes end-to-end: buka situs di Chrome headless lewat DevTools Protocol, kerjain semua soal, cek hasil & fitur simpan.
// Tanpa dependensi npm. Butuh Node 22+ (WebSocket bawaan) dan Chrome/Chromium.
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawn, execSync} from 'node:child_process';
import {ROOT, loadCore, answersFor} from './helpers.mjs';

const OUT = path.join(ROOT, 'tests', 'artifacts');
fs.rmSync(OUT, {recursive: true, force: true});
fs.mkdirSync(OUT, {recursive: true});
const DL = fs.mkdtempSync(path.join(os.tmpdir(), 'peta-dl-'));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const results = [];
const check = (name, ok, info = '') => { results.push({name, ok: !!ok, info}); console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && info ? ' :: ' + info : ''}`); };

// --- server statis (meniru GitHub Pages) ---
const TYPES = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.mp3': 'audio/mpeg'};
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('404'); }
  res.writeHead(200, {'content-type': TYPES[path.extname(f)] || 'application/octet-stream'});
  fs.createReadStream(f).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}/`;

// --- Chrome ---
const findChrome = () => {
  if (process.env.CHROME_BIN) return process.env.CHROME_BIN;
  for (const c of ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser']) { try { return execSync(`command -v ${c}`).toString().trim(); } catch {} }
  throw new Error('Chrome tidak ditemukan. Set CHROME_BIN.');
};
// Chrome di mesin CI kadang lambat menyala (pernah > 20 dtk). Alamat DevTools dibaca dari stderr ATAU dari file
// DevToolsActivePort di profil; tunggu sampai 60 dtk, dan kalau gagal, nyalakan ulang sekali dengan profil baru.
// Kalau tetap gagal, tampilkan stderr Chrome supaya penyebabnya terlihat di log.
let chrome;
const launchChrome = () => new Promise((res, rej) => {
  const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'peta-prof-'));
  chrome = spawn(findChrome(), ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--no-first-run', '--no-default-browser-check', '--remote-debugging-port=0', `--user-data-dir=${prof}`, 'about:blank'], {stdio: ['ignore', 'ignore', 'pipe']});
  let buf = '', done = false;
  const finish = (err, url) => { if (done) return; done = true; clearTimeout(t); clearInterval(poll); err ? rej(Object.assign(err, {stderr: buf})) : res(url); };
  const t = setTimeout(() => finish(new Error('Chrome tidak merespons dalam 60 detik')), 60000);
  chrome.stderr.on('data', d => { buf += d; const m = buf.match(/DevTools listening on (ws:\/\/\S+)/); if (m) finish(null, m[1]); });
  chrome.on('exit', code => finish(new Error(`Chrome berhenti (kode ${code})`)));
  const poll = setInterval(() => { try { const [port, p2] = fs.readFileSync(path.join(prof, 'DevToolsActivePort'), 'utf8').split('\n'); if (port && p2) finish(null, `ws://127.0.0.1:${port.trim()}${p2.trim()}`); } catch {} }, 250);
});
let wsUrl;
try { wsUrl = await launchChrome(); }
catch (e1) {
  console.log(`Chrome gagal menyala (${e1.message}), mencoba sekali lagi. stderr:\n${(e1.stderr || '').slice(-1500)}`);
  try { chrome.kill('SIGKILL'); } catch {}
  wsUrl = await launchChrome().catch(e2 => { console.log(`stderr percobaan kedua:\n${(e2.stderr || '').slice(-1500)}`); throw e2; });
}

// --- klien CDP minimal ---
const ws = new WebSocket(wsUrl);
await new Promise(r => ws.addEventListener('open', r, {once: true}));
let seq = 0; const pending = new Map(); const listeners = [];
ws.addEventListener('message', ev => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { const {res, rej} = pending.get(m.id); pending.delete(m.id); m.error ? rej(new Error(m.error.message)) : res(m.result); }
  else if (m.method) listeners.forEach(l => l(m));
});
const send = (method, params = {}, sessionId) => new Promise((res, rej) => { const id = ++seq; pending.set(id, {res, rej}); ws.send(JSON.stringify({id, method, params, sessionId})); });
const {targetId} = await send('Target.createTarget', {url: 'about:blank'});
const {sessionId: S} = await send('Target.attachToTarget', {targetId, flatten: true});
const cmd = (m, p) => send(m, p, S);
const errors = [];
listeners.push(m => {
  if (m.sessionId !== S) return;
  if (m.method === 'Runtime.exceptionThrown') errors.push('exception: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push('console.error: ' + m.params.args.map(a => a.value ?? a.description).join(' '));
  if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error' && m.params.entry.source !== 'network') errors.push('log: ' + m.params.entry.text);
});
await cmd('Page.enable'); await cmd('Runtime.enable'); await cmd('Log.enable'); await cmd('DOM.enable');
await send('Browser.setDownloadBehavior', {behavior: 'allow', downloadPath: DL, eventsEnabled: true});

const ev = async expr => {
  const r = await cmd('Runtime.evaluate', {expression: expr, awaitPromise: true, returnByValue: true});
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  return r.result.value;
};
const waitFor = async (expr, ms = 5000) => { const end = Date.now() + ms; while (Date.now() < end) { try { if (await ev(expr)) return true; } catch {} await sleep(50); } return false; };
const load = async () => { const done = new Promise(r => listeners.push(function f(m) { if (m.sessionId === S && m.method === 'Page.loadEventFired') { listeners.splice(listeners.indexOf(f), 1); r(); } })); await cmd('Page.navigate', {url: BASE}); await done; await sleep(150); };
const viewport = (w, h, mobile) => cmd('Emulation.setDeviceMetricsOverride', {width: w, height: h, deviceScaleFactor: 1, mobile});
const shot = async name => { const {data} = await cmd('Page.captureScreenshot', {format: 'png', captureBeyondViewport: true}); fs.writeFileSync(path.join(OUT, name + '.png'), Buffer.from(data, 'base64')); };
const click = sel => ev(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});if(!e)throw new Error('tidak ada: ${sel.replace(/'/g, '')}');e.click();return true})()`);
const noOverflow = () => ev('document.documentElement.scrollWidth<=window.innerWidth+1');
const visible = id => ev(`!document.getElementById(${JSON.stringify(id)}).hidden`);
const text = sel => ev(`(document.querySelector(${JSON.stringify(sel)})||{}).textContent||''`);
const waitFile = async (ext, ms = 8000) => { const end = Date.now() + ms; while (Date.now() < end) { const f = fs.readdirSync(DL).find(x => x.endsWith(ext)); if (f) { await sleep(200); return path.join(DL, f); } await sleep(100); } return null; };
const setFile = async file => { const {root} = await cmd('DOM.getDocument', {depth: 1}); const {nodeId} = await cmd('DOM.querySelector', {nodeId: root.nodeId, selector: '#fileIn'}); await cmd('DOM.setFileInputFiles', {nodeId, files: [file]}); };

// Fungsi di halaman: jawab soal yang lagi tampil supaya mengarah ke INFP-T.
const ANSWER = `(()=>{const T='INFP',ID='T';const L={EI:T[0],SN:T[1],TF:T[2],JP:T[3],AT:ID};
  const st=JSON.parse(localStorage.getItem('tesKepribadian.v1'));const mm=MODS.find(m=>m.name===document.getElementById('qMod').textContent);
  const mod=mm||{id:'dalam',items:deepPlan(resultOf(st.c),st.c)};const i=+document.getElementById('qCount').textContent.split('/')[0]-1;const it=mod.items[i];
  const rank=f=>{const k=STACK[T].indexOf(f);return k<0?1:5-k};let w;
  if(mod.id==='inti')w=it.bl===L[it.ax]?5:1;else if(mod.id==='facet')w=RIGHT[it.ax]===L[it.ax]?5:1;
  else if(mod.id==='big5')w=it.d==='N'?(it.rev?1:5):(i%3?4:2);else if(it.k==='lk')w=rank(it.fn);else w=rank(it.fb)>rank(it.fa)?5:1;
  const v=it.fl?6-w:w;document.querySelector('#qBody [data-v="'+v+'"]').click();return mod.id+':'+i})()`;

const C0 = loadCore();
try {
  // A. Beranda di HP
  await viewport(390, 844, true);
  await load();
  check('judul halaman "Peta Kepribadian"', (await ev('document.title')) === 'Peta Kepribadian');
  check('h1 beranda', (await text('#home h1')).startsWith('Kenali cara kamu'));
  // Logo "Rasi Empat": ikon tab (SVG), ikon layar utama (PNG 180 & 192), dan tanda merek di bilah atas memakai berkas yang benar-benar ada.
  check('logo: ikon tab, ikon layar utama, dan tanda merek terpasang', await ev(`(async()=>{const L=[...document.querySelectorAll('link[rel=icon],link[rel=apple-touch-icon]')].map(l=>l.href);if(L.length!==3)return false;
    const ok=await Promise.all(L.map(u=>fetch(u).then(r=>r.ok&&(r.headers.get('content-type')||'').startsWith('image/')).catch(()=>false)));
    const png=await Promise.all(L.filter(u=>/\.png/.test(u)).map(u=>new Promise(r=>{const i=new Image();i.onload=()=>r(i.naturalWidth+'x'+i.naturalHeight);i.onerror=()=>r('');i.src=u})));
    const bg=getComputedStyle(document.getElementById('brandHome'),'::before').backgroundImage;
    return ok.every(Boolean)&&png.sort().join()==='180x180,192x192'&&/ikon\.svg/.test(bg)})()`));
  // Cetak di mesin WebKit (Safari, browser iPhone/iPad): lebar dokumen dikunci 186 mm supaya iOS mengecilkannya pas kertas dan lembar tidak luber;
  // lembar sedikit lebih pendek. Chrome cetak dan tampilan layar tidak berubah.
  {const m = async wk => { await ev(`document.documentElement.classList.toggle('wk',${wk})`); await cmd('Emulation.setEmulatedMedia', {media: 'print'});
     const v = await ev("Math.round(document.body.getBoundingClientRect().width)+'|'+getComputedStyle(document.body).zoom"); await cmd('Emulation.setEmulatedMedia', {media: ''});
     const s = await ev("getComputedStyle(document.body).width===getComputedStyle(document.documentElement).width"); return v + '|' + s; };
   const chrome = await m(false), wk = await m(true); await ev("document.documentElement.classList.remove('wk')");
   check('cetak: WebKit lebar dokumen 186 mm (703 px) tanpa zoom, Chrome tidak dikunci, layar tidak berubah', wk.startsWith('703|1|true') && !chrome.startsWith('703|') && chrome.endsWith('|1|true'), chrome + ' | ' + wk);}
  check('beranda tanpa perkiraan waktu', await ev("!/menit/.test(document.getElementById('home').innerText)"));
  check('total soal 189', (await text('#totalQ')) === '189');
  check('tema bawaan: gelap', (await ev("document.documentElement.dataset.theme")) === 'dark' && (await ev("getComputedStyle(document.body).backgroundColor")) === 'rgb(18, 16, 25)');
  check('pilihan tema ada di atas, "Gelap" aktif', await ev(`document.querySelector('.topbar [data-theme-set="dark"]').getAttribute('aria-pressed')==='true'&&document.querySelector('.topbar').getBoundingClientRect().top<60`));
  check('HP: telur bayangan tampil di atas daftar modul', await ev("document.getElementById('nestHome').getBoundingClientRect().top<document.getElementById('mods').getBoundingClientRect().top"));
  check('HP: telur bayangan kelihatan di layar pertama', await ev("document.getElementById('nestHome').getBoundingClientRect().top<innerHeight*0.75"));
  check('telur beranda: 16 siluet (bukan karakter berwarna), 4 family di legenda, 16 pasang mata hidup', await ev("document.querySelectorAll('#nestHome .ns-ch').length===16&&new Set([...document.querySelectorAll('#nestHome .ns-ch')].map(c=>c.className.match(/f-(\\w\\w)/)[1])).size===4&&!document.querySelector('#nestHome .ns-ch.lit')&&!document.querySelector('#nestHome svg.chr')&&document.querySelectorAll('#nestHome canvas.ns-ec').length===16&&document.querySelectorAll('#famKey span').length===4"));
  // Diketuk makin marah (tingkat 1..3), lalu tenang lagi; warnanya tidak pernah terbuka.
  await ev("(()=>{const n=document.querySelector('#nestHome .nest');for(let i=0;i<3;i++)n.dispatchEvent(new MouseEvent('click',{bubbles:true,clientX:100,clientY:300}))})()");
  const mad = await ev("document.querySelector('#nestHome .nest').classList.contains('m3')&&/Tak tersentuh/.test(document.getElementById('nestCap').textContent)&&!document.querySelector('#nestHome .ns-ch.lit')");
  check('telur beranda: diketuk 3x jadi marah, tetap siluet, lalu tenang lagi', mad && await waitFor("!/m[123]/.test(document.querySelector('#nestHome .nest').className)&&/16 kemungkinan/.test(document.getElementById('nestCap').textContent)", 4000));
  check('HP: nggak ada scroll ke samping (beranda)', await noOverflow());
  check('HP: tombol beranda rapi 2×2 sama lebar (Lihat hasil + Simpan, Buka file + Mulai baru)', await ev("(()=>{const b=['goRes','goShare','openFile','askReset'].map(i=>document.getElementById(i).getBoundingClientRect());return Math.abs(b[0].top-b[1].top)<2&&Math.abs(b[2].top-b[3].top)<2&&b[2].top>b[0].top&&Math.abs(b[0].width-b[1].width)<2&&Math.abs(b[0].width-b[2].width)<2})()"));
  check('"Lihat hasil" mati sebelum ada modul selesai', await ev("document.getElementById('goRes').disabled"));
  await shot('01-beranda-hp');
  await ev(`(()=>{const i=document.getElementById('nama');i.value='Tes QA';i.dispatchEvent(new Event('input'));})()`);

  // B. Navigasi soal: keyboard, mundur, simpan & keluar
  await click('#mods button[data-m="0"]');
  check('modul 1 mulai dari soal 1', (await text('#qCount')) === '1 / 44');
  await shot('02-soal-hp');
  check('HP: nggak ada scroll ke samping (soal)', await noOverflow());
  await cmd('Input.dispatchKeyEvent', {type: 'keyDown', key: '4', text: '4', code: 'Digit4'});
  check('tombol keyboard 4 menjawab dan lanjut', await waitFor("document.getElementById('qCount').textContent==='2 / 44'"));
  check('rasi: satu bintang menyala per jawaban, bintang berikutnya ditandai', await ev("document.querySelectorAll('#qRasi .st').length===44&&document.querySelectorAll('#qRasi .st.on').length===1&&!!document.querySelector('#qRasi .cur')"));
  check('babak: soal dibagi jadi babak pendek', /^Babak 1 dari 4 · Rasi Kompas/.test(await text('#qBabak')), await text('#qBabak'));
  const pos1 = await ev("[...document.querySelectorAll('#qRasi .st')].map(c=>c.getAttribute('cx')+','+c.getAttribute('cy')).join('|')");
  await cmd('Input.dispatchKeyEvent', {type: 'keyDown', key: 'ArrowLeft', code: 'ArrowLeft'});
  check('panah kiri balik ke soal sebelumnya', await waitFor("document.getElementById('qCount').textContent==='1 / 44'"));
  check('jawaban sebelumnya ditandai', await ev(`document.querySelector('#qBody [data-v="4"]').getAttribute('aria-pressed')==='true'`));
  await click('#qBody [data-v="1"]'); await waitFor("document.getElementById('qCount').textContent==='2 / 44'"); await click('#qBack'); await waitFor("document.getElementById('qCount').textContent==='1 / 44'");
  check('rasi netral: posisi bintang sama walau jawabannya diganti (4 → 1)', (await ev("[...document.querySelectorAll('#qRasi .st')].map(c=>c.getAttribute('cx')+','+c.getAttribute('cy')).join('|')")) === pos1);
  check('tombol "Sebelumnya" mati di soal pertama', await ev("document.getElementById('qBack').disabled"));
  // Berikutnya: maju ke soal yang sudah dijawab tanpa memilih ulang; soal yang belum dijawab tidak bisa dilewati.
  check('tombol "Berikutnya" aktif di soal yang sudah dijawab', !(await ev("document.getElementById('qNext').disabled")));
  await click('#qNext');
  check('"Berikutnya" maju tanpa mengubah jawaban', await waitFor("document.getElementById('qCount').textContent==='2 / 44'") && (await ev("JSON.parse(localStorage.getItem('tesKepribadian.v1')).c[MODS[0].items[0].id]")) !== undefined);
  check('tombol "Berikutnya" mati di soal yang belum dijawab', await ev("document.getElementById('qNext').disabled"));
  await cmd('Input.dispatchKeyEvent', {type: 'keyDown', key: 'ArrowLeft', code: 'ArrowLeft'});
  await waitFor("document.getElementById('qCount').textContent==='1 / 44'");
  await cmd('Input.dispatchKeyEvent', {type: 'keyDown', key: 'ArrowRight', code: 'ArrowRight'});
  check('panah kanan = Berikutnya', await waitFor("document.getElementById('qCount').textContent==='2 / 44'"));
  await cmd('Input.dispatchKeyEvent', {type: 'keyDown', key: 'ArrowRight', code: 'ArrowRight'});
  await sleep(250);
  check('panah kanan tidak melewati soal yang belum dijawab', (await text('#qCount')) === '2 / 44');
  await cmd('Input.dispatchKeyEvent', {type: 'keyDown', key: 'ArrowLeft', code: 'ArrowLeft'});
  await waitFor("document.getElementById('qCount').textContent==='1 / 44'");
  await click('#qHome');
  check('progres kesimpan: 1/44 dijawab', (await text('#mods .mod small')).includes('1/44 dijawab'));
  check('tombol modul berubah jadi "Lanjutkan"', (await text('#mods button[data-m="0"]')) === 'Lanjutkan');
  check('beranda: sapaan lanjutkan dengan sisa soal dan rasi kecil di kartu modul', await ev("(()=>{const w=document.getElementById('welcome');return !w.hidden&&/Tinggal 43 soal di Inti/.test(w.textContent)&&!!w.querySelector('.rasi')&&!!document.querySelector('#mods .mod .rasi-mini .rasi')})()"), await text('#welcome'));

  check('beranda: telur bayangan menunjukkan progres setelah menjawab, belum ada karakter', await ev("(()=>{const b=document.getElementById('eggBox');return b.hidden&&/Telurmu \\d+% terisi/.test(document.getElementById('nestCap').textContent)&&!document.querySelector('#nestHome .ns-ch.lit')&&!document.querySelector('#nestHome .chr')})()"));

  // C. Kerjain semua modul
  await click('#mods button[data-m="0"]');
  let n = 0, guard = 0, deepPrompt = false, rasiDone = false, sawBreak = false, sawMile = false, sawQEgg = false, charInQuiz = false, sawCrack = false, sawHatch = false, ungOpen = false, ungOrder = false, ungEnd = false;
  while (guard++ < 400) {
    if (await visible('quiz')) {
      const before = await text('#qCount');
      if (!sawBreak && await ev("!document.getElementById('qBreak').hidden&&/Babak \\d selesai/.test(document.getElementById('qBreak').textContent)&&!!document.getElementById('qRest')")) sawBreak = true;
      if (!sawMile && /Setengah jalan/.test(await text('#qCheer'))) sawMile = true;
      if (!sawQEgg && await ev("/Inti|Facet|Big Five|Cognitive/.test(document.getElementById('qMod').textContent)&&!!document.querySelector('#qEgg svg.egg')")) sawQEgg = true;
      if (await ev("!!document.querySelector('#quiz .chr')")) charInQuiz = true;
      await ev(ANSWER); n++;
      await waitFor(`document.getElementById('quiz').hidden||document.getElementById('qCount').textContent!==${JSON.stringify(before)}`, 3000);
    } else if (await visible('done')) {
      if ((await text('#doneText')).includes('Semua modul utama selesai') && (await text('#doneNext')) === 'Lanjut ke Pendalaman') deepPrompt = true;
      if (!sawCrack && await ev("!!document.querySelector('#doneIc .doneegg .nest.live')&&/Retakan baru/.test(document.getElementById('doneIc').textContent)")) sawCrack = true;
      if (!sawHatch && (await text('#doneTitle')) === 'Telurmu siap menetas!') {
        // Belum menetas sebelum diketuk; tiap ketukan menambah retakan; ketukan ke-5 menetas.
        const notYet = await ev("!!document.querySelector('#doneIc .hatch.tap')&&!document.querySelector('#doneIc .hatch.open')&&/Ketuk telurnya/.test(document.getElementById('doneIc').textContent)");
        const cracks = [];
        for (let i = 0; i < 5; i++) { cracks.push(await ev("document.querySelectorAll('#doneIc .hatch .ns-cr path[stroke=\"#fff6d6\"]').length")); await ev("document.querySelector('#doneIc .hatch').click()"); await sleep(120); }
        // Ketukan ke-5 membuka momen terungkap layar penuh; telur di tempat baru menetas setelah ditutup.
        ungOpen = await waitFor("!document.getElementById('ungkap').hidden&&document.querySelectorAll('#ungSt .u-tile').length===16&&!document.querySelector('#doneIc .hatch.open')", 2000);
        const ungDone = await waitFor("!document.getElementById('ungOk').hidden", 30000);
        // Jujur: yang tersingkir persis urutan kecocokan dari jawaban, paling tidak cocok duluan; dua terakhir = dua teratas.
        const want = await ev("resultOf(JSON.parse(localStorage.getItem('tesKepribadian.v1')).c).fits.slice(1).reverse().map(f=>f.t).join(',')"), got = await ev("document.getElementById('ungSt').dataset.out");
        ungOrder = ungDone && got === want && got.split(',').length === 15;
        ungEnd = ungDone && await ev("(()=>{const F=resultOf(JSON.parse(localStorage.getItem('tesKepribadian.v1')).c).fits,st=document.getElementById('ungSt'),L=[...st.querySelectorAll('.u-ch')].map(e=>e.textContent).join('');return L==='INFP'&&[...st.querySelectorAll('.u-ch')].every(e=>getComputedStyle(e).opacity>.9)&&/Diplomat · cocok \\d+%/.test(st.querySelector('.u-fam').textContent)&&st.querySelector('.u-meta small').textContent.startsWith('Hampir: '+F[1].t)&&st.dataset.tight===(F[0].v-F[1].v<TIE_GAP?'1':'')&&!!st.querySelector('.u-chr svg.chr')&&document.activeElement===document.getElementById('ungOk')})()");
        if (!ungOrder) console.log('  urutan:', got, '| harus:', want);
        await ev("document.getElementById('ungOk').click()");
        sawHatch = notYet && cracks.every((c, i) => !i || c > cracks[i - 1]) && await waitFor("document.getElementById('ungkap').hidden&&!document.body.classList.contains('noscroll')&&!!document.querySelector('#doneIc .hatch.open .hc svg.chr')&&document.getElementById('doneTitle').textContent==='Telurmu menetas!'&&/Kenalan dengan karaktermu: INFP/.test(document.getElementById('doneText').textContent)", 4000);
      }
      if (!rasiDone) rasiDone = /Rasi \S+.* terkumpul · \d dari \d rasi/.test(await text('#doneRasiCap')) && (await ev("document.querySelectorAll('#doneRasi .st.on').length>0"));
      if (await ev("!document.getElementById('doneNext').hidden")) await click('#doneNext');
      else break;
    } else break;
  }
  check('setelah 4 modul utama, ditawari modul Pendalaman', deepPrompt);
  check('layar soal: telur mini ikut tumbuh', sawQEgg);
  check('layar soal: karakter tipe tidak pernah muncul selama tes (netral)', !charInQuiz);
  check('modul selesai: telur mendapat retakan baru', sawCrack);
  check('menetas: ketukan ke-5 membuka momen terungkap (peta 16 tipe), telur di tempat belum menetas', ungOpen);
  check('momen terungkap: urutan tersingkir persis urutan kecocokan dari jawaban (paling tidak cocok duluan)', ungOrder);
  check('momen terungkap: akhir menampilkan huruf INFP, family, kecocokan, tipe kedua; fokus ke tombol', ungEnd);
  check('modul utama terakhir: telur menetas setelah diketuk 5 kali (retak tiap ketukan) jadi karakter INFP', sawHatch);
  check('babak baru dibuka dengan kartu jeda berisi fakta dan pilihan istirahat', sawBreak);
  check('tonggak setengah jalan dirayakan', sawMile);
  check('modul selesai: rasi utuh dan jumlah rasi terkumpul', rasiDone);
  check('sisa soal terjawab lewat klik (188 utama + minimal 5 Pendalaman)', n >= 193, `terjawab ${n}`);
  check('layar akhir: tombol lanjut hilang, semua selesai termasuk Pendalaman', (await text('#doneText')).includes('termasuk Pendalaman'));
  await click('#doneRes');

  // D. Halaman hasil
  const h1 = await text('#res h1');
  check('hasil: tipe INFP-T dengan nama', h1.includes('INFP-T') && h1.includes('Tes QA'), h1);
  check('hasil: karakter INFP tampil di bawah judul (HP)', await ev("(()=>{const c=document.querySelector('#res .hchar.m[data-hchar=\"INFP\"]');return !!c&&getComputedStyle(c).display!=='none'&&!!c.querySelector('svg.chr')&&c.getBoundingClientRect().height>100})()"));
  await ev("document.querySelector('#res .hchar.m').click()");
  check('hasil: ketuk karakter membuatnya melompat', await ev("!!document.querySelector('#res .hchar.m .chr.hop')"));
  await ev("document.querySelector('#res .hchar-cap.m [data-hatch]').click()");
  const replayWait = await ev("!!document.querySelector('#res .hchar.m .hatch.tap')&&!document.querySelector('#res .hchar.m .hatch.open')");
  for (let i = 0; i < 5; i++) { await ev("document.querySelector('#res .hchar.m .hatch').click()"); await sleep(80); }
  const skipOk = await waitFor("!document.getElementById('ungkap').hidden&&!document.getElementById('ungSkip').hidden", 2000);
  // Animasi hanya bisa dilewati lewat tombol Lewati: ketukan di panggung (mis. ketuk telur terus-terusan) dan Esc tidak melewatinya.
  await waitFor("document.querySelectorAll('#ungSt .u-tile').length===16", 2000);
  for (let i = 0; i < 4; i++) { await ev("document.getElementById('ungSt').click()"); await sleep(30); }
  await cmd('Input.dispatchKeyEvent', {type: 'keyDown', key: 'Escape', code: 'Escape'});
  await sleep(150);
  check('momen terungkap: ketukan di panggung dan Esc tidak melewati animasi', skipOk && await ev("!document.getElementById('ungkap').hidden&&document.getElementById('ungOk').hidden&&!document.getElementById('ungSkip').hidden&&document.querySelectorAll('#ungSt .u-tile').length===16"));
  // Tombol suara: bisa dimatikan dan dinyalakan, pilihan disimpan.
  const sndOn = await ev("document.getElementById('ungSnd').getAttribute('aria-pressed')==='true'");
  await ev("document.getElementById('ungSnd').click()");
  const sndOff = await ev("document.getElementById('ungSnd').getAttribute('aria-pressed')==='false'&&document.getElementById('ungSnd').classList.contains('off')&&localStorage.getItem('tesKepribadian.suara')==='0'&&!document.getElementById('ungkap').hidden&&!document.getElementById('ungSkip').hidden");
  await ev("document.getElementById('ungSnd').click()");
  check('momen terungkap: suara menyala bawaan, bisa dimatikan/dinyalakan, pilihan disimpan, tidak melewati animasi', sndOn && sndOff && await ev("document.getElementById('ungSnd').getAttribute('aria-pressed')==='true'&&localStorage.getItem('tesKepribadian.suara')==='1'"));
  await ev("document.getElementById('ungSkip').click()");
  const skipped = skipOk && await waitFor("!document.getElementById('ungOk').hidden&&document.getElementById('ungSkip').hidden&&[...document.querySelectorAll('#ungSt .u-ch')].map(e=>e.textContent).join('')==='INFP'&&!document.querySelector('#ungSt .u-tile')", 1000);
  const vidBtn = skipped && await ev("!document.getElementById('ungVid').hidden&&/video/.test(document.getElementById('ungVid').textContent)");
  check('momen terungkap: di akhir ada tombol simpan jadi video', vidBtn);
  // Dialog video yang dibuka dari layar momen terungkap harus benar-benar terlihat (dulu ikut disembunyikan oleh layar terungkap).
  if (vidBtn) { await ev("document.getElementById('ungVid').click()"); await sleep(300); }
  check('video dari momen terungkap: dialognya terlihat di atas layar terungkap', vidBtn && await ev("(()=>{const b=document.getElementById('vidBox');return !b.hidden&&getComputedStyle(b).visibility==='visible'&&getComputedStyle(document.getElementById('vidCv')).visibility==='visible'})()"));
  await ev("document.getElementById('vidX').click()"); await sleep(100);
  await cmd('Input.dispatchKeyEvent', {type: 'keyDown', key: 'Escape', code: 'Escape'});
  check('diagnostik suara tidak tampil di luar mode developer', await ev("document.getElementById('ungDiag').hidden"));
  check('hasil: putar ulang menetas (menunggu diketuk)', replayWait && await waitFor("document.getElementById('ungkap').hidden&&!!document.querySelector('#res .hchar.m .hatch.open .hc svg.chr')", 3000));
  check('momen terungkap: tombol Lewati langsung ke akhir, Esc menutup', skipped);
  // Kurangi gerakan: momen terungkap langsung tampil di keadaan akhir, tanpa animasi peta.
  await cmd('Emulation.setEmulatedMedia', {features: [{name: 'prefers-reduced-motion', value: 'reduce'}]});
  await ev("document.querySelector('#res .hchar-cap.m [data-hatch]').click()");
  for (let i = 0; i < 5; i++) { await ev("document.querySelector('#res .hchar.m .hatch').click()"); await sleep(40); }
  const calmOk = await ev("!document.getElementById('ungkap').hidden&&!document.getElementById('ungOk').hidden&&!document.querySelector('#ungSt .u-tile')&&getComputedStyle(document.querySelector('#ungSt .u-meta')).opacity==='1'");
  await ev("document.getElementById('ungOk').click()");
  await cmd('Emulation.setEmulatedMedia', {features: []});
  check('momen terungkap: kurangi gerakan langsung ke keadaan akhir', calmOk && await ev("document.getElementById('ungkap').hidden"));
  check('hasil: 3 sel nyala berurutan, 13 redup', await ev("(()=>{const r=[...document.querySelectorAll('#ttRes .cell')].map(c=>c.dataset.rank);return r.filter(x=>x==='0').length===13&&['1','2','3'].every(k=>r.filter(x=>x===k).length===1)&&document.querySelector('#ttRes .cell[data-rank=\"1\"]').textContent.startsWith('INFP')})()"));
  check('hasil: semua bagian tampil (15 section: hero, 5 bab, penutup, simpan, 6 bagian angka, seberapa bisa dipegang)', (await ev("document.querySelectorAll('#res section').length")) === 15, await ev("document.querySelectorAll('#res section').length"));
  check('hasil: ringkasan kepribadian dari skor', /^Kamu .*waktu sendiri/.test(await text('#sumText')), await text('#sumText'));
  check('hasil: gambaran keseharian 5 kelompok, tiap kalimat ada dasarnya', await ev("(()=>{const s=document.querySelectorAll('#keseharian .sec');const li=[...document.querySelectorAll('#keseharian li')];return s.length===5&&li.length>=10&&li.every(l=>/Dasar: /.test(l.textContent))})()"));
  check('hasil: kalimat keseharian mengutip jawaban asli', await ev("document.querySelectorAll('#keseharian .quote').length>=5&&[...document.querySelectorAll('#keseharian .quote')].every(q=>/^Kamu (memilih|setuju|tidak setuju): “/.test(q.textContent))"));
  check('hasil: kekuatan, perlu diperhatikan, tips teman tampil', await ev("document.querySelectorAll('#kekuatan .c-tiles li').length>=4&&document.querySelectorAll('#jaga .c-watch li').length>=2&&document.querySelectorAll('#tips li').length>=3"));
  check('hasil web: alur bab berurutan (hook, Bab 1-5, penutup, simpan, angka)', await ev("(()=>{const ids=['ringkasan','kekuatan','catatan','keseharian','jaga','penutup','akhir','angka','pegang'].map(i=>document.getElementById(i));if(ids.some(x=>!x))return false;for(let i=1;i<ids.length;i++)if(!(ids[i-1].compareDocumentPosition(ids[i])&Node.DOCUMENT_POSITION_FOLLOWING))return false;return document.querySelector('.rhero').compareDocumentPosition(ids[0])&Node.DOCUMENT_POSITION_FOLLOWING})()"));
  check('hasil web: 3 temuan besar, sisanya ringkas, keseharian maks. 3 poin terbuka', await ev("(()=>{const big=document.querySelectorAll('#catatan .c-feat').length;const open=[...document.querySelectorAll('#keseharian .sec')].every(s=>s.querySelectorAll(':scope>ul>li').length<=3);return big===3&&open})()"));
  check('hasil web: yang perlu dijaga tidak diulang di keseharian', await ev("(()=>{const w=[...document.querySelectorAll('#jaga .c-watch b')].map(b=>b.textContent);return w.length>0&&[...document.querySelectorAll('#keseharian li')].every(l=>!w.some(t=>l.textContent.startsWith(t)))})()"));
  await click('#res [data-jump="catatan"]');
  check('hasil web: "Baca selengkapnya" di hook menggulir ke temuan', await waitFor("Math.abs(document.getElementById('catatan').getBoundingClientRect().top)<80", 3000));
  check('hasil: temuan khusus otomatis dari Pendalaman, lengkap dengan dasarnya', await ev("/Introvert murni/.test(document.getElementById('catatan').innerText)&&[...document.querySelectorAll('#catatan .ncard')].every(c=>/Dasar: /.test(c.textContent))"));
  check('hasil: ajakan Pendalaman tidak muncul kalau sudah dikerjakan', await ev("!document.getElementById('goDeep')"));
  check('hasil: warna halaman mengikuti palet tipe (INFP)', (await ev("document.getElementById('res').style.getPropertyValue('--fam')")) === C0.typePal('INFP', true).a);
  check('hasil: hook "Yang paling khas darimu" tampil', await ev("!!document.querySelector('#res .hook b')&&document.querySelector('#res .hook b').textContent.length>3"));
  check('cetak: alur cerita PDF (5 bab + penutup) hanya untuk PDF', await ev("(()=>{const st=document.querySelector('#res .story');return !!st&&getComputedStyle(st).display==='none'&&st.querySelectorAll('.spage').length>=6&&/Yang membuatmu kuat/.test(st.textContent)})()"));
  check('cetak: judul tipe bergradien di sampul berupa gambar PNG (transparan, aman dicetak di HP)', await waitFor("(()=>{const i=document.getElementById('pcType');return !!i&&i.tagName==='IMG'&&i.dataset.ok==='1'&&i.naturalWidth===1800})()", 4000));
  check('cetak: sampul dengan tipe dan hook, hanya untuk PDF', await ev("(()=>{const c=document.querySelector('#res .pcover');return !!c&&getComputedStyle(c).display==='none'&&/INFP/.test(c.textContent)&&/Yang paling khas darimu/.test(c.textContent)})()"));
  check('hasil: belum ada perbandingan riwayat (baru 1 tes)', await ev("!document.getElementById('riwayat')"));
  check('hasil: nggak ada NaN/undefined/null', await ev("!/NaN|undefined|null|Infinity/.test(document.getElementById('res').innerText)"));
  check('hasil: urutan fungsi Fi duluan', (await text('#res .grid2 .frow b')) === 'Fi');
  // Penjelasan istilah
  check('penjelasan: "Tim di kepalamu" 4 kartu dengan ikon SVG, kapten = fungsi teratas dengan nama aslinya', await ev("(()=>{const t=[...document.querySelectorAll('#res .team .tm')];return t.length===4&&t[0].textContent.includes('Kapten')&&t[0].textContent.includes('Fi · Introverted Feeling')&&t[3].textContent.includes('Titik Buta')&&t.every(k=>k.querySelector('.tm-i svg.ik'))})()"));
  check('penjelasan: tanpa emoji di bagian angka', await ev("!/\\p{Extended_Pictographic}/u.test(document.getElementById('angka').parentElement.textContent)"));
  check('penjelasan: tiap fungsi punya nama ramah, penjelasan tertutup dulu', await ev("(()=>{const r=[...document.querySelectorAll('#res .grid2 .frow.xrow')].filter(b=>b.querySelector('.fn-n'));return r.length===8&&r.every(b=>b.nextElementSibling.hidden&&b.getAttribute('aria-expanded')==='false')})()"));
  await ev("document.querySelector('#res .grid2 .frow.xrow').click()");
  check('penjelasan: ketuk fungsi membuka arti dan contoh', await ev("(()=>{const b=document.querySelector('#res .grid2 .frow.xrow'),x=b.nextElementSibling;return b.getAttribute('aria-expanded')==='true'&&!x.hidden&&/Contoh:/.test(x.textContent)&&/andalanmu/.test(x.textContent)})()"));
  await ev("document.querySelector('#res .grid2 .frow.xrow').click()");
  check('penjelasan: ketuk lagi menutup', await ev("document.querySelector('#res .grid2 .frow.xrow').nextElementSibling.hidden"));
  await ev("document.querySelector('#res .facet.xrow').click()");
  check('penjelasan: facet Step II menjelaskan kedua kutub dan arah condong', await ev("(()=>{const x=document.querySelector('#res .facet.xrow').nextElementSibling;return !x.hidden&&x.querySelectorAll('p').length===3&&/Kamu (condong ke|di tengah)/.test(x.textContent)})()"));
  check('penjelasan: kartu Big Five menjelaskan sifat dan arti skormu', await ev("(()=>{const c=[...document.querySelectorAll('#res .b5card')];return c.length===5&&c.every(k=>k.querySelector('.b5a').textContent.length>20&&/Skormu (tinggi|sedang|rendah)/.test(k.querySelector('.b5me').textContent))&&c.every(k=>k.querySelectorAll('.xrow').length===6)})()"));
  check('HP: nggak ada scroll ke samping (hasil)', await noOverflow());
  await shot('03-hasil-hp');

  // E. Simpan & download
  await click('#dlJson');
  const jf = await waitFile('.json');
  let jd = null; try { jd = JSON.parse(fs.readFileSync(jf, 'utf8')); } catch {}
  check('download file jawaban (.json) versi 3, per id soal', jd && jd.app === 'tes-kepribadian' && jd.v === 3 && jd.name === 'Tes QA' && Object.keys(jd.c).length >= 194 && C0.MODS.every(m => m.items.every(it => C0.valid(jd.c[it.id]))), jf || 'tidak ada file');
  check('nama file jawaban aman', jf && path.basename(jf) === 'jawaban-peta-kepribadian-tes-qa.json', jf);
  await click('#dlCard');
  check('kartu PNG tampil di halaman, ukuran story 1080x1920', await waitFor("(()=>{const i=document.getElementById('cardPrev');return !i.hidden&&i.naturalWidth===1080&&i.naturalHeight===1920})()", 8000));
  const px = `(()=>{const i=document.getElementById('cardPrev'),c=document.createElement('canvas');c.width=i.naturalWidth;c.height=i.naturalHeight;const x=c.getContext('2d');x.drawImage(i,0,0);return [...x.getImageData(30,700,1,1).data].slice(0,3).join(',')})()`;
  // Gaya bawaan (Karakter): latar bawah kartu = warna permukaan gelap tipe INFP, persis.
  const pxK = px.replace('getImageData(30,700,1,1)', 'getImageData(30,1760,1,1)');
  const surfDark = await ev("(()=>{const h=typeSurf('INFP',true).bg;return [1,3,5].map(i=>parseInt(h.slice(i,i+2),16)).join(',')})()");
  check('kartu PNG ikut tema gelap', (await ev(pxK)) === surfDark, `${await ev(pxK)} vs ${surfDark}`);
  const pf = await waitFile('.png');
  await click('#res .hshare .btn');
  check('pratinjau kartu langsung tampil, contoh kecil tiap gaya tergambar', await waitFor("[...document.querySelectorAll('#akhir canvas[data-thumb]')].every(c=>{const d=c.getContext('2d').getImageData(45,80,1,1).data;return d[3]>0})", 8000));
  check('pilihan gaya kartu: 8 gaya tersedia, Karakter bawaan', (await ev("document.querySelectorAll('[data-card-style]').length")) === 8 && (await ev("document.querySelector('[data-card-style=\"karakter\"]').getAttribute('aria-pressed')")) === 'true');
  await ev("document.getElementById('cardPrev').src=''");
  await click('[data-card-style="takaran"]');
  // Kalau gagal, catat keadaannya supaya akar masalah di CI bisa dilacak (cek ini pernah gagal sesekali hanya di CI).
  const styleOk = await waitFor("localStorage.getItem('tesKepribadian.kartu')==='takaran'&&document.getElementById('cardPrev').naturalHeight>=960", 6000);
  // Ganti gaya saat kartu sebelumnya masih diubah ke PNG (unduhan): pratinjau harus tetap gaya terakhir, tidak tertimpa hasil lama.
  {const before = styleOk;
   await click('#dlCard'); await click('[data-card-style="mozaik"]');
   const got = await waitFor("localStorage.getItem('tesKepribadian.kartu')==='mozaik'&&document.getElementById('cardPrev').naturalWidth===540", 6000);
   await sleep(2500);
   check('ganti gaya saat kartu sedang diunduh: pratinjau tetap gaya terakhir', before && got && (await ev("document.getElementById('cardPrev').naturalWidth")) === 540, String(await ev("document.getElementById('cardPrev').naturalWidth")));
   await click('[data-card-style="takaran"]'); await waitFor("document.getElementById('cardPrev').naturalHeight>=960", 6000);}
  // Unduh lalu pratinjau gaya yang SAMA dimuat ulang di latar (mis. popup dibuka, font selesai): hasil unduhan ukuran penuh tetap dipakai untuk pratinjau (tekan lama untuk simpan di HP).
  {await click('#dlCard'); await click('[data-card-style="takaran"]');
   const full = await waitFor("document.getElementById('cardPrev').naturalWidth===1080", 8000);
   await sleep(1500);
   check('unduh lalu pratinjau gaya yang sama dimuat ulang: pratinjau tetap ukuran penuh', full && (await ev("document.getElementById('cardPrev').naturalWidth")) === 1080, String(await ev("document.getElementById('cardPrev').naturalWidth")));}

  check('ganti gaya kartu: tersimpan dan kartu dibuat ulang', styleOk, styleOk ? '' : await ev("(()=>{const i=document.getElementById('cardPrev');return JSON.stringify({kartu:localStorage.getItem('tesKepribadian.kartu'),src:(i.getAttribute('src')||'').slice(0,30),complete:i.complete,w:i.naturalWidth,h:i.naturalHeight,hidden:i.hidden,connected:i.isConnected,msg:document.getElementById('copyMsg').textContent,fonts:document.fonts&&document.fonts.status,akhirOpen:document.getElementById('akhir').classList.contains('open')})})()"));
  await click('[data-card-style="poster"]');
  check('download kartu PNG valid', pf && fs.readFileSync(pf).subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])), pf || 'tidak ada file');
  if (pf) fs.copyFileSync(pf, path.join(OUT, '04-kartu.png'));
  await click('#copy');
  check('salin ringkasan (clipboard atau kotak manual)', await waitFor("(()=>{const m=document.getElementById('copyMsg').textContent;const b=document.getElementById('copyBox');return m.includes('disalin')||(!b.hidden&&b.value.includes('INFP-T'))})()", 3000));
  await ev("document.getElementById('copyMsg').textContent='';document.getElementById('copyBox').hidden=true");
  await click('#shareLink');
  check('salin link hasil', await waitFor("(()=>{const m=document.getElementById('copyMsg').textContent;const b=document.getElementById('copyBox');return m.includes('Link hasil sudah disalin')||(!b.hidden&&/#h=[A-Za-z0-9_-]+$/.test(b.value))})()", 3000));

  // F. Mode cetak (PDF)
  await cmd('Emulation.setEmulatedMedia', {media: 'print'});
  check('cetak: latar ikut tema gelap, diberi semburat warna tipe', await ev("(()=>{const m=getComputedStyle(document.body).backgroundColor.match(/\\d+/g).map(Number);const s=typeSurf('INFP',true).bg;return m.every(v=>v<40)&&getComputedStyle(document.body).backgroundColor===`rgb(${parseInt(s.slice(1,3),16)}, ${parseInt(s.slice(3,5),16)}, ${parseInt(s.slice(5,7),16)})`&&document.getElementById('pageStyle').textContent.includes(s)})()"));
  check('cetak: tombol & footer disembunyikan, hasil tampil', await ev("getComputedStyle(document.querySelector('#res .noprint')).display==='none'&&getComputedStyle(document.querySelector('footer')).display==='none'&&getComputedStyle(document.getElementById('res')).display!=='none'"));
  await ev("window.dispatchEvent(new Event('beforeprint'))");
  check('cetak: karakter di kiri bawah sampul (di bawah kotak teks, kiri cap family) dan melambai di penutup', await waitFor("(()=>{const c=document.getElementById('pcChar'),w=document.querySelector('.s-wave');const hk=document.querySelector('.pc-hook'),st=document.getElementById('pcStamp').getBoundingClientRect(),cr=c&&c.getBoundingClientRect();return !!c&&c.src.startsWith('data:image/svg+xml')&&c.naturalWidth>0&&!!w&&w.naturalWidth>0&&getComputedStyle(c).display!=='none'&&(!hk||cr.top>=hk.getBoundingClientRect().bottom-1)&&cr.right<st.left})()", 4000));
  check('cetak: saat akan mencetak, sampul punya motif khas tipe dan cap family', await waitFor("(()=>{const m=document.getElementById('pcMotif'),s=document.getElementById('pcStamp');return !!m&&m.tagName==='IMG'&&m.dataset.ok==='1'&&m.naturalWidth===1240&&!!s&&s.tagName==='IMG'&&s.dataset.ok==='1'&&/Diplomat/.test(s.alt)})()", 5000));
  check('cetak: tabel skor rinci ikut kebuka', await ev("[...document.querySelectorAll('#res details')].every(d=>d.open)"));
  check('cetak: detail ikut di PDF (kartu tim, arti 8 fungsi, arti kutub facet, arti facet Big Five), ketuk facet tidak dobel', await ev("(()=>{const x=document.querySelector('#res .facet.xrow').nextElementSibling,fx=[...document.querySelectorAll('#res .xp.fx')];return !x.hidden&&getComputedStyle(x).display==='none'&&getComputedStyle(document.querySelector('#res .team')).display!=='none'&&fx.length===8&&fx.every(e=>getComputedStyle(e).display==='block')&&getComputedStyle(document.querySelector('#res .ol')).display==='block'&&document.querySelectorAll('#res .ol-b5').length===30&&getComputedStyle(document.querySelector('#res .ol-b5')).display==='block'})()"));
  const pdf = await cmd('Page.printToPDF', {printBackground: true});
  fs.writeFileSync(path.join(OUT, '05-hasil.pdf'), Buffer.from(pdf.data, 'base64'));
  check('cetak PDF berhasil', pdf.data.length > 10000);
  await cmd('Emulation.setEmulatedMedia', {media: ''});

  // G. Muat ulang: progres tetap ada
  await load();
  check('muat ulang: 5 modul tetap selesai', (await ev("document.querySelectorAll('#mods .mod.ok').length")) === 5);
  // Kartu diunduh segera setelah hasil dibuka, sebelum pratinjau latar (sekitar 2,5 detik kemudian) jalan:
  // pratinjau latar gaya yang sama tidak boleh menimpa hasil unduhan ukuran penuh dengan versi 540 px.
  {await click('#goRes'); await ev("document.getElementById('dlCard').click()");
   const full = await waitFor("document.getElementById('cardPrev').naturalWidth===1080", 8000);
   await sleep(4500);
   check('kartu diunduh sebelum pratinjau latar jalan: pratinjau tetap ukuran penuh', full && (await ev("document.getElementById('cardPrev').naturalWidth")) === 1080, String(await ev("document.getElementById('cardPrev').naturalWidth")));
   await load();}
  check('riwayat: 1 hasil tersimpan otomatis', (await ev("document.querySelectorAll('#hist .hrow').length")) === 1);
  check('riwayat: tiap hasil punya karakter mini', await ev("!!document.querySelector('#hist .hrow .hmini svg.chr')"));
  check('muat ulang: nama tetap', (await ev("document.getElementById('nama').value")) === 'Tes QA');
  check('"Lihat hasil" aktif', await ev("!document.getElementById('goRes').disabled"));

  // H. Ulangi modul butuh 2 tap
  await click('#mods button[data-m="1"]');
  check('ulangi: tap pertama hanya minta konfirmasi', (await text('#mods button[data-m="1"]')) === 'Ketuk lagi untuk mengulang' && (await visible('home')));
  check('ulangi: jawaban belum terhapus', (await ev("document.querySelectorAll('#mods .mod.ok').length")) === 5);

  // I. Hapus semua
  await click('#askReset');
  check('hapus: muncul konfirmasi', await visible('confirmReset'));
  await click('#noReset');
  check('hapus: batal tidak menghapus apa-apa', (await ev("document.querySelectorAll('#mods .mod.ok').length")) === 5);
  await click('#askReset'); await click('#doReset');
  check('hapus: semua modul kosong lagi', (await ev("[...document.querySelectorAll('#mods small')].slice(0,4).every(s=>s.textContent.includes('belum dimulai'))&&/Terbuka setelah 4 modul utama/.test(document.querySelectorAll('#mods small')[4].textContent)")));
  check('hapus: "Lihat hasil" mati lagi', await ev("document.getElementById('goRes').disabled"));
  check('mulai tes baru: nama tetap, hasil lama ada di riwayat', (await ev("document.getElementById('nama').value")) === 'Tes QA' && (await ev("document.querySelectorAll('#hist .hrow').length")) === 1);
  await click('#hist [data-hv="0"]');
  check('riwayat: lihat hasil lama dalam mode lihat', await waitFor("!document.getElementById('res').hidden&&!document.getElementById('viewBar').hidden&&/hasil tes/.test(document.getElementById('viewText').textContent)&&document.querySelector('#res h1').textContent.includes('INFP-T')", 3000));
  check('riwayat: jawaban aktif tetap kosong saat melihat riwayat', await ev("Object.keys(JSON.parse(localStorage.getItem('tesKepribadian.v1')).c).length===0"));
  await click('#viewMine');
  check('riwayat: kembali ke beranda tanpa mengubah apa pun', (await visible('home')) && (await ev("document.getElementById('goRes').disabled")));
  await click('#hist [data-hd="0"]');
  check('riwayat: hapus minta ketuk dua kali', (await text('#hist [data-hd="0"]')) === 'Ketuk lagi untuk hapus' && (await ev("document.querySelectorAll('#hist .hrow').length")) === 1);

  // J. Buka file jawaban
  if (jf) {
    await setFile(jf);
    check('buka file jawaban: hasil langsung muncul lagi', await waitFor("!document.getElementById('res').hidden&&document.querySelector('#res h1').textContent.includes('INFP-T')", 4000));
  }
  await click('#resHome');
  const bad = path.join(DL, 'rusak.json'); fs.writeFileSync(bad, '{"bukan":"file kita"');
  await setFile(bad);
  check('buka file rusak: pesan error, nggak crash', await waitFor("document.getElementById('fileMsg').textContent.includes('bukan file jawaban')", 3000));

  // K. Hasil sebagian (cuma Big Five)
  const C = loadCore();
  const part = path.join(DL, 'sebagian.json');
  fs.writeFileSync(part, JSON.stringify(C.exportData('', C.canon({...C.emptyAns(), big5: answersFor(C, 'INTJ').big5}))));
  await setFile(part);
  check('hasil sebagian: judul "Hasil sementara" + Big Five', await waitFor("!document.getElementById('res').hidden&&document.querySelector('#res h1').textContent==='Hasil sementara'&&/Big Five/.test(document.getElementById('res').innerText)", 4000));
  // Kasus family beda: tipe dari fungsi ≠ family dari huruf
  const mixed = path.join(DL, 'campur.json');
  const mx = answersFor(C, 'INFP'); const tp = answersFor(C, 'INTP');
  fs.writeFileSync(mixed, JSON.stringify(C.exportData('', C.canon({inti: tp.inti, facet: tp.facet, big5: mx.big5, fungsi: mx.fungsi}))));
  await click('#resHome'); await setFile(mixed);
  await waitFor("!document.getElementById('res').hidden", 4000);
  check('family beda: ada penjelasan kenapa', await ev("/peluang terbesar ada di/.test(document.getElementById('res').innerText)"));
  check('huruf vs fungsi beda: kotak "Kenapa …" menjelaskan dengan skor', await ev("(()=>{const w=document.querySelector('#res .rhero .why');return !!w&&/Kenapa \\w{4}, bukan INTP\\?|\\w{4} atau INTP\\?/.test(w.textContent)&&/Dari 4 huruf saja hasilmu INTP/.test(w.textContent)&&/50:50/.test(w.textContent)})()"), await text('#res .rhero .why'));
  check('huruf vs fungsi beda: penjelasan ikut di PDF (Bab 1) dan tanda di sampul', await ev("!!document.querySelector('#res .story .s-why')&&/INTP/.test(document.querySelector('#res .pcover .pc-tie').textContent)"));
  await click('#resHome'); await setFile(part); await waitFor("!document.getElementById('res').hidden", 4000);
  check('hasil sebagian: nggak ada NaN', await ev("!/NaN|undefined|Infinity/.test(document.getElementById('res').innerText)"));
  await click('#dlCard');
  check('hasil sebagian: kartu PNG tetap bisa dibuat', await waitFor("(()=>{const i=document.getElementById('cardPrev');return !i.hidden&&i.naturalWidth===1080})()", 8000));

  // K2. File versi 1 (soal facet lama): beranda + pesan, facet perlu dijawab ulang
  const old = path.join(DL, 'lama.json'); const full = answersFor(C, 'INFP');
  const fc = C.canon(full), v2 = Object.fromEntries(Object.entries(C.LAYOUT_V2).map(([m, ids]) => [m, ids.map(raw => { const fl = raw[0] === '~', v = fc[fl ? raw.slice(1) : raw]; return C.valid(v) ? (fl ? 6 - v : v) : 0; })]));
  const oldData = {app: 'tes-kepribadian', v: 1, name: 'Lama', ans: {inti: v2.inti, facet: new Array(40).fill(3), big5: v2.big5, fungsi: v2.fungsi}};
  fs.writeFileSync(old, JSON.stringify(oldData)); const oldMissing = C.sanitizeImport(oldData).missing;
  await click('#resHome'); await setFile(old);
  check(`file versi 1: buka beranda dan beri tahu ${oldMissing} soal yang perlu dijawab`, await waitFor(`!document.getElementById('home').hidden&&/versi lama.* ${oldMissing} soal yang perlu kamu jawab lagi/.test(document.getElementById('fileMsg').textContent)`, 4000), await text('#fileMsg'));
  check('file versi 1: modul Facet terisi sebagian (15/45)', (await text('#mods .mod:nth-child(2) small')).includes('15/45 dijawab'), await text('#mods .mod:nth-child(2) small'));
  // K2b. Pengguna versi lama yang datanya tersimpan di browser (bukan lewat file): dimigrasi diam-diam, tapi diberi tahu.
  await ev(`localStorage.setItem('tesKepribadian.v1',JSON.stringify(${JSON.stringify({name: 'Lama', ans: oldData.ans})}))`); await load();
  check(`data browser versi lama: beranda memberi tahu ${oldMissing} soal yang perlu dijawab`, await waitFor(`!document.getElementById('home').hidden&&/diperbarui, jadi ${oldMissing} soal perlu kamu jawab lagi/.test(document.getElementById('fileMsg').textContent)`, 4000), await text('#fileMsg'));

  // K3. Catatan khusus dari file, termasuk teks berbahaya yang harus tampil sebagai teks
  const withNotes = path.join(DL, 'catatan.json');
  fs.writeFileSync(withNotes, JSON.stringify(C.exportData('Contoh', C.canon(full), {summary: 'Ringkasan khusus <b>tebal</b>', notes: [{tag: 'Pola 1', title: 'Judul catatan', text: '<img src=x onerror="window.__xss=1">isi'}]})));
  await setFile(withNotes);
  await waitFor("!document.getElementById('res').hidden", 4000);
  check('catatan khusus: bagian "Temuan khusus" tampil', await ev("!!document.getElementById('catatan')&&/Judul catatan/.test(document.getElementById('catatan').innerText)"));
  check('catatan khusus: ringkasan dari file dipakai, ringkasan otomatis tetap ada', (await text('#sumText')).startsWith('Ringkasan khusus <b>tebal</b>') && /Ringkasan otomatis/.test(await text('#ringkasan')));
  check('catatan khusus: HTML tidak dijalankan', await ev("!document.querySelector('#res img:not(#cardPrev):not(#pcType):not(#pcMotif):not(#pcStamp):not(#pcChar):not(.s-wave)')&&!document.querySelector('#sumText b')&&!window.__xss"));
  await click('#dlJson');
  const nf = await waitFile('jawaban-peta-kepribadian-contoh.json');
  check('catatan khusus ikut tersimpan di file jawaban', nf && JSON.parse(fs.readFileSync(nf, 'utf8')).notes?.[0]?.title === 'Judul catatan');

  // K4. Link hasil: dilihat tanpa menimpa jawaban sendiri
  if (jf) { await click('#resHome'); await setFile(jf); await waitFor("!document.getElementById('res').hidden", 4000); }
  const other = C.sanitizeImport(C.exportData('Teman', C.canon(answersFor(C, 'ESTJ', 'A')), {notes: [{title: 'Catatan teman', text: 'x'}]}));
  const goto = async url => { await cmd('Page.navigate', {url: 'about:blank'}); await sleep(100); const done = new Promise(r => listeners.push(function f(m) { if (m.sessionId === S && m.method === 'Page.loadEventFired') { listeners.splice(listeners.indexOf(f), 1); r(); } })); await cmd('Page.navigate', {url}); await done; await sleep(200); };
  await goto(BASE + '#h=' + C.encodeShare(other));
  check('link hasil: tampil mode lihat dengan banner', await waitFor("!document.getElementById('res').hidden&&!document.getElementById('viewBar').hidden&&/Teman/.test(document.getElementById('viewText').textContent)", 4000));
  check('link hasil: menampilkan hasil orang itu (ESTJ-A) dan catatannya', (await text('#res h1')).includes('ESTJ-A') && /Catatan teman/.test(await text('#catatan')));
  check('link hasil: jawaban di browser ini tidak berubah', await ev("JSON.parse(localStorage.getItem('tesKepribadian.v1')).name==='Tes QA'"));
  await click('#viewMine');
  check('link hasil: "Kerjakan tesmu sendiri" kembali ke beranda dengan data sendiri', (await visible('home')) && !(await ev('location.hash')) && (await ev("document.getElementById('nama').value")) === 'Tes QA' && (await ev("document.querySelectorAll('#mods .mod.ok').length")) === 5);
  await goto(BASE + '#h=' + C.encodeShare(other));
  await click('#viewSave');
  check('link hasil: simpan minta konfirmasi kalau browser sudah berisi jawaban', await visible('viewConfirm'));
  await click('#viewSaveYes');
  check('link hasil: setelah disimpan jadi data browser ini', await waitFor("document.getElementById('viewBar').hidden&&JSON.parse(localStorage.getItem('tesKepribadian.v1')).name==='Teman'&&!location.hash", 3000));
  check('riwayat: hasil kedua memunculkan tabel perbandingan', await ev("!!document.getElementById('riwayat')&&/ESTJ-A/.test(document.getElementById('riwayat').innerText)&&/INFP-T/.test(document.getElementById('riwayat').innerText)&&/berubah/.test(document.getElementById('riwayat').innerText)"));
  check('pintas: tombol Riwayat di kanan atas menampilkan jumlah tes', await ev("(()=>{const b=document.getElementById('topHist');return !b.hidden&&+document.getElementById('topHistN').textContent===JSON.parse(localStorage.getItem('tesKepribadian.riwayat')).length&&b.getBoundingClientRect().right>innerWidth/2})()"));
  check('riwayat tidak lagi ditaruh di bawah beranda', await ev("!document.querySelector('#home #hist')"));
  await click('#topHist');
  check('pintas: tombol Riwayat membuka popup riwayat', await waitFor("document.getElementById('histSheet').classList.contains('open')&&!document.getElementById('sheetBd').hidden&&document.querySelectorAll('#hist .hrow').length>=1", 3000));
  check('riwayat di HP: info selebar baris, tombol di bawahnya', await ev("(()=>{if(innerWidth>600)return true;const r=document.querySelector('#hist .hrow'),i=r.firstElementChild.getBoundingClientRect(),w=r.getBoundingClientRect().width,bt=r.querySelector('.btn').getBoundingClientRect();return i.width>=w*.95&&bt.top>=i.bottom-1})()"));
  await ev("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))");
  check('popup tertutup dengan Esc', await waitFor("!document.querySelector('.sheet.open')&&document.getElementById('sheetBd').hidden", 2000));
  await click('#goRes');
  check('hasil: dok (beranda, ke atas, bagikan) tidak dobel selama tombol atas terlihat', await waitFor("document.querySelector('#res .dock').classList.contains('dock-off')", 2000));
  await ev("window.scrollTo(0,2500)"); await sleep(200); await ev("window.scrollBy(0,-120)"); await sleep(400);
  check('hasil: dok muncul setelah tombol atas lewat dan saat menggulir ke atas', await ev("(()=>{const f=document.querySelector('#res .dock');const r=f.getBoundingClientRect();return getComputedStyle(f).position==='fixed'&&!f.classList.contains('dock-off')&&!document.body.classList.contains('sc-down')&&r.bottom<=innerHeight&&r.top>0&&!!f.querySelector('[data-home]')&&!!f.querySelector('[data-top]')&&!!f.querySelector('.fab')})()"));
  await click('#res .dock [data-top]');
  check('dok: tombol ke atas menggulir ke awal hasil', await waitFor("scrollY<5", 3000));
  check('hasil: tombol Simpan & bagikan ada di atas halaman hasil', await ev("!!document.querySelector('#res .rhero .hshare [data-sheet=akhir]')"));
  // Video momen terungkap untuk Story: frame deterministik, rekaman sungguhan (±15 detik) berisi video, tombol simpan, bisa ditutup.
  {
    const same = await ev("(async()=>{const R=resultOf(JSON.parse(localStorage.getItem('tesKepribadian.v1')).c);const S=await REVEAL_VIDEO.prepare({type:R.type,fits:R.fits,name:'A',site:'x'});const d=t=>{const c=document.createElement('canvas');c.width=720;c.height=1280;REVEAL_VIDEO.frame(c.getContext('2d'),S,t);return c.toDataURL()};return d(4.2)===d(4.2)&&d(4.2)!==d(10.8)})()");
    check('video: frame sama untuk waktu yang sama, beda untuk waktu berbeda', same);
    await ev("document.querySelector('#res .rhero .hshare [data-sheet=akhir]').click()"); await sleep(400);
    const hasMake = await ev("!!document.getElementById('vidMake')");
    if (hasMake) await ev("document.getElementById('vidMake').click()");
    const recOk = hasMake && await waitFor("!document.getElementById('vidV').hidden&&/^blob:/.test(document.getElementById('vidV').src)", 40000);
    const vinfo = recOk ? await ev("(async()=>{const b=await (await fetch(document.getElementById('vidV').src)).blob();return b.type+' '+b.size})()") : '';
    check('video: tombol Video untuk Story merekam video 9:16 sungguhan (' + vinfo + ')', recOk && /^video\/(mp4|webm) \d+$/.test(vinfo) && +vinfo.split(' ')[1] > 200000 && await ev("!document.getElementById('vidSave').hidden&&document.getElementById('vidCv').hidden"));
    await ev("document.getElementById('vidX').click()");
    check('video: dialog bisa ditutup', await ev("document.getElementById('vidBox').hidden&&!document.getElementById('vidV').getAttribute('src')"));
    await ev("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))"); await sleep(200);
  }
  await click('#res .fab');
  check('Bagikan membuka popup simpan & bagikan', await waitFor("document.getElementById('akhir').classList.contains('open')&&getComputedStyle(document.getElementById('akhir')).position==='fixed'", 3000));
  await click('#sheetBd');
  check('popup tertutup saat latar diklik', await waitFor("!document.getElementById('akhir').classList.contains('open')", 2000));
  await click('#res .dock [data-home]');
  check('dok: tombol beranda kembali ke beranda', await waitFor("!document.getElementById('home').hidden", 2000));
  await click('#goRes'); await click('#brandHome');
  check('logo di bilah atas kembali ke beranda', await waitFor("!document.getElementById('home').hidden", 2000));
  await click('#goShare');
  check('pintas: Simpan & bagikan di beranda membuka hasil dengan popup bagikan', await waitFor("!document.getElementById('res').hidden&&document.getElementById('akhir').classList.contains('open')", 3000));
  await click('#akhir .sheet-x');
  await goto(BASE + '#h=rusak123456');
  check('link hasil rusak: pesan, tidak crash', await waitFor("!document.getElementById('home').hidden&&/tidak valid/.test(document.getElementById('fileMsg').textContent)", 3000));
  if (jf) { await setFile(jf); await waitFor("!document.getElementById('res').hidden", 4000); }

  // L. Laptop + ganti tema
  if (jf) { await click('#resHome'); await setFile(jf); await waitFor("!document.getElementById('res').hidden", 4000); }
  await viewport(1280, 900, false);
  check('laptop: nggak ada scroll ke samping (hasil)', await noOverflow());
  await shot('06-hasil-laptop-gelap');
  const darkCell = await ev("getComputedStyle(document.querySelector('#nestHome .ns-egg')).boxShadow");
  const darkTop = await ev("document.querySelector('#ttRes .cell[data-rank=\"1\"]').style.background");
  await click('#res [data-theme-set="light"]');
  await sleep(150);
  check('tema terang: latar putih', (await ev("getComputedStyle(document.body).backgroundColor")) === 'rgb(255, 255, 255)');
  check('tema terang: tombol di hasil & di atas sama-sama aktif', (await ev(`[...document.querySelectorAll('[data-theme-set="light"]')].every(b=>b.getAttribute('aria-pressed')==='true')`)));
  check('tema terang: kaca telur beranda ikut ganti', (await ev("getComputedStyle(document.querySelector('#nestHome .ns-egg')).boxShadow")) !== darkCell);
  check('tema terang: warna tabel hasil ikut ganti', (await ev("document.querySelector('#ttRes .cell[data-rank=\"1\"]').style.background")) !== darkTop);
  await click('#dlCard');
  check('kartu PNG ikut tema terang', await waitFor(`(${px})==='255,255,255'`, 6000));
  await cmd('Emulation.setEmulatedMedia', {media: 'print'});
  check('cetak tema terang: latar terang dengan semburat tipe', await ev("(()=>{const m=getComputedStyle(document.body).backgroundColor.match(/\\d+/g).map(Number);return m.every(v=>v>240)&&document.getElementById('pageStyle').textContent.includes(typeSurf(document.querySelector('#res .code').textContent.slice(0,4),false).bg)})()"));
  const pdf2 = await cmd('Page.printToPDF', {printBackground: true});
  fs.writeFileSync(path.join(OUT, '05b-hasil-terang.pdf'), Buffer.from(pdf2.data, 'base64'));
  await cmd('Emulation.setEmulatedMedia', {media: ''});
  await shot('07-hasil-laptop-terang');
  await load();
  check('tema terang tetap setelah muat ulang', (await ev("document.documentElement.dataset.theme")) === 'light');
  check('laptop: telur di kanan judul', await ev("(()=>{const a=document.getElementById('nestHome').getBoundingClientRect(),b=document.querySelector('#home h1').getBoundingClientRect();return a.left>b.right-1&&a.top<b.bottom+200})()"));
  await shot('08-beranda-laptop-terang');
  await click('.topbar [data-theme-set="dark"]');
  check('balik ke tema gelap dari tombol atas', (await ev("getComputedStyle(document.body).backgroundColor")) === 'rgb(18, 16, 25)');

  // Font dari Google menggantung (sinyal lemah): kartu tetap muncul dengan font cadangan, tidak menunggu selamanya.
  const fakeCss = Buffer.from('@font-face{font-family:Manrope;font-weight:400 800;src:url(https://fonts.gstatic.com/e2e-menggantung.woff2)}').toString('base64');
  const hang = m => { if (m.sessionId === S && m.method === 'Fetch.requestPaused' && m.params.request.url.includes('fonts.googleapis.com')) cmd('Fetch.fulfillRequest', {requestId: m.params.requestId, responseCode: 200, responseHeaders: [{name: 'Content-Type', value: 'text/css'}], body: fakeCss}).catch(() => {}); };
  listeners.push(hang);
  await cmd('Network.enable'); await cmd('Network.setCacheDisabled', {cacheDisabled: true});
  await cmd('Fetch.enable', {patterns: [{urlPattern: '*fonts.googleapis.com*'}, {urlPattern: '*fonts.gstatic.com*'}]});
  // Event load bisa ikut tertahan font yang menggantung, jadi tunggu tombolnya saja.
  await cmd('Page.navigate', {url: BASE}); await waitFor("!!document.getElementById('goRes')&&!document.getElementById('goRes').disabled&&typeof refreshCard!=='undefined'", 10000);
  await click('#goRes'); await click('#res .hshare .btn');
  check('font menggantung: pratinjau dan contoh kartu tetap muncul', await waitFor("document.fonts.status==='loading'&&document.getElementById('cardPrev').naturalHeight>=960&&[...document.querySelectorAll('#akhir canvas[data-thumb]')].every(c=>c.getContext('2d').getImageData(45,80,1,1).data[3]>0)", 8000));
  listeners.splice(listeners.indexOf(hang), 1); await cmd('Fetch.disable'); await cmd('Network.setCacheDisabled', {cacheDisabled: false});

  // L. Mode developer (#dev): 16 tipe dari jawaban contoh, mode lihat, jawaban dan riwayat tidak tersentuh
  {const before = await ev("localStorage.getItem('tesKepribadian.v1')+'|'+localStorage.getItem('tesKepribadian.riwayat')");
   await goto(BASE + '#dev');
   const panel = await waitFor("!document.getElementById('devp').hidden&&document.querySelectorAll('#devp [data-dev-t]').length===16", 4000);
   check('mode developer: #dev menampilkan panel 16 tipe', panel);
   const bad = [];
   for (const t of C.TABLE) for (const id of ['A', 'T']) {
     await ev(`document.getElementById('devId').value='${id}';document.querySelector('#devp [data-dev-t="${t}"]').click()`);
     const ok = await waitFor(`!document.getElementById('res').hidden&&!document.getElementById('viewBar').hidden&&document.querySelector('#res h1').textContent.includes('${t}-${id}')&&!/NaN|undefined/.test(document.getElementById('res').textContent)&&!!document.querySelector('#res .hchar.m[data-hchar="${t}"] svg.chr')`, 4000);
     if (!ok) bad.push(t + '-' + id);
     await ev("document.getElementById('viewMine').click()");
     await waitFor("!document.getElementById('home').hidden&&!document.getElementById('devp').hidden", 3000);
   }
   check('mode developer: 32 hasil (16 tipe x A/T) tampil benar, tanpa NaN, dengan karakter tipenya', bad.length === 0, bad.join(','));
   await ev("document.getElementById('devStr').value='1';document.querySelector('#devp [data-dev-t=\"ENFP\"]').click()");
   check('mode developer: jawaban tipis tetap menghasilkan halaman hasil', await waitFor("!document.getElementById('res').hidden&&!/NaN|undefined/.test(document.getElementById('res').textContent)", 4000));
   await ev("document.getElementById('viewMine').click()"); await waitFor("!document.getElementById('home').hidden", 3000);
   await ev("document.getElementById('devRnd').click()");
   check('mode developer: jawaban acak tidak error', await waitFor("!document.getElementById('res').hidden&&!/NaN|undefined/.test(document.getElementById('res').textContent)", 4000));
   await ev("document.getElementById('viewMine').click()"); await waitFor("!document.getElementById('home').hidden", 3000);
   check('mode developer: jawaban dan riwayat pengguna tidak berubah', (await ev("localStorage.getItem('tesKepribadian.v1')+'|'+localStorage.getItem('tesKepribadian.riwayat')")) === before);
   // Musik dari rekaman (otomatis): mesin suara disiapkan begitu telur tampil (sebelum ketukan pertama), telur diperbarui di tempat, diagnostik menyebut rekaman.
   const hatchRun = async (t, pre) => {
     await ev(`document.getElementById('devStr').value='2';document.querySelector('#devp [data-dev-t=${t}]').click()`);
     await waitFor("!document.getElementById('res').hidden", 4000);
     await ev("window.__acN=0;if(!window.__acW){window.__acW=1;const A=window.AudioContext;window.AudioContext=class extends A{constructor(...a){super(...a);window.__acN++}}}" + (pre || ''));
     await ev("document.querySelector('#res .hchar-cap.m [data-hatch]').click()"); await sleep(1500);
     const warm = await ev("window.__acN===1");
     await ev("window.__egg=document.querySelector('#res .hchar.m .hatch .nest')");
     const same = [];
     for (let i = 0; i < 5; i++) { if (i) same.push(await ev("document.querySelector('#res .hchar.m .hatch .nest')===window.__egg")); await ev("document.querySelector('#res .hchar.m .hatch').click()"); await sleep(60); }
     await waitFor("!document.getElementById('ungkap').hidden", 2000); await ev("document.getElementById('ungSkip').click()");
     await waitFor("!document.getElementById('ungDiag').hidden", 3000);
     const diag = await ev("document.getElementById('ungDiag').textContent");
     await ev("document.getElementById('ungOk').click()"); await ev("document.getElementById('viewMine').click()"); await waitFor("!document.getElementById('home').hidden", 3000);
     return {warm, same: same.length === 4 && same.every(Boolean), diag};
   };
   const r1 = await hatchRun('ISFJ');
   check('suara: mesin suara disiapkan saat telur tampil, bukan saat ketukan pertama', r1.warm);
   check('telur: ketukan menambah retakan pada telur yang sama (tidak digambar ulang)', r1.same);
   check('suara: musik diputar dari rekaman, diagnostik tampil setelah momen terungkap (mode developer)', /Diagnostik: .* musik rekaman ·/.test(r1.diag), r1.diag);
   // Rekaman gagal dimuat (halaman baru, unduhan ditolak): musik jatuh ke sintesis langsung, momen tetap berjalan.
   await goto(BASE + '#dev'); await waitFor("!document.getElementById('devp').hidden", 4000);
   const r2 = await hatchRun('ESTP', "const f0=window.fetch;window.fetch=(u,...a)=>/musik-terungkap/.test(String(u))?Promise.reject(new Error('diblokir')):f0(u,...a)");
   check('suara: kalau rekaman gagal dimuat, musik disintesis langsung', /musik sintesis (penuh|ringan)/.test(r2.diag), r2.diag);
   // Panel developer bisa memaksa sintesis ringan untuk membandingkan; efek visual tidak ikut turun karena pilihan suara.
   await ev("(()=>{const a=document.getElementById('devAq');a.value='ringan';a.dispatchEvent(new Event('change'))})()");
   const r3 = await hatchRun('ISFJ');
   check('mode developer: musik bisa dipaksa sintesis ringan', /musik sintesis ringan \(dipilih di mode developer\)/.test(r3.diag), r3.diag);
   await ev("(()=>{const a=document.getElementById('devAq');a.value='';a.dispatchEvent(new Event('change'))})()");
   await ev("document.getElementById('devOff').click()");
   check('mode developer: bisa ditutup, beranda biasa tanpa panel', await ev("document.getElementById('devp').hidden&&!document.querySelector('#devp [data-dev-t]')"));
   await goto(BASE);
   check('mode developer: tanpa #dev panel tidak muncul', await ev("document.getElementById('devp').hidden"));}

  check('nggak ada error JavaScript sama sekali', errors.length === 0, errors.join(' | '));
} catch (e) {
  check('tes jalan sampai selesai', false, e.stack);
} finally {
  ws.close(); chrome.kill('SIGKILL'); server.close();
  const fail = results.filter(r => !r.ok);
  console.log(`\n${results.length - fail.length}/${results.length} lulus. Screenshot & PDF di tests/artifacts/`);
  process.exitCode = fail.length ? 1 : 0;
}
