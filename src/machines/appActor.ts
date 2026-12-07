import { createActor } from 'xstate'
import { appMachine } from './appMachine'
import { documentMachine } from './documentMachine'
import { libraryMachine } from './libraryMachine'
import { songEditorMachine } from './songEditorMachine'

export const appActor = createActor(appMachine)
export const libraryActor = createActor(libraryMachine)
export const documentActor = createActor(documentMachine)
export const songEditorActor = createActor(songEditorMachine)

appActor.start()
libraryActor.start()
documentActor.start()
songEditorActor.start()
