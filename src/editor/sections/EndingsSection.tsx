import type { AppMachineEvent } from '../../machines/appMachine'
import { navigateTo } from '../../machines/appMachine'
import type { DocumentMachineEvent } from '../../machines/documentMachine'
import { endingClipUsageCount } from '../../model'
import type { SongDocument } from '../../model/types'

type EndingsSectionProps = {
  document: SongDocument
  documentSend: (event: DocumentMachineEvent) => void
  appSend: (event: AppMachineEvent) => void
}

export function EndingsSection({ document, documentSend, appSend }: EndingsSectionProps) {
  const clips = Object.values(document.endings)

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
                  onClick={() =>
                    navigateTo(appSend, { page: 'notes', partId: `ending:${clip.id}` })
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
          {document.endingAssignments.map((row) => (
            <tr key={row.id}>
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
