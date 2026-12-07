import type { AppMachineEvent } from '../machines/appMachine'
import { navigateTo } from '../machines/appMachine'
import { routeToPathname } from '../machines/routes'

type EditorPlaceholderProps = {
  send: (event: AppMachineEvent) => void
}

export function EditorPlaceholder({ send }: EditorPlaceholderProps) {
  const homeHref = routeToPathname({ page: 'landing' })

  return (
    <div className="editor-shell">
      <header className="editor-header">
        <a
          href={homeHref}
          onClick={(e) => {
            e.preventDefault()
            navigateTo(send, { page: 'landing' })
          }}
        >
          ← Home
        </a>
        <h1>Song editor</h1>
        <p className="lede">Document editing arrives in the next implementation phase.</p>
      </header>
    </div>
  )
}

type NotesPlaceholderProps = {
  send: (event: AppMachineEvent) => void
  partId: string
}

export function NotesPlaceholder({ send, partId }: NotesPlaceholderProps) {
  const editorHref = routeToPathname({ page: 'editor' })

  return (
    <div className="editor-shell">
      <header className="editor-header">
        <a
          href={editorHref}
          onClick={(e) => {
            e.preventDefault()
            navigateTo(send, { page: 'editor' })
          }}
        >
          ← Song editor
        </a>
        <h1>Notes · {partId}</h1>
        <p className="lede">
          Staff, piano roll, lead sheet, and ABC views arrive in a later phase.
        </p>
      </header>
    </div>
  )
}
