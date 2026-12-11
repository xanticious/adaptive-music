# Editor refactor — implementation status

Last updated: 2025-12-10

Plan of record: [editor-refactor-design.md](./editor-refactor-design.md)

## Summary

Phases **0 through 9** are implemented. The app has a landing page, player, full song editor, and a notes editor with **staff**, **piano roll**, **lead sheet**, **ABC**, **preview**, and **QWERTY piano** (brainstorm + insert).

**Next:** Phase 10 — hardening.

## Phase checklist

| Phase | Status | Notes |
| --- | --- | --- |
| 0 — Tooling | Done | React, XState, Vitest, ESLint, LemmaScript, Vite history fallback |
| 1 — Document model & player lookup | Done | `SongDocument`, import/export, verified `lookup`, `notes`, `metadata`, `assignments` |
| 2 — Shell & landing | Done | Four routes, player host |
| 3 — Song editor | Done | Library, document, dirty/undo, destructive confirms |
| 4 — Editor playback | Done | Transport actor, song/tier/ending audition |
| 5 — Notes editor (piano roll) | Done | `notesEditor` machine, part playback, grid editing |
| 6 — Staff & preview | Done | Staff DnD, shared selection with piano roll, multi-role preview |
| 7 — Lead sheet | Done | Grid, voicing, palette, copy/paste; `leadSheet.ts` Vitest |
| 8 — ABC | Done | `abc.ts`, `AbcEditor.tsx`, Vitest identity |
| 9 — QWERTY piano | Done | `tape.ts`, `PianoKeys.tsx`, LemmaScript commit |
| 10 — Hardening | Not started | Final browser/keyboard pass |

## Phase 9 deliverables (current)

- `tape.ts` — QWERTY map, brainstorm tape append/commit (overlap skip); Vitest; LemmaScript proof deferred (`Note` vs `SpanNote` in emitter)
- `PianoKeys.tsx` — insert + brainstorm modes, octave keys, transport preview, text-field focus exception
- `notesEditor` machine — piano mode, octave base, brainstorm tape state
- `insertChordOnPart`, `commitBrainstormTapeOnPart` document edits

## Phase 7 deliverables

- `leadSheet.ts` — chord symbols from note sets, slash chords, ambiguous cells, palette close voicings; Vitest covered
- `replaceRoleNotesInSpanOnPart` — rewrite one grid cell for a role (chord-aware overlap)
- `LeadSheet.tsx` — two-row grid, column width (¼ / ⅛ / 16th), voicing editor, palette, copy/paste
- Notes editor machine state — column width, selected/voicing cell, chord clipboard
- Harmony default role when opening lead sheet (empty part or harmony has notes)

## Phase 6 deliverables

- `Staff.tsx` — SVG staff, horizontal scroll, duration/rest drag, note drag (time + pitch), same keyboard edits as piano roll
- `Preview.tsx` — read-only one staff per role (melody → harmony → bass → …), clef from median MIDI
- `NotesToolbar.tsx` — draggable duration chips and rest
- `staffDisplay.ts` — preview role order, clef, accidentals; Vitest covered
- `clearNotesSpanOnPart`, `nudgeNotesOnPart` — rest clear and staff drag edits
- View switcher: Staff / Piano roll (ABC disabled until phase 8)

## Post–phase 6 fixes (same milestone)

- **Notes page freeze:** stable `sendNotesEditor()` instead of `.bind()` in `useEffect` dependencies (infinite re-render loop).
- **Notes URL + refresh:** `/editor/notes/{libraryEntryId}/{partId}` (e.g. `builtin:ragtime`, `tier:1`). On load, document is reopened from the library. Imports register a library entry so `file:…` ids work. New unsaved songs use `session:draft`.
- **UI:** role/view chip and toolbar button sizing so labels do not overflow fixed chip width.

## Deviations from design

| Design | Current |
| --- | --- |
| Document not in URL | Notes route includes **library entry id** so refresh restores song + part; in-memory edits on `session:draft` still do not persist across refresh |
| `/editor/notes/:partId` only | Two-segment path; legacy single-segment URLs map to `session:draft` |

## Verification

- `npm run validate` — required before merge; green as of this status file
- LemmaScript: `lookup.ts`, `assignments.ts`, `metadata.ts`, `notes.ts`, `abc.ts` (`abcNotesEquivalent`; print/parse identity via Vitest)
- Manual: phase 6 exit criteria in design doc; full phase 10 pass not yet run

## Risks / follow-ups

- **Ragtime on staff/preview:** large note counts may need bar virtualization if the UI feels sluggish (called out in design).
- **Phase 10:** repeat browser checks on legacy demos + Ragtime after remaining notation surfaces land.