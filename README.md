# OpenKrillion 🦐

An independent, open-source Krillion-inspired trivia game, now a fully static site: seven fixed prompts, no server, no database, no accounts.

**Source:** [openkrillion.com-service](https://github.com/VulcanEon/openkrillion.com-service). Application code and original procedural assets are MIT licensed. This project is independent of, and not affiliated with, [krillion.io](https://krillion.io). See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for the separate treatment of fonts and provider icons.

## How the game works

- Every page load starts a fresh dive at prompt 1. There is no run limit.
- The seven prompts live in [public/prompts.mjs](public/prompts.mjs). Edit that file to change them.
- Any non-empty answer is accepted. Prompts 1–6 score 0. Prompt 7 scores 700 and shows its quip, and it has no time limit. Prompts 1–6 have a 25-second limit.
- The game logic runs in the browser ([public/local-api.mjs](public/local-api.mjs)). Settings and the logbook are kept in `localStorage`.

## Run locally

Use Node.js 22 or newer and npm.

```sh
npm ci
npm run build
npm run dev
```

Open `http://localhost:3051`. `npm run build` generates the HTML pages, docs, `robots.txt`, `sitemap.xml` and assets into `public/`. `public/` is the whole site.

## Host it

Upload or point any static host at the `public/` folder after `npm run build`:

- **GitHub Pages / Netlify / Cloudflare Pages:** publish the `public/` directory. For a custom domain, add it in the host's settings and set the DNS records it asks for.
- **Cloudflare Workers (static assets):** `npx wrangler login`, then `npm run deploy`. No database or bucket is needed. [wrangler.jsonc](wrangler.jsonc) only declares the `public/` assets.

Before publishing under your own domain, update `origin` in `src/config.mjs`, then run `npm run build` again so canonical links, `sitemap.xml` and the AI docs use your domain. Analytics only load on the configured production hostname (see `src/config.mjs`).

## Validation

```sh
npm test
npm run build
npm run check
npm run dev            # keep running in a second terminal
npm run test:browser
npm run test:audio
npm run test:mobile
npm run test:art
```

The browser audits drive the static dev server with Playwright. The art audit samples depth zones and outcome effects on desktop and mobile; companion SVGs are generated from original pixel geometry in `scripts/pixel-art.mjs`. The audio audit renders synthesized cues through OfflineAudioContext. The visual fidelity pass is recorded in [docs/fidelity-audit.md](docs/fidelity-audit.md).
