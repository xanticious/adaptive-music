import * as Tone from 'tone'
import { degreeToMidi } from './scales'
import type { Mood } from './types'
import type { SfxId } from './types'

let coinSynth: Tone.PolySynth | null = null
let noiseDamage: Tone.NoiseSynth | null = null
let jumpSynth: Tone.Synth | null = null
let itemSynth: Tone.FMSynth | null = null
let warnSynth: Tone.Synth | null = null
let sfxOut: Tone.Gain | null = null

export function initGameSfx(destination: Tone.Gain): void {
  sfxOut = destination
  if (coinSynth) {
    void disposeSfxSynths()
    ensureSfx()
  }
}

function sfxDestination(): Tone.InputNode {
  return sfxOut ?? Tone.getDestination()
}

function disposeSfxSynths(): void {
  coinSynth?.dispose()
  noiseDamage?.dispose()
  jumpSynth?.dispose()
  itemSynth?.dispose()
  warnSynth?.dispose()
  coinSynth = null
  noiseDamage = null
  jumpSynth = null
  itemSynth = null
  warnSynth = null
}

function ensureSfx(): void {
  if (coinSynth) return
  const dest = sfxDestination()
  coinSynth = new Tone.PolySynth(Tone.Synth, {
    oscillator: { type: 'triangle' },
    envelope: { attack: 0.002, decay: 0.12, sustain: 0, release: 0.08 },
  }).connect(dest)
  coinSynth.volume.value = -8

  noiseDamage = new Tone.NoiseSynth({
    noise: { type: 'brown' },
    envelope: { attack: 0.001, decay: 0.15, sustain: 0, release: 0.1 },
  }).connect(dest)
  noiseDamage.volume.value = -6

  jumpSynth = new Tone.Synth({
    oscillator: { type: 'sine' },
    envelope: { attack: 0.01, decay: 0.2, sustain: 0, release: 0.05 },
  }).connect(dest)
  jumpSynth.volume.value = -10

  itemSynth = new Tone.FMSynth({
    harmonicity: 2.5,
    modulationIndex: 8,
    envelope: { attack: 0.01, decay: 0.25, sustain: 0.05, release: 0.2 },
  }).connect(dest)
  itemSynth.volume.value = -12

  warnSynth = new Tone.Synth({
    oscillator: { type: 'square' },
    envelope: { attack: 0.02, decay: 0.08, sustain: 0.3, release: 0.15 },
  }).connect(dest)
  warnSynth.volume.value = -14
}

export function playGameSfx(id: SfxId, mood: Mood): void {
  ensureSfx()
  const t = Tone.now()
  const root = degreeToMidi(mood, 0, 1)

  switch (id) {
    case 1: {
      const notes = [root + 12, root + 16, root + 19, root + 24].map((m) =>
        Tone.Frequency(m, 'midi').toNote()
      )
      coinSynth!.triggerAttackRelease(notes, 0.08, t)
      coinSynth!.triggerAttackRelease(notes[notes.length - 1]!, 0.15, t + 0.07)
      break
    }
    case 2: {
      noiseDamage!.triggerAttackRelease(0.12, t)
      const thud = new Tone.MembraneSynth().connect(sfxDestination())
      thud.volume.value = -4
      thud.triggerAttackRelease('C2', 0.25, t + 0.02)
      setTimeout(() => thud.dispose(), 500)
      break
    }
    case 3: {
      jumpSynth!.triggerAttackRelease(Tone.Frequency(root + 7, 'midi').toNote(), 0.15, t)
      jumpSynth!.triggerAttackRelease(Tone.Frequency(root + 12, 'midi').toNote(), 0.12, t + 0.08)
      break
    }
    case 4: {
      itemSynth!.triggerAttackRelease(Tone.Frequency(root + 19, 'midi').toNote(), 0.28, t)
      itemSynth!.triggerAttackRelease(Tone.Frequency(root + 24, 'midi').toNote(), 0.35, t + 0.1)
      break
    }
    case 5: {
      warnSynth!.triggerAttackRelease(Tone.Frequency(root + 10, 'midi').toNote(), 0.12, t)
      warnSynth!.triggerAttackRelease(Tone.Frequency(root + 6, 'midi').toNote(), 0.18, t + 0.14)
      warnSynth!.triggerAttackRelease(Tone.Frequency(root + 10, 'midi').toNote(), 0.12, t + 0.32)
      break
    }
  }
}