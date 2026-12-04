// news-image-20261203 — a one-page newspaper of Thursday 3 December 2026.
// Draws the whole front page from scratch: paper, masthead, one lead story
// with a drawn scene, six shorter stories, and an "also today" strip.
// Node 22, standard library only, no network, fully deterministic:
// two runs write byte-identical PNGs.
import * as fs from "node:fs";
import * as path from "node:path";
import * as zlib from "node:zlib";

const W = 1024;
const H = 1024;

// ---------------------------------------------------------------- palette
type RGB = [number, number, number];
const PAPER: RGB = [246, 241, 227];
const INK: RGB = [25, 25, 25];
const NAVY: RGB = [27, 42, 74];
const NAVY_SOFT: RGB = [43, 62, 102];
const RED: RGB = [176, 42, 32];
const GOLD: RGB = [198, 148, 44];
const SKY: RGB = [178, 205, 224];
const SMOKE: RGB = [120, 120, 118];
const WHITE: RGB = [250, 250, 246];
const GREY_LINE: RGB = [90, 86, 76];

// ------------------------------------------------- 5x7 bitmap font (mine)
// Every glyph is 7 rows of 5 cells, "#" = ink. Uppercase letters, digits
// and the punctuation this page needs. I drew each cell pattern by hand
// for this page; nothing is copied from a font table.
const FONT: Record<string, string[]> = {
  A: [".###.", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
  B: ["####.", "#...#", "#...#", "####.", "#...#", "#...#", "####."],
  C: [".####", "#....", "#....", "#....", "#....", "#....", ".####"],
  D: ["####.", "#...#", "#...#", "#...#", "#...#", "#...#", "####."],
  E: ["#####", "#....", "#....", "####.", "#....", "#....", "#####"],
  F: ["#####", "#....", "#....", "####.", "#....", "#....", "#...."],
  G: [".####", "#....", "#....", "#.###", "#...#", "#...#", ".###."],
  H: ["#...#", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
  I: [".###.", "..#..", "..#..", "..#..", "..#..", "..#..", ".###."],
  J: ["..###", "...#.", "...#.", "...#.", "...#.", "#..#.", ".##.."],
  K: ["#...#", "#..#.", "#.#..", "##...", "#.#..", "#..#.", "#...#"],
  L: ["#....", "#....", "#....", "#....", "#....", "#....", "#####"],
  M: ["#...#", "##.##", "#.#.#", "#.#.#", "#...#", "#...#", "#...#"],
  N: ["#...#", "##..#", "##..#", "#.#.#", "#..##", "#..##", "#...#"],
  O: [".###.", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  P: ["####.", "#...#", "#...#", "####.", "#....", "#....", "#...."],
  Q: [".###.", "#...#", "#...#", "#...#", "#.#.#", "#..#.", ".##.#"],
  R: ["####.", "#...#", "#...#", "####.", "#.#..", "#..#.", "#...#"],
  S: [".####", "#....", "#....", ".###.", "....#", "....#", "####."],
  T: ["#####", "..#..", "..#..", "..#..", "..#..", "..#..", "..#.."],
  U: ["#...#", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  V: ["#...#", "#...#", "#...#", "#...#", "#...#", ".#.#.", "..#.."],
  W: ["#...#", "#...#", "#...#", "#.#.#", "#.#.#", "##.##", "#...#"],
  X: ["#...#", "#...#", ".#.#.", "..#..", ".#.#.", "#...#", "#...#"],
  Y: ["#...#", "#...#", ".#.#.", "..#..", "..#..", "..#..", "..#.."],
  Z: ["#####", "....#", "...#.", "..#..", ".#...", "#....", "#####"],
  "0": [".###.", "#...#", "#..##", "#.#.#", "##..#", "#...#", ".###."],
  "1": ["..#..", ".##..", "..#..", "..#..", "..#..", "..#..", ".###."],
  "2": [".###.", "#...#", "....#", "...#.", "..#..", ".#...", "#####"],
  "3": ["####.", "....#", "....#", ".###.", "....#", "....#", "####."],
  "4": ["...#.", "..##.", ".#.#.", "#..#.", "#####", "...#.", "...#."],
  "5": ["#####", "#....", "####.", "....#", "....#", "#...#", ".###."],
  "6": [".###.", "#....", "#....", "####.", "#...#", "#...#", ".###."],
  "7": ["#####", "....#", "...#.", "..#..", "..#..", "..#..", "..#.."],
  "8": [".###.", "#...#", "#...#", ".###.", "#...#", "#...#", ".###."],
  "9": [".###.", "#...#", "#...#", ".####", "....#", "....#", ".###."],
  " ": [".....", ".....", ".....", ".....", ".....", ".....", "....."],
  ".": [".....", ".....", ".....", ".....", ".....", ".....", "..#.."],
  ",": [".....", ".....", ".....", ".....", ".....", "..#..", ".#..."],
  ":": [".....", "..#..", ".....", ".....", ".....", "..#..", "....."],
  ";": [".....", "..#..", ".....", ".....", "..#..", "..#..", ".#..."],
  "'": ["..#..", "..#..", ".#...", ".....", ".....", ".....", "....."],
  "-": [".....", ".....", ".....", "#####", ".....", ".....", "....."],
  "(": ["...#.", "..#..", ".#...", ".#...", ".#...", "..#..", "...#."],
  ")": [".#...", "..#..", "...#.", "...#.", "...#.", "..#..", ".#..."],
  "/": ["....#", "...#.", "...#.", "..#..", ".#...", ".#...", "#...."],
  "!": ["..#..", "..#..", "..#..", "..#..", "..#..", ".....", "..#.."],
  "?": [".###.", "#...#", "....#", "...#.", "..#..", ".....", "..#.."],
  "%": ["##..#", "##.#.", "...#.", "..#..", ".#...", "#.##.", "#..##"],
  "&": [".##..", "#..#.", "#..#.", ".#...", "#.#.#", "#..#.", ".##.#"],
  "+": [".....", "..#..", "..#..", "#####", "..#..", "..#..", "....."],
  "=": [".....", ".....", "#####", ".....", "#####", ".....", "....."],
  '"': [".#.#.", ".#.#.", ".....", ".....", ".....", ".....", "....."],
};

// ------------------------------------------------------------ pixel canvas
class Page {
  readonly w = W;
  readonly h = H;
  readonly px = new Uint8Array(W * H * 3);

  constructor() {
    this.fill(PAPER);
  }

  fill(c: RGB): void {
    for (let i = 0; i < this.px.length; i += 3) {
      this.px[i] = c[0];
      this.px[i + 1] = c[1];
      this.px[i + 2] = c[2];
    }
  }

  set(x: number, y: number, c: RGB): void {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const i = (y * W + x) * 3;
    this.px[i] = c[0];
    this.px[i + 1] = c[1];
    this.px[i + 2] = c[2];
  }

  rect(x: number, y: number, w: number, h: number, c: RGB): void {
    const x0 = Math.max(0, x);
    const y0 = Math.max(0, y);
    const x1 = Math.min(W, x + w);
    const y1 = Math.min(H, y + h);
    for (let yy = y0; yy < y1; yy++) {
      for (let xx = x0; xx < x1; xx++) this.set(xx, yy, c);
    }
  }

  frame(x: number, y: number, w: number, h: number, c: RGB): void {
    this.rect(x, y, w, 1, c);
    this.rect(x, y + h - 1, w, 1, c);
    this.rect(x, y, 1, h, c);
    this.rect(x + w - 1, y, 1, h, c);
  }

  hline(x: number, y: number, w: number, t: number, c: RGB): void {
    this.rect(x, y, w, t, c);
  }

  // Bresenham line.
  line(x0: number, y0: number, x1: number, y1: number, c: RGB): void {
    const dx = Math.abs(x1 - x0);
    const dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    let x = x0;
    let y = y0;
    for (;;) {
      this.set(x, y, c);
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

  disc(cx: number, cy: number, r: number, c: RGB): void {
    for (let y = -r; y <= r; y++) {
      for (let x = -r; x <= r; x++) {
        if (x * x + y * y <= r * r) this.set(cx + x, cy + y, c);
      }
    }
  }

  // Filled polygon by scanline fill.
  poly(pts: [number, number][], c: RGB): void {
    let minY = H;
    let maxY = 0;
    for (const [, y] of pts) {
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    for (let y = Math.max(0, minY); y <= Math.min(H - 1, maxY); y++) {
      const xs: number[] = [];
      for (let i = 0; i < pts.length; i++) {
        const [ax, ay] = pts[i];
        const [bx, by] = pts[(i + 1) % pts.length];
        if ((ay <= y && by > y) || (by <= y && ay > y)) {
          xs.push(ax + ((y - ay) * (bx - ax)) / (by - ay));
        }
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const x0 = Math.max(0, Math.ceil(xs[k]));
        const x1 = Math.min(W - 1, Math.floor(xs[k + 1]));
        for (let x = x0; x <= x1; x++) this.set(x, y, c);
      }
    }
  }

  // -- text -------------------------------------------------------------
  glyph(ch: string): string[] {
    return FONT[ch] ?? FONT["?"];
  }

  textWidth(s: string, scale: number): number {
    // 5 cells + 1 cell gap per character, last gap trimmed.
    return s.length === 0 ? 0 : s.length * 6 * scale - scale;
  }

  drawText(s: string, x: number, y: number, scale: number, c: RGB): void {
    let cx = x;
    for (const ch of s) {
      const g = this.glyph(ch);
      for (let r = 0; r < 7; r++) {
        for (let col = 0; col < 5; col++) {
          if (g[r][col] === "#") {
            this.rect(cx + col * scale, y + r * scale, scale, scale, c);
          }
        }
      }
      cx += 6 * scale;
    }
  }

  centered(s: string, y: number, scale: number, c: RGB): void {
    const x = Math.round((W - this.textWidth(s, scale)) / 2);
    this.drawText(s, x, y, scale, c);
  }

  // Greedy word wrap into lines no wider than maxW.
  wrap(s: string, maxW: number, scale: number): string[] {
    const words = s.split(" ");
    const lines: string[] = [];
    let cur = "";
    for (const w of words) {
      const trial = cur === "" ? w : cur + " " + w;
      if (this.textWidth(trial, scale) <= maxW) {
        cur = trial;
      } else {
        if (cur !== "") lines.push(cur);
        cur = w;
      }
    }
    if (cur !== "") lines.push(cur);
    return lines;
  }

  // Draw wrapped text; returns the y just below the last line.
  paragraph(
    s: string,
    x: number,
    y: number,
    maxW: number,
    scale: number,
    c: RGB,
    leading: number,
  ): number {
    const lines = this.wrap(s, maxW, scale);
    let yy = y;
    for (const ln of lines) {
      this.drawText(ln, x, yy, scale, c);
      yy += 7 * scale + leading;
    }
    return yy;
  }
}

// ------------------------------------------------------------------- PNG
const CRC_TABLE: number[] = (() => {
  const t: number[] = [];
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t.push(c >>> 0);
  }
  return t;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const body = Buffer.concat([typeBuf, data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

function encodePng(p: Page): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0; // filter: none
    raw.set(p.px.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", idat),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

// ------------------------------------------------------- the front page
// Layout (1024 x 1024, 32px side margins):
//   masthead band -> date strip -> lead story + drawn scene
//   -> "around the world" grid (2 x 3) -> "also today" strip -> footer.
// Every fact below is from the verified 3 December 2026 list in the brief:
// the Kyiv mall strike (5 killed, third day of daytime strikes); Kim Jong
// Un ending a state visit to China in Tianjin, his first since 1982;
// Gonzalez returning to Venezuela; the Rajya Sabha passing the
// Delimitation Bill 177-65; Ethiopia electing Abiy president; 500 troops
// sent to Gaza; the Senate hearing Nvidia chief Jensen Huang; and the
// "also today" strip (Houthi talks in Riyadh, El Nino, Denmark and
// France, the Epstein bill).

function drawMasthead(p: Page): void {
  // Outer frame, 3px ink.
  p.rect(8, 8, 1008, 3, INK);
  p.rect(8, 1013, 1008, 3, INK);
  p.rect(8, 8, 3, 1008, INK);
  p.rect(1013, 8, 3, 1008, INK);
  // Navy band with the paper name in white.
  p.rect(16, 16, 992, 108, NAVY);
  p.disc(120, 70, 7, GOLD);
  p.disc(904, 70, 7, GOLD);
  p.centered("THE WORLD TODAY", 34, 6, WHITE);
  p.hline(16, 124, 992, 4, GOLD);
  // Date strip: the day this page sums up, in red, unmissable.
  p.centered("THURSDAY 3 DECEMBER 2026", 146, 3, RED);
  p.hline(32, 184, 960, 3, INK);
}

// A small pictogram in a 64 x 64 box, drawn from rectangles, discs and
// polygons only. kind: flag | plane | parliament | ballot | troops | chip.
function drawIcon(p: Page, kind: string, x: number, y: number): void {
  p.frame(x, y, 64, 64, NAVY);
  p.rect(x + 1, y + 1, 62, 62, WHITE);
  if (kind === "flag") {
    p.rect(x + 16, y + 10, 4, 44, INK);
    p.poly(
      [
        [x + 20, y + 10],
        [x + 50, y + 18],
        [x + 20, y + 26],
      ],
      RED,
    );
    p.disc(x + 30, y + 18, 3, GOLD);
    p.rect(x + 12, y + 54, 40, 3, INK);
  } else if (kind === "plane") {
    p.poly(
      [
        [x + 8, y + 34],
        [x + 44, y + 22],
        [x + 56, y + 28],
        [x + 44, y + 34],
        [x + 20, y + 40],
      ],
      NAVY,
    );
    p.rect(x + 26, y + 40, 6, 12, NAVY);
    p.rect(x + 38, y + 36, 6, 10, NAVY);
    p.rect(x + 10, y + 52, 44, 3, INK);
  } else if (kind === "parliament") {
    p.poly(
      [
        [x + 8, y + 26],
        [x + 32, y + 10],
        [x + 56, y + 26],
      ],
      NAVY,
    );
    p.rect(x + 14, y + 30, 6, 18, NAVY);
    p.rect(x + 29, y + 30, 6, 18, NAVY);
    p.rect(x + 44, y + 30, 6, 18, NAVY);
    p.rect(x + 8, y + 48, 48, 4, NAVY);
    p.rect(x + 8, y + 54, 48, 3, INK);
  } else if (kind === "ballot") {
    p.rect(x + 12, y + 24, 40, 28, NAVY);
    p.rect(x + 24, y + 18, 16, 6, RED);
    p.line(x + 16, y + 38, x + 24, y + 46, WHITE);
    p.line(x + 24, y + 46, x + 46, y + 26, WHITE);
    p.line(x + 16, y + 39, x + 24, y + 47, WHITE);
    p.line(x + 24, y + 47, x + 46, y + 27, WHITE);
  } else if (kind === "troops") {
    for (const cx of [20, 32, 44]) {
      p.disc(x + cx, y + 24, 7, NAVY);
      p.rect(x + cx - 9, y + 32, 18, 12, NAVY);
    }
    p.rect(x + 10, y + 48, 44, 3, INK);
  } else {
    // chip
    p.rect(x + 18, y + 18, 28, 28, NAVY);
    p.rect(x + 26, y + 26, 12, 12, GOLD);
    for (const px of [18, 26, 34, 42]) {
      p.rect(x + px, y + 10, 4, 8, INK);
      p.rect(x + px, y + 46, 4, 8, INK);
      p.rect(x + 10, y + px, 8, 4, INK);
      p.rect(x + 46, y + px, 8, 4, INK);
    }
  }
}

// The lead picture: a Kyiv skyline under a burst of light and smoke.
function drawScene(p: Page, x: number, y: number, w: number, h: number): void {
  p.frame(x, y, w, h, INK);
  p.rect(x + 1, y + 1, w - 2, h - 2, SKY);
  // Low sun, top right.
  p.disc(x + w - 52, y + 44, 20, GOLD);
  // Three towers with lit windows.
  const towers: [number, number, number][] = [
    [0, 150, 96],
    [86, 118, 128],
    [210, 104, 78],
  ];
  for (const [tx, tw, th] of towers) {
    const bx = x + 8 + tx;
    const by = y + h - 34 - th;
    p.rect(bx, by, tw, th + 34, NAVY_SOFT);
    for (let wy = by + 10; wy < by + th; wy += 18) {
      for (let wx = bx + 10; wx < bx + tw - 8; wx += 18) {
        p.rect(wx, wy, 6, 8, GOLD);
      }
    }
  }
  // Starburst over the middle tower.
  const cx = x + 168;
  const cy = y + 92;
  const star: [number, number][] = [];
  for (let i = 0; i < 24; i++) {
    const ang = (i * Math.PI) / 12;
    const r = i % 2 === 0 ? 62 : 28;
    star.push([
      Math.round(cx + r * Math.cos(ang)),
      Math.round(cy + r * Math.sin(ang)),
    ]);
  }
  p.poly(star, GOLD);
  const core: [number, number][] = [];
  for (let i = 0; i < 24; i++) {
    const ang = (i * Math.PI) / 12;
    const r = i % 2 === 0 ? 36 : 16;
    core.push([
      Math.round(cx + r * Math.cos(ang)),
      Math.round(cy + r * Math.sin(ang)),
    ]);
  }
  p.poly(core, RED);
  p.disc(cx, cy, 11, WHITE);
  // Smoke drifting right.
  p.disc(x + 236, y + 118, 22, SMOKE);
  p.disc(x + 262, y + 100, 16, SMOKE);
  p.disc(x + 282, y + 122, 12, SMOKE);
  // Ground and caption band.
  p.rect(x + 1, y + h - 34, w - 2, 33, INK);
  p.drawText("KYIV, UKRAINE", x + 14, y + h - 26, 2, WHITE);
}

interface Story {
  icon: string;
  head: string;
  deck: string;
}

const STORIES: Story[] = [
  {
    icon: "flag",
    head: "KIM ENDS STATE VISIT TO CHINA",
    deck: "KIM JONG UN ENDED A STATE VISIT TO CHINA IN TIANJIN, HIS FIRST SINCE 1982.",
  },
  {
    icon: "plane",
    head: "GONZALEZ RETURNS TO VENEZUELA",
    deck: "OPPOSITION LEADER EDMUNDO GONZALEZ CAME HOME TO VENEZUELA.",
  },
  {
    icon: "parliament",
    head: "RAJYA SABHA PASSES DELIMITATION BILL 177-65",
    deck: "INDIA'S UPPER HOUSE PASSED THE BILL BY 177 VOTES TO 65.",
  },
  {
    icon: "ballot",
    head: "ETHIOPIA ELECTS ABIY AS PRESIDENT",
    deck: "PARLIAMENT CHOSE ABIY AHMED AS THE COUNTRY'S PRESIDENT.",
  },
  {
    icon: "troops",
    head: "500 TROOPS SENT TO GAZA",
    deck: "500 TROOPS WERE SENT TO GAZA. REPORTED ON 3 DECEMBER 2026.",
  },
  {
    icon: "chip",
    head: "SENATE HEARS NVIDIA CHIEF HUANG",
    deck: "THE US SENATE QUESTIONED NVIDIA CHIEF JENSEN HUANG.",
  },
];

function drawStoryCell(p: Page, s: Story, x: number, y: number): void {
  drawIcon(p, s.icon, x, y + 2);
  const tx = x + 76;
  const tw = 388;
  let yy = p.paragraph(s.head, tx, y, tw, 2, INK, 4);
  p.paragraph(s.deck, tx, yy + 2, tw, 2, GREY_LINE, 4);
}

function drawFrontPage(p: Page): void {
  drawMasthead(p);

  // ---- lead story (left) + drawn scene (right)
  p.drawText("LEAD STORY", 32, 200, 2, RED);
  p.paragraph(
    "KYIV MALL HIT ON DAY THREE OF DAYLIGHT STRIKES",
    32,
    224,
    600,
    4,
    INK,
    8,
  );
  p.paragraph(
    "FIVE PEOPLE WERE KILLED WHEN A STRIKE HIT A SHOPPING MALL IN KYIV, ON THE THIRD DAY OF DAYTIME ATTACKS ON THE UKRAINIAN CAPITAL.",
    32,
    344,
    600,
    2,
    INK,
    6,
  );
  // Red toll band under the deck.
  p.rect(32, 418, 600, 56, RED);
  p.drawText(
    "5 PEOPLE KILLED AS A MALL IN KYIV IS HIT",
    32 + Math.round((600 - p.textWidth("5 PEOPLE KILLED AS A MALL IN KYIV IS HIT", 2)) / 2),
    439,
    2,
    WHITE,
  );
  drawScene(p, 664, 200, 328, 274);

  // ---- around the world
  p.hline(32, 532, 960, 3, INK);
  p.drawText("AROUND THE WORLD", 32, 548, 2, RED);
  const rowY = [578, 674, 770];
  for (let r = 0; r < 3; r++) {
    if (r > 0) p.hline(32, rowY[r] - 8, 960, 1, GREY_LINE);
    drawStoryCell(p, STORIES[r * 2], 32, rowY[r]);
    drawStoryCell(p, STORIES[r * 2 + 1], 528, rowY[r]);
  }
  p.line(508, 578, 508, 858, GREY_LINE);

  // ---- also today
  p.rect(16, 876, 992, 92, NAVY);
  p.drawText("ALSO TODAY", 48, 892, 3, GOLD);
  p.drawText(
    "HOUTHI TALKS IN RIYADH - EL NINO - DENMARK AND FRANCE - EPSTEIN BILL",
    48,
    932,
    2,
    WHITE,
  );

  // ---- footer
  p.centered("ONE DAY. ONE PAGE. THURSDAY 3 DECEMBER 2026.", 986, 2, GREY_LINE);
}

function main(): void {
  const page = new Page();
  drawFrontPage(page);
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "out";
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, "entry.png"), encodePng(page));
}

main();
