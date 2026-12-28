// Absperrung der Rennstrecke: Pylonen vor allen Straßen, die nicht zur Strecke gehören, und außen in den Kurven,
// rot-weiße Pfeiltafeln in den Kurven, Abbiegepfeile auf der Straße vor der Kurve und der Pfeil oben im Bild.
// Pylonen und Tafeln fallen um, wenn man dagegen fährt (kostet etwas Tempo), und stehen beim nächsten Start wieder.
'use strict';
const Absperrung = {
  dinge: [],

  // Stelle auf der Rundstrecke, auch vor dem Start und nach dem Ziel
  bei(s, l) { return Rennen.ort(s, ((l % s.L) + s.L) % s.L); },
  // Kurven: l = Meter auf der Strecke, dreh = Winkel (links positiv), w = Richtung davor. Knicke unter etwa 30 Grad zählen nicht
  kurven(s) {
    if (s.kurven) return s.kurven; const dw = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a)), ri = (a, b) => Math.atan2(b.x - a.x, b.z - a.z), r = [];
    for (let l = 0; l < s.L; l++) { const a = this.bei(s, l - 9), m = this.bei(s, l), b = this.bei(s, l + 9), d = dw(ri(a, m), ri(m, b)); if (Math.abs(d) < .5) continue; const v = r.at(-1); if (v && l - v.bis < 8 && Math.sign(d) === Math.sign(v.d)) { v.bis = l; if (Math.abs(d) > Math.abs(v.d)) { v.d = d; v.l = l; } } else r.push({ l, bis: l, d }); }
    if (r.length > 1 && r[0].l + s.L - r.at(-1).l < 12) r.pop(); // Start und Ziel sind dieselbe Kurve
    return s.kurven = r.map(k => { const w = ri(this.bei(s, k.l - 16), this.bei(s, k.l - 5)); return { l: k.l, w, dreh: dw(w, ri(this.bei(s, k.l + 5), this.bei(s, k.l + 16))) || k.d }; }).map((k, i) => Math.sign(k.dreh) === Math.sign(r[i].d) ? k : { ...k, dreh: r[i].d });
  },
  // Nächste Kurve und wie weit sie weg ist
  naechste(s, l) { l %= s.L; let b = null; for (const k of this.kurven(s)) { const m = k.l - l < -2 ? k.l - l + s.L : k.l - l; if (!b || m < b.m) b = { m, k }; } return b; },

  // Wo überall Pylonen und Tafeln stehen (einmal je Strecke gerechnet)
  plane(s) {
    if (s.absperrung) return s.absperrung; const ab = (x, z) => Rennen.suche(s, x, z, 0, s.L)[0], pyl = [], taf = [], frei = (x, z) => !Welt.imHaus(x, z), setz = (x, z) => { if (frei(x, z) && ab(x, z) > 2.4 && !pyl.some(p => Math.hypot(p[0] - x, p[1] - z) < .8)) pyl.push([x, z]); };
    const kante = (a, b) => a.x + ',' + a.z + '>' + b.x + ',' + b.z, da = new Set(), reihen = []; for (let i = 1; i < s.knoten.length; i++) { da.add(kante(s.knoten[i - 1], s.knoten[i])); da.add(kante(s.knoten[i], s.knoten[i - 1])); }
    for (const n of new Set(s.knoten)) for (const [q0] of n.e) {
      if (da.has(kante(n, q0))) continue; let a = n, b = q0, weit = 0, ort = null;
      while (!ort && weit < 40) { const L = Math.hypot(b.x - a.x, b.z - a.z) || .01, ux = (b.x - a.x) / L, uz = (b.z - a.z) / L; for (let t = 0; t <= L && weit + t < 40; t += .5) if (ab(a.x + ux * t, a.z + uz * t) >= 6.5) { ort = [a.x + ux * t, a.z + uz * t, ux, uz]; break; } if (ort) break; weit += L; let best = null; for (const [c] of b.e) if (c !== a && !da.has(kante(b, c))) { const l = Math.hypot(c.x - b.x, c.z - b.z) || .01, g = ((c.x - b.x) * ux + (c.z - b.z) * uz) / l; if (!best || g > best[0]) best = [g, c]; } if (!best) break; a = b; b = best[1]; }
      if (!ort || reihen.some(r => Math.hypot(r[0] - ort[0], r[1] - ort[1]) < 2)) continue; reihen.push(ort); const br = (Welt.weg(ort[0], ort[1])?.s.b || 3) + .8, z = Math.max(2, Math.round(br / 1.15)); for (let i = 0; i <= z; i++) { const v = (i / z - .5) * br; setz(ort[0] - ort[3] * v, ort[1] + ort[2] * v); }
    }
    for (const k of this.kurven(s)) {
      const aus = -Math.sign(k.dreh); for (let l = k.l - 13; l <= k.l + 13; l += 2.2) { const o = this.bei(s, l), v = ((Welt.weg(o.x, o.z)?.s.b || 5) / 2 + .5) * aus, x = o.x + Math.cos(o.w) * v, z = o.z - Math.sin(o.w) * v; if (!Welt.stoss(x, z, .3)) setz(x, z); }
      // Tafel geradeaus hinter der Kurve, sonst etwas weiter außen
      const c = this.bei(s, k.l); let da = null; for (const min of [7.6, 5.5, 4, 3.2]) for (const wi of [0, .35, .7]) for (let d = 4; d < 15 && !da; d += .5) { const r = k.w + wi * aus, x = c.x + Math.sin(r) * d, z = c.z + Math.cos(r) * d, e = ab(x, z), qx = Math.cos(k.w) * 1.5, qz = -Math.sin(k.w) * 1.5; if (e >= min && e < min + 4 && [-1, 0, 1].every(i => !Welt.stoss(x + qx * i, z + qz * i, .35) && !Welt.nass(x + qx * i, z + qz * i) && ab(x + qx * i, z + qz * i) > Math.min(3.2, min - .2))) da = [x, z, k.w + Math.PI, k.dreh > 0 ? 1 : 0]; } if (da && !taf.some(t => Math.hypot(t[0] - da[0], t[1] - da[1]) < 3)) taf.push(da);
    }
    return s.absperrung = { pyl, taf, reihen: reihen.length };
  },

  fuege(teile) { const g = new THREE.BufferGeometry(); for (const [n, k] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]]) if (teile[0].attributes[n]) { const l = []; for (const t of teile) l.push(...t.attributes[n].array); g.setAttribute(n, new THREE.Float32BufferAttribute(l, k)); } return g; },
  pylon() {
    const or = new THREE.Color('#f2550f'), we = new THREE.Color('#fbfaf5'), du = new THREE.Color('#2a2b2c'), T = [], teil = (g, f) => { g = g.toNonIndexed(); const n = g.attributes.position.count, c = []; for (let i = 0; i < n; i++) c.push(f.r, f.g, f.b); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); T.push(g); };
    teil(new THREE.BoxGeometry(.46, .05, .46).translate(0, .025, 0), du); const r = y => .17 - (y - .05) / .75 * .135; for (const [a, b, f] of [[.05, .27, or], [.27, .42, we], [.42, .54, or], [.54, .66, we], [.66, .8, or]]) teil(new THREE.CylinderGeometry(r(b), r(a), b - a, 12, 1, b < .8).translate(0, (a + b) / 2, 0), f); return this.fuege(T);
  },
  tafel() {
    const T = [], bl = new THREE.BoxGeometry(3.2, .8, .05).translate(0, 1.2, 0), u = bl.attributes.uv; for (let i = 0; i < u.count; i++) if (i < 16 || i > 19) u.setXY(i, .001, .01); T.push(bl.toNonIndexed()); // nur die Vorderseite trägt das Bild, der Rest den grauen Rand
    for (const q of [-1.2, 1.2]) { const p = new THREE.BoxGeometry(.08, 1.9, .06).translate(q, .65, -.06), v = p.attributes.uv; for (let i = 0; i < v.count; i++) v.setXY(i, .001, .01); T.push(p.toNonIndexed()); } return this.fuege(T);
  },
  tafelbild(links) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 128; const k = c.getContext('2d'); k.fillStyle = '#8b8f92'; k.fillRect(0, 0, 512, 128); k.fillStyle = '#fbfaf5'; k.fillRect(6, 4, 500, 120); k.beginPath(); k.rect(6, 4, 500, 120); k.clip(); if (links) { k.translate(512, 0); k.scale(-1, 1); } k.fillStyle = '#d3171c';
    for (let i = -1; i < 5; i++) { const x = i * 118 + 22; k.beginPath(); k.moveTo(x, 0); k.lineTo(x + 58, 0); k.lineTo(x + 112, 64); k.lineTo(x + 58, 128); k.lineTo(x, 128); k.lineTo(x + 54, 64); k.closePath(); k.fill(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
  },

  // Aufstellen, dazu die Abbiegepfeile auf der Straße. Alles hängt in der Gruppe g, die Rennen.abbau wieder wegräumt
  baue(s, g) {
    const { pyl, taf } = this.plane(s), mal = (geo, mat, n) => { const m = new THREE.InstancedMesh(geo, mat, Math.max(1, n)); m.count = n; m.castShadow = true; m.frustumCulled = false; g.add(m); return m; }; this.dinge = [];
    const mp = mal(this.pylon(), new THREE.MeshLambertMaterial({ vertexColors: true }), pyl.length); pyl.forEach(([x, z], i) => this.dinge.push({ m: mp, i, x, z, w: i * 1.7, tafel: false }));
    for (const li of [0, 1]) { const t = taf.filter(q => q[3] === li), bild = this.tafelbild(li), m = mal(this.tafel(), new THREE.MeshLambertMaterial({ map: bild, emissive: '#ffffff', emissiveMap: bild, emissiveIntensity: .28 }), t.length); t.forEach(([x, z, w], i) => this.dinge.push({ m, i, x, z, w, tafel: true })); }
    for (const o of this.dinge) { o.y = Welt.fahrHoehe(o.x, o.z); o.kipp = 0; o.ri = 0; o.um = false; this.stelle(o); }
    const p = []; for (const l0 of this.pfeile(s)) { const { l, dreh } = l0, o = this.bei(s, l), v = this.bei(s, l + 3), w = Math.atan2(v.x - o.x, v.z - o.z), sx = Math.sin(w), sz = Math.cos(w), pt = ([a, b]) => { a *= 2; const x = o.x + sx * a + sz * b, z = o.z + sz * a - sx * b; return [x, Welt.fahrHoehe(x, z) + .1, z]; }, k = klemm(dreh, -1.57, 1.57), ca = Math.cos(k), sa = Math.sin(k), dr = (a, b) => [a * ca - b * sa, a * sa + b * ca], drei = (...e) => { for (const q of e) p.push(...pt(q)); }, vier = (a, b, c, d) => drei(a, b, c, a, c, d); // Schaft, dann Arm und Spitze in Richtung der Kurve
      vier([-4, -.24], [-2, -.24], [-2, .24], [-4, .24]); vier([-2, -.24], [.24, -.24], [.24, .24], [-2, .24]); vier(dr(0, -.24), dr(1, -.24), dr(1, .24), dr(0, .24)); drei(dr(1, -.75), dr(2.1, 0), dr(1, .75)); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide, transparent: true, opacity: .92, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })));
  },
  // Abbiegepfeile 60 und 32 Meter vor jeder Kurve, aber nicht vor der Kurve davor
  pfeile(s) { const K = this.kurven(s), r = []; for (const k of K) for (const v of [60, 32]) if (!K.some(q => { const m = ((k.l - q.l) % s.L + s.L) % s.L; return q !== k && m < v + 8; })) r.push({ l: k.l - v, dreh: k.dreh }); return r; },
  stelle(o) { const h = this.h ||= { m: new THREE.Matrix4(), q: new THREE.Quaternion(), r: new THREE.Quaternion(), a: new THREE.Vector3(), p: new THREE.Vector3(), e: new THREE.Vector3(1, 1, 1), o: new THREE.Vector3(0, 1, 0) }; h.q.setFromAxisAngle(h.a.set(Math.cos(o.ri), 0, -Math.sin(o.ri)), o.kipp).multiply(h.r.setFromAxisAngle(h.o, o.w)); h.p.set(o.x, o.y + Math.sin(o.kipp) * (o.tafel ? .08 : .15), o.z); o.m.setMatrixAt(o.i, h.m.compose(h.p, h.q, h.e)); o.m.instanceMatrix.needsUpdate = true; },

  // Gokart f gegen Pylonen und Tafeln
  treffe(f) {
    if (Math.abs(f.v) < .5) return; for (const o of this.dinge) { if (o.um) continue; const dx = o.x - f.x, dz = o.z - f.z; if (Math.abs(dx) > 2.6 || Math.abs(dz) > 2.6) continue; if (o.tafel ? Math.abs(dx * Math.cos(o.w) - dz * Math.sin(o.w)) > 2.2 || Math.abs(dx * Math.sin(o.w) + dz * Math.cos(o.w)) > .8 : dx * dx + dz * dz > .72) continue;
      const vor = Math.sign(f.v), seite = o.tafel ? 0 : klemm((dx * Math.cos(f.w) - dz * Math.sin(f.w)) * .9, -.8, .8), v = Math.abs(f.v); o.um = true; o.ri = f.w + (vor < 0 ? Math.PI : 0) + seite * vor; o.t = 0; o.v = o.tafel ? v * .35 : v * .75 + 1; o.vy = o.tafel ? .5 : 1.2 + v * .12; f.v *= o.tafel ? .6 : .93; Rennen.u.piep(o.tafel ? 95 : 150, .07); }
  },
  bewege(dt) { for (const o of this.dinge) { if (!o.um || o.t > 4) continue; o.t += dt; const x = o.x + Math.sin(o.ri) * o.v * dt, z = o.z + Math.cos(o.ri) * o.v * dt; if (Welt.imHaus(x, z)) o.v = 0; else { o.x = x; o.z = z; } const b = Welt.fahrHoehe(o.x, o.z); o.vy -= 9.8 * dt; o.y += o.vy * dt; if (o.y <= b) { o.y = b; o.vy = o.vy < -1.5 ? -o.vy * .3 : 0; o.v *= Math.exp(-dt * 5); } o.kipp = Math.min(Math.PI / 2, o.kipp + dt * (o.tafel ? 4 : 7)); this.stelle(o); } },

  // Pfeil oben im Bild, etwa viereinhalb Sekunden vor der Kurve
  anzeige(f) {
    const e = Rennen.$('r-a' + f.nr), n = Rennen.t >= 0 && f.zeit === null && this.naechste(Rennen.s, f.l), an = !!n && n.m < Math.max(45, Math.abs(f.v) * 4.5) && f.l + n.m < Rennen.L - 3; if (e.hidden === an) e.hidden = !an; if (!an) return;
    if (f.pfeil !== n.k) { f.pfeil = n.k; e.querySelector('.dreh').setAttribute('transform', 'rotate(' + Math.round(-n.k.dreh * 180 / Math.PI) + ')'); } const t = n.m < 8 ? 'jetzt' : Math.round(n.m / 10) * 10 + ' m', b = e.lastElementChild; if (b.textContent !== tx(t)) b.textContent = tx(t); e.classList.toggle('nah', n.m < 25);
  }
};
