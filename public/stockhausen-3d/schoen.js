// Schöne Ansicht für das ganze Dorf: Oberflächen mit Tiefe, weiche Umgebungsschatten, Bäume und Büsche mit Ästen und Blättern.
// Wird erst beim ersten Einschalten gebaut. an = eingeschaltet (immer, seit 29.12.2026 ohne Knopf), aktiv = Kamera tief genug über dem Boden.
// Ausgeschaltet oder hoch oben laufen die alten, schnellen Farben. Die feine Darstellung wandert mit der Kamera mit (folge).
'use strict';
const Schoen = {
  an: false, aktiv: false, hof: [-14, -224, 50, -144], WEITE: 140,
  imHof(x, z) { const h = this.hof; return x > h[0] && x < h[2] && z > h[1] && z < h[3]; },
  // Oberfläche einer Hauswand: 2 Putz, 4 Sandstein, 8 Bretter, 9 Klinker (frei gewählt nur bei Scheunen ohne Foto)
  wandart(h, f) { if (h.stein) return 4; const o = {}; f.getHSL(o, THREE.SRGBColorSpace); if (o.s > .15 && o.h > .03 && o.h < .1 && o.l < (h.wf ? .36 : .46)) return 8; return !h.wf && o.s > .2 && o.h < .06 && o.l < .6 ? 9 : 2; },
  // Dach: 1 Ziegel, 10 Blech
  dachart(f, halle) { return halle || Math.min(f.r, f.g, f.b) > .3 ? 10 : 1; },
  // Von Hand gebaute große Flächen (Genau) bekommen ihre Oberfläche nach Lage und Farbe
  auto(flaeche, ny, f) { if (flaeche < 9) return 0; ny = Math.abs(ny); return ny > .97 ? 7 : ny > .3 ? (f.r > f.b * 1.25 ? 1 : 10) : ny < .1 ? 2 : 0; },
  pflanze(x, z, r, f) { return r >= .3 && (f.g > f.r && f.g > f.b * 1.5 || f.r > f.g * 1.12 && f.b > f.g); },
  uniform: { uMuster: { value: null }, uHoch: { value: null }, uHof: { value: null }, uRaum: { value: null }, uMitte: { value: null }, uFoto: { value: 0 }, uZeit: { value: 0 } },

  // ---------- Muster: fünf Schichten, Rot/Grün = Neigung, Blau = Helligkeit, Alpha = Fuge ----------
  muster() {
    const n = 512, R = zufall(99), lagen = 14, out = new Uint8Array(n * n * 4 * lagen);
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
    // 5 Asphalt und Kies: feines Korn
    jedes((x, y, i) => { const k = g200(x, y), q = g64(y, x); h[i] = k * .7 + q * .3; b[i] = (.76 + .48 * k) * (.88 + .24 * g16(x, y)); a[i] = 0; }); ablegen(5, 1.6);
    // 6 Bretter: 8 senkrechte Latten mit Maserung
    { const t = wert(8, 1), s = 64; jedes((x, y, i) => { const j = x / s | 0, fx = x % s, d = Math.min(fx, s - fx), m = klemm((d - 1) / 3, 0, 1), ms = g64((x * 3 + g16(x, y) * 40) % n, (y * .12 + j * 61) % n); h[i] = m + ms * .2; b[i] = (.5 + .5 * m) * (.84 + t(j, 0) * .32) * (.78 + .44 * ms); a[i] = 0; }); ablegen(6, 1.6); }
    const tx = new THREE.DataArrayTexture(out, n, n, lagen); tx.format = THREE.RGBAFormat; tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.magFilter = THREE.LinearFilter; tx.minFilter = THREE.LinearMipmapLinearFilter; tx.generateMipmaps = true; tx.anisotropy = 8; tx.needsUpdate = true;
    // Schichten 7 bis 13: dieselben Oberflächen aus echten Fotos (oberflaechen.jpg, siehe werkzeug/oberflaechen). Fehlt das Bild, bleiben die gerechneten Muster
    const bild = new Image(); bild.onload = () => { const l = document.createElement('canvas'); l.width = n; l.height = n * 7; const c = l.getContext('2d', { willReadFrequently: true }); c.drawImage(bild, 0, 0); const d = c.getImageData(0, 0, n, n * 7).data, o = n * n * 4 * 7; for (let i = 0; i < d.length; i += 4) { out[o + i] = d[i]; out[o + i + 1] = d[i + 1]; out[o + i + 2] = d[i + 2]; out[o + i + 3] = klemm((92 - d[i + 2]) * 5, 0, 255); } tx.needsUpdate = true; this.uniform.uFoto.value = 1; }; bild.src = 'oberflaechen.jpg';
    return tx;
  },

  // ---------- Zusatz für das gemeinsame Material (aus welt.js aufgerufen) ----------
  shader(s, boden, laub, handy) {
    Object.assign(s.uniforms, this.uniform);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float art; varying float vArt; varying vec3 vNw; uniform float uZeit;')
      .replace('vOben = abs(', `vArt = art; vNw = normalize(mat3(modelMatrix)*nw);
        ${laub ? 'transformed += sin(uZeit*vec3(1.3,1.7,1.1) + ow.xyz*.9)*.025;' : ''}
        vOben = abs(`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        uniform highp sampler2DArray uMuster; uniform float uFoto; uniform sampler2D uHoch; uniform vec4 uHof, uRaum; varying float vArt; varying vec3 vNw; vec3 dNw = vec3(0.); float hofM = 0., raumM = 0.;
        float hofAO(vec3 P, vec3 N){ vec3 p = P + N*mix(.8, .22, abs(N.y)); float s = 0., g = 0.; vec2 n2 = N.xz;
          for (int i = 0; i < ${handy ? 5 : 6}; i++) { float w = float(i)*${(TAU / (handy ? 5 : 6)).toFixed(5)} + .3; vec2 d = vec2(cos(w), sin(w)); float k = max(0., .35 + dot(d, n2)); g += k;
            float o = 0.; for (int j = 0; j < 2; j++) { float r = j==0 ? .5 : 2.6; float e = texture2D(uHoch, (p.xz + d*r - uRaum.xy)/uRaum.z).r + uRaum.w - p.y; float q = e/(r*3. + 1.); o = max(o, clamp(e/(r + .25), 0., 1.)/(1. + q*q)); } s += o*k; }
          return 1. - .8*s/max(g, .01); }`)
      .replace('diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.86', `
        { vec2 rand = smoothstep(vec2(0.), vec2(3.), min(vOrt.xz - uHof.xy, uHof.zw - vOrt.xz)); hofM = rand.x*rand.y; vec2 rr = smoothstep(vec2(0.), vec2(22.), min(vOrt.xz - uRaum.xy, uRaum.xy + uRaum.z - vOrt.xz)); raumM = rr.x*rr.y;
          vec3 N = normalize(vNw); bool flach = ${boden === 3 ? 'true' : 'abs(N.y) > .97'}; vec3 T = flach ? vec3(1.,0.,0.) : normalize(vec3(N.z,0.,-N.x)), B = flach ? vec3(0.,0.,1.) : normalize(vec3(0.,1.,0.) - N*N.y);
          vec2 uv0 = vec2(dot(vOrt, T), dot(vOrt, B)), dx = dFdx(uv0), dy = dFdy(uv0); int a = ${boden === 3 ? '5' : 'int(vArt + .5)'}; if (flach && (a == 1 || a == 6 || a == 10)) a = 7; float weit = distance(vOrt, cameraPosition);
          float M = a == 3 ? hofM : 1.;
          ${boden === 3 ? 'M = 1. - smoothstep(45., 130., weit); float gruen = mix(smoothstep(-.012, .02, diffuseColor.g - diffuseColor.r), 1., hofM);' : ''} if (a > 0 && M > 0.) { float L = 0., S = 1.2, K = .9; if (a == 2) { L = 1.; S = 2.6; K = .35; } else if (a == 3) { L = 2.; S = 1.7; K = .75; } else if (a == 4) { L = 4.; S = 2.7; K = .7; } else if (a == 5) { L = 3.; S = 1.9; K = .5; } else if (a == 6) { S = .9; K = .3; } else if (a == 7) { L = 5.; S = 1.3; K = .3; } else if (a == 11) { L = 5.; S = .9; K = .35; } else if (a == 8) { L = 6.; S = 1.3; K = .5; } else if (a == 9) { L = 4.; S = .78; K = .5; }
            if (uFoto > .5 && a != 9 && a != 10 && a != 4) { L += 7.; if (a == 1 || a == 6) S = 4.4; else if (a == 2) { S = 2.2; K = .5; } else if (a == 3) { S = 1.6; K = .85; } else if (a == 5) { S = 2.; K = .6; } else if (a == 7 || a == 11) { S = 1.7; K = .5; } else if (a == 8) S = 1.1; }
            float g1 = texture2D(uRausch, uv0*.037).r, g2 = texture2D(uRausch, uv0*.13).r;
            if (a == 5) diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.085,.15,.03), vec3(.17,.22,.06), g1), .78*hofM*M);
            ${boden === 2 ? '#ifdef USE_COLOR\nif (a == 11) diffuseColor.rgb = mix(vColor.rgb, vec3(.155,.156,.162), .62);\n#endif' : ''}
            if (a == 3) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.14,.146,.158), .85*hofM);
            vec4 m = textureGrad(uMuster, vec3(uv0/S, L), dx/S, dy/S); vec3 c = diffuseColor.rgb*m.b*2.; ${boden === 3 ? 'vec4 m2 = textureGrad(uMuster, vec3(uv0/1.7, 5.), dx/1.7, dy/1.7); c = mix(diffuseColor.rgb*m2.b*2., c, gruen); float fleck = textureGrad(uMuster, vec3(uv0.yx/11., 3.), dx.yx/11., dy.yx/11.).b*2.; c *= mix(1., fleck, .55)*mix(.86, 1.12, g2); m.rg = mix(m2.rg, m.rg, gruen);' : ''}
            if (uFoto > .5 && a == 4) { vec4 k = textureGrad(uMuster, vec3(uv0/1.6, 11.), dx/1.6, dy/1.6); c *= mix(1., k.b*2., .8); m.rg += (k.rg - .5)*.7; }
            if (a == 3) c = mix(c, vec3(.21,.19,.15), m.a*.55); if (a == 4) c = mix(c, vec3(.42,.34,.27), m.a*.6); if (a == 9) c = mix(c, vec3(.4,.36,.31), m.a*.5); if (a == 7) c *= mix(.86, 1.12, g1); if (a == 11) c *= mix(.9, 1.08, g1); if (a == 8) c *= mix(.85, 1.1, g1);
            if (a == 10) { float t = uv0.x*31.4, nahe = 1. - smoothstep(.6, 2.2, fwidth(t)); c = diffuseColor.rgb*(1. + .13*sin(t)*nahe)*mix(.93, 1.06, g1); m.rg = vec2(.5 + .4*cos(t)*nahe, .5); }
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
  // Blatt, das ungefähr flach auf der Oberfläche liegt (d = Richtung nach außen), damit Büsche und Hecken dicht wirken
  schuppe(N, m, gr, d, n, f, R) { const e = this.zufallsrichtung(R).map((q, i) => d[i] + q * .55), g = this.zufallsrichtung(R), k = (a, b) => { const c = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], l = Math.hypot(...c) || 1; return c.map(v => v / l); }, a = k(e, g), b = k(e, a); N.karte(m, a.map(v => v * gr / 2), b.map(v => v * gr / 2), n, f); },
  streu(N, m, gr, n, f, R) { const a = this.zufallsrichtung(R); let b = this.zufallsrichtung(R); const c = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], l = Math.hypot(...c) || 1; b = c.map(v => v / l); N.karte(m, a.map(v => v * gr / 2), b.map(v => v * gr / 2), n, f); },

  // Laubbaum, etwa 10,7 m hoch (wird je Baum skaliert)
  laubbaum(saat, dicht) {
    const R = zufall(saat), H = this.netz(), G = this.netz(), L = this.netz(), rf = [.52, .45, .38], M = [0, 6.9, 0], spitzen = [], z = v => (R() - .5) * v;
    const zweig = (a, w, l, r, tief) => { let p = a, d = w; const n = 3; for (let i = 0; i < n; i++) { const e = [0, 1, 2].map(k => p[k] + d[k] * l / n), r1 = r * (1 - .28 * i), r2 = r * (1 - .28 * (i + 1)); H.ast(p, e, r1, Math.max(.012, r2), rf, tief > 1 ? 4 : 6); if (tief < 2) G.ast(p, e, r1, Math.max(.012, r2), rf, 3); if (tief < 3 && i > 0) for (let q = 0; q < (tief === 1 ? 2 : 1); q++) { const t = R() * TAU, s = .75, v = [d[0] + Math.cos(t) * s, d[1] + z(.7) + .15, d[2] + Math.sin(t) * s], lv = Math.hypot(...v); zweig(e, v.map(o => o / lv), l * .58, r2 * .62, tief + 1); } p = e; d = [d[0] + z(.35), d[1] + .1 + z(.2), d[2] + z(.35)]; const ld = Math.hypot(...d); d = d.map(o => o / ld); if (tief > 1) spitzen.push(e); } };
    for (const [N, k] of [[H, 1], [G, .6]]) { const n = v => Math.ceil(v * k); N.ast([0, -.4, 0], [.05, .9, 0], .44, .29, rf, n(9)); N.ast([.05, .9, 0], [0, 3.3, .08], .29, .24, rf, n(9)); N.ast([0, 3.3, .08], [.1, 6.4, 0], .24, .13, rf, n(7)); N.ast([.1, 6.4, 0], [0, 9.2, 0], .13, .03, rf, n(5)); }
    for (let i = 0; i < 8; i++) { const w = i * 2.4 + z(.5), y = 2.7 + i * .58, s = .95 - i * .06, v = [Math.cos(w) * s, .45 + i * .05, Math.sin(w) * s], l = Math.hypot(...v); zweig([0, y, 0], v.map(o => o / l), 3.3 - i * .17, .13 - i * .008, 1); } spitzen.push([0, 9.3, 0], [.3, 8.6, .3], [-.4, 8.9, -.2]);
    const beule = Array.from({ length: 9 }, () => [this.zufallsrichtung(R), .75 + R() * .4]), karte = (p, g) => { const d = [0, 1, 2].map(k => (p[k] - M[k]) / 3.7), l = Math.hypot(...d) || 1, t = klemm(.52 + .36 * l + .2 * d[1], .4, 1.12) * (.86 + R() * .28), n = [d[0] / l * .8 + z(.35), d[1] / l * .8 + .3 + z(.3), d[2] / l * .8 + z(.35)], ln = Math.hypot(...n); this.streu(L, p, g, n.map(v => v / ln), [t, t, t], R); };
    for (const s of spitzen) for (let i = 0; i < Math.round(5 * dicht); i++) karte([s[0] + z(1.5), s[1] + z(1.3), s[2] + z(1.5)], 1.25 + R() * .6);
    for (let i = 0; i < 330 * dicht; i++) { const d = this.zufallsrichtung(R); let r = .78; for (const [b, g] of beule) { const q = d[0] * b[0] + d[1] * b[1] + d[2] * b[2]; if (q > .72) r = Math.max(r, .78 + (q - .72) * g); } r *= .78 + R() * .24; if (d[1] < -.72) continue; karte([M[0] + d[0] * 3.75 * r, M[1] + d[1] * 3.95 * r, M[2] + d[2] * 3.75 * r], 1.2 + R() * .6); }
    return [H.geo(), L.geo(), G.geo()]; // G = nur Stamm und Hauptäste, für die mittlere Stufe
  },
  // Derselbe Baum mit weniger, dafür größeren Blattkarten: jede n-te Karte (6 Punkte), um ihre Mitte vergrößert. So bleibt die Form beim Umschalten gleich
  duenner(g, n, gr) {
    const q = new THREE.BufferGeometry(), z = g.attributes.position.count / 6, w = []; for (let i = 0; i < z; i += n) w.push(i);
    for (const k in g.attributes) { const a = g.attributes[k], s = a.itemSize * 6, f = new Float32Array(w.length * s); w.forEach((i, j) => f.set(a.array.subarray(i * s, i * s + s), j * s)); q.setAttribute(k, new THREE.BufferAttribute(f, a.itemSize)); }
    const p = q.attributes.position.array; for (let i = 0; i < p.length; i += 18) for (let c = 0; c < 3; c++) { const m = (p[i + c] + p[i + 6 + c]) / 2; for (let j = 0; j < 6; j++) p[i + j * 3 + c] = m + (p[i + j * 3 + c] - m) * gr; } return q;
  },
  nadelbaum(saat, dicht) {
    const R = zufall(saat), H = this.netz(), L = this.netz(); H.ast([0, -.4, 0], [0, 5, 0], .3, .17, [.45, .36, .3], 7); H.ast([0, 5, 0], [0, 12.4, 0], .17, .02, [.45, .36, .3], 5);
    for (let y = 1.1; y < 12.3; y += .52) { const r = 2.75 * Math.pow(1 - y / 12.9, .82), n = Math.max(4, Math.round((5 + r * 3.2) * Math.min(1, dicht + .2))); for (let i = 0; i < n; i++) { const w = (i + R() * .7) / n * TAU + y * 2, c = Math.cos(w), s = Math.sin(w), l = r * (.85 + R() * .3) + .25, fall = -.34 + R() * .16 + (y > 10 ? .4 : 0), m = [c * l / 2, y + fall * l / 2, s * l / 2], t = .62 + R() * .3 + y * .015; for (const kipp of [0, .7]) L.karte(m, [-s * l * .36, kipp * l * .3, c * l * .36], [c * l / 2, fall * l / 2, s * l / 2].map(v => v), [c * .55, .75, s * .55], [t, t, t]); } }
    for (const w of [0, 1.57]) L.karte([0, 12.3, 0], [Math.cos(w) * .3, 0, Math.sin(w) * .3], [0, .75, 0], [0, 1, 0], [.9, .9, .9]); return [H.geo(), L.geo()];
  },

  // Ferne Bäume (29.12.2026): Beim Start werden drei Laubbäume und eine Tanne aus vier Höhen (0, 25, 50, 75 Grad) in ein Bild gezeichnet.
  // In der Ferne steht je Baum nur ein Rechteck mit diesem Bild, immer zur Kamera gedreht. Ersetzt die eckigen Baumformen aus welt.js
  baumbilder(ren, szene, formen, handy) {
    const n = handy ? 128 : 256, rt = new THREE.WebGLRenderTarget(n * 4, n * 4, { format: THREE.RGBAFormat, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true }), c = new THREE.OrthographicCamera(-7, 7, 7, -7, 1, 80), sz = new THREE.Scene();
    const farbe = new THREE.Color(), alt = [ren.getClearColor(farbe).clone(), ren.getClearAlpha(), ren.autoClear, ren.shadowMap.autoUpdate, ren.shadowMap.needsUpdate]; ren.shadowMap.autoUpdate = ren.shadowMap.needsUpdate = false; rt.scissorTest = true; ren.setClearColor(new THREE.Color(0, 0, 0), 0);
    formen.forEach(([h, l, bild], i) => { const M = [[h, this.stoff.holz.map, 0], [l, bild, .42]].map(([g, map, alphaTest]) => new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map, alphaTest, vertexColors: true, side: THREE.DoubleSide, toneMapped: false, fog: false }))); sz.add(...M);
      for (let j = 0; j < 4; j++) { const w = j * 25 * Math.PI / 180; c.position.set(0, 6.2 + Math.sin(w) * 40, Math.cos(w) * 40); c.lookAt(0, 6.2, 0); c.updateMatrixWorld(); rt.viewport.set(i * n, j * n, n, n); rt.scissor.set(i * n, j * n, n, n); ren.setRenderTarget(rt); ren.clear(); ren.autoClear = false; ren.render(sz, c); ren.autoClear = alt[2]; }
      sz.remove(...M); M.forEach(m => m.material.dispose()); });
    ren.setRenderTarget(null); ren.setClearColor(alt[0], alt[1]); ren.shadowMap.autoUpdate = alt[3]; ren.shadowMap.needsUpdate = alt[4];
    const dreh = (s, licht) => { s.uniforms.uMitte = this.uniform.uMitte; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float nadel, form; uniform vec3 uMitte; varying vec2 vBild, vEck; varying vec3 vRe, vHo, vZu, vWo;').replace('#include <begin_vertex>', `vec3 transformed = vec3(0.);
        { vec3 mi = (instanceMatrix*vec4(0., 6.2, 0., 1.)).xyz; float br = length(instanceMatrix[0].xyz), hs = length(instanceMatrix[1].xyz), zz = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9, 78.2)))*437.585);
          vZu = ${licht ? 'normalize(vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]))' : 'normalize(cameraPosition - mi)'}; float si = clamp(vZu.y, 0., 1.), co = sqrt(1. - si*si); vRe = normalize(vec3(vZu.z + 1e-4, 0., -vZu.x)); vHo = cross(vZu, vRe);
          float zeile = floor(clamp(asin(si)/.43633 + .5, 0., 3.)), spalte = nadel > .5 ? 3. : form > .5 ? form - 1. : floor(zz*2.999); vEck = position.xy; vBild = (vec2(spalte, zeile) + .5 + vec2(fract(zz*7.) > .5 ? -1. : 1., 1.)*position.xy*.494)*.25;
          vWo = mi + vRe*position.x*6.92*br + vHo*position.y*6.92*hs;
          if (distance(instanceMatrix[3].xz, uMitte.xy) >= uMitte.z) transformed = (inverse(instanceMatrix)*vec4(mi + vRe*position.x*6.92*br + vHo*position.y*6.92*sqrt(hs*hs*co*co + br*br*si*si), 1.)).xyz; }`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vBild, vEck; varying vec3 vRe, vHo, vZu, vWo; uniform float uSchnee;').replace('#include <map_fragment>', 'vec4 bild = texture2D(map, vBild); bild.rgb /= max(bild.a, .1); /* Hintergrund ist schwarz, sonst dunkler Rand */ diffuseColor.rgb *= bild.rgb*(.4 + 1.2*bild.g); diffuseColor.a *= bild.a;'); };
    const m = new THREE.MeshLambertMaterial({ map: rt.texture, alphaTest: .36, side: THREE.DoubleSide }); m.shadowSide = THREE.DoubleSide; m.customProgramCacheKey = () => 'baumbild' + (Windkraft.an ? 'w' : ''); this.baumstoff = m;
    m.onBeforeCompile = s => { dreh(s, false); s.uniforms.uSchnee = Welt.uniform.uSchnee; s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', `float faceDirection = 1.; vec3 nWelt = normalize(vRe*vEck.x*1.2 + vHo*vEck.y*1.1 + vZu*sqrt(max(.08, 1. - dot(vEck, vEck))) + vec3(0., .35, 0.)); vec3 normal = normalize((viewMatrix*vec4(nWelt, 0.)).xyz); vec3 nonPerturbedNormal = normal;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.86,.9,.97), smoothstep(.45, 1.05, nWelt.y*.8 + (bild.g - .22)*2.2)*uSchnee*.75);`); if (Windkraft.an) Windkraft.schatten(s, 'vWo', true); };
    const tief = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); tief.customProgramCacheKey = () => 'baumschatten'; tief.onBeforeCompile = s => { dreh(s, true); s.fragmentShader = s.fragmentShader.replace('uniform float uSchnee;', ''); };
    const geo = [0, 1].map(a => { const g = new THREE.PlaneGeometry(2, 2); g.setAttribute('nadel', new THREE.Float32BufferAttribute([a, a, a, a], 1)); return g; }); this.baumgeo = geo;
    for (const k of Welt.kacheln) { const z = k.nah.count, eigen = this.mitForm(geo[k.art], z, i => Welt.alleBaeume[k.von + i].nr), q = k.bild = new THREE.InstancedMesh(eigen, m, z); q.instanceMatrix = k.nah.instanceMatrix; for (let i = 0; i < z; i++) q.setColorAt(i, Welt.alleBaeume[k.von + i].f); q.boundingSphere = k.nah.boundingSphere; q.customDepthMaterial = tief; q.userData.keinBild = true; szene.remove(k.nah, k.fern); szene.add(q); }
  },
  // Welche der drei Baumformen das Bild zeigt: dieselbe wie der echte Baum in der Nähe (nr % 3)
  mitForm(g, z, nr) { const e = g.clone(); e.setAttribute('form', new THREE.InstancedBufferAttribute(Float32Array.from({ length: z }, (_, i) => nr(i) % 3 + 1), 1)); return e; },
  bauen(ren, szene, handy) {
    const B = this.bilder(), dicht = Welt.alt ? .32 : handy ? .45 : .62, alles = this.gruppe = new THREE.Group(), R = zufall(17), roh = Welt.hoehe, u = this.uniform; u.uMuster.value = this.muster(); u.uHof.value = new THREE.Vector4(...this.hof); u.uRaum.value = new THREE.Vector4(0, 0, this.WEITE, 0);
    const holz = stoff({ map: B.rinde, vertexColors: true }), laub = t => { const m = stoff({ map: t, vertexColors: true, side: THREE.DoubleSide, alphaTest: .42 }, 0, .55, true); m.shadowSide = THREE.DoubleSide; return m; }, mL = laub(B.laub), mB = laub(B.bluete), mN = laub(B.nadel); this.stoff = { holz, mL, mB, kern: stoff({ vertexColors: true }) };
    // Bäume: Vorrat an Plätzen, folge() füllt sie rund um die Kamera
    const inst = (g, m, n, bunt) => { const q = new THREE.InstancedMesh(g, m, n); q.castShadow = q.receiveShadow = true; q.frustumCulled = false; q.count = 0; if (bunt) q.setColorAt(0, new THREE.Color(1, 1, 1)); alles.add(q); return q; };
    this.NAH = Welt.alt ? 8 : handy ? 18 : 40; this.HALB = Welt.alt ? 30 : handy ? 55 : 110; this.MITTE = Welt.alt ? 60 : handy ? 75 : 150; // Zahl der Bäume je Stufe: volle, halb feine, grobe; dahinter Bilder
    const formen = [...[11, 23, 37].map(s => { const [h, l, g] = this.laubbaum(s, dicht); return [h, l, mL, g]; }), [...this.nadelbaum(7, dicht), mN]];
    this.nahe = formen.map(([h, l, m]) => [inst(h, holz, this.NAH), inst(l, m, this.NAH, true)]);
    this.halb = formen.map(([h, l, m, g], i) => [inst(i < 3 ? g : h, holz, this.HALB), inst(i < 3 ? this.duenner(l, 3, 1.55) : l, m, this.HALB, true)]);
    const st = this.netz(); st.ast([0, -.3, 0], [0, 6, 0], .36, .16, [.5, .43, .36], 5); this.fern = formen.map(([, l, m], i) => [inst(st.geo(), holz, this.MITTE), inst(i < 3 ? this.duenner(l, handy ? 10 : 14, 1.85) : this.duenner(l, 5, 1.6), m, this.MITTE, true)]);
    for (const b of Welt.alleBaeume) b.f = b.art && b.farbe.b > 2 ? new THREE.Color(.25 + R() * .04, .36 + R() * .05, .36) : b.art ? new THREE.Color(.2 + R() * .05, .3 + R() * .07, .17) : new THREE.Color(.25 + R() * .08, .37 + R() * .09, .12 + R() * .04).multiply(b.farbe);
    this.baumbilder(ren, szene, formen.map(([h, l, m]) => [h, l, m.map]), handy);
    // Kurzer Rasen im Rondell am Schloss
    { const w = Welt.hofweg, g = Welt.halm.g, max = Welt.alt ? 1200 : handy ? 3000 : 7500, m = new THREE.InstancedMesh(g, Welt.halm.m, max), o = new THREE.Object3D(), fg = new THREE.Color(); let k = 0; for (let i = 0; i < max * 3 && k < max; i++) { const x = 6 + R() * 23, z = -199 + R() * 26; if (!drin(x, z, w) || Welt.weg(x, z)?.rand < .45 || Math.hypot(x - 17.7, z + 185) < 3.6) continue; o.position.set(x, roh(x, z) - .02, z); o.rotation.y = R() * TAU; o.scale.set(.5 + R() * .4, .22 + R() * .3, .5 + R() * .4); o.updateMatrix(); m.setMatrixAt(k, o.matrix); const hell = .5 + R() * .3; m.setColorAt(k++, fg.setRGB(hell * (.8 + R() * .25), hell * .92, hell * .62)); } m.count = k; m.receiveShadow = true; m.computeBoundingSphere(); alles.add(m); this.rasen = m; }
    alles.traverse(o => o.userData.keinBild = true); szene.add(alles);
  },

  // Büsche, junge Bäume und Hecken einer Zelle, erst gebaut, wenn man in die Nähe kommt
  zelle(z0) {
    const R = zufall(z0.nr * 77 + 5), roh = Welt.hoehe, handy = this.handy, L = this.netz(), Bl = this.netz(), H = this.netz(), K = new Netz(), haufen = [], gr0 = new THREE.Group();
    for (const b of z0.buesche) { const rot = b.f.r > b.f.g, rosa = rot && b.f.r > .5 && !(b.laub && b.f.g > b.f.b * 1.25), unten = roh(b.x, b.z), luftig = rosa || b.laub === 2 || b.y - b.r * b.sy > unten + 1 && !Welt.imHaus(b.x, b.z) && !Welt.stoss(b.x, b.z, .8), N = rosa ? Bl : L, hell = rosa ? 1.15 : 1.5, f = [b.f.r * hell, b.f.g * hell, b.f.b * hell], gr = luftig ? .42 * Math.max(1, Math.sqrt(b.r / 1.6)) : Math.min(b.r * .62, (handy ? .52 : .42) * Math.max(1, Math.sqrt(b.r))), n = luftig ? Math.min(420, Math.round(95 * Math.max(.4, b.r * b.r) * (handy ? .5 : 1))) : Math.min(handy ? 260 : 560, Math.round(28 * b.r * b.r * (.4 + .6 * b.sy) * (handy ? 1.3 : 1.9) / (gr * gr))), w0 = b.x * 3.1 + b.z * 1.7, form = d => 1 + .1 * Math.sin(d[0] * 4.3 + w0) * Math.cos(d[2] * 3.9 - w0) + .07 * Math.sin(d[1] * 6 + d[0] * 5 + w0 * 2);
      if (luftig) { let h = haufen.find(q => Math.hypot(q.x - b.x, q.z - b.z) < (b.laub === 2 ? .9 : 2.6)); if (!h) haufen.push(h = { x: b.x, z: b.z, l: [] }); h.l.push(b); } else { const c = b.f.clone().multiplyScalar(.42), g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position; for (let i = 0; i < p.count; i += 3) K.dreieck(...[0, 1, 2].map(k => { const d = [p.getX(i + k), p.getY(i + k), p.getZ(i + k)], q = b.r * .72 * form(d); return [b.x + d[0] * q, b.y + d[1] * q * b.sy, b.z + d[2] * q]; }), c); }
      // dichter Busch: Blätter gleichmäßig rundum (Spirale), jedes dritte weiter innen und dunkler
      if (!luftig) for (let i = 0; i < n; i++) { const h = 1 - 2 * (i + .5) / n, q = Math.sqrt(1 - h * h), a = i * 2.39996 + (R() - .5) * .5, d = [Math.cos(a) * q, h, Math.sin(a) * q], innen = i % 3 === 0, t = (innen ? .76 + R() * .1 : .88 + R() * .2) * form(d), m = [b.x + d[0] * b.r * t, b.y + d[1] * b.r * b.sy * t, b.z + d[2] * b.r * t]; if (m[1] < unten - .1) continue; const s = ((innen ? .52 : .8) + .24 * d[1]) * (.8 + R() * .4), v = [d[0] + (R() - .5) * .5, d[1] + .3 + (R() - .5) * .4, d[2] + (R() - .5) * .5], l = Math.hypot(...v); this.schuppe(N, m, gr * (.8 + R() * .5), d, v.map(q => q / l), f.map(q => q * s), R); }
      else for (let i = 0; i < n; i++) { const d = this.zufallsrichtung(R), t = luftig ? Math.cbrt(R()) * 1.12 : .86 + R() * .2, m = [b.x + d[0] * b.r * t, b.y + d[1] * b.r * b.sy * t, b.z + d[2] * b.r * t]; if (m[1] < unten) continue; const s = (.62 + .3 * t + .16 * d[1]) * (.8 + R() * .4), v = [d[0] + (R() - .5) * .5, d[1] + .3 + (R() - .5) * .4, d[2] + (R() - .5) * .5], l = Math.hypot(...v); this.streu(N, m, gr * (.8 + R() * .6), v.map(q => q / l), f.map(q => q * s), R); } }
    for (const h of haufen) { const s = h.l.reduce((a, b) => a + b.r, 0), x = h.l.reduce((a, b) => a + b.x * b.r, 0) / s, z = h.l.reduce((a, b) => a + b.z * b.r, 0) / s, tief = Math.min(...h.l.map(b => b.y - b.r)), rf = [.42, .35, .3]; for (const b of h.l) { const a = [x, Math.max(roh(x, z) + .6, tief - .2), z], m = [(a[0] + b.x) / 2, (a[1] + b.y) / 2 + .1, (a[2] + b.z) / 2]; H.ast(a, m, .055, .04, rf, 5); H.ast(m, [b.x, b.y, b.z], .04, .02, rf, 4); for (let k = 0; k < 5; k++) { const d = this.zufallsrichtung(R); H.ast([b.x, b.y, b.z], [b.x + d[0] * b.r * .85, b.y + Math.abs(d[1]) * b.r * .85, b.z + d[2] * b.r * .85], .018, .006, rf, 3); } } }
    // Hecken: Blätter auf beiden Seiten und oben
    for (const h of z0.hecken) { const c = Math.cos(h.w), s = Math.sin(h.w), hg = handy ? .56 : .44, hh = h.y1 - h.y0, n = Math.round(h.l * 4 * (hh + h.b) * (handy ? 1.2 : 1.8) / (hg * hg) / .45), auf = h.b / (hh + h.b); for (let i = 0; i < n; i++) { const u = (R() * 2 - 1) * h.l, oben = R() < auf, seite = R() < .5 ? -1 : 1, v = oben ? (R() * 2 - 1) * h.b : seite * (h.b + (R() - .4) * .1), y = oben ? h.y1 + (R() - .4) * .12 : h.y0 + (h.y1 - h.y0) * R(), e = oben ? [0, 1, 0] : [-s * seite, .35, c * seite], t = (.62 + .5 * klemm((y - h.y0) / (h.y1 - h.y0), 0, 1)) * (.8 + R() * .4) * 1.5; this.schuppe(L, [h.x + c * u - s * v, y, h.z + s * u + c * v], hg * (.8 + R() * .4), oben ? e : [e[0], .1, e[2]], [e[0] + (R() - .5) * .5, e[1], e[2] + (R() - .5) * .5], [h.f.r * t, h.f.g * t, h.f.b * t], R); } }
    for (const [N, m] of [[L, this.stoff.mL], [Bl, this.stoff.mB], [H, this.stoff.holz], [K, this.stoff.kern]]) if (N.p.length) { const q = new THREE.Mesh(N.geo(), m); q.castShadow = q.receiveShadow = true; q.userData.keinBild = true; gr0.add(q); }
    this.gruppe.add(gr0); return gr0;
  },

  // Die feine Darstellung zur Kamera holen: Bäume alle 7 m, Büsche dazu, Höhenbild alle 18 m
  folge(ren, szene, x, z, neu) {
    if (neu || !this.ort || Math.hypot(x - this.ort[0], z - this.ort[1]) > 7) {
      this.ort = [x, z]; const l = [], G2 = 185; for (const b of Welt.alleBaeume) { const dx = b.x - x, dz = b.z - z; if (Math.abs(dx) < G2 && Math.abs(dz) < G2) { b.d = Math.hypot(dx, dz); if (b.d < G2) l.push(b); } } Umland.baeume(x, z, G2, l); l.sort((a, b) => a.d - b.d);
      const n1 = Math.min(this.NAH, l.filter(b => b.d < 95).length), n2 = n1 + this.HALB, M = n2 + this.MITTE, r2 = l.length > M ? l[M].d : G2; if (l.length > M) l.length = M; const alle = [...this.nahe, ...this.halb, ...this.fern].flat(); alle.forEach(q => q.count = 0); l.forEach((b, i) => { const p = (i < n1 ? this.nahe : i < n2 ? this.halb : this.fern)[b.art ? 3 : b.nr % 3]; for (const q of p) { q.setMatrixAt(q.count, b.matrix); } p[1].setColorAt(p[1].count, b.f); for (const q of p) q.count++; }); for (const q of alle) { q.visible = q.count > 0; q.instanceMatrix.needsUpdate = true; if (q.instanceColor) q.instanceColor.needsUpdate = true; }
      this.uniform.uMitte.value.set(x, z, r2); let gebaut = 0;
      for (const c of Welt.zellen.values()) { const nah = Math.hypot(c.x - x, c.z - z) < (Welt.alt ? 75 : this.handy ? 110 : 150); if (nah && !c.fein && (neu || gebaut < 2)) { c.fein = this.zelle(c); gebaut++; } if (c.fein) c.fein.visible = nah && !!c.fein; if (c.netz) c.netz.visible = !(nah && c.fein); if (nah && !c.fein) this.ort = null; }
    }
    if (neu || !this.bild0 || Math.hypot(x - this.bild0[0], z - this.bild0[1]) > 18) { this.bild0 = [x, z]; this.hoehenbild(ren, szene, x, z); }
  },

  // Höhenbild von oben für die Umgebungsschatten, auf Bildpunkte gerastet, damit beim Fahren nichts flimmert
  hoehenbild(ren, szene, mx, mz) {
    const w = this.WEITE, n = Welt.alt ? 512 : 1024, t = w / n, x = Math.round((mx - w / 2) / t) * t, z = Math.round((mz - w / 2) / t) * t, basis = Math.round(Welt.hoehe(mx, mz));
    if (!this.rt) { this.rt = new THREE.WebGLRenderTarget(n, n, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false }); this.uniform.uHoch.value = this.rt.texture; }
    if (!this.bm) {
      this.bm = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { basis: { value: 0 } }, vertexShader: 'varying float h; void main(){ vec4 p = vec4(position,1.);\n#ifdef USE_INSTANCING\np = instanceMatrix*p;\n#endif\np = modelMatrix*p; h = p.y; gl_Position = projectionMatrix*viewMatrix*p; }', fragmentShader: 'varying float h; uniform float basis; void main(){ gl_FragColor = vec4(h - basis,0.,0.,1.); }' });
      const c = this.bk = new THREE.OrthographicCamera(-w / 2, w / 2, w / 2, -w / 2, 1, 260); c.projectionMatrix.elements[0] *= -1; c.projectionMatrixInverse.copy(c.projectionMatrix).invert(); }
    const cam = this.bk; cam.position.set(x + w / 2, basis + 110, z + w / 2); cam.up.set(0, 0, 1); cam.lookAt(x + w / 2, basis, z + w / 2); cam.updateMatrixWorld(); this.bm.uniforms.basis.value = basis; this.uniform.uRaum.value.set(x, z, w, basis);
    const aus = [], stoffe = this.stoffe ||= new Set(Welt.stoffe); szene.traverse(o => { if ((o.isMesh || o.isPoints || o.isLine) && o.visible && (!stoffe.has(o.material) || o.userData.keinBild)) { aus.push(o); o.visible = false; } }); const alt = ren.shadowMap.needsUpdate; ren.shadowMap.needsUpdate = false; szene.overrideMaterial = this.bm; ren.setRenderTarget(this.rt); ren.clear(); ren.render(szene, cam); ren.setRenderTarget(null); szene.overrideMaterial = null; ren.shadowMap.needsUpdate = alt; aus.forEach(o => o.visible = true);
  },

  // Einschalten: bauen und alles einmal vom Schlosshof aus zeichnen, damit es später nicht ruckelt
  setze(an, ren, szene, kam, handy) {
    this.an = an; this.handy = handy; if (!an) return this.schalte(false, ren);
    if (this.gruppe) return; this.bauen(ren, szene, handy); this.schalte(true, ren); this.folge(ren, szene, 18, -185, true);
    const k = kam.clone(); k.position.set(11.5, Welt.hoehe(11.5, -206) + 1.7, -206); k.lookAt(21, k.position.y + 2, -165); k.updateMatrixWorld(); ren.shadowMap.needsUpdate = true; ren.render(szene, k); this.schalte(false, ren);
  },
  schalte(aktiv, ren) {
    if (this.gruppe) this.gruppe.visible = aktiv; if (this.aktiv === aktiv) return; this.aktiv = aktiv; for (const m of Welt.stoffe) m.needsUpdate = true; ren.shadowMap.needsUpdate = true; this.ort = this.bild0 = null;
    if (!aktiv) { this.uniform.uMitte.value.z = 0; for (const c of Welt.zellen.values()) if (c.netz) c.netz.visible = true; }
  },
  // Beim Rennen zu zweit braucht jede Bildhälfte ihre eigene feine Umgebung (Bäume, Büsche, Höhenbild). Platz 0 gilt sonst immer
  platz(nr) {
    if (!this.gruppe || nr === (this.nr || 0)) return; const u = this.uniform, P = this.plaetze ||= [], zellen = [...Welt.zellen.values()]; P[this.nr || 0] = { nahe: this.nahe, halb: this.halb, fern: this.fern, rt: this.rt, ort: this.ort, bild0: this.bild0, mitte: u.uMitte.value, raum: u.uRaum.value, da: new Set(zellen.filter(c => c.fein?.visible)) }; for (const q of [...this.nahe, ...this.halb, ...this.fern].flat()) q.visible = false;
    if (!P[nr]) { const kopie = q => { const n = new THREE.InstancedMesh(q.geometry, q.material, q.instanceMatrix.count); n.castShadow = n.receiveShadow = true; n.frustumCulled = false; n.count = 0; n.userData.keinBild = true; if (q.instanceColor) n.setColorAt(0, new THREE.Color(1, 1, 1)); this.gruppe.add(n); return n; }; P[nr] = { nahe: this.nahe.map(p => p.map(kopie)), halb: this.halb.map(p => p.map(kopie)), fern: this.fern.map(p => p.map(kopie)), rt: null, ort: null, bild0: null, mitte: new THREE.Vector3(0, 0, 0), raum: u.uRaum.value.clone(), da: new Set() }; }
    const p = P[nr]; this.nr = nr; this.nahe = p.nahe; this.halb = p.halb; this.fern = p.fern; this.rt = p.rt; this.ort = p.ort; this.bild0 = p.bild0; u.uMitte.value = p.mitte; u.uRaum.value = p.raum; if (this.rt) u.uHoch.value = this.rt.texture; for (const q of [...this.nahe, ...this.halb, ...this.fern].flat()) q.visible = q.count > 0; if (this.aktiv) for (const c of zellen) { const da = p.da.has(c); if (c.fein) c.fein.visible = da; if (c.netz) c.netz.visible = !da; }
  },
  // je Bild: p = Kamera, x/z = Mitte des Geschehens. Meldet true, wenn gerade gewechselt wurde
  wach(p, ren, szene, x, z) {
    if (this.rasen) this.rasen.visible = !Welt.uniform.uSchnee.value; const hoch = p.y - Welt.hoehe(p.x, p.z), soll = this.an && hoch < (this.aktiv ? 215 : 185), neu = soll !== this.aktiv; if (neu) this.schalte(soll, ren); if (soll) this.folge(ren, szene, x, z); return neu;
  }
};
Schoen.uniform.uMitte.value = window.THREE && new THREE.Vector3(0, 0, 0);

// Bildschärfe nach der Rechenzeit regeln. Ziel: scharf bleiben, nur bei dauerhaftem Ruckeln senken und danach wieder hochgehen.
// Gemessen wird der mittlere Wert aus 60 Bildern (Median), einzelne Hänger zählen nicht. 30 Bilder je Sekunde (Stromsparmodus) sind in Ordnung.
// Am Rechner geht es auch über die normale Schärfe hinaus (plus, bis oben): nur wenn das Bild durchgehend flüssig ist (rund 60 Bilder). Wird es dadurch langsamer, sofort zurück und lange nicht mehr probieren.
class Schaerfe {
  constructor(voll, handy) { Object.assign(this, { voll, unten: Math.min(voll, handy ? 1 : .7), not: Math.min(voll, handy ? .75 : .6), stufe: 0, notfall: false, z: [], weg: 20, gut: 0, pause: 12, seit: 1e9, sperre: 0, probe: null, oben: voll, plus: 0, frei: 0, eng: 0, hoch: 5 }); }
  get dichte() { return this.notfall ? this.not : this.plus ? Math.max(this.voll, Math.min(this.oben, this.voll * [1, 1.25, 1.5, 2][this.plus])) : Math.max(this.unten, this.voll * .82 ** this.stufe); }
  neu() { this.z = []; this.weg = 20; }
  setze(n) { this.stufe = n; this.neu(); return true; }
  // dt = Dauer des Bildes in Sekunden; true, wenn sich die Schärfe geändert hat
  bild(dt) {
    if (dt > .5) return false; if (this.weg > 0) { this.weg--; return false; } this.z.push(dt); if (this.z.length < 60) return false;
    const l = this.z.sort((a, b) => a - b), m = l[30], dauer = l.reduce((a, b) => a + b, 0); this.z = []; this.seit += dauer; this.sperre -= dauer; const tief = this.dichte <= this.unten + 1e-6;
    if (this.plus && m > .0192) { this.frei = 0; if (!this.frisch && ++this.eng < 2 && m < .03) return false; this.eng = 0; this.frisch = false; this.plus--; this.hoch = Math.min(900, this.hoch * 6); return this.setze(this.stufe); } this.eng = 0; this.frisch = false;
    if (m < .0185 && !this.stufe && !this.notfall && !this.probe && this.plus < 3 && this.dichte < this.oben - .05) { this.frei += dauer; if (this.frei > this.hoch) { this.frei = 0; this.plus++; this.frisch = true; return this.setze(0); } } else this.frei = 0;
    // Hat das Senken geholfen? Wenn zwei Stufen nichts bringen, liegt es nicht an der Schärfe: zurück und eine Weile so lassen
    if (this.probe) { const p = this.probe; if (m < p.m * .9) this.probe = null; else if (p.n > 1 || tief) { this.probe = null; this.sperre = 60; this.notfall = false; return this.setze(p.stufe); } }
    if (m > .04 && this.sperre <= 0) {
      this.gut = 0; if (this.seit < 15) this.pause = Math.min(240, this.pause * 2); this.seit = 1e9;
      if (!tief) { this.probe = { m: this.probe?.m ?? m, n: (this.probe?.n || 0) + 1, stufe: this.probe?.stufe ?? this.stufe }; const d = this.dichte; this.setze(this.stufe + 1); if (this.dichte > d * .9 && this.probe.n < 2) this.probe = null; /* kleiner letzter Schritt: nicht beurteilen */ return true; }
      if (m > .07 && !this.notfall && this.not < this.unten) { this.probe = { m, n: 2, stufe: this.stufe }; this.notfall = true; return this.setze(this.stufe); }
    } else if (m < .036 && (this.stufe || this.notfall)) { this.gut += dauer; if (this.gut > this.pause) { this.gut = 0; this.seit = 0; this.probe = null; if (this.notfall) { this.notfall = false; return this.setze(this.stufe); } return this.setze(this.stufe - 1); } }
    return false;
  }
}
