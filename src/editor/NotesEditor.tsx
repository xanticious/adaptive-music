import type { AppMachineEvent } from '../machines/appMachine'
import { navigateTo } from '../machines/appMachine'
import type { SongDocument } from '../model/types'
import { partLabel } from '../model'
import { routeToPathname } from '../machines/routes'

type NotesEditorProps = {
  document: SongDocument | null
  partId: string
  appSend: (event: AppMachineEvent) => void
}

export function NotesEditor({ document, partId, appSend }: NotesEditorProps) {
  const editorHref = routeToPathname({ page: 'editor' })
  const label = document ? partLabel(document, partId) : null
  const title = label ?? partId

  return (
    <div className="editor-shell">
      <header className="editor-header">
        <a
          href={editorHref}
          onClick={(e) => {
            e.preventDefault()
            navigateTo(appSend, { page: 'editor' })
          }}
        >
          ← Song editor
        </a>
        <h1>Notes · {title}</h1>
        <p className="lede">
          Staff, piano roll, lead sheet, and ABC views arrive in a later phase. Playback controls
          land in the next editor phase.
        </p>
      </header>
    </div>
  )
}
