import type { ImageMetadata } from 'astro';
import { getCollection, type CollectionEntry } from 'astro:content';
import { heute } from './termine';

export type Plakat = CollectionEntry<'plakate'> & { bild: ImageMetadata; rueckbild?: ImageMetadata };

const bilder = import.meta.glob<{ default: ImageMetadata }>('../assets/plakate/*.{jpg,jpeg,png,webp}', { eager: true });

function mitBild(eintrag: CollectionEntry<'plakate'>): Plakat {
  const datei = bilder[`../assets/plakate/${eintrag.data.bild}`];
  if (!datei) throw new Error(`Plakat "${eintrag.id}": Bild src/assets/plakate/${eintrag.data.bild} fehlt`);
  const rueck = eintrag.data.rueckseite ? bilder[`../assets/plakate/${eintrag.data.rueckseite}`] : undefined;
  if (eintrag.data.rueckseite && !rueck) throw new Error(`Plakat "${eintrag.id}": Bild src/assets/plakate/${eintrag.data.rueckseite} fehlt`);
  return { ...eintrag, bild: datei.default, rueckbild: rueck?.default };
}

const nachDatum = (a: Plakat, b: Plakat) => a.data.gueltig_bis.localeCompare(b.data.gueltig_bis);

export async function plakate() {
  const stichtag = heute();
  const alle = (await getCollection('plakate')).map(mitBild);
  // aktuelle Plakate, zuletzt eingetragene zuerst (Reihenfolge in plakate.yaml) – für das Vorschaubild der Plakatwand
  const neueste = alle.filter((p) => p.data.gueltig_bis >= stichtag).reverse();
  return {
    neuestes: neueste[0],
    neueste,
    aktuell: alle.filter((p) => p.data.gueltig_bis >= stichtag).sort(nachDatum),
    archiv: alle.filter((p) => p.data.gueltig_bis < stichtag).sort(nachDatum).reverse(),
  };
}
