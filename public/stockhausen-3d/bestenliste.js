// Top 100 für das Rennen, allein und zu zweit. Gespeichert in einer Google-Tabelle, Gegenstück: bestenliste/Code.gs.
// Verbindung zu Google erst, wenn jemand die Liste öffnet, sich einträgt oder gegen Platz 1 fährt (so steht es im Datenschutz).
// Ohne ADRESSE oder auf fremden Seiten (Claude-Seite) bleibt alles ausgeblendet.
'use strict';
const Bestenliste = {
  ADRESSE: 'https://script.google.com/macros/s/AKfycbz6dICWlRGRLmetg5zvCCXmrByeBIewdj8vWFZv8qDrXjfhWqnI9RYmyLTDbascjOgRNA/exec', // Web-App-Adresse aus Apps Script, endet auf /exec
  SEITEN: /(^|\.)(ahne|stockhausen-online)\.de$/,
  FEHLER: { name: 'Bitte 2 bis 16 Buchstaben oder Zahlen eingeben.', zeit: 'Diese Zeit konnte nicht geprüft werden.', platz: 'Das reicht leider nicht für die Top 100.', alt: 'Die Liste hat sich gerade geändert. Bitte noch einmal antippen.', voll: 'Gerade ist viel los. Bitte gleich noch einmal versuchen.' },
  strecke: 'kurz', runden: 1, // strecke: 'kurz', 'lang' (Gokart), 'kurz-quad', 'lang-quad'
  nr: 0, geister: new Map(),

  init(u, $) {
    this.u = u; this.$ = $; const test = location.hostname === '127.0.0.1'; this.adresse = test && !/echt/.test(location.search) ? 'http://127.0.0.1:8792/' : test || this.SEITEN.test(location.hostname) ? this.ADRESSE : ''; this.aktiv = !!this.adresse; document.body.classList.toggle('mitliste', this.aktiv); if (!this.aktiv) return;
    $('r-top').onclick = $('r-top2').onclick = () => this.oeffne(Rennen.laeuft ? Rennen.key : Rennen.mit('kurz'), Rennen.runden); $('t-zu').onclick = () => this.zu();
    for (const s of ['kurz', 'lang']) $('t-' + s).onclick = () => this.oeffne(s + (Rennen.artVon(this.strecke) === 'quad' ? '-quad' : ''), this.runden); $('t-akart').onclick = () => this.oeffne(Rennen.basis(this.strecke), this.runden); $('t-aquad').onclick = () => this.oeffne(Rennen.basis(this.strecke) + '-quad', this.runden); for (const r of [1, 2, 3]) $('t-r' + r).onclick = () => this.oeffne(this.strecke, r);
    $('t-form').onsubmit = e => { e.preventDefault(); this.trageEin(); }; $('z-form').onsubmit = e => { e.preventDefault(); this.vomZiel(); }; for (const nr of [0, 1]) $('z-f' + nr).onsubmit = e => { e.preventDefault(); this.zuZweit(nr); }; $('t-weg').onclick = () => this.loesche();
  },
  kennung(neu) { let k = this.u.merke.lies('kennung', null); if (!k && neu) { k = crypto.randomUUID(); this.u.merke.setz('kennung', k); } return k || undefined; },
  // Zu zweit hat jeder Spitzname seine eigene Kennung, sonst würden sich zwei Spieler am selben Rechner gegenseitig ersetzen
  alle() { return this.u.merke.lies('kennungen', {}); },
  kennungFuer(name) { const k = name.toLowerCase(), m = this.alle(); if (k === this.u.merke.lies('name', '').toLowerCase() && this.kennung()) return this.kennung(); if (!m[k]) { m[k] = crypto.randomUUID(); this.u.merke.setz('kennungen', m); } return m[k]; },
  geraet() { return this.u.handy ? 'Handy' : 'Rechner'; },
  eigene() { return [this.kennung(), ...Object.values(this.alle())].filter(Boolean); },
  async frage(o) {
    const c = new AbortController(), w = setTimeout(() => c.abort(), 25000);
    try { const r = await (await fetch(this.adresse, { method: 'POST', body: JSON.stringify(o), signal: c.signal })).json(); return r.ok ? r : { fehler: r.fehler || 'fehler' }; } catch { return { fehler: 'netz' }; } finally { clearTimeout(w); }
  },

  // Eintragen gleich im Ergebnis nach dem Ziel. Fragt nur, solange die eigene beste Fahrt nicht eingetragen ist, und ohne Verbindung zu Google
  NAME: /^[\p{L}\p{N}][\p{L}\p{N} ._-]{1,15}$/u,
  gemeldet(s, r, ms) { const m = this.u.merke.lies('eingetragen', {}), k = s + '-' + r; if (ms === undefined) return m[k]; m[k] = ms; this.u.merke.setz('eingetragen', m); },
  amZiel(neu) {
    const { $ } = this, { key: id, runden } = Rennen, g = this.aktiv && Rennen.n === 1 && Rennen.geistVon(id, runden), da = !!g && !(this.gemeldet(id, runden) <= this.ms(g)); $('z-form').hidden = !da; if (!da) return;
    $('z-info').textContent = tx(neu ? 'Trag dich in die Top 100 ein!' : 'Deine Bestzeit ' + Rennen.zeitText(this.ms(g) / 1000) + ' in die Top 100 eintragen?'); if (!$('z-name').value) $('z-name').value = this.u.merke.lies('name', '');
  },
  vomZiel() { const { $ } = this, name = $('z-name').value.trim().replace(/\s+/g, ' '); if (!this.NAME.test(name)) { $('z-info').textContent = tx(this.FEHLER.name); return; } $('z-name').blur(); $('t-name').value = name; this.fenster(Rennen.key, Rennen.runden); $('t-form').hidden = false; this.trageEin(); },

  // Zu zweit: jeder trägt sich in seiner Zeile ein, das Ergebnis bleibt offen
  amZielZwei() {
    const { $ } = this; $('z-zwei').hidden = !this.aktiv; if (!this.aktiv) return; $('z-info2').textContent = tx('Tragt euch in die Top 100 ein!'); const alt = this.u.merke.lies('namen2', [this.u.merke.lies('name', ''), '']);
    for (const nr of [0, 1]) { const f = $('z-f' + nr); f.querySelector('div').hidden = false; f.querySelector('button').disabled = false; f.querySelector('p').textContent = ''; if (!f.querySelector('input').value) f.querySelector('input').value = alt[nr]; }
  },
  async zuZweit(nr) {
    const { $ } = this, f = $('z-f' + nr), feld = f.querySelector('input'), knopf = f.querySelector('button'), p = f.querySelector('p'), g = Rennen.dabei[nr]?.fahrt, name = feld.value.trim().replace(/\s+/g, ' '), { key: id, runden } = Rennen; if (!g || knopf.disabled) return; if (!this.NAME.test(name)) { p.textContent = tx(this.FEHLER.name); return; }
    if (name.toLowerCase() === $('z-f' + (1 - nr)).querySelector('input').value.trim().replace(/\s+/g, ' ').toLowerCase()) { p.textContent = tx('Bitte zwei verschiedene Spitznamen nehmen.'); return; }
    knopf.disabled = true; feld.blur(); p.textContent = tx('Wird eingetragen …'); const alt = this.u.merke.lies('namen2', ['', '']); alt[nr] = name; this.u.merke.setz('namen2', alt);
    const r = await this.frage({ was: 'eintragen', strecke: id, runden, name, kennung: this.kennungFuer(name), ms: this.ms(g), L: g.L, d: g.d, geraet: this.geraet() }); this.geister.delete(id + '-' + runden); if (Rennen.dabei[nr]?.fahrt !== g) return; // inzwischen läuft schon das nächste Rennen
    if (r.fehler) { knopf.disabled = false; p.textContent = tx(this.FEHLER[r.fehler] || 'Das hat nicht geklappt. Bitte noch einmal versuchen.'); return; }
    const besser = r.ich && r.liste[r.ich - 1][1] < this.ms(g); f.querySelector('div').hidden = true; p.textContent = name + ': ' + tx('Platz ' + r.ich) + (besser ? ' (' + tx('mit der besseren Zeit von früher') + ')' : '');
  },

  zu() { if (Rennen.laeuft && Rennen.fertig) this.amZiel(false); this.nr++; this.$('toptafel').hidden = true; (Rennen.laeuft ? this.$('r-nochmal') : this.$('r-top')).focus({ preventScroll: true }); },
  fenster(strecke, runden) {
    const { $ } = this; this.strecke = strecke; this.runden = runden; this.daten = null; $('toptafel').hidden = false; for (const s of ['kurz', 'lang']) $('t-' + s).setAttribute('aria-pressed', s === Rennen.basis(strecke)); for (const a of ['kart', 'quad']) $('t-a' + a).setAttribute('aria-pressed', a === Rennen.artVon(strecke)); for (const r of [1, 2, 3]) $('t-r' + r).setAttribute('aria-pressed', r === runden);
    $('t-liste').replaceChildren(); $('t-tipp').hidden = true; $('t-form').hidden = true; $('t-weg').hidden = !this.eigene().length;
  },
  async oeffne(strecke, runden) {
    const nr = ++this.nr; this.fenster(strecke, runden); this.sag('Wird geladen …'); const r = await this.frage({ was: 'liste', strecke, runden, kennung: this.kennung() }); if (nr !== this.nr) return; if (r.fehler) return this.sag('Die Bestenliste ist gerade nicht erreichbar.'); this.zeige(r);
  },
  sag(t) { this.$('t-info').textContent = tx(t); },
  zeige(r) {
    const { $ } = this; this.daten = r; $('t-liste').replaceChildren(...r.liste.map(([name, ms, geraet], i) => { const li = document.createElement('li'), l = document.createElement('button'); li.append(l); l.title = tx('Fahrt ansehen'); l.onclick = () => this.schau(i + 1, name, ms); for (const [k, t] of [['i', i + 1 + '.'], ['span', name], ['b', Rennen.zeitText(ms / 1000)]]) { const e = document.createElement(k); e.textContent = t; l.append(e); } if (geraet) { const e = document.createElement('small'); e.textContent = tx(geraet); l.children[1].after(e); } if (i + 1 === r.ich) l.className = 'ich'; return li; })); $('t-tipp').hidden = !r.liste.length;
    const g = Rennen.geistVon(this.strecke, this.runden), ms = g && this.ms(g), mein = r.ich ? r.liste[r.ich - 1][1] : Infinity, z = g && Rennen.zeitText(ms / 1000), voll = r.liste.length >= 100 && ms >= r.liste.at(-1)[1], darf = !!g && ms < mein && !voll;
    $('t-form').hidden = !darf; if (darf && !$('t-name').value) $('t-name').value = this.u.merke.lies('name', ''); $('t-weg').hidden = !this.eigene().length;
    this.sag(darf ? 'Deine Bestzeit: ' + z : r.ich ? 'Du bist auf Platz ' + r.ich + '.' : g ? 'Deine Bestzeit ' + z + ' reicht noch nicht für die Top 100.' : r.liste.length ? 'Fahre ein Rennen bis ins Ziel, dann kannst du dich eintragen.' : 'Noch keine Einträge. Fahre ein Rennen und sei der Erste!'); $('t-liste').querySelector('.ich')?.scrollIntoView({ block: 'nearest' });
  },
  // Fahrt aus der Liste ansehen
  async schau(platz, name, ms) {
    const { $, strecke, runden } = this; if (this.beschaeftigt) return; if (Rennen.laeuft && Rennen.n === 2 && !$('z-zwei').hidden && [0, 1].some(n => !$('z-f' + n).querySelector('div').hidden) && !confirm(tx('Eure Zeiten sind noch nicht eingetragen und gehen dann verloren. Trotzdem ansehen?'))) return;
    const nr = ++this.nr; this.sag('Fahrt wird geladen …'); const r = await this.frage({ was: 'fahrt', strecke, runden, platz, ms }); if (nr !== this.nr) return; if (r.fehler === 'alt') { await this.oeffne(strecke, runden); return this.sag(this.FEHLER.alt); } if (r.fehler) return this.sag('Die Fahrt konnte nicht geladen werden.');
    const g = r.fahrt && { zeit: r.fahrt.ms / 1000, L: r.fahrt.L, d: r.fahrt.d }; if (!Rennen.passt(g, Rennen.STRECKEN[Rennen.basis(strecke)].L * runden)) return this.sag('Von dieser Fahrt gibt es keine Aufnahme.'); $('toptafel').hidden = true; Rennen.schau({ g, name, platz, strecke, runden });
  },
  ms: g => Math.floor(g.zeit * 1000 + 1e-6),
  async trageEin() {
    const { $, strecke, runden } = this, g = Rennen.geistVon(strecke, runden), name = $('t-name').value.trim().replace(/\s+/g, ' '); if (!g || this.beschaeftigt) return; if (!this.NAME.test(name)) return this.sag(this.FEHLER.name);
    const nr = ++this.nr; this.beschaeftigt = true; $('t-ein').disabled = true; this.sag('Wird eingetragen …'); this.u.merke.setz('name', name); { const m = this.alle()[name.toLowerCase()]; if (m && !this.kennung()) this.u.merke.setz('kennung', m); } const r = await this.frage({ was: 'eintragen', strecke, runden, name, kennung: this.kennung(true), ms: this.ms(g), L: g.L, d: g.d, geraet: this.geraet() }); this.beschaeftigt = false; $('t-ein').disabled = false; this.geister.delete(strecke + '-' + runden); if (!r.fehler || r.fehler === 'platz') this.gemeldet(strecke, runden, this.ms(g));
    if (nr !== this.nr) return; if (r.fehler) return this.sag(this.FEHLER[r.fehler] || 'Das hat nicht geklappt. Deine Zeit bleibt hier gespeichert, versuche es später noch einmal.'); this.zeige(r);
  },
  async loesche() { const nr = ++this.nr; if (!confirm(tx('Alle deine Einträge aus der Top 100 löschen?'))) return; this.sag('Wird gelöscht …'); let r = {}; for (const kennung of new Set(this.eigene())) { r = await this.frage({ was: 'loeschen', kennung }); if (r.fehler) break; } if (r.fehler) { if (nr === this.nr) this.sag('Das Löschen hat nicht geklappt. Bitte später noch einmal versuchen.'); return; } this.geister.clear(); this.u.merke.setz('eingetragen', {}); if (nr === this.nr) this.oeffne(this.strecke, this.runden); },

  // Fahrt von Platz 1 holen, höchstens alle 5 Minuten neu
  geist(strecke, runden) {
    const k = strecke + '-' + runden, da = this.geister.get(k); if (da && Date.now() - da.um < 3e5) return da.p;
    const p = this.frage({ was: 'geist', strecke, runden }).then(r => { const g = r.geist; if (r.fehler) { this.geister.delete(k); return null; } return g ? { zeit: g.ms / 1000, L: g.L, d: g.d, name: g.name, platz: g.platz } : null; }); this.geister.set(k, { um: Date.now(), p }); return p;
  }
};
