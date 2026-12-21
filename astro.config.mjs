import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// Eigene Domain: stockhausen-online.de (GitHub Pages, Custom Domain; DNS siehe CLAUDE.md)
// Sitemap (sitemap-index.xml) für Suchmaschinen, Verweis in public/robots.txt
export default defineConfig({
  site: 'https://stockhausen-online.de',
  base: '/',
  trailingSlash: 'always',
  // Astro 7 entfernt sonst Leerzeichen zwischen Elementen (Wörter kleben zusammen)
  compressHTML: true,
  // Suche und QR-Code-Seite stehen auf noindex und nicht in der Sitemap
  integrations: [sitemap({ filter: (seite) => !/\/(suche|qr-code)\//.test(seite) })],
});
