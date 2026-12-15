# WhatsWrapped

**Open-source, 100% private WhatsApp Group Chat Wrapped.**

🔗 **Live Site:** https://lcarlxx.github.io/WhatsWrapped/

Drop your exported WhatsApp `.txt` or `.zip` chat onto the page and unwrap your group's year — stats, rhythms, receipts, chat twins, interactive quizzes, and downloadable trading cards.

> **Privacy First:** Everything parses and runs **100% locally in your browser** inside a Web Worker. Zero messages, names, or files are ever uploaded to a server.

---

## Features

- **Universal WhatsApp Parser** — Works with iOS, Android, and Desktop exports (`.txt` or `.zip`, 12-hour or 24-hour, `MM/DD/YY` or `DD/MM/YYYY`, multi-line messages, polls, deleted texts, and system events).
- **Non-Blocking Web Worker Engine** — Smoothly crunches 100,000+ messages in seconds without freezing your browser.
- **6-Act Interactive Story (~35–40 slides)**
  - **Act 01 · Opening:** First message, total scale, monthly rhythm, top talkers, interactive room picker, 7×24 heatmap, weekly pulse, peak minute burst, 24-hour clock, night owls vs. early birds, reply network, streaks & silences, conversation killers & necromancers, words of the year, emoji census, group lore & polls, and texting quirks.
  - **Act 02 · Receipts:** Spiciest messages, clapback pairs, left-on-read timer, funniest dogpiles, hottest takes, out-of-context quotes, deleted message autopsy, 3 a.m. texts, and the hype squad.
  - **Act 03 · Palate Cleanser:** Wholesome highlights reel.
  - **Act 04 · Relationships:** Chat twin, reply mate vs. rival, reply speed timer, laugh meter, 3 a.m. co-pilot, and top duos.
  - **Act 05 · Personal:** Pick any member to unlock their stats, 6-axis personality radar & archetype, signature word & emoji, longest monologue, personal roast, and borderless downloadable **Trading Card** (4 themes).
  - **Act 06 · Afterparty:** *Who Said It?* quote quiz, *Predict the Stats*, *Receipts Poll* (each with shuffled answers & downloadable Score Cards), local New Year's resolution capsule, Group Personality Poster, and full animated cast credits.
- **Fast Direct PNG Downloads** — Save any slide, trading card, or quiz score card directly to your device in ~1 second.
- **Optional Local Soundtrack** — Drop your own MP3/M4A files from your device to play shuffled in the background (nothing uploaded).
- **Mobile-Optimized 60fps UI** — GPU-composited transitions, Motion On / Motion Off toggle, and responsive layouts across phones, tablets, and desktops.
- **1-Click Demo Chat** — Try *The Night Owls* synthetic demo chat instantly before exporting your own.

---

## How to Export Your WhatsApp Chat

### iPhone (iOS)
1. Open your group chat and tap the **group name** at the top.
2. Scroll down and tap **Export Chat** → **Without Media**.
3. Save the `.zip` file to Files and drop it into WhatsWrapped.

### Android
1. Open your group chat → tap **⋮** (top right) → **More** → **Export chat**.
2. Choose **Without media** and save the `.txt` or `.zip` file.
3. Drop it into WhatsWrapped.

---

## Local Development

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
npm run preview
```

---

## Deploy Free to GitHub Pages

This repo ships with `.github/workflows/deploy.yml` pre-configured for GitHub Pages (`base: './'` in `vite.config.ts`, so it works on any `https://<username>.github.io/<repo>/` URL out of the box):

1. Push this repo to GitHub on the `main` branch.
2. In your GitHub repository, open **Settings → Pages**.
3. Under **Build and deployment → Source**, select **GitHub Actions**.
4. Push to `main` (or trigger the workflow manually under **Actions**) — your site goes live automatically!

---

## License

[MIT](./LICENSE)
