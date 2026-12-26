// Schöne Ansicht (vorerst nur im Schlosshof): Oberflächen mit Tiefe, weiche Umgebungsschatten, Bäume mit Ästen und Blättern.
// Wird erst beim ersten Einschalten gebaut. an = Knopf gedrückt, aktiv = Kamera nah genug am Hof.
// Ausgeschaltet oder weit weg laufen die alten, schnellen Farben ohne Mehraufwand.
'use strict';
const Schoen = {
  an: false, aktiv: false, hof: [-14, -224, 50, -144], raum: [-25, -235, 102], mitte: [18, -185],
  imHof(x, z) { const h = this.hof; return x > h[0] && x < h[2] && z > h[1] && z < h[3]; },
  haus(h) { const n = h.p.length / 2; let x = 0, z = 0; for (let i = 0; i < n; i++) { x += h.p[2 * i] / n; z += h.p[2 * i + 1] / n; } return x > -20 && x < 50 && z > -222 && z < -156; },
  pflanze(x, z, f) { return this.imHof(x, z) && (f.g > f.r || f.b > f.g); },
  uniform: { uMuster: { value: null }, uHoch: { value: null }, uHof: { value: null }, uRaum: { value: null }, uZeit: { value: 0 } },

  // ---------- Muster: fünf Schichten, Rot/Grün = Neigung, Blau = Helligkeit, Alpha = Fuge ----------
  muster() {
    const n = 512, R = zufall(99), lagen = 5, out = new Uint8Array(n * n * 4 * lagen);
    const gitter = m => { const a = new Float32Array(m * m).map(R); return (x, y) => { const u = x / n * m, v = y / n * m, i = u | 0, j = v | 0, f = u - i, g = v - j, s = f * f * (3 - 2 * f), t = g * g * (3 - 2 * g), i1 = (i + 1) % m, j1 = (j + 1) % m; return (a[j * m + i] * (1 - s) + a[j * m + i1] * s) * (1 - t) + (a[j1 * m + i] * (1 - s) + a[j1 * m + i1] * s) * t; }; };
    const g4 = gitter(4), g16 = gitter(16), g64 = gitter(64), g200 = gitter(200), h = new Float32Array(n * n), b = new Float32Array(n * n), a = new Float32Array(n * n), wert = (m, q) => { const t = new Float32Array(m * q).map(R); return (i, j) => t[(j % q) * m + i % m]; };
    const ablegen = (k, st) => { const o = k * n * n * 4; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x, dx = (h[y * n + (x + 1) % n] - h[y * n + (x + n - 1) % n]) * st, dy = (h[((y + 1) % n) * n + x] - h[((y + n - 1) % n) * n + x]) * st, q = o + i * 4; out[q] = klemm(-dx * .5 + .5, 0, 1) * 255; out[q + 1] = klemm(-dy * .5 + .5, 0, 1) * 255; out[q + 2] = klemm(b[i] * .5, 0, 1) * 255; out[q + 3] = klemm(a[i], 0, 1) * 255; } };
    const jedes = f => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) f(x, y, y * n + x); };
    // 0 Dachziegel: 4 x 4 Pfannen
    { const t = wert(4, 4), s = 128; jedes((x, y, i) => { const fx = x % s / s, fy = y % s / s, q = t(x / s | 0, y / s | 0), w = Math.pow(Math.abs(Math.sin(Math.PI * fx * 2)), .7), u = Math.min(1, fy / .05), kante = Math.min(fx, 1 - fx) < .025 ? .72 : 1; h[i] = w * .55 + (1 - fy) * .5 * u + g64(x, y) * .06; b[i] = (.8 + q * .36) * (.86 + .2 * w) * (fy > .88 ? 1 - (fy - .88) * 4.2 : 1) * (fy < .05 ? 1.12 : 1) * kante * (.86 + .28 * g16(x, y)); a[i] = 0; }); ablegen(0, 5); }
    // 1 Putz
    jedes((x, y, i) => { h[i] = g200(x, y) * .5 + g64(x, y) * .5; b[i] = .9 + .1 * g200(x, y) + .1 * g16(x, y) + .04 * (g4(x, y) - .5); a[i] = 0; }); ablegen(1, 1.1);
    // 2 Pflaster: 16 Reihen Basaltsteine
    { const t = wert(16, 16), v = wert(16, 16), s = 32, fuge = (j, i) => i * s + (v(i & 15, j) - .5) * 13 + (j & 1) * 16; jedes((x, y, i) => { const wx = x + (g16(x, y) - .5) * 5, j = Math.floor((y + (g16(y, x) - .5) * 5 + n) / s) & 15, yy = ((y + (g16(y, x) - .5) * 5) % s + s) % s; let k = Math.floor((wx - (j & 1) * 16) / s), l = fuge(j, k), r = fuge(j, k + 1); if (wx < l) { k--; r = l; l = fuge(j, k); } else if (wx >= r) { k++; l = r; r = fuge(j, k + 1); } const d = Math.min(wx - l, r - wx, yy, s - yy), m = klemm((d - 1.2) / 6, 0, 1), dom = 1 - (1 - m) * (1 - m); h[i] = dom * .9 + g64(x, y) * .14; b[i] = d < 2 ? .8 : (.72 + t(k + 16 & 15, j) * .5) * (.8 + .22 * dom) * (.9 + .2 * g64(x, y)); a[i] = 1 - klemm((d - 1) / 2.4, 0, 1); }); ablegen(2, 3); }
    // 3 Rasen: viele kurze Halme
    { h.fill(.2); b.fill(.62); for (let k = 0; k < 15000; k++) { let x = R() * n, y = R() * n; const w = R() * TAU, l = 8 + R() * 16, t = .62 + R() * .75, dx = Math.cos(w), dy = Math.sin(w); for (let q = 0; q < l; q++) { const i = ((y | 0) + n) % n * n + ((x | 0) + n) % n; h[i] = .3 + .7 * q / l; b[i] = t * (.75 + .4 * q / l); x += dx; y += dy; } } jedes((x, y, i) => { b[i] *= .8 + .4 * g16(x, y); a[i] = 0; }); ablegen(3, .8); }
    // 4 Sandsteinmauer: 6 Lagen, 3 Quader
    { const t = wert(3, 6), rh = n / 6, bw = n / 3; jedes((x, y, i) => { const j = Math.min(5, y / rh | 0), x1 = (x + (j & 1 ? bw / 2 : 0) + (g16(3, j * 80) - .5) * 40 + n) % n, k = Math.min(2, x1 / bw | 0), fx = x1 - k * bw, fy = y - j * rh, d = Math.min(fx, bw - fx, fy, rh - fy) + (g64(x, y) - .5) * 2.4, m = klemm((d - 1.5) / 4, 0, 1); h[i] = m * .8 + g64(x, y) * .35 + g200(x, y) * .2; b[i] = m < .3 ? 1.12 : (.78 + t(k, j) * .4) * (.8 + .4 * (g16(x, y) * .5 + g64(x, y) * .5)); a[i] = 1 - m; }); ablegen(4, 1.8); }
    const tx = new THREE.DataArrayTexture(out, n, n, lagen); tx.format = THREE.RGBAFormat; tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.magFilter = THREE.LinearFilter; tx.minFilter = THREE.LinearMipmapLinearFilter; tx.generateMipmaps = true; tx.anisotropy = 8; tx.needsUpdate = true; return tx;
  },

  // ---------- Zusatz für das gemeinsame Material (aus welt.js aufgerufen) ----------
  shader(s, boden, laub, handy) {
    Object.assign(s.uniforms, this.uniform);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float art; varying float vArt; varying vec3 vNw; uniform float uZeit;')
      .replace('vOben = abs(', `vArt = art; vNw = normalize(mat3(modelMatrix)*nw);
        ${laub ? 'transformed += sin(uZeit*vec3(1.3,1.7,1.1) + ow.xyz*.9)*.025;' : ''}
        vOben = abs(`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        uniform highp sampler2DArray uMuster; uniform sampler2D uHoch; uniform vec4 uHof; uniform vec3 uRaum; varying float vArt; varying vec3 vNw; vec3 dNw = vec3(0.); float hofM = 0., raumM = 0.;
        float hofAO(vec3 P, vec3 N){ vec3 p = P + N*mix(.8, .22, abs(N.y)); float s = 0., g = 0.; vec2 n2 = N.xz;
          for (int i = 0; i < ${handy ? 5 : 6}; i++) { float w = float(i)*${(TAU / (handy ? 5 : 6)).toFixed(5)} + .3; vec2 d = vec2(cos(w), sin(w)); float k = max(0., .35 + dot(d, n2)); g += k;
            float o = 0.; for (int j = 0; j < 2; j++) { float r = j==0 ? .5 : 2.6; float e = texture2D(uHoch, (p.xz + d*r - uRaum.xy)/uRaum.z).r + 300. - p.y; float q = e/(r*3. + 1.); o = max(o, clamp(e/(r + .25), 0., 1.)/(1. + q*q)); } s += o*k; }
          return 1. - .8*s/max(g, .01); }`)
      .replace('diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.86', `
        { vec2 rand = smoothstep(vec2(0.), vec2(3.), min(vOrt.xz - uHof.xy, uHof.zw - vOrt.xz)); hofM = rand.x*rand.y; vec2 rr = smoothstep(vec2(0.), vec2(5.), min(vOrt.xz - uRaum.xy, uRaum.xy + uRaum.z - vOrt.xz)); raumM = rr.x*rr.y;
          vec3 N = normalize(vNw); bool flach = ${boden === 3 ? 'true' : 'abs(N.y) > .97'}; vec3 T = flach ? vec3(1.,0.,0.) : normalize(vec3(N.z,0.,-N.x)), B = flach ? vec3(0.,0.,1.) : normalize(vec3(0.,1.,0.) - N*N.y);
          vec2 uv0 = vec2(dot(vOrt, T), dot(vOrt, B)), dx = dFdx(uv0), dy = dFdy(uv0); int a = ${boden === 3 ? '5' : 'int(vArt + .5)'};
          float M = a == 3 || a == 5 ? hofM : 1.; if (a > 0 && M > 0.) { float L = 0., S = 1.2, K = .9; if (a == 2) { L = 1.; S = 2.6; K = .35; } else if (a == 3) { L = 2.; S = 1.7; K = .75; } else if (a == 4) { L = 4.; S = 2.7; K = .7; } else if (a == 5) { L = 3.; S = 1.9; K = .5; } else if (a == 6) { S = .9; K = .3; }
            float g1 = texture2D(uRausch, uv0*.037).r, g2 = texture2D(uRausch, uv0*.13).r;
            if (a == 5) diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.085,.15,.03), vec3(.17,.22,.06), g1), .78*hofM);
            if (a == 3) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.14,.146,.158), .85*hofM);
            vec4 m = textureGrad(uMuster, vec3(uv0/S, L), dx/S, dy/S); vec3 c = diffuseColor.rgb*m.b*2.;
            if (a == 3) c = mix(c, vec3(.21,.19,.15), m.a*.55); if (a == 4) c = mix(c, vec3(.42,.34,.27), m.a*.6);
            if (a == 1) c *= mix(.68, 1.16, g1)*mix(.84, 1.08, g2); if (a == 2) c *= mix(.96, 1.03, texture2D(uRausch, vec2(uv0.x*.17, uv0.y*.05)).r)*mix(.9, 1.07, g1)*mix(.96, 1.03, g2); if (a == 3) c *= mix(.8, 1.2, g1);
            diffuseColor.rgb = mix(diffuseColor.rgb, c, M); dNw = (T*(m.r*2. - 1.) + B*(m.g*2. - 1.))*K*M*(1. - .8*uSchnee); } }
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.86`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        ${laub ? 'normal = normalize(vNormal);' : 'normal = normalize(normal + (viewMatrix*vec4(dNw, 0.)).xyz);'}`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
        ${laub ? 'reflectedLight.indirectDiffuse *= 1.08; reflectedLight.directDiffuse *= 1.08;' : `if (raumM > 0.) { vec3 N = normalize(vNw); if (dot(N, cameraPosition - vOrt) < 0.) N = -N;
          reflectedLight.indirectDiffuse *= mix(1., hofAO(vOrt, N)*1.08, raumM); reflectedLight.directDiffuse *= 1. + .1*raumM; }`}`);
  },

  // ---------- Bilder für Laub, Blüten, Nadeln, Rinde ----------
  bild(mal) { const t = new THREE.CanvasTexture(leinwand(256, 256, mal)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; },
  bilder() {
    const R = zufall(5), blatt = (c, x, y, w, l, b, f) => { c.save(); c.translate(x, y); c.rotate(w); c.fillStyle = f; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(b, l * .45, 0, l); c.quadraticCurveTo(-b, l * .45, 0, 0); c.fill(); c.strokeStyle = 'rgba(255,255,230,.28)'; c.lineWidth = 1; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, l * .9); c.stroke(); c.restore(); }, grau = v => `rgb(${v * .97 | 0},${v | 0},${v * .82 | 0})`;
    const laub = this.bild((c, n) => { c.strokeStyle = '#6a5a44'; c.lineWidth = 3; for (let i = 0; i < 7; i++) { const w = i / 7 * TAU + R(); c.beginPath(); c.moveTo(128, 128); c.lineTo(128 + Math.cos(w) * 88, 128 + Math.sin(w) * 88); c.stroke(); } for (let i = 0; i < 95; i++) { const w = R() * TAU, d = Math.sqrt(R()) * 98; blatt(c, 128 + Math.cos(w) * d, 128 + Math.sin(w) * d, w - 1.57 + (R() - .5) * 2, 24 + R() * 14, 11 + R() * 5, grau(130 + i * .9 + R() * 40)); } });
    const bluete = this.bild(c => { c.strokeStyle = '#5a463c'; c.lineWidth = 3; for (let i = 0; i < 8; i++) { const w = i / 8 * TAU + R(); c.beginPath(); c.moveTo(128, 128); c.lineTo(128 + Math.cos(w) * 100, 128 + Math.sin(w) * 100); c.stroke(); } for (let i = 0; i < 120; i++) { const w = R() * TAU, d = Math.sqrt(R()) * 108, x = 128 + Math.cos(w) * d, y = 128 + Math.sin(w) * d, r = 6 + R() * 4, v = 205 + R() * 50; c.fillStyle = `rgb(${v | 0},${v * .93 | 0},${v * .95 | 0})`; for (let k = 0; k < 5; k++) { c.beginPath(); c.arc(x + Math.cos(k * 1.257) * r * .7, y + Math.sin(k * 1.257) * r * .7, r * .55, 0, TAU); c.fill(); } c.fillStyle = '#c0788c'; c.beginPath(); c.arc(x, y, r * .25, 0, TAU); c.fill(); } });
    const nadel = this.bild(c => { c.strokeStyle = '#5a4a38'; c.lineWidth = 5; c.beginPath(); c.moveTo(128, 0); c.lineTo(128, 250); c.stroke(); for (let y = 4; y < 246; y += 11) for (const s of [-1, 1]) { const l = 112 * (1 - y / 290), ex = 128 + s * l, ey = y + l * .55; c.lineWidth = 2.5; c.strokeStyle = '#5a4a38'; c.beginPath(); c.moveTo(128, y); c.lineTo(ex, ey); c.stroke(); for (let k = .08; k < 1; k += .055) for (const o of [-1, 1]) { const x = 128 + (ex - 128) * k, z = y + (ey - y) * k; c.lineWidth = 2.6; c.strokeStyle = grau(120 + R() * 90); c.beginPath(); c.moveTo(x, z); c.lineTo(x + s * 7 + o * 3, z + o * 11 + 4); c.stroke(); } } });
    const rinde = this.bild((c, n) => { c.fillStyle = '#9b9286'; c.fillRect(0, 0, n, n); for (let i = 0; i < 420; i++) { const x = R() * n, y = R() * n, l = 20 + R() * 70, v = 60 + R() * 130 | 0; c.strokeStyle = `rgba(${v},${v * .93 | 0},${v * .84 | 0},.55)`; c.lineWidth = 1 + R() * 4; for (const o of [0, -n, n]) { c.beginPath(); c.moveTo(x, y + o); c.quadraticCurveTo(x + (R() - .5) * 16, y + l / 2 + o, x + (R() - .5) * 8, y + l + o); c.stroke(); } } }); rinde.wrapS = rinde.wrapT = THREE.RepeatWrapping;
    return { laub, bluete, nadel, rinde };
  },

  // Sammelt Karten (Laub) und Äste
  netz() {
    const N = { p: [], n: [], c: [], u: [], geo() { const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', this.p, 3], ['normal', this.n, 3], ['color', this.c, 3], ['uv', this.u, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); return g; },
      punkt(p, n, f, u, v) { N.p.push(...p); N.n.push(...n); N.c.push(f[0], f[1], f[2]); N.u.push(u, v); },
      karte(m, x, y, n, f) { const e = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [0, 1, 2].map(i => m[i] + x[i] * a + y[i] * b)); for (const i of [0, 1, 2, 0, 2, 3]) N.punkt(e[i], n, f, i === 1 || i === 2 ? 1 : 0, i > 1 ? 1 : 0); },
      ast(a, b, ra, rb, f, s = 6) { const d = [0, 1, 2].map(i => b[i] - a[i]), l = Math.hypot(...d) || 1, w = d.map(v => v / l), h = Math.abs(w[1]) > .9 ? [1, 0, 0] : [0, 1, 0]; let x = [w[1] * h[2] - w[2] * h[1], w[2] * h[0] - w[0] * h[2], w[0] * h[1] - w[1] * h[0]]; const lx = Math.hypot(...x); x = x.map(v => v / lx); const y = [w[1] * x[2] - w[2] * x[1], w[2] * x[0] - w[0] * x[2], w[0] * x[1] - w[1] * x[0]], q = (i, o, r) => { const t = i / s * TAU, n = [0, 1, 2].map(k => x[k] * Math.cos(t) + y[k] * Math.sin(t)); return [n.map((v, k) => o[k] + v * r), n]; }; for (let i = 0; i < s; i++) { const A = q(i, a, ra), B = q(i + 1, a, ra), C = q(i + 1, b, rb), D = q(i, b, rb), u0 = i / s * Math.max(1, Math.round(ra * 5)), u1 = (i + 1) / s * Math.max(1, Math.round(ra * 5)), v = l / 1.2; for (const [e, u, t] of [[A, u0, 0], [B, u1, 0], [C, u1, v], [A, u0, 0], [C, u1, v], [D, u0, v]]) N.punkt(e[0], e[1], f, u, t); } } };
    return N;
  },
  zufallsrichtung(R) { const z = R() * 2 - 1, a = R() * TAU, r = Math.sqrt(1 - z * z); return [Math.cos(a) * r, z, Math.sin(a) * r]; },
  streu(N, m, gr, n, f, R) { const a = this.zufallsrichtung(R); let b = this.zufallsrichtung(R); const c = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], l = Math.hypot(...c) || 1; b = c.map(v => v / l); N.karte(m, a.map(v => v * gr / 2), b.map(v => v * gr / 2), n, f); },

  // Laubbaum, etwa 10,7 m hoch (wird je Baum skaliert)
  laubbaum(saat, dicht) {
    const R = zufall(saat), H = this.netz(), L = this.netz(), rf = [.52, .45, .38], M = [0, 6.9, 0], spitzen = [], z = v => (R() - .5) * v;
    const zweig = (a, w, l, r, tief) => { let p = a, d = w; const n = 3; for (let i = 0; i < n; i++) { const e = [0, 1, 2].map(k => p[k] + d[k] * l / n), r1 = r * (1 - .28 * i), r2 = r * (1 - .28 * (i + 1)); H.ast(p, e, r1, Math.max(.012, r2), rf, tief > 1 ? 4 : 6); if (tief < 3 && i > 0) for (let q = 0; q < (tief === 1 ? 2 : 1); q++) { const t = R() * TAU, s = .75, v = [d[0] + Math.cos(t) * s, d[1] + z(.7) + .15, d[2] + Math.sin(t) * s], lv = Math.hypot(...v); zweig(e, v.map(o => o / lv), l * .58, r2 * .62, tief + 1); } p = e; d = [d[0] + z(.35), d[1] + .1 + z(.2), d[2] + z(.35)]; const ld = Math.hypot(...d); d = d.map(o => o / ld); if (tief > 1) spitzen.push(e); } };
    H.ast([0, -.4, 0], [.05, .9, 0], .44, .29, rf, 9); H.ast([.05, .9, 0], [0, 3.3, .08], .29, .24, rf, 9); H.ast([0, 3.3, .08], [.1, 6.4, 0], .24, .13, rf, 7); H.ast([.1, 6.4, 0], [0, 9.2, 0], .13, .03, rf, 5);
    for (let i = 0; i < 8; i++) { const w = i * 2.4 + z(.5), y = 2.7 + i * .58, s = .95 - i * .06, v = [Math.cos(w) * s, .45 + i * .05, Math.sin(w) * s], l = Math.hypot(...v); zweig([0, y, 0], v.map(o => o / l), 3.3 - i * .17, .13 - i * .008, 1); } spitzen.push([0, 9.3, 0], [.3, 8.6, .3], [-.4, 8.9, -.2]);
    const beule = Array.from({ length: 9 }, () => [this.zufallsrichtung(R), .75 + R() * .4]), karte = (p, g) => { const d = [0, 1, 2].map(k => (p[k] - M[k]) / 3.7), l = Math.hypot(...d) || 1, t = klemm(.52 + .36 * l + .2 * d[1], .4, 1.12) * (.86 + R() * .28), n = [d[0] / l * .8 + z(.35), d[1] / l * .8 + .3 + z(.3), d[2] / l * .8 + z(.35)], ln = Math.hypot(...n); this.streu(L, p, g, n.map(v => v / ln), [t, t, t], R); };
    for (const s of spitzen) for (let i = 0; i < Math.round(5 * dicht); i++) karte([s[0] + z(1.5), s[1] + z(1.3), s[2] + z(1.5)], 1.25 + R() * .6);
    for (let i = 0; i < 330 * dicht; i++) { const d = this.zufallsrichtung(R); let r = .78; for (const [b, g] of beule) { const q = d[0] * b[0] + d[1] * b[1] + d[2] * b[2]; if (q > .72) r = Math.max(r, .78 + (q - .72) * g); } r *= .78 + R() * .24; if (d[1] < -.72) continue; karte([M[0] + d[0] * 3.75 * r, M[1] + d[1] * 3.95 * r, M[2] + d[2] * 3.75 * r], 1.2 + R() * .6); }
    return [H.geo(), L.geo()];
  },
  nadelbaum(saat, dicht) {
    const R = zufall(saat), H = this.netz(), L = this.netz(); H.ast([0, -.4, 0], [0, 5, 0], .3, .17, [.45, .36, .3], 7); H.ast([0, 5, 0], [0, 12.4, 0], .17, .02, [.45, .36, .3], 5);
    for (let y = 1.1; y < 12.3; y += .52) { const r = 2.75 * Math.pow(1 - y / 12.9, .82), n = Math.max(4, Math.round((5 + r * 3.2) * Math.min(1, dicht + .2))); for (let i = 0; i < n; i++) { const w = (i + R() * .7) / n * TAU + y * 2, c = Math.cos(w), s = Math.sin(w), l = r * (.85 + R() * .3) + .25, fall = -.34 + R() * .16 + (y > 10 ? .4 : 0), m = [c * l / 2, y + fall * l / 2, s * l / 2], t = .62 + R() * .3 + y * .015; for (const kipp of [0, .7]) L.karte(m, [-s * l * .36, kipp * l * .3, c * l * .36], [c * l / 2, fall * l / 2, s * l / 2].map(v => v), [c * .55, .75, s * .55], [t, t, t]); } }
    for (const w of [0, 1.57]) L.karte([0, 12.3, 0], [Math.cos(w) * .3, 0, Math.sin(w) * .3], [0, .75, 0], [0, 1, 0], [.9, .9, .9]); return [H.geo(), L.geo()];
  },

  bauen(ren, szene, handy) {
    const B = this.bilder(), dicht = handy ? .45 : .62, alles = this.gruppe = new THREE.Group(), R = zufall(17), roh = Welt.hoehe; this.uniform.uMuster.value = this.muster(); this.uniform.uHof.value = new THREE.Vector4(...this.hof); this.uniform.uRaum.value = new THREE.Vector3(...this.raum);
    const holz = stoff({ map: B.rinde, vertexColors: true }), laub = t => { const m = stoff({ map: t, vertexColors: true, side: THREE.DoubleSide, alphaTest: .42 }, 0, .55, true); m.shadowSide = THREE.DoubleSide; return m; }, mL = laub(B.laub), mB = laub(B.bluete), mN = laub(B.nadel);
    const netz = (g, m, schatten = true) => { const q = new THREE.Mesh(g, m); q.castShadow = schatten; q.receiveShadow = true; alles.add(q); return q; };
    // Bäume rund um den Hof: dieselben Plätze und Größen wie in der einfachen Ansicht
    { const formen = [...[11, 23, 37].map(s => [...this.laubbaum(s, dicht), mL]), [...this.nadelbaum(7, dicht), mN]], o = new THREE.Object3D(), fa = new THREE.Color(), je = formen.map(() => []); Welt.hofbaeume.forEach((b, i) => je[b.art ? 3 : i % 3].push(b));
      je.forEach((l, k) => { if (!l.length) return; const [gh, gl, ml] = formen[k], h = new THREE.InstancedMesh(gh, holz, l.length), b = new THREE.InstancedMesh(gl, ml, l.length); l.forEach((t, i) => { o.matrix.copy(t.matrix); h.setMatrixAt(i, o.matrix); b.setMatrixAt(i, o.matrix); if (t.art) fa.setRGB(.2 + R() * .05, .3 + R() * .07, .17); else fa.setRGB(.25 + R() * .08, .37 + R() * .09, .12 + R() * .04).multiply(t.farbe); b.setColorAt(i, fa); }); for (const m of [h, b]) { m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); alles.add(m); } }); }
    // Büsche, Efeu, junge Bäume und Zierkirsche aus den Kugeln der einfachen Ansicht
    { const L = this.netz(), Bl = this.netz(), H = this.netz(), K = new Netz(), haufen = []; for (const b of Welt.buesche) { const rosa = b.f.b > b.f.g, unten = roh(b.x, b.z), luftig = rosa || b.y > unten + 2.5 && !Welt.imHaus(b.x, b.z) && !Welt.stoss(b.x, b.z, .8), N = rosa ? Bl : L, f = rosa ? [b.f.r * 1.15, b.f.g * 1.15, b.f.b * 1.15] : [b.f.r * 1.5, b.f.g * 1.5, b.f.b * 1.5], n = Math.round((luftig ? 95 : 150) * Math.max(.5, b.r * b.r) * (handy ? .55 : 1)), gr = luftig ? .42 : .3;
        if (luftig) { let h = haufen.find(q => Math.hypot(q.x - b.x, q.z - b.z) < 2.6); if (!h) haufen.push(h = { x: b.x, z: b.z, l: [], rosa }); h.l.push(b); } else { const c = b.f.clone().multiplyScalar(.33), g = new THREE.IcosahedronGeometry(b.r * .86, 1), p = g.attributes.position; for (let i = 0; i < p.count; i += 3) K.dreieck(...[0, 1, 2].map(k => [b.x + p.getX(i + k), b.y + p.getY(i + k) * b.sy, b.z + p.getZ(i + k)]), c); }
        for (let i = 0; i < n; i++) { const d = this.zufallsrichtung(R), t = luftig ? Math.cbrt(R()) * 1.12 : .86 + R() * .2, m = [b.x + d[0] * b.r * t, b.y + d[1] * b.r * b.sy * t, b.z + d[2] * b.r * t]; if (m[1] < unten) continue; const s = (.62 + .3 * t + .16 * d[1]) * (.8 + R() * .4), v = [d[0] + (R() - .5) * .5, d[1] + .3 + (R() - .5) * .4, d[2] + (R() - .5) * .5], l = Math.hypot(...v); this.streu(N, m, gr * (.8 + R() * .6), v.map(q => q / l), f.map(q => q * s), R); } }
      for (const h of haufen) { const s = h.l.reduce((a, b) => a + b.r, 0), x = h.l.reduce((a, b) => a + b.x * b.r, 0) / s, z = h.l.reduce((a, b) => a + b.z * b.r, 0) / s, tief = Math.min(...h.l.map(b => b.y - b.r)), rf = [.42, .35, .3]; for (const b of h.l) { const a = [x, Math.max(roh(x, z) + 1.3, tief - .2), z], m = [(a[0] + b.x) / 2, (a[1] + b.y) / 2 + .1, (a[2] + b.z) / 2]; H.ast(a, m, .055, .04, rf, 5); H.ast(m, [b.x, b.y, b.z], .04, .02, rf, 4); for (let k = 0; k < 5; k++) { const d = this.zufallsrichtung(R); H.ast([b.x, b.y, b.z], [b.x + d[0] * b.r * .85, b.y + Math.abs(d[1]) * b.r * .85, b.z + d[2] * b.r * .85], .018, .006, rf, 3); } } }
      netz(L.geo(), mL); netz(Bl.geo(), mB); netz(H.geo(), holz); netz(K.geo(), stoff({ vertexColors: true })); }
    // Kurzer Rasen im Rondell
    { const w = Welt.hofweg, g = Welt.halm.g, max = handy ? 3500 : 9000, m = new THREE.InstancedMesh(g, Welt.halm.m, max), o = new THREE.Object3D(), fg = new THREE.Color(); let k = 0; for (let i = 0; i < max * 3 && k < max; i++) { const x = 6 + R() * 23, z = -199 + R() * 26; if (!drin(x, z, w) || Welt.weg(x, z)?.rand < .45 || Math.hypot(x - 17.7, z + 185) < 3.6) continue; o.position.set(x, roh(x, z) - .02, z); o.rotation.y = R() * TAU; o.scale.set(.5 + R() * .4, .22 + R() * .3, .5 + R() * .4); o.updateMatrix(); m.setMatrixAt(k, o.matrix); const hell = .5 + R() * .3; m.setColorAt(k++, fg.setRGB(hell * (.8 + R() * .25), hell * .92, hell * .62)); } m.count = k; m.receiveShadow = true; m.computeBoundingSphere(); alles.add(m); this.rasen = m; }
    szene.add(alles);
  },

  // Höhenbild von oben für die Umgebungsschatten
  hoehenbild(ren, szene) {
    const [x, z, w] = this.raum, n = 1024, rt = new THREE.WebGLRenderTarget(n, n, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false }), cam = new THREE.OrthographicCamera(-w / 2, w / 2, w / 2, -w / 2, 1, 200);
    cam.position.set(x + w / 2, 400, z + w / 2); cam.up.set(0, 0, 1); cam.lookAt(x + w / 2, 300, z + w / 2); cam.updateMatrixWorld(); cam.projectionMatrix.elements[0] *= -1; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: 'varying float h; void main(){ vec4 p = vec4(position,1.);\n#ifdef USE_INSTANCING\np = instanceMatrix*p;\n#endif\np = modelMatrix*p; h = p.y; gl_Position = projectionMatrix*viewMatrix*p; }', fragmentShader: 'varying float h; void main(){ gl_FragColor = vec4(h - 300.,0.,0.,1.); }' });
    const aus = [], stoffe = new Set(Welt.stoffe); szene.traverse(o => { if ((o.isMesh || o.isPoints || o.isLine) && o.visible && !stoffe.has(o.material) || o === this.rasen) { aus.push([o, o.visible]); o.visible = false; } }); const alt = ren.shadowMap.needsUpdate, neb = szene.fog; ren.shadowMap.needsUpdate = false; szene.overrideMaterial = m; ren.setRenderTarget(rt); ren.clear(); ren.render(szene, cam); ren.setRenderTarget(null); szene.overrideMaterial = null; ren.shadowMap.needsUpdate = alt; aus.forEach(([o, v]) => o.visible = v); this.uniform.uHoch.value = rt.texture; this.rt = rt; m.dispose();
  },

  // Einschalten: bauen, Höhenbild rechnen und alles einmal vom Hof aus zeichnen, damit es später nicht ruckelt
  setze(an, ren, szene, kam, handy) {
    this.an = an; this.handy = handy; if (!an) return this.schalte(false, ren);
    if (this.gruppe) return; this.bauen(ren, szene, handy); this.schalte(true, ren);
    const alt = Welt.hofnetze.map(q => q.visible); Welt.hofnetze.forEach(q => q.visible = false); this.hoehenbild(ren, szene);
    const k = kam.clone(); k.position.set(11.5, Welt.hoehe(11.5, -206) + 1.7, -206); k.lookAt(21, k.position.y + 2, -165); k.updateMatrixWorld(); ren.shadowMap.needsUpdate = true; ren.render(szene, k); Welt.hofnetze.forEach((q, i) => q.visible = alt[i]); this.schalte(false, ren);
  },
  schalte(aktiv, ren) { if (this.gruppe) this.gruppe.visible = aktiv; Welt.buschnetz.visible = !aktiv; if (this.aktiv === aktiv) return; this.aktiv = aktiv; for (const m of Welt.stoffe) m.needsUpdate = true; ren.shadowMap.needsUpdate = true; },
  // je Bild: nah am Hof schön, sonst schnell. Meldet true, wenn gerade gewechselt wurde
  wach(p, ren) { if (this.rasen) this.rasen.visible = !Welt.uniform.uSchnee.value; const d = Math.hypot(p.x - this.mitte[0], p.y - 306, p.z - this.mitte[1]), soll = this.an && d < (this.aktiv ? 280 : 250); if (soll === this.aktiv) return false; this.schalte(soll, ren); return true; },
  nah(x, z) { return this.aktiv && Math.hypot(x - this.mitte[0], z - this.mitte[1]) < 58; }
};
