// Töne: ein gemeinsamer Tonausgang mit Ausschalter, dazu die Motoren von Gokart und Löschfahrzeug und das Martinshorn (alles gerechnet, keine Tondateien).
'use strict';
const Klang = {
  an: true, ctx: null, m: [],
  // Tonausgang holen. Ist der Ton aus, wirft das einen Fehler, den die Aufrufer schon abfangen
  da() { if (!this.an) throw 0; this.ctx ||= new (window.AudioContext || webkitAudioContext)(); if (this.ctx.state === 'suspended' && !document.hidden) this.ctx.resume().catch(() => { }); return this.ctx; },
  schalte(an) { this.an = an; if (!this.ctx) return; an && !document.hidden ? this.ctx.resume() : this.ctx.suspend(); },
  rauschen(c) { const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), q = b.getChannelData(0); for (let i = 0; i < q.length; i++) q[i] = Math.random() * 2 - 1; const s = c.createBufferSource(); s.buffer = b; s.loop = true; s.start(); return s; },
  // Einzylinder: Sägezahn und tiefes Rechteck, verzerrt und gefiltert, dazu Rollgeräusch und quietschende Reifen
  baue(c, ziel) {
    const G = v => { const g = c.createGain(); g.gain.value = v; return g; }, F = (t, f, q) => { const b = c.createBiquadFilter(); b.type = t; b.frequency.value = f; b.Q.value = q; return b; }, O = t => { const o = c.createOscillator(); o.type = t; o.frequency.value = 40; o.start(); return o; };
    const aus = G(0), seite = c.createStereoPanner ? c.createStereoPanner() : G(1); aus.connect(seite).connect(ziel);
    const a = O('sawtooth'), b = O('square'), z = c.createWaveShaper(), k = new Float32Array(257); for (let i = 0; i < 257; i++) k[i] = Math.tanh((i / 128 - 1) * 2.4); z.curve = k; const tief = F('lowpass', 400, 1.2), laut = G(.3), ga = G(.55), gb = G(.45); a.connect(ga).connect(z); b.connect(gb).connect(z); z.connect(tief).connect(laut).connect(aus);
    const w = O('sine'), wt = G(2.5); w.frequency.value = 11; w.connect(wt); wt.connect(a.frequency); wt.connect(b.frequency); // unrunder Lauf
    const n = this.rauschen(c), rf = F('bandpass', 500, .6), rg = G(0), qf = F('bandpass', 1150, 9), qg = G(0); n.connect(rf).connect(rg).connect(aus); n.connect(qf).connect(qg).connect(aus);
    return { aus, seite, a, b, tief, laut, wt, rf, rg, qf, qg, last: 0 };
  },
  // s: v Tempo in m/s, gas 0 bis 1, quer Querbeschleunigung, fest Straße ja/nein, seite -1 bis 1, laut
  stelle(M, s, t) {
    const v = Math.min(20, Math.abs(s.v)), g = s.gas ? 1 : 0, p = (q, x, z = .06) => q.setTargetAtTime(x, t, z), gang = v < 3 ? v / 3 : v < 7 ? (v - 1.5) / 5.5 : v < 12 ? (v - 3.5) / 8.5 : (v - 6) / 14, f = s.diesel ? 44 + gang * 46 + g * 8 : 42 + v * 6.6 + g * (12 + 10 * Math.max(0, 1 - v / 8)), quietsch = s.fest && !s.diesel ? klemm((Math.abs(s.quer) - 11.5) / 6, 0, 1) : 0;
    p(M.a.frequency, f, .09); p(M.b.frequency, f / 2, .09); p(M.tief.frequency, 260 + v * 45 + g * 420, .08); p(M.laut.gain, .2 + .1 * g + v * .004, .08); p(M.wt.gain, 3 - Math.min(2.2, v * .4), .1); p(M.rg.gain, Math.min(.16, v * (s.fest ? .006 : .013))); p(M.rf.frequency, s.fest ? 380 + v * 28 : 210 + v * 10); p(M.qg.gain, quietsch * .5, .05); p(M.qf.frequency, 1000 + v * 16); if (M.seite.pan) p(M.seite.pan, s.seite || 0); p(M.aus.gain, .3 * (s.laut ?? 1), .12);
  },
  // Martinshorn: zwei Töne im Wechsel (tief, hoch, tief, hoch in 3 Sekunden)
  horn() { try { const c = this.da(); let H = this.h; if (!H) { H = this.h = { g: c.createGain(), o: [] }; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2200; H.g.gain.value = 0; for (const [k, l] of [[1, .5], [2.003, .25], [3.01, .2]]) { const o = c.createOscillator(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.value = 435 * k; g.gain.value = l; o.connect(g).connect(f); o.start(); H.o.push([o, k]); } f.connect(H.g).connect(c.destination); } if (!H.lief) H.t = c.currentTime; const hoch = Math.floor((c.currentTime - H.t) / .75) % 2; for (const [o, k] of H.o) o.frequency.setTargetAtTime(hoch ? 580 * k : 435 * k, c.currentTime, .008); H.g.gain.setTargetAtTime(.045, c.currentTime, .03); H.neu = true; } catch { } },
  motor(i, s) { try { const c = this.da(); const M = this.m[i] ||= this.baue(c, c.destination); M.neu = true; this.stelle(M, s, c.currentTime); } catch { } },
  // am Ende jedes Bildes: Motoren, die gerade keiner fährt, verstummen
  ruhe() { for (const M of this.m) if (M) { if (!M.neu && M.lief) M.aus.gain.setTargetAtTime(0, this.ctx.currentTime, .1); M.lief = M.neu; M.neu = false; } const H = this.h; if (H) { if (!H.neu && H.lief) H.g.gain.setTargetAtTime(0, this.ctx.currentTime, .04); H.lief = H.neu; H.neu = false; } }
};
document.addEventListener('visibilitychange', () => { if (Klang.ctx) document.hidden || !Klang.an ? Klang.ctx.suspend() : Klang.ctx.resume(); });
