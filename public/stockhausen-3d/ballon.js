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
    const R = 8.5, ym = 15.8, a0 = 38 * Math.PI / 180, kegel = 7.6, bogen = R * (Math.PI / 2 + a0), L = kegel + bogen, N = 72, B = 24, grob = matchMedia('(pointer:coarse)').matches, K = grob ? 1 : 2, pkt = [];
    for (let i = 0; i <= N; i++) { const s = L * i / N; if (s < kegel) { const k = kegel - s; pkt.push(new THREE.Vector2(R * Math.cos(a0) - Math.sin(a0) * k, ym - R * Math.sin(a0) - Math.cos(a0) * k)); } else { const a = -a0 + (s - kegel) / R; pkt.push(new THREE.Vector2(Math.max(.001, R * Math.cos(a)), ym + R * Math.sin(a))); } }
    const geo = new THREE.LatheGeometry(pkt, B * 8), p = geo.attributes.position, uv = geo.attributes.uv; for (let i = 0; i < p.count; i++) { const k = .955 + .034 * Math.sqrt(Math.abs(Math.sin(uv.getX(i) * B * Math.PI))) + .011 * Math.sqrt(Math.abs(Math.sin(uv.getY(i) * 13 * Math.PI))); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } geo.computeVertexNormals();
    const bild = leinwand(2048 * K, 1024 * K, c => { c.scale(K, K); const b = 2048, h = 1024, w = b / B; for (let i = 0; i < B; i++) { c.fillStyle = i % 2 ? '#c8321f' : '#ffcc00'; c.fillRect(i * w, 0, w + 1, h); } c.fillStyle = '#c8321f'; c.fillRect(0, 0, b, 70); c.fillRect(0, h - 90, b, 90);
      const o = h / 2 - 105, u = h / 2 + 85; c.fillStyle = '#fffdf7'; c.fillRect(0, o, b, u - o); c.fillStyle = '#16181a'; c.fillRect(0, o - 10, b, 10); c.fillRect(0, u, b, 10);
      c.font = '700 128px "Barlow Semi Condensed","Arial Narrow",Arial,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; for (const k of [1, 3, 5]) c.fillText('Stockhausen', b * k / 6, (o + u) / 2 + 6, b / 3 - 70);
      c.fillStyle = 'rgba(0,0,0,.16)'; for (let i = 0; i < B; i++) c.fillRect(i * w - 1, 0, 3, h); for (let y = 40; y < h; y += 78) c.fillRect(0, y, b, 1.5); });
    const t = new THREE.CanvasTexture(bild); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; for (const o of [geo]) { const n = o.attributes.normal, M = B * 8 + 1; for (let r = 0; r <= N; r++) { const a = r, e = (M - 1) * (N + 1) + r; const v = new THREE.Vector3(n.getX(a) + n.getX(e), n.getY(a) + n.getY(e), n.getZ(a) + n.getZ(e)).normalize(); n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(e, v.x, v.y, v.z); } } this.stoff = new THREE.MeshLambertMaterial({ map: t, side: THREE.DoubleSide, emissive: '#ffb765', emissiveMap: t, emissiveIntensity: 0 }); this.huelle = netz(geo, this.stoff);
    { const s = new THREE.MeshLambertMaterial({ color: '#a32818', side: THREE.DoubleSide }), r0 = pkt[0].x, q = netz(new THREE.CylinderGeometry(r0 * .99, r0 * .82, 1.15, 48, 3, true, .5, TAU - 1), s, 0, pkt[0].y - .55, 0); this.schuerze = q; const F = Figuren, k = F.add(g, new THREE.TorusGeometry(r0 * .985, .03, 10, 60), F.stoff('#33302c'), 0, pkt[0].y, 0); k.rotation.x = Math.PI / 2; const o = F.add(g, new THREE.TorusGeometry(.42, .05, 10, 40), F.stoff('#c3c9ce', 110), 0, ym + R * .965, 0); o.rotation.x = Math.PI / 2; } // Windschutz an der Öffnung, Ringe
    // Korb: Weidengeflecht mit abgerundeten Ecken, Lederrand, Gestell mit Brenner, Seile zur Hülle, Gasflaschen
    const flecht = leinwand(256, 256, c => { c.fillStyle = '#5a3a1c'; c.fillRect(0, 0, 256, 256); for (let y = 0; y < 16; y++) for (let x = 0; x < 8; x++) { const vorn = (x + y) % 2, v = c.createLinearGradient(0, y * 16, 0, y * 16 + 16); v.addColorStop(0, vorn ? '#d2a566' : '#94683a'); v.addColorStop(.45, vorn ? '#bd8d50' : '#865c30'); v.addColorStop(1, '#5f3f20'); c.fillStyle = v; c.beginPath(); c.roundRect ? c.roundRect(x * 32 + 1, y * 16 + 1, 30, 14, 6) : c.rect(x * 32 + 1, y * 16 + 1, 30, 14); c.fill(); } }), ft = new THREE.CanvasTexture(flecht); ft.colorSpace = THREE.SRGBColorSpace; ft.wrapS = ft.wrapT = THREE.RepeatWrapping; ft.anisotropy = 8; ft.repeat.set(9, 1.6);
    const F = Figuren, weide = new THREE.MeshLambertMaterial({ map: ft, side: THREE.DoubleSide }), leder = F.stoff('#4b2d1a', 25), silber = F.stoff('#b8bec4', 100), seil = F.stoff('#33302c'), fest = F.gruppe(g), umriss = (bx, bz, r) => { const s = new THREE.Shape(), w = bx - r, l = bz - r, P = Math.PI; s.absarc(w, l, r, 0, P / 2); s.absarc(-w, l, r, P / 2, P); s.absarc(-w, -l, r, P, P * 1.5); s.absarc(w, -l, r, P * 1.5, P * 2); s.closePath(); return s.getSpacedPoints(80); };
    const wand = (bx, bz, y0, y1) => { const u = umriss(bx, bz, .16), p = [], q = [], ix = []; let l = 0; const ganz = u.reduce((s, a, i) => s + (i ? a.distanceTo(u[i - 1]) : 0), 0); u.forEach((a, i) => { if (i) l += a.distanceTo(u[i - 1]); const e = 1 - .05; p.push(a.x * e, y0, a.y * e, a.x, y1, a.y); q.push(l / ganz, 0, l / ganz, 1); if (i) { const k = i * 2; ix.push(k - 2, k - 1, k, k - 1, k + 1, k); } }); const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); o.setAttribute('uv', new THREE.Float32BufferAttribute(q, 2)); o.setIndex(ix); o.computeVertexNormals(); return netz(o, weide); };
    const reif = (bx, bz, r, y, m) => { const c = new THREE.CatmullRomCurve3(umriss(bx, bz, .16).slice(0, -1).map(a => new THREE.Vector3(a.x, y, a.y)), true); F.add(fest, new THREE.TubeGeometry(c, 96, r, 10, true), m); };
    wand(.86, .71, .06, 1.1); wand(.82, .67, .06, 1.1); reif(.845, .695, .052, 1.11, leder); reif(.825, .68, .04, .07, leder); for (const y of [.4, .75]) reif(.862 - (1.1 - y) * .04, .712 - (1.1 - y) * .035, .012, y, seil); { const b = new THREE.ExtrudeGeometry(new THREE.Shape(umriss(.8, .65, .16)), { depth: .06, bevelEnabled: false }); b.rotateX(Math.PI / 2); F.add(fest, b, F.stoff('#7a5530'), 0, .1, 0); }
    for (const x of [-1, 1]) for (const z of [-1, 1]) { F.stab(fest, leder, [x * .77, 1.05, z * .62], [x * .5, 2.45, z * .5], .034, .028); for (const y of [.18, .5, .8]) F.kugel(fest, silber, x * (.755 + y * .035), 1.1 - y, z * (.625 + y * .03), .016, .016, .016, 10); F.stab(fest, seil, [x * .5, 2.45, z * .5], [x * 1.45, 4.75, z * 1.45], .012); for (const [a, b] of [[.5, 2], [2, .5]]) F.stab(fest, seil, [x * .5, 2.45, z * .5], [x * a, 5, z * b], .009); F.stab(fest, silber, [x * .5, 2.4, z * .5], [x * .5, 2.52, z * .5], .034); }
    for (const [x, z] of [[.6, .44], [-.6, -.44], [.6, -.44]]) { F.stab(fest, silber, [x, .1, z], [x, .72, z], .125, .125, 26); F.kugel(fest, silber, x, .72, z, .125, .07, .125, 24); F.stab(fest, F.stoff('#c8321f', 90), [x, .78, z], [x, .85, z], .035); F.schlauch(fest, seil, [[x, .84, z, .012], [x * .95, 1.3, z * 1.1, .012], [x * .82, 2.3, z * 1.1, .012], [x * .3, 2.42, z * .3, .012]], 8, 6); for (const y of [.3, .58]) { const r = F.add(fest, new THREE.TorusGeometry(.127, .008, 8, 30), leder, x, y, z); r.rotation.x = Math.PI / 2; } }
    for (const s of [-1, 1]) { F.stab(fest, silber, [-.5, 2.45, s * .5], [.5, 2.45, s * .5], .025); F.stab(fest, silber, [s * .5, 2.45, -.5], [s * .5, 2.45, .5], .025); F.stab(fest, silber, [s * .16, 2.42, -.5], [s * .16, 2.42, .5], .018); F.stab(fest, silber, [s * .16, 2.38, 0], [s * .16, 2.5, 0], .06, .1, 24); const d = F.add(fest, new THREE.CylinderGeometry(.145, .125, .2, 28, 1, true), new THREE.MeshPhongMaterial({ color: '#b8bec4', shininess: 100, side: THREE.DoubleSide }), s * .16, 2.62, 0); for (let i = 0; i < 4; i++) { const r = F.add(fest, new THREE.TorusGeometry(.108, .009, 8, 30), F.stoff('#a8763a', 90), s * .16, 2.56 + i * .034, 0); r.rotation.x = Math.PI / 2; } F.schlauch(fest, F.stoff('#c8321f', 90), [[s * .16, 2.4, .04, .009], [s * .16, 2.33, .14, .009], [s * .1, 2.3, .2, .011]], 10); }
    { const t = F.gruppe(fest, 0, 1.17, .69); F.huelle(t, F.stoff('#23272b'), [[-.03, .2, .11], [.03, .2, .11]], 5); for (const s of [-1, 1]) F.stab(t, F.stoff('#f4f1ea'), [s * .05, .01, -.032], [s * .05, .01, -.026], .038, .038, 24); } // Höhenmesser
    for (let k = 0; k < 14; k++) { const a = k / 14 * TAU; F.stab(fest, seil, [.95 + Math.cos(a) * .001, .82 - Math.sin(a) * .13, Math.cos(a) * .13], [.95, .82 - Math.sin(a + TAU / 14) * .13, Math.cos(a + TAU / 14) * .13], .018, .018, 8); } // Seilrolle außen am Korb
    Gokart.fasse(fest);
    const glut = (f, o) => new THREE.MeshBasicMaterial({ color: f, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), zunge = (r, h) => new THREE.LatheGeometry([[.35, 0], [.8, .08], [1, .22], [.92, .4], [.66, .62], [.34, .82], [.01, 1]].map(q => new THREE.Vector2(q[0] * r, q[1] * h)), 20); this.flamme = new THREE.Group(); this.flamme.position.y = 2.66; g.add(this.flamme); for (const s of [-1, 1]) for (const [r, h, f, o] of [[.25, 2.6, '#ff6a14', .4], [.17, 1.9, '#ffb03a', .55], [.09, 1.1, '#fff0c0', .85], [.11, .45, '#4d8dff', .6]]) netz(zunge(r, h), glut(f, o), s * .16, 0, 0, this.flamme).castShadow = false;
    // zwei Mitfahrende, nur von außen zu sehen: eine Person hält sich am Rand fest, die andere winkt
    this.leute = new THREE.Group(); g.add(this.leute); const S = c => F.stoff(c), V = F.V, mit = (x, z, w, o) => { const m = F.mensch({ haut: S('#d9a27e'), schuh: S('#33383e'), hose: S('#39424e'), ...o }); m.g.position.set(x, .1, z); m.g.rotation.y = w; this.leute.add(m.g); m.arme.forEach(a => F.armZu(a, V(a.q * .21, .2, .4), V(a.q * .7, -.6, -.1))); return m; };
    mit(-.3, .22, 0, { jacke: S('#c8321f'), haar: S('#5a3d2a'), hut: S('#ffcc00'), kopf: 'kappe' }); this.alt = [...this.leute.children]; this.winker = mit(.3, 0, Math.PI / 2, { jacke: S('#2f5f8c'), haar: S('#8a5a2c'), kopf: 'haar' });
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
  // Realistische Mitfahrende: die Figur des Spielers hält sich am Rand fest, eine Frau winkt
  fahrgaeste(t) {
    const dt = Math.min(.1, t - (this.tg || t)), V = Figuren.V, [ma, fr] = this.gaeste ||= [{}, {}]; this.tg = t;
    const m = Leute.sorge(ma, 'mensch-12', this.leute, dt), f = Leute.sorge(fr, 'mensch-3', this.leute, dt);
    if (m) { this.alt[0].visible = false; m.g.position.set(-.4, .1, .27); Leute.haltung(m, [['steht', t, 1]]); Leute.drehe(m, 1, new THREE.Euler(.1, 0, 0)); Leute.raum(m); Leute.blick(m, .35 * Math.sin(t * .23), .12); Leute.raum(m); for (const s of [1, -1]) Leute.greife(m, s, V(s * .2, 1.03, .425), V(-s, 0, 0), V(0, -.5, 1), V(s * .7, -.6, -.3)); }
    if (f) { this.winker.g.visible = false; f.g.position.set(.38, .1, -.05); f.g.rotation.y = Math.PI / 2; const c = f.clip.winkt, u = t % 9, l = c.n * c.s, w = klemm(Math.min(u, l - u) * 2.5, 0, 1); Leute.haltung(f, [['steht', t, 1 - w], ['winkt', Math.min(u, l), w]]); }
  },
  zeichne(jetzt) {
    const t = jetzt / 1000, w = this.unten ? 0 : .012; this.g.position.set(this.x, this.y, this.z); this.g.rotation.set(Math.sin(t * .7) * w, this.w, Math.cos(t * .55) * w); this.huelle.rotation.y = this.dreh - this.w; /* Korb dreht mit der Fahrtrichtung, dann steht kein Pfosten im Blick */ const f = this.feuer; this.flamme.visible = f > .05; this.flamme.scale.set(.8 + .2 * f, f * (.9 + .14 * Math.sin(t * 41) + .08 * Math.sin(t * 67)), .8 + .2 * f);
    const k = Welt.zeitart; this.stoff.emissiveIntensity = k === 'nacht' ? .12 + f * (.95 + .08 * Math.sin(t * 37)) : k === 'abend' ? .05 + f * .4 : f * .1; this.leute.visible = !this.innen; if (!this.innen) this.fahrgaeste(t); if (!this.innen) Figuren.armZu(this.winker.arme[0], Figuren.V(-.34 + .1 * Math.sin(t * 5), .9, .12), Figuren.V(-1, -.3, 0));
  },
  kamera(kp, kz) {
    const w = this.w + this.blick, sx = Math.sin(w), sz = Math.cos(w);
    if (this.innen) { const n = klemm(this.hoch - .3, -1.35, 1.35), c = Math.cos(n), beug = .05 + klemm(-n - .3, 0, .6) * .85; kp.set(this.x + sx * beug, this.y + 1.72, this.z + sz * beug); // beim Hinunterschauen über den Rand beugen
      kz.set(kp.x + sx * c * 20, kp.y + Math.sin(n) * 20, kp.z + sz * c * 20); }
    else { const n = klemm(.2 - this.hoch, -.35, 1.4), c = Math.cos(n); kz.set(this.x, this.y + 11, this.z); kp.set(this.x - sx * c * this.d, kz.y + Math.sin(n) * this.d, this.z - sz * c * this.d); kp.y = Math.max(kp.y, Welt.hoehe(kp.x, kp.z) + 2, Welt.imHaus(kp.x, kp.z) ? Welt.hoehe(kp.x, kp.z) + 14 : 0); }
  }
};
