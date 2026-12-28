// Heißluftballon: Modell, Rundfahrt vom Sportplatz ums Dorf, selbst fahren, Blick aus dem Korb oder von außen.
// y ist immer die Höhe des Korbbodens über dem Meer. Gesteuert wird aus fahrt.js.
'use strict';
const Ballon = {
  // Runde gegen den Uhrzeigersinn, der Blick geht dabei zur Dorfmitte: x, z, Höhe über dem Boden
  WEG: [[531, 14, 0], [530, 8, 24], [505, -55, 46], [410, -200, 60], [240, -345, 66], [40, -425, 66], [-170, -350, 62], [-285, -170, 58], [-235, 20, 62], [-70, 150, 58], [130, 175, 54], [300, 135, 54], [440, 110, 46], [520, 50, 26], [531, 18, 5], [531, 14, 0]],
  MITTE: [95, -140], TEMPO: 7,
  baue(szene, D) {
    const g = this.g = new THREE.Group(), mt = c => new THREE.MeshLambertMaterial({ color: c }); g.visible = false; szene.add(g); this.D = D;
    const netz = (geo, m, x = 0, y = 0, z = 0, e = g) => { const n = new THREE.Mesh(geo, m); n.position.set(x, y, z); n.castShadow = true; e.add(n); return n; }, quader = (b, h, l, m, x, y, z, e) => netz(new THREE.BoxGeometry(b, h, l), m, x, y, z, e);
    const stab = (a, b, r, m) => { const p = new THREE.Vector3(...a), q = new THREE.Vector3(...b), n = netz(new THREE.CylinderGeometry(r, r, p.distanceTo(q), 6), m); n.position.copy(p).add(q).multiplyScalar(.5); n.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.sub(p).normalize()); return n; };
    // Hülle: oben Kugel, unten Kegel bis zur Öffnung, Punkte in gleichem Abstand, damit die Schrift nicht verzerrt
    const R = 8.5, ym = 15.8, a0 = 38 * Math.PI / 180, kegel = 7.6, bogen = R * (Math.PI / 2 + a0), L = kegel + bogen, N = 44, B = 24, pkt = [];
    for (let i = 0; i <= N; i++) { const s = L * i / N; if (s < kegel) { const k = kegel - s; pkt.push(new THREE.Vector2(R * Math.cos(a0) - Math.sin(a0) * k, ym - R * Math.sin(a0) - Math.cos(a0) * k)); } else { const a = -a0 + (s - kegel) / R; pkt.push(new THREE.Vector2(Math.max(.001, R * Math.cos(a)), ym + R * Math.sin(a))); } }
    const geo = new THREE.LatheGeometry(pkt, B * 4), p = geo.attributes.position, uv = geo.attributes.uv; for (let i = 0; i < p.count; i++) { const k = .965 + .035 * Math.abs(Math.sin(uv.getX(i) * B * Math.PI)); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } geo.computeVertexNormals();
    const bild = leinwand(2048, 1024, (c, b, h) => { const w = b / B; for (let i = 0; i < B; i++) { c.fillStyle = i % 2 ? '#c8321f' : '#ffcc00'; c.fillRect(i * w, 0, w + 1, h); } c.fillStyle = '#c8321f'; c.fillRect(0, 0, b, 70); c.fillRect(0, h - 90, b, 90);
      const o = h / 2 - 105, u = h / 2 + 85; c.fillStyle = '#fffdf7'; c.fillRect(0, o, b, u - o); c.fillStyle = '#16181a'; c.fillRect(0, o - 10, b, 10); c.fillRect(0, u, b, 10);
      c.font = '700 128px "Barlow Semi Condensed","Arial Narrow",Arial,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; for (const k of [1, 3, 5]) c.fillText('Stockhausen', b * k / 6, (o + u) / 2 + 6, b / 3 - 70);
      c.fillStyle = 'rgba(0,0,0,.16)'; for (let i = 0; i < B; i++) c.fillRect(i * w - 1, 0, 3, h); for (let y = 40; y < h; y += 78) c.fillRect(0, y, b, 1.5); });
    const t = new THREE.CanvasTexture(bild); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; this.stoff = new THREE.MeshLambertMaterial({ map: t, side: THREE.DoubleSide, emissive: '#ffb765', emissiveMap: t, emissiveIntensity: 0 }); this.huelle = netz(geo, this.stoff);
    // Korb: Weidengeflecht, Lederrand, Gestell mit Brenner, Seile zur Hülle
    const flecht = leinwand(128, 128, c => { c.fillStyle = '#6e4a26'; c.fillRect(0, 0, 128, 128); for (let y = 0; y < 16; y++) for (let x = 0; x < 8; x++) { c.fillStyle = (x + y) % 2 ? '#b98a4e' : '#a27439'; c.fillRect(x * 16 + 1, y * 8 + 1, 14, 6); } }), ft = new THREE.CanvasTexture(flecht); ft.colorSpace = THREE.SRGBColorSpace; ft.wrapS = ft.wrapT = THREE.RepeatWrapping; ft.repeat.set(2, 1.5);
    const weide = new THREE.MeshLambertMaterial({ map: ft }), leder = mt('#4b2d1a'), silber = mt('#b8bec4'), seil = mt('#33302c'); quader(1.7, .1, 1.4, leder, 0, .05, 0); for (const s of [-1, 1]) { quader(1.7, 1, .07, weide, 0, .58, s * .68); quader(.07, 1, 1.3, weide, s * .82, .58, 0); quader(1.8, .09, .13, leder, 0, 1.1, s * .68); quader(.13, .09, 1.4, leder, s * .82, 1.1, 0); }
    for (const x of [-1, 1]) for (const z of [-1, 1]) { stab([x * .8, 1.1, z * .66], [x * .5, 2.45, z * .5], .03, leder); stab([x * .5, 2.45, z * .5], [x * 1.45, 4.75, z * 1.45], .012, seil); stab([x * .5, 2.45, z * .5], [x * .5, 5, z * 2], .009, seil); }
    for (const s of [-1, 1]) { stab([-.5, 2.45, s * .5], [.5, 2.45, s * .5], .025, silber); stab([s * .5, 2.45, -.5], [s * .5, 2.45, .5], .025, silber); stab([s * .16, 2.42, -.5], [s * .16, 2.42, .5], .018, silber); netz(new THREE.CylinderGeometry(.13, .1, .34, 14), silber, s * .16, 2.55, 0); }
    const glut = (f, o) => new THREE.MeshBasicMaterial({ color: f, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }); this.flamme = new THREE.Group(); this.flamme.position.y = 2.7; g.add(this.flamme); for (const s of [-1, 1]) for (const [r, h, f, o] of [[.24, 2.5, '#ff7a1c', .55], [.13, 1.6, '#ffd98a', .9]]) netz(new THREE.ConeGeometry(r, h, 12, 1, true).translate(0, h / 2, 0), glut(f, o), s * .16, 0, 0, this.flamme).castShadow = false;
    // zwei Mitfahrende, nur von außen zu sehen
    this.leute = new THREE.Group(); g.add(this.leute); for (const [x, z, f, k] of [[-.35, .2, '#c8321f', '#ffcc00'], [.35, -.12, '#2f5f8c', '#5a3d2a']]) { netz(new THREE.CylinderGeometry(.19, .16, .62, 12), mt(f), x, 1.08, z, this.leute); netz(new THREE.SphereGeometry(.12, 14, 10), mt('#d9a27e'), x, 1.54, z, this.leute); netz(new THREE.SphereGeometry(.128, 14, 8, 0, TAU, 0, Math.PI / 2), mt(k), x, 1.57, z, this.leute); }
    const v = new THREE.CatmullRomCurve3(this.WEG.map(([x, z, h]) => new THREE.Vector3(x, h, z)), false, 'centripetal'); v.arcLengthDivisions = 1500; this.kurve = v; this.lang = v.getLength();
  },
  // Höhenraster aus Bäumen und Häusern: darüber muss der Ballon bleiben
  raster() {
    const D = this.D, Z = 6, nx = Math.ceil(2 * D.hx / Z), nz = Math.ceil(2 * D.hz / Z), r = new Float32Array(nx * nz).fill(-1e4), setz = (x, z, y) => { const i = Math.floor((x + D.hx) / Z), j = Math.floor((z + D.hz) / Z); if (i >= 0 && j >= 0 && i < nx && j < nz) r[j * nx + i] = Math.max(r[j * nx + i], y); };
    for (let i = 0; i < D.baeume.length; i += 4) { const x = D.baeume[i] / 10, z = D.baeume[i + 1] / 10, h = D.baeume[i + 3] / 10; if (h > 2.5) setz(x, z, Welt.hoehe(x, z) + h); }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = (i + .5) * Z - D.hx, z = (j + .5) * Z - D.hz; if (Welt.imHaus(x, z)) setz(x, z, Welt.hoehe(x, z) + 13); }
    if (Welt.turm) { const [x, y, z] = Welt.turm; for (const a of [-5, 0, 5]) for (const b of [-5, 0, 5]) setz(x + a, z + b, y + 16); }
    this.r = { r, nx, nz, Z };
  },
  // tiefste erlaubte Höhe: Korb über allem im Umkreis von 4 m, Hülle über allem im Umkreis von 10 m
  grund(x, z) {
    const { r, nx, nz, Z } = this.r, D = this.D; let y = Welt.hoehe(x, z); const i0 = Math.floor((x + D.hx) / Z), j0 = Math.floor((z + D.hz) / Z);
    for (let j = Math.max(0, j0 - 2); j <= Math.min(nz - 1, j0 + 2); j++) for (let i = Math.max(0, i0 - 2); i <= Math.min(nx - 1, i0 + 2); i++) { const t = r[j * nx + i]; if (t < 0) continue; const d = Math.hypot((i + .5) * Z - D.hx - x, (j + .5) * Z - D.hz - z); if (d < 5) y = Math.max(y, t + 1.5); else if (d < 11) y = Math.max(y, t - 5); } return y;
  },
  start() { if (!this.r) this.raster(); const [x, z] = this.WEG[0]; Object.assign(this, { x, z, y: Welt.hoehe(x, z), gs: Welt.hoehe(x, z), s: 0, v: 0, vy: 0, w: Math.atan2(this.MITTE[0] - x, this.MITTE[1] - z), blick: 0, hoch: 0, d: innerWidth < innerHeight ? 50 : 40, innen: false, gewaehlt: false, auto: true, unten: true, zeit: 0, feuer: 0, an: false, dreh: Math.atan2(x - this.MITTE[0], z - this.MITTE[1]) - TAU / 6 - .25 }); this.g.visible = true; },
  ende() { this.g.visible = false; this.an = false; this.feuer = 0; },
  uebernehmen() { if (!this.auto) return false; this.auto = false; this.w += this.blick; this.blick = 0; return true; },
  // e: vor (−1..1), lenk (−1..1, links positiv), hoch, runter; gibt bei Landung 'gelandet' zurück
  fahre(dt, e) {
    this.zeit += dt; const alt = this.unten; let meldung;
    if (this.auto) {
      if (this.zeit > 2.5) { const rest = this.lang - this.s, soll = Math.min(this.TEMPO, 1 + this.s * .06, .5 + rest * .055); this.v += (soll - this.v) * Math.min(1, dt); }
      const vor = this.kurve.getPointAt(Math.min(1, (this.s + 14) / this.lang)), eng = this.grund(vor.x, vor.z) > this.y + 1 && this.s > 40 && this.s < this.lang - 60; if (!eng) this.s = Math.min(this.lang, this.s + this.v * dt);
      const q = this.kurve.getPointAt(this.s / this.lang); this.gs += (Welt.hoehe(q.x, q.z) - this.gs) * Math.min(1, dt * .35); this.x = q.x; this.z = q.z;
      const ziel = eng ? this.y + 9 : this.gs + Math.max(0, q.y), vy = klemm((ziel - this.y) * .6, -2.6, 3); this.vy += (vy - this.vy) * Math.min(1, dt * 1.5);
      const w = Math.atan2(this.MITTE[0] - this.x, this.MITTE[1] - this.z); this.w += Math.atan2(Math.sin(w - this.w), Math.cos(w - this.w)) * Math.min(1, dt * .5);
      this.an = !this.fertig() && (this.zeit < 6 && this.zeit > .8 || this.vy > 1.2 || this.s < this.lang - 60 && this.zeit % 13 < 2);
      if (this.zeit > 11 && !this.gewaehlt) { this.gewaehlt = true; this.innen = true; meldung = 'korb'; }
      if (this.fertig() && this.y - Welt.hoehe(this.x, this.z) < .4) { this.auto = false; this.w += this.blick; this.blick = 0; this.v = this.vy = 0; meldung = 'gelandet'; }
    } else {
      this.an = !!e.hoch; const vz = e.hoch ? 3.4 : e.runter ? -2.8 : 0; this.vy += (vz - this.vy) * Math.min(1, dt * 1.3); this.w += e.lenk * dt * .7;
      let soll = this.unten ? 0 : Math.max(-3, e.vor * 9); const r = Math.sign(this.v || soll) * 12, sx = Math.sin(this.w), sz = Math.cos(this.w); if (Math.abs(soll) + Math.abs(this.v) > .2 && this.grund(this.x + sx * r, this.z + sz * r) > this.y + .5) { soll = 0; this.v *= Math.max(0, 1 - dt * 2.5); this.vy = Math.max(this.vy, 3); this.an = true; } // Hindernis voraus: bremsen und steigen
      this.v += (soll - this.v) * Math.min(1, dt * .8); this.x = klemm(this.x + sx * this.v * dt, -this.D.hx + 60, this.D.hx - 60); this.z = klemm(this.z + sz * this.v * dt, -this.D.hz + 60, this.D.hz - 60);
      this.y = Math.min(this.y, Welt.hoehe(this.x, this.z) + 400);
    }
    this.y += this.vy * dt; const boden = Welt.hoehe(this.x, this.z), g = this.grund(this.x, this.z); if (this.y < g) { this.y = g - this.y > .5 ? this.y + Math.min(g - this.y, dt * 5) : g; if (this.vy < 0) this.vy = 0; } this.y = Math.max(this.y, boden);
    this.h = this.y - boden; this.unten = this.h < .4; if (this.unten) { this.v = this.auto ? this.v : 0; if (!alt && !this.auto) meldung = 'gelandet'; } this.feuer += ((this.an ? 1 : 0) - this.feuer) * Math.min(1, dt * 9); this.dreh += dt * (this.unten ? 0 : .02); return meldung;
  },
  fertig() { return this.s >= this.lang - .5; },
  zeichne(jetzt) {
    const t = jetzt / 1000, w = this.unten ? 0 : .012; this.g.position.set(this.x, this.y, this.z); this.g.rotation.set(Math.sin(t * .7) * w, this.w, Math.cos(t * .55) * w); this.huelle.rotation.y = this.dreh - this.w; /* Korb dreht mit der Fahrtrichtung, dann steht kein Pfosten im Blick */ const f = this.feuer; this.flamme.visible = f > .05; this.flamme.scale.set(.8 + .2 * f, f * (.9 + .14 * Math.sin(t * 41) + .08 * Math.sin(t * 67)), .8 + .2 * f);
    const k = Welt.zeitart; this.stoff.emissiveIntensity = k === 'nacht' ? .12 + f * (.95 + .08 * Math.sin(t * 37)) : k === 'abend' ? .05 + f * .4 : f * .1; this.leute.visible = !this.innen;
  },
  kamera(kp, kz) {
    const w = this.w + this.blick, sx = Math.sin(w), sz = Math.cos(w);
    if (this.innen) { const n = klemm(this.hoch - .3, -1.35, 1.35), c = Math.cos(n), beug = .05 + klemm(-n - .3, 0, .6) * .85; kp.set(this.x + sx * beug, this.y + 1.72, this.z + sz * beug); // beim Hinunterschauen über den Rand beugen
      kz.set(kp.x + sx * c * 20, kp.y + Math.sin(n) * 20, kp.z + sz * c * 20); }
    else { const n = klemm(.2 - this.hoch, -.35, 1.4), c = Math.cos(n); kz.set(this.x, this.y + 11, this.z); kp.set(this.x - sx * c * this.d, kz.y + Math.sin(n) * this.d, this.z - sz * c * this.d); kp.y = Math.max(kp.y, Welt.hoehe(kp.x, kp.z) + 2, Welt.imHaus(kp.x, kp.z) ? Welt.hoehe(kp.x, kp.z) + 14 : 0); }
  }
};
