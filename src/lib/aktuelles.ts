import { aktion, aktionLaeuft, baustelle, baustelleAktiv } from './enso';
import { heute } from './termine';

// Kacheln für „Aktuelles“ (Startseite und /aktuelles/). Nur Einträge mit aktiv() === true erscheinen.
// mehr: weitere Links in der Kachel (dann sind nur die Links klickbar, nicht die ganze Kachel)
// ton: 'warnung' (gelb, z. B. Baustelle) oder 'info' (Ziegelton)
// Abgelaufene Meldungen (aktiv() === false) erscheinen automatisch im Rückblick (/aktuelles/rueckblick/);
// datum (JJJJ-MM-TT) bestimmt dort die Reihenfolge.
export interface Meldung { marke: string; titel: string; text: string; href: string; linkText: string; ton: 'warnung' | 'info'; aktiv: () => boolean; datum?: string; mehr?: { href: string; linkText: string }[] }

export const meldungen: Meldung[] = [
  {
    marke: 'Baustelle',
    titel: 'Ortsdurchfahrt voll gesperrt',
    text: baustelle.text.replace(/^Ortsdurchfahrt voll gesperrt \((.*?)\)\. /, '$1. '),
    href: 'ortsdurchfahrt/',
    linkText: 'Umleitungen und Infos',
    ton: 'warnung',
    aktiv: baustelleAktiv,
    datum: baustelle.bis ?? undefined,
  },
  {
    marke: 'Neu',
    titel: 'Stockhausen in 3D',
    text: 'Das ganze Dorf als Spiel im Browser: Stockhausen überfliegen, zu Fuß, mit dem Quad oder im Gokart durch die Straßen, mit dem Heißluftballon übers Dorf und an vielen Orten Stempel sammeln. Dazu Gokart-Rennen – am Rechner zu zweit, am Handy auf Zeit. Neu dabei: fünf Wanderwege rund ums Dorf mit Karte, Navi und Simulation. Wer sein Haus im Spiel genauer haben möchte, schickt 5 bis 10 Fotos aus allen Ansichten an marc@ahne.de.',
    href: 'stockhausen-3d/',
    linkText: 'Spiel starten',
    mehr: [
      { href: 'dorf/wanderkarte/', linkText: 'Wanderkarte' },
      { href: 'stockhausen-3d/entstehung.html', linkText: 'So ist das Spiel entstanden' },
    ],
    ton: 'info',
    aktiv: () => heute() <= '2027-01-31',
    datum: '2027-01-31',
  },
  {
    marke: 'Tante Enso',
    titel: 'Das Lädchen wird ein Tante-Enso-Laden',
    text: `${aktion.stand} Teilhaber – das Ziel von ${aktion.ziel} ist erreicht. Das Lädchen in der Welzgasse wird ein Tante-Enso-Laden in der Farbe „Weinrot“, Betreiber bleibt die Gemeinschaft Altenschlirf.${aktionLaeuft() ? ` Mitmachen geht noch bis ${aktion.fristText}.` : ' Wichtig für Teilhaber: Die Tante-Enso-Karte muss man selbst beantragen.'}`,
    href: 'tante-enso/',
    linkText: 'Stand und Infos',
    ton: 'info',
    // seit 06.11.2026 nicht mehr unter „Was gerade wichtig ist“; ohne `datum` steht sie im Rückblick als ältester Eintrag
    aktiv: () => false,
  },
  {
    marke: 'Neues Buch',
    titel: '„Saellemoa … – So war’s einmal …“',
    text: 'Pünktlich zum ersten Advent erscheint das neue Buch des Arbeitskreises Dorfgeschichte: über 260 Seiten Geschichte und Geschichten aus Stockhausen. Buchvorstellung am Samstag, 28. November, um 14 Uhr „i Schmidds Soal“ (Lenny’s im Saal).',
    href: 'vereine/arbeitskreis-dorfgeschichte/#saellemoa',
    linkText: 'Mehr zum Buch',
    ton: 'info',
    aktiv: () => heute() <= '2026-11-28',
    datum: '2026-11-28',
  },
];

export const aktuelleMeldungen = () => meldungen.filter((m) => m.aktiv());
export const abgelaufeneMeldungen = () => meldungen.filter((m) => !m.aktiv());
