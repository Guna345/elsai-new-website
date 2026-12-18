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
function composite() {
  const k = W / stage.clientWidth;
  g.drawImage(lsi.canvas, 0, 0, W, H);
  let gr = g.createLinearGradient(0, 0, W, 0);
  gr.addColorStop(0, 'rgba(8,22,36,.94)'); gr.addColorStop(.24, 'rgba(8,22,36,.78)'); gr.addColorStop(.46, 'rgba(8,22,36,.25)'); gr.addColorStop(.62, 'rgba(8,22,36,0)');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, 'rgba(10,30,48,.8)'); gr.addColorStop(.16, 'rgba(10,30,48,0)'); gr.addColorStop(.8, 'rgba(10,30,48,0)'); gr.addColorStop(1, 'rgba(10,30,48,.9)');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  drawText(document.querySelector('.copy'), k);
  drawText(document.querySelector('.logo'), k);
}

const mime = ['video/mp4;codecs=avc1.640028', 'video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find(m => MediaRecorder.isTypeSupported(m));
const ext = mime.startsWith('video/mp4') ? 'mp4' : 'webm';
const rec = new MediaRecorder(out.captureStream(30), { mimeType: mime, videoBitsPerSecond: 9_000_000 });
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
