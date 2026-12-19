// 모든 카드를 라이트/다크로 그리고 README.md 를 씁니다.
import { existsSync } from 'node:fs';
import { access, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import * as icons from 'simple-icons';
import sharp from 'sharp';
import subsetFont from 'subset-font';

const here = new URL('./', import.meta.url);
const read = (p) => readFile(new URL(p, here));
const exists = (p) => access(new URL(p, here)).then(() => true, () => false);
const cfg = JSON.parse(await read('config.json'));
const real = (await exists('data/github.json')) ? JSON.parse(await read('data/github.json')) : null;

/* ---------- 색 ---------- */
const THEMES = {
  red: {
    light: { card: '#FBF3EC', border: '#EAD3CC', text: '#1E0B0C', sub: '#7A5E5A', sq: ['#F1E2DD', '#F7C6BF', '#F08A80', '#E1141A', '#9A0B10'] },
    dark: { card: '#140A0B', border: '#2E1A1C', text: '#FBF3EC', sub: '#A98F8B', sq: ['#24100F', '#5A0D12', '#9A1218', '#E1141A', '#FF5A5E'] },
  },
  blue: {
    light: { card: '#F0F6FC', border: '#CBDDEE', text: '#081B2C', sub: '#536D85', sq: ['#DFEAF4', '#B5D8F7', '#69B3F0', '#0B72D0', '#084A8C'] },
    dark: { card: '#08111A', border: '#182A3B', text: '#EFF6FC', sub: '#8BA2B7', sq: ['#0E1E2D', '#0D3A63', '#0F5EA3', '#1C8BEB', '#6CBEFF'] },
  },
  green: {
    light: { card: '#F2F8F3', border: '#CDE0D2', text: '#0A1D12', sub: '#566F5F', sq: ['#E0ECE3', '#B6E0C2', '#6CC088', '#158A44', '#0B5A2C'] },
    dark: { card: '#09120C', border: '#1A2C20', text: '#F0F8F2', sub: '#8DA596', sq: ['#102017', '#0F4425', '#146C38', '#1FA655', '#62DC90'] },
  },
};
// 무채색: 색 대신 테두리(ring)로 최장 연속 기록과 '기타'를 구분합니다.
const gray = (l, d) => { const t = (a) => ({ ring: true, card: a[0], border: a[1], text: a[2], sub: a[3], sq: a.slice(4) }); return { light: t(l), dark: t(d) }; };
Object.assign(THEMES, {
  mono: gray(['#FAFAFA', '#DEDEDE', '#18181A', '#66666A', '#EBEBEB', '#CECECF', '#9C9C9E', '#4C4C4E', '#1E1E20'], ['#101011', '#29292B', '#F2F2F3', '#98989C', '#1D1D1F', '#3A3A3D', '#646468', '#B2B2B6', '#E8E8EA']),
  warm: gray(['#F7F5F1', '#E0DCD4', '#2B2925', '#6F6A61', '#EAE6DF', '#D3CDC3', '#A9A297', '#6B655B', '#3F3B35'], ['#161513', '#2B2926', '#E4DFD6', '#968F85', '#22201D', '#3D3A35', '#625D55', '#A59E92', '#D0C9BD']),
  slate: gray(['#FFFFFF', '#D1D9E0', '#1F2328', '#59636E', '#EFF2F5', '#D1D9E0', '#9AA4AF', '#59636E', '#25292E'], ['#0D1117', '#262C34', '#E6EDF3', '#8B949E', '#171C23', '#30363D', '#57606B', '#9DA7B2', '#D5DBE1']),
});
// 저채도 컬러: 회색 바탕 + 부드러운 포인트 색
Object.assign(THEMES, {
  sage: gray(['#F8FAF7', '#DAE2D8', '#1F2821', '#5F6C61', '#E8EEE6', '#C6D8C6', '#93B698', '#4F7F5B', '#2C5338'], ['#111512', '#262D28', '#E6ECE6', '#8F9C92', '#1B211D', '#2E4435', '#4B7257', '#7FAE8B', '#BBDCC1']),
  forest: gray(['#FAF8F4', '#E2DDD3', '#26241F', '#6C675D', '#ECE9E1', '#C3D3C8', '#86A893', '#3F6F57', '#C0623F'], ['#131513', '#292D29', '#ECE8E0', '#989A90', '#1D211E', '#2A4336', '#42705A', '#74A78C', '#E09A78']),
  dusk: gray(['#F7F9FC', '#D7DFEA', '#1C2430', '#5C687A', '#E7ECF3', '#C3D2E6', '#8FAED2', '#48719F', '#274970'], ['#10141A', '#252C37', '#E6EBF2', '#8D98A8', '#1A2029', '#2B3F58', '#466A94', '#7FA6D1', '#BFD7F0']),
  lavender: gray(['#FAF8FC', '#E0DAE9', '#26212F', '#6A6377', '#EDE9F3', '#D5CAE7', '#AE9CCF', '#715C9C', '#493769'], ['#141218', '#2B2733', '#EBE7F1', '#9A93A7', '#1F1C26', '#3D3452', '#665689', '#A593CB', '#D8CCEE']),
});
const theme = THEMES[cfg.theme] ?? THEMES.red;

/* ---------- 도구 ---------- */
const LOOP = 13; // 초. 만들기 -> 유지 -> 지우기 -> 반복
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const r1 = (n) => Math.round(n * 10) / 10;
const fmt = (n) => Number(n).toLocaleString('en-US');
const wide = (ch) => ch.codePointAt(0) > 0x2e7f;
const measure = (s, size) => [...String(s)].reduce((w, ch) => w + (wide(ch) ? 0.87 : 0.6) * size, 0);
const hash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.codePointAt(0), 16777619); return h >>> 0; };
function rng(seed) { let a = hash(seed); return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const mix = (a, b, t) => { const [x, y] = [hex(a), hex(b)]; return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
function ramp(stops, n) { return Array.from({ length: n }, (_, i) => { const p = (i / (n - 1)) * (stops.length - 1); const k = Math.min(Math.floor(p), stops.length - 2); return mix(stops[k], stops[k + 1], p - k); }); }
function wrap(s, size, max, lines) {
  const out = ['']; let cut = false;
  for (const w of s.split(' ')) {
    const t = out.at(-1) ? `${out.at(-1)} ${w}` : w;
    if (measure(t, size) <= max || !out.at(-1)) out[out.length - 1] = t;
    else if (out.length < lines) out.push(w);
    else { cut = true; break; }
  }
  if (cut) out[out.length - 1] += '…';
  return out;
}

const FONTS = { medium: await read('fonts/JetBrainsMono-Medium.woff2'), bold: await read('fonts/JetBrainsMono-Bold.woff2'), kr: await read('fonts/Pretendard-SemiBold.woff2') };
const fontCache = new Map();
async function face(key, family, weight, chars) {
  const text = [...new Set(chars)].sort().join('');
  if (!text) return '';
  const id = key + text;
  if (!fontCache.has(id)) fontCache.set(id, (await subsetFont(FONTS[key], text, { targetFormat: 'woff2' })).toString('base64'));
  return `@font-face{font-family:${family};font-weight:${weight};src:url(data:font/woff2;base64,${fontCache.get(id)}) format("woff2")}`;
}

const BASE_CSS = `text{font-family:JB,KR,monospace;font-weight:500;font-variant-ligatures:none;white-space:pre}.b{font-weight:700}.o{opacity:0}
.p,.t,.f,.d,.n,.w,.g{transform-box:fill-box;transform-origin:center}
@keyframes p{0%{opacity:0;transform:scale(0)}3%{opacity:1;transform:scale(1.18)}4.5%,90%{opacity:1;transform:scale(1)}93%,100%{opacity:0;transform:scale(0)}}
@keyframes t{0%{opacity:0;transform:scaleX(0)}3.5%{opacity:1;transform:scaleX(1.04)}4.5%,90%{opacity:1;transform:scaleX(1)}93%,100%{opacity:0;transform:scaleX(0)}}
@keyframes f{0%{opacity:0}3.5%,90%{opacity:1}93%,100%{opacity:0}}
@keyframes d{0%{opacity:0;transform:translateY(-46px)}3%{opacity:1;transform:translateY(0)}4%{transform:translateY(-4px)}5%,90%{opacity:1;transform:translateY(0)}93%,100%{opacity:0;transform:translateY(0)}}
@keyframes n{0%{opacity:0}2%,11%{opacity:1}17%,100%{opacity:0}}
@keyframes w{0%{opacity:0}1.6%{opacity:.75}5%,100%{opacity:0}}
@keyframes g{0%{transform:scaleY(0)}14%,90%{transform:scaleY(1);opacity:1}93%{transform:scaleY(1);opacity:0}100%{transform:scaleY(0);opacity:0}}
.g{transform-origin:top}
@media (prefers-reduced-motion:no-preference){${['p', 't', 'f', 'd', 'n', 'w', 'g'].map((k) => `.${k}{animation:${k} ${LOOP}s infinite backwards}`).join('')}}`;

class Card {
  constructor(w, h, c, title) { Object.assign(this, { w, h, c, title, out: [], med: '', bold: '', kr: '' }); }
  add(...s) { this.out.push(...s); return this; }
  text(x, y, s, { size = 22, fill = this.c.text, bold = false, anchor = '', cls = '', delay } = {}) {
    for (const ch of String(s)) { if (wide(ch) || ch === '·' || ch === '…') this.kr += ch; if (!wide(ch)) this[bold ? 'bold' : 'med'] += ch; }
    const k = [bold ? 'b' : '', cls].filter(Boolean).join(' ');
    return this.add(`<text x="${r1(x)}" y="${r1(y)}" font-size="${size}" fill="${fill}"${k ? ` class="${k}"` : ''}${anchor ? ` text-anchor="${anchor}"` : ''}${delay !== undefined ? ` style="animation-delay:${r2(delay)}s"` : ''}>${esc(s)}</text>`);
  }
  rect(x, y, w, h, fill, { r = 3, cls = '', delay, extra = '' } = {}) {
    return this.add(`<rect x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}" rx="${r}" fill="${fill}"${cls ? ` class="${cls}"` : ''}${delay !== undefined ? ` style="animation-delay:${r2(delay)}s"` : ''}${extra}/>`);
  }
  // 같은 색, 같은 타이밍의 사각형들을 path 하나로 묶어 파일을 작게 유지합니다.
  cells(list, size, fill, { r = 2, cls = '', delay } = {}) {
    const s = r1(size - 2 * r);
    const d = list.map(([x, y]) => `M${r1(x + r)} ${r1(y)}h${s}q${r} 0 ${r} ${r}v${s}q0 ${r} -${r} ${r}h-${s}q-${r} 0 -${r} -${r}v-${s}q0 -${r} ${r} -${r}z`).join('');
    return this.add(`<path d="${d}" fill="${fill}"${cls ? ` class="${cls}"` : ''}${delay !== undefined ? ` style="animation-delay:${r2(delay)}s"` : ''}/>`);
  }
  head(label, note = '') {
    this.rect(30, 28, 16, 16, this.c.sq[3], { r: 4 });
    this.text(58, 44, label, { size: 23, bold: true });
    if (note) this.text(58 + measure(label, 23) + 18, 44, note, { size: 19, fill: this.c.sub });
    return this;
  }
  sample() {
    if (real) return this;
    const w = 142;
    this.rect(this.w - w - 24, 20, w, 32, this.c.sq[0], { r: 8 });
    return this.text(this.w - 24 - w / 2, 42, 'Sample data', { size: 17, fill: this.c.sub, anchor: 'middle' });
  }
  async svg() {
    const fonts = (await face('medium', 'JB', 500, this.med)) + (await face('bold', 'JB', 700, this.bold)) + (await face('kr', 'KR', '500 700', this.kr));
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${this.w} ${this.h}" width="${this.w}" height="${this.h}" role="img"><title>${esc(this.title)}</title><style>${fonts}${BASE_CSS}</style><rect x="1" y="1" width="${this.w - 2}" height="${this.h - 2}" rx="16" fill="${this.c.card}" stroke="${this.c.border}" stroke-width="2"/>${this.out.join('')}</svg>\n`;
  }
}
const r2 = (n) => Math.round(n * 100) / 100;

/* ---------- 아이콘 ---------- */
const LINE = {
  linkedin: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18"/>',
  email: '<rect x="2.5" y="5" width="19" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
  testflight: '<path d="M21 3 10 14M21 3l-7 18-4-7-7-4z"/>',
  fallback: '<path d="M8 6 2 12l6 6M16 6l6 6-6 6"/>',
};
// 공식 브랜드 색. 배경에 묻혀 거의 안 보이면(예: 다크 모드의 검은 Mapbox 로고) 글자색으로 바꿉니다.
function brand(name, c) {
  const si = icons[`si${name[0].toUpperCase()}${name.slice(1)}`];
  if (!si || LINE[name]) return c.sq[3];
  const lum = (h) => { const v = hex(h).map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
  const [a, b] = [lum(`#${si.hex}`), lum(c.sq[0])];
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) < 1.3 ? c.text : `#${si.hex}`;
}
function icon(name, x, y, size, color) {
  const k = `si${name[0].toUpperCase()}${name.slice(1)}`;
  const t = `transform="translate(${r1(x)} ${r1(y)}) scale(${r2(size / 24)})"`;
  if (!LINE[name] && icons[k]) return `<path ${t} fill="${color}" d="${icons[k].path}"/>`;
  return `<g ${t} fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${LINE[name] ?? LINE.fallback}</g>`;
}

/* ---------- 데이터 ---------- */
function sampleData() {
  const rand = rng('sample'); const days = []; const end = new Date(); end.setUTCHours(0, 0, 0, 0);
  const start = new Date(end); start.setUTCDate(start.getUTCDate() - 364 - start.getUTCDay() % 7);
  while (start.getUTCDay() !== 0) start.setUTCDate(start.getUTCDate() - 1);
  for (const d = new Date(start); d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
    const level = rand() < 0.35 ? 0 : 1 + Math.floor(rand() * 4);
    days.push({ date: d.toISOString().slice(0, 10), level, count: level * 2 });
  }
  return { commits: 420, pullRequests: 18, issues: 7, stars: 12, repos: 9, languages: { Dart: 62, TypeScript: 17, Kotlin: 12, JavaScript: 9 }, contributions: days.reduce((n, d) => n + d.count, 0), days };
}
const data = real ?? sampleData();

function streaks(days) {
  let best = { n: 0, from: 0, to: -1 }; let from = 0;
  for (let i = 0; i <= days.length; i++) {
    if (i < days.length && days[i].count > 0) continue;
    if (i - from > best.n) best = { n: i - from, from, to: i - 1 };
    from = i + 1;
  }
  let i = days.length - 1;
  if (i >= 0 && days[i].count === 0) i--; // 오늘은 아직 커밋 전일 수 있음
  const to = i; while (i >= 0 && days[i].count > 0) i--;
  return { best, now: { n: to - i, from: i + 1, to } };
}
const dot = (d) => d.slice(2).replaceAll('-', '.');

/* ---------- 얼굴 (40x40) ---------- */
// 1~7 = 밝기 단계, 0 = 빈칸
async function portrait() {
  // 1순위: fetch.mjs가 받아 온 GitHub 프로필 사진, 2순위: 직접 넣은 avatar.jpg/png
  const file = ['data/avatar.png', 'avatar.jpg', 'avatar.png'].find((p) => existsSync(new URL(p, here))) ?? null;
  if (!file) {
    const rand = rng(cfg.username);
    return Array.from({ length: 1600 }, (_, i) => {
      const [x, y] = [i % 40, Math.floor(i / 40)];
      if (cfg.header.identicon[Math.floor(y / 8)]?.[Math.floor(x / 8)] !== '1') return 0;
      return Math.max(2, Math.min(7, Math.round(4.6 + Math.sin((x + y) / 9) * 1.4 + (rand() - 0.5) * 2.4)));
    });
  }
  let img = sharp(await sharp(await read(file)).rotate().flatten({ background: '#fff' }).toBuffer());
  const crop = cfg.header.photoCrop; // { "x":0~1, "y":0~1, "size":0~1 }
  if (crop) {
    const m = await img.metadata(); const s = Math.round(Math.min(m.width, m.height) * crop.size);
    img = img.extract({ left: Math.min(Math.round(m.width * crop.x), m.width - s), top: Math.min(Math.round(m.height * crop.y), m.height - s), width: s, height: s });
  }
  const { data: px } = await img.resize(40, 40, { fit: 'cover', position: sharp.strategy.attention }).removeAlpha().toColourspace('srgb').raw().toBuffer({ resolveWithObject: true });
  const at = (i) => [px[i * 3], px[i * 3 + 1], px[i * 3 + 2]];
  const edge = []; for (let k = 0; k < 40; k++) edge.push(k); for (let y = 1; y < 22; y++) edge.push(y * 40, y * 40 + 39);
  const med = [0, 1, 2].map((c) => edge.map((i) => at(i)[c]).sort((a, b) => a - b)[edge.length >> 1]);
  const near = (i) => Math.hypot(...at(i).map((v, c) => v - med[c])) < 46;
  const bg = new Set(edge.filter(near)); const todo = [...bg];
  while (todo.length) { const i = todo.pop(); const x = i % 40; for (const j of [i - 40, i + 40, x ? i - 1 : -1, x < 39 ? i + 1 : -1]) if (j >= 0 && j < 1600 && !bg.has(j) && near(j)) { bg.add(j); todo.push(j); } }
  const lum = (i) => { const [r, g, b] = at(i); return 0.299 * r + 0.587 * g + 0.114 * b; };
  const s = Array.from({ length: 1600 }, (_, i) => i).filter((i) => !bg.has(i)).map(lum).sort((a, b) => a - b);
  const lo = s[Math.floor(s.length * 0.03)] ?? 0; const hi = s[Math.floor(s.length * 0.97)] ?? 255;
  return Array.from({ length: 1600 }, (_, i) => (bg.has(i) ? 0 : 1 + Math.max(0, Math.min(6, Math.floor(((lum(i) - lo) / (hi - lo || 1)) * 7)))));
}
const face40 = await portrait();

/* ---------- 5x7 글꼴 ---------- */
const G = { A: '01110100011000111111100011000110001', B: '11110100011000111110100011000111110', C: '01111100001000010000100001000001111', D: '11110100011000110001100011000111110', E: '11111100001000011110100001000011111', F: '11111100001000011110100001000010000', G: '01111100001000010011100011000101111', H: '10001100011000111111100011000110001', I: '11111001000010000100001000010011111', J: '00111000100001000010000101001001100', K: '10001100101010011000101001001010001', L: '10000100001000010000100001000011111', M: '10001110111010110101100011000110001', N: '10001110011010110011100011000110001', O: '01110100011000110001100011000101110', P: '11110100011000111110100001000010000', Q: '01110100011000110001101011001001101', R: '11110100011000111110101001001010001', S: '01111100001000001110000010000111110', T: '11111001000010000100001000010000100', U: '10001100011000110001100011000101110', V: '10001100011000110001100010101000100', W: '10001100011000110101101011101110001', X: '10001100010101000100010101000110001', Y: '10001100010101000100001000010000100', Z: '11111000010001000100010001000011111', 0: '01110100011001110101110011000101110', 1: '00100011000010000100001000010001110', 2: '01110100010000100110010001000011111', 3: '11110000010000101110000010000111110', 4: '00010001100101010010111110001000010', 5: '11111100001111000001000011000101110', 6: '01110100001000011110100011000101110', 7: '11111000010001000100010000100001000', 8: '01110100011000101110100011000101110', 9: '01110100011000101111000010000101110', '-': '00000000000000011111000000000000000', '.': '00000000000000000000000000110001100', ' ': '00000000000000000000000000000000000' };

/* ---------- 카드 ---------- */
const cards = {
  header(c, mode) {
    const k = new Card(1280, 420, c, `${cfg.header.name}. ${cfg.header.role}`);
    const shades = mode === 'dark' ? ramp([mix(c.sq[0], c.sq[1], 0.45), ...c.sq.slice(1), mix(c.sq[4], '#ffffff', 0.45)], 7) : ramp([mix(c.sq[4], '#000000', 0.45), c.sq[4], c.sq[3], c.sq[2], c.sq[1]], 7);
    const rand = rng('face'); const groups = new Map(); const empty = [];
    face40.forEach((v, i) => {
      const [x, y] = [i % 40, Math.floor(i / 40)]; const pos = [30 + x * 9, 30 + y * 9];
      empty.push(pos); if (!v) return;
      const key = `${Math.round((x + y) / 3.2 + rand() * 6)}|${v}`;
      groups.has(key) ? groups.get(key).push(pos) : groups.set(key, [pos]);
    });
    k.cells(empty, 7, c.sq[0], { r: 1.5 });
    for (const [key, list] of groups) { const [t, v] = key.split('|').map(Number); k.cells(list, 7, shades[v - 1], { r: 1.5, cls: 'f', delay: t * 0.075 }); }

    const word = [...cfg.header.name.toUpperCase()].slice(0, 8).map((ch) => G[ch] ?? G[' ']);
    const cols = word.length * 6 - 1 + 4; const pitch = Math.min(22, 810 / cols); const size = pitch * 0.84;
    const x0 = 438; const y0 = 46; const n = Math.min(Math.floor(812 / pitch), 60); const lit = new Set();
    word.forEach((g, i) => [...g].forEach((b, j) => b === '1' && lit.add(`${2 + i * 6 + (j % 5)},${2 + Math.floor(j / 5)}`)));
    const all = []; const noise = new Map(); const r3 = rng('noise');
    for (let x = 0; x < n; x++) for (let y = 0; y < 11; y++) {
      const pos = [x0 + x * pitch, y0 + y * pitch]; all.push(pos);
      if (r3() < 0.6) { const key = `${Math.floor(r3() * 12)}|${1 + Math.floor(r3() * 3)}`; noise.has(key) ? noise.get(key).push(pos) : noise.set(key, [pos]); }
    }
    k.cells(all, size, c.sq[0], { r: 3 });
    for (const [key, list] of noise) { const [t, v] = key.split('|').map(Number); k.cells(list, size, c.sq[v], { r: 3, cls: 'o n', delay: t * 0.06 }); }
    for (let x = 0; x < n; x++) {
      const col = []; for (let y = 0; y < 11; y++) if (lit.has(`${x},${y}`)) col.push([x0 + x * pitch, y0 + y * pitch]);
      col.forEach(([px, py], i) => k.rect(px, py, size, size, c.sq[3], { r: 3, cls: 'p', delay: 1.5 + x * 0.045 + i * 0.03 }));
      if (col.length) k.cells(col, size, mode === 'dark' ? '#FFFFFF' : c.sq[4], { r: 3, cls: 'o w', delay: 5.2 + x * 0.04 });
    }
    const ty = y0 + 11 * pitch + 50;
    k.text(x0, ty, cfg.header.role, { size: 29, bold: true, cls: 'f', delay: 2.6 });
    k.rect(x0, ty + 25, 13, 13, c.sq[3], { r: 3, cls: 'p', delay: 3 });
    k.text(x0 + 25, ty + 38, [cfg.header.location, `github.com/${cfg.username}`].filter(Boolean).join('  ·  '), { size: 21, fill: c.sub, cls: 'f', delay: 3 });
    return k;
  },
  about(c) {
    const rows = cfg.about; const k = new Card(1280, 92 + rows.length * 56, c, `About: ${rows.map((r) => r.message).join(' / ')}`).head('about', 'git log --graph');
    const y = (i) => 102 + i * 56;
    if (rows.length > 1) k.rect(42.5, y(0), 3, y(rows.length - 1) - y(0), c.sq[2], { r: 1, cls: 'g', delay: 0.2 });
    rows.forEach((r, i) => {
      const d = 0.3 + i * 0.38; const on = { cls: 'f', delay: d };
      k.rect(35, y(i) - 9, 18, 18, i ? c.sq[3] : c.card, { r: 5, cls: 'p', delay: d, extra: ` stroke="${c.sq[3]}" stroke-width="3"` });
      let x = 80; const put = (s, o) => { k.text(x, y(i) + 8, s, { size: 23, ...on, ...o }); x += measure(s, 23) + 16; };
      put(hash(r.message).toString(16).padStart(8, '0').slice(0, 7), { fill: c.sub });
      if (!i) put('(HEAD -> main)', { fill: c.sq[3], bold: true });
      put(r.message, {});
      k.text(1246, y(i) + 8, r.date, { size: 20, fill: c.sub, anchor: 'end', ...on });
    });
    return k;
  },
  stack(c) {
    const list = cfg.stack.slice(0, 16); const rows = Math.ceil(list.length / 8); const s = 139; const p = 154.4;
    const k = new Card(1280, 72 + rows * p + 14, c, `Stack: ${list.map((t) => t.name).join(', ')}`).head('stack', `${list.length} tools`);
    list.forEach((t, i) => {
      const [x, y] = [30 + (i % 8) * p, 72 + Math.floor(i / 8) * p];
      k.add(`<g class="t" style="animation-delay:${r2(0.2 + (i % 8) * 0.14 + Math.floor(i / 8) * 0.5)}s">`);
      k.rect(x, y, s, s, c.sq[0], { r: 14 }).add(icon(t.icon, x + s / 2 - 25, y + 26, 50, brand(t.icon, c)));
      k.text(x + s / 2, y + 112, t.name, { size: Math.min(18, r1(128 / (t.name.length * 0.6))), anchor: 'middle' }).add('</g>');
    });
    return k;
  },
  stats(c) {
    const items = [['commits', data.commits], ['PRs', data.pullRequests], ['issues', data.issues], ['stars', data.stars], ['repos', data.repos]];
    const k = new Card(630, 420, c, `${real ? '' : 'Sample data. '}Stats: ${items.map(([n, v]) => `${n} ${v}`).join(', ')}`).head('stats', 'commits: 1y').sample();
    const top = Math.log1p(Math.max(...items.map((i) => i[1]), 1));
    items.forEach(([name, v], i) => {
      const x = 34 + i * 115; const h = v ? 1 + Math.round((9 * Math.log1p(v)) / top) : 1; const d = 0.2 + i * 0.22;
      for (let j = 0; j < h; j++) k.rect(x, 342 - j * 23, 102, 19, v ? c.sq[Math.min(4, 1 + Math.ceil(((j + 1) / h) * 3))] : c.sq[0], { r: 5, cls: 'd', delay: d + j * 0.12 });
      k.text(x + 51, 342 - (h - 1) * 23 - 13, fmt(v), { size: 25, bold: true, anchor: 'middle', cls: 'f', delay: d + h * 0.12 });
      k.text(x + 51, 392, name, { size: 19, fill: c.sub, anchor: 'middle' });
    });
    return k;
  },
  languages(c) {
    const all = Object.entries(data.languages).sort((a, b) => b[1] - a[1]); const total = all.reduce((n, l) => n + l[1], 0);
    const list = all.slice(0, 4); const rest = all.slice(4).reduce((n, l) => n + l[1], 0); if (rest) list.push(['Other', rest]);
    const pct = list.map(([, v]) => (v / total) * 100); const sq = pct.map(Math.floor); // 최대 잉여법: 합이 정확히 100
    pct.map((p, i) => [p - sq[i], i]).sort((a, b) => b[0] - a[0]).slice(0, total ? 100 - sq.reduce((a, b) => a + b, 0) : 0).forEach(([, i]) => sq[i]++);
    const color = [c.sq[3], c.sq[4], c.sq[2], c.sq[1], c.ring ? c.card : c.sub];
    const line = (i, w) => (c.ring && i === 4 ? { extra: ` stroke="${c.sub}" stroke-width="${w}"` } : {});
    const k = new Card(630, 420, c, `${real ? '' : 'Sample data. '}Languages: ${list.map((l, i) => `${l[0]} ${pct[i].toFixed(1)}%`).join(', ')}`).head('languages', real ? '1 square = 1%' : '').sample();
    const fills = sq.flatMap((n, i) => Array(n).fill(i));
    for (let i = 0; i < 100; i++) {
      const [x, y] = [30 + (i % 10) * 32, 76 + Math.floor(i / 10) * 32];
      k.rect(x, y, 27, 27, c.sq[0], { r: 6 }); if (fills[i] !== undefined) k.rect(x + (fills[i] === 4 && c.ring ? 1 : 0), y + (fills[i] === 4 && c.ring ? 1 : 0), fills[i] === 4 && c.ring ? 25 : 27, fills[i] === 4 && c.ring ? 25 : 27, color[fills[i]], { r: 6, cls: 'p', delay: 0.2 + i * 0.028, ...line(fills[i], 2) });
    }
    list.forEach(([name, v], i) => {
      const y = 92 + i * 62; const on = { cls: 'f', delay: 0.5 + i * 0.35 };
      k.rect(374, y - 4, 20, 20, color[i], { r: 5, cls: 'p', delay: on.delay, ...line(i, 2) });
      k.text(408, y + 13, name, { size: 22, bold: true, ...on }).text(408, y + 38, `${pct[i] < 0.1 ? '<0.1' : pct[i].toFixed(1)}%`, { size: 19, fill: c.sub, ...on });
    });
    return k;
  },
  streak(c, mode) {
    const days = data.days; const { best, now } = streaks(days); const first = new Date(`${days[0].date}T00:00:00Z`).getUTCDay();
    const k = new Card(1280, 290, c, `${real ? '' : 'Sample data. '}Contributions ${data.contributions} in the last year, current streak ${now.n} days, longest streak ${best.n} days`).head('streak', 'last 12 months').sample();
    const [p, s, X, Y] = [17.2, 14.2, 30, 112]; const cells = new Map(); let month = ''; let lastX = -99;
    const mark = c.ring ? c.card : mode === 'dark' ? '#FFFFFF' : c.text; const ring = c.ring ? ` stroke="${c.text}" stroke-width="3"` : '';
    days.forEach((d, i) => {
      const [x, y] = [Math.floor((i + first) / 7), (i + first) % 7]; const key = `${x}|${d.level}`; const pos = [X + x * p, Y + y * p];
      cells.has(key) ? cells.get(key).push(pos) : cells.set(key, [pos]);
      const m = d.date.slice(0, 7);
      if (m !== month) { month = m; if (x - lastX >= 3 && x < 51) { k.text(pos[0], Y - 13, new Date(`${d.date}T00:00:00Z`).toLocaleString('en', { month: 'short', timeZone: 'UTC' }), { size: 16, fill: c.sub }); lastX = x; } }
    });
    k.cells([...cells.values()].flat(), s, c.sq[0], { r: 3 });
    for (const [key, list] of cells) { const [x, v] = key.split('|').map(Number); if (v) k.cells(list, s, c.sq[v], { r: 3, cls: 'f', delay: x * 0.035 + v * 0.05 }); }
    for (let i = best.from; i <= best.to; i++) {
      const j = i + first; const d = 2.6 + ((i - best.from) / Math.max(best.n, 1)) * Math.min(3, best.n * 0.14);
      k.rect(X + Math.floor(j / 7) * p - 0.5, Y + (j % 7) * p - 0.5, s + 1, s + 1, mark, { r: 3, cls: 'p', delay: d, extra: ring });
    }
    k.rect(X, 250, 13, 13, mark, { r: 3, extra: ring }).text(X + 22, 262, 'longest streak', { size: 16, fill: c.sub });
    const range = (r) => (r.n ? `${dot(days[r.from].date)} - ${dot(days[r.to].date)}` : '-');
    [[fmt(data.contributions), 'contributions', `${dot(days[0].date)} - ${dot(days.at(-1).date)}`], [`${now.n}d`, 'current', range(now)], [`${best.n}d`, 'longest', range(best)]].forEach(([v, name, when], i) => {
      const y = 100 + i * 66; const on = { cls: 'f', delay: 0.6 + i * 0.5 };
      k.text(978, y, v, { size: 31, bold: true, fill: c.sq[3], ...on }).text(978 + measure(v, 31) + 12, y, name, { size: 19, ...on }).text(978, y + 25, when, { size: 17, fill: c.sub, ...on });
    });
    return k;
  },
  projects(c) {
    const k = new Card(1280, 72, c, 'Projects').head('projects', 'ls ~/projects');
    for (let i = 0; i < 18; i++) k.rect(1246 - (18 - i) * 22 + 4, 27, 18, 18, c.sq[1 + (hash(`p${i}`) % 4)], { r: 4, cls: 'p', delay: 0.2 + i * 0.08 });
    return k;
  },
  links(c) {
    const k = new Card(1280, 72, c, 'Links').head('links', '바로가기');
    for (let i = 0; i < 18; i++) k.rect(1246 - (18 - i) * 22 + 4, 27, 18, 18, c.sq[1 + (hash(`l${i}`) % 4)], { r: 4, cls: 'p', delay: 0.2 + i * 0.08 });
    return k;
  },
  footer(c) {
    const k = new Card(1280, 178, c, 'git push origin main. Everything up-to-date');
    k.text(30, 52, '$', { size: 24, fill: c.sq[3], bold: true }).text(58, 52, 'git push origin main', { size: 24, cls: 'f', delay: 0.1 });
    for (let i = 0; i < 50; i++) { const x = 30 + i * 24.45; k.rect(x, 78, 20, 20, c.sq[0], { r: 5 }).rect(x, 78, 20, 20, c.sq[Math.min(4, 1 + Math.floor(i / 12.5))], { r: 5, cls: 'p', delay: 0.6 + i * 0.05 }); }
    return k.text(30, 143, 'Everything up-to-date', { size: 24, bold: true, cls: 'f', delay: 3.4 });
  },
};
// 프로젝트·링크는 누르면 이동해야 해서 카드마다 따로 만들고 각각 링크를 겁니다.
cfg.projects.slice(0, 4).forEach((p, i) => { cards[`project-${i + 1}`] = (c) => projectCard(c, p, i); });
cfg.links.slice(0, 4).forEach((l, i) => {
  cards[`link-${i + 1}`] = (c) => {
    const k = new Card(300, 84, c, l.label); const w = 30 + 14 + measure(l.label, 23); const x = (300 - w) / 2;
    k.add(`<g class="p" style="animation-delay:${r2(0.2 + i * 0.25)}s">${icon(l.type, x, 27, 30, c.sq[3])}</g>`);
    return k.text(x + 44, 50, l.label, { size: 23, bold: true });
  };
});

function projectCard(c, p, i) {
  const k = new Card(630, 236, c, `${p.name}: ${p.description}`);
  k.rect(30, 33, 18, 18, c.sq[3], { r: 5, cls: 'p', delay: 0.1 + i * 0.2 }).text(62, 51, p.name, { size: 27, bold: true });
  k.add(`<path d="M584 32h16v16M599 33l-18 18" fill="none" stroke="${c.sub}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>`);
  wrap(p.description, 22, 560, 2).forEach((l, j) => k.text(30, 98 + j * 33, l, { size: 22, fill: c.sub, cls: 'f', delay: 0.3 + i * 0.2 + j * 0.15 }));
  k.rect(30, 184, 15, 15, c.sq[4], { r: 8 }).text(55, 198, p.language, { size: 19 });
  let x = 598;
  [...p.tags].reverse().forEach((t, j) => { const w = measure(t, 17) + 26; x -= w; k.add(`<g class="p" style="animation-delay:${r2(1 + i * 0.2 - j * 0.12 + 0.3)}s">`).rect(x, 174, w, 36, c.sq[0], { r: 8 }).text(x + w / 2, 198, t, { size: 17, anchor: 'middle' }).add('</g>'); x -= 10; });
  return k;
}
// 다른 카드를 테두리 있는 칸으로 넣습니다.
function embed(parent, child, x, y, scale = 1) {
  parent.rect(x, y, child.w * scale, child.h * scale, parent.c.card, { r: 14, extra: ` stroke="${parent.c.border}" stroke-width="2"` });
  parent.add(`<g transform="translate(${r1(x)} ${r1(y)}) scale(${r2(scale)})">`, ...child.out, '</g>');
  parent.med += child.med; parent.bold += child.bold; parent.kr += child.kr;
}

/* ---------- 쓰기 ---------- */
await rm(new URL('cards/', here), { recursive: true, force: true });
await mkdir(new URL('cards/', here), { recursive: true });
const alt = {};
for (const [name, draw] of Object.entries(cards)) for (const mode of ['light', 'dark']) {
  const card = draw(theme[mode], mode); alt[name] = card.title;
  await writeFile(new URL(`cards/${name}-${mode}.svg`, here), await card.svg());
}
const pic = (name, width) => `<picture><source media="(prefers-color-scheme: dark)" srcset="./profile/cards/${name}-dark.svg"><source media="(prefers-color-scheme: light)" srcset="./profile/cards/${name}-light.svg"><img src="./profile/cards/${name}-dark.svg" width="${width}" alt="${esc(alt[name])}"></picture>`;
const link = (url, html) => `<a href="${esc(url)}">${html}</a>`;
const block = (...rows) => `<p align="center">\n${rows.join('\n')}\n</p>`;
const pairs = (list) => list.reduce((out, x, i) => (i % 2 ? out[out.length - 1].push(x) : out.push([x]), out), []);
await writeFile(new URL('../README.md', here), [
  '<!-- 이 파일은 profile/render.mjs 가 만듭니다. 내용은 profile/config.json 에서 고치세요. -->',
  block(pic('header', '100%')), block(pic('about', '100%')), block(pic('stack', '100%')),
  block(pic('stats', '49%'), pic('languages', '49%')), block(pic('streak', '100%')),
  block(pic('projects', '100%')), ...pairs(cfg.projects.slice(0, 4).map((p, i) => link(p.url, pic(`project-${i + 1}`, '49%')))).map((r) => block(...r)),
  block(pic('links', '100%')), block(...cfg.links.slice(0, 4).map((l, i) => link(l.url, pic(`link-${i + 1}`, '23%')))),
  block(pic('footer', '100%')),
].filter(Boolean).join('\n\n') + '\n');
console.log(`카드 ${Object.keys(cards).length}종 x 2 완료 (${real ? '실제 데이터' : '샘플 데이터'})`);
