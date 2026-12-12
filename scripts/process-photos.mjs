#!/usr/bin/env node
/**
 * Photo pipeline: photos-raw/* → src/assets/photos/<capture-date>.jpg
 *  - HEIC → JPEG via macOS `sips`
 *  - auto-rotated from EXIF, resized to ≤ 2000px, sRGB, mozjpeg q86
 *  - ALL metadata stripped (no GPS / location ends up on the website)
 * Usage: npm run photos
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';

const SRC = path.resolve('photos-raw');
const OUT = path.resolve('src/assets/photos');
fs.mkdirSync(OUT, { recursive: true });

/** earliest EXIF date (= DateTimeOriginal for edited photos), else the file's modified date */
async function captureDate(src, decodable) {
  try {
    const { exif } = await sharp(decodable).metadata();
    if (exif) {
      const dates = [...exif.toString('latin1').matchAll(/(\d{4}):(\d{2}):(\d{2}) \d{2}:\d{2}:\d{2}/g)]
        .map((m) => `${m[1]}-${m[2]}-${m[3]}`)
        .filter((d) => d > '2000')
        .sort();
      if (dates.length) return dates[0];
    }
  } catch {
    /* no exif */
  }
  return fs.statSync(src).mtime.toISOString().slice(0, 10);
}

const used = new Set();
const rows = [];
for (const f of fs.readdirSync(SRC).sort()) {
  const ext = path.extname(f).toLowerCase();
  if (!['.jpg', '.jpeg', '.png', '.heic', '.heif', '.webp'].includes(ext)) continue;
  const src = path.join(SRC, f);
  let input = src;
  if (ext === '.heic' || ext === '.heif') {
    input = path.join(os.tmpdir(), `${path.parse(f).name.replace(/\s+/g, '-')}-${process.pid}.jpg`);
    execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '95', src, '--out', input], { stdio: 'ignore' });
  }
  const date = await captureDate(src, input);
  let name = date;
  let n = 2;
  while (used.has(name)) name = `${date}-${n++}`;
  used.add(name);
  const out = path.join(OUT, `${name}.jpg`);
  const info = await sharp(input)
    .rotate()
    .resize({ width: 2000, height: 2000, fit: 'inside', withoutEnlargement: true })
    .toColourspace('srgb')
    .jpeg({ quality: 86, mozjpeg: true, chromaSubsampling: '4:4:4' })
    .toFile(out);
  rows.push({ source: f, output: `${name}.jpg`, width: info.width, height: info.height, ratio: (info.width / info.height).toFixed(3), kb: Math.round(info.size / 1024) });
  if (input !== src) fs.rmSync(input, { force: true });
}
console.table(rows);
