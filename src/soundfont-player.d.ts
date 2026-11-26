declare module 'soundfont-player' {
  import type { AudioNode, AudioParam } from 'web-audio-api'

  export interface Player {
    play: (
      note: string | number,
      when?: number,
      options?: { duration?: number; gain?: number; attack?: number; release?: number }
    ) => AudioNode
    schedule: (
      when: number,
      events: Array<{ time: number; note: string | number; duration?: number; gain?: number }>
    ) => void
    stop: (when?: number) => void
    connect: (dest: AudioNode) => Player
    disconnect: () => Player
    gain: AudioParam
  }

  export interface Soundfont {
    instrument: (
      ac: AudioContext,
      name: string,
      options?: { soundfont?: string; format?: string; gain?: number }
    ) => Promise<Player>
    load: (
      ac: AudioContext,
      name: string,
      options?: { soundfont?: string; format?: string }
    ) => Promise<Player>
  }

  const Soundfont: Soundfont
  export default Soundfont
  export type { Player }
}