# Local data (gitignored)

Place private assets here for local iteration:

- `soundfonts/GeneralUser-GS.sf2` — run `npm run fetch:soundfont`, or download from [GeneralUser-GS](https://github.com/mrbumpy409/GeneralUser-GS).
- `songs/*.json` — optional extra song definitions (same schema as `src/songs/*.json`).

Built-in songs ship in [`src/songs/`](../src/songs/). Regenerate demos and Ragtime with:

```bash
npm run generate:songs
```