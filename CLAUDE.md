# stockhausen-online

Dorfseite für 36358 Herbstein-Stockhausen. Astro 7, statisch, Hosting über GitHub Pages
(Workflow `.github/workflows/deploy.yml`, baut bei jedem Push auf `main` und täglich nachts neu).

## Inhalte pflegen
- Aktuelles (Kacheln Startseite und /aktuelles/): `src/lib/aktuelles.ts`, Baustelle und Tante-Enso-Zahlen in `src/lib/enso.ts`.
- Rückblick (/aktuelles/rueckblick/): Berichte mit Fotos als eigene Seite unter `src/pages/aktuelles/<name>/`, Eintrag in
  `src/lib/rueckblicke.ts` (Feld `vereine`: nur der Veranstalter, nicht beteiligte Vereine → Bericht erscheint auch auf dessen Vereinsseite). Keine eigene Kachel je Bericht – unter „Aktuelles“ steht immer eine feste Kachel „Rückblick“ (zeigt den neuesten Eintrag).
  Abgelaufene Kacheln aus `aktuelles.ts` (aktiv() === false) wandern automatisch in den Rückblick (Feld `datum` für die Reihenfolge).
- Termine: `src/content/termine.yaml` (Felder siehe Kommentar in der Datei). Vergangene Termine fallen automatisch weg.
  Termine der Feuerwehr erscheinen nur auf der Feuerwehr-Seite, nicht auf Startseite, /termine/ und im Kalender-Abo (`dorfTermine()`, `nurBeimVerein` in `src/lib/termine.ts`); Ausnahme mit `oeffentlich: true` (z. B. Nachtübung mit Blaulichtabend).
  Abgesagte Termine: `abgesagt: true` (bleibt sichtbar mit rotem „Abgesagt“, im Kalender STATUS:CANCELLED), Plakat ggf. durch die abgesagte Fassung ersetzen.
- Plakate: Bild nach `src/assets/plakate/`, Eintrag in `src/content/plakate.yaml`. Nach `gueltig_bis` → Archiv. Zweite Seite (Rückseite/Innenteil) über Feld `rueckseite`.
  Jedes Plakat hat eine eigene Seite `/plakate/<id>/` (Vorschaubild beim Teilen = Plakat, Knopf „Teilen“ auf der Plakatwand);
  `/plakate/` selbst zeigt beim Teilen eine Collage der vier zuletzt eingetragenen aktuellen Plakate (`src/pages/plakate/vorschau.jpg.ts`, entsteht beim Build).
- Bilder/Plakate liefert der Betreiber über Google Drive, Ordner „Stockhausen-Webseite“:
  - „Plakate“ (Ordner-ID 16d65tlcJ2OzsJkx36GuNBOwnsk6SqfCc)
  - „Fotos und Sonstiges“ (Ordner-ID 1gykGhG4TPb4o3Ep1tVcJaSTgClbFIT1Z)
  Nach dem Einbau Bilder für das Web verkleinern (max. ca. 1600 px, JPG).
  Jeder Ordner hat einen Unterordner „Archiv“ (Plakate: 1nvfUfO-Eeoof8ERt2WcFyvIjgVnckDKM,
  Fotos und Sonstiges: 1NL5SSwa1zjTjn6gngH7bKFCaYZByth2F). Nach dem Einbau bzw. Verarbeiten jede Datei
  (Bilder, PDFs, Dossiers) mit `update_file` (parentId) ins Archiv verschieben – in den Ordnern liegen nur Unbearbeitete.
- Vereine (`src/lib/vereine.ts`) und Verzeichnis werden automatisch alphabetisch sortiert.
- Betriebe und Einrichtungen („Wer macht was“): `src/content/verzeichnis.yaml` (Felder siehe Kommentar), Logos/Bilder dazu in `src/assets/verzeichnis/`. Ausführliche Seite nur für größere Einrichtungen (z. B. `dorf/gemeinschaft-altenschlirf/`), sonst nur Verzeichniseintrag.
- Dorfkarte (/dorf/karte/): Orte in `src/lib/dorfkarte.ts` (`orte` mit lat/lon aus OpenStreetMap, `fehlend` für Orte ohne OSM-Eintrag).
  Betriebe aus `verzeichnis.yaml` erscheinen automatisch, wenn ihre Adresse in OSM steht. Ortsangaben in Terminen werden
  zum Link auf die Karte (`namen` in `orte`, `ortsnamenVerzeichnis`). Grundkarte neu erzeugen (nur bei Änderungen in OSM):
  `python3 scripts/dorfkarte.py` (braucht Zugriff auf api.openstreetmap.org). Hinweis „© OpenStreetMap-Mitwirkende“ bleibt unter der Karte.
- Drohnenflug (/dorf/karte/drohnenflug/, Link oben auf der Dorfkarte): dieselben Marken wie die Dorfkarte, beim Scrollen
  fliegt die Kamera sie nacheinander an (Start Altfellhalle, dann jeweils der nächstgelegene Ort). Neue Orte erscheinen
  automatisch. Alles in `src/pages/dorf/karte/drohnenflug/index.astro`.
  Umschalter „Echt / Karte“ (Standard Echt, Wahl im Browser gemerkt): „Echt“ fliegt über das Luftbild
  `src/assets/fotos/drohnenflug-luftbild.jpg` (Marc Ahne, Blick Nord→Süd, schräg; die Kamera dreht dort nicht).
  Kartenpunkte → Bildpunkte über die affine Abbildung `aufsFoto` (`passpunkte`: Schloss, Kirche, Friedhof, Altfellhalle, Schule, Struthgrund 15, Müser Straße 36 und 49, Blankenauer Straße 4, Kehrweg 21;
  bei neuem Foto neu bestimmen). Orte außerhalb des Fotos (Schützenhaus, Riedesel-Kapelle/Conrads-Ruhe) fliegt die Drohne nicht an (`ausserhalb`). Dazu „Brummi“, die kleine Drohne von ahne.de (`src/components/Brummi.astro`).
- „Stockhausen in 3D“ (`/stockhausen-3d/`, seit 24.12.2026; Links im Seitenfuß, auf der Dorfkarte und auf /dorf/): fertiges Spiel in
  `public/stockhausen-3d/`, NICHT hier bearbeiten. Quelle auf dem PC des Betreibers im Ordner `stockhausen-3d`, übertragen mit `python nach-ahne-de.py`
  dort (gleiche Fassung auch auf ahne.de). Three.js und Schrift liegen mit im Ordner. Hinweis auf OpenStreetMap und HVBG bleibt sichtbar.
- Wanderkarte (`/dorf/wanderkarte/`, eigenes Vorschaubild `public/vorschau/wanderkarte.jpg`, Links im Seitenfuß, auf /dorf/ und auf der Dorfkarte): Wege, Texte, Zahlen, Luftbild und Flyer-PDFs kommen aus
  `public/stockhausen-3d/` (`wander.json`, `umland.jpg`, `wanderweg-*.pdf`), dort NICHT bearbeiten. Hinweise „Ohne Gewähr“, Quad nur im Spiel und Leben am Weinberg e. V. (Karte und Navi nicht vom Verein) bleiben stehen.
- „Was steht heute an?“ (KI-Tagesnotiz, Startseite über den Aktuelles-Kacheln): `scripts/tagesnotiz.mjs` (übernommen von ahne.de)
  läuft im Workflow vor dem Build (Zeitplan 23:05 UTC), holt Wetter (Open-Meteo) und Termine der nächsten 7 Tage (termine.ics der
  Seite), lässt Claude 2–4 Sätze schreiben → `src/data/tagesnotiz.json` (nicht eingecheckt). Braucht das Repository-Secret
  `ANTHROPIC_API_KEY`; ohne Secret oder bei Fehlern erscheint keine Notiz. Anzeige nur, wenn das Datum von heute ist
  (`src/components/Tagesnotiz.astro`).
- Stimmung des Titelbilds (Startseite, `src/components/HeldStimmung.astro`): Tageszeit nach Sonnenstand (Morgen, Abend,
  Nacht mit Sternen), Wetter aus der Tagesnotiz (Nebel, Regen, Schnee) und Anlässe (Kirmes = Zeitraum der Termine
  „Stockhäuser Kirmes …“, Halloween, Advent, Weihnachten, Silvester). Alles im Browser, keine externen Dienste.
  Vorschau: `/?stimmung=nacht,schnee,kirmes` (Werte: morgen, tag, abend, nacht, nebel, regen, schnee, kirmes, halloween, advent, weihnachten, silvester).
- Veröffentlichungen des Ortsbeirats (Rundschreiben des Ortsvorstehers, mit Datum): je eine Seite unter
  `src/pages/ortsbeirat/veroeffentlichungen/<JJJJ-MM-TT-name>/` (Wortlaut unverändert) und Eintrag in `src/lib/veroeffentlichungen.ts`
  (neueste zuerst); Liste „Aus dem Ortsbeirat“ auf /ortsbeirat/.
- „Stand der Angaben“ (unten auf Vereins- und Infoseiten): `src/lib/stand.ts`. Nach jeder inhaltlichen Änderung einer Seite
  dort den Monat aktualisieren; `veralteteSeiten()` liefert Seiten, die länger als ein Jahr nicht geprüft wurden.
- Nichts erfinden. Fehlende Angaben als `<span class="fehlt">[fehlt: …]</span>` markieren.
- Personenfotos nur Gruppen oder mit Einwilligung.
- Kurse und regelmäßige Angebote (z. B. Gymnastik donnerstags): KEINE Einzeltermine im Kalender, nur ein Hinweis auf der
  Vereinsseite (Zeit, Ort, Ansprechperson). Ein Plakat dazu einmal auf die Plakatwand (`gueltig_bis` = Kursende).
- Orte: „Mehrzweckhalle“, „Turnhalle“ und „DGH Stockhausen“ meinen die Altfellhalle (Bleichstraße 19, am Sportplatz). In Terminen immer „Altfellhalle“ schreiben.
- Neue Plakate: Der Betreiber stößt das Einlesen manuell an (keine geplante Aufgabe aktiv). Neue Dateien im Drive-Ordner
  „Plakate“ einlesen (Bild verkleinern, Eintrag in `plakate.yaml` und `termine.yaml`) und direkt veröffentlichen.
  Verarbeitete Dateien stehen in `src/content/plakate-eingelesen.txt` – nur Dateien, deren ID dort fehlt, sind neu.

## Technik
- Links immer über `url()` aus `src/lib/site.ts` (Basis-Pfad).
- Farben/Schriften: Tokens in `src/styles/global.css`, Schriften lokal (Fontsource), keine externen Dienste.
- Vor dem Push: `npm run build` muss fehlerfrei laufen.
- Astro 7 (seit Dezember 2026, vorher 5): `compressHTML: true` in `astro.config.mjs` nicht entfernen, sonst kleben Wörter zusammen.
  Im CSS `-webkit-backdrop-filter` immer VOR `backdrop-filter` schreiben, sonst fällt die Unschärfe beim Verkleinern weg.
- Suchmaschinen: Sitemap automatisch (@astrojs/sitemap), `public/robots.txt`, canonical im Layout; strukturierte Daten
  (schema.org) in `src/lib/strukturiert.ts` (Startseite: Ort, Termine: Veranstaltungen, Vereine: Organisationen).
- Seitentitel: Muster „{titel} – Stockhausen (Herbstein)“ (bzw. „{titel} (Herbstein)“, wenn der Titel schon „Stockhausen“ enthält)
  im Layout; eigener Titel über `titelVoll`. Beschreibungen nennen Ort und Herbstein (Ziel: „Stockhausen Herbstein“, nicht nur
  „Stockhausen“). Einwohnerzahl in Texten als „rund 820“. Suche und QR-Code-Seite: noindex, nicht in der Sitemap.
- Eigene Seiten Altfellhalle (`/altfellhalle/`, Mietpreise wie auf „Neu im Dorf“ – bei Änderungen beide pflegen) und Schloss (`/dorf/schloss/`).
- Suche: Pagefind (lokal, kein externer Dienst), Index entsteht in `npm run build`; durchsucht wird `<main>` (Layout),
  ausgenommen `suche/` und `qr-code/`. Seite `src/pages/suche/`, Lupe im Seitenkopf.

## Domain
Die Seite läuft unter https://stockhausen-online.de (`astro.config.mjs`: `site`, `base: '/'`; `public/CNAME`).
GitHub Pages → Settings → Pages → Custom domain `stockhausen-online.de`, „Enforce HTTPS“ an.
DNS beim Domain-Anbieter: A-Records 185.199.108.153, 185.199.109.153, 185.199.110.153, 185.199.111.153;
AAAA 2606:50c0:8000::153, 2606:50c0:8001::153, 2606:50c0:8002::153, 2606:50c0:8003::153; `www` als CNAME auf `breeomat.github.io`.
