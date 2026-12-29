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
  // Vogelstimmen: seite -1 bis 1, laut 0 bis 1. Nur, wenn schon einmal getippt oder geklickt wurde (sonst sperrt der Browser den Ton)
  vogel(art, seite = 0, laut = 1) {
    if (laut < .02 || !(navigator.userActivation?.hasBeenActive ?? this.ctx)) return; try {
      const c = this.da(), aus = c.createGain(), p = c.createStereoPanner ? c.createStereoPanner() : c.createGain(), R = Math.random; if (p.pan) p.pan.value = seite; aus.gain.value = laut * .05; aus.connect(p).connect(c.destination); let t = c.currentTime + .03;
      // ein Pfiff: Tonhöhen gleichmäßig über die Dauer verteilt
      const pfiff = (h, d, l = 1, form = 'sine') => { const o = c.createOscillator(), g = c.createGain(); o.type = form; o.frequency.setValueAtTime(h[0], t); h.slice(1).forEach((f, i) => o.frequency.exponentialRampToValueAtTime(f, t + d * (i + 1) / (h.length - 1))); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(l, t + Math.min(.02, d * .25)); g.gain.setValueAtTime(l, t + d * .6); g.gain.linearRampToValueAtTime(0, t + d); o.connect(g).connect(aus); o.start(t); o.stop(t + d + .02); t += d; };
      if (art === 'spatz') for (let i = 0, n = 2 + R() * 5; i < n; i++) { pfiff([2900, 4700 + R() * 500, 3000], .07 + R() * .03, .8, 'triangle'); t += .09 + R() * .16; }
      else if (art === 'rotkehl') { let f = 6200 + R() * 900; for (let i = 0; i < 13; i++) { pfiff([f, f * (.82 + R() * .3)], .045 + R() * .07, .5 + R() * .4); f = klemm(f * (.8 + R() * .34), 2300, 7200); t += R() * .035; } }
      else if (art === 'amsel') { for (let i = 0; i < 5; i++) { const f = 1650 + R() * 1000; pfiff([f, f * (.8 + R() * .5), f * (.9 + R() * .25)], .14 + R() * .16, 1); t += .03 + R() * .05; } for (let i = 0; i < 4; i++) pfiff([4200 + R() * 1600, 3600 + R() * 1200], .035, .35); }
      else if (art === 'schwalbe') { for (let i = 0; i < 12; i++) { const f = 3400 + R() * 2200; pfiff([f, f * (.75 + R() * .5)], .03 + R() * .035, .5); t += R() * .03; } for (let i = 0; i < 7; i++) pfiff([3300, 2900], .02, .35); }
      else if (art === 'bussard') { aus.gain.value *= 1.3; pfiff([2300, 2900, 2500, 2000, 1500, 1250], .85, .8, 'triangle'); }
      else if (art === 'eule') { aus.gain.value *= 2; pfiff([400, 430, 385], .75, .8); t += 1.1; pfiff([390, 400], .16, .5); t += .12; pfiff([380, 415, 400, 360], 1.1, .8); }
      else if (art === 'storch') { const n = this.rauschen(c), f = c.createBiquadFilter(), g = c.createGain(); f.type = 'bandpass'; f.frequency.value = 1300; f.Q.value = 3; g.gain.value = 0; for (let i = 0; i < 30; i++) { g.gain.setValueAtTime(7, t); g.gain.exponentialRampToValueAtTime(.05, t + .035); t += .085 - i * .0009; } g.gain.setValueAtTime(0, t); n.connect(f).connect(g).connect(aus); n.stop(t + .05); }
      setTimeout(() => aus.disconnect(), (t - c.currentTime + 1) * 1000);
    } catch { }
  },
  motor(i, s) { try { const c = this.da(); const M = this.m[i] ||= this.baue(c, c.destination); M.neu = true; this.stelle(M, s, c.currentTime); } catch { } },
  // Vorbeifahrendes Fahrzeug: Reifenrauschen und leiser Motor, beim Lastwagen tiefer und kräftiger
  vorbei(i, s) {
    if (!(navigator.userActivation?.hasBeenActive ?? this.ctx)) return; try {
      const c = this.da(), t = c.currentTime; let M = this.m['v' + i]; if (!M) { const G = v => { const g = c.createGain(); g.gain.value = v; return g; }, F = (a, f) => { const b = c.createBiquadFilter(); b.type = a; b.frequency.value = f; b.Q.value = .6; return b; }; M = this.m['v' + i] = { aus: G(0), pan: c.createStereoPanner ? c.createStereoPanner() : G(1), rf: F('bandpass', 700), rg: G(0), o: c.createOscillator(), tief: F('lowpass', 220), mg: G(0) }; M.o.type = 'sawtooth'; M.o.frequency.value = 50; M.o.start(); this.rauschen(c).connect(M.rf).connect(M.rg).connect(M.aus); M.o.connect(M.tief).connect(M.mg).connect(M.aus); M.aus.connect(M.pan).connect(c.destination); (this.vm ||= []).push(M); }
      const p = (q, x, z = .08) => q.setTargetAtTime(x, t, z), v = s.v, gang = v < 4 ? v / 4 : v < 9 ? (v - 2) / 7 : (v - 5) / 14; p(M.o.frequency, (s.gross > .9 ? 38 : 52) + gang * 45); p(M.tief.frequency, 170 + v * 8 + (s.gas ? 120 : 0)); p(M.mg.gain, .16 + .2 * s.gross + (s.gas ? .1 : 0)); p(M.rg.gain, Math.min(.5, v * .03)); p(M.rf.frequency, 420 + v * 32); if (M.pan.pan) p(M.pan.pan, s.seite); p(M.aus.gain, .2 * s.laut); M.neu = true;
    } catch { }
  },
  hupe(seite = 0, laut = 1) { if (laut < .02 || !(navigator.userActivation?.hasBeenActive ?? this.ctx)) return; try { const c = this.da(), t = c.currentTime + .02, g = c.createGain(), p = c.createStereoPanner ? c.createStereoPanner() : c.createGain(); if (p.pan) p.pan.value = seite; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.035 * laut, t + .02); g.gain.setValueAtTime(.035 * laut, t + .25); g.gain.linearRampToValueAtTime(0, t + .3); g.connect(p).connect(c.destination); for (const h of [415, 523]) { const o = c.createOscillator(); o.type = 'square'; o.frequency.value = h; o.connect(g); o.start(t); o.stop(t + .32); } } catch { } },
  // am Ende jedes Bildes: Motoren, die gerade keiner fährt, verstummen
  ruhe() { for (const M of [...this.m, ...(this.vm || [])]) if (M) { if (!M.neu && M.lief) M.aus.gain.setTargetAtTime(0, this.ctx.currentTime, .1); M.lief = M.neu; M.neu = false; } const H = this.h; if (H) { if (!H.neu && H.lief) H.g.gain.setTargetAtTime(0, this.ctx.currentTime, .04); H.lief = H.neu; H.neu = false; } }
};
document.addEventListener('visibilitychange', () => { if (Klang.ctx) document.hidden || !Klang.an ? Klang.ctx.suspend() : Klang.ctx.resume(); });
