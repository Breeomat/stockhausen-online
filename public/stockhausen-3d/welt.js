// Baut aus dorf.json die 3D-Welt: Gelände, Straßen, Häuser, Kirche, Schloss, Bäume, Licht.
'use strict';
const Welt = {};
const TAU = Math.PI * 2;
const zufall = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const klemm = (v, a, b) => Math.max(a, Math.min(b, v));
const drin = (x, z, p) => { let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if ((p[i + 1] > z) !== (p[j + 1] > z) && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; return c; };
const strecke = (x, z, ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz || 1, t = klemm(((x - ax) * dx + (z - az) * dz) / l, 0, 1); return [Math.hypot(x - ax - dx * t, z - az - dz * t), t]; };

// Raster für schnelle Nachbarschaftssuche
class Raster {
  constructor(g) { this.g = g; this.m = new Map(); }
  rein(x0, z0, x1, z1, o) { for (let i = Math.floor(x0 / this.g); i <= Math.floor(x1 / this.g); i++) for (let j = Math.floor(z0 / this.g); j <= Math.floor(z1 / this.g); j++) { const k = i * 4096 + j; let a = this.m.get(k); if (!a) this.m.set(k, a = []); a.push(o); } }
  bei(x, z) { return this.m.get(Math.floor(x / this.g) * 4096 + Math.floor(z / this.g)) || []; }
}

// Sammelt Flächen für ein großes Netz
class Netz {
  constructor() { this.p = []; this.n = []; this.c = []; this.u = []; this.a = []; this.art = 0; this.auto = false; } // art: Oberfläche für die schöne Ansicht, Liste in CLAUDE.md
  dreieck(a, b, c, f, ua, ub, uc) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l; const art = this.art || (this.auto ? Schoen.auto(l / 2, y, f) : 0);
    for (const q of [a, b, c]) { this.p.push(q[0], q[1], q[2]); this.n.push(x, y, z); this.c.push(f.r, f.g, f.b); this.a.push(art); }
    this.u.push(...(ua || [0, 0]), ...(ub || [0, 0]), ...(uc || [0, 0]));
  }
  viereck(a, b, c, d, f, u) { u ? (this.dreieck(a, b, c, f, [u[0], u[1]], [u[2], u[1]], [u[2], u[3]]), this.dreieck(a, c, d, f, [u[0], u[1]], [u[2], u[3]], [u[0], u[3]])) : (this.dreieck(a, b, c, f), this.dreieck(a, c, d, f)); }
  // Quader: Mitte, Drehung w, halbe Maße, von y0 bis y1
  quader(cx, cz, w, lu, lv, y0, y1, f, deckel = true) {
    const e = ecken(cx, cz, w, lu, lv);
    for (let i = 0; i < 4; i++) { const a = e[i], b = e[(i + 1) % 4]; this.viereck([b[0], y0, b[1]], [a[0], y0, a[1]], [a[0], y1, a[1]], [b[0], y1, b[1]], f); }
    if (deckel) this.viereck(...[3, 2, 1, 0].map(i => [e[i][0], y1, e[i][1]]), f);
  }
  stumpf(cx, cz, w, lu, lv, y0, lu2, lv2, y1, f) { const e = ecken(cx, cz, w, lu, lv), g = ecken(cx, cz, w, lu2, lv2); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; this.viereck([e[j][0], y0, e[j][1]], [e[i][0], y0, e[i][1]], [g[i][0], y1, g[i][1]], [g[j][0], y1, g[j][1]], f); } }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('art', new THREE.Float32BufferAttribute(this.a, 1)); return g; }
}
const lage = (cx, cz, w, u, v) => [cx + Math.cos(w) * u - Math.sin(w) * v, cz + Math.sin(w) * u + Math.cos(w) * v];
const ecken = (cx, cz, w, lu, lv) => [[-lu, -lv], [lu, -lv], [lu, lv], [-lu, lv]].map(q => lage(cx, cz, w, q[0], q[1]));
const F = h => new THREE.Color(h);

Welt.uniform = { uSchnee: { value: 0 }, uRausch: { value: null } };
// Material mit Schnee auf waagerechten Flächen; boden: zusätzliches feines Muster
Welt.stoffe = [];
function stoff(opt, boden, faktor = 1, laub = false) {
  const m = new THREE.MeshLambertMaterial(opt);
  m.onBeforeCompile = s => {
    if (laub === 'fern') Welt.ausblenden(s);
    s.uniforms.uSchnee = Welt.uniform.uSchnee; s.uniforms.uRausch = Welt.uniform.uRausch;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vOben; varying vec3 vOrt;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 nw = objectNormal; vec4 ow = vec4(transformed,1.0);
        #ifdef USE_INSTANCING
        nw = mat3(instanceMatrix)*nw; ow = instanceMatrix*ow;
        #endif
        vOben = abs(normalize(mat3(modelMatrix)*nw).y); vOrt = (modelMatrix*ow).xyz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vOben; varying vec3 vOrt; uniform float uSchnee; uniform sampler2D uRausch;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        ${boden ? `float r1 = texture2D(uRausch, vOrt.xz*.31).r, r2 = texture2D(uRausch, vOrt.xz*.043).r, r3 = texture2D(uRausch, vOrt.xz*.0071).r;
        diffuseColor.rgb *= ${boden === 2 ? '.88+.24*r1' : boden === 3 ? '(.8+.4*r1)*(.9+.2*r2)' : '(.72+.56*r1)*(.8+.4*r2)*(.86+.28*r3)'};` : ''}
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.86,.9,.97), smoothstep(.42,.75,vOben)*uSchnee*${faktor.toFixed(2)});`);
    if (Schoen.aktiv) Schoen.shader(s, boden | 0, laub === true, Schoen.handy);
    if (Windkraft.an) Windkraft.schatten(s, 'vOrt');
    if (m.glas) Welt.spiegel(s, 'glas');
  };
  Welt.stoffe.push(m);
  m.customProgramCacheKey = () => 'k' + (boden | 0) + faktor + laub + Schoen.aktiv + (m.glas ? 'glas' : '') + (Windkraft.an ? 'w' : '');
  return m;
}
// Einfache Bäume dort weglassen, wo die schöne Ansicht eigene zeichnet (uMitte.z = Umkreis, 0 = nirgends)
Welt.ausblenden = s => { s.uniforms.uMitte = Schoen.uniform.uMitte; s.vertexShader = 'uniform vec3 uMitte;\n' + s.vertexShader.replace('#include <project_vertex>', '#ifdef USE_INSTANCING\nif (distance(instanceMatrix[3].xz, uMitte.xy) < uMitte.z) transformed *= 0.;\n#endif\n#include <project_vertex>'); };
function leinwand(b, h, mal) { const c = document.createElement('canvas'); c.width = b; c.height = h; mal(c.getContext('2d'), b, h); return c; }

// Spiegelungen (29.12.2026): Fensterglas und Wasser rechnen den Spielhimmel (Farbe, Wolken, Sonne) in Blickrichtung nach. Kein zweites Bild nötig, darum schnell genug fürs Handy.
// Flach gespiegelte Blicke treffen Häuser und Ufer: dort ein ruhiger dunkler Ton statt Himmel
Welt.spiegel = (s, art) => {
  const u = Welt.himmel.material.uniforms; for (const [a, b] of [['hOben', 'oben'], ['hUnten', 'unten'], ['hSonne', 'sonne'], ['hGlanz', 'glanz'], ['hWolke', 'wolke'], ['hZeit', 'zeit']]) s.uniforms[a] = u[b];
  const kopf = `uniform vec3 hOben, hUnten, hSonne, hGlanz; uniform float hWolke, hZeit;
      vec3 himmelBild(vec3 d, float matt){ float h = max(d.y, 0.); vec3 c = mix(hUnten, hOben, pow(h, .55)); float k = max(dot(d, hSonne), 0.); c += hGlanz*(pow(k, mix(900., 120., matt))*1.6 + pow(k, 12.)*.25);
        vec2 p = d.xz/(h + .12); float w = texture2D(uRausch, p*.05 + hZeit*.0004).r*.6 + texture2D(uRausch, p*.13 + hZeit*.0007).r*.4; w = smoothstep(mix(.35, .5, matt), mix(.95, .78, matt), w)*smoothstep(.02, .22, h)*hWolke; return mix(c, mix(hUnten, vec3(1.), .55), w*.8); }`;
  if (art === 'glas') {
    s.fragmentShader = s.fragmentShader.replace('void main() {', kopf + '\nvoid main() {').replace('#include <opaque_fragment>', `{ vec3 t = sampledDiffuseColor.rgb; float glas = smoothstep(1.2, 1.55, t.b/max(t.r, .001))*(1. - smoothstep(.25, .5, t.b));
        if (glas > 0.) { vec3 V = normalize(cameraPosition - vOrt), N = normalize(cross(dFdx(vOrt), dFdy(vOrt))); if (dot(N, V) < 0.) N = -N; N = normalize(N + (vec3(texture2D(uRausch, vOrt.xz*.09 + vOrt.y*.05).r, texture2D(uRausch, vOrt.zx*.07 - vOrt.y*.06).r, texture2D(uRausch, vOrt.xz*.06 + .4).r) - .5)*.12);
          vec3 R = reflect(-V, N); float F = .34 + .56*pow(1. - max(dot(N, V), 0.), 3.); vec3 b = mix(dot(hUnten, vec3(.33))*vec3(.2, .19, .16), himmelBild(normalize(vec3(R.x, abs(R.y) + .06, R.z)), 1.), smoothstep(-.04, .2, R.y));
          outgoingLight = mix(outgoingLight - totalEmissiveRadiance, b, F*glas) + totalEmissiveRadiance; } }
      #include <opaque_fragment>`); return; }
  s.uniforms.uRausch = Welt.uniform.uRausch;
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOrt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOrt = (modelMatrix*vec4(transformed, 1.)).xyz;');
  s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying vec3 vOrt; uniform sampler2D uRausch;' + kopf + '\nvoid main() {').replace('#include <opaque_fragment>', `{ vec3 V = normalize(cameraPosition - vOrt); float weit = distance(cameraPosition, vOrt), z = hZeit; vec2 q = vOrt.xz; float e = .12;
        #define WELLE(P) (texture2D(uRausch, (P)*.045 + vec2(z*.006, z*.004)).r + texture2D(uRausch, (P)*.13 - vec2(z*.006, z*.011)).r*.45)
        float w0 = WELLE(q); vec2 g = vec2(WELLE(q + vec2(e, 0.)) - w0, WELLE(q + vec2(0., e)) - w0)/e; vec3 N = normalize(vec3(-g.x, 1., -g.y)*vec3(.05/(1. + weit*.03), 1., .05/(1. + weit*.03)));
        vec3 R = reflect(-V, N); R.y = abs(R.y); float F = .04 + .82*pow(1. - max(dot(N, V), 0.), 3.2), hell = dot(hUnten, vec3(.33)); vec3 ufer = hell*vec3(.1, .13, .07);
        outgoingLight = mix(outgoingLight*vec3(.8, .76, .6), mix(ufer, himmelBild(R, 0.), smoothstep(.02, .3, R.y + (w0 - .72)*.16)), F); diffuseColor.a = max(diffuseColor.a, .94); }
      #include <opaque_fragment>`);
};
// Licht wie im Film (29.12.2026): weiche Kurve für Hell und Dunkel, gilt für alles außer Himmel und Dunst. Muss vor dem ersten Bild laufen
Welt.film = ren => {
  const C = THREE.ShaderChunk, a = 'vec3 CustomToneMapping( vec3 color ) { return color; }'; Welt.ren = ren; if (!C.tonemapping_pars_fragment.includes(a)) return;
  C.tonemapping_pars_fragment = C.tonemapping_pars_fragment.replace(a, `vec3 CustomToneMapping( vec3 color ) { color *= toneMappingExposure; vec3 c = color*(2.51*color + .03)/(color*(2.43*color + .59) + .14); float l = dot(c, vec3(.2126,.7152,.0722)); return clamp(mix(vec3(l), c, .84), 0., 1.); }`);
  ren.toneMapping = THREE.CustomToneMapping;
};

Welt.bauen = async function (D, szene, handy, melde, luftbild) {
  Welt.kamine = []; Genau.anwenden(D); const { hx, hz, cell, nx, nz } = D, R = zufall(4711);
  const pause = async t => { melde(t); await new Promise(r => setTimeout(r, 15)); };

  // ---------- Höhen ----------
  await pause('Gelände');
  const H = new Float32Array(nx * nz); { let v = 0; for (let i = 0; i < H.length; i++) { v += D.h[i]; H[i] = v / 20; } }
  const roh = (x, z) => {
    const u = klemm((x + hx) / cell, 0, nx - 1.0001), v = klemm((z + hz) / cell, 0, nz - 1.0001), i = u | 0, j = v | 0, f = u - i, g = v - j, a = H[j * nx + i + 1], b = H[(j + 1) * nx + i];
    if (f + g < 1) { const o = H[j * nx + i]; return o + f * (a - o) + g * (b - o); }
    const o = H[(j + 1) * nx + i + 1]; return o + (1 - f) * (b - o) + (1 - g) * (a - o);
  };
  // Mühlweg am Bach: Das Gelände fällt schon unter dem Gehweg zum Ufer ab und schaute durch die Straße. Die Punkte am Rand auf Straßenhöhe heben, am Knick davor bleibt der Gehwegrand waagerecht (eben)
  for (const x of [336, 340, 344]) { const k = (-116 + hz) / cell * nx + (x + hx) / cell; H[k] = Math.max(H[k], roh(x, -110.6) - .06); }
  // Buckel in der Straße: Wo eine Böschung bis in die Fahrbahn reicht, die Geländepunkte unter und neben der Straße auf die geglättete Höhe der Straßenachse setzen
  { const orte = [[288, -640], [284, -629], [157, -386], [811, -530], [803, -547], [-92, -263]], neu = new Map(), mitte = a => a.sort((p, q) => p - q)[a.length >> 1];
    for (const s of D.strassen) { if (!s.s || s.br) continue; const P = []; for (let i = 0; i < s.p.length - 2; i += 2) { const [a, b, c, d] = s.p.slice(i, i + 4), l = Math.hypot(c - a, d - b), n = Math.max(1, Math.round(l)); for (let k = 0; k < n; k++) P.push([a + (c - a) * k / n, b + (d - b) * k / n]); } P.push(s.p.slice(-2));
      if (!orte.some(o => P.some(p => Math.hypot(p[0] - o[0], p[1] - o[1]) < 2))) continue; const h = P.map(p => roh(...p)), m = h.map((_, i) => { const r = Math.min(7, i, h.length - 1 - i); return mitte(h.slice(i - r, i + r + 1)); }), g = m.map((_, i) => { const r = Math.min(5, i, m.length - 1 - i), a = m.slice(i - r, i + r + 1); return a.reduce((x, y) => x + y) / a.length; });
      for (const o of orte) for (let j = Math.floor((o[1] - 18 + hz) / cell); j <= (o[1] + 18 + hz) / cell; j++) for (let i = Math.floor((o[0] - 18 + hx) / cell); i <= (o[0] + 18 + hx) / cell; i++) { const x = i * cell - hx, z = j * cell - hz; let b = 1e9, k = 0; P.forEach((p, q) => { const e = Math.hypot(p[0] - x, p[1] - z); if (e < b) { b = e; k = q; } }); if (b < s.b / 2 + 3.4 && Math.hypot(x - o[0], z - o[1]) < 16 && !D.wasser.some(w => { for (let q = 0; q < w.p.length - 2; q += 2) if (strecke(x, z, w.p[q], w.p[q + 1], w.p[q + 2], w.p[q + 3])[0] < w.b / 2 + .6) return true; }) && !(neu.get(j * nx + i)?.[0] < b)) neu.set(j * nx + i, [b, g[k]]); } }
    for (const [k, [, h]] of neu) H[k] = h; }
  const eben = (x, z) => z < -115.9 && z > -117.5 && x > 290 && x < 322 ? roh(x, -115.9) : roh(x, z);
  const teiche = D.flaechen.filter(f => f.a === 'wasser');
  for (const t of teiche) {
    let m = 1e9; for (let i = 0; i < t.p.length; i += 2) m = Math.min(m, roh(t.p[i], t.p[i + 1])); t.y = m - .1;
    const cx = t.p.filter((_, i) => !(i & 1)).reduce((a, b) => a + b) / (t.p.length / 2), cz = t.p.filter((_, i) => i & 1).reduce((a, b) => a + b) / (t.p.length / 2);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = -hx + i * cell, z = -hz + j * cell; if (Math.abs(x - cx) < 80 && Math.abs(z - cz) < 80 && drin(x, z, t.p)) H[j * nx + i] = m - 1; }
  }
  Welt.hoehe = roh;

  // ---------- Suchraster ----------
  const wegR = new Raster(24), hausR = new Raster(24), wasserR = new Raster(24);
  D.strassen.forEach((s, si) => { for (let i = 0; i < s.p.length - 2; i += 2) { const [a, b, c, d] = s.p.slice(i, i + 4); wegR.rein(Math.min(a, c) - 6, Math.min(b, d) - 6, Math.max(a, c) + 6, Math.max(b, d) + 6, { a, b, c, d, s, i }); } });
  D.wasser.forEach(s => { for (let i = 0; i < s.p.length - 2; i += 2) { const [a, b, c, d] = s.p.slice(i, i + 4); wasserR.rein(Math.min(a, c) - 6, Math.min(b, d) - 6, Math.max(a, c) + 6, Math.max(b, d) + 6, { a, b, c, d, s }); } });
  const box = p => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < p.length; i += 2) { a = Math.min(a, p[i]); c = Math.max(c, p[i]); b = Math.min(b, p[i + 1]); d = Math.max(d, p[i + 1]); } return [a, b, c, d]; };
  // Sperrflächen: genau die gezeichneten Teile (Rechtecke), bei Sonderbauten der Umriss
  D.haeuser.forEach(h => { if (h.v) return; const kf = h.k.reduce((s, k) => s + 4 * k[3] * k[4], 0); h.s = [h.p]; if (!/church|castle|chapel/.test(h.t) && (h.hof || !(kf > h.g * 1.3 || h.k.length > 7))) h.k.forEach(k => h.s.push(ecken(k[0], k[1], k[2], k[3] + .05, k[4] + .05).flat())); if (h.hof) h.s.shift(); });
  D.haeuser.forEach(h => { const b = box(h.s.flat()); hausR.rein(b[0] - 3, b[1] - 3, b[2] + 3, b[3] + 3, h); });
  Welt.weg = (x, z) => { let best = null, bd = 1e9; for (const q of wegR.bei(x, z)) { const [d, t] = strecke(x, z, q.a, q.b, q.c, q.d); if (d - q.s.b / 2 < bd) { bd = d - q.s.b / 2; best = { s: q.s, i: q.i, t, d }; } } return bd < 5 ? { ...best, rand: bd } : null; };
  Welt.nass = (x, z) => { for (const q of wasserR.bei(x, z)) if (strecke(x, z, q.a, q.b, q.c, q.d)[0] < q.s.b / 2) return true; return teiche.some(t => drin(x, z, t.p)); };
  // Schiebt einen Punkt aus Häusern heraus; liefert null, wenn frei
  Welt.stoss = (x, z, r) => {
    let hit = null; for (let n = 0; n < 3; n++) { let t = null; suche: for (const h of hausR.bei(x, z)) { if (h.t === 'roof') continue; for (const p of h.s) { let bd = 1e9, bx, bz; const inn = drin(x, z, p); for (let i = 0; i < p.length; i += 2) { const k = (i + 2) % p.length, [d, s] = strecke(x, z, p[i], p[i + 1], p[k], p[k + 1]); if (d < bd) { bd = d; bx = p[i] + (p[k] - p[i]) * s; bz = p[i + 1] + (p[k + 1] - p[i + 1]) * s; } } if (inn || bd < r) { const dx = (x - bx) * (inn ? -1 : 1), dz = (z - bz) * (inn ? -1 : 1), l = Math.hypot(dx, dz) || 1; t = [bx + dx / l * (r + .02), bz + dz / l * (r + .02), dx / l, dz / l]; break suche; } } } if (!t) break; x = t[0]; z = t[1]; hit = t; } return hit;
  };
  Welt.imHaus = (x, z) => hausR.bei(x, z).some(h => h.t !== 'roof' && h.s.some(p => drin(x, z, p)));
  const wohnen = D.flaechen.filter(f => f.a === 'wohnen'), imDorf = (x, z) => wohnen.some(f => drin(x, z, f.p));
  Welt.imDorf = imDorf;
  // Brücken: gerade Fahrbahn zwischen den Enden
  Welt.enden = [];
  for (const s of D.strassen) if (s.br) { const n = s.p.length; { const h = (i, j) => { const l = Math.hypot(s.p[i] - s.p[j], s.p[i + 1] - s.p[j + 1]), x = s.p[i] + (s.p[i] - s.p[j]) / l * 2, z = s.p[i + 1] + (s.p[i + 1] - s.p[j + 1]) / l * 2; return Math.max(roh(s.p[i], s.p[i + 1]), roh(x, z)) + .1; }; s.y0 = h(0, 2); s.y1 = h(n - 2, n - 4); } if (s.sb = /secondary|residential/.test(s.k)) { const e = (i, j) => { const l = Math.hypot(s.p[i] - s.p[j], s.p[i + 1] - s.p[j + 1]), tx = (s.p[i] - s.p[j]) / l, tz = (s.p[i + 1] - s.p[j + 1]) / l, q = { x: s.p[i], z: s.p[i + 1], tx, tz, b: s.b, ab: Math.hypot(s.p[i] - 93, s.p[i + 1] + 92) < 2 ? 3.5 : Math.hypot(s.p[i] - 360, s.p[i + 1] + 113.3) < 2 ? 1 : 0, y: roh(s.p[i] + tx * 3, s.p[i + 1] + tz * 3) + .12 }; Welt.enden.push(q); return q.y; }; s.y0 = e(0, 2); s.y1 = e(n - 2, n - 4); } let l = 0; s.l = [0]; for (let i = 0; i < n - 2; i += 2) s.l.push(l += Math.hypot(s.p[i + 2] - s.p[i], s.p[i + 3] - s.p[i + 1])); }
  const deck = (s, i, t) => { const L = s.l.at(-1), q = (s.l[i / 2] + (s.l[i / 2 + 1] - s.l[i / 2]) * t) / L; return s.y0 + (s.y1 - s.y0) * q + Math.sin(q * Math.PI) ** 2 * .25; };
  // Übergang Straße – Brücke: eine glatte Rampe von 6,5 m, dieselbe Höhe zum Fahren und zum Zeichnen (u = Abstand vom Brückenende)
  Welt.rampe = (e, u, x, z) => { const t = klemm(u / 6.5, 0, 1), s = t * t * (3 - 2 * t), r = roh(x, z) + .1, y = Math.max((e.y + .03) * (1 - s) + r * s, r + .04 * klemm((6.5 - u) / 1.5, 0, 1)); if (!e.ab) return y; /* ab e.ab kreuzt eine Straße: die Auffahrt läuft seitlich weich auf deren Höhe aus */ const v = klemm((Math.abs((z - e.z) * e.tx - (x - e.x) * e.tz) - e.b / 2) / 1.5, 0, 1); return y + (r - y) * v * v * (3 - 2 * v) * klemm((u - e.ab) / .5 + 1, 0, 1); };
  Welt.fahrHoehe = (x, z) => { let y = roh(x, z); for (const q of wegR.bei(x, z)) { const [d, t] = strecke(x, z, q.a, q.b, q.c, q.d); if (q.s.sb && (t <= 0 || t >= 1)) continue; if (d < q.s.b / 2 + (q.s.sb ? 1.5 : q.s.br && q.s.k === 'path' ? 2.6 : q.s.br ? .4 : 1.6)) y = Math.max(y, q.s.br ? deck(q.s, q.i, t) + (q.s.sb ? .03 : 0) : roh(x, z) + .1 * Math.min(1, (q.s.b / 2 + 1.6 - d) / 1.2)); } for (const e of Welt.enden) { const u = (x - e.x) * e.tx + (z - e.z) * e.tz; if (u >= -.02 && u < 6.5 && Math.abs((z - e.z) * e.tx - (x - e.x) * e.tz) < e.b / 2 + 1.5) y = Math.max(y, Welt.rampe(e, u, x, z)); } return Genau.uferHoehe(x, z, y); };

  // ---------- Rauschen ----------
  const rausch = new THREE.CanvasTexture(leinwand(256, 256, (c, b) => { const lagen = []; for (const n of [8, 32, 128]) lagen.push([n, Array.from({ length: n * n }, R)]); const im = c.createImageData(b, b); for (let y = 0; y < b; y++) for (let x = 0; x < b; x++) { let v = 0; lagen.forEach(([n, a], k) => { const u = x / b * n, w = y / b * n, i = u | 0, j = w | 0, f = u - i, g = w - j, q = (p, r) => a[(r % n) * n + p % n]; v += ((q(i, j) * (1 - f) + q(i + 1, j) * f) * (1 - g) + (q(i, j + 1) * (1 - f) + q(i + 1, j + 1) * f) * g) * [.3, .35, .35][k]; }); const k = (y * b + x) * 4; im.data[k] = im.data[k + 1] = im.data[k + 2] = klemm((v - .5) * 1.7 + .5, 0, 1) * 255; im.data[k + 3] = 255; } c.putImageData(im, 0, 0); }));
  rausch.wrapS = rausch.wrapT = THREE.RepeatWrapping; rausch.generateMipmaps = true; rausch.minFilter = THREE.LinearMipmapLinearFilter; rausch.anisotropy = 4; Welt.uniform.uRausch.value = rausch;

  // ---------- Bodenbild ----------
  await pause('Felder und Wiesen');
  const boden = luftbild;
  Welt.boden = boden;
  const bt = new THREE.Texture(boden); bt.needsUpdate = true; bt.colorSpace = THREE.SRGBColorSpace; bt.anisotropy = 8; bt.flipY = false;
  // Gelände in Kacheln: in der Nähe volles Raster, weit weg jedes zweite Feld
  { const T = 96, mat = stoff({ map: bt }, 3); Welt.boeden = []; const plan = (w, h, s) => { const ix = []; for (let j = 0; j < h; j += s) for (let i = 0; i < w; i += s) { const s1 = Math.min(s, w - i), s2 = Math.min(s, h - j), n = j * (w + 1) + i, a = n + s2 * (w + 1); ix.push(n, a, n + s1, n + s1, a, a + s1); } return ix; }, plaene = new Map();
    for (let tj = 0; tj < nz - 1; tj += T) for (let ti = 0; ti < nx - 1; ti += T) { const w = Math.min(T, nx - 1 - ti), h = Math.min(T, nz - 1 - tj), n = (w + 1) * (h + 1), p = new Float32Array(n * 3), q = new Float32Array(n * 3), u = new Float32Array(n * 2); let k = 0;
      for (let j = tj; j <= tj + h; j++) for (let i = ti; i <= ti + w; i++, k++) { const at = (a, b) => H[klemm(b, 0, nz - 1) * nx + klemm(a, 0, nx - 1)], x = at(i - 1, j) - at(i + 1, j), z = at(i, j - 1) - at(i, j + 1), l = Math.hypot(x, 2 * cell, z); p.set([-hx + i * cell, H[j * nx + i], -hz + j * cell], k * 3); q.set([x / l, 2 * cell / l, z / l], k * 3); u.set([i / (nx - 1), j / (nz - 1)], k * 2); }
      const s = w + 'x' + h; if (!plaene.has(s)) plaene.set(s, [1, 2].map(v => new THREE.Uint16BufferAttribute(plan(w, h, v), 1)));
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(q, 3)); g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); g.setIndex(plaene.get(s)[0]); g.computeBoundingSphere(); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; szene.add(m); Welt.boeden.push({ g, plan: plaene.get(s), x: -hx + (ti + w / 2) * cell, z: -hz + (tj + h / 2) * cell }); } }
  // Umland bis 9 km
  { const n = D.fn, c = D.fc, p = [], co = [], ix = []; const g1 = F('#65784a'), g2 = F('#39492c'), g3 = F('#8d865f'), f = new THREE.Color();
    const nah = (x, z) => Math.abs(x) < hx - 20 && Math.abs(z) < hz - 20;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * c, z = (j - (n - 1) / 2) * c, h = D.fern[j * n + i]; p.push(x, h - (nah(x, z) ? 60 : Math.abs(x) < hx + 160 && Math.abs(z) < hz + 160 ? 6 : 0), z); const r = Math.sin(x * .0021 + 1.3) * Math.cos(z * .0017) + Math.sin((x + z) * .0043) * .5 + (h - 360) / 160 + R() * .35; f.copy(r > .55 ? g2 : R() < .25 ? g3 : g1); co.push(f.r, f.g, f.b); }
    for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i; ix.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(co, 3)); g.setIndex(ix); g.computeVertexNormals(); Welt.fernNetz = new THREE.Mesh(g, stoff({ vertexColors: true })); szene.add(Welt.fernNetz); 
    // Schürze am Rand der genauen Karte
    const N = new Netz(), f0 = F('#5f6f45'), rand = []; for (let i = 0; i < nx; i++) rand.push([-hx + i * cell, -hz]); for (let j = 1; j < nz; j++) rand.push([hx, -hz + j * cell]); for (let i = nx - 2; i >= 0; i--) rand.push([-hx + i * cell, hz]); for (let j = nz - 2; j >= 0; j--) rand.push([-hx, -hz + j * cell]);
    for (let i = 0; i < rand.length - 1; i++) { const a = rand[i], b = rand[i + 1], w = (q) => [q[0] * 1.13, q[1] * 1.13]; const ya = roh(...a), yb = roh(...b), c1 = w(a), c2 = w(b); N.viereck([a[0], ya, a[1]], [b[0], yb, b[1]], [c2[0], yb - 26, c2[1]], [c1[0], ya - 26, c1[1]], f0); }
    Welt.schuerze = new THREE.Mesh(N.geo(), stoff({ vertexColors: true, side: THREE.DoubleSide })); szene.add(Welt.schuerze); }

  // ---------- Straßen ----------
  await pause('Straßen und Bäche');
  const unten = (x, z) => { let y = eben(x, z); for (const e of Welt.enden) { const u = (x - e.x) * e.tx + (z - e.z) * e.tz; if (u > -2 && u < 4 && Math.abs((z - e.z) * e.tx - (x - e.x) * e.tz) < 6) y = Math.max(y, e.y - .25); } return y; }; // Straßenende an der Brücke nicht ins Bachbett fallen lassen
  // Straßenfläche so fein teilen, dass sie überall auf dem Gelände liegt. Sonst schauen Buckel zwischen den Messpunkten durch die Straße.
  // Jede Kante entscheidet nur für sich, ob sie geteilt wird: Nachbarn teilen gleich, es gibt keine Risse. Im Dorf genau, draußen gröber (weniger Dreiecke)
  const kante = (p, q, y) => { const x = (p[0] + q[0]) / 2, z = (p[2] + q[2]) / 2; if (Math.hypot(p[0] - q[0], p[2] - q[2]) < .35) return null; const h = y(x, z), u = h - (p[1] + q[1]) / 2, ort = Math.hypot(x - 200, z + 50) < 900; return u > (ort ? .011 : .045) || u < (ort ? -.011 : -.12) ? [x, h, z] : null; };
  const feld3 = (N, a, b, c, f, y, tief) => {
    const d = tief < 9 && kante(a, b, y), e = tief < 9 && kante(b, c, y), g = tief < 9 && kante(c, a, y), w = (...q) => feld3(N, ...q, f, y, tief + 1);
    if (d && e && g) { w(a, d, g); w(d, b, e); w(g, e, c); w(d, e, g); }
    else if (d && e) { w(d, b, e); w(a, d, e); w(a, e, c); } else if (e && g) { w(e, c, g); w(b, e, g); w(b, g, a); } else if (g && d) { w(g, a, d); w(c, g, d); w(c, d, b); }
    else if (d) { w(a, d, c); w(d, b, c); } else if (e) { w(b, e, a); w(e, c, a); } else if (g) { w(c, g, b); w(g, a, b); }
    else { const q = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]); if (Math.abs(q) < 1e-7) return; // auch hauchdünne Dreiecke zeichnen, sonst bleibt ein dunkler Strich
      const d = q > 0 ? [a, b, c] : [a, c, b]; N.dreieck(...d, f); const k = N.n.length - 9; d.forEach((p, i) => { const nx = y(p[0] - .7, p[2]) - y(p[0] + .7, p[2]), nz = y(p[0], p[2] - .7) - y(p[0], p[2] + .7), l = Math.hypot(nx, 1.4, nz); N.n[k + i * 3] = nx / l; N.n[k + i * 3 + 1] = 1.4 / l; N.n[k + i * 3 + 2] = nz / l; }); } // weich beleuchtet: sonst sieht man jede Kante als Linie
  };
  const feld = (N, a, b, c, d, f, y) => { if (y) { feld3(N, a, b, c, f, y, 0); feld3(N, a, c, d, f, y, 0); } else N.viereck(a, b, c, d, f); };
  const band = (N, p, b, hoch, f, yf) => { // Band entlang einer Linie, folgt dem Gelände
    const q = []; for (let i = 0; i < p.length - 2; i += 2) { const l = Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]), n = Math.max(1, Math.ceil(l / 3)); for (let k = 0; k < n; k++) q.push([p[i] + (p[i + 2] - p[i]) * k / n, p[i + 1] + (p[i + 3] - p[i + 1]) * k / n, i, k / n]); } q.push([p.at(-2), p.at(-1), p.length - 4, 1]);
    let v = null; q.forEach((a, k) => { const c = q[Math.max(0, k - 1)], d = q[Math.min(q.length - 1, k + 1)]; let tx = d[0] - c[0], tz = d[1] - c[1]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l; const r = [-1, 0, 1].map(s => { const x = a[0] - tz * s * b / 2, z = a[1] + tx * s * b / 2; return [x, (yf ? yf(a, x, z) : unten(x, z)) + hoch, z]; }); if (v) { const y = yf ? null : (x, z) => unten(x, z) + hoch; feld(N, v[0], v[1], r[1], r[0], f, y); feld(N, v[1], v[2], r[2], r[1], f, y); } v = r; });
  };
  const kappe = (N, x, z, r, hoch, f) => { const y = (x, z) => roh(x, z) + hoch, m = [x, y(x, z), z]; let v = null; for (let i = 0; i <= 14; i++) { const a = i / 14 * TAU, q = [x + Math.cos(a) * r, 0, z + Math.sin(a) * r]; q[1] = y(q[0], q[2]); if (v) feld3(N, m, q, v, f, y, 0); v = q; } };
  const G = new Netz(), W = new Netz(), Br = new Netz(); G.art = Br.art = 7; const asph = F('#77767a'), dorfA = F('#85838a'), geh = F('#aaa49a'), schot = F('#a8946f'), pfadF = F('#a69877'), stein = F('#9c6b57');
  // Straßenbrücke: Gehweg auf beiden Seiten, braunes Stahlgeländer (nach Foto)
  const bruecke = (A, C, ya, yb, o, ef = '#5c3a30') => { const l = Math.hypot(C[0] - A[0], C[1] - A[1]), w = Math.atan2(C[1] - A[1], C[0] - A[0]), ux = (C[0] - A[0]) / l, uz = (C[1] - A[1]) / l, P = (t, v) => [A[0] + ux * l * t - uz * o * v, A[1] + uz * l * t + ux * o * v], hY = t => ya + (yb - ya) * t + Math.sin(t * Math.PI) ** 2 * .25, eis = F(ef), n = 45; for (let i = 0; i < n; i++) { const t = (i + .5) / n, y = hY(t), m = P(t, .5), g = P(t, 1.15); Br.quader(m[0], m[1], w, l / n / 2, .76, y - .5, y + .07, geh); { const e = (T, v) => { const p = P(T, v); return [p[0], hY(T) + .12, p[1]]; }, a = i / n, b = (i + 1) / n, t = q => [q[0], q[1] - .14, q[2]], q = [e(a, -.28), e(b, -.28), e(b, 1.28), e(a, 1.28)]; o > 0 ? Br.viereck(q[3], q[2], q[1], q[0], geh) : Br.viereck(q[0], q[1], q[2], q[3], geh); for (const [A1, B1] of [[q[0], q[1]], [q[3], q[2]]]) { Br.viereck(A1, B1, t(B1), t(A1), geh); Br.viereck(t(A1), t(B1), B1, A1, geh); } } const r = P(t, 1.3); Br.quader(r[0], r[1], w, l / n / 2 + .02, .1, y - 1, y - .1, F('#8f8a82')); Br.quader(g[0], g[1], w, l / n / 2 + .02, .07, y + 1.08, y + 1.17, eis); Br.quader(g[0], g[1], w, l / n / 2 + .02, .03, y + .24, y + .29, eis); for (let k = 0; k < 3; k++) { const q = P((i + k / 3) / n, 1.15), d = k || i % 5 ? .018 : .05; Br.quader(q[0], q[1], w, d, d, y + .1, y + 1.1, eis); } } };
  for (const s of D.strassen) { const mx = s.p[s.p.length >> 2 << 1], mz = s.p[(s.p.length >> 2 << 1) + 1], ort = imDorf(mx, mz) || Math.hypot(mx - 20, mz + 250) < 150; const haupt = /secondary|tertiary|residential|primary|unclassified/.test(s.k);
    if (s.br) { if (s.sb) { const [ax, az, bx, bz] = s.p, l = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / l * s.b / 2, nz = (bx - ax) / l * s.b / 2, n = 40, q = (i, o) => { const t = i / n; return [ax + (bx - ax) * t + nx * o, deck(s, 0, t) + .03, az + (bz - az) * t + nz * o]; }; for (let i = 0; i < n; i++) G.viereck(q(i, -1), q(i, 1), q(i + 1, 1), q(i + 1, -1), dorfA); } else band(G, s.p, s.b, .03, asph, a => deck(s, a[2], a[3])); for (const o of [-1, 1]) { const q = []; for (let i = 0; i < s.p.length; i += 2) { const k = Math.min(i, s.p.length - 4), tx = s.p[k + 2] - s.p[k], tz = s.p[k + 3] - s.p[k + 1], l = Math.hypot(tx, tz); q.push(s.p[i] - tz / l * o * (s.b / 2 + .25), s.p[i + 1] + tx / l * o * (s.b / 2 + .25)); } for (let i = 0; i < q.length - 2; i += 2) { const ya = deck(s, i, 0), yb = deck(s, i, 1), A = [q[i], q[i + 1]], C = [q[i + 2], q[i + 3]]; if (s.k === 'secondary' || s.n === 'Wiesenweg') { bruecke(A, C, ya, yb, o, s.n === 'Wiesenweg' ? '#8fa8c2' : undefined); continue; } Br.viereck([A[0], ya - 2.2, A[1]], [C[0], yb - 2.2, C[1]], [C[0], yb + .85, C[1]], [A[0], ya + .85, A[1]], stein); const w = Math.atan2(C[1] - A[1], C[0] - A[0]); Br.quader((A[0] + C[0]) / 2, (A[1] + C[1]) / 2, w, Math.hypot(C[0] - A[0], C[1] - A[1]) / 2, .22, Math.min(ya, yb) + .7, Math.max(ya, yb) + .95, stein); } } continue; }
    if (haupt && ort) { const kurz = s.n === 'Müser Straße' && s.p.length === 4 && Math.hypot(s.p[0] - 94.9, s.p[1] + 86) < 1; band(G, kurz ? [s.p[0] + (s.p[2] - s.p[0]) * .45, s.p[1] + (s.p[3] - s.p[1]) * .45, s.p[2], s.p[3]] : s.p, s.b + 2.6, .055, geh); } // kurz: Gehweg nicht quer über die Einmündungen vor der Brücke
    const f = s.s || s.k === 'service' && s.n === 'Mühlweg' ? (ort ? dorfA : asph) : s.k === 'track' ? schot : pfadF, h = s.n === 'Am Langen Garten' ? .08 : haupt ? .1 : s.s ? .08 : .07; if (s.k === 'service' && !s.n && Schoen.imHof(mx, mz)) { G.art = 3; if (s.p[0] === s.p.at(-2)) Welt.hofweg = s.p; } else G.art = f === asph || f === dorfA ? 11 : 7; band(G, s.p, s.b, h, f); if (s.b > 2.5) for (const i of [0, s.p.length - 2]) kappe(G, s.p[i], s.p[i + 1], s.b / 2, h - .004, f); G.art = 7;
    if (/secondary/.test(s.k) && ort && !s.br) { let rest = 0; for (let i = 0; i < s.p.length - 2; i += 2) { const [ax, az, bx, bz] = s.p.slice(i, i + 4), l = Math.hypot(bx - ax, bz - az); for (let d = (6 - rest) % 6; d < l; d += 6) { const e = Math.min(l, d + 2.6), x = ax + (bx - ax) * d / l, z = az + (bz - az) * d / l; if (x > -150 && x < 95 && z < -122 && e - d > .8) band(G, [x, z, ax + (bx - ax) * e / l, az + (bz - az) * e / l], .14, .125, F('#e8e6e0')); } rest = (rest + l) % 6; } } // Mittelstreifen im Ort zwischen Schloss und Brücke
    if (/secondary/.test(s.k) && !ort) for (const o of [-1, 1]) { const q = []; for (let i = 0; i < s.p.length; i += 2) { const k = Math.max(0, i - 2), n = Math.min(s.p.length - 2, i + 2), tx = s.p[n] - s.p[k], tz = s.p[n + 1] - s.p[k + 1], l = Math.hypot(tx, tz) || 1; q.push(s.p[i] - tz / l * o * (s.b / 2 - .3), s.p[i + 1] + tx / l * o * (s.b / 2 - .3)); } band(G, q, .14, .125, F('#e8e6e0')); } }
  { const m = stoff({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }, 2, .72), vor = m.onBeforeCompile, key = m.customProgramCacheKey; m.customProgramCacheKey = () => key() + 'oben';
    // Straßen zeigen immer nach oben. Ohne das werden hauchdünne Dreiecke manchmal von unten beleuchtet und erscheinen als schwarze Striche
    m.onBeforeCompile = (s, r) => { vor.call(m, s, r); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize( vNormal ); if ( dot( normal, ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz ) < 0.0 ) normal = - normal; vec3 nonPerturbedNormal = normal;'); };
    const n = new THREE.Mesh(G.geo(), m); n.receiveShadow = true; szene.add(n); }
  const blau = F('#3b494d'); for (const s of D.wasser) band(W, s.p, s.b + (s.b >= 2 ? 1.6 : .4), s.b >= 2 ? .55 : .12, blau, a => roh(a[0], a[1]));
  for (const t of teiche) { const pt = []; for (let i = 0; i < t.p.length - 2; i += 2) pt.push(new THREE.Vector2(t.p[i], t.p[i + 1])); for (const d of THREE.ShapeUtils.triangulateShape(pt, [])) W.dreieck(...d.map(i => [pt[i].x, t.y, pt[i].y]), blau); }
  { const m = new THREE.MeshPhongMaterial({ vertexColors: true, side: THREE.DoubleSide, shininess: 60, specular: 0x2c353c, transparent: true, opacity: .9, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }); m.onBeforeCompile = s => Welt.spiegel(s, 'wasser'); m.customProgramCacheKey = () => 'wasser'; szene.add(new THREE.Mesh(W.geo(), m)); }

  // ---------- Häuser ----------
  await pause(D.haeuser.length + ' Häuser');
  const wand = new Netz(), dach = new Netz(), fen = new Netz(), licht = new Netz(), weiss = F('#ffffff');
  const Z = { fenster: 0, tuer: 1, tor: 2, bogen: 3, stein: 4, uhr: 5 }, uvz = k => [Z[k] / 6 + .002, 1, (Z[k] + 1) / 6 - .002, 0].map((v, i) => i & 1 ? 1 - v : v);
  // Bauteil flach auf eine Wand kleben: Wandmitte + Richtung
  const kleb = (x, z, w, b, y0, y1, art, hell) => { const dx = Math.cos(w) * b / 2, dz = Math.sin(w) * b / 2, u = uvz(art); (hell ? licht : fen).viereck([x - dx, y0, z - dz], [x + dx, y0, z + dz], [x + dx, y1, z + dz], [x - dx, y1, z - dz], weiss, [u[0], u[1], u[2], u[3]]); };
  const waende = ['#efe6d3', '#f3eee2', '#e9dcc0', '#f1e3c6', '#e4ddd2', '#ece9e4', '#dfcfae', '#f5f1ea', '#d9d2c5', '#e8d3b4'].map(F), scheunen = ['#a4705a', '#8b6a4e', '#9d8467', '#b59a7c', '#7b5b42', '#c9b79a'].map(F), sockel = F('#a07463'), holz = F('#76563c');
  const giebel = (k, y, traufe, steil, wf, df, ueber = .45, sims) => { const [cx, cz, w, lu, lv] = k, first = traufe + lv * steil, e = ecken(cx, cz, w, lu, lv);
    for (let i = 0; i < 4; i++) { const a = e[i], b = e[(i + 1) % 4]; wand.viereck([b[0], y, b[1]], [a[0], y, a[1]], [a[0], traufe, a[1]], [b[0], traufe, b[1]], wf); }
    for (const s of [-1, 1]) { const m = lage(cx, cz, w, s * lu, 0), a = lage(cx, cz, w, s * lu, -lv), b = lage(cx, cz, w, s * lu, lv); wand.dreieck([a[0], traufe, a[1]], [b[0], traufe, b[1]], [m[0], first, m[1]], wf); }
    const U = lu + ueber * .7, V = lv + ueber, yu = traufe - ueber * steil, d = .16; for (const s of [-1, 1]) { const q = (u, v, y) => { const p = lage(cx, cz, w, u, v * s); return [p[0], y, p[1]]; }; dach.viereck(q(-U, V, yu + d), q(U, V, yu + d), q(U, 0, first + d), q(-U, 0, first + d), df); const df2 = sims || df.clone().multiplyScalar(.72); for (const t of [-1, 1]) dach.viereck(q(t * U, V, yu + d), q(t * U, V, yu - .06), q(t * U, 0, first - .06), q(t * U, 0, first + d), df2); dach.viereck(q(-U, V, yu + d), q(U, V, yu + d), q(U, V, yu - .06), q(-U, V, yu - .06), df2); }
    return first; };
  const dachfarbe = (h, sonst) => { if (h.f) { const c = F(h.f), o = {}; c.getHSL(o, THREE.SRGBColorSpace); if (!(o.h > .13 && o.h < .5 && o.s > .1) && o.l > .1) { const rot = (o.h < .08 || o.h > .94) && o.s > .07; c.setHSL(rot ? klemm(o.h > .5 ? .02 : o.h, .015, .06) : o.h, klemm(o.s * (rot ? 1.35 : .9), 0, rot ? .52 : .2), klemm(o.l * 1.12 + .02, .22, rot ? .52 : .74), THREE.SRGBColorSpace); return c; } } if (sonst) return sonst; return F(['#9a4f3b', '#86503f', '#5b5a60', '#a65a42', '#6b5148'][R() * 5 | 0]); };
  // Amtliches Haus: vermessene Wände und Dachflächen, dazu Fenster, Türen und Tore nach Größe und Nutzung
  const amtlich = h => {
    const [x0, by, z0] = h.b, P = i => [x0 + h.v[3 * i] / 20, by + h.v[3 * i + 1] / 20, z0 + h.v[3 * i + 2] / 20], df = h.df ? F(h.df) : dachfarbe(h), halle = !h.haus && h.g > 620 || /industrial|commercial|sports_hall|school/.test(h.t), haus = h.haus || !halle && h.a && h.g > 45 || /retail|public|fire|kinder|school/.test(h.t), scheune = !haus && !halle && h.g > 70;
    const wf = h.wf ? F(h.wf) : h.i === 1438501 ? F('#b98268') : halle ? F(['#d8d4ca', '#cfc6b4', '#dcdcd6'][R() * 3 | 0]) : haus || R() < .3 ? waende[R() * waende.length | 0] : scheunen[R() * scheunen.length | 0]; let tuer = true, tor = !haus && h.g > 16, spitze = null;
    h.r.forEach(([ix, frei], k) => { const p = ix.map(P), f = h.df ? (h.west && p.reduce((s, q) => s + q[0], 0) / p.length < h.p.filter((_, i) => !(i & 1)).reduce((a, b) => a + b) / (h.p.length / 2) - 1 ? F(h.west) : df) : (h.rf[k] ? dachfarbe({ f: h.rf[k] }, df) : df).clone().lerp(df, .45), pt = p.map(q => new THREE.Vector2(q[0], q[2])), d = .14; dach.art = Schoen.dachart(f, halle); for (const t of THREE.ShapeUtils.triangulateShape(pt, [])) dach.dreieck(...t.map(i => [p[i][0], p[i][1] + d, p[i][2]]), f); dach.art = 0; const fk = f.clone().multiplyScalar(.7);
      p.forEach((a, i) => { const b = p[(i + 1) % p.length]; if (frei >> i & 1) dach.viereck([a[0], a[1] - .06, a[2]], [b[0], b[1] - .06, b[2]], [b[0], b[1] + d, b[2]], [a[0], a[1] + d, a[2]], fk); const m = (a[1] + b[1]) / 2; if (!(frei >> i & 1) && Math.abs(a[1] - b[1]) < .3 && (!spitze || m > spitze[1])) spitze = [a[0], m, a[2], b[0], b[2]]; }); });
    const seiten = h.ohneWand ? [] : h.w.map(ix => { const p = ix.map(P), lo = Math.min(...p.map(q => q[1])); let e = null, l = 0; p.forEach((a, i) => { const b = p[(i + 1) % p.length], q = Math.hypot(b[0] - a[0], b[2] - a[2]); if (a[1] < lo + .4 && b[1] < lo + .4 && q > l) { l = q; e = [a, b]; } }); return { p, lo, e, l }; }).sort((a, b) => b.l - a.l);
    wand.art = Schoen.wandart(h, wf); for (const { p, lo, e, l } of seiten) {
      if (!e) { for (let i = 1; i < p.length - 1; i++) wand.dreieck(p[0], p[i], p[i + 1], wf); continue; }
      const [a, b] = e, hoch = lo > roh((a[0] + b[0]) / 2, (a[2] + b[2]) / 2) + 1.6, ux = (b[0] - a[0]) / l, uz = (b[2] - a[2]) / l, uv = p.map(q => new THREE.Vector2((q[0] - a[0]) * ux + (q[2] - a[2]) * uz, !hoch && q[1] < lo + .06 ? q[1] - 1.2 : q[1]));
      for (const t of THREE.ShapeUtils.triangulateShape(uv, [])) wand.dreieck(...t.map(i => [p[i][0], uv[i].y, p[i][2]]), wf);
      if (l < 1.7 || h.g < 9 || h.kahl) continue; let nx = uz, nz = -ux; const mx = (a[0] + b[0]) / 2, mz = (a[2] + b[2]) / 2; if (Welt.imHaus(mx + nx * .3, mz + nz * .3) && !Welt.imHaus(mx - nx * .3, mz - nz * .3)) { nx = -nx; nz = -nz; }
      const wr = Math.atan2(uz, ux), oben = s => { let y = -1e9; for (let i = 0; i < uv.length; i++) { const c = uv[i], d = uv[(i + 1) % uv.length]; if ((c.x <= s && d.x >= s || d.x <= s && c.x >= s) && Math.abs(c.x - d.x) > .01) y = Math.max(y, c.y + (d.y - c.y) * (s - c.x) / (d.x - c.x)); } return y; };
      const n = Math.max(1, Math.floor((l - .7) / (halle ? 4 : 2.7))), ab = l / n;
      for (let i = 0; i < n; i++) { const s = ab * (i + .5), x = a[0] + ux * s + nx * .06, z = a[2] + uz * s + nz * .06, ob = oben(s) - .15; if (Welt.imHaus(x + nx * .6, z + nz * .6)) { if (!hoch) continue; } const erd = Math.max(roh(x + nx, z + nz), lo - .3), y = hoch ? lo - .4 : erd + .25;
        if (haus || (halle && /school|kinder/.test(h.t))) { let y0 = y + .95; if (tuer && !hoch && i === n >> 1 && ob > erd + 2.3) { kleb(x, z, wr, 1.1, erd - .05, erd + 2.15, 'tuer'); tuer = false; y0 += 2.7; } for (; y0 + 1.25 < ob; y0 += 2.7) kleb(x, z, wr, Math.min(1.05, ab - .4), y0, y0 + 1.25, 'fenster', R() < .4); }
        else if (halle) { if (tor && i === n >> 1 && ob > erd + 3.6) { kleb(x, z, wr, Math.min(3.6, ab), erd - .05, erd + 3.5, 'tor'); tor = false; } else if (ob > y + 3.2) kleb(x, z, wr, Math.min(2.4, ab - .5), Math.min(ob - 1.3, y + 2.4), Math.min(ob - .1, y + 3.6), 'fenster', R() < .3); }
        else if (tor && !hoch && i === n >> 1 && ob > erd + 2) { kleb(x, z, wr, Math.min(scheune ? 3.2 : 2.4, l - .4), erd - .05, Math.min(ob, erd + (scheune ? 3.3 : 2.1)), 'tor'); tor = false; } else if (scheune && R() < .45 && ob > y + 3.3) kleb(x, z, wr, .8, y + 2.3, y + 3.1, 'fenster', R() < .08); }
      if (haus && !hoch && !Welt.imHaus(mx + nx * .4, mz + nz * .4)) { const o = .04; wand.viereck([a[0] + nx * o, lo - 1, a[2] + nz * o], [b[0] + nx * o, lo - 1, b[2] + nz * o], [b[0] + nx * o, Math.max(lo, roh(b[0], b[2])) + .45, b[2] + nz * o], [a[0] + nx * o, Math.max(lo, roh(a[0], a[2])) + .45, a[2] + nz * o], sockel); }
    }
    wand.art = 0; if (haus && spitze && !h.kahl && !h.ohneKamin) { const t = .25 + R() * .5, x = spitze[0] + (spitze[3] - spitze[0]) * t, z = spitze[2] + (spitze[4] - spitze[2]) * t; wand.quader(x, z, Math.atan2(spitze[4] - spitze[2], spitze[3] - spitze[0]), .32, .32, spitze[1] - 1, spitze[1] + .85, F('#8d5a48')); Welt.kamine.push([x, spitze[1] + .85, z]); }
  };
  const besonders = new Set([100713233, 100713432, 171786935, 189115278, 1084453973, 144940053, 100713423]);
  for (const h of D.haeuser) {
    wand.art = dach.art = 0; let lo = 1e9, hi = -1e9, mit = 0; for (let i = 0; i < h.p.length; i += 2) { const y = roh(h.p[i], h.p[i + 1]); lo = Math.min(lo, y); hi = Math.max(hi, y); mit += y / (h.p.length / 2); }
    h.y = Math.min(hi, mit + .5); h.lo = lo - .5; if (besonders.has(h.i)) continue; if (h.leer) continue; if (h.v) { amtlich(h); continue; }
    const df = h.df ? F(h.df) : dachfarbe(h), y0 = h.lo, y = h.y + .25, kf = h.k.reduce((s, k) => s + 4 * k[3] * k[4], 0);
    if (h.t === 'greenhouse') { h.k.forEach(k => giebel(k, y0, y + 1.8, .5, F('#dfe9ea'), F('#e9f1f1'), .05)); continue; }
    if (h.t === 'roof') { h.k.forEach(k => { giebel(k, y + 2.8, y + 3, .2, holz, df); ecken(k[0], k[1], k[2], k[3] - .2, k[4] - .2).forEach(e => wand.quader(e[0], e[1], k[2], .1, .1, y0, y + 3, holz)); }); h.frei = 1; continue; }
    const halle = h.g > 620 && !h.hof || /industrial|commercial|sports_hall|school/.test(h.t), haus = !halle && h.a && h.g > 55 || /retail|public|fire|kinder/.test(h.t), scheune = !haus && !halle && h.g > 75, klein = !haus && !halle && !scheune;
    let traufe = h.t === 'transformer_tower' ? 6.5 : halle ? 4.6 : haus ? 4.6 + R() * 1.3 + (h.g > 260 ? .6 : 0) : scheune ? 3.9 + R() * 1.2 : h.g < 28 ? 2 : 2.6 + R() * .5; if (h.o) traufe = klemm(h.o - .8, 1.8, 9); if (h.traufe) traufe = h.traufe;
    const wf = h.wf ? F(h.wf) : h.hof ? F('#b98268') : halle ? F('#d8d4ca') : haus ? waende[R() * waende.length | 0] : scheune ? scheunen[R() * scheunen.length | 0] : (R() < .5 ? waende[R() * waende.length | 0] : scheunen[R() * scheunen.length | 0]);
    wand.art = Schoen.wandart(h, wf); dach.art = Schoen.dachart(df, halle);
    if (!h.hof && kf > h.g * 1.3 || h.k.length > 7) { // krummer Grundriss: flaches Dach über dem echten Umriss
      const n = h.p.length / 2, pt = []; for (let i = 0; i < n; i++) { pt.push(new THREE.Vector2(h.p[2 * i], h.p[2 * i + 1])); const j = (i + 1) % n; wand.viereck([h.p[2 * i], y0, h.p[2 * i + 1]], [h.p[2 * j], y0, h.p[2 * j + 1]], [h.p[2 * j], y + traufe, h.p[2 * j + 1]], [h.p[2 * i], y + traufe, h.p[2 * i + 1]], wf); } for (const d of THREE.ShapeUtils.triangulateShape(pt, [])) dach.dreieck(...d.map(i => [pt[i].x, y + traufe + .1, pt[i].y]), df);
      continue; }
    const gr = h.k.slice().sort((a, b) => b[3] * b[4] - a[3] * a[4]);
    gr.forEach((k, ki) => { const st = h.steil || Math.min(halle ? .22 : haus ? .82 + R() * .14 : scheune ? .85 : .5, 5.6 / k[4]), tr = y + traufe - (ki ? .25 + R() * .3 : 0), first = giebel(k, y0, tr, st, wf, df, klein ? .25 : .5);
      if (haus) wand.quader(k[0], k[1], k[2], k[3] + .05, k[4] + .05, y0, h.y + .45, sockel, false);
      // Fenster, Türen, Tore an freien Wänden
      const [cx, cz, w, lu, lv] = k; if (h.kahl || klein && h.g < 14) return; let tuer = ki === 0;
      for (const [seite, hl, hb] of [[0, lu, lv], [2, lu, lv], [1, lv, lu], [3, lv, lu]]) { const wn = w + seite * Math.PI / 2, nxx = Math.sin(wn), nzz = -Math.cos(wn), wx = cx + nxx * (hb + .06), wz = cz + nzz * (hb + .06), wr = Math.atan2(Math.sin(wn), Math.cos(wn)); const n = Math.floor((2 * hl - .8) / (halle ? 4 : 2.7)); if (n < 1) continue; const ab = 2 * hl / n;
        for (let i = 0; i < n; i++) { const s = -hl + ab * (i + .5), x = wx + Math.cos(wr) * s, z = wz + Math.sin(wr) * s; if (h.k.length > 1 && gr.some(q => q !== k && (() => { const dx = x + nxx * .4 - q[0], dz = z + nzz * .4 - q[1]; return Math.abs(dx * Math.cos(q[2]) + dz * Math.sin(q[2])) < q[3] && Math.abs(-dx * Math.sin(q[2]) + dz * Math.cos(q[2])) < q[4]; })())) continue; if (Welt.imHaus(x + nxx * .5, z + nzz * .5)) continue;
          if (haus) { const hell = R() < .42; if (tuer && i === (n >> 1)) { kleb(x, z, wr, 1.15, h.y - .1, h.y + 2.2, 'tuer'); tuer = false; } else kleb(x, z, wr, 1.05, y + .95, y + 2.25, 'fenster', hell); if (traufe > 4.4) kleb(x, z, wr, 1.05, y + 3.35, Math.min(tr - .1, y + 4.6), 'fenster', R() < .35); }
          else if (scheune || (klein && h.g > 24)) { if (tuer && i === (n >> 1)) { const b = Math.min(3.2, 2 * hl - .6), hh = scheune ? 3.2 : 2.15; kleb(x, z, wr, Math.min(b, ab + .6), h.y - .1, h.y + hh, 'tor'); tuer = false; } else if (scheune && R() < .4) kleb(x, z, wr, .8, y + 2.2, y + 3, 'fenster', R() < .08); }
          else if (halle) kleb(x, z, wr, 2.4, y + 2.4, y + 3.8, 'fenster', R() < .3); }
        if (haus && (seite & 1) && lv * st > 2.4 && !Welt.imHaus(wx + nxx, wz + nzz)) kleb(wx, wz, wr, 1, tr + .5, tr + 1.7, 'fenster', R() < .4); }
      if (haus && ki === 0 && !h.kahl) { const c = lage(cx, cz, w, lu * (R() - .5), lv * .3); wand.quader(c[0], c[1], w, .32, .32, first - 1.8, first + .7, F('#8d5a48')); }
    });
  }

  // Büsche und Hecken in Zellen von 60 m, damit die schöne Ansicht sie nach und nach fein bauen kann
  wand.art = dach.art = 0; wand.auto = dach.auto = true; Welt.zellen = new Map(); Welt.zelle = (x, z) => { const k = Math.floor(x / 60) + ',' + Math.floor(z / 60); let c = Welt.zellen.get(k); if (!c) Welt.zellen.set(k, c = { nr: Welt.zellen.size, x: (Math.floor(x / 60) + .5) * 60, z: (Math.floor(z / 60) + .5) * 60, buesche: [], hecken: [], N: null }); return c; };
  // Dachgaube am Schloss (auch von Genau.schlossecke benutzt, darum vor Genau.bauen)
  Welt.schlossgaube = (x, z, wn, tr) => { const gb = F('#565c64'), da = dach.art; dach.art = 6; const nx = Math.sin(wn), nz = -Math.cos(wn), gx = x - nx * .7, gz = z - nz * .7; wand.quader(gx, gz, wn, .48, .62, tr + .7, tr + 2.15, gb); dach.stumpf(gx, gz, wn, .68, .8, tr + 2.15, .12, .6, tr + 2.75, F('#4a4d57')); wand.quader(gx + nx * .63, gz + nz * .63, wn, .4, .03, tr + .8, tr + 2.1, F('#efeee9')); kleb(gx + nx * .68, gz + nz * .68, wn, .66, tr + .88, tr + 2.02, 'fenster', false); dach.art = da; };
  Welt.baeche = D.wasser; Genau.bauen({ wand, dach, kleb, roh, F, szene, band });

  wand.auto = dach.auto = false; wand.art = 4; dach.art = 1;
  // ---------- Evangelische Kirche (nach Foto: roter Sandstein, Turm mit Umgang und Spitzhelm im Süden) ----------
  await pause('Kirche und Schloss');
  const sand = F('#c47a58'), sandH = F('#dba883'), schiefer = F('#4a4d57'), rotdach = F('#c5503e');
  { const h = D.haeuser.find(q => q.i === 100713233), y = h.y = 318, cx = 59.9, cz = -307.7, w = Math.atan2(-29.4, 3.0), k = [cx, cz, w, 14.8, 8.45]; // u zeigt nach Norden
    const first = giebel(k, h.lo, y + 11, .66, sand, rotdach, .5, sandH); wand.quader(cx, cz, w, 14.95, 8.6, h.lo, y + 1.3, F('#b06a4c'), false); wand.quader(cx, cz, w, 14.92, 8.57, y + 10.45, y + 10.85, sandH, false);
    const ap = lage(cx, cz, w, 16, 0); giebel([ap[0], ap[1], w, 2.4, 4.4], h.lo, y + 8, .7, sand, rotdach, .3);
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const p = lage(cx, cz, w, -10.5 + i * 5.2, s * 8.52); kleb(p[0], p[1], w, 1.6, y + 3, y + 8.6, 'bogen', i % 2 === 0); }
    const t = lage(cx, cz, w, -13.4, 0), T = 2.5, by = y + 24.5; wand.quader(t[0], t[1], w, T + .25, T + .25, h.lo, y + 15.8, sand); wand.quader(t[0], t[1], w, T + .45, T + .45, y + 15.7, y + 16.2, sandH); wand.quader(t[0], t[1], w, T, T, y + 15.5, by, sand); wand.quader(t[0], t[1], w, T + .08, T + .08, by - .9, by - .3, sandH, false); wand.quader(t[0], t[1], w, T + .85, T + .85, by, by + .35, schiefer);
    dach.art = 6; const sp = by + .35, N8 = 8; for (let i = 0; i < N8; i++) { const a = i / N8 * TAU + w + TAU / 16, b = a + TAU / N8, r = 2.1; dach.dreieck([t[0] + Math.cos(b) * r, sp, t[1] + Math.sin(b) * r], [t[0] + Math.cos(a) * r, sp, t[1] + Math.sin(a) * r], [t[0], sp + 12.8, t[1]], schiefer); }
    const g = F('#d8c98d'); wand.quader(t[0], t[1], w, .05, .05, sp + 12.5, sp + 14.3, g); wand.quader(t[0], t[1], w, .05, .42, sp + 13.5, sp + 13.62, g); // Kreuz
    for (const [a, b] of ecken(t[0], t[1], w, T + .75, T + .75).map((e, i, l) => [e, l[(i + 1) % 4]])) { const ww = Math.atan2(b[1] - a[1], b[0] - a[0]), l = Math.hypot(b[0] - a[0], b[1] - a[1]) / 2; wand.quader((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, ww, l, .03, sp + .85, sp + .92, schiefer); for (let i = 0; i <= 6; i++) wand.quader(a[0] + (b[0] - a[0]) * i / 6, a[1] + (b[1] - a[1]) * i / 6, ww, .025, .025, sp, sp + .9, schiefer, false); }
    Welt.uhren = []; for (let s = 0; s < 4; s++) { const wn = w + s * Math.PI / 2, nx = Math.cos(wn), nz = Math.sin(wn), x = t[0] + nx * (T + .1), z = t[1] + nz * (T + .1), wr = wn + Math.PI / 2; kleb(x, z, wr, 2.5, by - 3.9, by - 1.4, 'uhr', true); kleb(x, z, wr, 1.5, by - 7.6, by - 4.7, 'bogen'); const u = new THREE.Group(); u.position.set(t[0] + nx * (T + .14), by - 2.65, t[1] + nz * (T + .14)); u.rotation.y = Math.PI / 2 - wn; for (const [l, b] of [[.62, .13], [.95, .09]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(b, l).translate(0, l / 2 - .1, 0), new THREE.MeshBasicMaterial({ color: '#caa23c', side: THREE.DoubleSide })); u.add(m); } szene.add(u); Welt.uhren.push(u); }
    const po = lage(cx, cz, w, -14.8 - 1.2, 0); wand.quader(po[0], po[1], w, .8, 1.7, h.lo, y + 4.6, sandH); const pq = lage(cx, cz, w, -14.8 - 2.06, 0); kleb(pq[0], pq[1], w + Math.PI / 2, 2.2, y - .1, y + 3.9, 'bogen');
    Welt.turm = [t[0], by, t[1]]; }

  // ---------- Schloss (nach Fotos: heller Putz, Sandstein, Mansarddach, Torbau, Pavillon mit Veranda) ----------
  wand.art = 2; dach.art = 6; { const h = D.haeuser.find(q => q.i === 100713432), y = h.y = 306.7, putz = F('#eed9cc'), sst = F('#9c7566'), dl = Math.atan2(-196.5 + 269.2, -11.6 + 36.2);
    const rahm = (x, z, wn, b, a, e, hell) => { const nx = Math.sin(wn), nz = -Math.cos(wn); wand.quader(x - nx * .05, z - nz * .05, wn, b / 2 + .17, .05, a - .17, e + .17, sst, false); wand.quader(x - nx * .02, z - nz * .02, wn, b / 2 + .25, .1, a - .24, a - .13, sst, false); kleb(x + nx * .04, z + nz * .04, wn, b, a, e, 'fenster', hell); };
    const mans = (cx, cz, w, lu, lv, tr, hh = 0, aus = []) => { wand.quader(cx, cz, w, lu + .09, lv + .09, y + 6.15, y + 6.4, sst, false); wand.quader(cx, cz, w, lu, lv, h.lo, tr, putz, false); wand.quader(cx, cz, w, lu + .06, lv + .06, h.lo, y + 2.35, sst, false); wand.quader(cx, cz, w, lu + .25, lv + .25, tr - .3, tr, sst); dach.stumpf(cx, cz, w, lu + .45, lv + .45, tr, lu - 1, lv - 1, tr + 3.9 + hh * .5, schiefer); dach.stumpf(cx, cz, w, lu - 1, lv - 1, tr + 3.9 + hh * .5, Math.max(.05, lu - lv), .05, tr + 6.6 + hh, schiefer);
      for (const e of ecken(cx, cz, w, lu - .2, lv - .2)) if (aus.length < 2 || e[0] < -45) wand.quader(e[0], e[1], w, .35, .35, h.lo, tr - .3, sst, false);
      for (const [wn, hl, hb] of [[w, lu, lv], [w + Math.PI, lu, lv], [w + Math.PI / 2, lv, lu], [w - Math.PI / 2, lv, lu]].filter((_, i) => !aus.includes(i))) { const nx = Math.sin(wn), nz = -Math.cos(wn), n = Math.floor((2 * hl - 1.6) / 3), ab = (2 * hl - 1.2) / n; for (let i = 0; i < n; i++) { const s = -hl + .6 + ab * (i + .5), x = cx + nx * (hb + .08) + Math.cos(wn) * s, z = cz + nz * (hb + .08) + Math.sin(wn) * s; if (Welt.imHaus(x + nx * .8, z + nz * .8)) continue; rahm(x, z, wn, 1, y + 3.25, y + 4.9, R() < .5); rahm(x, z, wn, 1, y + 6.95, y + 8.7, R() < .45); if (i % 2 === 0 && hl > 8) Welt.schlossgaube(x - nx * .08, z - nz * .08, wn, tr); } } };
    const tr = 316, laenge = 76.7, q = (u, v) => [-36.2 + Math.cos(dl) * u - Math.sin(dl) * v, -269.2 + Math.sin(dl) * u + Math.cos(dl) * v]; // v zeigt nach Westen (Park)
    const m = q(laenge / 2, 5.6); mans(m[0], m[1], dl, laenge / 2, 5.55, tr, 0, [0]);
    const fl = (ax, az, bx, bz, br) => { const w = Math.atan2(bz - az, bx - ax), l = Math.hypot(bx - ax, bz - az); return [(ax + bx) / 2 - Math.sin(w) * br / 2, (az + bz) / 2 + Math.cos(w) * br / 2, w, l / 2, br / 2]; };
    const s = fl(-11.6, -196.5, -42.3, -186.4, -10.5), sc = [(-11.6 - 42.3 - 45.7 - 15) / 4, (-196.5 - 186.4 - 196.3 - 206.4) / 4]; mans(sc[0], sc[1], s[2], 16.1, 5.2, tr);
    const n = fl(-36.2, -269.2, -62.9, -258.6, 10.8), nc = [(-36.2 - 62.9 - 59.8 - 32.6) / 4, (-269.2 - 258.6 - 248.4 - 258.8) / 4]; mans(nc[0], nc[1], n[2], 14.3, 5.35, tr, 0, [1, 2, 3]);
    const pv = lage(sc[0], sc[1], s[2], 11.2, 0); mans(pv[0], pv[1], s[2], 6, 6.1, tr + .3, .5); const kz = lage(pv[0], pv[1], s[2], 0, 0); wand.quader(kz[0], kz[1], s[2], .5, .9, tr + 6, tr + 8.6, F('#6b5a52'));
    const ve = lage(pv[0], pv[1], s[2], 7.7, 0), wss = F('#f7f4ec'); wand.quader(ve[0], ve[1], s[2], 1.75, 5.6, h.lo, y + 2.4, sst); wand.quader(ve[0], ve[1], s[2], 1.85, 5.8, y + 5.5, y + 5.85, wss); for (let i = 0; i < 5; i++) { const p = lage(ve[0], ve[1], s[2], 1.6, -5.3 + i * 2.65); wand.quader(p[0], p[1], s[2], .13, .13, y + 2.4, y + 5.5, wss, false); } { const p = lage(ve[0], ve[1], s[2], 1.75, 0); wand.quader(p[0], p[1], s[2], .05, 5.7, y + 5.85, y + 6.7, wss); }
    // Torbau quer durch den Langbau
    wand.art = 4;
    const rz = q(37.3, 5.6), wq = dl + Math.PI / 2; wand.quader(rz[0], rz[1], wq, 6.6, 4.3, h.lo, y + 3.9, sst, false); wand.quader(rz[0], rz[1], wq, 6.55, 4.25, y + 3.9, y + 13.5, sst, false); giebel([rz[0], rz[1], wq, 6.5, 4.25], y + 13.1, y + 13.5, .6, sst, schiefer, .4, sst);
    for (const e of ecken(rz[0], rz[1], wq, 6.45, 4.05)) wand.quader(e[0], e[1], wq, .3, .3, h.lo, y + 13.5, sst, false);
    for (const o of [1]) { const f0 = lage(rz[0], rz[1], wq, o * 6.72, 0); kleb(f0[0], f0[1], dl, 3.2, y - .3, y + 3.7, 'tor'); for (const d of [-2.4, 0, 2.4]) { const p = lage(rz[0], rz[1], wq, o * 6.72, d); kleb(p[0], p[1], dl, 1.35, y + 6.95, y + 8.8, 'stein', true); kleb(p[0], p[1], dl, 1.1, y + 11.1, y + 12.3, 'fenster', false); } } }

  wand.art = dach.art = 0;

  // Riedesel-Kapelle: siehe Genau.kapelle

  // Fensterbilder
  const teil = (c, i, mal) => { c.save(); c.translate(i * 128, 0); c.beginPath(); c.rect(0, 0, 128, 256); c.clip(); mal(); c.restore(); };
  const atlas = nacht => leinwand(768, 256, c => { const glas = nacht ? '#ffd27a' : '#3d4c5c', rahm = nacht ? '#5a4a2c' : '#f4f1ea';
    const fensterbild = (x, y, b, h, um) => { c.fillStyle = nacht ? '#000' : um; c.fillRect(0, 0, 128, 256); c.fillStyle = rahm; c.fillRect(x, y, b, h); c.fillStyle = glas; for (const [i, j, k] of [[0, 0, .3], [1, 0, .3], [0, .34, .62], [1, .34, .62]]) c.fillRect(x + 6 + i * (b / 2 - 1), y + 8 + j * h, b / 2 - 11, h * k - 6); if (!nacht) { c.fillStyle = 'rgba(200,220,235,.35)'; c.beginPath(); c.moveTo(x + 8, y + h * .75); c.lineTo(x + b * .42, y + h * .4); c.lineTo(x + b * .42, y + h * .6); c.lineTo(x + 8, y + h * .92); c.fill(); } };
    teil(c, 0, () => fensterbild(5, 5, 118, 246, '#cfc8ba'));
    teil(c, 1, () => { c.fillStyle = nacht ? '#000' : '#5a3d2a'; c.fillRect(0, 0, 128, 256); c.fillStyle = nacht ? '#000' : '#79543a'; c.fillRect(14, 12, 100, 60); c.fillRect(14, 86, 45, 156); c.fillRect(69, 86, 45, 156); c.fillStyle = glas; c.fillRect(24, 22, 80, 40); });
    teil(c, 2, () => { c.fillStyle = nacht ? '#000' : '#5f4430'; c.fillRect(0, 0, 128, 256); if (!nacht) { c.fillStyle = '#6f5139'; for (let i = 0; i < 8; i++) c.fillRect(i * 16 + 1, 8, 13, 248); c.fillStyle = '#3d2a1c'; c.fillRect(62, 0, 4, 256); c.fillRect(0, 50, 128, 5); c.fillRect(0, 200, 128, 5); } });
    teil(c, 3, () => { c.fillStyle = nacht ? '#000' : '#dba883'; c.fillRect(0, 0, 128, 256); const b = (r, f) => { c.fillStyle = f; c.beginPath(); c.moveTo(64 - r, 250); c.lineTo(64 - r, 68); c.arc(64, 68, r, Math.PI, 0); c.lineTo(64 + r, 250); c.fill(); }; b(54, nacht ? '#000' : '#8c5640'); b(44, nacht ? '#e8a94f' : '#3a4452'); c.fillStyle = nacht ? '#5a3a20' : '#6b4535'; c.fillRect(60, 24, 8, 230); for (let y = 90; y < 250; y += 40) c.fillRect(20, y, 88, 4); });
    teil(c, 4, () => fensterbild(18, 20, 92, 216, '#a8705a'));
    teil(c, 5, () => { c.fillStyle = nacht ? '#000' : '#c47a58'; c.fillRect(0, 0, 128, 256); c.save(); c.translate(64, 128); c.scale(1, 2); c.fillStyle = '#14171b'; c.beginPath(); c.arc(0, 0, 62, 0, TAU); c.fill(); c.fillStyle = nacht ? '#bfe6fa' : '#2f9fdb'; c.beginPath(); c.arc(0, 0, 38, 0, TAU); c.fill(); c.fillStyle = '#e0b84a'; for (let i = 0; i < 12; i++) { c.save(); c.rotate(i / 12 * TAU); c.fillRect(-3, -58, 6, 16); c.restore(); } c.restore(); }); });
  const tex = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }, tag = tex(atlas(false)), nachtT = tex(atlas(true));
  const mw = stoff({ vertexColors: true, side: THREE.DoubleSide }), md = stoff({ vertexColors: true, side: THREE.DoubleSide }), mf = stoff({ map: tag, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  Welt.mLicht = stoff({ map: tag, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: nachtT, emissiveIntensity: 0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  mf.glas = Welt.mLicht.glas = true;
  for (const [n, m, s] of [[wand, mw, 1], [dach, md, 1], [fen, mf, 0], [licht, Welt.mLicht, 0], [Br, mw, 1]]) { const q = new THREE.Mesh(n.geo(), m); q.castShadow = !!s; q.receiveShadow = true; szene.add(q); }

  for (const c of Welt.zellen.values()) if (c.N) { const q = c.netz = new THREE.Mesh(c.N.geo(), md); q.castShadow = q.receiveShadow = true; q.userData.keinBild = true; szene.add(q); c.N = null; }

  // ---------- Hecken, Mauern ----------
  { const N = new Netz(), he = F('#4f6b35'), ma = F('#a58671'); for (const h of D.hecken) for (let i = 0; i < h.p.length - 2; i += 2) { const ax = h.p[i], az = h.p[i + 1], L = Math.hypot(h.p[i + 2] - ax, h.p[i + 3] - az), n = Math.max(1, Math.ceil(L / 5)), w = Math.atan2(h.p[i + 3] - az, h.p[i + 2] - ax); for (let k = 0; k < n; k++) { const t = (k + .5) / n, x = ax + (h.p[i + 2] - ax) * t, z = az + (h.p[i + 3] - az) * t; if (Welt.weg(x, z)?.rand < .3) continue; const y = roh(x, z); if (h.k === 'fence') { N.quader(x, z, w, .06, .06, y - .3, y + 1.2, holz); N.quader(x, z, w, L / n / 2, .03, y + .8, y + .95, holz); } else if (h.k === 'wall') { N.art = 4; N.quader(x, z, w, L / n / 2 + .1, .25, y - .6, y + 1.3, ma); N.art = 0; } else { const hh = (h.h || 1.2) + R() * .35, f = he.clone().multiplyScalar(.85 + R() * .3); N.quader(x, z, w, L / n / 2 + .1, .55, y - .6, y + hh, f); Welt.zelle(x, z).hecken.push({ x, z, w, l: L / n / 2 + .1, b: .55, y0: y, y1: y + hh, f }); } } }
    const m = new THREE.Mesh(N.geo(), mw); m.castShadow = m.receiveShadow = true; szene.add(m); }

  // ---------- Bäume ----------
  await pause('Bäume pflanzen');
  const baeume = []; for (let i = 0; i < D.baeume.length; i += 4) { const x = D.baeume[i] / 10, z = D.baeume[i + 1] / 10, h = D.baeume[i + 3] / 10; if (Math.abs(x) > hx - 5 || Math.abs(z) > hz - 5 || (handy && h < 2.4)) continue; const w = Welt.weg(x, z); if (w && w.rand < (h > 5 ? .3 : .8) || Welt.nass(x, z)) continue; baeume.push([x, z, D.baeume[i + 2], h]); }
  const farb = (g, f1, f2) => { const n = g.attributes.position.count, c = new Float32Array(n * 3); g.computeBoundingBox(); const { min, max } = g.boundingBox; for (let i = 0; i < n; i++) { const t = (g.attributes.position.getY(i) - min.y) / (max.y - min.y), q = f1.clone().lerp(f2, t); c.set([q.r, q.g, q.b], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; };
  const vereint = l => { const g = new THREE.BufferGeometry(), a = { position: [], normal: [], color: [] }; for (let q of l) { q = q.index ? q.toNonIndexed() : q; for (const k in a) a[k].push(...q.attributes[k].array); } for (const k in a) g.setAttribute(k, new THREE.Float32BufferAttribute(a[k], 3)); return g; };
  const rinde = F('#5f4a38'), kugel = (d, r, x, y, z, sy) => { const g = new THREE.IcosahedronGeometry(r, d), p = g.attributes.position, m = new Map(); for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => v.toFixed(2)).join(); if (!m.has(k)) m.set(k, .82 + R() * .36); const f = m.get(k); p.setXYZ(i, p.getX(i) * f + x, p.getY(i) * f * sy + y, p.getZ(i) * f + z); } g.computeVertexNormals(); return g; };
  const laub1 = F('#3c5529'), laub2 = F('#728f48'), nad1 = F('#2c4530'), nad2 = F('#4b6b45');
  const stamm = (h, r) => farb(new THREE.CylinderGeometry(r * .6, r, h, 5, 1, true).translate(0, h / 2, 0), rinde, rinde);
  const formen = [[vereint([stamm(5, .32), farb(kugel(1, 3.3, 0, 7.2, 0, 1.05), laub1, laub2), farb(kugel(0, 2.1, 1.9, 5.7, .8, .9), laub1, laub2), farb(kugel(0, 1.9, -1.6, 6, -1.2, .9), laub1, laub2)]), vereint([farb(kugel(0, 3.8, 0, 6.8, 0, 1.15), laub1, laub2)])],
    [vereint([stamm(3, .28), ...[[2.7, 5, 4.2], [2.1, 4.6, 7.4], [1.4, 4.4, 10.4]].map(([r, h, y]) => farb(new THREE.ConeGeometry(r, h, 7, 1, true).translate(0, y, 0), nad1, nad2))]), vereint([farb(new THREE.ConeGeometry(2.6, 11.5, 5, 1, true).translate(0, 6.8, 0), nad1, nad2)])]];
  const mb = stoff({ vertexColors: true, side: THREE.DoubleSide }, 0, .8, 'fern'), kach = new Map(), KG = 240; for (const b of baeume) { const k = Math.floor(b[0] / KG) + ',' + Math.floor(b[1] / KG) + ',' + b[2]; if (!kach.has(k)) kach.set(k, []); kach.get(k).push(b); }
  Welt.alleBaeume = []; Welt.kacheln = []; const o = new THREE.Object3D(), fa = new THREE.Color();
  const schattenstoff = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); schattenstoff.onBeforeCompile = Welt.ausblenden;
  for (const l of kach.values()) { const art = l[0][2], paar = formen[art].map(g => new THREE.InstancedMesh(g, mb, l.length)); let sx = 0, sz = 0; l.forEach(([x, z, , g], i) => { sx += x; sz += z; o.position.set(x, roh(x, z) - .25, z); o.rotation.y = R() * TAU; const hs = g / (art ? 12.6 : 10.7), b = Math.min(hs * 1.5, .16 + hs * (art ? .62 : .8)) * (.88 + R() * .24); o.scale.set(b, hs, b); o.updateMatrix(); fa.setHSL(.2 + R() * .06, .18, .72 + R() * .26); if (art) fa.setRGB(.85 + R() * .2, .9 + R() * .15, .85); Genau.baumfarbe(x, z, fa); Welt.alleBaeume.push({ x, z, art, nr: Welt.alleBaeume.length, matrix: o.matrix.clone(), farbe: fa.clone() }); paar.forEach(m => { m.setMatrixAt(i, o.matrix); m.setColorAt(i, fa); }); }); paar.forEach(m => { m.computeBoundingSphere(); m.receiveShadow = false; szene.add(m); }); paar[0].castShadow = true; paar[0].customDepthMaterial = schattenstoff; paar.forEach(m => m.userData.keinBild = true); Welt.kacheln.push({ x: sx / l.length, z: sz / l.length, nah: paar[0], fern: paar[1], art, von: Welt.alleBaeume.length - l.length }); }
  Welt.baumzahl = baeume.length;
  Welt.sicht = (x, z, weit) => { for (const k of Welt.kacheln) { const n = Math.hypot(k.x - x, k.z - z) < weit; if (k.bild) { k.bild.castShadow = n; continue; } k.nah.visible = n; k.fern.visible = !n; } for (const b of Welt.boeden) { const i = b.plan[Math.hypot(b.x - x, b.z - z) < (weit ? 700 : 1300) ? 0 : 1]; if (b.g.index !== i) b.g.setIndex(i); } };

  // ---------- Gras rund um das Rad ----------
  { const g = new THREE.BufferGeometry(), p = [], n = [], c = [], a = F('#6d9443'), b = F('#a9c96c'); for (let i = 0; i < 7; i++) { const w = i * 2.4, r = .05 + (i % 3) * .07, x = Math.cos(w) * r, z = Math.sin(w) * r, dx = Math.cos(w + 1.3) * .03, dz = Math.sin(w + 1.3) * .03, h = .2 + (i * 37 % 10) * .022; p.push(x - dx, 0, z - dz, x + dx, 0, z + dz, x * 2.1, h, z * 2.1); for (let k = 0; k < 3; k++) { n.push(0, 1, 0); const q = k === 2 ? b : a; c.push(q.r, q.g, q.b); } } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    const N = handy ? 26 : 44, st = handy ? 1.15 : .95, hm = stoff({ vertexColors: true, side: THREE.DoubleSide }, 0, .8), felder = []; Welt.halm = { g, m: hm }; const q = new THREE.Object3D(), feld = () => { const m = new THREE.InstancedMesh(g, hm, N * N); m.frustumCulled = false; m.receiveShadow = true; m.userData.keinBild = true; szene.add(m); return { m, ax: 1e9, az: 1e9 }; }; felder.push(feld());
    // nr: beim Rennen zu zweit hat jede Bildhälfte ihr eigenes Gras
    Welt.gras = (x, z, da, nr = 0) => { const e = felder[nr] ||= feld(), m = e.m; for (const f of felder) f.m.visible = f === e && da && !Welt.uniform.uSchnee.value; if (!m.visible) return; const gx = Math.round(x / st), gz = Math.round(z / st); if (Math.abs(gx - e.ax) + Math.abs(gz - e.az) < 3) return; e.ax = gx; e.az = gz; let k = 0; for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const u = gx + i - N / 2, v = gz + j - N / 2, h = Math.abs(Math.sin(u * 127.1 + v * 311.7) * 43758.5) % 1, h2 = h * 97 % 1, px = (u + h) * st, pz = (v + h2) * st; if (h2 * 31 % 1 > .72 || (Welt.weg(px, pz)?.rand ?? 9) < .9 + h * .8 || Welt.imHaus(px, pz) || Welt.nass(px, pz) || Genau.platz(px, pz) || Genau.kies(px, pz)) continue; q.position.set(px, roh(px, pz) - .02, pz); q.rotation.y = h * 6; q.scale.setScalar(.4 + h2 * .5); q.updateMatrix(); m.setMatrixAt(k++, q.matrix); } m.count = k; m.instanceMatrix.needsUpdate = true; }; }

  // ---------- Laternen ----------
  // Echte Standorte aus Marcs Rundumbild bei Dämmerung (Bilderordner 38): Mitte des Lichtflecks, der Mast rückt an den nächsten Straßenrand
  const lat = [], ECHT = [[239,-112],[313,-111],[178,-91],[156,-76],[117,-82],[221,-75],[268,-69],[357,-57],[306,-60],[415,-63],[460,-66],[506,-66],[549,-68],[590,-68],[362,-116],[360,-163],[355,-3],[350,45],[350,85],[297,-12],[290,43],[285,92],[320,103],[373,113],[437,131],[471,140],[505,148],[147,-147],[197,-154],[240,-149],[292,-154],[322,-161],[103,-206],[143,-205],[144,-258],[178,-266],[248,-248],[303,-240],[349,-238],[403,-238],[472,-242],[520,-250],[569,-244],[630,-228],[88,-252],[70,-268],[197,-303],[254,-310],[312,-313],[402,-312],[500,-318],[598,-323],[94,-124],[87,-152],[75,-185],[52,-206],[28,-222],[5,-242],[-14,-268],[98,-42],[107,5],[140,36],[203,62],[247,92],[287,127],[320,180],[390,270],[45,-82],[21,15],[14,75],[50,-145],[88,75],[71,145],[66,175],[138,85],[116,145],[115,200],[-45,240],[231,125],[247,165],[292,228],[291,262],[340,295],[400,190],[413,155],[427,240]];
  for (const [x, z] of ECHT) { let b = null; for (const s of D.strassen) if (!/path|footway|steps/.test(s.k) && !s.br) for (let i = 0; i < s.p.length - 2; i += 2) { const dx = s.p[i + 2] - s.p[i], dz = s.p[i + 3] - s.p[i + 1], l = Math.hypot(dx, dz) || 1, t = klemm(((x - s.p[i]) * dx + (z - s.p[i + 1]) * dz) / l, 0, l), X = s.p[i] + dx / l * t, Z = s.p[i + 1] + dz / l * t, d = Math.hypot(x - X, z - Z); if (!b || d < b.d) b = { d, X, Z, dx: dx / l, dz: dz / l, r: s.b / 2 + .9, o: (x - X) * -dz + (z - Z) * dx < 0 ? -1 : 1 }; }
    let ort = null; for (const v of [0, 3, -3, 6, -6, 9, -9]) { for (const o of [b.o, -b.o]) { const px = b.X + b.dx * v - b.dz * o * b.r, pz = b.Z + b.dz * v + b.dx * o * b.r; if (!Welt.imHaus(px, pz) && !Welt.nass(px, pz) && !(Welt.weg(px, pz)?.rand < .5)) { ort = [px, pz, Math.atan2(b.dz * -o, b.dx * -o)]; break; } } if (ort) break; } if (ort) lat.push(ort); }
  Welt.laternen = lat; const echt = lat.length;
  // Außerhalb des Bildes geschätzt; die Straße westlich vom Schloss ist auf dem Bild dunkel
  for (const s of D.strassen) if (/residential|secondary|tertiary/.test(s.k) && !s.br) { let r = 18; for (let i = 0, k = 0; i < s.p.length - 2; i += 2) { const dx = s.p[i + 2] - s.p[i], dz = s.p[i + 3] - s.p[i + 1], l = Math.hypot(dx, dz); while (r < l) { const o = k++ & 1 ? 1 : -1, x = s.p[i] + dx / l * r - dz / l * o * (s.b / 2 + .9), z = s.p[i + 1] + dz / l * r + dx / l * o * (s.b / 2 + .9); if (Math.hypot(x - 266, z + 93) > 330 && !(x < -20 && z < -190) && !lat.slice(0, echt).some(q => Math.hypot(q[0] - x, q[1] - z) < 45) && imDorf(x, z) && !Welt.imHaus(x, z) && !(Welt.weg(x, z)?.rand < .5) && !lat.some(q => Math.hypot(q[0] - x, q[1] - z) < 20)) lat.push([x, z, Math.atan2(dz * -o, dx * -o)]); r += 36; } r -= l; } }
  for (const l of lat) if (Math.hypot(l[0] + 11.1, l[1] + 266.5) < 1.5) { l[0] = -24.5; l[1] = -275.6; l[2] = 0; } // steht an der Ecke, nicht auf der Fahrbahn
  const HOF = [[-6, -236], [8, -226], [0, -210], [12, -192], [16, -178], [22, -192]]; // warme Lichter im Schlosshof, ohne Mast
  { const N = new Netz(), gr = F('#6d7378'); N.quader(0, 0, 0, .06, .06, 0, 5.2, gr); N.quader(0, .5, 0, .05, .5, 5.15, 5.25, gr); const M = new THREE.InstancedMesh(N.geo(), mw, lat.length); Welt.mLampe = new THREE.MeshBasicMaterial({ color: '#d9dcdc' }); const K = new THREE.InstancedMesh(new THREE.BoxGeometry(.3, .12, .6), Welt.mLampe, lat.length); Welt.mSchein = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, map: tex(leinwand(128, 128, c => { const g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, '#ffe2ab'); g.addColorStop(.18, '#d9ab62'); g.addColorStop(.45, '#5c4422'); g.addColorStop(.75, '#1a130a'); g.addColorStop(1, '#000'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); })) }); const P = new THREE.InstancedMesh(new THREE.CircleGeometry(11, 20).rotateX(-Math.PI / 2), Welt.mSchein, lat.length + HOF.length); const auf = new THREE.Vector3(0, 1, 0), nn = new THREE.Vector3();
    lat.forEach(([x, z, w], i) => { const y = roh(x, z); o.scale.set(1, 1, 1); o.position.set(x, y, z); o.rotation.set(0, -w, 0); o.updateMatrix(); M.setMatrixAt(i, o.matrix); const kx = x - Math.sin(w) * .9, kz = z + Math.cos(w) * .9; o.position.set(kx, y + 5.12, kz); o.updateMatrix(); K.setMatrixAt(i, o.matrix); nn.set(roh(kx - 5, kz) - roh(kx + 5, kz), 10, roh(kx, kz - 5) - roh(kx, kz + 5)).normalize(); o.position.set(kx, roh(kx, kz) + .3, kz); o.quaternion.setFromUnitVectors(auf, nn); o.updateMatrix(); P.setMatrixAt(i, o.matrix); }); HOF.forEach(([x, z], i) => { nn.set(roh(x - 3, z) - roh(x + 3, z), 6, roh(x, z - 3) - roh(x, z + 3)).normalize(); o.position.set(x, roh(x, z) + .3, z); o.quaternion.setFromUnitVectors(auf, nn); o.scale.setScalar(.65); o.updateMatrix(); P.setMatrixAt(lat.length + i, o.matrix); }); o.scale.set(1, 1, 1); o.rotation.set(0, 0, 0); P.renderOrder = 3; Welt.schein = P; szene.add(M, K, P);
    // Lichthof um den Lampenkopf
    const h = []; for (const [x, z, w] of lat) h.push(x - Math.sin(w) * .9, roh(x, z) + 5.05, z + Math.cos(w) * .9); const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(h, 3)); Welt.hof = new THREE.Points(hg, new THREE.PointsMaterial({ size: 3.2, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .8, map: Welt.mSchein.map })); Welt.hof.visible = false; Welt.hof.userData.keinBild = true; szene.add(Welt.hof); }

  // ---------- Bänke und Ortstafeln ----------
  { const N = new Netz(); for (const [x, z] of D.baenke) { const y = roh(x, z), w = R() * 3; N.quader(x, z, w, .8, .22, y + .42, y + .5, holz); const q = lage(x, z, w, 0, -.25); N.quader(q[0], q[1], w, .8, .04, y + .55, y + .95, holz); for (const u of [-.6, .6]) { const p = lage(x, z, w, u, 0); N.quader(p[0], p[1], w, .05, .2, y - .2, y + .45, stein); } } const m = new THREE.Mesh(N.geo(), mw); m.castShadow = true; szene.add(m); }
  const tafel = tex(leinwand(512, 340, c => { c.fillStyle = '#ffcc00'; c.fillRect(0, 0, 512, 340); c.strokeStyle = '#111'; c.lineWidth = 9; c.strokeRect(12, 12, 488, 316); c.fillStyle = '#111'; c.textAlign = 'center'; c.font = '700 74px "Barlow Semi Condensed","Arial Narrow",Arial,sans-serif'; c.fillText('Stockhausen', 256, 128); c.font = '500 42px "Barlow Semi Condensed","Arial Narrow",Arial,sans-serif'; c.fillText('Stadt Herbstein', 256, 208); c.fillText('Vogelsbergkreis', 256, 272); }));
  const tm = stoff({ map: tafel }), rueck = stoff({ color: '#8b8f92' }); const tafeln = [];
  for (const s of D.strassen) if (/secondary|tertiary/.test(s.k)) for (let i = 0; i < s.p.length - 2; i += 2) { const a = s.p.slice(i, i + 4), d0 = imDorf(a[0], a[1]), d1 = imDorf(a[2], a[3]); if (d0 === d1) continue; const w = Math.atan2(a[3] - a[1], a[2] - a[0]) + (d0 ? Math.PI : 0), x = (a[0] + a[2]) / 2 - Math.sin(w) * (s.b / 2 + 1.5), z = (a[1] + a[3]) / 2 + Math.cos(w) * (s.b / 2 + 1.5); if (tafeln.some(t => Math.hypot(t[0] - x, t[1] - z) < 60)) continue; tafeln.push([x, z]); const g = new THREE.Group(); const o = Math.hypot(x - 449.3, z - 320.6) < 5 ? [456.95, 328.3] : Math.hypot(x + 117.6, z + 254.9) < 5 ? [-84.2, -259.9] : [x, z]; g.position.set(o[0], roh(...o), o[1]); g.rotation.y = -w - Math.PI / 2; const v = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1), tm), r = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1), rueck); v.position.set(0, 2, .04); r.position.set(0, 2, .03); r.rotation.y = Math.PI; g.add(v, r); for (const q of [-.6, .6]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, 2.7, 6), rueck); p.position.set(q, 1.2, 0); g.add(p); } szene.add(g); }
  Welt.tafeln = tafeln;

  // ---------- Himmel und Licht ----------
  Welt.himmel = new THREE.Mesh(new THREE.SphereGeometry(11000, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { oben: { value: F('#000') }, unten: { value: F('#000') }, sonne: { value: new THREE.Vector3(0, 1, 0) }, glanz: { value: F('#000') }, sterne: { value: 0 }, wolke: { value: 1 }, rand: { value: F('#000') }, zeit: { value: 0 }, rausch: { value: rausch } },
    vertexShader: 'varying vec3 r; void main(){ r = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 r; uniform vec3 oben,unten,sonne,glanz,rand; uniform float sterne,wolke,zeit; uniform sampler2D rausch;
      void main(){ vec3 d = normalize(r); float h = max(d.y,0.); vec3 c = mix(unten,oben,pow(h,.55)); float s = max(dot(d,sonne),0.); c += glanz*(smoothstep(.99955,.99985,s)*2.+pow(s,900.)*.9+pow(s,60.)*.22+pow(s,8.)*.2); float a = clamp(.5+.5*dot(d.xz,vec2(-.93,-.37)),0.,1.); c += rand*pow(a,2.5)*exp(-h*4.5);
        vec2 p = d.xz/(h+.12); float w = texture2D(rausch,p*.05+zeit*.0004).r*.55+texture2D(rausch,p*.13+zeit*.0007).r*.3+texture2D(rausch,p*.37).r*.15; w = smoothstep(.52,.8,w)*smoothstep(.02,.22,h)*wolke; c = mix(c, mix(unten,vec3(1.),.55)+glanz*.12, w*.8);
        vec2 q = floor(vec2(atan(d.z,d.x)*180.,d.y*180.)); float z = fract(sin(dot(q,vec2(12.9898,78.233)))*43758.5453); c += step(.9965,z)*sterne*h*1.4*fract(z*991.);
        gl_FragColor = vec4(c,1.);
        #include <colorspace_fragment>
      }` })); Welt.himmel.renderOrder = -1; Welt.himmel.frustumCulled = false; szene.add(Welt.himmel);
  Welt.sonne = new THREE.DirectionalLight(0xffffff, 3); Welt.sonne.castShadow = true; Welt.sonne.shadow.mapSize.set(handy ? 1024 : 2048, handy ? 1024 : 2048); Welt.sonne.shadow.bias = -.0006; Welt.sonne.shadow.normalBias = .25; Welt.halb = new THREE.HemisphereLight(0xffffff, 0x888866, 1); szene.add(Welt.sonne, Welt.sonne.target, Welt.halb); szene.fog = new THREE.Fog(0xffffff, 600, 8000);
  // Rauch aus einigen Schornsteinen (29.12.2026): weiche Schwaden wie Nebel, die der Wind nach Osten verweht. Bewegt sich nur auf der Grafikkarte
  { const l = [], nah = k => Welt.kamine.filter(q => Math.hypot(q[0] - k[0], q[2] - k[2]) < 70).length; for (const k of Welt.kamine.filter(k => nah(k) > 4).map(k => [Math.abs(Math.sin(k[0] * 12.99 + k[2] * 78.23) * 43758.5) % 1, k]).sort((a, b) => a[0] - b[0]).map(q => q[1])) if (l.length < 28 && !l.some(q => Math.hypot(q[0] - k[0], q[2] - k[2]) < 48)) l.push(k); Welt.rauchKamine = l;
    const n = handy ? 16 : 24, g = new THREE.InstancedBufferGeometry(), e = new THREE.PlaneGeometry(2, 2), o = [], q = []; g.index = e.index; g.setAttribute('position', e.attributes.position); l.forEach(([x, y, z], i) => { for (let j = 0; j < n; j++) { o.push(x, y, z); q.push(j / n, i * 7.31 % 1, (j * .618 + i * .37) % 1); } }); g.setAttribute('ort', new THREE.InstancedBufferAttribute(new Float32Array(o), 3)); g.setAttribute('art', new THREE.InstancedBufferAttribute(new Float32Array(q), 3)); g.instanceCount = l.length * n;
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { zeit: Welt.himmel.material.uniforms.zeit, rausch: { value: rausch }, farbe: { value: F('#fff') }, dicht: { value: 1 }, nebel: { value: F('#fff') }, weit: { value: new THREE.Vector2(0, 2700) } },
      vertexShader: `attribute vec3 ort, art; uniform float zeit; varying vec2 ecke; varying vec3 q; varying float a, tief;
        void main(){ float dauer = 15. + art.y*5.; float t = fract(zeit/dauer + art.x); a = t; float s = t*dauer; vec3 p = ort; float boe = .85 + .3*sin(zeit*.23 + ort.x*.02) + .15*sin(zeit*.61 + ort.z*.03);
          p.y += .1 + 3.2*(1. - exp(-s*.4)) + s*.16; float w = s*.3 + s*s*.045; p.xz += vec2(.93, .37)*w*boe; float k = s*.09; p += vec3(sin(s*.7 + art.z*6.3 + zeit*.1), .5*sin(s*.9 + art.z*11.), cos(s*.6 + art.z*9. + zeit*.13))*k;
          float r = .34 + s*.2 + art.z*.05*s; vec4 v = viewMatrix*vec4(p, 1.); float d = art.z*6.28 + t*1.2*(art.z - .5); ecke = position.xy; v.xy += mat2(cos(d), sin(d), -sin(d), cos(d))*position.xy*r; tief = -v.z; q = vec3(art.z*7., art.y*5., s); gl_Position = tief > 1500. ? vec4(2., 2., 2., 1.) : projectionMatrix*v; }`,
      fragmentShader: `uniform sampler2D rausch; uniform vec3 farbe, nebel; uniform vec2 weit; uniform float dicht; varying vec2 ecke; varying vec3 q; varying float a, tief;
        void main(){ float r = length(ecke); if (r > 1.) discard; float n = texture2D(rausch, ecke*.09 + q.xy + q.z*.006).r*.6 + texture2D(rausch, ecke*.23 - q.yx + q.z*.01).r*.4; float al = (1. - smoothstep(.1, 1., r + (n - .5)*.7))*smoothstep(0., .05, a)*pow(1. - a, 1.25)*dicht*smoothstep(1., 5., tief)*(1. - smoothstep(900., 1500., tief));
          gl_FragColor = vec4(mix(farbe*(.9 + .25*(ecke.y*.4 + n - .5)), nebel, smoothstep(weit.x, weit.y, tief)), al);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` });
    const r = Welt.rauch = new THREE.Mesh(g, m); r.frustumCulled = false; r.renderOrder = 3; r.userData.keinBild = true; szene.add(r); }
  // Schneeflocken
  { const n = handy ? 1500 : 3500, p = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) p[i] = R() * 60 - 30; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); Welt.flocken = new THREE.Points(g, new THREE.PointsMaterial({ color: '#fff', size: .13, transparent: true, depthWrite: false, map: tex(leinwand(32, 32, c => { const g = c.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, '#fff'); g.addColorStop(.5, 'rgba(255,255,255,.8)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 32, 32); })) })); Welt.flocken.frustumCulled = false; Welt.flocken.visible = false; szene.add(Welt.flocken); }
  Welt.stimmung = {
    tag: { oben: '#336fb6', unten: '#cddde6', sonne: [.6, .6, .42], sf: '#ffeacb', si: 3.9, hf: '#c6d9f2', hb: '#a39a7e', hi: 1.85, gl: '#ffeec4', n: 0, ex: .86, fern: [0, 2700] },
    abend: { oben: '#4a5f94', unten: '#f3b98a', sonne: [-.86, .24, .3], sf: '#ffba82', si: 2.9, hf: '#bdb2cc', hb: '#94806c', hi: 1.8, gl: '#ffb469', n: .55, ex: 1.02, fern: [0, 2500] },
    nacht: { oben: '#0a1735', unten: '#263a63', sonne: [.4, .6, -.5], sf: '#9db6ea', si: .6, hf: '#5670ad', hb: '#1c2438', hi: 1.3, gl: '#8fa3cc', n: 1, rand: '#86a8d6', ex: 1, fern: [100, 4200] } };
  // Nebel (nach Marcs Foto vom 26.12.2026): heller Dunst, kein Himmelsblau, weiches Licht ohne harte Schatten
  Welt.nebel = { tag: ['#c3ccd2', '#d9d9d3', '#f1ede4'], abend: ['#8f8c9c', '#d3b9a6', '#ffcfa2'], nacht: ['#0c111d', '#232b3a', '#9db6ea'] };
  Welt.setzeStimmung = (k, schnee, nebel) => { Welt.jetzt = k; const s = Welt.stimmung[k], u = Welt.himmel.material.uniforms; u.oben.value.set(s.oben); u.unten.value.set(s.unten); if (schnee && k === 'tag') { u.oben.value.set('#8fa9c4'); u.unten.value.set('#dfe6ec'); } u.sonne.value.set(...s.sonne).normalize(); u.glanz.value.set(s.gl).multiplyScalar(k === 'nacht' ? .35 : schnee ? .4 : 1); u.sterne.value = k === 'nacht' ? 1 : 0; u.wolke.value = k === 'nacht' ? .25 : 1; Welt.sonne.color.set(s.sf); Welt.sonne.intensity = s.si * (schnee ? .72 : 1); Welt.halb.color.set(s.hf); Welt.halb.groundColor.set(s.hb); Welt.halb.intensity = s.hi; szene.fog.color.copy(u.unten.value); [szene.fog.near, szene.fog.far] = s.fern; Welt.fern = nebel ? 0 : s.fern[1]; { const r = Welt.rauch.material.uniforms; r.farbe.value.set({ tag: '#e4e8ec', abend: '#c9a795', nacht: '#3b4864' }[k]); r.dicht.value = { tag: .95, abend: .85, nacht: .8 }[k]; r.nebel.value = szene.fog.color; r.weit.value.set(s.fern[0], Math.max(2500, s.fern[1])); } if (Welt.ren) Welt.ren.toneMappingExposure = s.ex; Welt.mLicht.emissiveIntensity = s.n * .95; Welt.mLampe.color.set(s.n ? '#ffe2ae' : '#d9dcdc'); Welt.mSchein.opacity = s.n > .9 ? .7 : s.n ? .3 : 0; Welt.hof.material.opacity = s.n > .9 ? .8 : .5; Welt.schein.visible = Welt.hof.visible = s.n > 0; u.rand.value.set(s.rand || '#000'); Welt.uniform.uSchnee.value = schnee ? 1 : 0; Welt.flocken.visible = !!schnee; Welt.zeitart = k; if (nebel) { const [o, un, so] = Welt.nebel[k]; u.oben.value.set(o); u.unten.value.set(un); u.glanz.value.multiplyScalar(.22); u.rand.value.multiplyScalar(.15); u.sterne.value = 0; u.wolke.value = k === 'nacht' ? 0 : .35; Welt.sonne.color.set(so); Welt.sonne.intensity *= .34; Welt.halb.intensity *= 1.22; szene.fog.color.copy(u.unten.value); szene.fog.near = 25; szene.fog.far = schnee ? 1250 : 1400; } };
  // Schatten der fahrenden Fahrzeuge (29.12.2026): Die Schattenkarte wird nur jedes 2. bis 3. Bild neu berechnet, sonst wird es zu langsam. Der Schatten eines Fahrzeugs hinkte dadurch nach und sprang.
  // Darum wird sie ohne die Fahrzeuge (Welt.laeufer) gerechnet und als map.ruhe gemerkt. In jedem Bild wird sie zurückkopiert und nur das Fahrzeug dazugezeichnet
  Welt.laeufer = [];
  Welt.schattenlauf = (ren, szene) => { const sm = ren.shadowMap, o = sm.render, gl = ren.getContext(); if (!ren.capabilities.isWebGL2) return; const fb = t => ren.properties.get(t).__webglFramebuffer;
    sm.render = (lichter, sz, kam) => { if (sz.overrideMaterial) return; /* Hilfsbild (Schoen.hoehenbild, etwa alle 18 m): Fahrzeug ist dabei ausgeblendet, sonst fehlt sein Schatten ein Bild lang und es blitzt */
      const L = Welt.laeufer.filter(g => g?.visible), s = Welt.sonne; if (sz !== szene || !L.length || !lichter.includes(s)) return o.call(sm, lichter, sz, kam);
      let k = s.shadow.map; const neu = sm.needsUpdate || !k?.ruhe; if (neu) { sm.needsUpdate = true; for (const g of L) g.visible = false; o.call(sm, lichter, sz, kam); for (const g of L) g.visible = true; k = s.shadow.map; if (!k) return; }
      if (!k.ruhe) { const r = k.ruhe = new THREE.WebGLRenderTarget(k.width, k.height, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), a = [ren.getRenderTarget(), ren.getActiveCubeFace(), ren.getActiveMipmapLevel()]; k.addEventListener('dispose', () => r.dispose()); ren.setRenderTarget(r); ren.setRenderTarget(...a); }
      if (neu) k.ort = [s.matrixWorld.clone(), s.target.matrixWorld.clone()]; else { s.matrixWorld.copy(k.ort[0]); s.target.matrixWorld.copy(k.ort[1]); }
      const wo = L.map(g => g.matrixWorld.elements.map(v => v.toFixed(3)).join()).join(); if (!neu && k.wo === wo) return; k.wo = wo;
      const leeren = ren.clear; let erst = true;
      ren.clear = () => { if (erst) { erst = false; const [von, nach] = neu ? [k, k.ruhe] : [k.ruhe, k]; gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fb(von)); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fb(nach)); gl.blitFramebuffer(0, 0, k.width, k.height, 0, 0, k.width, k.height, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, fb(k)); } };
      try { for (const g of L) { sm.needsUpdate = true; o.call(sm, [s], g, kam); } } finally { ren.clear = leeren; sm.needsUpdate = false; } }; };
  Welt.lichtBei = (x, y, z, r) => { const d = Welt.himmel.material.uniforms.sonne.value, s = Welt.sonne, c = s.shadow.camera; if (c.right !== r) { c.left = c.bottom = -r; c.right = c.top = r; c.near = 1; c.far = r * 6 + 300; c.updateProjectionMatrix(); s.shadow.normalBias = r / 500 + .04; } const t = 2 * r / s.shadow.mapSize.x; /* auf ganze Schattenpunkte einrasten, gemessen quer zur Sonne, sonst wandern die Kanten beim Fahren */ const e = d.clone().normalize(), q = new THREE.Vector3(e.z, 0, -e.x).normalize(), h = e.clone().cross(q), p = new THREE.Vector3(x, y, z), a = p.dot(q), b = p.dot(h); p.addScaledVector(q, Math.round(a / t) * t - a).addScaledVector(h, Math.round(b / t) * t - b); ({ x, y, z } = p); s.target.position.set(x, y, z); s.position.set(x + d.x * r * 3, y + d.y * r * 3, z + d.z * r * 3); };
};

// Gürtel um die genaue Karte (29.12.2026): Hügel, Wald, Straßen und Nachbarorte bis etwa 1 km hinter die Windräder. Nur zum Anschauen.
// Daten: umland.json und umland.jpg (werkzeug/umland.cjs). Wird erst nach dem Dorf geladen; klappt das nicht, bleibt das grobe Umland
const Umland = {
  da: false,
  platz(i, j) { const D = this.D, a = Math.sin(i * 127.1 + j * 311.7) * 43758.5453, b = Math.sin(i * 269.5 + j * 183.3) * 43758.5453; return [D.x + (i + .12 + .76 * (a - Math.floor(a))) * D.bz, D.z + (j + .12 + .76 * (b - Math.floor(b))) * D.bz]; },
  // Höhe genau auf den gezeichneten Dreiecken; null außerhalb
  hoehe(x, z) {
    const { X, Z, H, D } = this, n = D.nx; if (x < X[0] || z < Z[0] || x >= X[n - 1] || z >= Z[D.nz - 1]) return null; let i = Math.min(n - 2, Math.floor((x - D.x) / D.c)), j = Math.min(D.nz - 2, Math.floor((z - D.z) / D.c)); if (x < X[i]) i--; else if (x >= X[i + 1]) i++; if (z < Z[j]) j--; else if (z >= Z[j + 1]) j++;
    const u = (x - X[i]) / (X[i + 1] - X[i]), v = (z - Z[j]) / (Z[j + 1] - Z[j]), a = H[j * n + i], b = H[j * n + i + 1], c = H[(j + 1) * n + i], d = H[(j + 1) * n + i + 1]; return u + v < 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
  },
  async lade(szene, dorf, handy) {
    try { const [a, b] = await Promise.all([fetch('umland.json').then(r => { if (!r.ok) throw 0; return r.json(); }), new Promise((ja, nein) => { const b = new Image(); b.onload = () => ja(b); b.onerror = nein; b.src = handy ? 'umland-klein.jpg' : 'umland.jpg'; })]); this.D = a; this.bild = b; } catch { return; }
    const D = this.D, { hx, hz } = dorf, n = D.nx, m = D.nz, warte = () => new Promise(r => setTimeout(r, 0)), g0 = this.gruppe = new THREE.Group(), netz = (g, mat) => { const o = new THREE.Mesh(g, mat); o.matrixAutoUpdate = false; g0.add(o); return o; };
    const rast = (k, a, h) => Array.from({ length: k }, (_, i) => { const x = a + i * D.c; return Math.abs(Math.abs(x) - h) < D.c / 2 ? Math.sign(x) * h : x; }); this.X = rast(n, D.x, hx); this.Z = rast(m, D.z, hz); const { X, Z } = this;
    let w = 0; const H = this.H = Float32Array.from(D.h, v => (w += v) / 10); D.h = null; const drinnen = (x, z) => Math.abs(x) <= hx && Math.abs(z) <= hz;
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) if (drinnen(X[i], Z[j])) H[j * n + i] = Welt.hoehe(X[i], Z[j]); // Rand des Dorfs: dieselbe Höhe
    const tx = new THREE.Texture(this.bild); tx.colorSpace = THREE.SRGBColorSpace; tx.flipY = false; tx.anisotropy = 8; tx.needsUpdate = true; const mat = stoff({ map: tx }, 1), T = 34;
    for (let tj = 0; tj < m - 1; tj += T) for (let ti = 0; ti < n - 1; ti += T) { const b = Math.min(T, n - 1 - ti), h = Math.min(T, m - 1 - tj), p = [], q = [], u = [], ix = [];
      for (let j = tj; j <= tj + h; j++) for (let i = ti; i <= ti + b; i++) { const at = (a, c) => H[klemm(c, 0, m - 1) * n + klemm(a, 0, n - 1)], x = at(i - 1, j) - at(i + 1, j), z = at(i, j - 1) - at(i, j + 1), l = Math.hypot(x, 2 * D.c, z); p.push(X[i], H[j * n + i], Z[j]); q.push(x / l, 2 * D.c / l, z / l); u.push((X[i] - X[0]) / (X[n - 1] - X[0]), (Z[j] - Z[0]) / (Z[m - 1] - Z[0])); }
      for (let j = 0; j < h; j++) for (let i = 0; i < b; i++) { if (drinnen(X[ti + i], Z[tj + j]) && drinnen(X[ti + i + 1], Z[tj + j + 1])) continue; const a = j * (b + 1) + i, c = a + b + 1; ix.push(a, c, a + 1, a + 1, c, c + 1); }
      if (!ix.length) continue; const g = new THREE.BufferGeometry(); for (const [k, l, s] of [['position', p, 3], ['normal', q, 3], ['uv', u, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(l, s)); g.setIndex(ix); netz(g, mat); }
    await warte();
    // Straßen als Bänder auf dem Gelände
    { const N = new Netz(), f = F('#74777a'); N.art = 5; const h = (x, z) => (this.hoehe(x, z) ?? 0) + .18;
      for (const [b, ...q] of D.str) { let l = null; const p = []; for (let i = 0; i < q.length - 2; i += 2) { const L = Math.hypot(q[i + 2] - q[i], q[i + 3] - q[i + 1]), k = Math.max(1, Math.ceil(L / 9)); for (let t = i ? 1 : 0; t <= k; t++) p.push([q[i] + (q[i + 2] - q[i]) * t / k, q[i + 1] + (q[i + 3] - q[i + 1]) * t / k]); }
        p.forEach(([x, z], i) => { const a = p[Math.max(0, i - 1)], c = p[Math.min(p.length - 1, i + 1)], L = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, nx = -(c[1] - a[1]) / L * b / 2, nz = (c[0] - a[0]) / L * b / 2, r = [[x + nx, 0, z + nz], [x - nx, 0, z - nz]]; const y = Math.max(h(x, z), h(r[0][0], r[0][2]), h(r[1][0], r[1][2])); r.forEach(e => e[1] = y); if (l) N.viereck(l[0], r[0], r[1], l[1], f); l = r; }); }
      netz(N.geo(), stoff({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }, 2)); }
    // Häuser der Nachbarorte: einfache Körper mit Satteldach
    { const N = new Netz(), R = zufall(5), wand = ['#e8e2d3', '#ddd6c6', '#f0ece2', '#d9c9a8', '#cfc7b8'].map(F), rot = F('#8a4a37'), grau = F('#5d5f63');
      for (const [x, z, w, lu, lv, h, c] of D.haus) { const y = Math.min(...ecken(x, z, w, lu, lv).map(e => this.hoehe(...e) ?? 1e9)), y1 = this.hoehe(x, z) + h * .62, fi = y1 + Math.min(h * .55, lv * .85), f = F(c), d = (f.r > f.b * 1.35 ? rot : grau).clone().lerp(f, .55), a = wand[R() * 5 | 0]; N.art = 2; N.quader(x, z, w, lu, lv, y - 1, y1, a, false); const p = (u, v, q) => { const e = lage(x, z, w, u, v); return [e[0], q, e[1]]; }, L = lu + .4, V = lv + .5, s = y1 - .3; N.art = 2; N.dreieck(p(lu, -lv, y1), p(lu, 0, fi - .1), p(lu, lv, y1), a); N.dreieck(p(-lu, lv, y1), p(-lu, 0, fi - .1), p(-lu, -lv, y1), a); N.art = 1; N.viereck(p(-L, V, s), p(L, V, s), p(L, 0, fi), p(-L, 0, fi), d); N.viereck(p(L, -V, s), p(-L, -V, s), p(-L, 0, fi), p(L, 0, fi), d); }
      netz(N.geo(), stoff({ vertexColors: true, side: THREE.DoubleSide })); }
    // Kante zum Dorf schließen
    { const N = new Netz(), f = F('#5f6f45'), k = (a, b) => { const y = q => Welt.hoehe(...q), o = q => Math.max(y(q), this.hoehe(q[0] * 1.0002, q[1] * 1.0002) ?? 0); N.viereck([a[0], y(a) - 8, a[1]], [b[0], y(b) - 8, b[1]], [b[0], o(b), b[1]], [a[0], o(a), a[1]], f); }, c = dorf.cell; for (let x = -hx; x < hx; x += c) for (const z of [-hz, hz]) k([x, z], [x + c, z]); for (let z = -hz; z < hz; z += c) for (const x of [-hx, hx]) k([x, z], [x, z + c]); netz(N.geo(), stoff({ vertexColors: true, side: THREE.DoubleSide })); }
    await warte();
    // Wald: je Baum ein Bild (Schoen.baumbilder). Am Handy jeder zweite Baum, dafür breiter. Bäume auf den Bauplätzen der Windräder stehen nur, solange das Windrad aus ist
    { const q = 40, kach = new Map(), o = new THREE.Object3D(), R = zufall(23), O = Windkraft.ORTE; this.platzbaeume = []; let zahl = 0;
      for (let j = 0; j < D.bnz; j++) for (let i = 0; i < D.bnx; i++) { const c = D.baum.charCodeAt(j * D.bnx + i); if (c === 46 || handy && (i + j) % 2) continue; const [x, z] = this.platz(i, j), art = c > 96 ? 1 : 0; let k = Math.floor(i / q) + ',' + Math.floor(j / q); O.forEach(([a, b], w) => { const e = D.wind[w]; if (Math.hypot(x - a, z - b) < 48 || strecke(x, z, a, b, e[0], e[1])[0] < 9) k = 'w' + w; }); k += ',' + art; if (!kach.has(k)) kach.set(k, []); kach.get(k).push([x, z, Math.max(3, (c - (art ? 97 : 65)) * 1.5 - .7 + R() * 1.4)]); zahl++; }
      this.zahl = zahl; this.waelder = []; const farben = [0, 1].map(a => Welt.alleBaeume.filter((b, i) => b.art === a && i % 5 === 0).map(b => b.f)); // dieselben Farben wie die Bäume im Dorf
      for (const [k, l] of kach) { const art = +k.slice(-1), t = new THREE.InstancedMesh(Schoen.baumgeo[art], Schoen.baumstoff, l.length); let sx = 0, sz = 0, sy = 0; for (let i = l.length - 1; i > 0; i--) { const j = R() * (i + 1) | 0; [l[i], l[j]] = [l[j], l[i]]; }
        l.forEach(([x, z, h], i) => { const y = this.hoehe(x, z) ?? 0, hs = h / (art ? 12.6 : 10.7), b = Math.min(hs * 1.35, .3 + hs * (art ? .8 : .85)) * (.9 + R() * .25) * (handy ? 1.3 : 1); sx += x; sz += z; sy += y; o.position.set(x, y - .4, z); o.scale.set(b, hs, b); o.updateMatrix(); t.setMatrixAt(i, o.matrix); t.setColorAt(i, farben[art][R() * farben[art].length | 0]); });
        t.boundingSphere = new THREE.Sphere(new THREE.Vector3(sx / l.length, sy / l.length, sz / l.length), 0); for (const [x, z] of l) t.boundingSphere.radius = Math.max(t.boundingSphere.radius, Math.hypot(x - sx / l.length, z - sz / l.length) + 70); t.userData.keinBild = true; g0.add(t); if (k[0] === 'w') (this.platzbaeume[+k[1]] ||= []).push(t); else this.waelder.push(t); } }
    await warte();
    // Grobes Umland unter dem Gürtel absenken und an seine Farben angleichen
    { const p = Welt.fernNetz.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); if (x > X[0] + 1 && x < X[n - 1] - 1 && z > Z[0] + 1 && z < Z[m - 1] - 1) p.setY(i, p.getY(i) - 70); } p.needsUpdate = true; Welt.schuerze.visible = false; }
    szene.add(g0); this.da = true; Windkraft.umland();
  },
  // Wald im Dunst nicht zeichnen, in der Ferne nur einen Teil der Bäume (die Reihenfolge ist gemischt)
  sicht(p, weit) { if (this.da) for (const t of this.waelder) { const d = t.boundingSphere.center.distanceTo(p) - t.boundingSphere.radius; t.visible = d < weit; t.count = Math.ceil(t.instanceMatrix.count * klemm(1.25 - d / 2400, .4, 1)); } }
};
