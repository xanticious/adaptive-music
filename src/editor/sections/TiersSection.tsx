import { INSTRUMENT_ROLES, type InstrumentRole } from '../../audio/patterns'
import type { MixInstrument } from '../../model/types'
import type { AppMachineEvent } from '../../machines/appMachine'
import { navigateTo } from '../../machines/appMachine'
import { notesRoute } from '../../machines/routes'
import type { DocumentMachineEvent } from '../../machines/documentMachine'
import type { SongEditorMachineEvent } from '../../machines/songEditorMachine'
import type { EngineState } from '../../audio/AdaptiveEngine'
import { MAX_TEMPO, MIN_TEMPO } from '../../audio/types'
import type { TransportMachineEvent } from '../../machines/transportActor'
import type { SongDocument } from '../../model/types'

type TiersSectionProps = {
  document: SongDocument
  selectedTierIndex: number
  transportSnapshot: EngineState
  documentSend: (event: DocumentMachineEvent) => void
  songEditorSend: (event: SongEditorMachineEvent) => void
  appSend: (event: AppMachineEvent) => void
  transportSend: (event: TransportMachineEvent) => void
  songEntryId: string
}

function rolesOnTier(document: SongDocument, tierIndex: number): InstrumentRole[] {
  const tier = document.tiers[tierIndex]
  if (!tier) return []
  const set = new Set<InstrumentRole>()
  for (const role of INSTRUMENT_ROLES) {
    if (tier.mix[role] !== undefined || tier.notes.some((n) => n.role === role)) {
      set.add(role)
    }
  }
  return [...set]
}

export function TiersSection({
  document,
  selectedTierIndex,
  transportSnapshot,
  documentSend,
  songEditorSend,
  appSend,
  transportSend,
  songEntryId,
}: TiersSectionProps) {
  const tierIndex = Math.min(selectedTierIndex, document.tiers.length - 1)
  const tier = document.tiers[tierIndex]!
  const tierNumber = tierIndex + 1
  const roles = rolesOnTier(document, tierIndex)

  return (
    <section className="editor-section">
      <h2>Tiers</h2>
      <div className="editor-row tier-picker">
        {document.tiers.map((row, index) => (
          <button
            key={row.name + index}
            type="button"
            className={index === tierIndex ? 'tier-chip active' : 'tier-chip'}
            onClick={() => songEditorSend({ type: 'selectTier', tierIndex: index })}
          >
            {index + 1}
          </button>
        ))}
        <button
          type="button"
          className="btn-secondary"
          onClick={() => {
            documentSend({ type: 'edit', input: { type: 'addTier' } })
            songEditorSend({ type: 'selectTier', tierIndex: document.tiers.length })
          }}
        >
          Add tier
        </button>
        <button
          type="button"
          className="btn-secondary"
          disabled={document.tiers.length <= 1}
          onClick={() => documentSend({ type: 'request.removeTier', tierIndex })}
        >
          Remove tier
        </button>
      </div>
      <label className="editor-field">
        <span>Name</span>
        <input
          type="text"
          value={tier.name}
          onChange={(e) =>
            documentSend({
              type: 'edit',
              input: { type: 'updateTier', tierIndex, name: e.target.value },
            })
          }
        />
      </label>
      <label className="editor-field">
        <span>Description</span>
        <textarea
          rows={2}
          value={tier.description}
          onChange={(e) =>
            documentSend({
              type: 'edit',
              input: { type: 'updateTier', tierIndex, description: e.target.value },
            })
          }
        />
      </label>
      <label className="editor-field">
        <span>Thermometer items (one per line)</span>
        <textarea
          rows={3}
          value={tier.items.join('\n')}
          onChange={(e) => {
            const items = e.target.value
              .split('\n')
              .map((line) => line.trim())
              .filter((line) => line.length > 0)
            documentSend({
              type: 'edit',
              input: { type: 'updateTier', tierIndex, items },
            })
          }}
        />
      </label>
      <div className="editor-subsection">
        <h3>Roles and mix</h3>
        <div className="editor-row">
          <select
            id="tier-add-role"
            defaultValue=""
            onChange={(e) => {
              const role = e.target.value as InstrumentRole
              if (!role) return
              documentSend({ type: 'edit', input: { type: 'addRoleToTier', tierIndex, role } })
              e.target.value = ''
            }}
          >
            <option value="">Add role…</option>
            {INSTRUMENT_ROLES.map((role) => (
              <option key={role} value={role}>
                {role}
              </option>
            ))}
          </select>
        </div>
        {roles.map((role) => (
          <label key={role} className="editor-mix-row">
            <span>{role}</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={tier.mix[role] ?? 0.5}
              onChange={(e) => {
                const value = Number(e.target.value)
                documentSend({
                  type: 'edit',
                  input: {
                    type: 'setTierMix',
                    tierIndex,
                    instrument: role as MixInstrument,
                    value,
                  },
                })
                transportSend({
                  type: 'tier.instrumentVolume',
                  tier: tierNumber,
                  instrument: role as MixInstrument,
                  linear: value,
                })
              }}
            />
            <button
              type="button"
              className="btn-text"
              onClick={() => documentSend({ type: 'request.removeRole', tierIndex, role })}
            >
              Remove
            </button>
          </label>
        ))}
      </div>
      <div className="editor-subsection">
        <h3>Tier playback</h3>
        <label className="editor-field">
          <span>Audition tempo</span>
          <input
            type="range"
            min={MIN_TEMPO}
            max={MAX_TEMPO}
            step={1}
            value={transportSnapshot.auditionTempo}
            onChange={(e) => transportSend({ type: 'tempo.audition', bpm: Number(e.target.value) })}
          />
          <output>{transportSnapshot.auditionTempo} BPM</output>
        </label>
        <div className="editor-row">
          <button
            type="button"
            className="btn-primary"
            onClick={() => transportSend({ type: 'audition.tier', tier: tierNumber })}
          >
            Start tier
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => transportSend({ type: 'audition.tierStop' })}
          >
            Stop tier
          </button>
        </div>
      </div>
      <button
        type="button"
        className="btn-primary"
        onClick={() => navigateTo(appSend, notesRoute(songEntryId, `tier:${tierNumber}`))}
      >
        Edit notes
      </button>
    </section>
  )
}
