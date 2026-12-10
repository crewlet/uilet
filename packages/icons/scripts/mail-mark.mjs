// The Crewlet mark as PNG for HTML mail, which draws no SVG: rendered from
// favicon/crewlet.svg at 1x and 2x on a transparent ground. Run it after the
// master changes (`npm run mail-mark`) and commit what it writes; the test
// renders the master again and holds the committed files to it.

import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Resvg } from '@resvg/resvg-js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/** The master, and the CSS size a mail header draws the mark at. */
export const MAIL_MARK_SOURCE = 'favicon/crewlet.svg';
export const MAIL_MARK_SIZE = 32;

/** Each file, by the pixel density it is drawn for. */
export const MAIL_MARK_FILES = { 1: 'mail/crewlet-mark.png', 2: 'mail/crewlet-mark@2x.png' };

/** The master rendered as a PNG `scale` times the mail size across, with no ground behind it. */
export async function renderMailMark(scale) {
  const svg = await readFile(resolve(root, MAIL_MARK_SOURCE), 'utf8');
  const resvg = new Resvg(svg, {
    fitTo: { mode: 'width', value: MAIL_MARK_SIZE * scale },
    font: { loadSystemFonts: false },
  });
  return resvg.render().asPng();
}

async function main() {
  for (const [scale, file] of Object.entries(MAIL_MARK_FILES)) {
    const target = resolve(root, file);
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, await renderMailMark(Number(scale)));
    console.warn(`[icons] wrote ${file}`);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main();
