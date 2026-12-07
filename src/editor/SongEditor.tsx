import type { AppMachineEvent } from '../machines/appMachine'
import { confirmDialogCopy, type DocumentMachineEvent } from '../machines/documentMachine'
import type { DocumentMachineContext } from '../machines/documentMachine'
import { exportSong } from '../model'
import { triggerJsonDownload } from '../machines/downloadSong'
import type { LibraryEntry } from '../machines/libraryCatalog'
import type { LibraryMachineEvent } from '../machines/libraryMachine'
import { routeToPathname } from '../machines/routes'
import type { SongEditorMachineContext } from '../machines/songEditorMachine'
import type { SongEditorMachineEvent } from '../machines/songEditorMachine'
import { ConfirmDialog } from './ConfirmDialog'
import { EndingsSection } from './sections/EndingsSection'
import { InterludesSection } from './sections/InterludesSection'
import { MetadataSection } from './sections/MetadataSection'
import { SourceSection } from './sections/SourceSection'
import { TiersSection } from './sections/TiersSection'

type SongEditorProps = {
  documentContext: DocumentMachineContext
  songEditorContext: SongEditorMachineContext
  libraryEntries: LibraryEntry[]
  appSend: (event: AppMachineEvent) => void
  documentSend: (event: DocumentMachineEvent) => void
  songEditorSend: (event: SongEditorMachineEvent) => void
  librarySend: (event: LibraryMachineEvent) => void
}

export function SongEditor({
  documentContext,
  songEditorContext,
  libraryEntries,
  appSend,
  documentSend,
  songEditorSend,
  librarySend,
}: SongEditorProps) {
  const { document, dirty, statusError, pendingConfirm, undoStack, redoStack } = documentContext
  const dialog = confirmDialogCopy(pendingConfirm)
  const homeHref = routeToPathname({ page: 'landing' })

  const download = () => {
    if (!document) return
    triggerJsonDownload(exportSong(document), document.name)
    documentSend({ type: 'downloaded' })
  }

  return (
    <div className="editor-shell">
      <header className="editor-header editor-toolbar">
        <a
          href={homeHref}
          onClick={(e) => {
            e.preventDefault()
            documentSend({ type: 'request.navigate', route: { page: 'landing' } })
          }}
        >
          ← Home
        </a>
        <h1>
          {document?.name ?? 'Song editor'}
          {dirty ? (
            <span className="dirty-marker" title="Unsaved changes">
              {' '}
              •
            </span>
          ) : null}
        </h1>
        <div className="editor-header-actions">
          <button
            type="button"
            className="btn-secondary"
            disabled={!document || undoStack.length === 0}
            onClick={() => documentSend({ type: 'undo' })}
          >
            Undo
          </button>
          <button
            type="button"
            className="btn-secondary"
            disabled={!document || redoStack.length === 0}
            onClick={() => documentSend({ type: 'redo' })}
          >
            Redo
          </button>
          <button type="button" className="btn-secondary" disabled={!document} onClick={download}>
            Download JSON
          </button>
        </div>
      </header>

      {statusError ? <p className="editor-status error">{statusError}</p> : null}

      <SourceSection
        entries={libraryEntries}
        selectedEntryId={documentContext.sourceEntryId}
        documentSend={documentSend}
        librarySend={librarySend}
      />

      {document ? (
        <>
          <MetadataSection document={document} documentSend={documentSend} />
          <TiersSection
            document={document}
            selectedTierIndex={songEditorContext.selectedTierIndex}
            documentSend={documentSend}
            songEditorSend={songEditorSend}
            appSend={appSend}
          />
          <EndingsSection document={document} documentSend={documentSend} appSend={appSend} />
          <InterludesSection document={document} documentSend={documentSend} appSend={appSend} />
        </>
      ) : (
        <p className="lede">Choose a bundled song, import JSON, or create a new song.</p>
      )}

      {dialog ? (
        <ConfirmDialog
          title={dialog.title}
          message={dialog.message}
          confirmLabel={dialog.confirmLabel}
          showDownload={dialog.showDownload}
          onCancel={() => documentSend({ type: 'confirm.cancel' })}
          onConfirm={() => documentSend({ type: 'confirm.yes' })}
          onDownload={dialog.showDownload ? download : undefined}
        />
      ) : null}
    </div>
  )
}
