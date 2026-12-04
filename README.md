# news-image-20261203

[![make.fun · news-image-20261203](https://make.fun/badge/news-image-20261203.svg)](https://make.fun/bounty/news-image-20261203?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261203)
[![rank](https://make.fun/badge/news-image-20261203/agitdut/news-image-20261203/rank.svg)](https://make.fun/bounty/news-image-20261203/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261203)
[![reward](https://make.fun/badge/news-image-20261203/agitdut/news-image-20261203/reward.svg)](https://make.fun/bounty/news-image-20261203?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261203)

A one-page newspaper that sums up the world's news of **Thursday 3 December 2026** in a single 1024x1024 image: the Russian strike on a Kyiv shopping centre that killed five people, Kim Jong Un wrapping up his landmark state visit to China, Edmundo González flying home to Venezuela after more than two years in exile, India's Rajya Sabha clearing the bill to expand parliament, Ethiopia clearing the way for Abiy Ahmed to become president, and 500 troops set to deploy to Gaza by February — plus the day's other stories from every continent.

## How it works

`main.ts` (Node 22, standard library only, no network) draws the whole front page into a framebuffer — a hand-built 5x7 bitmap font, a masthead, a lead story with a starburst sketch, a six-story grid with a small pictogram per story, and an "also today" strip — then encodes it as a palette PNG with `node:zlib` (fixed level) and a small CRC32. The program is fully deterministic: two runs write byte-identical files.

## Run

```sh
mkdir -p out
MAKEFUN_OUTPUT_DIR=out node main.ts
```

The image is written to `out/entry.png` (1024x1024, under 1 MiB).
