import type { AppMachineEvent } from '../../machines/appMachine'
import { navigateTo } from '../../machines/appMachine'
import { notesRoute } from '../../machines/routes'
import type { DocumentMachineEvent } from '../../machines/documentMachine'
import type { EngineState } from '../../audio/AdaptiveEngine'
import type { TransportMachineEvent } from '../../machines/transportActor'
import type { SongEditorMachineEvent } from '../../machines/songEditorMachine'
import { endingAssignmentPlayLabel, endingClipUsageCount } from '../../model'
import type { SongDocument } from '../../model/types'

type EndingsSectionProps = {
  document: SongDocument
  transportSnapshot: EngineState
  selectedEndingAssignmentId: string | null
  documentSend: (event: DocumentMachineEvent) => void
  songEditorSend: (event: SongEditorMachineEvent) => void
  appSend: (event: AppMachineEvent) => void
  transportSend: (event: TransportMachineEvent) => void
  songEntryId: string
}

export function EndingsSection({
  document,
  transportSnapshot,
  selectedEndingAssignmentId,
  documentSend,
  songEditorSend,
  appSend,
  transportSend,
  songEntryId,
}: EndingsSectionProps) {
  const clips = Object.values(document.endings)

  const assignmentRows = document.endingAssignments
  const playAssignmentId =
    selectedEndingAssignmentId ??
    (assignmentRows.length === 1 ? (assignmentRows[0]?.id ?? null) : null)

  const playEnding = () => {
    if (!playAssignmentId) return
    const row = assignmentRows.find((entry) => entry.id === playAssignmentId)
    if (!row) return
    const clip = document.endings[row.endingId]
    if (!clip) return
    const tier = row.tier ?? transportSnapshot.tier
    transportSend({
      type: 'audition.ending',
      tier,
      atBar: row.at.bar,
      atBeat: row.at.beat,
      endingId: row.endingId,
      clipName: clip.name,
    })
  }

  const addAssignment = () => {
    const first = clips[0]
    if (!first) return
    documentSend({
      type: 'edit',
      input: {
        type: 'addEndingAssignment',
        row: { at: { bar: 1, beat: 1 }, endingId: first.id },
      },
    })
  }

  return (
    <section className="editor-section">
      <h2>Endings</h2>
      <h3>Clips</h3>
      <table className="editor-table">
        <thead>
          <tr>
            <th>Name</th>
            <th>Length (beats)</th>
            <th>Used</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {clips.map((clip) => (
            <tr key={clip.id}>
              <td>
                <input
                  type="text"
                  value={clip.name}
                  onChange={(e) =>
                    documentSend({
                      type: 'edit',
                      input: {
                        type: 'renameClip',
                        library: 'endings',
                        clipId: clip.id,
                        name: e.target.value,
                      },
                    })
                  }
                />
              </td>
              <td>
                <input
                  type="number"
                  min={1}
                  step={1}
                  value={clip.lengthBeats}
                  onChange={(e) => {
                    const n = Number(e.target.value)
                    if (!Number.isFinite(n)) return
                    documentSend({
                      type: 'request.clipLength',
                      library: 'endings',
                      clipId: clip.id,
                      lengthBeats: n,
                    })
                  }}
                />
              </td>
              <td>{endingClipUsageCount(document, clip.id)}</td>
              <td className="editor-table-actions">
                <button
                  type="button"
                  className="btn-text"
                  onClick={() => navigateTo(appSend, notesRoute(songEntryId, `ending:${clip.id}`))}
                >
                  Edit notes
                </button>
                <button
                  type="button"
                  className="btn-text"
                  onClick={() =>
                    documentSend({
                      type: 'edit',
                      input: { type: 'duplicateEndingClip', clipId: clip.id },
                    })
                  }
                >
                  Duplicate
                </button>
                <button
                  type="button"
                  className="btn-text"
                  disabled={clip.id === document.endingFallback}
                  onClick={() =>
                    documentSend({
                      type: 'request.removeClip',
                      library: 'endings',
                      clipId: clip.id,
                    })
                  }
                >
                  Remove
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <button
        type="button"
        className="btn-secondary"
        onClick={() =>
          documentSend({
            type: 'edit',
            input: { type: 'addEndingClip', name: 'New ending', lengthBeats: 2 },
          })
        }
      >
        Add ending clip
      </button>

      <h3>Assignments</h3>
      {assignmentRows.length > 1 ? (
        <label className="editor-field">
          <span>Play assignment</span>
          <select
            value={playAssignmentId ?? ''}
            onChange={(e) =>
              songEditorSend({
                type: 'selectEndingAssignment',
                id: e.target.value || null,
              })
            }
          >
            <option value="">Choose…</option>
            {assignmentRows.map((row) => (
              <option key={row.id} value={row.id}>
                {endingAssignmentPlayLabel(document, row.id)}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      <button
        type="button"
        className="btn-primary"
        disabled={!playAssignmentId}
        onClick={playEnding}
      >
        Play ending
      </button>
      <table className="editor-table">
        <thead>
          <tr>
            <th>Clip</th>
            <th>Tier</th>
            <th>Bar</th>
            <th>Beat</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {assignmentRows.map((row) => (
            <tr
              key={row.id}
              className={row.id === playAssignmentId ? 'is-selected' : undefined}
              onClick={() => songEditorSend({ type: 'selectEndingAssignment', id: row.id })}
            >
              <td>
                <select
                  value={row.endingId}
                  onChange={(e) =>
                    documentSend({
                      type: 'edit',
                      input: {
                        type: 'updateEndingAssignment',
                        id: row.id,
                        patch: { endingId: e.target.value },
                      },
                    })
                  }
                >
                  {clips.map((clip) => (
                    <option key={clip.id} value={clip.id}>
                      {clip.name}
                    </option>
                  ))}
                </select>
              </td>
              <td>
                <select
                  value={row.tier ?? 0}
                  onChange={(e) => {
                    const n = Number(e.target.value)
                    documentSend({
                      type: 'edit',
                      input: {
                        type: 'updateEndingAssignment',
                        id: row.id,
                        patch: { tier: n === 0 ? undefined : n },
                      },
                    })
                  }}
                >
                  <option value={0}>Any tier</option>
                  {document.tiers.map((_, index) => (
                    <option key={index} value={index + 1}>
                      Tier {index + 1}
                    </option>
                  ))}
                </select>
              </td>
              <td>
                <input
                  type="number"
                  min={1}
                  value={row.at.bar}
                  onChange={(e) => {
                    const bar = Number(e.target.value)
                    if (!Number.isFinite(bar)) return
                    documentSend({
                      type: 'edit',
                      input: {
                        type: 'updateEndingAssignment',
                        id: row.id,
                        patch: { at: { bar, beat: row.at.beat } },
                      },
                    })
                  }}
                />
              </td>
              <td>
                <input
                  type="number"
                  min={1}
                  value={row.at.beat}
                  onChange={(e) => {
                    const beat = Number(e.target.value)
                    if (!Number.isFinite(beat)) return
                    documentSend({
                      type: 'edit',
                      input: {
                        type: 'updateEndingAssignment',
                        id: row.id,
                        patch: { at: { bar: row.at.bar, beat } },
                      },
                    })
                  }}
                />
              </td>
              <td>
                <button
                  type="button"
                  className="btn-text"
                  onClick={() =>
                    documentSend({
                      type: 'edit',
                      input: { type: 'removeEndingAssignment', id: row.id },
                    })
                  }
                >
                  Remove
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <button type="button" className="btn-secondary" onClick={addAssignment}>
        Add assignment
      </button>
    </section>
  )
}
