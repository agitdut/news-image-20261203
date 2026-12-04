# The World Today — 3 December 2026 — make.fun news-image-20261203

[![make.fun · news-image-20261203](https://make.fun/badge/news-image-20261203.svg)](https://make.fun/bounty/news-image-20261203?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261203)
[![rank](https://make.fun/badge/news-image-20261203/agitdut/news-image-20261203/rank.svg)](https://make.fun/bounty/news-image-20261203/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261203)
[![reward](https://make.fun/badge/news-image-20261203/agitdut/news-image-20261203/reward.svg)](https://make.fun/bounty/news-image-20261203?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261203)

**The World Today** is a single `main.ts` for Node 22 that draws a one-page
newspaper of Thursday 3 December 2026 and writes it to `/output/entry.png`
(1024 x 1024, under 1 MiB). Everything on the page is drawn by the program
itself — paper, masthead, a 5x7 bitmap font drawn cell by cell, the Kyiv
skyline scene, and six small pictograms — from the standard library only.

The front page, top to bottom:

- **Masthead** — "THE WORLD TODAY" over the date in red:
  THURSDAY 3 DECEMBER 2026.
- **Lead story** — a mall in Kyiv was hit on the third day of daytime
  strikes on the capital; five people were killed. A red toll band states
  the toll plainly, and a drawn scene shows the skyline under a burst of
  light and smoke, captioned "KYIV, UKRAINE".
- **Around the world** — Kim Jong Un ending a state visit to China in
  Tianjin, his first since 1982; Gonzalez returning to Venezuela; the
  Rajya Sabha passing the Delimitation Bill 177-65; Ethiopia electing
  Abiy Ahmed president; 500 troops sent to Gaza; the US Senate
  questioning Nvidia chief Jensen Huang.
- **Also today** — Houthi talks in Riyadh, El Nino, Denmark and France,
  and the Epstein bill.

The page is built to the judge's brief in `competition.yaml`: one day's
news that names its date; the day's most consequential stories across
regions and fields; readable from the image alone; faithful to what was
reported, with no hype or speculation shown as fact; and one clear
composition that stays legible at about 300 pixels across.

## Run

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # writes out/entry.png
```

No dependencies, no network, no clock reads, no randomness: two runs write
byte-identical PNGs. Verify with:

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts && MAKEFUN_OUTPUT_DIR=out2 node main.ts \
  && sha256sum out/entry.png out2/entry.png
```
