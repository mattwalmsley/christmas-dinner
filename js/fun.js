// Snow, confetti and crackers. Purely decorative: the planner works without any of it.
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const COLOURS = ['#e5484d', '#f5b83d', '#3fb984', '#5aa9e6', '#f4f7f5'];
const KEY = 'christmas-dinner-snow';
const canvas = document.querySelector('#sky'), ctx = canvas.getContext('2d');
let flakes = [], bits = [], running = false, last = 0, w = 0, h = 0;

let saved = null; try { saved = localStorage.getItem(KEY); } catch {}
export let snowing = saved ? saved === 'on' : !calm.matches;

function size() {
  const r = Math.min(2, devicePixelRatio || 1);
  w = innerWidth; h = innerHeight;
  canvas.width = w * r; canvas.height = h * r; ctx.setTransform(r, 0, 0, r, 0, 0);
  const n = snowing ? Math.min(110, Math.round(w / 10)) : 0;
  flakes = Array.from({ length: n }, (_, i) => flakes[i] || { x: Math.random() * w, y: Math.random() * h, r: 1 + Math.random() * 2.6, p: Math.random() * 7 });
}
function frame(t) {
  const dt = Math.min(50, t - last) / 16.7; last = t;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = matchMedia('(prefers-color-scheme: dark)').matches ? 'rgba(255,255,255,.55)' : 'rgba(112,156,178,.45)';
  for (const f of flakes) {
    f.y += (0.25 + f.r * 0.28) * dt; f.x += Math.sin(t / 1600 + f.p) * 0.35 * dt;
    if (f.y > h + 5) { f.y = -5; f.x = Math.random() * w; }
    ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 7); ctx.fill();
  }
  bits = bits.filter(b => b.life > 0 && b.y < h + 20);
  for (const b of bits) {
    b.vy += 0.16 * dt; b.vx *= 0.985; b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.va * dt; b.life -= dt;
    ctx.save(); ctx.globalAlpha = Math.min(1, b.life / 25); ctx.translate(b.x, b.y); ctx.rotate(b.a);
    ctx.fillStyle = b.c; ctx.fillRect(-b.s / 2, -b.s / 4, b.s, b.s / 2); ctx.restore();
  }
  running = !document.hidden && (flakes.length > 0 || bits.length > 0);
  if (running) requestAnimationFrame(frame); else ctx.clearRect(0, 0, w, h);
}
function go() { if (!running && !document.hidden) { running = true; last = performance.now(); requestAnimationFrame(frame); } }

export function setSnow(on) {
  snowing = on; try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch {}
  size(); go();
}
export function burst(x, y, n = 26, power = 6) {
  if (calm.matches) return;
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = power * (0.3 + Math.random());
    bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - power * 0.6, a, va: (Math.random() - 0.5) * 0.4, s: 6 + Math.random() * 6, c: COLOURS[i % COLOURS.length], life: 60 + Math.random() * 60 });
  }
  go();
}
export const burstFrom = (el, n, power) => { const r = el.getBoundingClientRect(); burst(r.left + Math.min(r.width / 2, 40), r.top + r.height / 2, n, power); };
export function celebrate() {
  for (let i = 0; i < 7; i++) setTimeout(() => burst(w * (0.1 + Math.random() * 0.8), h * (0.15 + Math.random() * 0.4), 55, 9), i * 320);
}

const JOKES = [
  ['What do you get if you cross a snowman with a vampire?', 'Frostbite.'],
  ['Who is never hungry at Christmas?', 'The turkey. It is always stuffed.'],
  ['What do elves learn at school?', 'The elf-abet.'],
  ['Why did the gravy win an award?', 'It was outstanding in its boat.'],
  ['What do snowmen eat for breakfast?', 'Snowflakes.'],
  ['Why are Christmas trees so bad at knitting?', 'They keep dropping their needles.'],
  ['What did the roast potato say to the parsnip?', 'You look a bit pale. Give it ten more minutes.'],
  ['How does Good King Wenceslas like his pizza?', 'Deep pan, crisp and even.'],
  ['Why did the sprout go to therapy?', 'Everyone kept leaving it until last.'],
  ['What do you call a blind reindeer?', 'No eye deer.'],
  ['Why did the pig bring a blanket?', 'It heard there would be a chilly starter.'],
  ['What is the best thing to put into a Christmas dinner?', 'Your teeth.'],
];
let turn = Math.floor(Math.random() * JOKES.length);
const box = document.querySelector('#cracker');
export function cracker() {
  box.className = '';
  box.innerHTML = `<div class="crk" aria-hidden="true"><i></i><i></i></div><div id="joke" aria-live="polite"></div>
    <div class="acts"><button type="button" class="btn" data-pull>Pull the cracker</button><button type="button" class="quiet" data-close>Close</button></div>`;
  if (!box.open) box.showModal();
  box.append(canvas); // an open dialog covers the page, so the confetti has to be inside it
}
box.addEventListener('click', e => {
  if (e.target === box || e.target.closest('[data-close]')) return box.close();
  const pull = e.target.closest('[data-pull]'); if (!pull) return;
  if (box.classList.contains('bang')) return cracker();
  burstFrom(box.querySelector('.crk'), 60, 8);
  box.classList.add('bang');
  const [q, a] = JOKES[turn++ % JOKES.length];
  document.querySelector('#joke').innerHTML = `<p>${q}</p><p class="punch">${a}</p>`;
  pull.textContent = 'Pull another';
});

box.addEventListener('close', () => box.before(canvas));
addEventListener('resize', () => { size(); go(); });
document.addEventListener('visibilitychange', go);
size(); go();
