import { createActor } from 'xstate'
import { appMachine } from './appMachine'
import { documentMachine } from './documentMachine'
import { libraryMachine } from './libraryMachine'
import { songEditorMachine } from './songEditorMachine'
import { transportActor } from './transportActor'

export const appActor = createActor(appMachine)
export const libraryActor = createActor(libraryMachine)
export const documentActor = createActor(documentMachine)
export const songEditorActor = createActor(songEditorMachine)
export { transportActor }

appActor.start()
libraryActor.start()
documentActor.start()
songEditorActor.start()
transportActor.start()
