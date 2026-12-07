import { createActor } from 'xstate'
import { appMachine } from './appMachine'

export const appActor = createActor(appMachine)
appActor.start()
