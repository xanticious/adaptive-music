import type { DocumentMachineEvent } from '../../machines/documentMachine'
import type { SongDocument } from '../../model/types'

const METER_PRESETS = ['2/2', '2/4', '3/4', '4/4', '6/8']

type MetadataSectionProps = {
  document: SongDocument
  documentSend: (event: DocumentMachineEvent) => void
}

export function MetadataSection({ document, documentSend }: MetadataSectionProps) {
  const meterOptions = METER_PRESETS.includes(document.timeSignature)
    ? METER_PRESETS
    : [...METER_PRESETS, document.timeSignature]

  return (
    <section className="editor-section">
      <h2>Metadata</h2>
      <label className="editor-field">
        <span>Name</span>
        <input
          type="text"
          value={document.name}
          onChange={(e) =>
            documentSend({ type: 'edit', input: { type: 'setMetadata', name: e.target.value } })
          }
        />
      </label>
      <label className="editor-field">
        <span>Description</span>
        <textarea
          rows={2}
          value={document.description}
          onChange={(e) =>
            documentSend({
              type: 'edit',
              input: { type: 'setMetadata', description: e.target.value },
            })
          }
        />
      </label>
      <label className="editor-field">
        <span>Key</span>
        <input
          type="text"
          value={document.key}
          onChange={(e) =>
            documentSend({ type: 'edit', input: { type: 'setMetadata', key: e.target.value } })
          }
        />
      </label>
      <div className="editor-row">
        <label className="editor-field">
          <span>Time signature</span>
          <select
            value={document.timeSignature}
            onChange={(e) =>
              documentSend({ type: 'request.timeSignature', timeSignature: e.target.value })
            }
          >
            {meterOptions.map((meter) => (
              <option key={meter} value={meter}>
                {meter}
              </option>
            ))}
          </select>
        </label>
        <label className="editor-field">
          <span>Loop length (bars)</span>
          <input
            type="number"
            min={1}
            step={1}
            value={document.loopLengthBars}
            onChange={(e) => {
              const n = Number(e.target.value)
              if (!Number.isFinite(n)) return
              documentSend({ type: 'request.loopLength', loopLengthBars: n })
            }}
          />
        </label>
      </div>
    </section>
  )
}
