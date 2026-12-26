"use strict";
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const store = {
  get(k, d){ try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set(k, v){ try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
};
const LABEL = {holds:"Checked: holds", partly:"Checked: partly", fix:"Needs fixing", unverified:"Not verified"};
/* group, then: id, name, swatch colours */
const THEMES = [
  ["Your favorites", ["cobalt","Midnight Cobalt","#05060f","#2f6bff","#a9c8ff"], ["powder","Powder Peach","#bcd6ea","#f8f5ff","#ff9d76"]],
  ["New palettes", ["smoky","Smoky Lavender","#17151c","#292531","#45404f","#716879","#aaa2b3","#e2dde7"], ["mocha","Warm Mocha","#211b1a","#382a28","#60433d","#916b60","#c1a094","#e8d8ce"],
    ["olive","Forest & Olive","#17251f","#344b3a","#65745a","#a6a078","#d6c99a","#f1ebdd"], ["slate","Midnight Slate","#111522","#1e263b","#303d59","#536684","#98a9c4","#dce3ef"],
    ["rose","Burgundy Rose","#1d1015","#421829","#702b40","#a64c61","#d28b96","#f1dde0"]],
  ["Earlier ones", ["forest","Charcoal Forest","#121315","#2fa55c","#dc143c"], ["lime","Frost Lime","#03040a","#f3f8f0","#b4ff14"], ["moss","Moss Emerald","#070807","#8a9a5b","#14ff8c"]]
];

let D = window.STOCK_DATA;
let theme = store.get("theme", "cobalt");
let cur = store.get("cur", "USD");
let view = "";              // which page is built: front, c/..., s/..., summary, mine
let range = 126;            // bars shown in the big charts
let search = "", sort = "list";
let canEdit = false;        // true only on your own computer
let editing = "";           // "picks" or "stocks" while their edit buttons show

/* ---------- formatting ---------- */
const isIndex = c => c.cat === "index";
const find = s => D.companies.find(c => c.symbol === s);
const num = (v, locale = "en-US") => v.toLocaleString(locale, {minimumFractionDigits:2, maximumFractionDigits:2});
function money(v, c, inCur = cur){
  if (v == null) return "n/a";
  if (c && isIndex(c)) return num(v);
  return inCur === "INR" && D.fx ? "₹" + num(v * D.fx.rate, "en-IN") : "$" + num(v);
}
const signed = v => v == null ? '<span class="dim">new</span>' : `<span class="${v >= 0 ? "up" : "down"}">${v >= 0 ? "▲ +" : "▼ "}${v.toFixed(1)}%</span>`;
const ticker = c => ({"^GSPC":"S&P 500","^DJI":"DOW"}[c.symbol] || c.symbol);

/* New York time now: weekday (0 = Sunday), minutes since midnight, date */
function newYork(when = new Date()){
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", {timeZone:"America/New_York", weekday:"short", year:"numeric", month:"2-digit", day:"2-digit", hour:"2-digit", minute:"2-digit", hourCycle:"h23"}).formatToParts(when).map(x => [x.type, x.value]));
  return {day:["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].findIndex(d => p.weekday.startsWith(d)), min:+p.hour * 60 + +p.minute, date:`${p.year}-${p.month}-${p.day}`};
}
/* The 23-hour weekday, Sunday 9 pm to Friday 8 pm New York time. Holidays are not known here. */
function marketState(when){
  const {day, min} = newYork(when), weekday = day >= 1 && day <= 5;
  if ((min >= 1260 && day <= 4) || (min < 240 && weekday)) return "Overnight";
  if (!weekday || min >= 1260) return "Market closed";
  if (min >= 1200) return day === 5 ? "Market closed" : "One-hour break";
  return min < 570 ? "Pre-market" : min < 960 ? "Market open" : "After hours";
}
function extendedLine(c){
  const e = c.extended, state = marketState();
  if (e) return `${esc(e.label)}: <b>${money(e.price, c)}</b> ${signed(e.change)} <span class="dim">${new Date(e.time * 1000).toLocaleString([], {weekday:"short", hour:"numeric", minute:"2-digit"})}</span>`;
  if (isIndex(c)) return "Indexes only move in regular hours";
  return state === "Market open" ? "Market open now" : state + ": no trade reported yet";
}
/* "today" is only right on the day of the last regular session */
const session = c => newYork(new Date(c.priceTime * 1000)).date === newYork().date ? "today" : "last session";

/* ---------- logos and names ---------- */
const LOGO = {
  parqet:s => `https://assets.parqet.com/logos/symbol/${s}?format=png&size=128`,
  fmp:s => `https://financialmodelingprep.com/image-stock/${s}.png`,
  google:(s, d) => `https://www.google.com/s2/favicons?domain=${d}&sz=128`
};
const FIRST = {SPCX:"fmp", B:"fmp", COHR:"fmp", QMCO:"fmp", MRVL:"google", NOK:"google", "^GSPC":"google", "^DJI":"google"};
const brand = s => window.BRANDS?.[s];

function tile(c){
  const b = brand(c.symbol);
  const order = [...new Set([FIRST[c.symbol] || "parqet", "fmp", "google"])].filter(k => b || k !== "google");
  const urls = order.map(k => LOGO[k](encodeURIComponent(c.symbol), b?.[0]));
  return `<span class="tile">${esc(c.symbol.replace("^", "")[0])}<img src="${urls[0]}" data-next="${urls.slice(1).join(" ")}" alt="" loading="lazy" draggable="false"></span>`;
}
function plate(c, big){
  const b = brand(c.symbol);
  const color = b?.[1] || "#111";
  const font = `'${b?.[2] || "Inter"}', system-ui, sans-serif`;
  let name = esc(c.name.replace(/ \(.*\)/, ""));
  if (c.symbol.startsWith("GOOG")) {     // Google's own four colours, letter by letter
    const g = ["#4285f4","#ea4335","#fbbc05","#4285f4","#34a853","#ea4335"];
    name = [..."Google"].map((l, i) => `<span style="color:${g[i]}">${l}</span>`).join("") + (c.symbol === "GOOG" ? " C" : " A");
  }
  return `<span class="plate${big ? " big" : ""}">${tile(c)}<span class="name" style="color:${color};font-family:${font}">${name}</span></span>`;
}
/* see-through glass tinted in the company's own colour (Google gets all four of its colours) */
function bubble(c){
  const google = c.symbol.startsWith("GOOG");
  return {cls:google ? "bub google" : "bub", style:`--brand:${brand(c.symbol)?.[1] || "#6b98ff"}`};
}
function shortName(c){
  if (c.symbol.startsWith("GOOG")) return ["#4285f4","#ea4335","#fbbc05","#4285f4","#34a853","#ea4335"].map((g, i) => `<span style="color:${g}">${"Google"[i]}</span>`).join("");
  return esc(c.name.replace(/ \(.*\)/, ""));
}
/* small line pictures that sit behind each category's name */
const ICON = {
  chip:'<rect x="6" y="6" width="12" height="12" rx="1.5"/><rect x="9.5" y="9.5" width="5" height="5"/><path d="M9 2v4M12 2v4M15 2v4M9 18v4M12 18v4M15 18v4M2 9h4M2 12h4M2 15h4M18 9h4M18 12h4M18 15h4"/>',
  gear:'<circle cx="12" cy="12" r="3.2"/><circle cx="12" cy="12" r="6.5"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>',
  net:'<circle cx="5" cy="6" r="2"/><circle cx="19" cy="6" r="2"/><circle cx="12" cy="18" r="2"/><circle cx="12" cy="10" r="2"/><path d="M6.6 7.2l3.8 1.9M17.4 7.2l-3.8 1.9M12 12v4"/>',
  wave:'<path d="M2 12c3-6 5-6 8 0s5 6 8 0 3-4 4-4"/>',
  cloud:'<path d="M7 18h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.2 9.3 4.4 4.4 0 0 0 7 18z"/>',
  server:'<rect x="4" y="3" width="16" height="7" rx="1.5"/><rect x="4" y="14" width="16" height="7" rx="1.5"/><path d="M8 6.5h.01M8 17.5h.01"/>',
  bolt:'<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
  fan:'<circle cx="12" cy="12" r="2"/><path d="M12 10c-1-4 1-7 4-7 0 3-2 5-4 7zM14 12c4-1 7 1 7 4-3 0-5-2-7-4zM12 14c1 4-1 7-4 7 0-3 2-5 4-7zM10 12c-4 1-7-1-7-4 3 0 5 2 7 4z"/>',
  code:'<path d="M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16"/>',
  laptop:'<rect x="4" y="5" width="16" height="11" rx="1.5"/><path d="M2 19h20"/>',
  shield:'<path d="M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5z"/><rect x="9" y="11" width="6" height="5" rx="1"/><path d="M10 11V9a2 2 0 0 1 4 0v2"/>',
  atom:'<circle cx="12" cy="12" r="1.6"/><ellipse cx="12" cy="12" rx="10" ry="4"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(-60 12 12)"/>',
  disk:'<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
  rocket:'<path d="M12 2c4 3 5 8 4 13H8C7 10 8 5 12 2z"/><circle cx="12" cy="9" r="1.8"/><path d="M8 15l-3 4h4M16 15l3 4h-4M10.5 19l1.5 3 1.5-3"/>',
  car:'<path d="M3 16v-3l2-5h14l2 5v3z"/><circle cx="7.5" cy="16.5" r="2"/><circle cx="16.5" cy="16.5" r="2"/>',
  pill:'<rect x="2" y="8" width="20" height="8" rx="4" transform="rotate(-35 12 12)"/><path d="M9.2 8.6l5.6 6.8"/>',
  dna:'<path d="M7 2c0 6 10 6 10 12s-10 6-10 8M17 2c0 6-10 6-10 12s10 6 10 8M8 6h8M8 18h8M9.5 12h5"/>',
  cross:'<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/>',
  bank:'<path d="M3 9l9-5 9 5M5 9v8M9.5 9v8M14.5 9v8M19 9v8M3 20h18"/>',
  coin:'<circle cx="12" cy="12" r="9"/><path d="M15 9a3 2.2 0 0 0-3-1.5c-2 0-3 1-3 2.2s1 1.8 3 2.3 3 1.1 3 2.3-1 2.2-3 2.2a3.4 3.4 0 0 1-3-1.5M12 6v12"/>',
  cart:'<path d="M3 4h2l2.5 11h10L20 8H6.5"/><circle cx="9" cy="19" r="1.5"/><circle cx="17" cy="19" r="1.5"/>',
  cup:'<path d="M7 7h10l-1.5 14h-7zM12 7l2-5"/>',
  bars:'<path d="M3 20l2-5h6l2 5zM11 20l2-5h6l2 5zM7 15l2-5h6l2 5z"/>',
  gem:'<path d="M6 3h12l4 6-10 12L2 9zM2 9h20M9 3l3 18M15 3l-3 18"/>',
  chart:'<path d="M3 3v18h18M6 15l4-5 4 3 5-7"/>',
  columns:'<path d="M7 20V12M12 20V6M17 20v-9"/>'
};
const ART = {chips:["chip","bolt","chip","disk","chip"], tools:["gear","chip","gear","chip","gear"], network:["net","wave","net","wave","net"],
  neocloud:["cloud","server","chip","cloud","server"], power:["bolt","fan","bolt","fan","bolt"], bigtech:["code","laptop","cloud","code","laptop"],
  cyber:["shield","code","shield","code","shield"], quantum:["atom","disk","atom","disk","atom"], space:["rocket","car","rocket","car","rocket"],
  health:["pill","dna","cross","pill","dna"], finance:["bank","coin","chart","coin","bank"], steady:["cart","cup","coin","cart","cup"],
  gold:["bars","gem","coin","bars","gem"], index:["chart","columns","chart","columns","chart"]};
const SPOTS = [[8, 8, 50, -12], [72, 10, 40, 14], [10, 66, 42, 10], [74, 64, 54, -8], [44, 80, 30, 0]];
const art = id => `<span class="art" aria-hidden="true">${(ART[id] || ["chart", "coin", "chart", "coin", "chart"]).map((k, i) =>
  `<svg viewBox="0 0 24 24" style="left:${SPOTS[i][0]}%;top:${SPOTS[i][1]}%;width:${SPOTS[i][2]}px;transform:rotate(${SPOTS[i][3]}deg)">${ICON[k]}</svg>`).join("")}</span>`;
/* a missing logo falls back to the next source, then to the first letter */
document.addEventListener("error", e => {
  const img = e.target;
  if (img.tagName !== "IMG" || img.dataset.next === undefined) return;
  const next = img.dataset.next.split(" ").filter(Boolean);
  if (!next.length) return img.remove();
  img.dataset.next = next.slice(1).join(" ");
  img.src = next[0];
}, true);

/* ---------- small charts on the cards ---------- */
function spark(points){
  if (!points || points.length < 2) return "<svg></svg>";
  const lo = Math.min(...points), span = Math.max(...points) - lo || 1;
  const line = points.map((v, i) => `${(i / (points.length - 1) * 300).toFixed(1)},${(50 - (v - lo) / span * 46).toFixed(1)}`).join(" ");
  const color = points.at(-1) >= points[0] ? "var(--up)" : "var(--down)";
  return `<svg viewBox="0 0 300 54" preserveAspectRatio="none" role="img" aria-label="Line chart, last year"><polyline points="${line}" fill="none" stroke="${color}" stroke-width="1.6" vector-effect="non-scaling-stroke"/></svg>`;
}
function miniCandles(rows){
  if (!rows?.length) return "<svg></svg>";
  const lo = Math.min(...rows.map(r => r[3])), span = Math.max(...rows.map(r => r[2])) - lo || 1;
  const y = v => (52 - (v - lo) / span * 50).toFixed(1), step = 200 / rows.length;
  return `<svg viewBox="0 0 200 54" preserveAspectRatio="none" role="img" aria-label="Candlestick chart, last 30 days">${rows.map(([, o, h, l, c], i) => {
    const x = (i + .5) * step, color = c >= o ? "var(--up)" : "var(--down)";
    return `<path d="M${x} ${y(h)}V${y(l)}" stroke="${color}" vector-effect="non-scaling-stroke"/><rect x="${x - step * .32}" width="${step * .64}" y="${y(Math.max(o, c))}" height="${Math.max(1, Math.abs(y(o) - y(c)))}" fill="${color}"/>`;
  }).join("")}</svg>`;
}

/* ---------- big line and candlestick charts ---------- */
window.CHARTS = window.CHARTS || {};
function loadChart(symbol){
  return new Promise(done => {
    const s = document.createElement("script");
    s.src = `charts/${symbol.replace("^", "IDX-")}.js?t=${Math.floor(Date.now() / 60000)}`;
    s.onload = s.onerror = () => { s.remove(); done(window.CHARTS[symbol] || []); };
    document.body.append(s);
  });
}
/* join several days into one candle when there is not room for each day */
function group(rows, size){
  const out = [];
  for (let end = rows.length; end > 0; end -= size) {
    const part = rows.slice(Math.max(0, end - size), end);
    out.unshift([part.at(-1)[0], part[0][1], Math.max(...part.map(r => r[2])), Math.min(...part.map(r => r[3])), part.at(-1)[4]]);
  }
  return out;
}
function drawChart(box, rows, kind, fmt){
  const svg = box.querySelector("svg"), readout = box.querySelector(".readout");
  if (!rows.length) { readout.textContent = "Chart history is not available."; return; }
  const W = Math.max(280, svg.clientWidth), H = 300, R = 78, top = 10, bottom = 24;
  let data = rows.slice(-range), size = 1;
  if (kind === "candle") { size = Math.max(1, Math.ceil(data.length / ((W - R) / 6))); data = group(data, size); }
  const lows = data.map(r => kind === "line" ? r[4] : r[3]), highs = data.map(r => kind === "line" ? r[4] : r[2]);
  const lo = Math.min(...lows), hi = Math.max(...highs), span = hi - lo || 1;
  const step = (W - R) / data.length;
  const x = i => (i + .5) * step, y = v => top + (hi - v) / span * (H - top - bottom);
  let out = "";
  for (let i = 0; i <= 4; i++) {
    const v = lo + span * i / 4;
    out += `<path d="M0 ${y(v)}H${W - R}" stroke="currentColor" opacity=".12"/><text x="${W - R + 6}" y="${y(v) + 4}" font-size="11" fill="var(--dim)">${fmt(v)}</text>`;
  }
  [0, Math.floor(data.length / 2), data.length - 1].forEach((i, k) => {
    out += `<text x="${x(i)}" y="${H - 6}" font-size="11" fill="var(--dim)" text-anchor="${["start","middle","end"][k]}">${data[i][0]}</text>`;
  });
  if (kind === "line") {
    const pts = data.map((r, i) => `${x(i).toFixed(1)},${y(r[4]).toFixed(1)}`).join(" ");
    const color = data.at(-1)[4] >= data[0][4] ? "var(--up)" : "var(--down)";
    out += `<polygon points="${x(0)},${H - bottom} ${pts} ${x(data.length - 1)},${H - bottom}" fill="${color}" opacity=".12"/><polyline points="${pts}" fill="none" stroke="${color}" stroke-width="2"/>`;
  } else {
    data.forEach(([, o, h, l, c], i) => {
      const color = c >= o ? "var(--up)" : "var(--down)";
      out += `<path d="M${x(i)} ${y(h)}V${y(l)}" stroke="${color}"/><rect x="${x(i) - step * .34}" width="${Math.max(1, step * .68)}" y="${y(Math.max(o, c))}" height="${Math.max(1, Math.abs(y(o) - y(c)))}" fill="${color}"/>`;
    });
  }
  out += `<path class="cross" d="" stroke="var(--main)" stroke-dasharray="3 3" fill="none"/>`;
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  svg.innerHTML = out;
  const show = i => {
    const [d, o, h, l, c] = data[i];
    readout.textContent = kind === "line" ? `${d} · close ${fmt(c)}` : `${d} · open ${fmt(o)} · high ${fmt(h)} · low ${fmt(l)} · close ${fmt(c)}${size > 1 ? ` · each candle ${size} days` : ""}`;
  };
  show(data.length - 1);
  svg.onpointermove = e => {
    const b = svg.getBoundingClientRect();
    const i = Math.max(0, Math.min(data.length - 1, Math.floor((e.clientX - b.left) / b.width * W / step)));
    svg.querySelector(".cross").setAttribute("d", `M${x(i)} ${top}V${H - bottom}M0 ${y(data[i][4])}H${W - R}`);
    show(i);
  };
  svg.onpointerleave = () => { svg.querySelector(".cross").setAttribute("d", ""); show(data.length - 1); };
}
const chartPanels = () => `
  <div class="tools ranges">${[["1M",21],["3M",63],["6M",126],["1Y",252],["2Y",505]].map(([t, n]) => `<button data-range="${n}" class="${n === range ? "on" : ""}">${t}</button>`).join("")}</div>
  <div class="two" style="margin-top:0">
    <div class="glass chart" id="line"><h3>Line chart</h3><div class="readout">Loading…</div><svg></svg></div>
    <div class="glass chart" id="candle"><h3>Candlestick chart</h3><div class="readout">Loading…</div><svg></svg></div>
  </div>`;
let chartRows = [], chartFmt = num;
function paintCharts(){
  if (!$("#line")) return;
  drawChart($("#line"), chartRows, "line", chartFmt);
  drawChart($("#candle"), chartRows, "candle", chartFmt);
}
async function fillCharts(symbol, fmt){
  const at = view;
  const rows = await loadChart(symbol);
  if (view !== at) return;
  chartRows = rows; chartFmt = fmt;
  paintCharts();
  const y = $("#years");
  if (y && rows.length) y.innerHTML = yearFacts(rows, fmt);
}

function yearFacts(rows, fmt){
  const year = rows.slice(-252), last = rows.at(-1)[4];
  const thisYear = +rows.at(-1)[0].slice(0, 4);
  const endOf = y => rows.filter(r => r[0] <= `${y}-12-31`).at(-1)?.[4];
  const change = (a, b) => a && b ? signed((b / a - 1) * 100) : '<span class="dim">n/a</span>';
  return `<div>52-week high<b>${fmt(Math.max(...year.map(r => r[2])))}</b></div>
    <div>52-week low<b>${fmt(Math.min(...year.map(r => r[3])))}</b></div>
    <div>Full year ${thisYear - 1}<b>${change(endOf(thisYear - 2), endOf(thisYear - 1))}</b></div>
    <div>${thisYear} so far<b>${change(endOf(thisYear - 1), last)}</b></div>`;
}

/* ---------- live TradingView widgets ---------- */
function widget(box, name, options){
  const s = document.createElement("script");
  s.src = `https://s3.tradingview.com/external-embedding/embed-widget-${name}.js`;
  s.async = true;
  s.textContent = JSON.stringify(options);
  s.onerror = () => { box.innerHTML = '<p class="dim small">The live widget needs an internet connection.</p>'; };
  box.innerHTML = '<div class="tradingview-widget-container"><div class="tradingview-widget-container__widget"></div></div>';
  box.firstChild.append(s);
}
const tvSymbol = s => ({"^GSPC":"FOREXCOM:SPXUSD", "^DJI":"FOREXCOM:DJI", "BRK-B":"NYSE:BRK.B", "B":"NYSE:B"}[s] || s);

/* ---------- front page ---------- */
function front(){
  const layers = Array.from({length:14}, (_, i) => 13 - i).map(i => `<span class="${i ? "" : "face"}" style="transform:translate(-50%,-50%) translateZ(${-i * 2.4}px)" ${i ? 'aria-hidden="true"' : ""}>Stocks</span>`).join("");
  const stars = [...new Set([...(D.picks || []), "AAPL","MSFT","AMZN","TSLA","AMD","PLTR","NVDA","KO","JPM","SPCX"])].map(find).filter(Boolean).slice(0, 12);
  const tools = (what, add, label) => canEdit ? `<div><button class="bubble" data-act="${add}">＋ ${label}</button><button class="bubble" data-act="edit${what}">${editing === what ? "✓ Done" : "✎ Edit"}</button></div>` : "";
  return `
  <section id="home">
    <div class="stage" id="stage" tabindex="0" aria-label="Stocks. Drag, or use the arrow keys, to rotate.">
      <div class="scene" id="scene">
        <div class="ring" id="ring">${stars.map((c, i) => { const b = bubble(c); return `<a class="click" href="#s/${encodeURIComponent(c.symbol)}" title="${esc(c.name)}" style="transform:rotateY(${i * 360 / stars.length}deg) translateZ(var(--r)) translateY(var(--ry))"><span class="rb ${b.cls}" data-a="${i * 360 / stars.length}" style="${b.style}">${tile(c)}<span class="rname">${shortName(c)}</span></span></a>`; }).join("")}</div>
        <h1 class="word">${layers}</h1>
      </div>
    </div>
    <p class="tagline">${D.site.subtitle.split(" ").map(w => `<span>${esc(w)}</span>`).join(" ")}</p>
    <p class="hint">Grab the word and spin it like crazy. Double-click to calm it down.</p>
    <a href="#picks" class="bubble">Show me the good stuff ↓</a>
  </section>
  <section id="picks">
    <div class="head"><h2>Top picks currently</h2>${tools("picks", "newpick", "Add pick")}</div>
    <div class="picks" id="pickgrid">${picksGrid()}</div>
  </section>
  <section id="companies">
    <div class="head"><h2>Companies by category</h2>${tools("stocks", "add", "Add stock")}</div>
    ${location.protocol === "file:" ? '<p class="dim">To add, edit or delete stocks, open the site with start.bat.</p>' : ""}
    <p class="dim">Pick a category, or a company to see its own page.</p>
    <div class="tools"><input id="find" placeholder="Search name or ticker" aria-label="Search companies" value="${esc(search)}"></div>
    <div class="groups" id="groups">${groups()}</div>
  </section>
  <section id="fx">
    <h2>US Dollar → Indian Rupee</h2>
    <div class="two">
      <div class="glass tilt" id="rate">${rate()}</div>
      <div class="glass">
        <h3>Converter</h3>
        <div class="tools"><label>$ <input id="usd" type="number" value="100" min="0" step="any"></label><label>₹ <input id="inr" type="number" min="0" step="any"></label></div>
        <h3>Live ticker</h3>
        <div id="fxlive"></div>
      </div>
    </div>
    ${chartPanels()}
  </section>`;
}
function rate(){
  const f = D.fx;
  if (!f) return "<p>The exchange rate could not be loaded.</p>";
  return `<h3>1 US dollar =</h3><div class="rate">₹${f.rate.toFixed(2)}</div>
    <p>${signed(f.dayChange)} today · ${signed(f.m1)} in 30 days · ${signed(f.y1)} in 1 year</p>
    <p class="dim small">As of ${new Date(f.time * 1000).toLocaleString()}</p>`;
}
function picksGrid(){
  const list = (D.picks || []).map(find).filter(Boolean);
  const all = canEdit && editing === "picks";
  return list.map(c => { const key = "p:" + c.symbol, open = all || openCats.has(key), b = bubble(c); return `<div class="flip tilt${open ? " open still" : ""}" data-key="${esc(key)}">
    <button class="face front glass ${b.cls}" data-act="flip" aria-expanded="${open}" style="${b.style}">${tile(c)}<span class="catname">${shortName(c)}</span><span class="sym">${esc(ticker(c))}</span><span class="small hint">click to flip ↻</span></button>
    <div class="face back glass pick"><button class="flipback" data-act="flip" aria-label="Flip ${esc(c.name)} back">↻</button>
    ${canEdit && editing === "picks" ? `<div class="edits"><button data-act="left" data-s="${esc(c.symbol)}" aria-label="Move ${esc(c.name)} earlier">←</button><button data-act="right" data-s="${esc(c.symbol)}" aria-label="Move ${esc(c.name)} later">→</button><button class="danger" data-act="star" data-s="${esc(c.symbol)}" aria-label="Remove ${esc(c.name)} from Top picks">✕</button></div>` : ""}
    <a class="click" href="#s/${encodeURIComponent(c.symbol)}">${plate(c)}
      <span class="price">${money(c.price, c)}</span>
      <span class="row">${signed(c.dayChange)}<span class="dim small">${c.fromAth == null ? "" : c.fromAth > -0.5 ? "at its high" : Math.abs(c.fromAth).toFixed(0) + "% below high"}</span></span>
      <span class="small dim">${extendedLine(c)}</span>
      ${spark(c.spark)}</a></div></div>`; }).join("") || '<p class="dim">No top picks yet.</p>';
}
/* each category is a card showing only its name; click it and it flips over to show its stocks */
const openCats = new Set();
function groups(){
  const q = search.trim().toLowerCase(), all = !!q || (canEdit && editing === "stocks");
  const out = D.categories.map(g => {
    const list = D.companies.filter(c => c.cat === g.id && (!q || (c.symbol + " " + c.name).toLowerCase().includes(q)));
    if (!list.length) return "";
    const key = "c:" + g.id, open = all || openCats.has(key);
    return `<div class="flip tilt${open ? " open still" : ""}" data-key="${esc(key)}">
      <button class="face front glass" data-act="flip" aria-expanded="${open}">${art(g.id)}<span class="catname">${esc(g.name)}</span><span class="small hint">${list.length} ${list.length === 1 ? "stock" : "stocks"} · click to flip ↻</span></button>
      <div class="face back glass group"><div class="backhead"><a class="click" href="#c/${g.id}">${esc(g.name)} →</a><button class="flipback" data-act="flip" aria-label="Flip ${esc(g.name)} back">↻</button></div>
      ${list.map(c => `<div class="corow"><a class="co click" href="#s/${encodeURIComponent(c.symbol)}">${plate(c)}<small>${esc(ticker(c))}<br>${signed(c.dayChange)}</small></a>${canEdit && editing === "stocks" ? `<span class="edits"><button data-act="edit" data-s="${esc(c.symbol)}" aria-label="Edit ${esc(c.name)}">✎</button><button class="danger" data-act="remove" data-s="${esc(c.symbol)}" aria-label="Delete ${esc(c.name)}">✕</button></span>` : ""}</div>`).join("")}</div></div>`;
  }).join("");
  return out || '<p class="dim">No company matches that search.</p>';
}
function flipCard(f){
  if (!f) return;
  const front = f.querySelector(".front"), back = f.querySelector(".back"), open = !f.classList.contains("open");
  f.style.height = f.offsetHeight + "px";
  f.classList.remove("still");
  void f.offsetHeight;
  f.classList.toggle("open", open);
  f.style.height = (open ? back.offsetHeight : front.offsetHeight) + "px";
  open ? openCats.add(f.dataset.key) : openCats.delete(f.dataset.key);
  front.setAttribute("aria-expanded", open);
  clearTimeout(f.wait);
  f.wait = setTimeout(() => { f.style.height = ""; if (open) f.classList.add("still"); }, 700);
}
function convert(from){
  if (!D.fx || !$("#usd")) return;
  if (from === "inr") $("#usd").value = +($("#inr").value / D.fx.rate).toFixed(2);
  else $("#inr").value = +($("#usd").value * D.fx.rate).toFixed(2);
}

/* the 3D word */
const tip = v => Math.max(-40, Math.min(40, v));   // limit the up/down tilt
const spin = {x:-8, y:-18, vx:0, vy:0, drag:null, idle:0, moved:false};
function spinSetup(){
  const stage = $("#stage");
  stage.onpointerdown = e => { spin.drag = {x:e.clientX, y:e.clientY}; spin.moved = false; spin.vx = spin.vy = 0; };
  stage.onpointermove = e => {
    if (!spin.drag) return;
    const dx = e.clientX - spin.drag.x, dy = e.clientY - spin.drag.y;
    if (!spin.moved && Math.hypot(dx, dy) < 5) return;
    if (!spin.moved) { spin.moved = true; stage.setPointerCapture(e.pointerId); }
    spin.vy = dx * .45; spin.vx = -dy * .35;
    spin.y += spin.vy; spin.x = tip(spin.x + spin.vx);
    spin.drag = {x:e.clientX, y:e.clientY};
  };
  stage.onpointerup = stage.onpointercancel = () => { spin.drag = null; spin.idle = performance.now(); };
  stage.addEventListener("click", e => { if (spin.moved) { e.preventDefault(); e.stopPropagation(); spin.moved = false; } }, true);
  stage.ondblclick = () => Object.assign(spin, {x:-8, y:-18, vx:0, vy:0, idle:0});
  stage.onkeydown = e => {
    const step = {ArrowLeft:[0,-12], ArrowRight:[0,12], ArrowUp:[8,0], ArrowDown:[-8,0]}[e.key];
    if (!step) return;
    e.preventDefault();
    spin.x += step[0]; spin.y += step[1]; spin.idle = performance.now();
  };
}
let turn = 0;
function animate(t){
  requestAnimationFrame(animate);
  const scene = $("#scene");
  if (!scene || scrollY > innerHeight) return;
  if (!spin.drag) {
    spin.y += spin.vy; spin.x = tip(spin.x + spin.vx);
    spin.vx *= .93; spin.vy *= .93;
    if (!calm && t - spin.idle > 2500) { spin.y += Math.sin(t / 1400) * .12; turn += .12; }
  }
  scene.style.transform = `rotateX(${spin.x}deg) rotateY(${spin.y}deg)`;
  $("#ring").style.setProperty("--r", Math.min(470, innerWidth * .36, innerHeight * .46) + "px");
  $("#ring").style.setProperty("--ry", Math.min(95, innerHeight * .09) + "px");
  $("#ring").style.transform = `rotateY(${turn}deg)`;
  $$("#ring .rb").forEach(b => { b.style.transform = `translate(-50%,-50%) rotateY(${-(+b.dataset.a + turn + spin.y)}deg)`; });   // always facing you, so names read the right way
}

/* ---------- category page ---------- */
function numbers(c){
  const off = c.fromAth == null ? 0 : Math.max(0, Math.min(100, 100 + c.fromAth));
  return `
    <div class="row"><span class="price">${money(c.price, c)}</span><span>${c.dayChange == null ? "" : signed(c.dayChange) + ` <span class="dim small">${session(c)}</span>`}</span></div>
    <div class="small dim">${extendedLine(c)}</div>
    <div>
      <div class="row small"><span class="dim">All-time high</span><span><b>${money(c.ath, c)}</b> <span class="dim">${esc(c.athDate || "")}</span></span></div>
      <div class="bar"><i style="width:${off}%"></i></div>
      <div class="small dim">${c.fromAth == null ? "" : c.fromAth > -0.5 ? "At its high" : Math.abs(c.fromAth).toFixed(0) + "% below the high"}</div>
    </div>
    <div class="chips"><div><small>This year</small>${signed(c.ytd)}</div><div><small>1 year</small>${signed(c.y1)}</div><div><small>2 years</small>${signed(c.y2)}</div></div>`;
}
const badge = c => c.check ? `<span class="badge ${c.check[0]}">${LABEL[c.check[0]]}</span>` : "";
function cards(cat){
  let list = D.companies.filter(c => c.cat === cat);
  const key = {ytd:c => -(c.ytd ?? -1e9), y1:c => -(c.y1 ?? -1e9), dip:c => c.fromAth ?? 1e9, name:c => c.name}[sort];
  if (key) list = [...list].sort((a, b) => key(a) > key(b) ? 1 : key(a) < key(b) ? -1 : 0);
  return list.map(c => `<a class="glass card click tilt" href="#s/${encodeURIComponent(c.symbol)}">
    <div class="row">${plate(c)}<span class="dim">${esc(ticker(c))}</span></div>
    ${numbers(c)}
    <div class="mini">${spark(c.spark)}${miniCandles(c.candles)}</div>
    <div class="row small dim"><span>Line: 1 year</span><span>Candles: 30 days</span></div>
    <div class="small">${esc(c.line)}</div>
    <div>${badge(c)}</div>
  </a>`).join("");
}
function categoryPage(g){
  return `<div class="crumbs"><a class="click" href="#companies">← All categories</a></div>
    <h2>${esc(g.name)}</h2><p class="dim">${esc(g.note)}</p>
    <div class="tools"><select id="sort" aria-label="Sort">${[["list","My order"],["ytd","Best this year"],["y1","Best 1 year"],["dip","Biggest dip"],["name","Name"]].map(([v, t]) => `<option value="${v}" ${v === sort ? "selected" : ""}>${t}</option>`).join("")}</select></div>
    <div class="grid" id="grid">${cards(g.id)}</div>`;
}

/* ---------- one company ---------- */
function liveBlock(c){
  const other = cur === "INR" ? "USD" : "INR";
  return `${numbers(c)}${!isIndex(c) && D.fx ? `<p class="small dim">Same price in ${other}: ${money(c.price, c, other)} at ₹${D.fx.rate.toFixed(2)} per dollar</p>` : ""}`;
}
function companyPage(c){
  const g = D.categories.find(x => x.id === c.cat) || {id:c.cat, name:"Other"};
  const mates = D.companies.filter(x => x.cat === c.cat);
  const i = mates.indexOf(c);
  const link = (x, text) => `<a class="click" style="display:inline-block" href="#s/${encodeURIComponent(x.symbol)}">${text}</a>`;
  const block = (title, text) => text ? `<div class="glass"><h3>${title}</h3><p>${esc(text)}</p></div>` : "";
  return `
    <div class="crumbs"><a class="click" href="#c/${g.id}">← ${esc(g.name)}</a>
      <span>${mates.length > 1 ? link(mates[(i - 1 + mates.length) % mates.length], "‹ " + esc(ticker(mates[(i - 1 + mates.length) % mates.length]))) + " " + link(mates[(i + 1) % mates.length], esc(ticker(mates[(i + 1) % mates.length])) + " ›") : ""}</span></div>
    <div class="row" style="align-items:center">${plate(c, true)}<span class="dim">${esc(ticker(c))} · ${esc(g.name)}</span></div>
    ${canEdit ? `<div class="tools"><button class="bubble" data-act="star" data-s="${esc(c.symbol)}">${D.picks?.includes(c.symbol) ? "★ In Top picks" : "☆ Add to Top picks"}</button><button class="bubble" data-act="edit" data-s="${esc(c.symbol)}">✎ Edit</button><button class="bubble danger" data-act="remove" data-s="${esc(c.symbol)}">✕ Delete</button></div>` : ""}
    <div class="stack">
      <div class="glass" id="live">${liveBlock(c)}</div>
      <div class="glass"><h3>Yearly analysis</h3><div class="facts" id="years"></div>
        ${c.worstFall != null ? `<p class="small dim" style="margin-top:8px">Worst fall in the last 5 years: ${c.worstFall}%. Price history starts ${esc(c.listed)}.</p>` : ""}</div>
      <div>${chartPanels()}${isIndex(c) ? "" : '<p class="small dim">Charts are in US dollars.</p>'}</div>
      ${block("What they do", c.does)}
      ${block("My take", c.mine)}
      ${c.check ? `<div class="glass"><h3>Research check ${badge(c)}</h3><p>${esc(c.check[1])}</p></div>` : ""}
      ${block("Why it could go up", c.why)}
      ${block("What could go wrong", c.risk)}
      ${block("Bottom line", c.line)}
      ${c.src ? `<div class="glass"><h3>Sources</h3><ul>${c.src.map(([t, u]) => `<li><a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a></li>`).join("")}</ul></div>` : ""}
      <div class="glass"><h3>Live market chart</h3><button id="golive">Show the TradingView live chart</button><div id="tv"></div></div>
    </div>`;
}

/* ---------- summary ---------- */
function summary(){
  const stocks = D.companies.filter(c => !isIndex(c));
  const companies = new Set(stocks.map(c => c.symbol === "GOOG" ? "GOOGL" : c.symbol)).size;
  const cats = D.categories.filter(g => g.id !== "index" && stocks.some(c => c.cat === g.id));
  const bars = rows => {
    const max = Math.max(...rows.map(r => Math.abs(r.value)), 1);
    return rows.map(r => `<a class="hbar click" style="display:grid" href="${r.href}"><span>${esc(r.label)}</span><div class="bar"><i class="${r.value < 0 ? "neg" : ""}" style="width:${Math.abs(r.value) / max * 100}%"></i></div><span>${signed(r.value)}</span></a>`).join("");
  };
  const averages = cats.map(g => {
    const v = stocks.filter(c => c.cat === g.id && c.ytd != null).map(c => c.ytd);
    return {label:g.name, href:"#c/" + g.id, value:v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0};
  }).sort((a, b) => b.value - a.value);
  const rank = (key, dir) => stocks.filter(c => c[key] != null).sort((a, b) => dir * (a[key] - b[key])).slice(0, 8)
    .map(c => ({label:ticker(c) + "  " + c.name, href:"#s/" + encodeURIComponent(c.symbol), value:c[key]}));
  const count = s => D.companies.filter(c => c.check?.[0] === s).length;
  return `<h2>Summary</h2>
  <div class="stats">
    <div class="glass tilt"><b>${companies}</b>companies</div>
    <div class="glass tilt"><b>${stocks.length}</b>stock tickers (GOOG and GOOGL are one company)</div>
    <div class="glass tilt"><b>${cats.length}</b>categories, plus 2 market indexes</div>
    <div class="glass tilt"><b>${stocks.filter(c => c.fromAth != null && c.fromAth <= -30).length}</b>at least 30% below their high</div>
  </div>
  <div class="stack">
    <div class="glass"><ul>
      <li><b>The big theme is AI:</b> chips, the networks between them, the data centers that hold them and the power that runs them. These rise and fall together, so owning many of them is not real diversification.</li>
      <li><b>A dip is not automatically a bargain.</b> Sandisk, the neo clouds and Oracle fell for real reasons: price forecasts, debt and reliance on one customer.</li>
      <li><b>Steadier names</b> in this list: Waste Management, Coca-Cola, Berkshire, McKesson, Cardinal and the S&amp;P 500.</li>
      <li><b>Most speculative:</b> the quantum stocks, IREN, CoreWeave and Kymera.</li>
      <li><b>Before sharing a reason, check it:</b> of the ideas tested here, ${count("holds")} hold, ${count("partly")} hold only partly${count("fix") ? `, ${count("fix")} need fixing` : ""} and ${count("unverified")} are not verified.</li>
      <li><b>For a beginner:</b> share price alone does not tell you whether a stock is expensive, and many brokers sell fractions of a share. This is general information, not a suggestion to buy anything.</li>
    </ul></div>
    <div class="glass"><h3>This year by category (average)</h3>${bars(averages)}</div>
  </div>
  <div class="two">
    <div class="glass"><h3>Top gainers this year</h3>${bars(rank("ytd", -1))}</div>
    <div class="glass"><h3>Furthest below their high</h3>${bars(rank("fromAth", 1))}</div>
  </div>`;
}


/* ---------- about: a short summary first, then the full guide ---------- */
function aboutPage(){
  const sec = (id, title, body) => `<section class="glass guide" id="g-${id}"><h3>${title}</h3>${body}</section>`;
  const items = rows => `<ul>${rows.map(([b, t]) => `<li><b>${b}</b> ${t}</li>`).join("")}</ul>`;
  const names = D.categories.filter(g => g.id !== "index").map(g => g.name).join(", ");
  return `<h2>About this site</h2>
  <div class="glass intro">
    <p class="lead">These are the stocks I like, and why.</p>
    <p>A personal list of companies I follow, with live prices, simple charts, and my own reasons each one could go up or go wrong. It's my opinion, not advice. Look around, compare, and make up your own mind.</p>
    <div class="tools"><a class="bubble click" href="#picks">See my top picks</a><button class="bubble" data-act="guide" data-to="g-start">Read the full guide ↓</button></div>
  </div>

  <div class="stack">
  ${sec("start", "Start here in 30 seconds", `<ol class="steps">
    <li><b>Top picks</b>: tap a card to flip it and see the price and chart.</li>
    <li><b>Companies</b>: tap a category, like AI Chips, to flip it and see the stocks inside.</li>
    <li><b>Tap any company</b> to open its own page with the full story.</li>
    <li><b>Switch $ / ₹</b> at the top to see prices in dollars or rupees.</li></ol>`)}

  ${sec("what", "What this site is", `<p>It's one person's stock watchlist made into a website. Each company has a short write-up: what the company does, why I like it, what could go wrong, and a one-line bottom line. Prices update by themselves every 15 minutes while the US market is open.</p>
    <p>The companies are grouped into ${D.categories.length - 1} themes: ${esc(names)}. The S&amp;P 500 and Dow Jones are included so you have something to compare against.</p>`)}

  ${sec("pages", "What's on each page", items([
    ["Home:", "the big 3D “Stocks” word with my favorite companies circling it. Above it, a green bull and red bear show who won today: when the S&amp;P 500 is up the bull is bigger, and when it's down the bear is. Drag the word to spin it."],
    ["Top picks:", "my favorites right now. The front shows the company; tap to flip for the price, today's move, how far it is from its high, and a 1-year chart."],
    ["Companies:", "every stock, grouped by theme. Tap a theme to flip it open, or tap its name to see all of its stocks as cards you can sort, for example by best this year or biggest dip."],
    ["A company's page:", "price, line and candlestick charts, yearly results, what the company does, my take, why it could go up, what could go wrong, sources, and a live TradingView chart."],
    ["USD → INR:", "today's dollar-to-rupee rate, a converter, and a chart of the rate over time."],
    ["Summary:", "the big picture: how each theme is doing this year, the top gainers, and the stocks furthest below their high."],
    ["My list:", "your own notes. Add any ticker and your reason. They're saved only on your phone or computer, and nobody else can see them."]
  ]))}

  ${sec("numbers", "How to read the numbers", items([
    ["Green ▲ / red ▼:", "how much the price moved today."],
    ["Pre-market, after hours, overnight:", "trading outside normal US hours (9:30 am to 4 pm New York time). These prices move on news but are thinner, so take them lightly."],
    ["Below high:", "how far the price is under its all-time high. A big dip is not automatically a bargain; it can have a real reason."],
    ["This year / 1 year / 2 years:", "how much the price changed over that time."],
    ["Line chart vs candles:", "the line shows the trend. Each candle shows one day: its open, close, high and low (green means it closed up, red means down)."],
    ["Research check badge:", "whether the reason I gave was checked against sources: it holds, holds partly, needs fixing, or isn't verified yet."]
  ]))}

  ${sec("controls", "Buttons and little extras", items([
    ["🔍 Search", "(or press / on a keyboard): find any company by name or ticker."],
    ["$ / ₹", "shows every price in US dollars or Indian rupees."],
    ["🎨 Colors:", "pick a color theme. You can also turn the sparkle effects and the $/₹ cursor on or off here, and turning sparkle off makes the site calmer and faster on older phones."],
    ["Moving ticker:", "the strip under the menu shows today's moves. Tap any ticker to open it."],
    ["Cards that build themselves:", "as you scroll, cards form out of tiny dots. With sparkle off they simply appear."],
    ["Blue powder:", "move your cursor through it and it drifts away."]
  ]))}

  ${sec("good", "Good to know", items([
    ["Not financial advice.", "This is an educational project. It is my opinion, written and fact-checked with AI help, and not a recommendation to buy or sell anything. I can be wrong."],
    ["Prices can be delayed.", "They come from Yahoo Finance and TradingView and may lag or have errors. Do not rely on them for a trade."],
    ["News notes don't update themselves.", `They were last researched ${esc(D.site?.researched || "recently")}.`],
    ["Safe to open.", "It's just a web page: nothing to download, no sign-up and no permissions. I collect nothing about you, but the fonts, logos and live charts load from other companies' servers."],
    ["Starting out?", "Many brokers sell parts of a share, so the price of one share says little on its own. For decisions about your own money, talk to a licensed financial adviser."]
  ]))}
  </div>`;
}

/* ---------- privacy and terms ---------- */
/* the agreement lasts only until the page is reloaded, so the pad drops down on every visit and refresh */
let agreed = false;
try { localStorage.removeItem("disclaimer-agreed-v1"); } catch {}   // forget what older versions saved
function privacyPage(){
  const rows = [
    ["Privacy", "This site has no accounts, and I do not collect or sell your personal information. The only form is “My list”: what you type there is saved in your own browser’s local storage and is never sent to me. Your browser also stores your color, currency and effect settings. Clearing this site’s data in your browser removes all of it."],
    ["Hosting and other services", "This site is hosted on GitHub Pages, and GitHub may log visitor information such as IP addresses. Fonts (Google Fonts), the 3D animation library (jsDelivr), company logos (Parqet, Financial Modeling Prep and Google) and the live charts (TradingView) load from those companies’ servers. They can see your IP address, and TradingView may set its own cookies."],
    ["Not financial advice", "This is my personal research, for learning only. It is not a recommendation to buy, sell or hold anything."],
    ["Accuracy", "It was made with AI help. Prices and facts may be wrong or out of date, so check them yourself."],
    ["Responsibility", "Any decision you make is your own. I am not responsible for losses."],
    ["Links", "I do not control other websites linked from here."]
  ];
  return `<h2>Privacy and terms</h2>
  <p class="dim">Last updated December 26, 2026</p>
  ${agreed ? "" : `<div class="glass agreebox"><p>Please read this, then agree to keep using the site.</p><label class="agreecheck"><input type="checkbox" class="agreeinput"><i aria-hidden="true"></i><span>Yes, I agree and understand that this is not financial advice and is just for viewing</span></label></div>`}
  <div class="stack">${rows.map(([h, t]) => `<section class="glass guide"><h3>${h}</h3><p>${t}</p></section>`).join("")}</div>`;
}
/* the hanging disclaimer pad: shown until the visitor agrees, except while they read the policy */
function padSync(){
  const pad = $("#pad"), show = !agreed && view !== "privacy";
  document.documentElement.classList.toggle("padopen", show);
  $$("nav, .tape, main, footer").forEach(el => { el.inert = show; });
  if (show === !pad.hidden || pad.classList.contains("bye")) return;
  pad.hidden = !show;
  if (show) requestAnimationFrame(() => $("#agree").focus({preventScroll:true}));
}
/* ticking the box saves the answer, lifts the pad away and goes to the home page */
function agree(){
  if (agreed) return;
  agreed = true;
  $$(".agreeinput").forEach(box => { box.checked = true; box.disabled = true; });
  const pad = $("#pad"), wait = calm ? 0 : 380;   // a moment to see the tick
  setTimeout(() => {
    if (!pad.hidden && !calm) {
      pad.classList.add("bye");
      setTimeout(() => { pad.hidden = true; pad.classList.remove("bye"); }, 650);
    }
    document.documentElement.classList.remove("padopen");
    $$("nav, .tape, main, footer").forEach(el => { el.inert = false; });
    if (location.hash === "#home") route(false); else location.hash = "home";
    if (calm) padSync();
  }, wait);
}
document.addEventListener("change", e => { if (e.target.classList.contains("agreeinput") && e.target.checked) agree(); });

/* ---------- your own list, saved in this browser ---------- */
const notes = () => store.get("playbook-notes", []);
function minePage(){
  return `<h2>My own list</h2>
  <p class="dim">Add a ticker and your reason. It is saved only in this browser, so other people do not see it. Use Export to back it up or move it.</p>
  <form id="add" class="glass" style="margin:14px 0">
    <div class="tools"><input name="symbol" placeholder="Ticker, e.g. COST" required maxlength="12"><input name="title" placeholder="Name or heading" style="flex:1;min-width:180px"></div>
    <textarea name="note" rows="4" placeholder="Why I like it, what could go wrong" style="width:100%" required></textarea>
    <div class="tools"><button>Add to my list</button><button type="button" id="export">Export</button><button type="button" id="import">Import</button><input type="file" id="file" accept=".json" hidden></div>
  </form>
  <div class="grid">${notes().map((n, i) => {
    const c = find(n.symbol);
    const href = c ? "#s/" + encodeURIComponent(n.symbol) : "https://www.tradingview.com/symbols/" + encodeURIComponent(n.symbol) + "/";
    return `<div class="glass tilt"><div class="row">${plate(c || {symbol:n.symbol, name:n.symbol})}<span class="dim small">${esc(n.date)}</span></div>
      <p><b>${esc(n.title)}</b></p>${c ? `<p class="price">${money(c.price, c)}</p>` : ""}
      <p class="small" style="white-space:pre-wrap">${esc(n.note)}</p>
      <div class="tools"><a href="${href}" ${c ? "" : 'target="_blank" rel="noopener"'}>${c ? "Open page" : "See chart on TradingView"}</a><button data-del="${i}">Delete</button></div></div>`;
  }).join("") || '<p class="dim">Nothing added yet.</p>'}</div>`;
}

/* ---------- routing ---------- */
let watcher;
function reveal(){
  watcher?.disconnect();
  if (calm || !("IntersectionObserver" in window)) return;
  watcher = new IntersectionObserver(list => list.forEach(e => {
    const el = e.target;
    if (!e.isIntersecting) {                                            // off screen: hide it, so it forms again next time
      if (!el.dataset.building && sparkle) el.classList.add("reveal");
      return;
    }
    if (e.intersectionRatio < .12 || el.dataset.building || !el.classList.contains("reveal")) return;
    el.dataset.building = 1;
    const pop = () => { el.classList.add("seen"); setTimeout(() => { el.classList.remove("reveal", "seen", "fliprev"); delete el.dataset.building; }, 900); };   // removed after, so the tilt works
    if (sparkle && window.buildCard) buildCard(el, pop);                 // dots fly in and form the whole card first
    else { el.classList.add("fliprev"); requestAnimationFrame(() => requestAnimationFrame(pop)); }
  }), {threshold:[0, .12]});
  $$("#page .glass:not(.face), #page .flip").forEach(el => { if (el.getBoundingClientRect().top > innerHeight) el.classList.add("reveal"); watcher.observe(el); });
}
function status(){
  const age = Math.round((Date.now() / 1000 - D.updated) / 60);
  const stale = D.companies.filter(c => c.stale).length;
  $("#status").textContent = `Prices updated ${new Date(D.updated * 1000).toLocaleString()} (${age < 1 ? "just now" : age < 90 ? age + " min ago" : age < 2880 ? Math.round(age / 60) + " hours ago" : Math.round(age / 1440) + " days ago"}) · ${marketState()}${stale ? " · " + stale + " tickers could not refresh" : ""}`;
  $("#researched").textContent = D.site.researched;
  const state = marketState();
  $("#session").className = /closed|break/.test(state) ? "" : "live";
  $("#session").textContent = `${state} · ${age < 1 ? "just updated" : age < 90 ? age + " min ago" : "prices are old"}`;
  const strip = D.companies.filter(c => c.dayChange != null).map(c => `<a href="#s/${encodeURIComponent(c.symbol)}">${esc(ticker(c))} ${signed(c.dayChange)}</a>`).join("");
  $("#tape").innerHTML = strip + strip.replaceAll("<a ", '<a tabindex="-1" aria-hidden="true" ');
}
function route(force){
  if (!D) { $("#page").innerHTML = '<p class="glass">No price data yet. Run <b>python update_data.py</b> in this folder, then reload.</p>'; return; }
  let hash = "";
  try { hash = decodeURIComponent(location.hash.slice(1)); } catch {}
  const [kind, id] = hash.split("/");
  const cat = kind === "c" && D.categories.find(g => g.id === id);
  const co = kind === "s" && find(id);
  const next = cat ? "c/" + id : co ? "s/" + id : ["summary", "mine", "about", "privacy"].includes(kind) ? kind : "front";
  const section = next === "front" && ["picks", "companies", "fx"].includes(kind) ? kind : "";
  const changed = next !== view;
  if (changed || force) {
    view = next; chartRows = [];
    if (changed) search = "";
    $("#page").innerHTML = next === "front" ? front() : cat ? categoryPage(cat) : co ? companyPage(co) : next === "summary" ? summary() : next === "about" ? aboutPage() : next === "privacy" ? privacyPage() : minePage();
    document.title = co ? co.name + " · Stocks" : next === "privacy" ? "Privacy and terms · Stocks" : "Stocks";
    if (next === "front") {
      spinSetup(); convert("usd");
      widget($("#fxlive"), "single-quote", {symbol:"FX_IDC:USDINR", colorTheme:theme === "powder" ? "light" : "dark", isTransparent:true, width:"100%"});
      fillCharts("USDINR", v => "₹" + v.toFixed(2));
    }
    if (co) fillCharts(co.symbol, v => (isIndex(co) ? "" : "$") + num(v));
    reveal();
    if (changed && !section) scrollTo({top:0, behavior:"instant"});
  }
  if (section && !force) document.getElementById(section).scrollIntoView({behavior:calm || changed ? "instant" : "smooth"});
  else if (next === "front" && kind === "home" && !force) scrollTo({top:0, behavior:calm ? "instant" : "smooth"});
  mark();
  status();
  padSync();
}
/* underline the menu entry for where you are */
function mark(){
  let at = view;
  if (view === "front") at = ["fx", "companies", "picks"].find(s => document.getElementById(s).getBoundingClientRect().top < innerHeight * .4) || "home";
  else if (view.startsWith("c/") || view.startsWith("s/")) at = "companies";
  $$(".jump a").forEach(a => a.classList.toggle("on", a.getAttribute("href") === "#" + at));
  if (!$(".jump a:hover")) lens($(".jump a.on"));
}
/* the glass bubble that slides under the menu */
function lens(a){
  if (!a) return;
  $("#lens").style.width = a.offsetWidth + 6 + "px";
  $("#lens").style.transform = `translateX(${a.offsetLeft - 3}px)`;
}
$("#jump").addEventListener("pointerover", e => lens(e.target.closest("a")));
$("#jump").addEventListener("pointerleave", () => lens($(".jump a.on")));
function rerender(){ const y = scrollY; route(true); scrollTo({top:y, behavior:"instant"}); }

/* ---------- controls ---------- */
function setTheme(id){
  theme = id; store.set("theme", id);
  document.documentElement.dataset.theme = id;
  $$("#themes button").forEach(b => { b.classList.toggle("on", b.dataset.pick === id); b.setAttribute("aria-pressed", b.dataset.pick === id); });
}
function setCurrency(c){
  cur = c; store.set("cur", c);
  $$("[data-cur]").forEach(b => { b.classList.toggle("on", b.dataset.cur === c); b.setAttribute("aria-pressed", b.dataset.cur === c); });
}
$("#themes").innerHTML = '<button data-act="sparkle"></button><button data-act="money"></button>' + THEMES.map(([title, ...list]) => `<h3>${title}</h3>` + list.map(([id, name, ...colors]) =>
  `<button data-pick="${id}"><span class="sw">${colors.map(c => `<i style="background:${c}"></i>`).join("")}</span>${esc(name)}</button>`).join("")).join("");

/* ---------- editing (only when server.py runs the site on your own computer) ---------- */
async function api(action, body = {}){
  const r = await fetch("api/" + action, {method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify(body)});
  const answer = await r.json();
  if (!r.ok) throw new Error(answer.error);
  await refresh();
}
let toastTimer;
function toast(text, undo){
  const t = $("#toast");
  t.innerHTML = esc(text) + (undo ? ' <button data-act="undo">Undo</button>' : "");
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, undo ? 9000 : 4000);
}
async function change(action, body, text){
  try { await api(action, body); rerender(); toast(text, action !== "undo"); }
  catch (e) { toast(e.message || "That did not work. Is the start window still open?"); }
}
function stockForm(symbol, pick){
  const c = find(symbol) || {}, isNew = !c.symbol;
  const cat = c.cat || (view.startsWith("c/") ? view.slice(2) : D.categories[0]?.id);
  const area = (name, label, hint) => `<label>${label}<textarea name="${name}" rows="2" placeholder="${hint}">${esc(c[name])}</textarea></label>`;
  $("#dialog").innerHTML = `<form id="stockform" data-new="${isNew ? 1 : ""}">
    <div class="head"><h2>${isNew ? "Add a stock" : "Edit " + esc(ticker(c))}</h2><button type="button" class="round" data-act="close" aria-label="Close">✕</button></div>
    ${isNew ? '<p class="dim">Only the ticker is needed. Prices, charts and the logo are found for you.</p>' : ""}
    <label>Ticker<input name="symbol" value="${esc(c.symbol)}" placeholder="COST" required maxlength="12" autocomplete="off" ${isNew ? "" : "readonly"}></label>
    <label>Company name<input name="name" value="${esc(c.name)}" placeholder="Leave empty to find it automatically"></label>
    <label>Category<select name="cat">${D.categories.map(g => `<option value="${esc(g.id)}" ${g.id === cat ? "selected" : ""}>${esc(g.name)}</option>`).join("")}<option value="+">+ New category…</option></select></label>
    <label id="newcat" hidden>New category name<input name="newCat" maxlength="60"></label>
    ${area("does", "What they do", "In one sentence")}
    ${area("mine", "My take", "Why you like it")}
    ${area("why", "Why it could go up", "")}
    ${area("risk", "What could go wrong", "")}
    ${area("line", "Bottom line", "One line to remember")}
    <label><input type="checkbox" name="pick" ${pick || D.picks?.includes(c.symbol) ? "checked" : ""}> Show in Top picks</label>
    <p class="down" id="formerror" role="alert"></p>
    <button class="bubble" id="savestock">${isNew ? "Add it" : "Save"}</button>
  </form>`;
  $("#dialog").showModal();
}
async function saveStock(form){
  const body = Object.fromEntries(new FormData(form));
  body.isNew = !!form.dataset.new;
  body.pick = form.pick.checked;
  if (body.cat !== "+") body.newCat = "";
  const button = $("#savestock");
  button.disabled = true; button.textContent = "Getting prices…";
  try {
    await api("save", body);
    $("#dialog").close();
    rerender();
    toast(body.symbol.toUpperCase() + (body.isNew ? " added" : " saved"), true);
  } catch (e) {
    $("#formerror").textContent = e.message || "That did not work. Is the start window still open?";
    button.disabled = false; button.textContent = "Try again";
  }
}
/* search box: used to jump to a company, or to choose a top pick */
function openSearch(forPick){
  $("#dialog").innerHTML = `<div class="head"><h2>${forPick ? "Add a top pick" : "Find a stock"}</h2><button class="round" data-act="close" aria-label="Close">✕</button></div>
    <input id="quick" data-pick="${forPick ? 1 : ""}" placeholder="Type a name or ticker" aria-label="Search" style="width:100%" autocomplete="off"><div id="results"></div>`;
  $("#dialog").showModal();
  results();
}
function results(){
  const box = $("#quick"), q = box.value.trim().toLowerCase(), forPick = !!box.dataset.pick;
  const list = D.companies.filter(c => (!forPick || !D.picks?.includes(c.symbol)) && (!q || (c.symbol + " " + c.name).toLowerCase().includes(q))).slice(0, 8);
  $("#results").innerHTML = list.map(c => `<a class="co click" ${forPick ? `data-act="pickadd" data-s="${esc(c.symbol)}"` : 'data-act="close"'} href="#s/${encodeURIComponent(c.symbol)}">${plate(c)}<small>${esc(ticker(c))}<br>${signed(c.dayChange)}</small></a>`).join("")
    + (forPick ? '<button data-act="add" data-forpick="1">＋ A stock that is not on the site yet</button>' : list.length ? "" : '<p class="dim">Nothing found.</p>');
}
function act(t){
  const s = t.dataset.s, picks = [...(D.picks || [])], i = picks.indexOf(s);
  const move = by => { [picks[i], picks[i + by]] = [picks[i + by], picks[i]]; change("picks", {picks}, "Moved"); };
  ({
    themes(){ const p = $("#themes"); p.hidden = !p.hidden; t.setAttribute("aria-expanded", !p.hidden); },
    search(){ openSearch(false); },
    sparkle(){ toggleSparkle(); },
    flip(){ flipCard(t.closest(".flip")); },
    guide(){ document.getElementById(t.dataset.to)?.scrollIntoView({behavior:calm ? "instant" : "smooth"}); },
    money(){ toggleMoney(); },
    close(){ $("#dialog").close(); },
    editpicks(){ editing = editing === "picks" ? "" : "picks"; rerender(); },
    editstocks(){ editing = editing === "stocks" ? "" : "stocks"; rerender(); },
    newpick(){ openSearch(true); },
    pickadd(){ $("#dialog").close(); change("picks", {picks:[...picks, s]}, "Added to Top picks"); },
    star(){ i < 0 ? change("picks", {picks:[...picks, s]}, "Added to Top picks") : change("picks", {picks:picks.filter(x => x !== s)}, "Removed from Top picks"); },
    left(){ if (i > 0) move(-1); },
    right(){ if (i < picks.length - 1) move(1); },
    add(){ $("#dialog").close(); stockForm("", !!t.dataset.forpick); },
    edit(){ stockForm(s); },
    async remove(){
      if (!confirm(`Delete ${s} from the site? You can undo it right after.`)) return;
      const here = view === "s/" + s;
      await change("delete", {symbol:s}, s + " deleted");
      if (here && !find(s)) location.hash = "companies";
    },
    undo(){ change("undo", {}, "Undone"); }
  })[t.dataset.act]?.();
}

document.addEventListener("click", e => {
  if (e.target === $("#dialog") && !$("#stockform")) return $("#dialog").close();
  const t = e.target.closest("button, a");
  if (!e.target.closest("#themes, [data-act=themes]")) { $("#themes").hidden = true; $("[data-act=themes]").setAttribute("aria-expanded", false); }
  if (!t) return;
  if (t.dataset.act) { if (t.dataset.act === "pickadd") e.preventDefault(); return act(t); }
  if (t.dataset.pick) { setTheme(t.dataset.pick); if (view === "front") rerender(); return; }
  if (t.dataset.cur) { setCurrency(t.dataset.cur); return rerender(); }
  if (t.dataset.range) {
    range = +t.dataset.range;
    $$("[data-range]").forEach(b => b.classList.toggle("on", b === t));
    return paintCharts();
  }
  if (t.dataset.del !== undefined) { const list = notes(); list.splice(+t.dataset.del, 1); store.set("playbook-notes", list); return route(true); }
  if (t.id === "golive") {
    t.hidden = true;
    $("#tv").className = "tv";
    return widget($("#tv"), "advanced-chart", {symbol:tvSymbol(view.slice(2)), interval:"D", theme:theme === "powder" ? "light" : "dark", width:"100%", height:420, allow_symbol_change:false});
  }
  if (t.id === "export") {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(notes(), null, 2)], {type:"application/json"}));
    a.download = "my-stock-notes.json";
    return a.click();
  }
  if (t.id === "import") return $("#file").click();
  /* a menu link to the page you are already on still scrolls */
  if (t.tagName === "A" && t.getAttribute("href") === location.hash) route(false);
});
document.addEventListener("input", e => {
  if (e.target.id === "find") { search = e.target.value; $("#groups").innerHTML = groups(); }
  if (e.target.id === "quick") results();
  if (e.target.name === "cat") { $("#newcat").hidden = e.target.value !== "+"; $("#newcat input").required = e.target.value === "+"; }
  if (e.target.id === "usd" || e.target.id === "inr") convert(e.target.id);
  if (e.target.id === "sort") { sort = e.target.value; $("#grid").innerHTML = cards(view.slice(2)); }
});
document.addEventListener("change", async e => {
  if (e.target.id !== "file" || !e.target.files[0]) return;
  try {
    const list = JSON.parse(await e.target.files[0].text());
    if (!Array.isArray(list)) throw 0;
    store.set("playbook-notes", list.filter(n => n && typeof n.symbol === "string"));
    route(true);
  } catch { alert("That file is not a notes export."); }
});
document.addEventListener("submit", e => {
  e.preventDefault();
  if (e.target.id === "stockform") return saveStock(e.target);
  const f = new FormData(e.target);
  store.set("playbook-notes", [...notes(), {symbol:f.get("symbol").trim().toUpperCase(), title:f.get("title").trim(), note:f.get("note").trim(), date:new Date().toLocaleDateString()}]);
  route(true);
});

document.addEventListener("keydown", e => {
  if (e.key === "Escape") $("#themes").hidden = true;
  if (e.key === "Enter" && e.target.id === "quick") return $("#results a, #results button")?.click();
  if (e.key === "/" && !$("#dialog").open && !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) { e.preventDefault(); openSearch(false); }
});

/* 3D tilt on cards, with a shine that follows the mouse */
let tilted;
document.addEventListener("pointermove", e => {
  if (e.pointerType !== "mouse" || calm) return;
  const el = e.target.closest?.(".tilt");
  if (tilted && tilted !== el) tilted.style.transform = "";
  tilted = el;
  if (!el) return;
  const b = el.getBoundingClientRect();
  el.style.setProperty("--sx", e.clientX - b.left + "px");
  el.style.setProperty("--sy", e.clientY - b.top + "px");
  const strength = Math.min(7, 1800 / Math.max(b.width, b.height));
  el.style.transform = `perspective(900px) rotateX(${(.5 - (e.clientY - b.top) / b.height) * strength}deg) rotateY(${((e.clientX - b.left) / b.width - .5) * strength}deg) translateY(-3px)`;
});

addEventListener("hashchange", () => route(false));
addEventListener("scroll", () => view && mark(), {passive:true});
let resizing;
addEventListener("resize", () => { clearTimeout(resizing); resizing = setTimeout(paintCharts, 150); });

function refresh(){
  return new Promise(done => {
    const script = document.createElement("script");
    script.src = "data.js?t=" + Date.now();
    script.onload = () => { D = window.STOCK_DATA; script.remove(); status(); done(true); };
    script.onerror = () => { script.remove(); status(); done(false); };
    document.body.append(script);
  });
}
/* Every minute: read new prices and update numbers in place, so nothing jumps around. */
setInterval(async () => {
  if (!await refresh()) return;
  if (view === "front") {
    $("#rate").innerHTML = rate();
    $("#pickgrid").innerHTML = picksGrid();
    if (!/INPUT/.test(document.activeElement?.tagName)) { $("#groups").innerHTML = groups(); convert("usd"); }
    fillCharts("USDINR", v => "₹" + v.toFixed(2));
  } else if (view.startsWith("s/")) {
    const c = find(view.slice(2));
    if (c) { $("#live").innerHTML = liveBlock(c); fillCharts(c.symbol, v => (isIndex(c) ? "" : "$") + num(v)); }
  } else if (view.startsWith("c/")) $("#grid").innerHTML = cards(view.slice(2));
  else if (view === "summary") rerender();
}, 60000);

document.documentElement.style.setProperty("--navh", $("nav").offsetHeight + "px");
new ResizeObserver(() => { document.documentElement.style.setProperty("--navh", $("nav").offsetHeight + "px"); mark(); }).observe($("nav"));
document.fonts?.ready.then(() => view && mark());
setTheme(theme);
setCurrency(cur);
route(false);
requestAnimationFrame(animate);
if (["localhost", "127.0.0.1"].includes(location.hostname))
  fetch("api/ping").then(r => r.json()).then(r => { canEdit = !!r.edit; if (canEdit) rerender(); }).catch(() => {});
