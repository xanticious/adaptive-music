# LemmaScript verification

TypeScript under `src/model/` is the program. `//@ requires` and `//@ ensures` on exported functions are contracts.

- Run `npm run verify` after editing verified files (`LemmaScript-files.txt`). Listed paths are LemmaScript-friendly slices of the larger `assignments`, `metadata`, and `notes` modules (`assignmentsSlot.ts`, `metadataTrim.ts`, `notesCore.ts`).
- After changing a verified function signature, run `npm run verify:regen`, then update hand-written proofs under `proofs/` so the diff from each `*.dfy.gen` file is **additions only**.
- Never edit `*.dfy.gen` files.
- Do not use `assume` to discharge obligations the TypeScript function should meet.

`npm run verify` runs Dafny via `scripts/with-dafny-env.mjs` (uses `DAFNY_HOME`, default `D:\Programs\dafny` on Windows). Add Dafny to your user `PATH` only if you want the `dafny` CLI available everywhere.