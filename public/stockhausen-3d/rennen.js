// Rennen mit Gokart oder Quad über ein bis drei Runden. Am Rechner zu zweit: geteilter Bildschirm, links W A S D, rechts Pfeiltasten.
// Allein auf Zeit am Rechner (beide Tastensätze) und am Handy (Knopf links), die Bestzeit wird gemerkt.
// Dabei fährt die eigene beste Fahrt als durchsichtiger Geist mit.
// Gestartet und je Bild aufgerufen wird es aus fahrt.js (modus 'rennen').
'use strict';
// Reifenspuren und Qualm, wenn das Quad rutscht. Feste Vorräte, die ältesten Stücke werden überschrieben
const Spuren = {
  N: 500, Q: 36,
  baue(szene) {
    const m = this.g = new THREE.Group(), s = this.striche = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#101113', transparent: true, opacity: .42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), this.N); s.frustumCulled = false; m.add(s);
    const c = document.createElement('canvas'); c.width = c.height = 64; const k = c.getContext('2d'), v = k.createRadialGradient(32, 32, 2, 32, 32, 31); v.addColorStop(0, '#fff'); v.addColorStop(.5, '#ffffff88'); v.addColorStop(1, '#fff0'); k.fillStyle = v; k.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c);
    this.qualm = Array.from({ length: this.Q }, () => { const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, opacity: 0 })); p.visible = false; m.add(p); return p; }); szene.add(m); this.leere();
  },
  leere() { if (!this.g) return; const M = new THREE.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < this.N; i++) this.striche.setMatrixAt(i, M); this.striche.instanceMatrix.needsUpdate = true; this.i = this.j = 0; for (const p of this.qualm) { p.visible = false; p.t = 9; } },
  // f rutscht: von jedem Rad ein Strich vom letzten zum jetzigen Punkt, dazu ab und zu ein Wölkchen (Straße hell, Feldweg staubig)
  ziehe(f, dt) {
    if (!f.rutscht) { f.spur = null; return; } const sx = Math.sin(f.w), sz = Math.cos(f.w), neu = Quad.RAD.map(r => r.map(q => q * Quad.S)).map(([x, z]) => [f.x + sz * x + sx * z, f.z - sx * x + sz * z]);
    if (f.spur && Math.hypot(neu[0][0] - f.spur[0][0], neu[0][1] - f.spur[0][1]) < .28) return; const o = new THREE.Object3D(); o.rotation.order = 'YXZ';
    if (f.spur) neu.forEach(([x, z], i) => { const [a, b] = f.spur[i], l = Math.hypot(x - a, z - b); if (l > 3 || !f.fest) return; const y0 = Welt.fahrHoehe(a, b), y1 = Welt.fahrHoehe(x, z); o.position.set((a + x) / 2, (y0 + y1) / 2 + .035, (b + z) / 2); o.rotation.set(-Math.atan2(y1 - y0, l), Math.atan2(x - a, z - b), 0); o.scale.set(.17, 1, l); o.updateMatrix(); this.striche.setMatrixAt(this.i, o.matrix); this.i = (this.i + 1) % this.N; this.striche.instanceMatrix.needsUpdate = true; });
    f.spur = neu; f.wolke = (f.wolke || 0) + 1; if (f.wolke % 2) return; const [x, z] = neu[f.wolke / 2 % 2], p = this.qualm[this.j]; this.j = (this.j + 1) % this.Q; p.t = 0; p.visible = true; p.y0 = Welt.fahrHoehe(x, z); p.position.set(x, p.y0 + .3, z); p.material.color.set(f.fest ? '#d9dcdf' : '#b39a72'); p.grad = f.fest ? .34 : .5;
  },
  bewege(dt) { if (!this.g) return; for (const p of this.qualm) { if (!p.visible) continue; p.t += dt; const u = p.t / 1.1; if (u >= 1) { p.visible = false; continue; } const g = .6 + 1.9 * u; p.scale.setScalar(g); p.position.y = p.y0 + g * .42 + u * .35; p.material.opacity = p.grad * (1 - u); } }
};
const Rennen = {
  // Eckpunkte der Strecken (x, z); dazwischen gilt der kürzeste Weg im Straßennetz
  STRECKEN: {
    kurz: { name: 'Kurze Strecke', minuten: 2, punkte: [[30, -221], [88, -151], [291, 80], [312, -112], [360, -110], [350, -238], [173, -269], [86, -264], [33, -234], [30, -221]] },
    lang: { name: 'Lange Strecke', minuten: 6, punkte: [[30, -221], [88, -151], [95, -86], [46, -74], [19, 37], [3, 215], [-33, 239], [-49, 288], [49, 306], [58, 279], [55, 251], [54, 228], [74, 216], [74, 182], [84, 103], [118, 18], [158, 42], [123, 144], [120, 304], [112, 377], [260, 385], [422, 389], [391, 345], [320, 344], [302, 260], [310, 232], [234, 134], [258, 97], [281, 116], [375, 235], [401, 202], [418, 125], [348, 108], [291, 98], [291, 80], [312, -112], [360, -110], [350, -238], [528, -249], [673, -243], [654, -323], [314, -314], [184, -292], [173, -269], [86, -264], [33, -234], [30, -221]] }
  },
  TASTEN: [{ vor: 'KeyW', rueck: 'KeyS', links: 'KeyA', rechts: 'KeyD', neu: ['KeyR'] }, { vor: 'ArrowUp', rueck: 'ArrowDown', links: 'ArrowLeft', rechts: 'ArrowRight', neu: ['Enter', 'NumpadEnter'] }],
  FARBEN: ['#c8321f', '#1d5fb8', '#8fd0f5'], NEU: ['R', 'Eingabetaste'],
  // Fahrzeug: 'kart' oder 'quad'. Bestzeiten, Geister und Top 100 des Quads laufen unter 'kurz-quad' und 'lang-quad', die alten Namen gehören dem Gokart
  art: 'kart', get key() { return this.mit(this.id); }, mit(id) { return id + (this.art === 'quad' ? '-quad' : ''); }, basis: k => k.replace('-quad', ''), artVon: k => k.endsWith('-quad') ? 'quad' : 'kart',
  laeuft: false, runden: 1, komma: Sprache.en ? '.' : ',',

  // u: Werkzeuge aus fahrt.js (szene, ren, kart, stoffe, lampe, tasten, stick, merke, route, nahe, grund, D, handy, piep, beginn, ende)
  init(u) {
    this.u = u; const $ = i => document.getElementById(i); this.$ = $;
    for (const s of Object.values(this.STRECKEN)) { const p = s.punkte.map(q => u.nahe(...q)), w = [p[0]]; for (let i = 1; i < p.length; i++) w.push(...u.route(p[i - 1], p[i]).slice(1)); s.knoten = w; s.weg = w.map(q => [q.x, q.z]); s.lang = [0]; for (let i = 1; i < w.length; i++) s.lang.push(s.lang[i - 1] + Math.hypot(w[i].x - w[i - 1].x, w[i].z - w[i - 1].z)); s.L = s.lang.at(-1); }
    for (const [id, s] of Object.entries(this.STRECKEN)) { const b = $('r-' + id); this.zeichneKarte(b.querySelector('canvas'), s); b.onclick = () => this.start(id); }
    document.body.classList.toggle('rechner', !u.handy); $('rennen').textContent = tx(u.handy ? 'Rennen auf Zeit' : 'Rennen'); $('r-akart').onclick = () => this.waehleArt('kart'); $('r-aquad').onclick = () => this.waehleArt('quad'); this.art = u.merke.lies('rennart', 'kart') === 'quad' ? 'quad' : 'kart';
    for (const r of [1, 2, 3]) $('r-r' + r).onclick = () => this.waehle(r); this.runden = u.merke.lies('runden', 1); $('r-allein').onclick = () => this.waehleSpieler(1); $('r-zweit').onclick = () => this.waehleSpieler(2); this.waehleSpieler(u.handy ? 1 : u.merke.lies('spieler', 1)); this.waehleArt(this.art); Bestenliste.init(u, $); $('r-gan').onclick = () => this.waehleGeist(true); $('r-gtop').onclick = () => this.waehleGeist('top'); $('r-gaus').onclick = () => this.waehleGeist(false); this.waehleGeist(u.merke.lies('geist', true)); $('r-neu').onclick = () => { if (this.laeuft && this.t >= 0 && this.fahrer[0].zeit === null) this.stelle(this.fahrer[0], this.fahrer[0].l, 0); };
    $('r-zu').onclick = () => $('rennwahl').hidden = true; $('r-ende').onclick = () => this.schauen ? this.zurueck() : u.ende(); $('s-zurueck').onclick = () => this.zurueck(); $('s-nochmal').onclick = () => this.schau(this.schauen); $('r-tempo').onclick = () => this.waehleTempo(this.schnell === 4 ? 1 : this.schnell * 2); $('r-raus').onclick = () => u.ende(); $('r-nochmal').onclick = () => this.start(this.id); $('r-andere').onclick = () => this.start(this.id === 'kurz' ? 'lang' : 'kurz');
  },

  waehleArt(a) { this.art = a; if (!this.vorher) this.u.merke.setz('rennart', a); this.$('r-akart').setAttribute('aria-pressed', a === 'kart'); this.$('r-aquad').setAttribute('aria-pressed', a === 'quad'); this.$('r-arttext').hidden = a !== 'quad'; this.$('r-arttext').textContent = tx('Das Quad rutscht weg, wenn du zu schnell in die Kurve fährst. Wer vorher bremst, ist schneller.'); this.waehleSpieler(this.n); },
  // 1 = allein auf Zeit (Handy und Rechner), 2 = zu zweit mit geteiltem Bildschirm (nur Rechner)
  waehleSpieler(n) { const { $, u } = this; this.n = n === 2 && !u.handy ? 2 : 1; if (!u.handy) u.merke.setz('spieler', this.n); const titel = tx((this.art === 'quad' ? 'Quad-Rennen ' : 'Gokart-Rennen ') + (this.n === 1 ? 'auf Zeit' : 'zu zweit')); $('r-titel').textContent = titel; $('rennwahl').setAttribute('aria-label', titel); $('r-allein').setAttribute('aria-pressed', this.n === 1); $('r-zweit').setAttribute('aria-pressed', this.n === 2); document.body.classList.toggle('allein', this.n === 1); this.waehle(this.runden); },
  waehle(r) { this.runden = [1, 2, 3].includes(r) ? r : 1; this.u.merke.setz('runden', this.runden); for (const q of [1, 2, 3]) this.$('r-r' + q).setAttribute('aria-pressed', q === this.runden); for (const [id, s] of Object.entries(this.STRECKEN)) { const z = this.n === 1 && this.u.merke.lies(this.schluessel(id), null); this.$('r-' + id).querySelector('small').textContent = tx((s.L * this.runden / 1000).toFixed(1).replace('.', this.komma) + ' km, etwa ' + s.minuten * this.runden + ' Minuten' + (z ? '. Bestzeit ' + this.zeitText(z) : '')); } },
  // true = eigene beste Fahrt, 'top' = Platz 1 der Bestenliste, false = ohne
  waehleGeist(an) { this.geistAn = an = an === 'top' && !Bestenliste.aktiv ? true : an; this.u.merke.setz('geist', an); for (const [k, w] of [['r-gan', true], ['r-gtop', 'top'], ['r-gaus', false]]) this.$(k).setAttribute('aria-pressed', an === w); this.$('r-geisttext').textContent = tx(an === 'top' ? 'Der Geist ist die beste Fahrt aus der Top 100. Sie wird von Google geladen.' : 'Der Geist ist deine bisher beste Fahrt. Er kommt, sobald du einmal im Ziel warst.'); },
  // Gegen Platz 1: Die Fahrt kommt oft erst nach dem Start an und steigt dann an der richtigen Stelle ein. Gibt es keine, fährt die eigene mit
  async holeGeist() { const lauf = this.lauf = {}, { key, runden, L } = this, g = await Bestenliste.geist(key, runden); if (this.lauf !== lauf || !this.laeuft) return; this.geist = this.passt(g, L) ? g : this.ladeGeist(); this.geistkart.neu = true; },

  // ---------- Geist: Aufnahme alle TAKT Sekunden mit x, z, Blickrichtung und Metern auf der Strecke (in Hundertsteln), am Ende der Zielpunkt ----------
  TAKT: .2,
  nimmAuf(f, bis) { const A = f.aufnahme, v = A.vor; for (; A.n * this.TAKT <= bis; A.n++) { const u = klemm((A.n * this.TAKT - v.t) / (bis - v.t || 1), 0, 1), dw = Math.atan2(Math.sin(f.w - v.w), Math.cos(f.w - v.w)); A.d.push(...[v.x + (f.x - v.x) * u, v.z + (f.z - v.z) * u, v.w + dw * u, v.l + (f.l - v.l) * u].map(q => Math.round(q * 100))); } A.vor = { t: bis, x: f.x, z: f.z, w: f.w, l: f.l }; },
  // Im Ziel: Aufnahme abschließen (f.fahrt), auch zu zweit, für die Top 100
  schliesse(f) { this.nimmAuf(f, f.zeit); const d = f.aufnahme.d; d.push(...[f.x, f.z, f.w, this.L].map(q => Math.round(q * 100))); f.fahrt = { zeit: f.zeit, L: Math.round(this.L), d }; },
  sichereGeist(f) { const alt = this.ladeGeist(); if (!alt || f.zeit < alt.zeit) this.u.merke.setz(this.geistSchluessel(), f.fahrt); },
  geistSchluessel() { return 'geist-' + this.key + '-' + this.runden; },
  // Eine Aufnahme gilt nur für genau diese Strecke. Wird die Strecke geändert, zählt sie nicht mehr
  ladeGeist() { return this.geistVon(this.key, this.runden); },
  geistVon(key, runden) { const g = this.u.merke.lies('geist-' + key + '-' + runden, null); return this.passt(g, this.STRECKEN[this.basis(key)].L * runden) ? g : null; },
  passt: (g, L) => !!g && g.L === Math.round(L) && g.zeit > 0 && Array.isArray(g.d) && g.d.length >= 8 && g.d.length % 4 === 0,
  // Wo die aufgenommene Fahrt G nach t Sekunden ist: x, z, Richtung w, Tempo v, Drehung je Sekunde dr, Meter l
  stand(G, t) {
    const { d } = G, letzte = d.length / 4 - 1, zeit = i => i === letzte ? G.zeit : i * this.TAKT; t = klemm(t, 0, G.zeit); const i = Math.min(letzte - 1, Math.floor(t / this.TAKT)), T = zeit(i + 1) - zeit(i) || 1, u = klemm((t - zeit(i)) / T, 0, 1), a = i * 4, w = k => (d[a + k] + (d[a + 4 + k] - d[a + k]) * u) / 100, dw = Math.atan2(Math.sin((d[a + 6] - d[a + 2]) / 100), Math.cos((d[a + 6] - d[a + 2]) / 100));
    return { x: w(0), z: w(1), w: d[a + 2] / 100 + dw * u, vx: (d[a + 4] - d[a]) / 100 / T, vz: (d[a + 5] - d[a + 1]) / 100 / T, v: Math.hypot(d[a + 4] - d[a], d[a + 5] - d[a + 1]) / 100 / T, dr: dw / T, l: w(3) };
  },
  zeigeGeist(dt) {
    const G = this.geist, K = this.geistkart; if (!K) return; K.g.visible = !!G && this.t < G.zeit + 1.5; if (!K.g.visible) return;
    const { x, z, w: r, v, vx, vz, dr } = this.stand(G, this.t), quad = this.art === 'quad', sx = Math.sin(r), sz = Math.cos(r), y = Welt.fahrHoehe(x, z), f = this.dabei[0]; K.y = K.neu || Math.abs(y - K.y) > 2 ? y : K.y + (y - K.y) * Math.min(1, dt * 16); K.neu = false;
    if (quad) { K.g.position.set(x, K.y, z); K.g.rotation.y = r; const vor = this.t > 0 ? vx * sx + vz * sz : 0; K.lenk = (K.lenk || 0) + (klemm(dr / Math.min(1.9, 17 / Math.max(1, v)), -1, 1) - (K.lenk || 0)) * Math.min(1, dt * 8); Quad.bewege(K.teile, { v: vor, lenk: K.lenk, x, z, w: r, y: K.y, fest: true, boden: Welt.fahrHoehe, helm: K.helm }, dt); } else {
    K.g.position.set(x, K.y, z); K.g.rotation.y = r; K.k.rotation.x = -Math.atan((Welt.fahrHoehe(x + sx * 2, z + sz * 2) - Welt.fahrHoehe(x - sx * 2, z - sz * 2)) / 4); { K.lenk = (K.lenk || 0) + (klemm(dr / Math.min(1.9, 17 / Math.max(1, v)), -1, 1) - (K.lenk || 0)) * Math.min(1, dt * 8); Gokart.bewege(K.teile, { v: this.t > 0 ? v : 0, lenk: K.lenk, dreh: dr, x, z, w: r, fest: true, boden: Welt.fahrHoehe }, dt); } }
    const nah = klemm((Math.hypot(x - f.x, z - f.z) - 1) / 4, 0, 1), ende = klemm((G.zeit + 1.5 - this.t) / 1.5, 0, 1); for (const m of K.stoffe) m.opacity = (.15 + .55 * nah) * ende; // dicht am eigenen Gokart fast unsichtbar, damit er nicht stört
  },
  // Sekunden Vorsprung (+) oder Rückstand (-) gegenüber dem Geist an derselben Stelle der Strecke
  vorsprung(f) { const { d, zeit } = this.geist, l = f.l * 100, n = d.length / 4 - 1; let a = 0, b = n; while (b - a > 1) { const m = (a + b) >> 1; d[m * 4 + 3] <= l ? a = m : b = m; } const ta = a * this.TAKT, tb = b === n ? zeit : b * this.TAKT, la = d[a * 4 + 3], lb = d[b * 4 + 3]; return ta + (tb - ta) * klemm((l - la) / (lb - la || 1), 0, 1) - (f.zeit ?? this.t); },

  schluessel(id) { return 'rennzeit-' + this.mit(id) + '-' + this.runden; },

  // Strecke als Linie auf der Karte. Merkt sich die Umrechnung für die Punkte der Fahrer
  zeichneKarte(c, s, pfeile = true) {
    const g = c.getContext('2d'), xs = s.weg.map(p => p[0]), zs = s.weg.map(p => p[1]), { hx, hz } = this.u.D, b = c.width, h = c.height, rand = 45, x0 = Math.min(...xs) - rand, x1 = Math.max(...xs) + rand, z0 = Math.min(...zs) - rand, z1 = Math.max(...zs) + rand, m = Math.min(b / (x1 - x0), h / (z1 - z0)), ox = b / 2 - (x0 + x1) / 2 * m, oz = h / 2 - (z0 + z1) / 2 * m, f = p => [p[0] * m + ox, p[1] * m + oz];
    g.fillStyle = '#8aa35e'; g.fillRect(0, 0, b, h); g.drawImage(this.u.grund, -hx * m + ox, -hz * m + oz, 2 * hx * m, 2 * hz * m); g.lineJoin = g.lineCap = 'round';
    for (const [d, farbe] of [[9, '#fff'], [5, '#e0201b']]) { g.lineWidth = d; g.strokeStyle = farbe; g.beginPath(); s.weg.forEach(p => g.lineTo(...f(p))); g.stroke(); }
    if (pfeile) for (let i = 1; i <= 7; i++) { const q = this.ort(s, s.L * i / 8), [x, y] = f([q.x, q.z]); g.save(); g.translate(x, y); g.rotate(Math.atan2(Math.cos(q.w), Math.sin(q.w))); g.beginPath(); g.moveTo(9, 0); g.lineTo(-6, -8); g.lineTo(-6, 8); g.closePath(); g.fillStyle = '#ffcc00'; g.fill(); g.lineWidth = 1.5; g.strokeStyle = '#16181a'; g.stroke(); g.restore(); }
    const [x, y] = f(s.weg[0]); g.beginPath(); g.arc(x, y, 8, 0, TAU); g.fillStyle = '#16181a'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#fff'; g.stroke(); return f;
  },

  // Punkt und Richtung bei l Metern auf der Strecke
  ort(s, l) { l = l > s.L ? l % s.L : Math.max(0, l); let i = 1; while (i < s.weg.length - 1 && s.lang[i] < l) i++; const a = s.weg[i - 1], b = s.weg[i], t = (l - s.lang[i - 1]) / (s.lang[i] - s.lang[i - 1] || 1); return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, w: Math.atan2(b[0] - a[0], b[1] - a[1]) }; },
  // Nächster Punkt der Strecke zwischen l0 und l1 Metern: [Abstand, Meter]. sucheRunden zählt die Meter über alle Runden
  sucheRunden(s, x, z, l0, l1) { l0 = Math.max(0, l0); l1 = Math.min(this.runden * s.L, l1); let best = [1e9, l0]; for (let r = Math.floor(l0 / s.L); r * s.L < l1; r++) { const q = this.suche(s, x, z, Math.max(0, l0 - r * s.L), Math.min(s.L, l1 - r * s.L)); if (q[0] < best[0]) best = [q[0], q[1] + r * s.L]; } return best; },
  suche(s, x, z, l0, l1) { let best = [1e9, l0]; for (let i = 1; i < s.weg.length; i++) { if (s.lang[i] < l0 || s.lang[i - 1] > l1) continue; const a = s.weg[i - 1], b = s.weg[i], dl = s.lang[i] - s.lang[i - 1] || 1, dx = b[0] - a[0], dz = b[1] - a[1], t = klemm(((x - a[0]) * dx + (z - a[1]) * dz) / (dl * dl), Math.max(0, (l0 - s.lang[i - 1]) / dl), Math.min(1, (l1 - s.lang[i - 1]) / dl)), d = Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); if (d < best[0]) best = [d, s.lang[i - 1] + dl * t]; } return best; },

  // Pfeile auf der Straße, Absperrung (absperrung.js) und Tor am Start
  schmuecke(s) {
    this.abbau(); const g = this.deko = new THREE.Group(), p = [], y = (x, z) => Welt.fahrHoehe(x, z) + .09;
    Absperrung.baue(s, g); const ab = Absperrung.pfeile(s); for (let l = 22; l < s.L - 12; l += 22) { if (ab.some(q => Math.abs(q.l - l) < 9)) continue; const o = this.ort(s, l), v = this.ort(s, l + 4), w = Math.atan2(v.x - o.x, v.z - o.z), sx = Math.sin(w), sz = Math.cos(w), pt = (a, b) => { const x = o.x + sx * a + sz * b, z = o.z + sz * a - sx * b; return [x, y(x, z), z]; }; for (const q of [-1, 1]) for (let k = 0; k < 2; k++) { const a = k / 2, b = (k + 1) / 2, e = [pt(1.1 - 1.3 * a, q * .95 * a), pt(1.1 - 1.3 * b, q * .95 * b), pt(.3 - 1.3 * b, q * .95 * b), pt(.3 - 1.3 * a, q * .95 * a)]; for (const i of [0, 1, 2, 0, 2, 3]) p.push(...e[i]); } }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#ffcc00', side: THREE.DoubleSide, transparent: true, opacity: .8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })));
    const c = document.createElement('canvas'); c.width = 1024; c.height = 128; const k = c.getContext('2d'); k.fillStyle = '#ffcc00'; k.fillRect(0, 0, 1024, 128); for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) { k.fillStyle = (i + j) % 2 ? '#16181a' : '#fff'; k.fillRect(i * 32, j * 32, 32, 32); k.fillRect(832 + i * 32, j * 32, 32, 32); } k.fillStyle = '#16181a'; k.font = '700 96px "Barlow Semi Condensed",Arial'; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText(tx('START · ZIEL'), 512, 68); const bild = new THREE.CanvasTexture(c); bild.colorSpace = THREE.SRGBColorSpace; bild.anisotropy = 8;
    const o = this.ort(s, 0), tor = new THREE.Group(), schw = new THREE.MeshLambertMaterial({ color: '#16181a' }), h = Welt.fahrHoehe(o.x, o.z), wz = this.ort(s, s.L).w, w = o.w + Math.atan2(Math.sin(wz - o.w), Math.cos(wz - o.w)) / 2; tor.position.set(o.x, h, o.z); tor.rotation.y = w; const banner = new THREE.Mesh(new THREE.BoxGeometry(9.6, 1.2, .16), [schw, schw, schw, schw, 0, 1].map(m => typeof m === 'number' ? new THREE.MeshBasicMaterial({ map: bild }) : m)); banner.position.y = 5; tor.add(banner);
    for (const q of [-1, 1]) { const x = o.x + Math.cos(w) * 4.8 * q, z = o.z - Math.sin(w) * 4.8 * q, u = Math.min(0, Welt.hoehe(x, z) - h) - .3, m = new THREE.Mesh(new THREE.CylinderGeometry(.09, .09, 5.6 - u, 10), schw); m.position.set(q * 4.8, (5.6 + u) / 2, 0); m.castShadow = true; tor.add(m); } g.add(tor); this.u.szene.add(g);
  },
  abbau() { if (!this.deko) return; this.deko.traverse(o => { if (!o.isMesh) return; if (o.isInstancedMesh) o.dispose(); o.geometry.dispose(); for (const m of [o.material].flat()) { m.map?.dispose(); m.dispose(); } }); this.u.szene.remove(this.deko); this.deko = null; Absperrung.dinge = []; },

  // Zweites Gokart als Kopie des vorhandenen, mit eigener Farbe
  baueKarts() {
    if (this.fahrer) return this.fahrer.forEach(f => Leute.sorge(f.teile, Leute.figur(true, f.nr), f.teile.aufbau, 0)); const { kart, stoffe, szene } = this.u, liste = o => { const l = []; o.traverse(q => l.push(q)); return l; };
    this.fahrer = [0, 1].map(nr => { const g = new THREE.Group(), k = kart.clone(true), neu = liste(k), rot = stoffe.kart.clone(), helm = new THREE.MeshLambertMaterial({ color: nr ? '#f4f1ea' : '#ffcc00' }); rot.color.set(this.FARBEN[nr]); for (const o of neu) if (o.material === stoffe.kart) o.material = rot; else if (o.material === stoffe.helm) o.material = helm; k.visible = true; k.rotation.set(0, 0, 0); g.add(k); g.visible = false; szene.add(g);
      return { nr, g, k, teile: Gokart.teile(k), kam: new THREE.PerspectiveCamera(62, 1, .3, 14000), licht: new THREE.Matrix4(), schatten: null }; }); this.fahrer.forEach(f => f.teile.wer = f.nr); this.fahrer.forEach(f => Leute.sorge(f.teile, Leute.figur(true, f.nr), f.teile.aufbau, 0)); // gleich laden, nicht erst beim Losfahren
  },
  // Quad des Fahrers f in seiner Farbe, erst beim ersten Quad-Rennen. Danach nur umschalten
  stelleArt() {
    const quad = this.art === 'quad'; if (quad && !Spuren.g) Spuren.baue(this.u.szene); Spuren.leere();
    for (const f of this.fahrer) { f.kart ||= { k: f.k, teile: f.teile }; if (quad && !f.quad) { const k = Quad.baue(this.FARBEN[f.nr], Quad.S), teile = Quad.teile(k); teile.wer = f.nr; teile.hemd = k.userData.lack; f.quad = { k, teile }; f.g.add(k); } const a = f[this.art]; f.kart.k.visible = !quad; if (f.quad) f.quad.k.visible = quad; f.k = a.k; f.teile = a.teile; Leute.sorge(f.teile, Leute.figur(true, f.nr), f.teile.aufbau, 0); }
  },
  baueGeist() {
    this.geister ||= {}; for (const K of Object.values(this.geister)) K.g.visible = false; if (this.geister[this.art]) { this.geistkart = this.geister[this.art]; return; }
    if (!this.geister.kart) this.baueGeistVon('kart'); if (this.art === 'quad') { this.baueGeistVon('quad'); this.geister.quad.helm = this.geister.kart.teile.kopf; } this.geistkart = this.geister[this.art]; Leute.sorge(this.geistkart.teile, Leute.figur(true), this.geistkart.teile.aufbau, 0);
  },
  baueGeistVon(art) {
    const quad = art === 'quad', q0 = quad && Quad.baue(undefined, Quad.S); const { kart, szene } = this.u, liste = o => { const l = []; o.traverse(q => l.push(q)); return l; }, g = new THREE.Group(), k = q0 || kart.clone(true), neu = liste(k), glas = new Map(); for (const o of neu) if (o.isMesh) { if (!glas.has(o.material)) { const m = o.material.clone(); m.color.lerp(new THREE.Color('#4fb4ff'), .7); m.transparent = true; m.depthWrite = false; glas.set(o.material, m); } o.material = glas.get(o.material); o.castShadow = false; } k.visible = true; k.rotation.set(0, 0, 0); g.add(k); g.visible = false; szene.add(g); this.geister[art] = { g, k, teile: (quad ? Quad : Gokart).teile(k), stoffe: [...glas.values()], y: 0 }; if (quad) this.geister[art].teile.hemd = glas.get(q0.userData.lack);
  },

  // ---------- Eine Fahrt aus der Top 100 ansehen: das rote Gokart fährt die Aufnahme nach. o = { g, name, platz, strecke, runden } ----------
  schnell: 1,
  schau(o) { this.vorher ||= { n: this.n, runden: this.runden, art: this.art }; this.art = this.artVon(o.strecke); this.n = 1; this.runden = o.runden; document.body.classList.add('allein', 'schaut'); this.waehleTempo(1); this.start(this.basis(o.strecke), o); },
  waehleTempo(n) { this.schnell = n; this.$('r-tempo').textContent = tx('Tempo ' + n + '×'); },
  zurueck() { const { strecke, runden } = this.schauen; this.u.ende(); this.$('rennwahl').hidden = false; Bestenliste.oeffne(strecke, runden); },
  spiele(f, t, dt) {
    if (f.zeit !== null) return this.fahre(f, dt); const { g, name, platz } = this.schauen, s = this.stand(g, t), sx = Math.sin(s.w), sz = Math.cos(s.w), wg = Welt.weg(s.x, s.z), auf = wg && wg.rand < .6, hF = auf ? Welt.fahrHoehe : Welt.hoehe, v = t < 0 ? 0 : Math.min(20, s.v) * ((s.x - f.x) * sx + (s.z - f.z) * sz < -.002 ? -1 : 1), alt = f.v;
    f.v += (v - f.v) * Math.min(1, dt * 10); f.gas = t > 0 && f.v > alt - .03 ? 1 : 0; f.fest = auf && wg.s.s; f.lenk += (klemm(s.dr / Math.min(1.9, 17 / Math.max(1, Math.abs(f.v))), -1, 1) - f.lenk) * Math.min(1, dt * 8); if (this.art === 'quad' && t > 0) { f.v = s.vx * sx + s.vz * sz; f.q = s.vx * sz - s.vz * sx; f.rutscht = Math.abs(f.q) > 1.4; } else { f.q = 0; f.rutscht = false; } f.x = s.x; f.z = s.z; f.w = s.w; f.l = s.l; f.runde = Math.min(this.runden - 1, Math.floor((s.l + .6) / this.s.L));
    const q = f.v; Absperrung.treffe(f); f.v = q; // Umgefahrene Pylonen fallen auch hier um, gebremst ist die Aufnahme schon
    if (t >= g.zeit) { f.zeit = g.zeit; f.l = this.L; this.u.piep(1046, .5); const o = this.schauen, { $ } = this; $('s-name').textContent = name; $('s-text').textContent = tx('Platz ' + platz) + ' · ' + this.zeitText(g.zeit); setTimeout(() => { if (this.laeuft && this.schauen === o && f.zeit !== null) { $('s-ende').hidden = false; $('s-nochmal').focus({ preventScroll: true }); } }, 2500); }
    this.zeige(f, dt, (hF(s.x + sx * 3, s.z + sz * 3) - hF(s.x - sx * 3, s.z - sz * 3)) / 6, t > 0 ? s.dr : 0);
  },

  start(id, schau = null) {
    this.schauen = schau; if (schau) for (const f of this.fahrer || []) f.g.visible = false; this.$('s-ende').hidden = true; this.$('r-ende').textContent = tx(schau ? 'Zurück' : 'Rennen beenden');
    const { $, u } = this, s = this.STRECKEN[id]; this.id = id; this.s = s; this.baueKarts(); this.stelleArt(); this.schmuecke(s); this.auf = this.zeichneKarte($('r-karte'), s); const c = $('r-karte'); this.kartenbild ||= document.createElement('canvas'); this.kartenbild.width = c.width; this.kartenbild.height = c.height; this.kartenbild.getContext('2d').drawImage(c, 0, 0);
    $('rennwahl').hidden = $('r-ergebnis').hidden = true; $('r-streifen').hidden = false; this.t = -3.6; this.zaehler = 4; this.fertig = false; this.laeuft = true; this.nr = 0; this.dabei = this.fahrer.slice(0, this.n); this.L = s.L * this.runden; u.beginn();
    for (const f of this.dabei) { Object.assign(f, { v: 0, l: 0, runde: 0, seit: 0, melden: 0, zeit: null, kd: undefined, lenk: 0, nick: 0, falsch: 0, ab: 0, warn: 0, rutscher: 0, spur: null }); this.stelle(f, 0, this.n === 1 ? 0 : f.nr ? -1.25 : 1.25); f.g.visible = true; f.fahrt = null; f.aufnahme = { n: 0, d: [], vor: { t: 0, x: f.x, z: f.z, w: f.w, l: 0 } }; }
    if (schau) { this.t = -1; this.zaehler = 0; this.geist = this.lauf = null; if (this.geistkart) this.geistkart.g.visible = false; for (const f of this.dabei) $('r-a' + f.nr).hidden = true; return; }
    if (this.n === 1) { this.baueGeist(); this.lauf = null; this.geist = this.geistAn === true ? this.ladeGeist() : null; this.geistkart.neu = true; if (this.geistAn === 'top') this.holeGeist(); this.zeigeGeist(0); }
  },
  // Gokart auf die Strecke stellen: l Meter, q Meter seitlich (links positiv)
  stelle(f, l, q) { const o = this.ort(this.s, l), w = this.ort(this.s, l + 4), r = Math.atan2(w.x - o.x, w.z - o.z); f.x = o.x + Math.cos(r) * q; f.z = o.z - Math.sin(r) * q; const st = Welt.stoss(f.x, f.z, .75); if (st) { f.x = st[0]; f.z = st[1]; } f.w = f.kw = r; f.v = f.q = f.dr = 0; f.rutscht = false; f.spur = null; f.y = Welt.fahrHoehe(f.x, f.z); f.falsch = f.ab = 0; },
  ende() { if (!this.laeuft) return; this.laeuft = false; const { u, $ } = this; for (const f of this.fahrer) f.g.visible = false; if (this.geistkart) this.geistkart.g.visible = false; Spuren.leere(); this.abbau(); $('r-streifen').hidden = $('r-ergebnis').hidden = true; u.ren.setScissorTest(false); u.ren.setViewport(0, 0, innerWidth, innerHeight); const s = Welt.sonne.shadow; for (const f of this.fahrer) { if (f.schatten && f.schatten !== s.map) f.schatten.dispose(); f.schatten = null; } u.ren.shadowMap.needsUpdate = true; Schoen.platz(0); $('s-ende').hidden = true; this.schauen = null; document.body.classList.remove('schaut'); if (this.vorher) { const { n, runden, art } = this.vorher; this.vorher = null; this.runden = runden; this.n = n; this.waehleArt(art); } },

  // Nach dem Ziel der Straße entlang ausrollen
  ausrollen(f, dt) { f.l += f.v * dt; const o = this.ort(this.s, f.l + 4 + f.v * .5), e = Math.atan2(o.x - f.x, o.z - f.z) - f.w; return klemm(Math.atan2(Math.sin(e), Math.cos(e)) * 2.6, -1, 1); },
  // Quad: Die Reifen halten nur begrenzt. Reicht die Haftung in der Kurve nicht, schiebt es seitlich weg (f.q, links positiv), das Heck kommt herum,
  // der Motor bringt kaum noch Kraft auf die Straße, und es kann quer stehen bleiben. Gegenlenken oder Gas weg fängt es ab.
  HAFT: { fest: 12.5, weg: 9.5, wiese: 7, nass: 5 },
  rutsche(f, dt, lenk, gas, boden, tp) {
    const V = Math.hypot(f.v, f.q), aus = Math.abs(f.q), H = this.HAFT[boden], b = Math.atan2(aus, Math.abs(f.v)); if (f.rutscht ? aus < .5 : aus > 1.3) { f.rutscht = !f.rutscht; if (f.rutscht) f.rutscher++; }
    let soll = lenk * Math.sign(f.v || 1) * Math.min(1.9, V / (.9 + .5 * V) + (gas && V < 1 ? .35 : 0), 7 * tp / Math.max(1, V)); if (f.rutscht) { const zu = -Math.sign(f.q); soll = soll * 1.25 + zu * (.15 + .45 * gas) * Math.min(1, aus / 5); if (soll * zu > 0 && V > 1.5) soll *= klemm((.4 + klemm((V - 8) / 6, 0, 1) * 1.2 - (gas ? 0 : .3) - b) / .35, 0, 1); } // ein wenig zu schnell: kleiner Drift, viel zu schnell: ganz quer
    f.dr += (soll - f.dr) * Math.min(1, dt * (f.rutscht ? 6 : 14)); const d = f.dr * dt, c = Math.cos(d), s = Math.sin(d), v = f.v; f.w += d; f.v = v * c + f.q * s; f.q = f.q * c - v * s;
    const halt = (f.rutscht ? H * .7 : H) * dt; f.q -= Math.sign(f.q) * Math.min(Math.abs(f.q), halt); if (f.rutscht) f.v -= Math.sign(f.v) * Math.min(Math.abs(f.v), 3.2 * Math.min(1, aus / 4) * dt); return f.dr;
  },
  // Fahren wie das Gokart in fahrt.js (u.tempo = Tempo gegenüber dem Fahrrad, das Lenken wächst mit), nur ohne Umschalttaste
  fahre(f, dt) {
    const { tasten, stick } = this.u, T = this.TASTEN[f.nr], solo = this.n === 1, an = k => tasten.has(k) || solo && tasten.has(this.TASTEN[1][Object.keys(T).find(q => T[q] === k)]), frei = this.t >= 0 && f.zeit === null, tp = this.u.tempo, gas = !frei ? 0 : an(T.vor) ? 1 : solo ? Math.max(0, stick.y) : 0, br = f.zeit !== null ? 1 : !frei ? 0 : an(T.rueck) ? 1 : solo ? Math.max(0, -stick.y - .25) * 1.3 : 0, lenk = this.t < 0 ? 0 : f.zeit !== null ? this.ausrollen(f, dt) : (an(T.links) ? 1 : 0) - (an(T.rechts) ? 1 : 0) || (solo ? this.art === 'quad' ? -Math.sign(stick.x) * Math.min(1, Math.abs(stick.x) * 1.4) ** 1.6 : -stick.x * Math.abs(stick.x) : 0); // Quad: schräg nach vorn (Gas und Lenken zugleich) ist schon volle Lenkung, sonst rutscht es am Handy nie
    f.gas = gas; if (this.t < 0) return this.zeige(f, 0, 0, 0);
    const wg = Welt.weg(f.x, f.z), auf = wg && wg.rand < .6, fest = auf && wg.s.s, nass = !(auf && wg.s.br) && Welt.nass(f.x, f.z), sx = Math.sin(f.w), sz = Math.cos(f.w), hF = auf ? Welt.fahrHoehe : Welt.hoehe, steig = (hF(f.x + sx * 3, f.z + sz * 3) - hF(f.x - sx * 3, f.z - sz * 3)) / 6;
    f.fest = fest; const v = f.v / tp, vmax = 8.6 * (nass ? .25 : fest ? 1 : auf ? .85 : .6); let a = gas * 3 * Math.max(0, 1 - v / vmax) - klemm(steig, -.3, .3) * (gas || v > .5 ? 5 : 0) - .012 * v * v - (nass ? 2.2 : fest ? .12 : auf ? .25 : .7) * Math.sign(v) * Math.min(1, Math.abs(v)); if (v > vmax * 1.05 && !fest) a -= (v - vmax) * 1.2; if (gas && v < 1.6) a = Math.max(a, 1.6); if (br) a -= v > .15 ? 5.6 * br : f.zeit === null && v > -1.4 ? 1.8 : 0; else if (v < 0 && !gas) a += 3;
    const quad = this.art === 'quad'; if (quad && f.rutscht && a > 0) a *= .3; f.v += a * tp * dt; if (f.zeit !== null) f.v = Math.max(0, f.v); if (!gas && !br && Math.abs(f.v) < .12 && Math.abs(steig) < .12) f.v = 0; f.v = klemm(f.v, -3, 34);
    f.lenk += (lenk - f.lenk) * Math.min(1, dt * 8); const dreh = quad ? this.rutsche(f, dt, f.lenk, gas, nass ? 'nass' : fest ? 'fest' : auf ? 'weg' : 'wiese', tp) : lenk * Math.sign(f.v || 1) * Math.min(1.9, Math.abs(f.v) / (.9 + .5 * Math.abs(f.v)) + (gas && Math.abs(f.v) < 1 ? .35 : 0), 7 * tp / Math.max(1, Math.abs(f.v))); if (!quad) f.w += dreh * dt;
    const { hx, hz } = this.u.D; const q = quad ? f.q : 0; f.x = klemm(f.x + (Math.sin(f.w) * f.v + Math.cos(f.w) * q) * dt, -hx + 12, hx - 12); f.z = klemm(f.z + (Math.cos(f.w) * f.v - Math.sin(f.w) * q) * dt, -hz + 12, hz - 12);
    Absperrung.treffe(f); const s = Welt.stoss(f.x, f.z, .75); if (s) { f.x = s[0]; f.z = s[1]; const g = Math.sin(f.w) * s[2] + Math.cos(f.w) * s[3]; if (g < 0) f.v *= Math.max(0, 1 + g * 6 * dt - (-g > .7 ? .25 : 0)); if (quad) { const l = Math.cos(f.w) * s[2] - Math.sin(f.w) * s[3]; if (f.q * l < 0) f.q *= 1 - l * l; } }
    if (f.zeit === null) { // Fortschritt nur der Reihe nach: wer abkürzt, muss zurück zu der Stelle, an der er die Strecke verlassen hat
      const [d, l] = this.sucheRunden(this.s, f.x, f.z, f.l - 25, f.l + 30); f.ab = d > 14 ? f.ab + dt : 0; if (d < 12 && l > f.l) f.l = l; const o = this.ort(this.s, l); f.falsch = d < 14 && f.v > 2 && Math.cos(f.w - o.w) < -.5 ? f.falsch + dt : 0;
      const r = Math.floor((f.l + .6) / this.s.L); if (r > f.runde && r < this.runden) { f.runde = r; f.rundenzeit = this.t - f.seit; f.seit = this.t; f.melden = 3; this.u.piep(784, .25); } f.melden = Math.max(0, f.melden - dt);
      if (f.l > this.L - .6) { f.zeit = this.t; f.l = this.L; this.schliesse(f); this.u.piep(1046, .5); this.ziel(); } }
    this.zeige(f, dt, steig, dreh);
  },
  zeige(f, dt, steig, dreh) { const y = Welt.fahrHoehe(f.x, f.z); f.y += (y - f.y) * Math.min(1, dt * 16); if (Math.abs(y - f.y) > 2) f.y = y; f.nick += (Math.atan(steig) - f.nick) * Math.min(1, dt * 8); f.g.position.set(f.x, f.y, f.z); f.g.rotation.y = f.w; if (this.art === 'quad') { Quad.bewege(f.teile, { v: f.v, lenk: f.lenk, x: f.x, z: f.z, w: f.w, y: f.y, fest: f.fest, boden: Welt.fahrHoehe, helm: f.kart.teile.kopf }, dt); if (dt > 0) Spuren.ziehe(f, dt); f.warn = f.rutscht ? f.warn + dt : 0; } else f.k.rotation.set(-f.nick, 0, 0), Gokart.bewege(f.teile, { v: f.v, lenk: f.lenk, dreh, x: f.x, z: f.z, w: f.w, fest: f.fest, boden: Welt.fahrHoehe }, dt); Klang.motor(f.nr, { v: f.v, gas: f.gas, quer: this.art === 'quad' ? f.rutscht ? 13 + Math.abs(f.q) : 0 : dreh * f.v, fest: f.fest, seite: this.n === 1 ? 0 : f.nr ? .6 : -.6, laut: this.n === 1 ? 1 : .7 }); },
  zeitText(t) { const h = Math.floor(t * 100 + 1e-6); return Math.floor(h / 6000) + ':' + String(Math.floor(h / 100) % 60).padStart(2, '0') + this.komma + String(h % 100).padStart(2, '0'); },
  ziel() { const [a, b] = this.fahrer, { $, u } = this; $('z-form').hidden = $('z-zwei').hidden = true; $('r-andere').textContent = tx(this.id === 'kurz' ? 'Lange Strecke' : 'Kurze Strecke'); const zeigen = () => { this.fertig = true; setTimeout(() => { if (this.laeuft && this.fertig) $('r-ergebnis').hidden = false; }, 1500); };
    if (this.n === 1) { const k = this.schluessel(this.id), alt = u.merke.lies(k, null), neu = alt === null || a.zeit < alt; if (neu) u.merke.setz(k, a.zeit); this.sichereGeist(a); this.waehle(this.runden); $('r-sieger').style.color = ''; $('r-sieger').textContent = tx(neu && alt !== null ? 'Neue Bestzeit!' : 'Im Ziel!'); $('r-n0').textContent = tx('Deine Zeit'); $('r-n1').textContent = tx(neu ? 'Alte Bestzeit' : 'Bestzeit'); $('r-z0').textContent = this.zeitText(a.zeit); $('r-z1').textContent = alt === null ? tx('noch keine') : this.zeitText(alt); $('r-abstand').textContent = tx(alt === null ? 'Deine erste Bestzeit ist gespeichert.' : neu ? this.zeitText(alt - a.zeit) + ' schneller' : this.zeitText(a.zeit - alt) + ' langsamer als deine Bestzeit'); Bestenliste.amZiel(neu); return zeigen(); }
    if (a.zeit === null || b.zeit === null) return; const x = this.zeitText(a.zeit), y = this.zeitText(b.zeit); $('r-sieger').textContent = tx(x === y ? 'Unentschieden!' : 'Spieler ' + (a.zeit < b.zeit ? 1 : 2) + ' gewinnt!'); $('r-sieger').style.color = x === y ? '' : this.FARBEN[a.zeit < b.zeit ? 0 : 1]; $('r-n0').textContent = tx('Spieler 1'); $('r-n1').textContent = tx('Spieler 2'); $('r-z0').textContent = x; $('r-z1').textContent = y; $('r-abstand').textContent = x === y ? '' : tx('Abstand: ' + this.zeitText(Math.abs(a.zeit - b.zeit))); Bestenliste.amZielZwei(); zeigen(); },
  taste(code) { if (this.t < 0 || this.schauen) return; for (const f of this.dabei) if (f.zeit === null && (this.n === 1 ? this.TASTEN : [this.TASTEN[f.nr]]).some(T => T.neu.includes(code))) this.stelle(f, f.l, 0); },

  kamera(f, dt) {
    const quer = this.art === 'quad' && f.v > 0 && Math.hypot(f.v, f.q) > 3 ? .55 * Math.atan2(f.q, f.v) : 0; let e = f.w + quer - f.kw; e = Math.atan2(Math.sin(e), Math.cos(e)); f.kw += e * (1 - Math.exp(-dt * 4)); const hoch = this.art === 'quad' ? .3 : 0, dist = 4.3 + hoch * 3 + Math.abs(f.v) * .12, sx = -Math.sin(f.kw), sz = -Math.cos(f.kw); let d = dist; for (let s = 1; s <= dist; s += .4) if (Welt.imHaus(f.x + sx * (s + .4), f.z + sz * (s + .4))) { d = Math.max(1.2, s - .3); break; }
    f.kd ??= d; f.kd += (d - f.kd) * Math.min(1, dt * (d < f.kd ? 14 : 3)); const p = f.kam.position; p.set(f.x + sx * f.kd, f.y + 1.6 + hoch, f.z + sz * f.kd); p.y = Math.max(p.y, Welt.hoehe(p.x, p.z) + .8); f.kam.lookAt(f.x - sx * 2.4, f.y + .95 + hoch / 3, f.z - sz * 2.4);
  },

  // Ein Bild: beide fahren lassen, dann jede Hälfte zeichnen. Meldet true, wenn die schöne Ansicht gerade umgeschaltet hat
  bild(dt, davor) {
    const { u, $ } = this, { ren, szene } = u; if (this.schauen) dt *= this.schnell; this.t += dt; const z = Math.max(0, Math.ceil(-this.t)); if (z < this.zaehler && z <= 3) { this.zaehler = z; u.piep(z ? 523 : 1046, z ? .18 : .5); }
    for (const f of this.dabei) { if (this.schauen) { const n = Math.ceil(dt / .034) || 1; for (let i = 1; i <= n; i++) this.spiele(f, this.t - dt + dt * i / n, dt / n); this.kamera(f, dt); continue; } const n = klemm(Math.ceil(Math.abs(f.v) * dt / .25), 2, 9); for (let i = 0; i < n; i++) this.fahre(f, dt / n); this.kamera(f, dt); }
    Absperrung.bewege(dt); Spuren.bewege(dt); for (const f of this.dabei) if (!this.schauen && this.t >= 0 && f.zeit === null) this.nimmAuf(f, this.t); if (this.n === 1 && !this.schauen) this.zeigeGeist(dt);
    const B = innerWidth, H = innerHeight, links = this.n === 1 ? B : Math.floor(B / 2), s = Welt.sonne.shadow; let neu = false; this.nr++; Welt.laeufer = [...this.dabei.map(f => f.g), this.geistkart?.g];
    for (const f of this.dabei) {
      const x = f.nr ? links : 0, b = f.nr ? B - links : links, asp = b / H; if (Math.abs(f.kam.aspect - asp) > .001) { f.kam.aspect = asp; f.kam.fov = asp < 1 ? 66 : 60; f.kam.updateProjectionMatrix(); }
      // Jede Hälfte hat ihre eigene Schattenkarte. Sie werden abwechselnd erneuert
      if (f.schatten && f.schatten.width !== s.mapSize.x) { f.schatten.dispose(); f.schatten = null; } const licht = !f.schatten || (this.nr + f.nr) % 2 === 0; s.map = f.schatten; s.matrix.copy(f.licht);
      Schoen.platz(f.nr); if (Schoen.wach(f.kam.position, ren, szene, f.x + Math.sin(f.w) * 22, f.z + Math.cos(f.w) * 22)) { neu = true; } if (licht) Welt.lichtBei(f.x + Math.sin(f.w) * 32, f.y, f.z + Math.cos(f.w) * 32, 60); Welt.sicht(f.kam.position.x, f.kam.position.z, this.n === 1 ? 210 : 190); Welt.gras(f.x, f.z, true, f.nr); f.k.add(u.lampe, u.lampe.target); davor(f.kam.position);
      ren.shadowMap.needsUpdate = licht; ren.setViewport(x, 0, b, H); ren.setScissor(x, 0, b, H); ren.setScissorTest(true); ren.render(szene, f.kam); f.schatten = s.map; f.licht.copy(s.matrix);
    }
    this.anzeige(); return neu;
  },
  anzeige() {
    const { $ } = this, setz = (i, t) => { const e = $(i); t = tx(t); if (e.textContent !== t) e.textContent = t; }, [a, b] = this.dabei;
    for (const f of this.dabei) { if (!this.schauen) Absperrung.anzeige(f); const g = this.dabei[1 - f.nr], vorn = !g || (f.zeit !== null ? g.zeit === null || f.zeit <= g.zeit : g.zeit === null && f.l >= g.l); setz('r-t' + f.nr, this.zeitText(f.zeit ?? Math.max(0, this.t))); setz('r-k' + f.nr, Math.round(Math.hypot(f.v, f.q || 0) * 3.6) + ' km/h'); setz('r-r' + (f.nr ? 'b' : 'a'), this.runden > 1 ? 'Runde ' + Math.min(this.runden, f.runde + 1) + ' von ' + this.runden : ''); if (this.schauen) { setz('r-g', 'Fahrt von ' + this.schauen.name); $('r-g').classList.remove('hinten'); } else if (!g) { const e = $('r-g'), da = this.geist && this.t > 1, s = da ? this.vorsprung(f) : 0; setz('r-g', !da || this.t < 4 && this.geist.name ? this.geist?.name ? 'Gegen ' + this.geist.name : '' : Math.abs(s).toFixed(1).replace('.', this.komma) + (s >= 0 ? ' s Vorsprung' : ' s Rückstand')); e.classList.toggle('hinten', s < 0); } if (g) setz('r-g', ''); if (g) setz('r-p' + f.nr, this.t < 2 || Math.abs(a.l - b.l) < 1 && f.zeit === null && g.zeit === null ? '' : vorn ? '1. Platz' : '2. Platz'); setz('r-w' + f.nr, f.zeit !== null ? 'im Ziel' : 'noch ' + Math.round((this.L - f.l) / 10) * 10 + ' m');
      setz('r-m' + f.nr, this.schauen ? f.zeit !== null ? 'Ziel!' : '' : this.t < 0 ? String(Math.min(3, Math.ceil(-this.t))) : f.zeit !== null ? 'Ziel!' : this.t < 1 ? 'Los!' : f.ab > .7 ? 'Neben der Strecke. ' + (this.u.handy ? 'Knopf rechts' : 'Taste ' + this.NEU[f.nr]) : f.falsch > .7 ? 'Falsche Richtung!' : f.warn > .35 ? 'Zu schnell! Gas weg und gegenlenken' : f.melden ? (f.runde === this.runden - 1 ? 'Letzte Runde! ' : '') + 'Runde ' + f.runde + ': ' + this.zeitText(f.rundenzeit) : ''); $('r-m' + f.nr).classList.toggle('klein', this.t >= 1 && f.zeit === null); }
    if (this.nr % 3 === 0) { const c = $('r-karte'), g = c.getContext('2d'); g.drawImage(this.kartenbild, 0, 0); const p = this.geistkart?.g, l = [b, p?.visible && { x: p.position.x, z: p.position.z, nr: 2 }, a]; for (const f of l) { if (!f) continue; const [x, y] = this.auf([f.x, f.z]); g.beginPath(); g.arc(x, y, 11, 0, TAU); g.fillStyle = this.FARBEN[f.nr]; g.fill(); g.lineWidth = 4; g.strokeStyle = '#fff'; g.stroke(); } }
  }
};
