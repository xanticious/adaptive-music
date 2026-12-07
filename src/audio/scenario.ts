import { barBeatToTick } from './songTiming'

export interface ScenarioStep {
  type: 'tier_at' | 'wait_until' | 'transition' | 'stop' | 'rest'
  tier?: number
  bar?: number
  beat?: number
  sixteenth?: number
}

const RE_TIER_AT =
  /^(?:start\s+on\s+)?tier\s+(\d+)\s+at\s+(\d+)\.(\d+)(?:\.(\d+))?(?:\s+till\s+(\d+)\.(\d+)(?:\.(\d+))?)?/i
const RE_WAIT_UNTIL = /^(?:till|until|wait\s+until)\s+(\d+)\.(\d+)(?:\.(\d+))?/i
const RE_TRANSITION = /^transition(?:\s+to)?\s+tier\s+(\d+)/i
const RE_STOP_AT = /^stop\s+at\s+(\d+)\.(\d+)(?:\.(\d+))?/i
const RE_STOP = /^stop$/i
const RE_REST_AT = /^rest\s+(?:at|until)\s+(\d+)\.(\d+)(?:\.(\d+))?/i
const RE_REST = /^rest$/i

function parseBarBeatBeat(
  barStr: string,
  beatStr: string,
  sixteenthStr?: string
): { bar: number; beat: number; sixteenth: number } {
  const bar = Number(barStr)
  const beat = Number(beatStr)
  const sixteenth = sixteenthStr !== undefined ? Number(sixteenthStr) : 0
  return { bar, beat, sixteenth }
}

export function parseScenario(script: string): ScenarioStep[] {
  const steps: ScenarioStep[] = []
  for (const rawLine of script.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line || line.startsWith('#')) continue

    let m = RE_TIER_AT.exec(line)
    if (m) {
      const tier = Number(m[1])
      const pos = parseBarBeatBeat(m[2]!, m[3]!, m[4])
      steps.push({ type: 'tier_at', tier, ...pos })
      if (m[5]) {
        const waitPos = parseBarBeatBeat(m[5], m[6]!, m[7])
        steps.push({ type: 'wait_until', ...waitPos })
      }
      continue
    }

    m = RE_WAIT_UNTIL.exec(line)
    if (m) {
      const pos = parseBarBeatBeat(m[1]!, m[2]!, m[3])
      steps.push({ type: 'wait_until', ...pos })
      continue
    }

    m = RE_TRANSITION.exec(line)
    if (m) {
      steps.push({ type: 'transition', tier: Number(m[1]) })
      continue
    }

    m = RE_STOP_AT.exec(line)
    if (m) {
      const pos = parseBarBeatBeat(m[1]!, m[2]!, m[3])
      steps.push({ type: 'stop', ...pos })
      continue
    }

    if (RE_STOP.test(line)) {
      steps.push({ type: 'stop' })
      continue
    }

    m = RE_REST_AT.exec(line)
    if (m) {
      const pos = parseBarBeatBeat(m[1]!, m[2]!, m[3])
      steps.push({ type: 'rest', ...pos })
      continue
    }

    if (RE_REST.test(line)) {
      steps.push({ type: 'rest' })
      continue
    }

    throw new Error(`Unrecognized scenario line: ${line}`)
  }
  return steps
}

export function stepToTick(
  step: Pick<ScenarioStep, 'bar' | 'beat' | 'sixteenth'>,
  barTicks = 16
): number {
  return barBeatToTick(step.bar ?? 1, step.beat ?? 1, step.sixteenth ?? 0, barTicks)
}

export function stepHasTiming(step: ScenarioStep): step is ScenarioStep & {
  bar: number
  beat: number
  sixteenth?: number
} {
  return step.bar !== undefined && step.beat !== undefined
}
