import { addFileLibraryEntry, type LibraryEntry } from '../../machines/libraryCatalog'
import type { DocumentMachineEvent } from '../../machines/documentMachine'
import type { LibraryMachineEvent } from '../../machines/libraryMachine'
import type { SongFileJson } from '../../audio/songSchema'

type SourceSectionProps = {
  entries: LibraryEntry[]
  selectedEntryId: string | null
  documentSend: (event: DocumentMachineEvent) => void
  librarySend: (event: LibraryMachineEvent) => void
}

export function SourceSection({
  entries,
  selectedEntryId,
  documentSend,
  librarySend,
}: SourceSectionProps) {
  const openEntry = (entry: LibraryEntry) => {
    documentSend({
      type: 'request.open.library',
      entryId: entry.id,
      raw: entry.raw,
    })
  }

  return (
    <section className="editor-section">
      <h2>Source</h2>
      <label className="editor-field">
        <span>Song</span>
        <select
          value={selectedEntryId ?? ''}
          onChange={(e) => {
            const entry = entries.find((row) => row.id === e.target.value)
            if (entry) openEntry(entry)
          }}
        >
          <option value="" disabled>
            Select a song…
          </option>
          {entries.map((entry) => (
            <option key={entry.id} value={entry.id}>
              {entry.label}
            </option>
          ))}
        </select>
      </label>
      <div className="editor-row">
        <label className="btn-secondary file-input-label">
          Import JSON
          <input
            type="file"
            accept="application/json,.json"
            hidden
            onChange={async (e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (!file) return
              try {
                const text = await file.text()
                const raw = JSON.parse(text) as SongFileJson
                const entry = addFileLibraryEntry(raw, file.name)
                librarySend({ type: 'file.imported', entry })
                documentSend({
                  type: 'request.open.library',
                  entryId: entry.id,
                  raw: entry.raw,
                })
              } catch {
                documentSend({
                  type: 'import.parseError',
                  message: `Could not parse ${file.name} as JSON.`,
                })
              }
            }}
          />
        </label>
        <button
          type="button"
          className="btn-secondary"
          onClick={() => documentSend({ type: 'request.open.new' })}
        >
          New song
        </button>
      </div>
    </section>
  )
}
