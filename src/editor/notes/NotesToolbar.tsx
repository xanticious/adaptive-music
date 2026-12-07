type NotesToolbarProps = {
  toolbarDuration: number
  dragEnabled?: boolean
  onSelectDuration: (duration: number) => void
}

const DURATIONS = [1, 2, 4, 8, 12, 16] as const

export function NotesToolbar({
  toolbarDuration,
  dragEnabled = false,
  onSelectDuration,
}: NotesToolbarProps) {
  return (
    <div className="notes-toolbar" role="toolbar" aria-label="Note durations">
      {DURATIONS.map((d) => (
        <button
          key={`note-${d}`}
          type="button"
          className={toolbarDuration === d ? 'notes-toolbar-chip active' : 'notes-toolbar-chip'}
          draggable={dragEnabled}
          onDragStart={(e) => {
            e.dataTransfer.setData('application/x-adaptive-duration', String(d))
            e.dataTransfer.effectAllowed = 'copy'
          }}
          onClick={() => onSelectDuration(d)}
        >
          {d}
        </button>
      ))}
      <button
        type="button"
        className="notes-toolbar-chip rest-chip"
        draggable={dragEnabled}
        onDragStart={(e) => {
          e.dataTransfer.setData('application/x-adaptive-rest', '1')
          e.dataTransfer.setData('application/x-adaptive-duration', String(toolbarDuration))
          e.dataTransfer.effectAllowed = 'copy'
        }}
      >
        Rest
      </button>
    </div>
  )
}
