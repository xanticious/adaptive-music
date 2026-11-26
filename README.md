# Adaptive Orchestra (prototype)

Browser prototype for **adaptive in-game music**: layered stems (heartbeat → pad → synth melody → drums → harmony → tutti), queued mood changes with bar interludes, and gameplay SFX. Built with Vite and Tone.js.

**Live site** (after enabling GitHub Pages): `https://xanticious.github.io/adaptive-music/`

## Controls

| Input | Action |
|--------|--------|
| **← / →** | Tempo (BPM) |
| **↑ / ↓** | Layer intensity (0 = silence … 7 = tutti) |
| **Space** or **Cycle mood** | Queue next mood (applies after a one-bar interlude) |
| **1–5** or SFX buttons | Coin, damage, jump, item, low-health sting |

Click **Start / resume** once to unlock audio (browser policy).

## Develop

```bash
npm install
npm run dev
```

For local dev with repo-style paths, use `npm run preview` after build, or temporarily set `base: '/'` in `vite.config.ts`.

## Deploy (GitHub Pages)

1. Repo **Settings → Pages → Build and deployment**: source **GitHub Actions**.
2. Push to `main` — workflow [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) builds and publishes `dist`.

## Next steps (MIDI)

Procedural patterns live in `src/audio/patterns.ts`. To drive real MIDI:

1. Add `.mid` files under `public/score/`.
2. Load with `@tonejs/midi` and schedule note events through the same instrument map in `AdaptiveEngine`.

Layers are gated by `minLayer` so game state maps cleanly to the layer slider.

## License

MIT (prototype — replace score assets before shipping a game).