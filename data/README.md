# Local data (gitignored)

Place private assets here for local iteration:

- `soundfonts/GeneralUser-GS.sf2` — download from [GeneralUser-GS](https://github.com/mrbumpy409/GeneralUser-GS) (use the repo’s `GeneralUser-GS.sf2` or latest release).
- `songs/*.json` — optional extra song definitions (same schema as `src/songs/*.json`).

Built-in songs ship in [`src/songs/`](../src/songs/). Regenerate demos and Ragtime with:

```bash
npm run generate:songs
```