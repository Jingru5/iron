// Renders the IRON app icon (neon barbell on black) with headless Chromium and
// writes every size the PWA / Expo app needs.
//
//   node scripts/gen-icons.mjs

import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const GREEN = '#39FF14';

const html = `<!doctype html>
<html>
  <head>
    <style>
      html, body { margin: 0; height: 100%; background: #000; }
      .wrap {
        position: fixed;
        inset: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        background:
          radial-gradient(circle at 50% 50%, rgba(57,255,20,0.16) 0%, rgba(57,255,20,0.05) 38%, rgba(0,0,0,0) 62%),
          #000;
      }
      svg { width: 78%; height: 78%; }
      .glow { filter: drop-shadow(0 0 14px rgba(57,255,20,0.85)) drop-shadow(0 0 42px rgba(57,255,20,0.45)); }
    </style>
  </head>
  <body>
    <div class="wrap">
      <svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
        <g class="glow" fill="none" stroke="${GREEN}" stroke-linecap="round" stroke-linejoin="round">
          <!-- bar -->
          <line x1="9" y1="50" x2="91" y2="50" stroke-width="6.5" />
          <!-- outer plates -->
          <rect x="21" y="27" width="8.5" height="46" rx="3.2" fill="${GREEN}" stroke="none" />
          <rect x="70.5" y="27" width="8.5" height="46" rx="3.2" fill="${GREEN}" stroke="none" />
          <!-- inner plates -->
          <rect x="32.5" y="33.5" width="6.5" height="33" rx="2.6" fill="${GREEN}" stroke="none" />
          <rect x="61" y="33.5" width="6.5" height="33" rx="2.6" fill="${GREEN}" stroke="none" />
        </g>
      </svg>
    </div>
  </body>
</html>`;

const targets = [
  { path: 'assets/icon.png', size: 1024 },
  { path: 'assets/adaptive-icon.png', size: 1024 },
  { path: 'assets/favicon.png', size: 96 },
  { path: 'public/icons/icon-512.png', size: 512 },
  { path: 'public/icons/icon-192.png', size: 192 },
  { path: 'public/icons/apple-touch-icon.png', size: 180 },
];

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1024, height: 1024 } });
  await page.setContent(html, { waitUntil: 'load' });
  for (const t of targets) {
    const out = resolve(root, t.path);
    mkdirSync(dirname(out), { recursive: true });
    await page.setViewportSize({ width: t.size, height: t.size });
    await page.screenshot({ path: out });
    console.log(`wrote ${t.path} (${t.size}x${t.size})`);
  }
} finally {
  await browser.close();
}
