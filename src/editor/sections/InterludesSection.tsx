import type { AppMachineEvent } from '../../machines/appMachine'
import { navigateTo } from '../../machines/appMachine'
import { notesRoute } from '../../machines/routes'
import type { DocumentMachineEvent } from '../../machines/documentMachine'
import { interludeClipUsageCount } from '../../model'
import type { SongDocument } from '../../model/types'

type InterludesSectionProps = {
  document: SongDocument
  documentSend: (event: DocumentMachineEvent) => void
  appSend: (event: AppMachineEvent) => void
  songEntryId: string
}

export function InterludesSection({
  document,
  documentSend,
  appSend,
  songEntryId,
}: InterludesSectionProps) {
  const clips = Object.values(document.interludes)

  const addRow = () => {
    const first = clips[0]
    if (!first || document.tiers.length < 2) return
    documentSend({
      type: 'edit',
      input: {
        type: 'addInterludeAssignment',
        row: { fromTier: 1, toTier: 2, interludeId: first.id },
      },
    })
  }

  return (
    <section className="editor-section">
      <h2>Interludes</h2>
      <div className="editor-subsection">
        <h3>Defaults</h3>
        <label className="editor-field">
          <span>Song fallback</span>
          <select
            value={document.interludeDefaults.song}
            onChange={(e) =>
              documentSend({
                type: 'edit',
                input: { type: 'setInterludeDefaults', song: e.target.value },
              })
            }
          >
            {clips.map((clip) => (
              <option key={clip.id} value={clip.id}>
                {clip.name}
              </option>
            ))}
          </select>
        </label>
        {document.tiers.map((tier, index) => {
          const tierNumber = index + 1
          const value = document.interludeDefaults.byFromTier[tierNumber] ?? ''
          return (
            <label key={tier.name + tierNumber} className="editor-field">
              <span>When leaving tier {tierNumber}</span>
              <select
                value={value}
                onChange={(e) => {
                  const clipId = e.target.value
                  documentSend({
                    type: 'edit',
                    input: {
                      type: 'setInterludeDefaults',
                      fromTier: { tier: tierNumber, clipId: clipId === '' ? null : clipId },
                    },
                  })
                }}
              >
                <option value="">Song default</option>
                {clips.map((clip) => (
                  <option key={clip.id} value={clip.id}>
                    {clip.name}
                  </option>
                ))}
              </select>
            </label>
          )
        })}
      </div>

      <h3>Clips</h3>
      <table className="editor-table">
        <thead>
          <tr>
            <th>Name</th>
            <th>Length</th>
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
                        library: 'interludes',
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
                  value={clip.lengthBeats}
                  onChange={(e) => {
                    const n = Number(e.target.value)
                    if (!Number.isFinite(n)) return
                    documentSend({
                      type: 'request.clipLength',
                      library: 'interludes',
                      clipId: clip.id,
                      lengthBeats: n,
                    })
                  }}
                />
              </td>
              <td>{interludeClipUsageCount(document, clip.id)}</td>
              <td className="editor-table-actions">
                <button
                  type="button"
                  className="btn-text"
                  onClick={() =>
                    navigateTo(appSend, notesRoute(songEntryId, `interlude:${clip.id}`))
                  }
                >
                  Edit notes
                </button>
                <button
                  type="button"
                  className="btn-text"
                  onClick={() =>
                    documentSend({
                      type: 'edit',
                      input: { type: 'duplicateInterludeClip', clipId: clip.id },
                    })
                  }
                >
                  Duplicate
                </button>
                <button
                  type="button"
                  className="btn-text"
                  disabled={clip.id === document.interludeDefaults.song}
                  onClick={() =>
                    documentSend({
                      type: 'request.removeClip',
                      library: 'interludes',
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
            input: { type: 'addInterludeClip', name: 'New interlude', lengthBeats: 2 },
          })
        }
      >
        Add interlude clip
      </button>

      <h3>Assignments</h3>
      <table className="editor-table">
        <thead>
          <tr>
            <th>Clip</th>
            <th>From</th>
            <th>To</th>
            <th>Bar</th>
            <th>Beat</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {document.transitions.map((row) => (
            <tr key={row.id}>
              <td>
                <select
                  value={row.interludeId}
                  onChange={(e) =>
                    documentSend({
                      type: 'edit',
                      input: {
                        type: 'updateInterludeAssignment',
                        id: row.id,
                        patch: { interludeId: e.target.value },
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
                <input
                  type="number"
                  min={1}
                  max={document.tiers.length}
                  value={row.fromTier}
                  onChange={(e) => {
                    const fromTier = Number(e.target.value)
                    if (!Number.isFinite(fromTier)) return
                    documentSend({
                      type: 'edit',
                      input: {
                        type: 'updateInterludeAssignment',
                        id: row.id,
                        patch: { fromTier },
                      },
                    })
                  }}
                />
              </td>
              <td>
                <input
                  type="number"
                  min={1}
                  max={document.tiers.length}
                  value={row.toTier}
                  onChange={(e) => {
                    const toTier = Number(e.target.value)
                    if (!Number.isFinite(toTier)) return
                    documentSend({
                      type: 'edit',
                      input: {
                        type: 'updateInterludeAssignment',
                        id: row.id,
                        patch: { toTier },
                      },
                    })
                  }}
                />
              </td>
              <td>
                <input
                  type="number"
                  min={1}
                  placeholder="Any"
                  value={row.at?.bar ?? ''}
                  onChange={(e) => {
                    const raw = e.target.value
                    if (raw === '') {
                      documentSend({
                        type: 'edit',
                        input: {
                          type: 'updateInterludeAssignment',
                          id: row.id,
                          patch: { at: undefined },
                        },
                      })
                      return
                    }
                    const bar = Number(raw)
                    if (!Number.isFinite(bar)) return
                    documentSend({
                      type: 'edit',
                      input: {
                        type: 'updateInterludeAssignment',
                        id: row.id,
                        patch: { at: { bar, beat: row.at?.beat ?? 1 } },
                      },
                    })
                  }}
                />
              </td>
              <td>
                <input
                  type="number"
                  min={1}
                  placeholder="Any"
                  value={row.at?.beat ?? ''}
                  onChange={(e) => {
                    const raw = e.target.value
                    if (raw === '') {
                      documentSend({
                        type: 'edit',
                        input: {
                          type: 'updateInterludeAssignment',
                          id: row.id,
                          patch: { at: undefined },
                        },
                      })
                      return
                    }
                    const beat = Number(raw)
                    if (!Number.isFinite(beat)) return
                    documentSend({
                      type: 'edit',
                      input: {
                        type: 'updateInterludeAssignment',
                        id: row.id,
                        patch: { at: { bar: row.at?.bar ?? 1, beat } },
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
                      input: { type: 'removeInterludeAssignment', id: row.id },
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
        onClick={addRow}
        disabled={document.tiers.length < 2}
      >
        Add assignment
      </button>
    </section>
  )
}
