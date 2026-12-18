"use strict";
/* A small stock chart that follows the cursor, and $ signs on every click. Uses D, find, cur, calm and store from app.js.
   Click a company: the signs follow that company's day. Click anywhere else: the S&P 500's day. */
const sky = document.createElement("canvas");
sky.id = "sky";
sky.setAttribute("aria-hidden", "true");
document.body.append(sky);
const pen = sky.getContext("2d");
let sparkle = store.get("sparkle", !calm);   // off by default for people who ask for less motion
let bits = [], trail = [], nextCandle = 0, running = false, lastFrame = 0, lastPoint = null;

function fitSky(){
  const d = Math.min(2, devicePixelRatio || 1);
  sky.width = innerWidth * d; sky.height = innerHeight * d;
  pen.setTransform(d, 0, 0, d, 0, 0);
}
addEventListener("resize", fitSky);
fitSky();

const rand = (a, b) => a + Math.random() * (b - a);
const color = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
function wake(){
  if (!running) { running = true; lastFrame = performance.now(); requestAnimationFrame(frame); }
}
function add(bit){
  if (bits.length > 200) bits.shift();
  bits.push({age:0, vx:0, vy:0, ...bit});
  wake();
}

/* one real trading day, drawn small; it grows in from the middle */
function candle(b){
  const [, o, h, l, c] = b.day, scale = 30 / b.span, mid = (h + l) / 2, grow = Math.min(1, b.age * 7);
  const y = v => (mid - v) * scale * grow;
  pen.strokeStyle = pen.fillStyle = b.color;
  pen.lineWidth = 1.5;
  pen.beginPath(); pen.moveTo(0, y(h)); pen.lineTo(0, y(l)); pen.stroke();
  pen.beginPath(); pen.roundRect(-3.5, y(Math.max(o, c)), 7, Math.max(2, Math.abs(y(o) - y(c))), 1.5); pen.fill();
}
/* the glowing price line behind the cursor */
function drawTrail(dt){
  trail.forEach(p => { p.age += dt; });
  trail = trail.filter(p => p.age < .7);
  if (trail.length < 2) return;
  pen.save();
  pen.lineCap = "round"; pen.lineWidth = 2.5;
  pen.strokeStyle = color("--main"); pen.shadowColor = color("--glow"); pen.shadowBlur = 12;
  for (let i = 1; i < trail.length; i++) {
    pen.globalAlpha = 1 - trail[i].age / .7;
    pen.beginPath(); pen.moveTo(trail[i - 1].x, trail[i - 1].y); pen.lineTo(trail[i].x, trail[i].y); pen.stroke();
  }
  pen.restore();
}
function words(text, size, fill){
  pen.font = `700 ${size}px Fredoka, sans-serif`;
  pen.textAlign = "center"; pen.textBaseline = "middle";
  pen.fillStyle = fill; pen.fillText(text, 0, 1);
}
const DRAW = {candle, sign:b => words(b.text, b.size, b.color), label:b => {
  pen.lineWidth = 5; pen.lineJoin = "round"; pen.strokeStyle = color("--bg");
  pen.font = "700 20px Fredoka, sans-serif"; pen.textAlign = "center"; pen.textBaseline = "middle";
  pen.strokeText(b.text, 0, 1); words(b.text, 20, b.color);
}};

function frame(now){
  const dt = Math.min(.05, (now - lastFrame) / 1000);
  lastFrame = now;
  pen.clearRect(0, 0, innerWidth, innerHeight);
  drawTrail(dt);
  bits = bits.filter(b => (b.age += dt) < b.life);
  for (const b of bits) {
    b.vy += (b.pull || 0) * dt;
    b.x += b.vx * dt; b.y += b.vy * dt;
    pen.save();
    pen.globalAlpha = Math.min(1, (b.life - b.age) / b.life * 1.8);
    pen.translate(b.x, b.y);
    DRAW[b.kind](b);
    pen.restore();
  }
  if (bits.length || trail.length) requestAnimationFrame(frame);
  else { running = false; pen.clearRect(0, 0, innerWidth, innerHeight); }
}

/* the candles are the last 30 real days of the company you are viewing, or of the S&P 500 */
addEventListener("pointermove", e => {
  if (!sparkle || !D || e.pointerType !== "mouse") return;
  const here = {x:e.clientX, y:e.clientY, age:0};
  trail.push(here);
  if (trail.length > 60) trail.shift();
  wake();
  if (lastPoint && Math.hypot(here.x - lastPoint.x, here.y - lastPoint.y) < 30) return;
  lastPoint = here;
  const days = ((view.startsWith("s/") && find(view.slice(2))) || find("^GSPC"))?.candles;
  if (!days?.length) return;
  const day = days[nextCandle++ % days.length];
  add({kind:"candle", day, span:Math.max(...days.map(d => d[2] - d[3])) || 1, x:here.x, y:here.y + 26, life:1, color:color(day[4] >= day[1] ? "--up" : "--down")});
}, {passive:true});

/* whose day decides: the company that was clicked, or the whole market */
function clickedDay(target){
  const link = target.closest?.('a[href^="#s/"]') || target.closest?.(".pick")?.querySelector('a[href^="#s/"]');
  const symbol = link ? decodeURIComponent(link.getAttribute("href").slice(3)) : view.startsWith("s/") ? view.slice(2) : "^GSPC";
  const c = find(symbol) || find("^GSPC");
  return c?.dayChange == null ? null : {name:ticker(c), change:c.dayChange};
}
document.addEventListener("click", e => {
  if (!sparkle || !e.detail || !D || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;   // e.detail is 0 for keyboard clicks
  const day = clickedDay(e.target);
  if (!day) return;
  const up = day.change >= 0, text = cur === "INR" ? "₹" : "$", paint = color(up ? "--up" : "--down");
  for (let i = 0; i < 5; i++) add({kind:"sign", text, color:paint, size:rand(17, 30),
    x:e.clientX + (i - 2) * 24 + rand(-6, 6), y:e.clientY + (up ? rand(16, 46) : rand(-5, 20)), vy:up ? rand(-48, -30) : rand(70, 150), life:rand(.9, 1.4)});
  const x = Math.max(95, Math.min(innerWidth - 95, e.clientX));
  add({kind:"label", text:`${day.name} ${up ? "▲ +" : "▼ "}${day.change.toFixed(1)}%`, color:paint, x, y:Math.max(30, e.clientY - 28), vx:0, vy:up ? -45 : 45, life:1.5});
});

function toggleSparkle(){
  sparkle = !sparkle;
  store.set("sparkle", sparkle);
  if (!sparkle) bits = trail = [];
  sparkleButton();
}
function sparkleButton(){
  const b = $("[data-act=sparkle]");
  b.textContent = sparkle ? "📈 Cursor effects: on" : "📈 Cursor effects: off";
  b.setAttribute("aria-pressed", sparkle);
}
sparkleButton();
