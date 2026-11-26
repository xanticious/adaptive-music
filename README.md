# Adaptive Orchestra (prototype)

Browser prototype for **adaptive in-game music**: layered orchestral stems, live tempo, mode/mood changes, and one-shot SFX. Built with Vite, Tone.js, and [soundfont-player](https://github.com/danigb/soundfont-player) (MusyngKite GM set).

**Live site** (after enabling GitHub Pages): `https://xanticious.github.io/adaptive-music/`

## Controls

| Input | Action |
|--------|--------|
| **← / →** | Tempo (BPM) |
| **↑ / ↓** | Layer intensity (0 = silence … 7 = tutti) |
| **Space** or **Cycle mood** | Rotate mood (major, minor, modes…) |
| **1–5** or SFX buttons | One-shots (timpani, cymbal, horns, etc.) |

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