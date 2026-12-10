/**
 * The Crewlet mark as PNG for HTML mail, which draws no SVG.
 *
 * A raster cut from a drawing drifts the moment the drawing changes and
 * nobody regenerates it, so the files are held to the master: rendered from
 * favicon/crewlet.svg again here, they match pixel for pixel within a step of
 * antialiasing, which a renderer on another platform may round differently.
 */

import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { describe, it } from 'node:test';
import { inflateSync } from 'node:zlib';

import { MAIL_MARK_FILES, MAIL_MARK_SIZE, MAIL_MARK_SOURCE, renderMailMark } from '../scripts/mail-mark.mjs';
import { PACKAGE } from './support.mjs';

/** An 8-bit RGBA, non-interlaced PNG as its size and straight-alpha pixels. */
function decode(png) {
  assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', 'not a PNG');
  const chunks = [];
  let header;
  for (let at = 8; at < png.length; ) {
    const length = png.readUInt32BE(at);
    const type = png.subarray(at + 4, at + 8).toString('latin1');
    const data = png.subarray(at + 8, at + 8 + length);
    if (type === 'IHDR') header = data;
    if (type === 'IDAT') chunks.push(data);
    at += 12 + length;
  }
  const width = header.readUInt32BE(0);
  const height = header.readUInt32BE(4);
  assert.deepEqual([header[8], header[9], header[12]], [8, 6, 0], 'not 8-bit RGBA, non-interlaced');
  const raw = inflateSync(Buffer.concat(chunks));
  const stride = width * 4;
  const pixels = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    const line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let x = 0; x < stride; x++) {
      const left = x >= 4 ? pixels[y * stride + x - 4] : 0;
      const up = y > 0 ? pixels[(y - 1) * stride + x] : 0;
      const corner = x >= 4 && y > 0 ? pixels[(y - 1) * stride + x - 4] : 0;
      const guess = left + up - corner;
      const [pa, pb, pc] = [Math.abs(guess - left), Math.abs(guess - up), Math.abs(guess - corner)];
      const paeth = pa <= pb && pa <= pc ? left : pb <= pc ? up : corner;
      const predicted = [0, left, up, (left + up) >> 1, paeth][filter];
      assert.notEqual(predicted, undefined, `filter ${filter}`);
      pixels[y * stride + x] = (line[x] + predicted) & 0xff;
    }
  }
  return { width, height, pixels };
}

const committed = async (file) => decode(await readFile(resolve(PACKAGE, file)));

/** The fill the master paints the mark in. */
const markFill = async () => /<g\s+fill="#([0-9a-f]{6})"/.exec(await readFile(resolve(PACKAGE, MAIL_MARK_SOURCE), 'utf8'))[1];

describe('the mark for mail', () => {
  it('is a 1x and a 2x PNG of the mail size, square', async () => {
    for (const [scale, file] of Object.entries(MAIL_MARK_FILES)) {
      const { width, height } = await committed(file);
      assert.deepEqual([width, height], [MAIL_MARK_SIZE * scale, MAIL_MARK_SIZE * scale], file);
    }
  });

  it('stands on a transparent ground, in the mark fill where it is solid', async () => {
    const fill = await markFill();
    for (const file of Object.values(MAIL_MARK_FILES)) {
      const { width, height, pixels } = await committed(file);
      const alpha = (x, y) => pixels[(y * width + x) * 4 + 3];
      for (const [x, y] of [[0, 0], [width - 1, 0], [0, height - 1], [width - 1, height - 1]]) {
        assert.equal(alpha(x, y), 0, `${file}: the corner ${x},${y} is not transparent`);
      }
      const solid = [];
      let ink = 0;
      for (let at = 0; at < pixels.length; at += 4) {
        ink += pixels[at + 3] / 255;
        if (pixels[at + 3] === 255) solid.push(pixels.subarray(at, at + 3).toString('hex'));
      }
      // The mark covers a real part of its square, every solid pixel in its one fill.
      const coverage = ink / (width * height);
      assert.ok(coverage > 0.15 && coverage < 0.5, `${file}: the mark covers ${coverage.toFixed(2)} of its square`);
      assert.deepEqual([...new Set(solid)], [fill], `${file}: a solid pixel off the mark's fill`);
    }
  });

  it('is the master as it is drawn now, rendered again', async () => {
    for (const [scale, file] of Object.entries(MAIL_MARK_FILES)) {
      const fresh = decode(await renderMailMark(Number(scale)));
      const { pixels } = await committed(file);
      assert.equal(fresh.pixels.length, pixels.length, file);
      let worst = 0;
      for (let at = 0; at < pixels.length; at += 4) {
        // Colour only counts where there is some: a transparent pixel's RGB is arbitrary.
        const alphaStep = Math.abs(fresh.pixels[at + 3] - pixels[at + 3]);
        const colourStep = pixels[at + 3] === 0 ? 0 : Math.max(...[0, 1, 2].map((c) => Math.abs(fresh.pixels[at + c] - pixels[at + c])));
        worst = Math.max(worst, alphaStep, pixels[at + 3] < 32 ? 0 : colourStep);
      }
      assert.ok(worst <= 2, `${file} differs from favicon/crewlet.svg by ${worst} steps: run npm run mail-mark and commit the result`);
    }
  });

  it('ships in the package and is reached by its own subpath', async () => {
    const manifest = JSON.parse(await readFile(resolve(PACKAGE, 'package.json'), 'utf8'));
    assert.ok(manifest.files.includes('mail'));
    assert.equal(manifest.exports['./mail/*'], './mail/*');
    for (const file of Object.values(MAIL_MARK_FILES)) assert.ok(file.startsWith('mail/'), file);
  });
});
