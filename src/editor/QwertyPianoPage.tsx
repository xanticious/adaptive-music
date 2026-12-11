import { useCallback, useEffect } from 'react'
import { scoreVoicesForAdd, soundfontInstrumentName } from '../audio/instrumentNames'
import { midiToNoteName } from '../audio/scales'
import type { ScoreVoice } from '../audio/patterns'
import { MAX_TEMPO, MIN_TEMPO } from '../audio/types'
import {
  clearQwertyPianoHeldMidis,
  qwertyPianoAudioStatus,
  qwertyPianoKeyDown,
  qwertyPianoKeyUp,
  qwertyPianoReleaseAllPhysicalKeys,
  qwertyPianoSetOctaveBase,
  resetQwertyPianoBeatPhase,
  startQwertyPianoAudioFromUserGesture,
  startQwertyPianoBeatClock,
  shutdownQwertyPianoPlayback,
} from '../audio/qwertyPianoPlayer'
import type { AppMachineEvent } from '../machines/appMachine'
import { navigateTo } from '../machines/appMachine'
import type {
  QwertyPianoMachineContext,
  QwertyPianoMachineEvent,
} from '../machines/qwertyPianoMachine'
import { routeToPathname } from '../machines/routes'
import { quantGridSeconds, type Quantization } from '../model/qwertyPianoQuant'
import { isQwertyPianoKey, pianoMidiForQwertyKey, shiftPianoOctaveBase } from '../model/tape'
import { VisualKeyboard } from './qwerty-piano/VisualKeyboard'

type QwertyPianoPageProps = {
  context: QwertyPianoMachineContext
  send: (event: QwertyPianoMachineEvent) => void
  appSend: (event: AppMachineEvent) => void
}

const TIME_SIGNATURES = ['4/4', '3/4', '2/4', '6/8'] as const

const QUANT_OPTIONS: { id: Quantization; label: string }[] = [
  { id: 'half', label: 'Half note' },
  { id: 'quarter', label: 'Quarter note' },
  { id: 'eighth', label: 'Eighth note' },
  { id: 'sixteenth', label: 'Sixteenth note' },
]

function isTextFieldTarget(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement
  )
}

export function QwertyPianoPage({ context, send, appSend }: QwertyPianoPageProps) {
  const gridSec = quantGridSeconds(context.tempo, context.quantization)
  const baseLabel = midiToNoteName(context.octaveBase)
  const audioReady = context.audioGate === 'ready'

  const beginAudio = useCallback(
    (showLoading: boolean) => {
      if (showLoading && context.audioGate === 'needsClick') {
        send({ type: 'audio.loading' })
      }
      const boot = startQwertyPianoAudioFromUserGesture()
      void boot
        .then(() => {
          send({ type: 'audio.ready', statusLine: qwertyPianoAudioStatus() })
        })
        .catch((err: unknown) => {
          const message = err instanceof Error ? err.message : 'Audio failed to start'
          send({ type: 'audio.error', message })
        })
      return boot
    },
    [context.audioGate, send]
  )

  useEffect(() => {
    qwertyPianoSetOctaveBase(context.octaveBase)
  }, [context.octaveBase])

  useEffect(() => {
    if (!audioReady) {
      shutdownQwertyPianoPlayback()
      return
    }
    startQwertyPianoBeatClock(gridSec, context.role)
    return () => shutdownQwertyPianoPlayback()
  }, [audioReady, gridSec, context.role])

  useEffect(() => {
    const onBlur = () => {
      qwertyPianoReleaseAllPhysicalKeys()
    }
    window.addEventListener('blur', onBlur)
    return () => window.removeEventListener('blur', onBlur)
  }, [])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat) return
      if (isTextFieldTarget(event.target)) return

      if (event.key === '[') {
        send({ type: 'setOctaveBase', base: shiftPianoOctaveBase(context.octaveBase, -12) })
        event.preventDefault()
        return
      }
      if (event.key === ']') {
        send({ type: 'setOctaveBase', base: shiftPianoOctaveBase(context.octaveBase, 12) })
        event.preventDefault()
        return
      }

      if (!isQwertyPianoKey(event.key)) return
      const midi = pianoMidiForQwertyKey(event.key, context.octaveBase)
      if (midi === null) return
      event.preventDefault()

      const boot = beginAudio(true)
      qwertyPianoKeyDown(event.key)
      send({ type: 'keyPress', midi })
      void boot
    }

    const onKeyUp = (event: KeyboardEvent) => {
      if (isTextFieldTarget(event.target)) return
      if (!isQwertyPianoKey(event.key)) return
      const midi = pianoMidiForQwertyKey(event.key, context.octaveBase)
      if (midi === null) return
      if (!qwertyPianoKeyUp(event.key)) return
      send({ type: 'keyRelease', midi })
    }

    window.addEventListener('keydown', onKeyDown, { capture: true })
    window.addEventListener('keyup', onKeyUp, { capture: true })
    return () => {
      window.removeEventListener('keydown', onKeyDown, { capture: true })
      window.removeEventListener('keyup', onKeyUp, { capture: true })
    }
  }, [context.octaveBase, send, beginAudio])

  const landingHref = routeToPathname({ page: 'landing' })

  return (
    <div className="editor-shell qwerty-piano-page">
      <header className="editor-header editor-toolbar">
        <a
          href={landingHref}
          onClick={(e) => {
            e.preventDefault()
            navigateTo(appSend, { page: 'landing' })
          }}
        >
          ← Home
        </a>
        <h1>QWERTY Piano</h1>
      </header>

      {!audioReady ? (
        <section className="editor-section qwerty-piano-enable">
          <p className="lede">
            Your browser needs a click or key press to start audio. Piano samples live in{' '}
            <code>data/soundfonts/</code> — run <code>npm run fetch:soundfont</code> once if you have
            not yet. Then use the button below and hold letter keys (Q through P).
          </p>
          <button
            type="button"
            className="btn-primary"
            disabled={context.audioGate === 'loading'}
            onClick={() => {
              const boot = startQwertyPianoAudioFromUserGesture()
              send({ type: 'audio.loading' })
              void boot
                .then(() => {
                  send({ type: 'audio.ready', statusLine: qwertyPianoAudioStatus() })
                })
                .catch((err: unknown) => {
                  const message = err instanceof Error ? err.message : 'Audio failed to start'
                  send({ type: 'audio.error', message })
                })
            }}
          >
            {context.audioGate === 'loading' ? 'Starting…' : 'Enable piano'}
          </button>
          {context.audioStatusLine ? (
            <p className={context.audioGate === 'error' ? 'status-line error' : 'status-line'}>
              {context.audioStatusLine}
            </p>
          ) : null}
        </section>
      ) : (
        <p className="lede">
          A beat clock runs in the background ({gridSec.toFixed(3)}s steps at {context.tempo} BPM,{' '}
          {context.quantization}). Each step updates which notes sound: held or newly pressed keys
          start on that step (at least one step long); release takes effect on a later step.{' '}
          {context.audioStatusLine}
        </p>
      )}

      <section className="editor-section">
        <h2>Settings</h2>
        <div className="editor-row qwerty-piano-settings">
          <label className="editor-field">
            <span>Instrument</span>
            <select
              value={context.role}
              onChange={(e) => send({ type: 'setInstrument', role: e.target.value as ScoreVoice })}
            >
              {scoreVoicesForAdd().map((r) => (
                <option key={r} value={r}>
                  {soundfontInstrumentName(r)}
                </option>
              ))}
            </select>
          </label>
          <label className="editor-field">
            <span>Tempo (BPM)</span>
            <input
              type="number"
              min={MIN_TEMPO}
              max={MAX_TEMPO}
              value={context.tempo}
              onChange={(e) => send({ type: 'setTempo', bpm: Number(e.target.value) })}
            />
          </label>
          <label className="editor-field">
            <span>Time signature</span>
            <select
              value={context.timeSignature}
              onChange={(e) => send({ type: 'setTimeSignature', timeSignature: e.target.value })}
            >
              {TIME_SIGNATURES.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </label>
          <fieldset className="qwerty-quant-fieldset">
            <legend>Quantization</legend>
            {QUANT_OPTIONS.map((q) => (
              <label key={q.id} className="qwerty-quant-option">
                <input
                  type="radio"
                  name="quantization"
                  checked={context.quantization === q.id}
                  onChange={() => send({ type: 'setQuantization', quantization: q.id })}
                />
                {q.label}
              </label>
            ))}
          </fieldset>
        </div>
        <p className="staff-hint">
          Octave base {baseLabel} — use [ and ] to shift. Time signature is a meter label; step
          length follows tempo and quantization.
        </p>
        <button
          type="button"
          className="btn-secondary"
          disabled={!audioReady}
          onClick={() => {
            resetQwertyPianoBeatPhase()
            clearQwertyPianoHeldMidis()
            send({ type: 'clearPressed' })
          }}
        >
          Reset beat grid
        </button>
      </section>

      <section className="editor-section">
        <h2>Keyboard</h2>
        <VisualKeyboard octaveBase={context.octaveBase} pressedMidis={context.pressedMidis} />
      </section>
    </div>
  )
}
