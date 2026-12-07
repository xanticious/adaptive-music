# Adaptive Score (prototype)

Browser prototype for **adaptive in-game music**: songs are **JSON scores** with variable tier counts, reusable transition interludes, per-tier note data and mix, and **GeneralUser GS** via [spessasynth_lib](https://github.com/spessasus/spessasynth_lib). Built with Vite and Tone.js.

**Live site** (after enabling GitHub Pages): `https://xanticious.github.io/adaptive-music/`

## Local soundfont & songs

Private assets live in [`data/`](data/README.md) (gitignored binaries). For GeneralUser GS:

1. Download `GeneralUser-GS.sf2` from [GeneralUser-GS](https://github.com/mrbumpy409/GeneralUser-GS).
2. Save as `data/soundfonts/GeneralUser-GS.sf2`.
3. Run `npm run dev` — status line shows when the bank is loaded. Without the file, the app falls back to built-in synths.

Built-in songs live in [`src/songs/`](src/songs/) (including **Ragtime**). Optional `data/songs/*.json` files also appear in the combobox (see `data/README.md`). Regenerate bundled demos with `npm run generate:songs`.

## Controls

| Input                  | Action                                     |
| ---------------------- | ------------------------------------------ |
| **↑** / **↓**          | Tier up / down (transition interlude)      |
| **Thermometer**        | Click any tier number to jump              |
| **Home**               | Reset to Tier 1 (transition interlude)     |
| **1–5** or SFX buttons | Coin, damage, jump, item, low-health sting |

Choose **song** and **tempo** before **Start** — both stay locked until **Stop** (including while paused with **Rest**).

## Develop

```bash
npm install
npm run dev
npm run validate
```

`npm run validate` runs Prettier check, ESLint, Vitest with **90%** coverage thresholds (statements, branches, functions, lines on required `src/model` and `src/machines` files), colocated test filecheck, LemmaScript/Dafny verification, and `tsc` plus a production Vite build. Run it after each editor phase before merging.

The app boots through React (`src/main.tsx` → `AppRoot`) with XState routing; the player UI is unchanged at `/player`.

### Verification

Formal contracts for core editor model functions use [LemmaScript](https://github.com/midspiral/LemmaScript) and **Dafny 4.x**. `npm run verify` (part of `validate`) prepends `DAFNY_HOME` (default on Windows: `D:\Programs\dafny`) to `PATH` for that command only — you do **not** need a global PATH entry unless you want to run `dafny` directly in a shell.

Set `DAFNY_HOME` if Dafny lives elsewhere (for example `export DAFNY_HOME=/opt/dafny` on Linux).

## Deploy (GitHub Pages)

1. Repo **Settings → Pages → Build and deployment**: source **GitHub Actions**.
2. Push to `main` — workflow [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) builds and publishes `dist`.

## License

MIT (prototype — replace score assets before shipping a game).
