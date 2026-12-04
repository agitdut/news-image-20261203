// news-image-20261203 — one-page newspaper of Thursday 3 December 2026.
// Node 22+, standard library only, no network. Fully deterministic:
// two runs write byte-identical PNG files.
//
// Draws a 1024x1024 front page into a palette framebuffer with a
// hand-built 5x7 bitmap font, then encodes it as a palette PNG using
// node:zlib (fixed level) plus a small CRC32. All text is upper case;
// the font below covers A-Z, 0-9 and the punctuation the page uses.
import * as fs from "node:fs";
import * as path from "node:path";
import { deflateSync } from "node:zlib";

const W = 1024;
const H = 1024;

// ---------- palette ----------
const PAPER = 0;
const INK = 1;
const RED = 2;
const NAVY = 3;
const GREY = 4;
const RULE = 5;
const GOLD = 6;
const DARKRED = 7;
const TEAL = 8;
const PANEL = 9;
const SKY = 10;

const PALETTE: Array<[number, number, number]> = [
  [246, 241, 227], // 0 paper cream
  [20, 20, 20], // 1 ink
  [176, 30, 30], // 2 red
  [31, 58, 110], // 3 navy
  [107, 107, 107], // 4 grey
  [214, 207, 188], // 5 light rule
  [199, 154, 46], // 6 gold
  [122, 18, 18], // 7 dark red
  [14, 94, 82], // 8 teal
  [233, 227, 209], // 9 pale panel
  [196, 220, 232], // 10 pale sky blue
];

// ---------- 5x7 bitmap font ----------
// Each glyph: 7 rows of 5 cells, '#' = on, '.' = off.
const FONT: Record<string, string[]> = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01110", "10001", "10000", "10111", "10001", "10001", "01111"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  J: ["00111", "00010", "00010", "00010", "00010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  "3": ["11111", "00010", "00100", "00010", "00001", "10001", "01110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["01110", "10000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00001", "01110"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
  ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
  ",": ["00000", "00000", "00000", "00000", "01100", "00100", "01000"],
  ":": ["00000", "01100", "01100", "00000", "01100", "01100", "00000"],
  ";": ["00000", "01100", "01100", "00000", "01100", "00100", "01000"],
  "!": ["00100", "00100", "00100", "00100", "00100", "00000", "00100"],
  "?": ["01110", "10001", "00001", "00110", "00100", "00000", "00100"],
  "'": ["00100", "00100", "01000", "00000", "00000", "00000", "00000"],
  '"': ["01010", "01010", "00000", "00000", "00000", "00000", "00000"],
  "-": ["00000", "00000", "00000", "01110", "00000", "00000", "00000"],
  "(": ["00010", "00100", "01000", "01000", "01000", "00100", "00010"],
  ")": ["01000", "00100", "00010", "00010", "00010", "00100", "01000"],
  "/": ["00001", "00010", "00010", "00100", "01000", "01000", "10000"],
  "%": ["11001", "11010", "00010", "00100", "01000", "01011", "10011"],
  "&": ["01100", "10010", "10100", "01000", "10101", "10010", "01101"],
  "+": ["00000", "00100", "00100", "01110", "00100", "00100", "00000"],
  "=": ["00000", "00000", "11111", "00000", "11111", "00000", "00000"],
  "*": ["00000", "10101", "01110", "11111", "01110", "10101", "00000"],
  _: ["00000", "00000", "00000", "00000", "00000", "00000", "11111"],
  "\u00b7": ["00000", "00000", "01100", "01100", "00000", "00000", "00000"],
};

// ---------- framebuffer ----------
const fb = new Uint8Array(W * H); // starts as PAPER (index 0)

function px(x: number, y: number, c: number): void {
  if (x >= 0 && x < W && y >= 0 && y < H) fb[y * W + x] = c;
}

function fillRect(x: number, y: number, w: number, h: number, c: number): void {
  const x0 = Math.max(0, x);
  const y0 = Math.max(0, y);
  const x1 = Math.min(W, x + w);
  const y1 = Math.min(H, y + h);
  for (let yy = y0; yy < y1; yy++) {
    const base = yy * W;
    for (let xx = x0; xx < x1; xx++) fb[base + xx] = c;
  }
}

function hline(x: number, y: number, w: number, c: number, t = 1): void {
  fillRect(x, y, w, t, c);
}

function vline(x: number, y: number, h: number, c: number, t = 1): void {
  fillRect(x, y, t, h, c);
}

function frame(x: number, y: number, w: number, h: number, c: number, t = 2): void {
  hline(x, y, w, c, t);
  hline(x, y + h - t, w, c, t);
  vline(x, y, h, c, t);
  vline(x + w - t, y, h, c, t);
}

// Bresenham line.
function line(x0: number, y0: number, x1: number, y1: number, c: number): void {
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  let x = x0;
  let y = y0;
  for (;;) {
    px(x, y, c);
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y += sy;
    }
  }
}

function thickLine(x0: number, y0: number, x1: number, y1: number, c: number, t = 3): void {
  line(x0, y0, x1, y1, c);
  const r = Math.floor(t / 2);
  for (let i = -r; i <= r; i++) {
    line(x0 + i, y0, x1 + i, y1, c);
    line(x0, y0 + i, x1, y1 + i, c);
  }
}

function circle(cx: number, cy: number, r: number, c: number, filled: boolean): void {
  for (let y = -r; y <= r; y++) {
    for (let x = -r; x <= r; x++) {
      const d2 = x * x + y * y;
      if (filled ? d2 <= r * r : d2 <= r * r && d2 >= (r - 2) * (r - 2)) px(cx + x, cy + y, c);
    }
  }
}

function triangle(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, c: number): void {
  // Filled triangle via scanline interpolation.
  const minY = Math.min(y0, y1, y2);
  const maxY = Math.max(y0, y1, y2);
  for (let y = minY; y <= maxY; y++) {
    const xs: number[] = [];
    const edges: Array<[number, number, number, number]> = [
      [x0, y0, x1, y1],
      [x1, y1, x2, y2],
      [x2, y2, x0, y0],
    ];
    for (const [ax, ay, bx, by] of edges) {
      if ((ay <= y && by > y) || (by <= y && ay > y)) {
        xs.push(ax + ((y - ay) * (bx - ax)) / (by - ay));
      }
    }
    if (xs.length >= 2) {
      const a = Math.min(...xs);
      const b = Math.max(...xs);
      for (let x = Math.ceil(a); x <= Math.floor(b); x++) px(x, y, c);
    }
  }
}

// ---------- text ----------
function textWidth(s: string, scale: number): number {
  return s.length * 6 * scale - scale;
}

function drawChar(x: number, y: number, ch: string, scale: number, c: number): void {
  const g = FONT[ch] ?? FONT["?"]!;
  for (let row = 0; row < 7; row++) {
    const bits = g[row]!;
    for (let col = 0; col < 5; col++) {
      if (bits[col] === "1") fillRect(x + col * scale, y + row * scale, scale, scale, c);
    }
  }
}

function drawText(x: number, y: number, s: string, scale: number, c: number): void {
  let cx = x;
  for (const ch of s) {
    drawChar(cx, y, ch, scale, c);
    cx += 6 * scale;
  }
}

function drawTextCentered(cx: number, y: number, s: string, scale: number, c: number): void {
  drawText(cx - Math.floor(textWidth(s, scale) / 2), y, s, scale, c);
}

// Word-wrap into lines that fit maxW pixels at the given scale.
function wrap(s: string, scale: number, maxW: number): string[] {
  const words = s.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const next = cur === "" ? w : cur + " " + w;
    if (textWidth(next, scale) <= maxW) {
      cur = next;
    } else {
      if (cur !== "") lines.push(cur);
      cur = w;
    }
  }
  if (cur !== "") lines.push(cur);
  return lines;
}

function drawPara(x: number, y: number, s: string, scale: number, c: number, maxW: number, lh: number): number {
  const lines = wrap(s, scale, maxW);
  for (let i = 0; i < lines.length; i++) drawText(x, y + i * lh, lines[i]!, scale, c);
  return y + lines.length * lh;
}

// ---------- pictograms ----------
// Small geometric sketches, one per story, drawn in the panel corner.

function iconBurst(cx: number, cy: number, r: number, c: number): void {
  // Explosion starburst: a strike on a building.
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const x1 = cx + Math.round(Math.cos(a) * r * 0.45);
    const y1 = cy + Math.round(Math.sin(a) * r * 0.45);
    const x2 = cx + Math.round(Math.cos(a) * r);
    const y2 = cy + Math.round(Math.sin(a) * r);
    thickLine(x1, y1, x2, y2, c, 4);
  }
  circle(cx, cy, Math.round(r * 0.42), c, true);
  circle(cx, cy, Math.round(r * 0.2), PAPER, true);
}

function iconTrain(cx: number, cy: number, s: number, c: number): void {
  // Armoured train front: a state visit by rail.
  fillRect(cx - 20 * s, cy - 22 * s, 40 * s, 40 * s, c);
  fillRect(cx - 14 * s, cy - 16 * s, 12 * s, 10 * s, PAPER);
  fillRect(cx + 2 * s, cy - 16 * s, 12 * s, 10 * s, PAPER);
  hline(cx - 20 * s, cy + 2 * s, 40 * s, PAPER, 3);
  circle(cx - 10 * s, cy + 12 * s, 4 * s, GOLD, true);
  circle(cx + 10 * s, cy + 12 * s, 4 * s, GOLD, true);
  hline(cx - 26 * s, cy + 22 * s, 52 * s, c, 3);
  hline(cx - 26 * s, cy + 27 * s, 52 * s, c, 3);
}

function iconPlane(cx: number, cy: number, s: number, c: number): void {
  // Airliner in flight: a return from exile.
  triangle(cx - 26 * s, cy, cx + 4 * s, cy - 8 * s, cx + 4 * s, cy + 8 * s, c);
  thickLine(cx - 2 * s, cy, cx + 26 * s, cy, c, 5);
  triangle(cx + 2 * s, cy - 2 * s, cx + 14 * s, cy - 20 * s, cx + 18 * s, cy - 2 * s, c);
  triangle(cx + 2 * s, cy + 2 * s, cx + 14 * s, cy + 20 * s, cx + 18 * s, cy + 2 * s, c);
  triangle(cx - 22 * s, cy - 2 * s, cx - 14 * s, cy - 14 * s, cx - 12 * s, cy - 2 * s, c);
}

function iconBallot(cx: number, cy: number, s: number, c: number): void {
  // Ballot box with a paper going in: a parliament vote.
  fillRect(cx - 22 * s, cy - 2 * s, 44 * s, 26 * s, c);
  fillRect(cx - 26 * s, cy - 8 * s, 52 * s, 7 * s, c);
  fillRect(cx - 8 * s, cy - 26 * s, 16 * s, 18 * s, PAPER);
  frame(cx - 8 * s, cy - 26 * s, 16 * s, 18 * s, c, 2);
  thickLine(cx - 14 * s, cy + 8 * s, cx - 4 * s, cy + 18 * s, PAPER, 3);
  thickLine(cx - 4 * s, cy + 18 * s, cx + 14 * s, cy - 2 * s, PAPER, 3);
}

function iconStar(cx: number, cy: number, r: number, c: number): void {
  // Five-pointed star: a presidency.
  const pts: Array<[number, number]> = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 === 0 ? r : r * 0.42;
    pts.push([cx + Math.round(Math.cos(a) * rr), cy + Math.round(Math.sin(a) * rr)]);
  }
  for (let i = 0; i < 10; i++) {
    const [x0, y0] = pts[i]!;
    const [x1, y1] = pts[(i + 1) % 10]!;
    thickLine(x0, y0, x1, y1, c, 3);
  }
  circle(cx, cy, Math.round(r * 0.3), c, true);
}

function iconHelmet(cx: number, cy: number, s: number, c: number): void {
  // Peacekeeper helmet: an international force deploying.
  circle(cx, cy - 2 * s, 20 * s, c, false);
  fillRect(cx - 20 * s, cy - 2 * s, 40 * s, 8 * s, c);
  hline(cx - 26 * s, cy + 6 * s, 52 * s, c, 4);
  fillRect(cx - 3 * s, cy - 26 * s, 6 * s, 8 * s, c);
  drawText(cx - 6 * s, cy - 18 * s, "U", 1, PAPER);
}

function iconChip(cx: number, cy: number, s: number, c: number): void {
  // Microchip: export controls on AI chips.
  fillRect(cx - 16 * s, cy - 16 * s, 32 * s, 32 * s, c);
  fillRect(cx - 9 * s, cy - 9 * s, 18 * s, 18 * s, PAPER);
  frame(cx - 9 * s, cy - 9 * s, 18 * s, 18 * s, c, 2);
  for (let i = -1; i <= 1; i++) {
    hline(cx - 24 * s, cy + i * 10 * s, 8 * s, c, 3);
    hline(cx + 16 * s, cy + i * 10 * s, 8 * s, c, 3);
    vline(cx + i * 10 * s, cy - 24 * s, 8 * s, c, 3);
    vline(cx + i * 10 * s, cy + 16 * s, 8 * s, c, 3);
  }
}

// ---------- the page ----------
const M = 32; // margin

function masthead(): void {
  fillRect(0, 0, W, 10, DARKRED);
  drawTextCentered(512, 30, "THE WORLD IN ONE DAY", 6, INK);
  drawTextCentered(512, 84, "THURSDAY, 3 DECEMBER 2026", 4, DARKRED);
  hline(M, 128, W - 2 * M, INK, 3);
  hline(M, 134, W - 2 * M, GOLD, 2);
}

function leadStory(): void {
  const x = M;
  const y = 152;
  const w = W - 2 * M;
  const h = 236;
  fillRect(x, y, w, h, PANEL);
  frame(x, y, w, h, INK, 2);
  // Pictogram on the right.
  iconBurst(x + w - 108, y + 118, 62, RED);
  drawText(x + 20, y + 18, "UKRAINE  \u00b7  LEAD STORY", 2, RED);
  drawText(x + 20, y + 46, "RUSSIAN STRIKE HITS", 4, INK);
  drawText(x + 20, y + 82, "KYIV SHOPPING CENTRE", 4, INK);
  drawPara(
    x + 20,
    y + 128,
    "A RUSSIAN STRIKE ON A SHOPPING CENTRE IN KYIV KILLED FIVE PEOPLE ON THURSDAY, THE THIRD STRAIGHT DAY OF DAYTIME ATTACKS ON THE CAPITAL.",
    2,
    INK,
    w - 260,
    22,
  );
  drawText(x + 20, y + h - 26, "KYIV  \u00b7  FIVE KILLED, THIRD DAY OF DAYTIME STRIKES", 2, GREY);
}

type Story = { kicker: string; head: string; deck: string; icon: (cx: number, cy: number) => void };

function storyCell(x: number, y: number, w: number, h: number, s: Story): void {
  fillRect(x, y, w, h, PAPER);
  frame(x, y, w, h, RULE, 2);
  hline(x + 2, y + 2, w - 4, NAVY, 5);
  s.icon(x + w - 58, y + 46);
  drawText(x + 14, y + 14, s.kicker, 2, RED);
  const headLines = wrap(s.head, 3, w - 130);
  let hy = y + 40;
  for (const ln of headLines.slice(0, 2)) {
    drawText(x + 14, hy, ln, 3, INK);
    hy += 28;
  }
  drawPara(x + 14, hy + 4, s.deck, 2, INK, w - 28, 18);
}

function grid(): void {
  const stories: Story[] = [
    {
      kicker: "CHINA  \u00b7  STATE VISIT",
      head: "KIM ENDS LANDMARK CHINA STATE VISIT",
      deck: "KIM JONG UN TOURED TIANJIN AND HEADED HOME AFTER TALKS WITH XI, THE FIRST SUCH VISIT SINCE 1982.",
      icon: (cx, cy) => iconTrain(cx, cy, 1, NAVY),
    },
    {
      kicker: "VENEZUELA  \u00b7  RETURN FROM EXILE",
      head: "EXILED LEADER FLIES HOME TO VENEZUELA",
      deck: "EDMUNDO GONZALEZ FLEW HOME AFTER MORE THAN TWO YEARS IN EXILE, SAYING HE HOLDS THE PEOPLE'S MANDATE.",
      icon: (cx, cy) => iconPlane(cx, cy, 1, TEAL),
    },
    {
      kicker: "INDIA  \u00b7  PARLIAMENT",
      head: "INDIA SENATE CLEARS SEAT EXPANSION BILL",
      deck: "THE RAJYA SABHA PASSED THE BILL 177-65, RAISING LOK SABHA SEATS TO 850, A THIRD RESERVED FOR WOMEN.",
      icon: (cx, cy) => iconBallot(cx, cy, 1, NAVY),
    },
    {
      kicker: "ETHIOPIA  \u00b7  PRESIDENCY",
      head: "ABIY SET TO BECOME PRESIDENT",
      deck: "LAWMAKERS APPROVED CHANGES LETTING PM ABIY AHMED BECOME PRESIDENT NEXT APRIL, MERGING THE TOP JOBS.",
      icon: (cx, cy) => iconStar(cx, cy, 24, GOLD),
    },
    {
      kicker: "GAZA  \u00b7  PEACE FORCE",
      head: "TROOPS TO DEPLOY TO GAZA BY FEBRUARY",
      deck: "THE US SAID 500 TROOPS FROM AN INTERNATIONAL FORCE WILL DEPLOY TO GAZA WITHIN 60 DAYS.",
      icon: (cx, cy) => iconHelmet(cx, cy, 1, TEAL),
    },
    {
      kicker: "USA  \u00b7  CHIPS AND CHINA",
      head: "HUANG FACES SENATE OVER CHINA CHIPS",
      deck: "JENSEN HUANG TOLD SENATORS NVIDIA CHIPS LIKELY REACHED CHINA AS CONGRESS WEIGHS TIGHTER CONTROLS.",
      icon: (cx, cy) => iconChip(cx, cy, 1, INK),
    },
  ];
  const cw = 472;
  const ch = 158;
  const gx = M;
  const gy = 404;
  const gap = 16;
  for (let i = 0; i < stories.length; i++) {
    const col = i % 2;
    const row = Math.floor(i / 2);
    storyCell(gx + col * (cw + gap), gy + row * (ch + gap), cw, ch, stories[i]!);
  }
}

function alsoToday(): void {
  const y = 922;
  fillRect(M, y, W - 2 * M, 58, NAVY);
  drawText(M + 16, y + 6, "ALSO TODAY", 2, GOLD);
  drawText(M + 16, y + 24, "HOUTHI DEBRIS HITS RIYADH TOWER  \u00b7  UN WARNS OF RECORD EL NINO PEAK", 2, PAPER);
  drawText(M + 16, y + 40, "DENMARK SIGNS NUCLEAR PACT WITH FRANCE  \u00b7  EPSTEIN BILL GOES TO TRUMP", 2, PAPER);
}

function footer(): void {
  drawTextCentered(512, 996, "EVENTS REPORTED ON 3 DECEMBER 2026  \u00b7  REUTERS  \u00b7  AP  \u00b7  BBC", 2, GREY);
}

masthead();
leadStory();
grid();
alsoToday();
footer();

// ---------- PNG encoding ----------
const CRC_TABLE: Uint32Array = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]!) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "ascii");
  data.copy(out, 8);
  out.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, "ascii"), data])), 8 + data.length);
  return out;
}

function encodePng(): Buffer {
  // Scanlines: one filter byte (0 = none) + W palette indices per row.
  const raw = Buffer.alloc(H * (1 + W));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W)] = 0;
    raw.set(fb.subarray(y * W, (y + 1) * W), y * (1 + W) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 3; // color type: palette
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace
  const plte = Buffer.alloc(PALETTE.length * 3);
  PALETTE.forEach(([r, g, b], i) => {
    plte[i * 3] = r;
    plte[i * 3 + 1] = g;
    plte[i * 3 + 2] = b;
  });
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("PLTE", plte),
    chunk("IDAT", idat),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// ---------- run ----------
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
fs.mkdirSync(outDir, { recursive: true });
const png = encodePng();
fs.writeFileSync(path.join(outDir, "entry.png"), png);
if (png.length > 1048576) console.error(`entry.png is ${png.length} bytes (max 1048576)`);
else console.error(`wrote entry.png (${png.length} bytes, ${W}x${H})`);
