# LemmaScript verification

TypeScript under `src/model/` is the program. `//@ requires` and `//@ ensures` on exported functions are contracts when LemmaScript supports their translation.

- Run `npm run verify` after editing files listed in `LemmaScript-files.txt`.
- After changing a verified function signature, run `npm run verify:regen`, then update hand-written proofs under `proofs/src/model/*.dfy` so the diff from each `*.dfy.gen` file is **additions only** (extra lemmas and proof bodies).
- Never edit `*.dfy.gen` files.
- Do not use `assume` to discharge obligations the TypeScript function should meet.

Verified phase-1 modules: `lookup.ts`, `assignments.ts`, `metadata.ts`, and `notes.ts`. Higher-level editors (`assignmentsEdit.ts`, `metadataEdit.ts`, `notesEdit.ts`) are covered by Vitest; `assignmentsEdit` duplicate-slot refusal returns the input document unchanged.

`npm run verify` runs Dafny via `scripts/with-dafny-env.mjs` (uses `DAFNY_HOME`, default `D:\Programs\dafny` on Windows).