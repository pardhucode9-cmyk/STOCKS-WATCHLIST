"use strict";
/* The glowing bull and bear above the word on the front page, and the bull/bear scroll cursor.
   Each animal is a silhouette drawn from simple shapes, turned into thousands of glowing particles
   that fly in from the screen edges and settle into a 3D body (three.js).
   Whichever side won today on the S&P 500 stands bigger and leans over the other.
   Uses spin, calm, find, $ and color() from app.js and fx.js. */

/* ---------- the silhouettes, in a 400 x 300 box, both facing right, feet on y = 292 ---------- */
function spline(pts){
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    const n = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1])));
    for (let j = 0; j < n; j++) {
      const t = j / n, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map(k => .5 * (2 * p1[k] + (p2[k] - p0[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t3)));
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}
function drawAnimal(ctx, kind){
  const E = (x, y, rx, ry, r = 0) => { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, r, 0, 7); ctx.fill(); };
  const L = (pts, w0, w1) => { const s = spline(pts); s.forEach((p, i) => { ctx.beginPath(); ctx.arc(p[0], p[1], (w0 + (w1 - w0) * i / (s.length - 1)) / 2, 0, 7); ctx.fill(); }); };
  const P = pts => { ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); ctx.fill(); };
  const S = pts => P(spline([...pts, pts[0], pts[1]]).slice(0, -1));       // smooth closed outline
  const cut = f => { ctx.globalCompositeOperation = "destination-out"; f(); ctx.globalCompositeOperation = "source-over"; };
  const turn = (cx, cy, a, f) => { ctx.save(); ctx.translate(cx, cy); ctx.rotate(a); ctx.translate(-cx, -cy); f(); ctx.restore(); };
  ctx.fillStyle = "#fff";
  if (kind === "bull") {
    /* a charging bull: head down, horns forward, front legs tucked up, one back leg pushing off behind */
    L([[80, 138], [60, 124], [48, 104], [52, 84], [64, 76]], 9, 5);    // tail, curled up
    E(68, 72, 9, 12, .5);
    L([[140, 178], [138, 226], [126, 250], [136, 284]], 32, 11);       // far back leg
    E(140, 288, 12, 5);
    L([[238, 176], [258, 214], [240, 234]], 28, 13);                   // far front leg, tucked
    E(236, 239, 10, 6, -.6);
    E(106, 156, 48, 46);                                               // thigh
    L([[102, 168], [78, 214], [58, 240], [40, 280]], 42, 12);          // near back leg, stretched back
    E(36, 286, 13, 6);
    S([[80, 130], [120, 110], [160, 88], [195, 62], [225, 50], [255, 56], [282, 76], [302, 100], [318, 118], [338, 140],
       [350, 160], [348, 174], [334, 178], [318, 168], [302, 162], [288, 168], [272, 178], [250, 186], [215, 184], [180, 180],
       [150, 178], [126, 184], [104, 178], [84, 160], [76, 142]]);
    L([[258, 170], [285, 205], [268, 232]], 34, 15);                   // near front leg, tucked
    E(262, 238, 11, 7, -.6);
    L([[306, 106], [324, 98], [340, 92], [352, 82], [356, 64]], 14, 2); // near horn
    L([[296, 100], [298, 84], [310, 72], [326, 66]], 11, 2);           // far horn
    E(290, 114, 15, 6, -.4);                                           // ear
    cut(() => { P([[308, 128], [324, 135], [312, 138]]); E(344, 170, 3.5, 2.5, .5); });   // angry eye, nostril
  } else {
    /* an angry bear standing up on its back legs, mouth open, right paw raised high to slam down */
    L([[136, 236], [130, 266], [128, 283]], 50, 34);                   // far back leg
    E(140, 289, 24, 7);
    L([[202, 132], [240, 152], [284, 156]], 42, 28);                   // left paw, reaching forward
    E(290, 154, 17, 12, -.2);
    [[[298, 146], [308, 148], [312, 156]], [[300, 154], [309, 160], [310, 168]], [[294, 162], [300, 170], [300, 178]]].forEach(c => L(c, 5, 1));
    S([[118, 252], [108, 216], [110, 176], [120, 136], [136, 102], [158, 74], [182, 74], [196, 58], [214, 48], [236, 48],
       [252, 56], [266, 66], [284, 70], [294, 76], [292, 86], [276, 90], [254, 96], [272, 108], [288, 112], [286, 122], [266, 126], [244, 120],
       [222, 128], [212, 148], [220, 172], [226, 202], [218, 232], [200, 252], [170, 258], [140, 258]]);
    L([[168, 226], [176, 262], [180, 281]], 62, 44);                   // near back leg
    E(196, 288, 30, 8);
    L([[176, 100], [172, 50], [198, 18]], 50, 30);                     // right paw, raised high
    E(204, 16, 20, 13, -.5);
    [[[220, 8], [232, 10], [238, 20]], [[224, 16], [234, 22], [236, 32]], [[218, 24], [224, 34], [224, 42]]].forEach(c => L(c, 5, 1));
    E(206, 46, 11, 11); E(192, 54, 10, 10);                            // ears
    cut(() => P([[232, 58], [250, 64], [236, 67]]));                   // angry eye
    P([[280, 88], [283, 99], [287, 87]]); P([[262, 93], [265, 103], [269, 92]]);   // fangs
    P([[270, 109], [273, 100], [277, 110]]);
  }
}
/* a 0/1 mask of one animal; the bear is flipped so it faces left */
function animalMask(kind, w, h){
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const ctx = c.getContext("2d", {willReadFrequently:true});
  if (kind === "bear") { ctx.translate(w, 0); ctx.scale(-1, 1); }
  ctx.scale(w / 400, h / 300);
  drawAnimal(ctx, kind);
  const px = ctx.getImageData(0, 0, w, h).data, m = new Uint8Array(w * h);
  for (let i = 0; i < m.length; i++) m[i] = px[i * 4 + 3] > 127 ? 1 : 0;
  return m;
}

/* ---------- the big glowing animals ---------- */
(async () => {
  let T;
  try { T = await import("https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js"); } catch { return; }
  let renderer;
  try { renderer = new T.WebGLRenderer({alpha:true, antialias:false}); } catch { return; }
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  const canvas = renderer.domElement;
  canvas.className = "animals";
  canvas.setAttribute("aria-hidden", "true");
  const mood = document.createElement("div");
  mood.className = "mood";

  const scene = new T.Scene(), camera = new T.PerspectiveCamera(30, 1, 10, 9000);
  scene.add(new T.HemisphereLight(0xffffff, 0x223344, 1.3));
  const key = new T.DirectionalLight(0xffffff, 2.4); key.position.set(-.5, 1, 1);
  const back = new T.DirectionalLight(0xffffff, 2.2); back.position.set(0, .4, -1);
  const fill = new T.DirectionalLight(0xffffff, .8); fill.position.set(.6, -.2, 1);
  scene.add(key, back, fill);
  const small = Math.min(innerWidth, innerHeight) < 700;

  /* turn a mask into particles: edge points for the glowing outline, the rest on a puffed-up 3D body */
  function particles(kind){
    const W = 400, H = 300, m = animalMask(kind, W, H), d = new Float32Array(W * H);
    for (let i = 0; i < d.length; i++) d[i] = m[i] ? 1e9 : 0;
    const at = (x, y) => x < 0 || y < 0 || x >= W || y >= H ? 0 : d[y * W + x];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (m[y * W + x])
      d[y * W + x] = Math.min(d[y * W + x], at(x - 1, y) + 3, at(x, y - 1) + 3, at(x - 1, y - 1) + 4, at(x + 1, y - 1) + 4);
    for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) if (m[y * W + x])
      d[y * W + x] = Math.min(d[y * W + x], at(x + 1, y) + 3, at(x, y + 1) + 3, at(x + 1, y + 1) + 4, at(x - 1, y + 1) + 4);
    /* how thick the body is at each pixel: round at the edges, fuller in the middle */
    const R = 12, h = new Float32Array(W * H);
    for (let i = 0; i < h.length; i++) if (m[i]) { const v = d[i] / 3; h[i] = v <= 1 ? 0 : v < R ? Math.sqrt(2 * R * v - v * v) : R + 2.6 * Math.sqrt(v - R); }
    for (let pass = 0; pass < 2; pass++) {
      const c = h.slice();
      for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (m[i] && d[i] > 3) h[i] = (c[i] * 4 + c[i - 1] + c[i + 1] + c[i - W] + c[i + W]) / 8; }
    }
    const Z = .8 / 300;
    const inside = [], edge = [];
    for (let i = 0; i < d.length; i++) if (m[i]) (d[i] <= 3 ? edge : inside).push(i);
    const body = small ? 5500 : 11000, rim = small ? 2200 : 4200, flow = small ? 700 : 1500, n = body + rim + flow;
    const target = new Float32Array(n * 3), start = new Float32Array(n * 3), seed = new Float32Array(n), kindOf = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const isRim = i >= body && i < body + rim, list = isRim ? edge : inside, p = list[(Math.random() * list.length) | 0];
      const x = p % W + Math.random(), y = (p / W | 0) + Math.random();
      const z = isRim ? (Math.random() - .5) * 3 : Math.sign(Math.random() - .5) * h[p] * (.9 + Math.random() * .1);
      target.set([(x - 200) / 300, (292 - y) / 300, z * Z], i * 3);
      start.set([Math.random(), Math.random() * 2 - 1, Math.random() * 2 - 1], i * 3);
      seed[i] = Math.random();
      kindOf[i] = i < body ? 0 : isRim ? 1 : 2;
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.BufferAttribute(target, 3));
    g.setAttribute("start", new T.BufferAttribute(start, 3));
    g.setAttribute("seed", new T.BufferAttribute(seed, 1));
    g.setAttribute("kind", new T.BufferAttribute(kindOf, 1));
    const mat = new T.ShaderMaterial({
      transparent:true, depthWrite:false, depthTest:false, blending:T.AdditiveBlending,
      uniforms:{uTime:{value:0}, uForm:{value:0}, uSide:{value:kind === "bull" ? -1 : 1}, uW:{value:1}, uH:{value:1}, uScale:{value:100},
        uRot:{value:0}, uTilt:{value:0}, uLean:{value:0}, uOffset:{value:new T.Vector3()}, uDim:{value:1}, uPx:{value:2}, uCam:{value:1000},
        uBody:{value:new T.Color()}, uRim:{value:new T.Color()}, uSolid:{value:0}},
      vertexShader:`
        attribute vec3 start; attribute float seed; attribute float kind;
        uniform float uTime, uForm, uSide, uW, uH, uScale, uRot, uTilt, uLean, uDim, uPx, uCam, uSolid;
        uniform vec3 uOffset;
        varying float vA; varying float vRim;
        void main(){
          vec3 p = position * uScale;
          float cl = cos(uLean), sl = sin(uLean);
          p.xy = vec2(cl * p.x - sl * p.y, sl * p.x + cl * p.y);
          float c = cos(uRot), s = sin(uRot);
          p = vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z);
          float ct = cos(uTilt), st = sin(uTilt);
          p = vec3(p.x, ct * p.y - st * p.z, st * p.y + ct * p.z) + uOffset;
          vec3 from = vec3(uSide * (uW * .5 + 30. + start.x * uW * .25), start.y * uH * .55, start.z * 260.);
          float k, a = 1.;
          if (kind > 1.5) { k = fract(uTime * (.12 + seed * .14) + seed * 9.); a = sin(k * 3.14159) * .7; }
          else k = clamp((uForm - seed * 1.3) / 1.5, 0., 1.);
          float e = 1. - pow(1. - k, 3.);
          vec3 pos = mix(from, p, e);
          pos.y += sin(e * 3.14159) * (seed - .5) * uH * .35;
          pos.xy += 1.3 * vec2(sin(uTime * 1.9 + seed * 40.), cos(uTime * 1.6 + seed * 31.)) * e;
          vec4 mv = modelViewMatrix * vec4(pos, 1.);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = uPx * (kind > .5 && kind < 1.5 ? 2.3 : 1.7) * uCam / -mv.z;
          vA = a * uDim * (.8 + .2 * sin(uTime * 3. + seed * 60.)) * (kind > 1.5 ? 1. : .35 + .65 * smoothstep(0., .35, e));
          vRim = kind > .5 && kind < 1.5 ? 1. : 0.;
          if (kind < .5) vA *= 1. - uSolid;            // the dots settle into the solid body
          else if (kind < 1.5) vA *= 1. - .7 * uSolid;  // the outline dots fade to a faint edge
        }`,
      fragmentShader:`
        uniform vec3 uBody, uRim;
        varying float vA; varying float vRim;
        void main(){
          float d = length(gl_PointCoord - .5);
          float a = smoothstep(.5, .05, d) * vA;
          gl_FragColor = vec4(mix(uBody, uRim, vRim) * a, a);
        }`
    });
    const pts = new T.Points(g, mat);
    pts.frustumCulled = false;
    pts.renderOrder = 1;
    scene.add(pts);

    /* the solid 3D body: a front and a back surface over the silhouette, joined at the outline */
    const step = small ? 3 : 2, cols = Math.floor((W - 1) / step) + 1, rows = Math.floor((H - 1) / step) + 1;
    const idx = new Int32Array(cols * rows).fill(-1), pos = [], tri = [], edges = new Map();
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const x = c * step, y = r * step, i = y * W + x;
      if (m[i]) { idx[r * cols + c] = pos.length / 3; pos.push((x - 200) / 300, (292 - y) / 300, h[i] * Z); }
    }
    const front = pos.length / 3;
    for (let k = 0; k < front; k++) pos.push(pos[k * 3], pos[k * 3 + 1], -pos[k * 3 + 2]);
    const face = (p, q, s) => {
      tri.push(p, q, s, s + front, q + front, p + front);
      [[p, q], [q, s], [s, p]].forEach(([e0, e1]) => { const k = e0 < e1 ? e0 * 1e6 + e1 : e1 * 1e6 + e0; edges.set(k, edges.has(k) ? null : [e0, e1]); });
    };
    for (let r = 0; r < rows - 1; r++) for (let c = 0; c < cols - 1; c++) {
      const p = idx[r * cols + c], q = idx[r * cols + c + 1], s = idx[(r + 1) * cols + c], t = idx[(r + 1) * cols + c + 1];
      const n = (p >= 0) + (q >= 0) + (s >= 0) + (t >= 0);
      if (n === 4) { face(p, s, q); face(q, s, t); }
      else if (n === 3) { if (t < 0) face(p, s, q); else if (p < 0) face(q, s, t); else if (q < 0) face(p, s, t); else face(p, t, q); }
    }
    for (const e of edges.values()) if (e) {
      const [e0, e1] = e, v = pos.length / 3;
      [e0, e1, e1 + front, e0 + front].forEach(k => pos.push(pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]));
      tri.push(v, v + 2, v + 1, v, v + 3, v + 2);
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    geo.setIndex(tri);
    geo.computeVertexNormals();
    const mesh = new T.Mesh(geo, new T.ShaderMaterial({
      transparent:true, side:T.DoubleSide,
      uniforms:{uColor:{value:new T.Color()}, uOpacity:{value:0}},
      vertexShader:`varying vec3 vN; varying vec3 vV;
        void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
      /* one smooth solid colour, a little lighter on top and at the edges, like a lit sign */
      fragmentShader:`uniform vec3 uColor; uniform float uOpacity; varying vec3 vN; varying vec3 vV;
        void main(){ vec3 n = normalize(vN); float f = pow(1. - abs(dot(n, normalize(vV))), 3.);
          gl_FragColor = vec4(uColor * (.82 + .25 * clamp(n.y * .5 + .5, 0., 1.)) + uColor * f * .35, uOpacity); }`
    }));
    mesh.frustumCulled = false;
    mesh.visible = false;
    scene.add(mesh);
    /* a soft light around the body that only reaches a little way out */
    const pad = 40, raw = document.createElement("canvas"), soft = document.createElement("canvas");
    raw.width = W; raw.height = H;
    const rc = raw.getContext("2d"), px = rc.createImageData(W, H);
    for (let i = 0; i < m.length; i++) if (m[i]) px.data.set([255, 255, 255, 255], i * 4);
    rc.putImageData(px, 0, 0);
    soft.width = W + pad * 2; soft.height = H + pad * 2;
    const sc = soft.getContext("2d");
    sc.filter = "blur(10px)";
    sc.drawImage(raw, pad, pad); sc.drawImage(raw, pad, pad);
    const halo = new T.Mesh(new T.PlaneGeometry(soft.width / 300, soft.height / 300),
      new T.MeshBasicMaterial({map:new T.CanvasTexture(soft), transparent:true, depthWrite:false, blending:T.AdditiveBlending, opacity:0}));
    halo.position.set(0, (292 - H / 2) / 300, -.02);
    halo.renderOrder = -1;
    mesh.add(halo);
    return {mat, u:mat.uniforms, mesh, base:new T.Color(), glow:new T.Color(), kind, scale:1, lean:0, dim:1, lift:0, shift:0};
  }
  const bull = particles("bull"), bear = particles("bear");

  /* glow colours; the light theme gets deeper colours and normal blending so they still show */
  function paint(){
    const light = document.documentElement.dataset.theme === "powder";
    const set = (a, body, rim) => { a.u.uBody.value.set(body); a.u.uRim.value.set(rim); a.mat.blending = light ? T.NormalBlending : T.AdditiveBlending; a.mat.needsUpdate = true; };
    if (light) { set(bull, "#0a8a45", "#056b33"); set(bear, "#c81e36", "#9c0f26"); }
    else { set(bull, "#1fb862", "#5dffa6"); set(bear, "#b81d33", "#ff5a6c"); }
    bull.base.set(light ? "#3d9a3a" : "#3fe07f"); bear.base.set(light ? "#d6262f" : "#ff4155");
    [bull, bear].forEach(a => { const h = a.mesh.children[0].material; h.blending = light ? T.NormalBlending : T.AdditiveBlending; h.needsUpdate = true; a.light = light; });
    back.color.set(light ? "#ffffff" : "#9fffd0");
  }
  paint();
  new MutationObserver(paint).observe(document.documentElement, {attributes:true, attributeFilter:["data-theme"]});

  let W = 0, H = 0, size = 1, apart = 0, ground = 0, born = 0, hop = {up:-9e9, down:-9e9}, last = performance.now();
  window.animalHop = up => { const t = performance.now(), k = up ? "up" : "down"; if (t - hop[k] > 900) hop[k] = t; };
  function fit(stage){
    W = stage.clientWidth; H = stage.clientHeight;
    renderer.setSize(W, H);
    camera.aspect = W / H;
    camera.position.z = H / 2 / Math.tan(Math.PI / 12);     // so one unit is one pixel
    camera.updateProjectionMatrix();
    size = Math.min(W * .3, H * .44);
    apart = Math.min(W * .25, size * .82);
    ground = H * .02;
    [bull, bear].forEach(a => { a.u.uW.value = W; a.u.uH.value = H; a.u.uCam.value = camera.position.z; a.u.uPx.value = Math.max(1.6, size / 150) * renderer.getPixelRatio(); });
  }
  /* who is winning today: the S&P 500's move */
  function winner(){
    const sp = typeof find === "function" && find("^GSPC");
    if (!sp || typeof sp.dayChange !== "number") return null;
    const up = sp.dayChange >= 0, txt = `${up ? "Bulls" : "Bears"} are winning today · S&P 500 ${up ? "▲ +" : "▼ "}${sp.dayChange.toFixed(1)}%`;
    if (mood.textContent !== txt) { mood.textContent = txt; mood.className = "mood " + (up ? "up" : "down"); }
    return up ? "bull" : "bear";
  }
  function pose(a, t, dt, facing, jump, win){
    const top = win === a.kind, under = win && !top;
    const ease = 1 - Math.exp(-dt * 3);
    a.scale += ((top ? (a.kind === "bear" ? 1.06 : 1.16) : under ? .84 : 1) - a.scale) * ease;   // the standing bear is already tall
    a.lean += ((top ? .1 : under ? -.07 : 0) - a.lean) * ease;
    a.dim += ((under ? .55 : 1) - a.dim) * ease;
    a.shift += ((top ? .14 : under ? -.05 : 0) - a.shift) * ease;
    a.lift += ((top && a.kind === "bull" ? .06 : 0) - a.lift) * ease;
    const k = (t - jump) / 650, air = !calm && k > 0 && k < 1 ? Math.sin(k * Math.PI) : 0;
    const u = a.u;
    u.uTime.value = t / 1000;
    u.uForm.value = calm ? 9 : (t - born) / 1000;
    u.uScale.value = size * a.scale * (a.kind === "bear" ? 1.12 : 1);      // standing up, the bear is narrower
    u.uLean.value = (a.lean + air * .08) * facing;
    u.uDim.value = a.dim;
    u.uRot.value = (facing > 0 ? -.22 : .22) + Math.sin(spin.y * Math.PI / 180) * .5;
    u.uTilt.value = spin.x * Math.PI / 180 * -.25;
    u.uOffset.value.set(-facing * (apart - a.shift * size), ground + (a.lift + air * .25) * size, 0);
    /* once the dots have arrived, the solid body fades in */
    const solid = calm ? 1 : Math.min(1, Math.max(0, ((t - born) / 1000 - 2.5) / 1.1));
    u.uSolid.value = solid;
    const s = a.mesh;
    s.visible = solid > 0;
    s.material.uniforms.uOpacity.value = solid * (.45 + .55 * a.dim);
    s.position.copy(u.uOffset.value);
    s.rotation.set(u.uTilt.value, u.uRot.value, u.uLean.value);
    s.scale.setScalar(u.uScale.value);
    s.material.uniforms.uColor.value.copy(a.base).multiplyScalar(.45 + .55 * a.dim);
    const h = s.children[0].material;
    h.opacity = solid * (a.light ? .45 : .95) * a.dim;
    h.color.copy(a.base);
  }
  function draw(t){
    requestAnimationFrame(draw);
    const dt = Math.min(.1, (t - last) / 1000); last = t;
    const stage = $("#stage");
    if (!stage || scrollY > innerHeight) return;
    if (canvas.parentNode !== stage) { stage.prepend(canvas); stage.append(mood); if (!born) born = t; }
    if (stage.clientWidth !== W || stage.clientHeight !== H) fit(stage);
    const win = winner();
    pose(bull, t, dt, 1, hop.up, win);
    pose(bear, t, dt, -1, hop.down, win);
    renderer.render(scene, camera);
  }
  requestAnimationFrame(draw);
})();

/* ---------- while you scroll, the cursor turns into a small glowing bull (up) or bear (down) ---------- */
(() => {
  /* outline pictures made from the same silhouettes */
  function outline(kind, rgb){
    const w = 136, h = 102, m = animalMask(kind, w, h), c = document.createElement("canvas");
    c.width = w; c.height = h;
    const ctx = c.getContext("2d"), img = ctx.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!m[i]) continue;
      const rim = !m[i - 1] || !m[i + 1] || !m[i - w] || !m[i + w] || !m[i - w - 1] || !m[i + w + 1];
      img.data.set([...rgb, rim ? 255 : 45], i * 4);
    }
    ctx.putImageData(img, 0, 0);
    return `<img src="${c.toDataURL()}" alt="">`;
  }
  const art = {up:outline("bull", [67, 255, 152]), down:outline("bear", [255, 74, 94])};
  const face = document.createElement("div");
  face.id = "scrollface";
  face.setAttribute("aria-hidden", "true");
  document.body.append(face);
  let x = -99, y = -99, mouse = false, lastY = scrollY, shown = "", timer, sign = "";
  /* the resting cursor: a glowing $ (or ₹ when prices are in rupees) */
  const root = document.documentElement;
  let moneyOn = store.get("money", true);      // its own switch in the Colours menu
  window.toggleMoney = () => { moneyOn = !moneyOn; store.set("money", moneyOn); money(); };
  function money(){
    const on = moneyOn && mouse, want = cur === "INR" ? "₹" : "$", b = $("[data-act=money]");
    if (b) { b.textContent = `${want} Money cursor: ${moneyOn ? "on" : "off"}`; b.setAttribute("aria-pressed", moneyOn); }
    root.classList.toggle("dollar", on);
    if (!on || sign === want) return;
    sign = want;
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='32' height='32'><text x='16' y='25' text-anchor='middle' font-family='Arial,sans-serif' font-weight='900' font-size='26' fill='#43ff98' stroke='#05060f' stroke-width='3' paint-order='stroke'>${want}</text></svg>`;
    root.style.setProperty("--money", `url("data:image/svg+xml,${encodeURIComponent(svg)}") 16 16`);
  }
  const place = () => { face.style.transform = `translate(${x - 34}px,${y - 30}px)`; };
  const hide = () => { shown = ""; face.classList.remove("show"); document.documentElement.classList.remove("scrolling"); };
  addEventListener("pointermove", e => { mouse = e.pointerType === "mouse"; x = e.clientX; y = e.clientY; money(); if (shown) place(); }, {passive:true});
  document.documentElement.addEventListener("pointerleave", () => { mouse = false; hide(); });
  addEventListener("click", () => setTimeout(money));      // after switching $/₹
  money();
  addEventListener("scroll", () => {
    const moved = scrollY - lastY;
    if (Math.abs(moved) < 3) return;
    lastY = scrollY;
    const way = moved < 0 ? "up" : "down";
    window.animalHop?.(way === "up");
    if (!sparkle || !mouse) return;
    if (way !== shown) { shown = way; face.innerHTML = art[way]; face.className = "show " + way; document.documentElement.classList.add("scrolling"); }
    place();
    clearTimeout(timer);
    timer = setTimeout(hide, 700);
  }, {passive:true});
})();

/* ---------- as you scroll, dots fly in and form each whole card (outline, words, logos, charts), then it turns solid ---------- */
(() => {
  const sheet = document.createElement("canvas");
  sheet.id = "build";
  sheet.setAttribute("aria-hidden", "true");
  document.body.append(sheet);
  const pen = sheet.getContext("2d");
  let jobs = [], running = false, dpr = 1;
  const resize = () => { dpr = Math.min(2, devicePixelRatio || 1); sheet.width = innerWidth * dpr; sheet.height = innerHeight * dpr; };
  resize();
  addEventListener("resize", resize);
  const rand = (a, b) => a + Math.random() * (b - a);

  /* draw the card as it will look onto a hidden canvas, then pick dots from the drawn pixels */
  function snapshot(root){
    const box = root.getBoundingClientRect(), w = Math.ceil(box.width), h = Math.ceil(box.height);
    if (w < 4 || h < 4) return null;
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    const g = c.getContext("2d", {willReadFrequently:true}), css = getComputedStyle(root);
    g.strokeStyle = css.getPropertyValue("--main").trim() || "#6b98ff";
    g.lineWidth = 2;
    g.beginPath(); g.roundRect(1, 1, w - 2, h - 2, parseFloat(css.borderTopLeftRadius) || 0); g.stroke();
    root.querySelectorAll("img").forEach(img => {                       // logos become solid tiles
      const r = img.getBoundingClientRect();
      if (!r.width) return;
      g.fillStyle = "rgba(255,255,255,.95)";
      g.beginPath(); g.roundRect(r.left - box.left, r.top - box.top, r.width, r.height, 6); g.fill();
    });
    root.querySelectorAll("svg path, svg polyline, svg line, svg rect, svg circle, svg ellipse").forEach(p => {   // chart lines and pictures
      const m = p.getScreenCTM?.(), len = p.getTotalLength?.();
      if (!m || !len) return;
      const st = getComputedStyle(p);
      g.fillStyle = st.stroke && st.stroke !== "none" ? st.stroke : st.fill;
      for (let s = 0; s < len; s += 1.5) { const q = p.getPointAtLength(s).matrixTransform(m); g.fillRect(q.x - box.left - 1, q.y - box.top - 1, 2, 2); }
    });
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), range = document.createRange();
    g.textBaseline = "middle";
    for (let n; (n = walk.nextNode());) {                                // every word, in its own font and colour
      const p = n.parentElement;
      if (!p || p.closest("svg") || !n.data.trim()) continue;
      const st = getComputedStyle(p);
      if (st.visibility === "hidden" || st.display === "none") continue;
      g.font = `${st.fontStyle} ${st.fontWeight} ${st.fontSize} ${st.fontFamily}`;
      g.fillStyle = st.color;
      for (const m of n.data.matchAll(/\S+/g)) {
        range.setStart(n, m.index); range.setEnd(n, m.index + m[0].length);
        const r = range.getClientRects()[0];
        if (r && r.width) g.fillText(m[0], r.left - box.left, (r.top + r.bottom) / 2 - box.top, r.width + 1);
      }
    }
    const px = g.getImageData(0, 0, w, h).data, lit = [];
    for (let i = 3; i < px.length; i += 4) if (px[i] > 110) lit.push(i >> 2);
    if (!lit.length) return null;
    const n = Math.min(lit.length, innerWidth < 700 ? 700 : 1600), dots = [];
    for (let k = 0; k < n; k++) {
      const i = lit[(Math.random() * lit.length) | 0], ty = (i / w) | 0;
      dots.push({tx:i % w, ty, ox:rand(-40, 40), oy:-rand(80, 240), wait:ty / h * 380 + rand(0, 90), dur:rand(380, 520),      // top first, falling in from above
        c:`rgb(${px[i * 4]},${px[i * 4 + 1]},${px[i * 4 + 2]})`});
    }
    return dots.sort((p, q) => p.c < q.c ? -1 : 1);                      // fewer colour switches while drawing
  }
  const FORMED = 1000, GONE = 1450;
  function frame(now){
    pen.setTransform(dpr, 0, 0, dpr, 0, 0);
    pen.clearRect(0, 0, innerWidth, innerHeight);
    pen.globalCompositeOperation = document.documentElement.dataset.theme === "powder" ? "source-over" : "lighter";
    jobs = jobs.filter(j => now - j.t0 < GONE && j.root.isConnected);
    for (const j of jobs) {
      const age = now - j.t0, r = j.root.getBoundingClientRect();
      if (!j.fired && age > FORMED) { j.fired = true; j.done(); }
      const out = age > FORMED ? Math.max(0, 1 - (age - FORMED) / (GONE - FORMED)) : 1;
      let last = "";
      for (const p of j.dots) {
        const k = Math.min(1, Math.max(0, (age - p.wait) / p.dur)), e = 1 - (1 - k) ** 3;
        if (k <= 0) continue;
        if (p.c !== last) { pen.fillStyle = last = p.c; }
        pen.globalAlpha = Math.min(1, k * 3) * out;
        pen.fillRect(r.left + p.tx + p.ox * (1 - e) - 1, r.top + p.ty + p.oy * (1 - e) - 1, 2.2, 2.2);
      }
    }
    pen.globalAlpha = 1;
    if (jobs.length) requestAnimationFrame(frame); else { running = false; pen.clearRect(0, 0, innerWidth, innerHeight); }
  }
  window.buildCard = (el, done) => {
    const root = el.matches(".flip") ? el.querySelector(el.classList.contains("open") ? ".back" : ".front") : el;
    let dots = null;
    try { dots = snapshot(root); } catch {}
    if (!dots) return done();
    jobs.push({root, done, dots, t0:performance.now(), fired:false});
    if (!running) { running = true; requestAnimationFrame(frame); }
  };
})();

/* ---------- blue powder sprinkled over the whole screen; it scatters away from the cursor and drifts back ---------- */
(() => {
  const cv = document.createElement("canvas");
  cv.id = "dust"; cv.setAttribute("aria-hidden", "true");
  document.body.prepend(cv);
  const g = cv.getContext("2d");
  const mouse = {x:-999, y:-999};
  let W = 0, H = 0, dpr = 1, dots = [];
  const rand = (a, b) => a + Math.random() * (b - a);
  function size(){
    dpr = Math.min(2, devicePixelRatio || 1);
    W = innerWidth; H = innerHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    const want = Math.min(1400, Math.round(W * H / 900));
    while (dots.length < want) { const x = rand(0, W), y = rand(0, H); dots.push({hx:x, hy:y, x, y, vx:0, vy:0, r:rand(.6, 2.1), a:rand(.35, 1), dx:rand(-.12, .12), dy:rand(-.08, .04), tw:rand(0, 6.3)}); }
    dots.length = want;
  }
  addEventListener("resize", size);
  addEventListener("pointermove", e => { mouse.x = e.clientX; mouse.y = e.clientY; }, {passive:true});
  document.addEventListener("pointerleave", () => { mouse.x = mouse.y = -999; });
  size();
  const R = 120;                                                     // how close the cursor has to come
  function frame(t){
    requestAnimationFrame(frame);
    if (document.hidden) return;
    const light = document.documentElement.dataset.theme === "powder";
    const still = typeof calm !== "undefined" && calm;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    g.globalCompositeOperation = light ? "source-over" : "lighter";
    for (const d of dots) {
      if (!still) {                                                    // slow drift, wrapping round the edges
        d.hx += d.dx; d.hy += d.dy;
        if (d.hx < -5) { d.hx += W + 10; d.x += W + 10; } else if (d.hx > W + 5) { d.hx -= W + 10; d.x -= W + 10; }
        if (d.hy < -5) { d.hy += H + 10; d.y += H + 10; } else if (d.hy > H + 5) { d.hy -= H + 10; d.y -= H + 10; }
      }
      const mx = d.x - mouse.x, my = d.y - mouse.y, dist = Math.hypot(mx, my);
      if (dist < R && dist > .1) { const push = (1 - dist / R) ** 2 * 2.6; d.vx += mx / dist * push; d.vy += my / dist * push; }
      d.vx += (d.hx - d.x) * .012; d.vy += (d.hy - d.y) * .012;         // pulled gently back home
      d.vx *= .9; d.vy *= .9;
      d.x += d.vx; d.y += d.vy;
      const a = d.a * (still ? 1 : .7 + .3 * Math.sin(t / 900 + d.tw));
      g.fillStyle = light ? `rgba(60,95,200,${a * .75})` : `rgba(140,185,255,${a})`;
      g.beginPath(); g.arc(d.x, d.y, d.r, 0, 6.283); g.fill();
      if (d.r > 1.5) { g.fillStyle = light ? `rgba(80,120,230,${a * .12})` : `rgba(80,140,255,${a * .16})`; g.beginPath(); g.arc(d.x, d.y, d.r * 3.2, 0, 6.283); g.fill(); }   // soft glow on the bigger specks
    }
  }
  requestAnimationFrame(frame);
})();