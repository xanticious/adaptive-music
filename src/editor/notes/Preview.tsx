import { soundfontInstrumentName } from '../../audio/instrumentNames'
import { readPartNotes, parsePartRef } from '../../model/partResolve'
import { rolesForPreview } from '../../model/staffDisplay'
import type { SongDocument } from '../../model/types'
import { Staff } from './Staff'

type PreviewProps = {
  document: SongDocument
  partId: string
}

export function Preview({ document, partId }: PreviewProps) {
  const ref = parsePartRef(partId)
  const notes = ref ? readPartNotes(document, ref) : null
  const roles = rolesForPreview(notes ?? [])

  if (roles.length === 0) {
    return <p className="lede">No notes in this part yet.</p>
  }

  return (
    <div className="staff-preview">
      {roles.map((role) => (
        <section key={role} className="staff-preview-block">
          <h3 className="staff-preview-role">{soundfontInstrumentName(role)}</h3>
          <Staff
            document={document}
            partId={partId}
            role={role}
            selectedKeys={[]}
            toolbarDuration={4}
            staffDrag={null}
            readOnly
            notesSend={() => {}}
            onSelectNote={() => {}}
            onInsertNote={() => {}}
            onClearSpan={() => {}}
            onNudgeNotes={() => {}}
            onSetCursor={() => {}}
          />
        </section>
      ))}
    </div>
  )
}
