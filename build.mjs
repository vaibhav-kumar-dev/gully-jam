// Joins src/page.html + style.css + app.js + fonts into one self-contained index.html.
// Run `npm install` once (it fetches the two font packages), then `npm run build`.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const fontDir = process.env.FONT_DIR || join(here, 'node_modules/@fontsource');
const b64 = (p) => readFileSync(p).toString('base64');
const face = (family, weight, file, range) =>
  `@font-face{font-family:"${family}";font-style:normal;font-weight:${weight};font-display:swap;` +
  `src:url(data:font/woff2;base64,${b64(join(fontDir, file))}) format("woff2");${range ? `unicode-range:${range};` : ''}}`;

const LATIN = 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD';
const DEVA = 'U+0900-097F,U+1CD0-1CF9,U+200C-200D,U+20A8,U+20B9,U+25CC,U+A830-A839,U+A8E0-A8FF';
const fonts = [
  face('Modak', 400, 'modak/files/modak-latin-400-normal.woff2', LATIN),
  face('Baloo 2', 500, 'baloo-2/files/baloo-2-latin-500-normal.woff2', LATIN),
  face('Baloo 2', 600, 'baloo-2/files/baloo-2-latin-600-normal.woff2', LATIN),
  face('Baloo 2', 700, 'baloo-2/files/baloo-2-latin-700-normal.woff2', LATIN),
  face('Baloo 2', 600, 'baloo-2/files/baloo-2-devanagari-600-normal.woff2', DEVA),
].join('\n');

const css = readFileSync(join(here, 'src/style.css'), 'utf8');
const js = readFileSync(join(here, 'src/app.js'), 'utf8');
if (js.includes('</script')) throw new Error('app.js must not contain a closing script tag');
let html = readFileSync(join(here, 'src/page.html'), 'utf8');
html = html.replace('/*__FONTS__*/', () => fonts).replace('/*__CSS__*/', () => css).replace('/*__JS__*/', () => js);
writeFileSync(join(here, 'index.html'), html);
console.log('index.html', (html.length / 1024).toFixed(0) + ' KB');
