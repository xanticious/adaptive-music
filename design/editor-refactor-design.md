# Song editor design

This document specifies the landing page, song editor, and notes editor for Adaptive Score, and the song-file and playback changes those pages need. It is the implementation plan for that work.

The current app is a single Vite page. `src/main.ts` constructs an `AdaptiveEngine` and `src/ui/render.ts` paints the player with string templates. Songs are JSON files compiled by `src/audio/songCompile.ts`. The editor adds a second surface on top of that engine. It does not replace the player.

## Locked decisions

These were settled before this document was written.

| Topic | Decision |
| --- | --- |
| First delivery | Landing page, song editor, and notes editor with all four notation views, plus the QWERTY piano (brainstorm and insert). |
| Interludes | Reusable clips, assigned into a matrix of origin tier, target tier, and the measure.beat where the transition happens. A from-tier default and a song-level fallback fill the gaps. |
| Endings | Reusable clips, assigned to a tier at a measure.beat. The ending Play control starts one measure earlier on that tier, then plays the clip. |
| Staff editing | One staff, one role at a time, chosen with a role picker. A separate preview shows every role, one staff per role. |
| Lead sheet | Chord text is not stored. Entering a chord writes note events on a chosen role (default `harmony`). |
| Song playback | One tier at a time. Tier changes play the resolved interlude. Stop plays the resolved ending. Sound-effect buttons are included. |
| Key | Display metadata for the reader and for staff spelling. Notes are absolute pitches. Changing the key does not move them. |
| Persistence | Import JSON and Download JSON. Unsaved edits prompt before the document is replaced. The app does not write the repository. |

## Goals

- Compose songs in the existing JSON score format, including the new assignment data the format needs.
- Edit tiers, interludes, and endings without leaving the browser, then download a file the player can load.
- Offer four views of the same notes: staff, piano roll, lead sheet, and ABC.
- Keep playback faithful to the current player: the active tier’s notes only, an interlude on tier change, an ending on stop.
- Keep the editor maintainable: React renders, XState holds app state, pure functions implement the rules, Vitest and LemmaScript (Dafny) check those functions.

## Non-goals

- Every music-notation feature. The grid is sixteenth notes. A chord is several pitches of one duration on one role. A held bass note under a moving right hand is two roles (two instruments), and the editor will not notate it as one.
- Swing, tuplets, ties as distinct objects, lyrics, dynamics hairpins, or MIDI CC.
- Writing `src/songs/` or `data/songs/` from the browser.
- Rebuilding the audio engine. `AdaptiveEngine`, Tone.js, and the GeneralUser GS soundfont stay. The engine gains a position-aware lookup and the editor calls it.
- Stacking tiers 1..N into one mix. Each tier already stores its own complete pattern (`CompiledTier.pattern` is that tier’s notes). Playback continues to use the selected tier only.
- Accounts, collaboration, or a server.

## Current system

What the editor has to fit.

### File shape today

`SongFileJson` (`src/audio/songSchema.ts`):

- `name`, optional `description`, `key`, `timeSignature`, `loopLengthBars`
- `tiers[]`: `name`, `description`, `items` (thermometer lines), `notes`, optional `mix` per role
- `interludes`: a record of clips (`name`, `lengthBeats`, `notes`)
- `transitions[]`: `{ from, to, interlude }` with no position
- `endings`: a record whose **key** is a position (`"4.1"`) or `"*"` (any position). The value is `{ lengthBeats, notes }`. Endings are not tied to a tier.

`NoteEventJson` is one sounding event: `bar`, optional `beat` (default 1), optional `sixteenth` (default 0), `role`, `duration` in sixteenth notes, optional `gain`, and a pitch as `midi`, `pitch` (`"C4"`), or scale `degree` plus `octave`.

`InstrumentRole` is the instrument list: `melody`, `kick`, `hat`, `snare`, `harmony`, `bass`, `tutti`, `strings_pad`, `cello`, `horns`, `organ`, `synth_lead`, `woodwinds`, `sax`. Mix entries may also name `pad` or `heartbeat`.

### Timing today

`src/audio/songTiming.ts` is the clock the editor must keep using.

- A sixteenth is one tick. A beat is 4 ticks (`TICKS_PER_BEAT`), including in 6/8 and 2/2. “Beat” in `bar.beat` is a quarter-length group, matching `tickToBarBeat`.
- `ticksPerBar`: denominator 4 → `numerator * 4` sixteenths; denominator 8 → `numerator * 2`; denominator 2 → `numerator * 8`. So 4/4 is 16, 3/4 is 12, 6/8 is 12 (beats 1–3), 2/2 is 16 (beats 1–4).
- `lengthBeats` on an interlude or ending is in those quarter-length beats. `beatsToTicks` multiplies by 4.
- Positions in the player and in ending keys are `bar.beat` via `formatBarBeatKey`. The sixteenth is ignored when an ending is chosen.

### Playback today

`compileSong` always installs a synthetic `default` interlude and a synthetic `"*"` ending when the file omits them. Every missing `from → to` pair is filled with `default`.

`resolveTransitionInterlude(song, from, to)` reads that pair and starts the clip at the live playhead (`AdaptiveEngine.beginTierTransition`). The pair has no measure or beat.

`resolveEnding(song, bar, beat)` uses the exact `bar.beat` key, then `"*"`, then the first ending. The tier is not an input. `stop()` while a session is running calls `beginEndCadence()`, which schedules that ending from the current playhead for `lengthTicks`, then hard-stops. Stop with no session running stops immediately.

The active tier contributes `tiers[tier - 1].pattern` only. Tempo locks while a player session is active (`setTempo` returns early). Range is 48–172 BPM, default 108. Master volume defaults to 0.85.

Bundled songs live in `src/songs/*.json`. Ragtime stores `midi`. The demo songs store `degree` / `octave`. Optional `data/songs/*.json` is loaded the same way. The player can also import a JSON file into memory (`addFileSong`).

The player UI (`src/ui/render.ts`) is song select, tempo, start/stop, tier thermometer, tier up / down / reset, a scenario script, per-tier mix, and five sound effects (keys 1–5).

## Pages

The app has four URLs. An XState app machine owns the page and writes the history entry, so refresh and Back restore the page. The open document is memory only; it is not in the URL.

| URL | Page |
| --- | --- |
| `/` | Landing. Two links: Song Player, Song Editor. Short description of each. |
| `/player` | The current player, unchanged in behavior, mounted into a host node. |
| `/editor` | Song editor for the in-memory document. |
| `/editor/notes/:partId` | Notes editor for one tier, one interlude clip, or one ending clip. |

`partId` is a stable id the document assigns (`tier:1`, `interlude:<clipId>`, `ending:<clipId>`). An unknown id returns to `/editor`.

Landing is the new `/`. The player moves from `/` to `/player`. GitHub Pages already serves a single-page build; the host must rewrite unknown paths to `index.html` (the existing Pages workflow gets that fallback when the router is added).

## Document model

The editor does not edit `SongFileJson` in place. It edits a normalized `SongDocument`. Import and export are pure functions at the boundary. Machines store the document and pass it to those functions.

```ts
type ClipId = string
type PartId = `tier:${number}` | `interlude:${string}` | `ending:${string}`

interface SongDocument {
  name: string
  description: string
  /** Display only. Example: "C Major". */
  key: string
  timeSignature: string
  loopLengthBars: number
  tiers: Tier[]
  interludes: Record<ClipId, Clip>
  interludeDefaults: {
    song: ClipId
    byFromTier: Record<number, ClipId>
  }
  /** Assignments of interlude clips into the transition matrix. */
  transitions: InterludeAssignment[]
  endings: Record<ClipId, Clip>
  endingAssignments: EndingAssignment[]
}

interface Tier {
  name: string
  description: string
  items: string[]
  notes: Note[]
  mix: Partial<Record<MixInstrument, number>>
}

interface Clip {
  id: ClipId
  name: string
  lengthBeats: number
  notes: Note[]
}

interface Note {
  bar: number          // 1-based
  beat: number         // 1-based quarter-length beat
  sixteenth: number    // 0..3 inside the beat
  role: InstrumentRole
  midi: number         // 0..127
  duration: number     // sixteenths, >= 1
  gain?: number        // 0..1 when present
}

interface InterludeAssignment {
  id: string
  fromTier: number
  toTier: number
  /** Omitted means "any beat for this pair". */
  at?: BarBeat
  interludeId: ClipId
}

interface EndingAssignment {
  id: string
  /** Omitted means "any tier". Produced by import of legacy keys. */
  tier?: number
  at: BarBeat
  endingId: ClipId
}

interface BarBeat {
  bar: number
  beat: number
}
```

Invariants, all checked by the pure functions and covered by tests:

- Tier numbers are the array index plus one. There is always at least one tier.
- `fromTier !== toTier` on every interlude assignment. Both numbers are in range.
- At most one interlude assignment for a given `(fromTier, toTier, at)` including the “any beat” slot.
- At most one ending assignment for a given `(tier, at)`, where a missing tier is its own key (“any tier”).
- `interludeDefaults.song` and every `byFromTier` value names an interlude clip. The song default always exists.
- Every assignment names a clip that exists.
- A note’s start lies inside its container: a tier uses `loopLengthBars` and the meter; a clip uses `lengthBeats` measured from bar 1 beat 1 of that clip.
- `duration >= 1`. The note may extend past the container; export truncates the sounding length at the container end (see destructive edits).
- A chord is a set of notes on one role with the same start and the same duration. The edit operations preserve that: resizing one note in the set resizes the set.
- Roles may have different rhythms. The editor never links duration across roles.
- `midi` is an integer in 0..127. `gain`, when present, is in 0..1.
- Clip ids are stable. Renaming a clip does not change its id. New ids are a slug of the name, with a numeric suffix on collision.

Rests are empty spans. They are drawn by the views and are not stored. Dragging a rest onto a span deletes notes of the selected role that overlap that span.

## JSON schema and compatibility

Export writes the file the player loads, plus the assignment fields.

```json
{
  "name": "Ragtime",
  "description": "",
  "key": "C Major",
  "timeSignature": "4/4",
  "loopLengthBars": 16,
  "tiers": [
    {
      "name": "Tier 1 — Melody",
      "description": "",
      "items": ["Piano melody"],
      "mix": { "melody": 0.55 },
      "notes": [
        {
          "bar": 1,
          "beat": 1,
          "sixteenth": 0,
          "role": "melody",
          "midi": 76,
          "duration": 2,
          "gain": 0.42
        }
      ]
    }
  ],
  "interludes": {
    "stride": {
      "name": "Stride fill",
      "lengthBeats": 2,
      "notes": []
    }
  },
  "interludeDefaults": {
    "song": "stride",
    "byFromTier": { "2": "stride" }
  },
  "transitions": [
    { "from": 1, "to": 2, "at": "4.1", "interlude": "stride" },
    { "from": 1, "to": 3, "interlude": "stride" }
  ],
  "endings": {
    "hit": {
      "name": "Orchestra Hit",
      "lengthBeats": 2,
      "notes": []
    }
  },
  "endingAssignments": [
    { "tier": 3, "at": "3.3", "ending": "hit" },
    { "at": "4.1", "ending": "hit" }
  ]
}
```

`transitions[].at` omitted means any beat for that pair. `endingAssignments[].tier` omitted means any tier at that beat. `byFromTier` keys are decimal tier numbers.

### Legacy import

A file is legacy when `endingAssignments` is absent. That covers every bundled song.

- Notes with `midi` or `pitch` become `midi`. Notes with `degree` / `octave` become `midi` through `degreeToMidi` and the file’s key at import time. After import, the key and the pitches are independent. Export writes `midi` only.
- Interlude clips are kept. Their record key becomes the clip id. If the file has no interludes, the synthetic “Default fill” clip is created with id `default`, matching `compileSong` today.
- Each `{ from, to, interlude }` becomes an any-beat assignment.
- `interludeDefaults.song` becomes `default` when that clip exists, otherwise the first clip. `byFromTier` starts empty. The compiler’s old behavior (every missing pair uses `default`) is reproduced by the song fallback, so import does not materialize a row for every pair.
- Each ending record entry whose key matches `bar.beat` becomes a clip (id derived from the key, name “Ending 4.1”) plus an any-tier assignment at that position. The `"*"` entry becomes the fallback clip. The player’s fallback, when the file has no explicit fallback, is the same synthetic ending `compileSong` uses today, stored as a clip named “Default ending” and used as the ending fallback. A new field `endingFallback: ClipId` on the document records it. Export writes it as an assignment only when the user created real assignments; the player still synthesizes `"*"` when a file has no ending assignments and no fallback of its own. See “Ending fallback” below.

A file is current when `endingAssignments` is present (it may be empty). Current files are read as written. `degree` notes are still baked to MIDI.

`interludeDefaults` may be absent on a current file; the importer then uses the same fallback rules as a legacy file.

### Ending fallback

Legacy playback always has some ending, because `compileSong` inserts `"*"`. The document keeps one fallback clip id (`endingFallback`) so Stop never has an empty resolution.

- Export of a document that still has only the untouched synthetic fallback omits `endings` and `endingAssignments`, so the player’s existing synthesis is unchanged.
- Export of a document the user edited (any ending clip or assignment added, removed, or renamed, or the fallback clip’s notes changed) writes the `endings` library, `endingAssignments`, and a fallback by also writing an endings entry the player can select. The player change in this work teaches it the new fields, so exported files do not need a parallel `"*"` key. Until that player change ships, export also writes `"*"` as a copy of the fallback clip. The plan puts the player change in the same phase as export, so the duplicate `"*"` is unnecessary once that phase lands. Do not write both.

### What export leaves alone

Round-trip of a legacy file that the user opened and downloaded without edits produces a file `compileSong` accepts: same tiers and notes (degrees baked to MIDI, so the bytes are not identical), same interlude clips, same any-beat transitions, and no ending matrix. Pitch is preserved. Degree spelling is not.

## Lookup

Both functions are pure. `compileSong` stores their inputs in an index the engine can call. The editor calls the same functions on the document so audition and the player cannot drift.

### Interlude

```
resolveInterlude(song, fromTier, toTier, bar, beat) -> clip id
```

1. An assignment with that `fromTier`, `toTier`, and `at`.
2. An assignment with that pair and no `at`.
3. `interludeDefaults.byFromTier[fromTier]`.
4. `interludeDefaults.song`.

The sixteenth under the playhead is ignored. The beat is the quarter-length beat from `tickToBarBeat`.

If two assignments claim the same slot, import keeps the last and the editor marks the document with a non-fatal warning. New edits cannot create a duplicate; the add operation refuses the slot.

`fromTier === toTier` never looks up an interlude. The engine already no-ops that case when no interlude is playing.

Playback is unchanged in *when* it starts: the user (or the scenario script) changes tier, and the clip starts at the current playhead. The matrix chooses *which* clip. The interlude does not wait until its `at` beat arrives, and it does not fire by itself when the playhead reaches that beat.

### Ending

```
resolveEnding(song, tier, bar, beat) -> clip id
```

1. An assignment with that `tier` and `at`.
2. An assignment with no tier and that `at`.
3. `endingFallback`.

This replaces `resolveEnding(song, bar, beat)`. Call sites pass the active tier. For a legacy file with a `"4.1"` key, step 2 hits. For a file with only `"*"`, step 3 hits. Audible behavior of bundled songs stays the same.

## Import, export, and dirty state

- **Open.** The song picker lists bundled songs, `data/songs` when present, and files imported this session. Choosing one replaces the document.
- **Import JSON.** File picker, parse, import function, replace the document. A parse error names the problem and leaves the current document in place.
- **New song.** 4/4, key `"C Major"`, 8 bars, one tier named `"Tier 1"` with no notes, one interlude clip `"Default fill"` (id `default`, `lengthBeats` 1, no notes) set as the song default, `endingFallback` set to a `"Default ending"` clip (`lengthBeats` 2, no notes), no assignments.
- **Download.** `exportSong(document)` then a browser download named from a slug of `name` (`ragtime.json`). Download clears the dirty flag. It does not clear the undo stack.
- **Dirty.** Any document edit sets dirty. Replacing the document (picker, import, new) while dirty opens a dialog: Download, Discard, Cancel. Cancel leaves the document and the page where they are. Navigation from `/editor` to `/` or `/player` uses the same dialog. Navigation into the notes editor is the same document and does not prompt.
- There is no localStorage autosave and no dev-server write API.

Undo and redo are document-level, stored on the editor machine (a bounded stack of documents, 100 entries). Playback position is not part of the document and is not undone. Undo is available in the song editor and the notes editor.

## Destructive edits

Each of these goes through a confirm dialog that states the consequence. Cancel leaves the document unchanged.

| Edit | When it asks | What it changes |
| --- | --- | --- |
| Time signature | Any tier, interlude, or ending contains a note | Deletes every note. Copy: “Changing time signature will remove all notes. Delete / Cancel”. Then drops interlude and ending assignments whose beat is greater than the new beats-per-bar. Clip and tier structure stays. |
| Loop length | The new bar count is smaller and some tier note starts past it | Deletes tier notes that start past the new end. Truncates a note that starts inside and whose duration would pass the end, so its last sixteenth is the last sixteenth of the new loop. |
| Clip length | The new `lengthBeats` cuts off a note that starts inside the clip | Same truncate-or-delete rule, measured from the start of the clip. |
| Delete tier | Always | Removes the tier, renumbers later tiers, rewrites `fromTier`, `toTier`, `byFromTier`, and ending assignments. The dialog lists how many assignments move and how many become invalid (a from-tier equal to its to-tier after the renumber) and will be deleted. |
| Delete role from a part | The role has notes in that part | Deletes that role’s notes in that part only. Mix entry for that role on that tier is removed. |
| Delete a clip | The clip is referenced by an assignment, a from-tier default, the song default, or the ending fallback | The dialog offers Delete references, or Cancel. The song-default interlude and the ending fallback cannot be deleted; they can be cleared of notes and renamed. The user creates another clip and points the default at it first. |
| Key | Never | Metadata only. Staff signature and diatonic spelling update. MIDI values stay. |

Changing the time signature or the loop length while a transport is running stops the transport first, inside the same confirmed action.

## Song editor

One scrolling page. Sections appear in this order. The page heading is the song name. A dirty marker sits next to it. Download, Import, and New are in the header.

### Source

Song picker, Import JSON, New song. The picker labels bundled songs and session imports so a downloaded-then-imported file is distinguishable from the bundled original.

### Metadata

Name, description, key (text, stored as typed, parsed with the existing `parseKey` for display; an unparseable key is kept and the staff treats it as C major while showing the raw string), time signature (the presets `2/2`, `2/4`, `3/4`, `4/4`, `6/8`, plus the current free-string allowance), loop length in bars (integer ≥ 1).

### Song playback

Start, Stop, master volume, tempo, tier up, tier down, reset to tier 1, and the five sound-effect buttons with the same labels and `1`–`5` shortcuts as the player.

- Start begins at the current playhead on the selected tier, or at bar 1 beat 1 if the transport has never started.
- Tempo uses the player range and locks while this transport is running, including during an interlude or an ending cadence.
- Tier up / down / reset call the same transitions as the player, with the interlude chosen by `resolveInterlude` at the current bar and beat.
- Stop during a session plays the ending from `resolveEnding` for the active tier and the current bar and beat, starting at the playhead (the player’s current cadence, not the “one measure earlier” audition).
- Master volume is the single output gain. Tier audition and the notes editor share it.
- The status line uses the existing playhead formatter: bar, beat, tier, and “transition” or “ending” when those phases are active. During a transition it also names the clip.

The scenario script box stays on the player page. It is not duplicated in the editor.

### Tiers

A tier picker (the thermometer is acceptable here and should stay visually consistent with the player) plus Add tier and Remove tier. Add appends a tier named `"Tier N"` with empty notes and copies nothing from the previous tier.

Selected tier fields: name, description, thermometer `items` (an editable list of strings; empty falls back to role names at compile time, as `tierItems` does today), roles, and a mix slider per role in the tier. Adding a role adds the default mix from `DEFAULT_BY_ROLE`. Removing a role confirms when notes exist.

Tier playback: Start, Stop, its own tempo, and the shared master volume. It plays that tier’s notes from the start of the loop and does not play interludes or endings. It does not change the song-playback tier or the song-playback tempo. Starting tier playback stops song playback, and the reverse. Only one transport runs.

Edit notes navigates to `/editor/notes/tier:N`.

### Endings

Two lists.

- **Clips.** Name, length in beats, usage count, Add, Remove, Edit notes.
- **Assignments.** Columns: Name, Tier, Measure, Beat, Length. Length is the clip’s `lengthBeats`, read-only in the table. Add, Remove, and click-to-edit the assignment (tier, measure, beat, which clip). “Any tier” is shown for a legacy import and can be changed to a specific tier.

Play has no Stop button. A select appears when more than one assignment exists; it lists “Tier 3 at 3.3 · Orchestra Hit”. Play auditions the chosen assignment:

1. Stop any other transport.
2. Seek to one bar earlier on that tier, same beat. In bar 1, seek to bar 1 beat 1.
3. Play that tier’s notes until the assignment beat.
4. Play the ending clip from that beat, for its length, then hard-stop.
5. Status while this runs: `Tier 3 · from measure 2 · ending at 3.3 · Orchestra Hit`.

Edit notes opens the shared clip. The usage count is visible on the clip and on the notes-editor title (“Orchestra Hit · used by 2 assignments”). Editing notes edits every assignment of that clip. Duplicate clip copies notes into a new clip and leaves assignments pointing at the original, so a local variation starts from Duplicate, then reassign.

### Interludes

**Defaults**, above the table: a select for the song fallback, and one select per existing tier labeled “When leaving tier N”.

**Table.** Name, Origin tier, Target tier, Measure, Beat, Length. Blank measure and beat mean any beat for that pair. Add, Remove, click to edit the assignment. Edit notes opens the clip. The same usage count and Duplicate behavior as endings.

The notes editor for a clip edits the library entry, not a single cell of the matrix.

## Notes editor

Header: part name, role picker, view switcher (Staff, Piano roll, Lead sheet, ABC), Preview toggle, link back to the song editor. The role picker lists every `InstrumentRole`. Roles with no notes in this part are still selectable, so the first note can be entered. The picker shows a dot on roles that have notes.

The grid for every view is sixteenth notes. Commands that move or resize do so by one sixteenth. Pitch edits that are “a step” are diatonic in the parsed key; Alt plus up or down moves by one semitone so an accidental is reachable from the keyboard.

Selection is a set of notes in the selected role. Click selects one. Shift-click adds or removes a note when it shares a start time with the selection (the chord). A command that would break the shared duration or the shared start is refused.

Overlap rule: a move or a resize that would make two notes of the same role overlap in time is refused, and the selection stays. Notes of other roles are free to overlap. Growing a duration that would pass the end of the part is refused at the boundary.

### Playback controls

For a **tier** part:

- Play, Stop, Restart
- Start at `bar.beat`, end at `bar.beat` (empty end means the end of the loop)
- Loop
- Play ending when stopping

Play starts at “start at” on this tier and stops at “end at”, then loops if requested. Restart seeks to “start at” and plays. Stop ends playback. When “play ending when stopping” is on, Stop and a natural arrival at “end at” both play the ending resolved for this tier at that bar and beat, using the player cadence (the ending starts at that instant, not one measure earlier). The one-measure lead-in belongs to the ending section’s Play button on the song editor.

For an **interlude** or **ending** part: Play and Stop only. Play starts at the beginning of the clip and stops at the end of the clip. No loop, no lead-in, no chained ending.

Tempo for this page is the tier-audition tempo when the part is a tier, and the song tempo when the part is a clip. Master volume is shared. Entering the notes editor stops whatever transport was running.

### Staff

One staff for the selected role, drawn for the whole part, in the key signature and the meter. Bars are already ruled. The user drops notes into cells; they do not add bars.

Toolbar: note durations from a sixteenth through a whole note (mapped onto the meter’s sixteenth count, so a “whole note” in 3/4 is 12 sixteenths), and a rest of the same durations.

- Drag a duration onto a cell to insert a note at the diatonic pitch nearest the drop point, or a rest that clears that span.
- Drag a note on the staff to move it. The chord moves together when the whole chord is selected; dragging one member moves that member (it leaves the chord).
- Click selects. Up / down: diatonic step. Alt+up / Alt+down: semitone. Left / right: duration minus / plus one sixteenth, applied to the whole chord. Shift+left / Shift+right: move by one sixteenth.
- Delete removes the selection.

The staff shows the key signature from `key` and draws accidentals for MIDI pitches that are not diatonic. Spelling uses sharps for a key `parseKey` treats as a sharp key, and the existing enharmonic table (`Db` displays as `C#`). This is display. The stored value is MIDI.

### Preview

A toggle, not a fifth editing view. It shows one staff per role that has notes in the part, ordered melody, harmony, bass, then the remaining roles in `InstrumentRole` order. The clef is bass when the median MIDI of that role is below 60, otherwise treble. Preview ignores the toolbar and the keyboard editing commands. The role picker still changes which role Play solos; preview playback plays every role in the part. (Solo of the selected role is a later addition and is out of this delivery. Playback of a part plays all of its roles.)

### Piano roll

Rows are MIDI pitches that appear in the part, plus a margin of a fifth above and below. The user can scroll to the rest of 0..127. Columns are sixteenths, with bar and beat markers. Click and drag to create a note of the dragged duration in the selected role. The same selection and arrow-key commands as the staff. The toolbar durations apply here too.

### Lead sheet

The upper row is chord symbols for the **selected role**. The default role when opening the view is `harmony` if that role has notes or if the part has no notes yet; otherwise the role picker wins and the view follows it.

The lower row is beat numbers. A control sets the column width to a quarter (4 sixteenths), an eighth (2), or a sixteenth (1). The display groups columns into bars.

A cell’s symbol is derived from the notes of that role whose start falls in the cell:

- No notes: empty.
- Notes that do not start together or that differ in duration: the cell shows a dot and is not given a symbol. Those notes are edited on the staff or the piano roll.
- A single pitch set of one duration: a symbol spelled against the key. A triad or seventh is named from its pitch classes. The bass is the lowest MIDI in the set. When the bass pitch class is not the root, the symbol is a slash chord (`A/C`).

Clicking a symbol opens a voicing staff for that cell:

- Click a pitch to add or remove it.
- Shift-click selects several of the chord’s notes.
- Up / down moves the selection by an octave, clamped to 0..127.
- Changing the set rewrites the cell’s notes (same start, same duration, selected role) and the symbol updates.
- Choosing a symbol from a small palette (major, minor, dominant 7, major 7, minor 7, diminished, on each diatonic root, plus the current symbol) replaces the cell with a close voicing in a default register around MIDI 60, root in the bass, same start and duration. The user then adjusts on the voicing staff.

Copy and paste on a symbol copy that pitch set and its duration. Paste onto another cell replaces that cell’s notes for the selected role. Paste keeps the voicing, transposed only if the user edited the symbol before copying. There is no separate clipboard format to persist.

Because the symbol is derived, a set that can carry two names uses the spelling that matches the key’s diatonic collection, and otherwise the root closest to the bass. Reloading the file can rename an ambiguous set. The voicing itself round-trips, because it is ordinary notes.

### ABC

One text buffer.

- The header is generated (`X`, `T`, `M`, `L:1/16`, `K`) and is read-only. `L:1/16` matches the grid.
- Below the header, one `V:` voice per role that has notes, plus the selected role even when it is empty. Voice id is the role name.
- The staff (same component as the Staff view) renders the selected role under the text.
- Edits re-parse on blur and on a debounced input. A failed parse marks the line, leaves the document unchanged, and explains the error. A successful parse replaces that voice’s notes in the part. Other voices in the buffer are parsed the same way when they are dirty.
- Metadata changes from the song editor regenerate the header the next time the buffer is built. A dirty ABC buffer is parsed and applied first, so a header refresh does not drop unparsed typing. If the buffer is invalid, the header stays stale until it parses, and a line of status says so.

ABC in this delivery is a single melodic line per voice: pitches, rests, and chords written as ABC chord brackets (`[CEG]`), with durations in sixteenths. Tuplets, grace notes, and inline key changes are rejected with a parse error rather than imported halfway.

### QWERTY piano

The computer keyboard plays pitches. The map is the letter row, octave base C4 until `[` or `]` moves it. Each press of `[` or `]` moves the base by 12 semitones, clamped so every mapped key stays in 0..127.

| Key | Pitch above the base |
| --- | --- |
| `Q` | C |
| `2` | C# |
| `W` | D |
| `3` | D# |
| `E` | E |
| `R` | F |
| `5` | F# |
| `T` | G |
| `6` | G# |
| `Y` | A |
| `7` | A# |
| `U` | B |
| `I` | C (next octave) |
| `9` | C# |
| `O` | D |
| `0` | D# |
| `P` | E |

`[` lowers the octave. `]` raises it. The status line shows the current base note (`C4`).

Two modes, switched explicitly (the mode is editor state, remembered for the session):

**Brainstorm.** Keys sound, and each gesture is appended to a scratch tape: start sixteenth, duration in sixteenths, and the set of MIDI pitches that were down together. Timing comes from the playhead when a transport is playing, and from the tempo clock when it is not, starting at the notes-editor cursor. The tape holds one take, up to the length of the part. Past that, further notes are ignored and the status line says the take is full. Clear empties the tape. Commit writes the tape onto the selected role at the cursor, merging with the overlap rule: a gesture that would overlap existing notes is skipped and named in the status line, and the rest of the take is written. Commit does not clear the tape, so the user can move the cursor and commit again. The score does not change before Commit.

**Insert.** Keys write the selected role at the cursor. Pitches whose key-down overlaps form one chord of one duration. The duration is the current toolbar duration (default a quarter note, 4 sixteenths), not the held time, so a tap and a held key produce the same written value. The cursor then advances by that duration. An insert that would overlap or pass the end of the part is refused, the note sounds anyway, and the status line says it was not written. This is step entry. It stays step entry while a transport is playing: the written position is the cursor, not the playhead. The user moves the cursor, including by pressing Play and hearing the part, then inserts.

Arrow-key editing and the piano share the keyboard. When focus is in a text field (ABC, a metadata input, a chord palette search), piano keys are ordinary text. Elsewhere, the piano mapping wins for the keys in the table, and arrow keys edit the selection.

## Playback integration

`AdaptiveEngine` remains the only audio path. A transport actor sends it commands; the actor does not schedule notes itself.

Engine changes, all required for the player and the editor to share one lookup:

- `resolveInterlude` and `resolveEnding` gain the signatures in “Lookup”. `compileSong` builds an index those functions can run without scanning arrays on each tier change: exact assignments, any-beat pair assignments, from-tier defaults, song default, ending assignments, ending fallback.
- `beginTierTransition` reads the current bar and beat and resolves with them. The clip still starts at `tickInLoop + note.tick`.
- `beginEndCadence` passes the active tier.
- A new audition entry point seeks to an arbitrary bar and beat, plays one tier’s pattern, and optionally arms an ending at a later tick (the ending-section Play button). This is the existing scheduler with a one-shot window, not a second mixer.
- Tier audition and clip audition play a pattern through the same voice path, with mix gains from the tier when the part is a tier, and with the note’s own `gain` when the part is a clip.
- `setTempo` grows a target: song session versus audition. The song session keeps the current lock. Audition tempo is writable while auditioning and does not write the song tempo.

Sound effects keep using `playGameSfx` and the document key.

The player page does not grow new controls. Its tier changes and its Stop become position-aware and tier-aware through the shared functions, which is how bundled songs stay audibly the same.

## Architecture

```
src/main.tsx                     React root, one useSelector on the app machine
src/editor/                      React views. Props are a snapshot and send().
src/player/                      Host that mounts the existing render.ts
src/machines/                    XState machines and the transport actor
src/model/                       Pure document functions. No DOM, no Tone, no XState.
src/audio/                       Existing engine, plus the lookup change
proofs/                          LemmaScript / Dafny artifacts
```

### React

React renders. Components take a snapshot slice and a `send` function. They do not call `useState`, `useReducer`, or `useContext` for document, selection, transport, route, clipboard, piano mode, or form drafts. Field values live in the machine so a re-render cannot revive a stale draft.

Allowed hooks:

- `useSelector` / `useActor` from `@xstate/react`, to subscribe.
- One mount effect in the player host, which calls the existing `mountApp(engine, node)` once and tears it down on unmount.

Event handlers are `send({ type: '...' })` and nothing else. A view that needs a derived label calls a pure function on the snapshot during render.

### Machines

One app machine, spawned when the page loads. Children:

| Machine | Responsibility |
| --- | --- |
| `app` | Page, history sync (`pushState` / `popstate` forwarded as events), which child is active. |
| `library` | Bundled and imported song list. Holds serialized originals so Discard can reload. |
| `document` | The `SongDocument`, dirty flag, undo stack, open confirmations. |
| `songEditor` | Which tier, ending assignment, and interlude assignment is selected. Field-level editing events. |
| `notesEditor` | `partId`, role, view, preview, selection, cursor, toolbar duration, clipboard, piano mode, brainstorm tape, ABC buffer, range playback fields. |
| `transport` | Wraps `AdaptiveEngine`. Events: song start/stop, tier up/down/reset, audition tier, audition clip, audition ending, seek, tempo, master volume, sfx. |

The document machine is the only writer of `SongDocument`. Other machines send it events (`document.edit` with a named operation and its arguments). The machine calls the matching pure function and stores the result. Views never assemble a next document themselves.

Confirmations are states of the document machine (`confirmingTimeSignature`, with the pending signature in context), not window `confirm()`.

The transport actor is an XState callback actor around the existing class. Engine `onStateChange` is forwarded as `transport.snapshot`. React reads that snapshot to paint the status line.

### Pure functions

Everything the machines need as a decision lives in `src/model/` and is written so LemmaScript can see it: no classes, no mutation of inputs, no `any`, no I/O. Return a new document or a result object `{ ok, document, error }`.

| Module | Operations |
| --- | --- |
| `importExport.ts` | Legacy and current import, export, degree-to-MIDI bake. |
| `metadata.ts` | Rename, key, meter wipe, loop-length trim. |
| `tiers.ts` | Add, remove and renumber, items, mix, add/remove role. |
| `clips.ts` | Add, rename, duplicate, delete, length trim, retarget defaults. |
| `assignments.ts` | Add, edit, remove, duplicate-slot refusal. |
| `lookup.ts` | `resolveInterlude`, `resolveEnding`. |
| `notes.ts` | Insert, delete, move, resize, transpose diatonic, transpose chromatic, octave, rest-clear, overlap test, chord grouping. |
| `leadSheet.ts` | Cell analysis, symbol spelling, palette voicing, copy payload. |
| `abc.ts` | Print a part, parse a voice, error positions. |
| `tape.ts` | Append brainstorm gesture, commit with the overlap rule. |
| `ids.ts` | Slugs and collision suffixes. |

`compileSong` calls `resolveInterlude` / `resolveEnding` from `lookup.ts`, or a thin index built by those functions, so the engine and the editor share one implementation. `lookup.ts` stays free of Tone and of DOM.

### TypeScript

Strict mode, the existing `verbatimModuleSyntax` and `erasableSyntaxOnly` constraints, no `any`, no non-null assertions in `src/model/`. The model’s public types are the ones in “Document model”; `SongFileJson` remains the wire type and gains optional fields.

## Verification

### Vitest

Unit tests import `src/model` only. They do not boot React or Tone. Each module above gets a test file. Cases that protect bundled songs:

- A legacy transition with no `at` resolves for every beat of that pair.
- A specific `at` wins over an any-beat assignment, which wins over the from-tier default, which wins over the song default.
- A legacy ending key `"4.1"` resolves for every tier at 4.1 and loses to a tier-specific assignment at 4.1.
- `"*"` and a missing ending library both resolve to the fallback.
- Degree notes in a C major file become the same MIDI `degreeToMidi` produces today, and export writes `midi`.
- Meter wipe removes notes and keeps tier names.
- Deleting tier 2 renumbers tier 3’s assignments.
- A chord resize changes every member. A resize that would overlap is refused and returns the input document.
- Lead-sheet spelling of a C-major triad with E in the bass is `C/E`.
- ABC print then parse of a one-bar melody is the identity.

`npm test` runs Vitest. `npm run build` still runs `tsc` and Vite.

### LemmaScript and Dafny

LemmaScript checks the pure functions. The TypeScript file is the program. `lsc` emits Dafny. The hand-written `.dfy` holds proofs and may only add lemmas, predicates, assertions, and invariants. Generated files (`*.dfy.gen`) are never edited. Proofs do not use `assume` to discharge an obligation the function should actually meet.

Setup, done in the tooling phase:

- Dev dependency `lemmascript`. Dafny installed and on `PATH` (the package does not ship the prover). On Windows, the Dafny release zip or a package manager is fine; the phase records the command that succeeded in the README only if the developer-facing setup would otherwise be undiscoverable. Prefer a one-line note in this design’s phase log inside `design/` rather than expanding the project README unless the setup is required to build. The implementation adds a short “Verification” subsection to the existing README because `npm run verify` will fail without Dafny and contributors need that fact.
- `lemmascript.json` at the repo root with `"proof-dir": "proofs"` and the Dafny backend.
- `LemmaScript-files.txt` listing every verified file.
- `AGENTS.md` at the repo root containing the upstream agent rules: program versus proof, additions-only diff, `lsc check` / `lsc regen`, and the ban on silencing failures with `assume`.
- Scripts: `"verify": "lsc check --backend=dafny"` over the file list, `"verify:regen": "lsc regen --backend=dafny"` for after a signature change.

First verified files, in order, once their APIs settle:

1. `lookup.ts` — resolution order and “no duplicate slot” as a precondition.
2. `notes.ts` — duration stays ≥ 1, chord members share start and duration after resize, refused overlaps return the input, MIDI stays in 0..127.
3. `metadata.ts` — meter wipe leaves zero notes and preserves tier count; loop trim leaves no note starting past the loop.
4. `assignments.ts` — duplicate refusal.
5. `leadSheet.ts` and `abc.ts` after the first four verify cleanly. Their contracts state the spelling and the print/parse identity used in the Vitest list.

Contracts are `//@ requires` and `//@ ensures` on the exported functions. Internal helpers get contracts when a caller’s proof needs them. `lsc check --backend=dafny` is part of the definition of done for each verified file, not a follow-up.

## Tooling

Added in the first phase, wired into `package.json`:

| Tool | Role |
| --- | --- |
| `react`, `react-dom` | Rendering. JSX via the automatic runtime. |
| `@xstate/react`, `xstate` | Machines. v5. |
| `eslint` with `typescript-eslint`, `eslint-plugin-react-hooks` | The hooks plugin is configured to flag `useState` and `useReducer` under `src/editor/` and `src/player/`. |
| `prettier` | Format. ESLint does not restyle. |
| `vitest` | `src/model/**/*.test.ts`. |
| `lemmascript` | Contracts. Dafny is an external binary. |

Typecheck stays `tsc`. Vite keeps bundling. ESLint overrides for `src/model` forbid importing `react`, `tone`, `xstate`, and `src/audio/AdaptiveEngine.ts`. Importing `src/audio/songTiming.ts`, `scales.ts`, and `patterns.ts` (types and the existing pure helpers) is allowed, so timing math is not forked.

`npm run dev`, `npm run build`, `npm test`, `npm run lint`, `npm run verify` are the checks. Prettier runs via `npm run format`.

The existing `style.css` remains the player’s sheet. Editor pages use `src/editor/editor.css`, sharing the same font and color custom properties by importing the player sheet’s variables. The player’s layout does not change to serve the editor.

## Implementation plan

Each phase leaves `npm run dev` usable and the player able to play bundled songs. Later phases depend on earlier ones. Do not start a phase by stubbing a pure function that a previous phase claimed to finish; extend it in place and re-run its tests and `lsc check`.

### Phase 0 — Tooling

- Install the dependencies in “Tooling”. Confirm Dafny runs.
- Add ESLint, Prettier, Vitest, `lemmascript.json`, `LemmaScript-files.txt`, `AGENTS.md`, and the npm scripts.
- Add the `useState` / `useReducer` restriction for editor and player UI folders.
- Add a Vite history fallback for `/player`, `/editor`, and `/editor/notes/*`.
- Move the current mount from `src/main.ts` to a temporary `src/main.tsx` that still only shows the player, so React is proven on the existing page before any new UI. Keep `mountApp` as the renderer of that page.
- Exit: `npm run dev` plays a bundled song, `npm test` runs an empty or smoke suite, `npm run lint` is clean, `lsc` is invocable.

### Phase 1 — Document model, lookup, and the player

This phase is the compatibility hinge. The player starts using the new lookup before the editor can export files.

- Implement `SongDocument`, import (legacy and current), export, and the invariants in `src/model`.
- Implement `lookup.ts` and point `compileSong`, `beginTierTransition`, and `beginEndCadence` at it. Pass the current bar, beat, and tier.
- Bake degrees to MIDI inside compile as well as import, so a legacy file that never passes through the editor still resolves pitches the same way. Compile may keep accepting `degree` on the wire; the sounding pitch is MIDI either way. Export from the editor writes MIDI only.
- Vitest for import, export, lookup, meter wipe, loop trim, tier delete renumber, chord resize, and overlap refusal. The note and metadata operations need to exist here even though no view calls them yet, because the proofs start here.
- LemmaScript contracts and Dafny proofs for `lookup.ts`, `notes.ts`, `metadata.ts`, and `assignments.ts`.
- Exit: bundled songs sound the same (same tier notes, same default interlude on any tier change, same fallback ending on stop). A fixture file with an `at` assignment plays that clip only on that beat and the any-beat clip on other beats. `npm run verify` passes for the four modules.

### Phase 2 — Shell, landing, player route

- `app` machine with the four routes and history.
- Landing page with the two links.
- `/player` hosts `mountApp`. Song select, tempo lock, thermometer, scenario, mix, and sound effects behave as they do today.
- Exit: deep-link `/player` and `/` both load. Back from the player returns to the landing page. Browser check of start, stop, tier change, and one sound effect.

### Phase 3 — Song editor structure

- `library` and `document` machines. Open bundled song, import, new, download, dirty dialog, undo/redo.
- Song editor sections for metadata, tiers, ending clips and assignments, interlude defaults and assignments. Editing calls the phase 1 functions.
- Confirm dialogs for the destructive edits.
- Edit notes buttons navigate to the notes route with the right `partId`. The notes route can render the part name and an empty state in this phase.
- Exit: import `ragtime.json`, change the name, download, re-import, and see the new name and the same MIDI notes. Change time signature on a song with notes, cancel, and see the notes kept; confirm, and see the notes gone. Browser check of add tier, add assignment, duplicate-slot refusal, and the dirty prompt.

### Phase 4 — Editor playback

- `transport` actor around the existing engine, including the one-shot ending audition (seek one bar earlier, play the tier, then the clip).
- Wire song playback, tier playback, ending Play, master volume, both tempos, and the sound-effect buttons.
- Status lines specified in “Song editor”.
- Exit: in the editor, tier up during song playback on a fixture with two interludes plays the clip for that beat. Ending Play on a bar-1 assignment starts at beat 1 and the status line names the tier and the clip. Tier playback does not change the song tempo. Browser check of start, stop, tier up, tier audition, ending audition, and one sound effect.

### Phase 5 — Notes editor, piano roll first

- `notesEditor` machine: role, selection, cursor, toolbar duration, undo routed to the document machine.
- Playback controls for tier parts (range, loop, play ending when stopping) and for clips (play / stop).
- Piano roll as the first complete editing surface, with the overlap rule and chord resize.
- Exit: enter notes on a new tier, reload via download and import, and see the same grid. Arrow keys change pitch and duration. A refused overlap leaves the document identical (covered in Vitest, and tried once in the browser).

### Phase 6 — Staff and preview

- Staff component, toolbar drag and drop, the keyboard commands from “Staff”.
- Preview toggle, one staff per role, clef from median MIDI.
- The piano roll and the staff share selection state, so a note selected on one is selected after switching views.
- Exit: the same notes look consistent on the staff and the roll. Drag a rest and see the span clear. Preview shows melody and bass on separate staves and accepts no drops. Browser check on a desktop width; the staff scrolls horizontally rather than squeezing bars.

### Phase 7 — Lead sheet

- `leadSheet.ts` with Vitest, then LemmaScript once the spelling function is stable.
- The two-row grid, column granularity, voicing staff, palette, copy and paste.
- Exit: enter `C` then `A/C` by moving the bass, download, re-import, and see `C` and `A/C` again. Copy a voiced chord into the next bar and see the same MIDI set. A cell with two durations shows a dot and does not invent a symbol.

### Phase 8 — ABC

- `abc.ts` print and parse, Vitest identity case, then LemmaScript for that identity on a single voice.
- Read-only header, one voice per role, staff under the buffer, error presentation that does not apply a bad parse.
- Exit: print a piano-roll melody, change one pitch in the text, and see the roll update. A syntax error leaves the roll unchanged.

### Phase 9 — QWERTY piano

- `tape.ts` with Vitest for commit-skipping overlaps, then a LemmaScript contract that commit never creates an overlap and never writes outside the part.
- Key map, octave keys, brainstorm and insert modes, focus exception for text fields.
- Exit: brainstorm a two-chord gesture, confirm the score is unchanged, commit, and see both chords on the selected role. Insert advances the cursor by the toolbar duration. Typing in the ABC buffer inserts letters, not pitches. Browser check with focus in and out of the ABC field.

### Phase 10 — Hardening

- Lint clean, `npm test`, `npm run verify`, `npm run build`.
- Browser pass over landing, player, song editor, and each notes view, including the empty new song, a legacy demo (degree notes baked to MIDI), and Ragtime.
- Keyboard pass: staff arrows, piano map, sound effects 1–5 on the song editor, dialog Cancel restoring focus.
- Fix whatever that pass finds. Do not add features the pass inspires.

## File plan

New files, by phase. Existing audio files change only where a phase says so.

| Path | Phase |
| --- | --- |
| `package.json`, `eslint.config.js`, `prettier.config.js`, `vitest.config.ts`, `lemmascript.json`, `LemmaScript-files.txt`, `AGENTS.md` | 0 |
| `src/main.tsx` (replaces `src/main.ts`) | 0 |
| `src/model/*.ts`, `src/model/*.test.ts`, `proofs/**` | 1 |
| `src/audio/songSchema.ts`, `songCompile.ts`, `AdaptiveEngine.ts` | 1 |
| `src/machines/appMachine.ts`, `src/editor/Landing.tsx`, `src/player/PlayerHost.tsx` | 2 |
| `src/machines/documentMachine.ts`, `libraryMachine.ts`, `songEditorMachine.ts`, `src/editor/SongEditor.tsx` and section components | 3 |
| `src/machines/transportActor.ts`, playback sections | 4 |
| `src/machines/notesEditorMachine.ts`, `src/editor/notes/PianoRoll.tsx`, `NotesEditor.tsx` | 5 |
| `src/editor/notes/Staff.tsx`, `Preview.tsx` | 6 |
| `src/model/leadSheet.ts`, `src/editor/notes/LeadSheet.tsx` | 7 |
| `src/model/abc.ts`, `src/editor/notes/AbcEditor.tsx` | 8 |
| `src/model/tape.ts`, `src/editor/notes/PianoKeys.tsx` | 9 |

Staff rendering can use SVG generated from the document. No notation-library dependency in this delivery; a library would own state and fight the “pure functions plus a snapshot” split. If a staff is too slow for Ragtime’s note count, virtualize bars (render the bars in view plus one neighbor) inside the staff component, still driven by the snapshot.

## Browser checks

UI phases are done only after a manual pass in the dev server. The minimum for each phase is listed in its exit criteria. The phase 10 pass repeats them on one legacy demo and on Ragtime.

There is no component-test requirement. A regression in a pure function is a Vitest failure. A regression in a machine transition is a Vitest test that sends events to the machine with no DOM, added when a transition has more than one legal next state (the dirty dialog and the confirm states qualify; add those tests in phase 3).

## Risks

- **Degree bake changes bytes.** Demo JSON rewritten by export will not match git. Pitch at the original key matches. Anyone who edited a demo by changing `key` and expecting degrees to follow will hear the old key’s pitches. That is the locked decision. Import copies the baked document; it does not rewrite `src/songs/` until a person replaces the file by hand.
- **Lookup regressions on bundled songs.** Phase 1’s fixtures include “no assignments, synthetic default” and “no assignments, synthetic ending”, compared against the current `resolveTransitionInterlude` and `resolveEnding` results for every tier pair and a handful of bar.beat positions.
- **LemmaScript and the TypeScript subset.** Contracts stay on small functions that return data. If a function cannot be translated, split it until the part that carries the invariant can. Do not move the invariant into a comment and skip the file.
- **Dafny is not installed.** `npm run verify` fails until it is. Phase 0 does not close while `dafny --version` fails.
- **Ragtime on a staff.** Thousands of notes. Virtualize before optimizing paint elsewhere, and only if the phase 6 browser pass is visibly stuck.
- **ABC drift.** The identity test is the guard. Features ABC cannot express are rejected at parse time and stay on the staff and the piano roll.
- **One engine, two tempos.** The transport actor is the only writer of `Tone.getTransport().bpm`. Song start sets the song tempo; audition start sets the audition tempo; stopping one does not restore the other until the next start.

## Definition of done

- Landing, player, song editor, and notes editor match this document.
- A legacy file imports, plays, and exports to a file that imports again with the same MIDI, the same tier text, and the same transition pairs.
- A new file with a beat-specific interlude and a tier-specific ending plays those clips from the editor and from the player after download and import.
- `npm run lint`, `npm test`, `npm run verify`, and `npm run build` succeed.
- `src/editor` and `src/player` contain no `useState` and no `useReducer`.
- The verified model files have Dafny proofs whose diff from the generated file is additions only.
