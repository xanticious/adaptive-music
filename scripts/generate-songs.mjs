/**
 * Generates src/songs/*.json from programmatic definitions.
 * Run: node scripts/generate-songs.mjs
 */
import { writeFileSync, mkdirSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const outDir = path.join(__dirname, '../src/songs')
mkdirSync(outDir, { recursive: true })

const TICKS_PER_BAR = 16

const TIER_ACTIVE = {
  1: ['melody', 'kick', 'hat'],
  2: ['melody', 'bass'],
  3: ['melody', 'harmony', 'bass'],
  4: ['melody', 'harmony', 'bass', 'kick', 'hat', 'snare'],
  5: ['melody', 'strings_pad', 'bass', 'cello', 'kick', 'hat', 'snare'],
  6: ['melody', 'strings_pad', 'harmony', 'bass', 'cello', 'kick', 'hat', 'snare'],
  7: ['melody', 'strings_pad', 'harmony', 'bass', 'cello', 'kick', 'hat', 'snare'],
  8: ['melody', 'strings_pad', 'harmony', 'bass', 'cello', 'kick', 'hat', 'snare', 'tutti'],
  9: ['melody', 'strings_pad', 'harmony', 'bass', 'cello', 'horns', 'kick', 'hat', 'snare'],
  10: [
    'melody',
    'strings_pad',
    'harmony',
    'bass',
    'cello',
    'horns',
    'organ',
    'synth_lead',
    'kick',
    'snare',
  ],
  11: [
    'melody',
    'strings_pad',
    'harmony',
    'bass',
    'cello',
    'horns',
    'organ',
    'synth_lead',
    'woodwinds',
    'kick',
    'hat',
    'snare',
  ],
  12: [
    'melody',
    'strings_pad',
    'harmony',
    'bass',
    'cello',
    'horns',
    'organ',
    'synth_lead',
    'woodwinds',
    'kick',
    'hat',
    'snare',
    'tutti',
  ],
}

function barBeat(bar, sixteenth) {
  return (bar - 1) * TICKS_PER_BAR + sixteenth
}

function tickToEvent(tick, role, partial) {
  const tickInBar = tick % TICKS_PER_BAR
  const bar = Math.floor(tick / TICKS_PER_BAR) + 1
  const beat = Math.floor(tickInBar / 4) + 1
  const sixteenth = tickInBar % 4
  return {
    bar,
    beat,
    sixteenth,
    role,
    ...partial,
  }
}

function buildLegacyLoopPattern(songName, progression, melodyDensity) {
  const notes = []
  const excited = songName.includes('Excited')
  const scary = songName.includes('Scary')

  const calmMelody = [
    [2, 4, 2, 1, 0, 1, 2, 4],
    [4, 2, 1, 0, 1, 2, 1, 0],
    [2, 4, 5, 4, 2, 1, 0, 1],
    [0, 1, 2, 4, 2, 1, 0, 0],
    [2, 4, 2, 1, 0, 1, 2, 4],
    [4, 5, 4, 2, 1, 0, 1, 2],
    [2, 1, 0, 1, 2, 4, 2, 1],
    [0, 1, 2, 1, 0, 0, 0, 0],
  ]
  const excitedMelody = [
    [0, 2, 4, 5, 4, 2, 4, 5],
    [4, 5, 4, 2, 0, 2, 4, 2],
    [2, 4, 5, 7, 5, 4, 2, 1],
    [0, 2, 4, 2, 0, 1, 2, 4],
    [4, 2, 1, 2, 4, 5, 4, 2],
    [0, 2, 4, 5, 4, 2, 1, 0],
    [2, 4, 5, 4, 2, 4, 5, 7],
    [4, 2, 0, 2, 4, 2, 0, 0],
  ]
  const sadMelody = [
    [0, 1, 2, 1, 0, 1, 0, 1],
    [2, 1, 0, 1, 2, 1, 0, 0],
    [0, 1, 3, 2, 1, 0, 1, 0],
    [2, 3, 2, 1, 0, 1, 2, 1],
    [0, 1, 2, 1, 0, 1, 0, 1],
    [3, 2, 1, 0, 1, 2, 1, 0],
    [0, 1, 2, 3, 2, 1, 0, 1],
    [0, 0, 1, 0, 0, 0, 0, 0],
  ]
  const scaryMelody = [
    [0, 1, 4, 3, 1, 0, 1, 4],
    [4, 3, 1, 0, 1, 0, 1, 4],
    [0, 1, 0, 1, 4, 3, 1, 0],
    [1, 4, 3, 1, 0, 1, 0, 1],
    [0, 1, 3, 4, 3, 1, 0, 1],
    [4, 3, 1, 0, 1, 0, 1, 4],
    [0, 1, 4, 3, 1, 0, 1, 4],
    [0, 1, 0, 1, 0, 1, 0, 0],
  ]

  const pick = excited
    ? excitedMelody
    : scary
      ? scaryMelody
      : songName.includes('Sad')
        ? sadMelody
        : calmMelody

  pick.forEach((degrees, barIdx) => {
    degrees.forEach((deg, i) => {
      if (melodyDensity < 0.55 && i % 2 === 1) return
      notes.push(
        tickToEvent(barBeat(barIdx + 1, i * 2), 'melody', {
          degree: deg,
          octave: 1,
          duration: excited ? 3 : 5,
          gain: excited ? 0.42 : 0.38,
        })
      )
    })
  })

  for (let bar = 1; bar <= 8; bar++) {
    notes.push(
      tickToEvent(barBeat(bar, 0), 'kick', { degree: 0, duration: 2, gain: 0.75 }),
      tickToEvent(barBeat(bar, 8), 'kick', {
        degree: 0,
        duration: 2,
        gain: excited ? 0.7 : 0.55,
      }),
      tickToEvent(barBeat(bar, 4), 'hat', { degree: 0, duration: 1, gain: 0.22 }),
      tickToEvent(barBeat(bar, 12), 'hat', { degree: 0, duration: 1, gain: 0.22 })
    )
    if (excited || scary) {
      notes.push(tickToEvent(barBeat(bar, 10), 'kick', { degree: 0, duration: 2, gain: 0.45 }))
    }
  }

  for (let bar = 1; bar <= 8; bar++) {
    notes.push(tickToEvent(barBeat(bar, 4), 'snare', { degree: 0, duration: 2, gain: 0.45 }))
    if (bar % 2 === 0 || excited) {
      notes.push(
        tickToEvent(barBeat(bar, 14), 'snare', { degree: 0, duration: 2, gain: 0.35 }),
        tickToEvent(barBeat(bar, 15), 'snare', { degree: 0, duration: 1, gain: 0.3 })
      )
    }
  }

  progression.forEach((chord, barIdx) => {
    chord.forEach((deg, ci) => {
      notes.push(
        tickToEvent(barBeat(barIdx + 1, ci === 0 ? 0 : 8), 'harmony', {
          degree: deg,
          octave: 0,
          duration: ci === 0 ? 14 : 6,
          gain: 0.28,
        })
      )
    })
  })

  for (let bar = 1; bar <= 8; bar++) {
    const rootDeg = progression[(bar - 1) % progression.length][0]
    notes.push(
      tickToEvent(barBeat(bar, 0), 'bass', {
        degree: rootDeg,
        octave: -2,
        duration: 14,
        gain: 0.55,
      }),
      tickToEvent(barBeat(bar, 8), 'bass', {
        degree: (rootDeg + 2) % 7,
        octave: -2,
        duration: 6,
        gain: 0.45,
      }),
      tickToEvent(barBeat(bar, 0), 'cello', {
        degree: rootDeg,
        octave: -1,
        duration: 14,
        gain: 0.3,
      }),
      tickToEvent(barBeat(bar, 0), 'strings_pad', {
        degree: rootDeg,
        octave: -1,
        duration: 15,
        gain: 0.25,
      })
    )
  }

  for (let bar = 1; bar <= 8; bar++) {
    const rootDeg = progression[(bar - 1) % progression.length][0]
    if (bar % 2 === 1) {
      notes.push(
        tickToEvent(barBeat(bar, 2), 'horns', {
          degree: rootDeg,
          octave: 0,
          duration: 6,
          gain: 0.32,
        })
      )
    }
    if (bar % 2 === 0) {
      notes.push(
        tickToEvent(barBeat(bar, 0), 'organ', {
          degree: rootDeg,
          octave: -1,
          duration: 12,
          gain: 0.28,
        }),
        tickToEvent(barBeat(bar, 4), 'synth_lead', {
          degree: rootDeg + 4,
          octave: 1,
          duration: 4,
          gain: 0.35,
        }),
        tickToEvent(barBeat(bar, 8), 'woodwinds', {
          degree: rootDeg + 2,
          octave: 1,
          duration: 5,
          gain: 0.3,
        })
      )
    }
  }

  for (let bar = 1; bar <= 8; bar++) {
    if (bar === 4 || bar === 8) {
      notes.push(
        tickToEvent(barBeat(bar, 0), 'tutti', {
          degree: 0,
          octave: 0,
          duration: 5,
          gain: 0.6,
        }),
        tickToEvent(barBeat(bar, 8), 'tutti', {
          degree: 4,
          octave: 0,
          duration: 4,
          gain: 0.5,
        })
      )
    }
  }

  return notes
}

function tierActive(role, tier) {
  return (TIER_ACTIVE[tier] ?? []).includes(role)
}

function notesForTier(allNotes, tier) {
  return allNotes.filter((n) => tierActive(n.role, tier))
}

const DEMO_META = {
  'Demo Major Calm': {
    key: 'A Major',
    description: 'Relaxed major loop — original demo arrangement.',
    progression: [
      [0, 2, 4],
      [0, 2, 4],
      [5, 7, 2],
      [0, 2, 4],
      [4, 6, 1],
      [0, 2, 4],
      [5, 7, 2],
      [0, 2, 4],
    ],
    density: 0.5,
  },
  'Demo Major Excited': {
    key: 'A Major',
    description: 'Upbeat major loop with busier drums and melody.',
    progression: [
      [0, 2, 4],
      [4, 6, 1],
      [0, 2, 4],
      [5, 0, 2],
      [3, 5, 0],
      [4, 6, 1],
      [0, 2, 4],
      [5, 7, 2],
    ],
    density: 1,
  },
  'Demo Minor Sad': {
    key: 'A Minor',
    description: 'Sparse minor loop.',
    progression: [
      [0, 2, 4],
      [0, 2, 4],
      [3, 5, 0],
      [0, 2, 4],
      [4, 6, 1],
      [3, 5, 0],
      [0, 2, 4],
      [0, 2, 4],
    ],
    density: 0.45,
  },
  'Demo Minor Scary': {
    key: 'A Minor',
    description: 'Tense minor loop with phrygian color.',
    progression: [
      [0, 1, 4],
      [0, 1, 4],
      [3, 5, 1],
      [0, 1, 4],
      [1, 4, 6],
      [0, 1, 4],
      [4, 6, 1],
      [0, 1, 4],
    ],
    density: 0.65,
  },
}

const TIER_LABELS = {
  1: 'Synth melody & basic drums',
  2: 'Adds bass',
  3: 'Harmony stabs',
  4: 'Full drum kit',
  5: 'Chamber strings enter',
  6: 'Richer string bed',
  7: 'Cello counterline',
  8: 'Tutti accents',
  9: 'Horns',
  10: 'Organ & synth lead',
  11: 'Woodwinds & fills',
  12: 'Full tutti hits',
}

function buildDemoSong(name) {
  const meta = DEMO_META[name]
  const all = buildLegacyLoopPattern(name, meta.progression, meta.density)
  const tierNotes = Array.from({ length: 12 }, (_, i) => notesForTier(all, i + 1))
  return {
    name,
    description: meta.description,
    key: meta.key,
    timeSignature: '4/4',
    loopLengthBars: 8,
    interludes: {
      default: { name: 'Quick fill', lengthBeats: 1, notes: buildDefaultInterlude(meta.key) },
      reset: { name: 'Longer reset', lengthBeats: 2, notes: buildResetInterlude(meta.key) },
    },
    transitions: buildAllTransitions(['default', 'reset']),
    tiers: tierNotes.map((notes, i) => ({
      name: `Tier ${i + 1}`,
      description: TIER_LABELS[i + 1],
      items: (TIER_ACTIVE[i + 1] ?? []).map((r) => r.replace(/_/g, ' ')),
      notes,
    })),
  }
}

function buildDefaultInterlude(key) {
  return [
    { bar: 1, beat: 1, role: 'snare', duration: 1, gain: 0.5, degree: 0 },
    {
      bar: 1,
      beat: 1,
      sixteenth: 2,
      role: 'melody',
      degree: 2,
      octave: 1,
      duration: 2,
      gain: 0.38,
    },
  ]
}

function buildResetInterlude(key) {
  return [
    { bar: 1, beat: 1, role: 'tutti', degree: 0, octave: 0, duration: 2, gain: 0.45 },
    {
      bar: 1,
      beat: 1,
      sixteenth: 2,
      role: 'melody',
      degree: 4,
      octave: 1,
      duration: 2,
      gain: 0.35,
    },
    { bar: 1, beat: 2, role: 'snare', duration: 1, gain: 0.48, degree: 0 },
    { bar: 1, beat: 2, sixteenth: 2, role: 'melody', degree: 0, octave: 1, duration: 3, gain: 0.4 },
  ]
}

function buildAllTransitions(special) {
  const [defId, resetId] = special
  const transitions = []
  for (let from = 1; from <= 12; from++) {
    for (let to = 1; to <= 12; to++) {
      if (from === to) continue
      const interlude = to < from ? resetId : defId
      transitions.push({ from, to, interlude })
    }
  }
  return transitions
}

function chordRootForBar(bar) {
  if (bar <= 4) return 0
  if (bar <= 8) return 5
  if (bar <= 12) return 0
  return 7
}

function buildRagtimeMelody(bar) {
  const root = chordRootForBar(bar)
  const motifs = [
    [root + 2, root + 4, root + 2, root],
    [root + 4, root + 2, root + 1, root + 2],
    [root + 2, root + 4, root + 5, root + 4],
    [root, root + 2, root + 4, root + 2],
  ]
  return motifs[(bar - 1) % 4]
}

function buildRagtimeSong() {
  const BARS = 16
  const melodyNotes = []
  const bassHeld = []
  const bassBoomChuck = []
  const harmonyLine = []
  const bassChords = []
  const embellish = []
  const drums = []
  const saxLine = []

  for (let bar = 1; bar <= BARS; bar++) {
    const root = chordRootForBar(bar)
    const motif = buildRagtimeMelody(bar)
    motif.forEach((deg, i) => {
      melodyNotes.push({
        bar,
        beat: 1 + Math.floor((i * 2) / 4),
        sixteenth: (i * 2) % 4,
        role: 'melody',
        degree: deg % 7,
        octave: 1,
        duration: 3,
        gain: 0.42,
      })
    })

    bassHeld.push({
      bar,
      beat: 1,
      role: 'bass',
      degree: root,
      octave: -2,
      duration: 16,
      gain: 0.55,
    })

    for (const beat of [1, 2, 3, 4]) {
      const isBoom = beat % 2 === 1
      bassBoomChuck.push({
        bar,
        beat,
        role: 'bass',
        degree: isBoom ? root : (root + 2) % 7,
        octave: -2,
        duration: isBoom ? 3 : 2,
        gain: isBoom ? 0.58 : 0.46,
      })
    }

    motif.forEach((deg, i) => {
      harmonyLine.push({
        bar,
        beat: 1 + Math.floor((i * 2 + 2) / 4),
        sixteenth: (i * 2 + 2) % 4,
        role: 'harmony',
        degree: (deg + 2) % 7,
        octave: 0,
        duration: 2,
        gain: 0.34,
      })
    })

    for (const beat of [1, 3]) {
      bassChords.push(
        { bar, beat, role: 'harmony', degree: root, octave: -1, duration: 3, gain: 0.3 },
        {
          bar,
          beat,
          sixteenth: 2,
          role: 'harmony',
          degree: (root + 2) % 7,
          octave: -1,
          duration: 2,
          gain: 0.28,
        }
      )
    }

    embellish.push(
      {
        bar,
        beat: 2,
        sixteenth: 2,
        role: 'melody',
        degree: root + 1,
        octave: 2,
        duration: 1,
        gain: 0.28,
      },
      {
        bar,
        beat: 4,
        sixteenth: 1,
        role: 'harmony',
        degree: root + 1,
        octave: 1,
        duration: 1,
        gain: 0.26,
      }
    )

    drums.push(
      { bar, beat: 1, role: 'kick', duration: 2, gain: 0.72, degree: 0 },
      { bar, beat: 2, role: 'snare', duration: 2, gain: 0.48, degree: 0 },
      { bar, beat: 3, role: 'kick', duration: 2, gain: 0.62, degree: 0 },
      { bar, beat: 4, role: 'snare', duration: 2, gain: 0.45, degree: 0 },
      { bar, beat: 1, sixteenth: 2, role: 'hat', duration: 1, gain: 0.22, degree: 0 },
      { bar, beat: 3, sixteenth: 2, role: 'hat', duration: 1, gain: 0.22, degree: 0 }
    )

    saxLine.push(
      {
        bar,
        beat: 1,
        sixteenth: 2,
        role: 'sax',
        degree: root + 4,
        octave: 0,
        duration: 5,
        gain: 0.38,
      },
      { bar, beat: 3, role: 'sax', degree: root + 2, octave: 0, duration: 6, gain: 0.36 }
    )
  }

  return {
    name: 'Ragtime',
    description: '16-bar C major rag — boom-chuck bass, layered piano, drums, and sax.',
    key: 'C Major',
    timeSignature: '4/4',
    loopLengthBars: BARS,
    interludes: {
      default: {
        name: 'Stride fill',
        lengthBeats: 2,
        notes: [
          { bar: 1, beat: 1, role: 'bass', degree: 0, octave: -2, duration: 4, gain: 0.5 },
          { bar: 1, beat: 2, role: 'harmony', degree: 0, octave: 0, duration: 4, gain: 0.4 },
          { bar: 1, beat: 3, role: 'melody', degree: 2, octave: 1, duration: 4, gain: 0.38 },
        ],
      },
    },
    tiers: [
      {
        name: 'Tier 1 — Melody',
        description: 'Piano melody only',
        items: ['Piano melody'],
        notes: melodyNotes,
      },
      {
        name: 'Tier 2 — Pedal bass',
        description: 'Root bass held with melody',
        items: ['Piano melody', 'Root bass (whole bar)'],
        notes: [...melodyNotes, ...bassHeld],
      },
      {
        name: 'Tier 3 — Boom-chuck',
        description: 'Alternating bass boom-chuck pattern',
        items: ['Piano melody', 'Boom-chuck bass'],
        notes: [...melodyNotes, ...bassBoomChuck],
      },
      {
        name: 'Tier 4 — Alto line',
        description: 'Second harmonic line with melody',
        items: ['Piano melody', 'Boom-chuck bass', 'Alto / inner line'],
        notes: [...melodyNotes, ...bassBoomChuck, ...harmonyLine],
      },
      {
        name: 'Tier 5 — Bass chords',
        description: 'Left-hand chord shells',
        items: ['Piano melody', 'Boom-chuck bass', 'Alto line', 'Bass chord fill'],
        notes: [...melodyNotes, ...bassBoomChuck, ...harmonyLine, ...bassChords],
      },
      {
        name: 'Tier 6 — Embellishments',
        description: 'Glissandos, chromatic neighbors',
        items: ['Piano melody', 'Boom-chuck bass', 'Alto line', 'Bass chords', 'Piano flourishes'],
        notes: [...melodyNotes, ...bassBoomChuck, ...harmonyLine, ...bassChords, ...embellish],
      },
      {
        name: 'Tier 7 — Drums',
        description: 'Ragtime drum kit',
        items: ['Full piano arrangement', 'Kick, snare & hat'],
        notes: [
          ...melodyNotes,
          ...bassBoomChuck,
          ...harmonyLine,
          ...bassChords,
          ...embellish,
          ...drums,
        ],
      },
      {
        name: 'Tier 8 — Saxophone',
        description: 'Jazz sax counter-melody',
        items: ['Full piano & drums', 'Jazz saxophone'],
        notes: [
          ...melodyNotes,
          ...bassBoomChuck,
          ...harmonyLine,
          ...bassChords,
          ...embellish,
          ...drums,
          ...saxLine,
        ],
      },
    ],
  }
}

function slug(name) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

const songs = [...Object.keys(DEMO_META).map(buildDemoSong), buildRagtimeSong()]

for (const song of songs) {
  const file = path.join(outDir, `${slug(song.name)}.json`)
  writeFileSync(file, JSON.stringify(song, null, 2))
  console.log('Wrote', file)
}
