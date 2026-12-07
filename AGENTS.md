# Agent guide — adaptive-music

## Architecture and style

- **React is render-only.** No business logic and no app state in React components (`src/editor/`, `src/player/`, shells). Views subscribe with `@xstate/react` and send events; machines and actors own route, document, selection, transport, and forms.
- **Business logic lives in `src/model/`** (and related pure modules). Implement decisions there as functions that return new data or `{ ok, document, error }`; do not mutate inputs.
- **Formal specs:** Add LemmaScript `//@ requires`, `//@ ensures`, and `//@ verify` on business-logic functions that should be trusted. Files listed in `LemmaScript-files.txt` must pass `npm run verify`.
- **No code comments** in TypeScript/TSX under `src/` (enforced by ESLint). LemmaScript annotations (`//@ …`) are allowed. Prefer clear names and small functions over commentary.
- **Unit tests:** Each non-excluded source file under `src/` must have a colocated `*.test.ts` (see `src/filecheck.test.ts` and `.filecheck.excludes.json`). Pure types, barrels, React shells, and legacy audio/UI may be listed in the excludes file until they gain tests.
- **Coverage:** `npm test` runs Vitest with V8 coverage. Measured files are the same pure modules as in `vitest.config.ts` (`src/model/*` and `src/machines/*` that filecheck requires). Global thresholds are 90% for statements, branches, functions, and lines.
- **After every implementation phase,** run `npm run validate` and fix failures before stopping. Validation must pass cleanly (no warnings treated as success).

## This repository

- **Verified model (LemmaScript + Dafny):** `LemmaScript-files.txt` lists `src/model/lookup.ts`, `assignments.ts`, `metadata.ts`, and `notes.ts`. Higher-level edits live in `assignmentsEdit.ts`, `metadataEdit.ts`, and `notesEdit.ts` and are covered by Vitest.
- **Commands:** `npm run validate` (format check, lint, tests—including filecheck—LemmaScript verify, TypeScript check and Vite build), `npm run verify`, `npm run verify:regen`, `npm test`. Dafny is found via `scripts/with-dafny-env.mjs` (`DAFNY_HOME`, default `D:\Programs\dafny` on Windows).
- **Proof layout:** `lemmascript.json` sets `"proof-dir": "proofs"`. Generated companions live under `proofs/src/model/*.dfy.gen`; edit only the matching `*.dfy`.

The section below is the upstream **LemmaScript** agent rules (from [LemmaScript `AGENTS.md`](https://github.com/midspiral/LemmaScript/blob/main/AGENTS.md)). Follow it whenever you touch `//@` annotations or Dafny proofs.

---

# AGENTS.md (LemmaScript upstream)

Guidance for AI coding agents working on LemmaScript itself or on projects that use it. Human-oriented docs live in [README.md](https://github.com/midspiral/LemmaScript/blob/main/README.md), [SPEC.md](https://github.com/midspiral/LemmaScript/blob/main/SPEC.md), [SPEC_DAFNY.md](https://github.com/midspiral/LemmaScript/blob/main/SPEC_DAFNY.md). This file collects the things that are easy to get wrong if you only read those.

## What LemmaScript is

A verification toolchain for TypeScript. The user writes ordinary TS with `//@ ` annotations. `lsc` generates either:

- **Dafny** — one `.dfy.gen` (always regeneratable) + one `.dfy` (the source of truth where proof additions accumulate). Diff must be additions-only.
- **Lean 4 / Velvet 2** — four files: `.types.lean` + `.def.lean` are generated; `.spec.lean` + `.proof.lean` are hand-written.

Whatever you do, the TS file is the source of truth for _the program_. The hand-written verification files are the source of truth for _the proof_. Don't conflate them.

## Toolchain commands

```sh
npx lsc gen   --backend=dafny path/to/foo.ts   # generate artifacts
npx lsc check --backend=dafny path/to/foo.ts   # gen + verify
npx lsc regen --backend=dafny        path/to/foo.ts   # three-way merge after TS changes
```

Default backend is Dafny. If `lemmascript.json` sets `proof-dir`, Dafny companions live in the mirrored directory (`lsc config` shows it).

After editing `lsc` itself (anything under LemmaScript's `tools/`), run `npm run build` before re-invoking `npx lsc`.

## File-edit boundaries

**Never edit these — they are regenerated from `.ts`:**

- `foo.dfy.gen` (Dafny)

If a generated file is wrong, the fix is in `foo.ts` (or in the LemmaScript emitter), not in the generated file.

**Edit these freely — they hold proofs:**

- `foo.dfy` (Dafny) — copy of `.dfy.gen` plus additions

For Dafny, the diff between `foo.dfy.gen` and `foo.dfy` must be **additions-only**. You may insert helper lemmas, ghost predicates, asserts, and loop invariants, but you may not modify or delete generated lines. Added lines may not use `assume`, `expect`, `decreases *`, `{:axiom}`, or similar escapes to silence obligations. Inside a generated declaration header, added lines may introduce complete `ensures`, `modifies`, `reads`, or `decreases` clauses, but may not add `requires` clauses or extend a generated signature (strengthen preconditions in TypeScript with `//@ requires` instead).

### Function-level `ensures` for caller composition

A TS `//@ ensures` often emits a separate `_ensures` **lemma**; the generated Dafny **function** may carry only `requires`/`decreases`. For caller composition, you may **hand-add `ensures` to the generated Dafny function** as an addition (additions-only).

## Regen, don't rm

When the TS changes and the existing `foo.dfy` needs to absorb the new generated code:

```sh
npx lsc regen --backend=dafny foo.ts
```

Do **not** `rm foo.dfy foo.dfy.gen && npx lsc gen ...` — that drops every proof addition. `regen` does a three-way merge and preserves additions.

## Annotation pitfalls

- **`//@ assume` is not a proof shortcut.** Don't use it to paper over obligations on code you wrote. Characterize valid input in `//@ requires` instead.
- **`//@ havoc` is Dafny-only.** Pair with `//@ assume` only to constrain nondeterministic values.
- **Regex isn't in the model.** Wrap behind `//@ extern` / `//@ havoc` or rewrite without regex.

## Dafny verification workflow

```sh
dafny verify --filter-symbol=lemma_name foo.dfy
```

Run whole-file `dafny verify` (or `npm run verify`) before finishing.

## Brownfield (existing TS codebases)

- Add `//@ verify` to function bodies you want verified. With any `//@ verify` in a file, `lsc` skips unmarked functions.
- **In-place means in-place.** When verifying an existing function, add annotations only; don't refactor production code for the prover.

## When in doubt

- Re-read [SPEC.md](https://github.com/midspiral/LemmaScript/blob/main/SPEC.md) before adding an annotation you haven't used before.
- `lsc extract foo.ts` prints Raw IR JSON when behavior is unexpected.
- If generated output looks wrong, the bug is in LemmaScript's `tools/`, not in the generated text.
