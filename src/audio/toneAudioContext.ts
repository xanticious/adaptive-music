import * as Tone from 'tone'

type NativeAudioContextCtor = typeof AudioContext

let unlockedNative: AudioContext | null = null

function nativeAudioContextCtor(): NativeAudioContextCtor | null {
  if (typeof globalThis.AudioContext === 'function') return globalThis.AudioContext
  const webkit = (globalThis as { webkitAudioContext?: NativeAudioContextCtor }).webkitAudioContext
  return webkit ?? null
}

export function isUsableAudioContext(raw: unknown): raw is AudioContext {
  const NativeCtx = nativeAudioContextCtor()
  if (!NativeCtx || typeof raw !== 'object' || raw === null) return false
  return raw instanceof NativeCtx
}

export function unlockAudioFromUserGesture(): void {
  const NativeCtx = nativeAudioContextCtor()
  if (!NativeCtx) return

  const raw = Tone.getContext().rawContext
  if (raw instanceof NativeCtx && raw.state !== 'closed') {
    unlockedNative = raw
    void raw.resume()
    void Tone.start()
    return
  }

  if (unlockedNative && unlockedNative.state !== 'closed') {
    void unlockedNative.resume()
    void Tone.start()
    return
  }

  const native = new NativeCtx()
  unlockedNative = native
  Tone.setContext(new Tone.Context({ context: native }), true)
  void native.resume()
  void Tone.start()
}

export async function ensureNativeToneAudio(): Promise<AudioContext> {
  const NativeCtx = nativeAudioContextCtor()
  if (!NativeCtx) {
    throw new Error('Web Audio API is not available in this environment')
  }

  if (!unlockedNative || unlockedNative.state === 'closed') {
    unlockAudioFromUserGesture()
  }

  const native = unlockedNative
  if (!native) {
    throw new Error('Audio was not unlocked from a user gesture')
  }

  if (native.state === 'suspended') {
    await native.resume()
  }
  return native
}
