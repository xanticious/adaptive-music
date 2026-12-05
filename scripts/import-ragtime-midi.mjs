import pkg from '@tonejs/midi'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const { Midi } = pkg
const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.join(__dirname, '..')

const MIDI_PATH =
  process.argv[2] ?? 'c:/Users/tonyl/Downloads/virtualpiano-take-1.mid'
const OUT_PATH =
  process.argv[3] ?? path.join(ROOT, 'src/songs/ragtime.json')

const MIDI_BPM = 120
const LOOP_BARS = 16
/** Default session tempo in the app (src/audio/types.ts). */
const SESSION_TEMPO = 108
/** Tempo where the prior grid import sounded correct — scale down to fit SESSION_TEMPO. */
const CALIBRATION_TEMPO = 178
const TIME_SCALE = SESSION_TEMPO / CALIBRATION_TEMPO
const SIX_SEC = 60 / MIDI_BPM / 4
const LOOP_SIXTEENTHS = LOOP_BARS * 16

/** C-major bar roots from legacy ragtime boom-chuck tier. */
const BAR_CHORD = {
  C: { root: 48, chord: [55, 60, 64] },
  F: { root: 41, chord: [48, 53, 57] },
  G: { root: 43, chord: [50, 55, 59] },
}

function chordForBar(bar) {
  if (bar >= 1 && bar <= 4) return BAR_CHORD.C
  if (bar >= 5 && bar <= 8) return BAR_CHORD.F
  if (bar >= 9 && bar <= 12) return BAR_CHORD.C
  if (bar >= 13 && bar <= 16) return BAR_CHORD.G
  return BAR_CHORD.C
}

function secToSix(timeSec) {
  return Math.round((timeSec / SIX_SEC) * TIME_SCALE)
}

function sixToPosition(six) {
  const clamped = Math.max(0, Math.min(six, LOOP_SIXTEENTHS - 1))
  const bar = Math.floor(clamped / 16) + 1
  const tickInBar = clamped % 16
  const beat = Math.floor(tickInBar / 4) + 1
  const sixteenth = tickInBar % 4
  return { bar, beat, sixteenth, six: clamped }
}

function sixFromPosition(bar, beat, sixteenth) {
  return (bar - 1) * 16 + (beat - 1) * 4 + sixteenth
}

function midiToMelodyNotes(midiBytes) {
  const midi = new Midi(midiBytes)
  const raw = midi.tracks
    .flatMap((t) => t.notes)
    .sort((a, b) => a.time - b.time || a.midi - b.midi)

  const events = []
  for (let i = 0; i < raw.length; i++) {
    const n = raw[i]
    const sixStart = secToSix(n.time)
    if (sixStart >= LOOP_SIXTEENTHS) continue
    let sixEnd = secToSix(n.time + n.duration)
    if (i + 1 < raw.length) {
      const sixNext = secToSix(raw[i + 1].time)
      if (sixNext > sixStart) sixEnd = Math.max(sixEnd, sixNext)
    }
    sixEnd = Math.min(sixEnd, LOOP_SIXTEENTHS)
    const durSix = Math.max(1, sixEnd - sixStart)
    const pos = sixToPosition(sixStart)
    events.push({
      bar: pos.bar,
      beat: pos.beat,
      sixteenth: pos.sixteenth,
      role: 'melody',
      midi: n.midi,
      duration: durSix,
      gain: 0.42,
    })
  }

  const barsWithMelody = new Set(events.map((e) => e.bar))
  for (let bar = 1; bar <= LOOP_BARS; bar++) {
    if (barsWithMelody.has(bar)) continue
    const sourceBar = ((bar - 1) % 8) + 1
    for (const e of events.filter((x) => x.bar === sourceBar)) {
      events.push({ ...e, bar })
    }
    barsWithMelody.add(bar)
  }

  return events.sort(
    (a, b) =>
      sixFromPosition(a.bar, a.beat, a.sixteenth ?? 0) -
      sixFromPosition(b.bar, b.beat, b.sixteenth ?? 0)
  )
}

function boomChuckForBar(bar) {
  const { root, chord } = chordForBar(bar)
  const notes = []
  const boomDur = 3
  const chuckDur = 3
  for (const beat of [1, 3]) {
    notes.push({
      bar,
      beat,
      sixteenth: 0,
      role: 'bass',
      midi: root,
      duration: boomDur,
      gain: 0.58,
    })
  }
  for (const beat of [2, 4]) {
    for (const midi of chord) {
      notes.push({
        bar,
        beat,
        sixteenth: 0,
        role: 'harmony',
        midi,
        duration: chuckDur,
        gain: 0.44,
      })
    }
  }
  return notes
}

function buildTier2MelodyPlusBass(melody) {
  const bass = []
  for (let bar = 1; bar <= LOOP_BARS; bar++) {
    bass.push(...boomChuckForBar(bar))
  }
  return [...melody, ...bass]
}

function buildSong(melody) {
  return {
    name: 'Ragtime',
    description:
      '16-bar C major rag — virtual piano melody (quantized for ~108 BPM playback) and boom-chuck bass with chord stacks.',
    key: 'C Major',
    timeSignature: '4/4',
    loopLengthBars: LOOP_BARS,
    interludes: {
      default: {
        name: 'Stride fill',
        lengthBeats: 2,
        notes: [
          {
            bar: 1,
            beat: 1,
            role: 'bass',
            midi: 48,
            duration: 4,
            gain: 0.5,
          },
          {
            bar: 1,
            beat: 2,
            role: 'harmony',
            midi: 60,
            duration: 4,
            gain: 0.4,
          },
          {
            bar: 1,
            beat: 3,
            role: 'melody',
            midi: 76,
            duration: 4,
            gain: 0.38,
          },
        ],
      },
    },
    tiers: [
      {
        name: 'Tier 1 — Melody',
        description: 'Piano melody from virtualpiano take 1 (quantized, legato)',
        items: ['Piano melody'],
        notes: melody,
      },
      {
        name: 'Tier 2 — Boom-chuck bass',
        description:
          'Melody plus stride bass: root on 1 & 3, triad on 2 & 4 (C / F / C / G sections)',
        items: ['Piano melody', 'Boom-chuck bass'],
        notes: buildTier2MelodyPlusBass(melody),
      },
    ],
  }
}

const midiBytes = fs.readFileSync(MIDI_PATH)
const melody = midiToMelodyNotes(midiBytes)
const song = buildSong(melody)
fs.writeFileSync(OUT_PATH, JSON.stringify(song, null, 2) + '\n')
console.log(`Wrote ${OUT_PATH}`)
console.log(`Melody events: ${melody.length}, tier 2 events: ${song.tiers[1].notes.length}`)