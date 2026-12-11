import { useMemo } from 'react'
import { midiToNoteName } from '../../audio/scales'
import {
  KEYBOARD_BLACK_HEIGHT,
  KEYBOARD_HEIGHT,
  keyboardCanvasWidth,
  keyboardLayoutForBase,
} from '../../model/qwertyPianoLayout'

type VisualKeyboardProps = {
  octaveBase: number
  pressedMidis: number[]
}

export function VisualKeyboard({ octaveBase, pressedMidis }: VisualKeyboardProps) {
  const layout = useMemo(() => keyboardLayoutForBase(octaveBase), [octaveBase])
  const width = useMemo(() => keyboardCanvasWidth(layout), [layout])
  const pressed = useMemo(() => new Set(pressedMidis), [pressedMidis])

  const whites = layout.filter((k) => !k.isBlack)
  const blacks = layout.filter((k) => k.isBlack)

  return (
    <div className="qwerty-piano-keyboard-wrap">
      <svg
        className="qwerty-piano-keyboard"
        width={width}
        height={KEYBOARD_HEIGHT}
        role="img"
        aria-label="Computer keyboard piano mapping"
      >
        {whites.map((k) => (
          <g key={k.midi}>
            <rect
              x={k.x}
              y={0}
              width={k.width}
              height={KEYBOARD_HEIGHT}
              rx={3}
              className={pressed.has(k.midi) ? 'qwerty-key white pressed' : 'qwerty-key white'}
            />
            <text
              x={k.x + k.width / 2}
              y={KEYBOARD_HEIGHT - 10}
              textAnchor="middle"
              className="qwerty-key-label"
            >
              {k.keyLabel.toUpperCase()}
            </text>
            <text
              x={k.x + k.width / 2}
              y={KEYBOARD_HEIGHT - 26}
              textAnchor="middle"
              className="qwerty-key-note"
            >
              {midiToNoteName(k.midi)}
            </text>
          </g>
        ))}
        {blacks.map((k) => (
          <g key={k.midi}>
            <rect
              x={k.x}
              y={0}
              width={k.width}
              height={KEYBOARD_BLACK_HEIGHT}
              rx={2}
              className={pressed.has(k.midi) ? 'qwerty-key black pressed' : 'qwerty-key black'}
            />
            <text
              x={k.x + k.width / 2}
              y={KEYBOARD_BLACK_HEIGHT - 8}
              textAnchor="middle"
              className="qwerty-key-label dark"
            >
              {k.keyLabel.toUpperCase()}
            </text>
          </g>
        ))}
      </svg>
    </div>
  )
}
