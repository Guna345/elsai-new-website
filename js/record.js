// Preview-video recorder (only loaded with ?record=1). Drives the story on a timer,
// composites the WebGL canvas with the page copy into a 2D canvas and records it.
const W = 1280, H = 720, DURATION = 46, HOLD_START = 1.6, HOLD_END = 2.2;
const lsi = window.lsi, stage = document.getElementById('stage');
const out = document.createElement('canvas'); out.width = W; out.height = H;
const g = out.getContext('2d');

function effOpacity(el) { let o = 1; for (; el && el !== stage; el = el.parentElement) o *= parseFloat(getComputedStyle(el).opacity); return o; }
function drawText(root, k, dx = 0) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n; (n = walker.nextNode());) {
    const el = n.parentElement, op = effOpacity(el);
    if (op < 0.02 || !n.textContent.trim()) continue;
    const cs = getComputedStyle(el);
    g.font = `${cs.fontStyle} ${cs.fontWeight} ${parseFloat(cs.fontSize) * k}px ${cs.fontFamily}`;
    g.fillStyle = cs.color; g.globalAlpha = op; g.textBaseline = 'middle';
    if (cs.letterSpacing !== 'normal') g.letterSpacing = parseFloat(cs.letterSpacing) * k + 'px'; else g.letterSpacing = '0px';
    const text = n.textContent, re = /\S+/g, r = document.createRange(), sr = stage.getBoundingClientRect();
    for (let m; (m = re.exec(text));) {
      r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length);
      const b = r.getBoundingClientRect(); if (!b.width) continue;
      const t = cs.textTransform === 'uppercase' ? m[0].toUpperCase() : m[0];
      g.fillText(t, (b.left - sr.left) * k + dx, (b.top - sr.top + b.height / 2) * k);
    }
  }
  g.globalAlpha = 1;
}
function drawBoxes(k) {
  const sr = stage.getBoundingClientRect();
  document.querySelectorAll('.tag, .runlog, .cta, .rl-ctx i, .logo').forEach(el => {
    const op = effOpacity(el); if (op < 0.02) return;
    const b = el.getBoundingClientRect(); if (!b.width || !b.height) return;
    const cs = getComputedStyle(el), rad = Math.min(parseFloat(cs.borderTopLeftRadius) || 0, b.height / 2) * k;
    const x = (b.left - sr.left) * k, y = (b.top - sr.top) * k, w = b.width * k, h = b.height * k;
    g.globalAlpha = op; g.beginPath(); g.roundRect(x, y, w, h, rad);
    if (cs.backgroundColor !== 'rgba(0, 0, 0, 0)') { g.fillStyle = cs.backgroundColor; g.fill(); }
    if (parseFloat(cs.borderTopWidth) > 0) { g.strokeStyle = cs.borderTopColor; g.lineWidth = parseFloat(cs.borderTopWidth) * k; g.stroke(); }
  });
  g.globalAlpha = 1;
}
function composite() {
  const k = W / stage.clientWidth;
  g.drawImage(lsi.canvas, 0, 0, W, H);
  let gr = g.createLinearGradient(0, 0, W, 0);
  gr.addColorStop(0, '#0a1e30'); gr.addColorStop(.41, '#0a1e30'); gr.addColorStop(.44, 'rgba(10,30,48,.7)'); gr.addColorStop(.47, 'rgba(10,30,48,.25)'); gr.addColorStop(.51, 'rgba(10,30,48,0)');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, 'rgba(10,30,48,.8)'); gr.addColorStop(.16, 'rgba(10,30,48,0)'); gr.addColorStop(.8, 'rgba(10,30,48,0)'); gr.addColorStop(1, 'rgba(10,30,48,.9)');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  const of = effOpacity(document.getElementById('openfade'));
  if (of > .02) { gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, 'rgba(10,30,48,.9)'); gr.addColorStop(.34, 'rgba(10,30,48,.7)'); gr.addColorStop(.62, 'rgba(10,30,48,0)'); g.globalAlpha = of; g.fillStyle = gr; g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
  drawBoxes(k);
  drawText(document.querySelector('.opening'), k);
  drawText(document.querySelector('.copy'), k);
  drawText(document.querySelector('.labels'), k);
  drawText(document.querySelector('.runlog'), k);
  drawText(document.querySelector('.legend'), k);
  { const im = document.querySelector('.logo img'), b = im.getBoundingClientRect(), sr = stage.getBoundingClientRect(); g.drawImage(im, (b.left - sr.left) * k, (b.top - sr.top) * k, b.width * k, b.height * k); }
}

const mime = ['video/mp4;codecs=avc1.640028', 'video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find(m => MediaRecorder.isTypeSupported(m));
const ext = mime.startsWith('video/mp4') ? 'mp4' : 'webm';
const rec = new MediaRecorder(out.captureStream(30), { mimeType: mime, videoBitsPerSecond: 3_000_000 });
const chunks = []; rec.ondataavailable = e => e.data.size && chunks.push(e.data);
rec.onstop = async () => {
  const blob = new Blob(chunks, { type: mime });
  const res = await fetch('http://127.0.0.1:8766/upload?ext=' + ext, { method: 'POST', body: blob });
  document.title = 'REC DONE ' + ext + ' ' + blob.size + ' ' + res.status;
};
const total = HOLD_START + DURATION + HOLD_END; let t0 = null;
document.title = 'REC START ' + mime;
function tick(now) {
  if (t0 === null) { t0 = now; rec.start(250); }
  const el = (now - t0) / 1000;
  const p = Math.min(1, Math.max(0, (el - HOLD_START) / DURATION));
  lsi.forceS(p * lsi.TOTAL_SCREENS);
  composite();
  if (el < total) requestAnimationFrame(tick); else { rec.stop(); }
}
// wait one beat so the scene is warm, then go
setTimeout(() => requestAnimationFrame(tick), 800);
