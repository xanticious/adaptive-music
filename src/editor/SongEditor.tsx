import { useEffect, useMemo } from 'react'
import { compileSong } from '../audio/songCompile'
import type { SfxId } from '../audio/types'
import type { AppMachineEvent } from '../machines/appMachine'
import { confirmDialogCopy, type DocumentMachineEvent } from '../machines/documentMachine'
import type { DocumentMachineContext } from '../machines/documentMachine'
import { exportSong } from '../model'
import { triggerJsonDownload } from '../machines/downloadSong'
import type { LibraryEntry } from '../machines/libraryCatalog'
import type { LibraryMachineEvent } from '../machines/libraryMachine'
import { navigateTo } from '../machines/appMachine'
import { routeToPathname, songEntryIdForRoute } from '../machines/routes'
import type { SongEditorMachineContext } from '../machines/songEditorMachine'
import type { SongEditorMachineEvent } from '../machines/songEditorMachine'
import { ConfirmDialog } from './ConfirmDialog'
import { EndingsSection } from './sections/EndingsSection'
import { InterludesSection } from './sections/InterludesSection'
import { MetadataSection } from './sections/MetadataSection'
import { SourceSection } from './sections/SourceSection'
import { SongPlaybackSection } from './sections/SongPlaybackSection'
import { TiersSection } from './sections/TiersSection'
import type { EngineState } from '../audio/AdaptiveEngine'
import type { TransportMachineEvent } from '../machines/transportActor'

type SongEditorProps = {
  documentContext: DocumentMachineContext
  songEditorContext: SongEditorMachineContext
  libraryEntries: LibraryEntry[]
  transportSnapshot: EngineState
  appSend: (event: AppMachineEvent) => void
  documentSend: (event: DocumentMachineEvent) => void
  songEditorSend: (event: SongEditorMachineEvent) => void
  librarySend: (event: LibraryMachineEvent) => void
  transportSend: (event: TransportMachineEvent) => void
}

export function SongEditor({
  documentContext,
  songEditorContext,
  libraryEntries,
  appSend,
  documentSend,
  songEditorSend,
  librarySend,
  transportSnapshot,
  transportSend,
}: SongEditorProps) {
  const { document, dirty, statusError, pendingConfirm, undoStack, redoStack } = documentContext
  const songEntryId = songEntryIdForRoute(documentContext.sourceEntryId)
  const dialog = confirmDialogCopy(pendingConfirm)
  const homeHref = routeToPathname({ page: 'landing' })
  const compiled = useMemo(() => (document ? compileSong(exportSong(document)) : null), [document])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement
      ) {
        return
      }
      if (event.key >= '1' && event.key <= '5') {
        transportSend({ type: 'sfx', id: Number(event.key) as SfxId })
        event.preventDefault()
        event.stopPropagation()
      }
    }
    window.addEventListener('keydown', onKey, { capture: true })
    return () => window.removeEventListener('keydown', onKey, { capture: true })
  }, [transportSend])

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
            navigateTo(appSend, { page: 'landing' })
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
          {compiled ? (
            <SongPlaybackSection
              compiled={compiled}
              snapshot={transportSnapshot}
              transportSend={transportSend}
            />
          ) : null}
          <TiersSection
            document={document}
            selectedTierIndex={songEditorContext.selectedTierIndex}
            transportSnapshot={transportSnapshot}
            documentSend={documentSend}
            songEditorSend={songEditorSend}
            appSend={appSend}
            transportSend={transportSend}
            songEntryId={songEntryId}
          />
          <EndingsSection
            document={document}
            transportSnapshot={transportSnapshot}
            selectedEndingAssignmentId={songEditorContext.selectedEndingAssignmentId}
            documentSend={documentSend}
            songEditorSend={songEditorSend}
            appSend={appSend}
            transportSend={transportSend}
            songEntryId={songEntryId}
          />
          <InterludesSection
            document={document}
            documentSend={documentSend}
            appSend={appSend}
            songEntryId={songEntryId}
          />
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
