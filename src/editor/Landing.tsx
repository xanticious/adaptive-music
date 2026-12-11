import type { AppMachineEvent } from '../machines/appMachine'
import { navigateTo } from '../machines/appMachine'
import { routeToPathname } from '../machines/routes'

type LandingProps = {
  send: (event: AppMachineEvent) => void
}

export function Landing({ send }: LandingProps) {
  const playerHref = routeToPathname({ page: 'player' })
  const editorHref = routeToPathname({ page: 'editor' })
  const pianoHref = routeToPathname({ page: 'qwertyPiano' })

  return (
    <div className="editor-shell landing">
      <header>
        <h1>Adaptive Score</h1>
        <p className="lede">
          Compose adaptive orchestral arrangements and hear how intensity tiers respond to play.
        </p>
      </header>

      <nav className="landing-nav" aria-label="App sections">
        <a
          className="landing-card"
          href={playerHref}
          onClick={(e) => {
            e.preventDefault()
            navigateTo(send, { page: 'player' })
          }}
        >
          <h2>Song Player</h2>
          <p>
            Load bundled songs, change tempo and tier, run scenarios, and mix roles — the prototype
            player unchanged from the first release.
          </p>
        </a>

        <a
          className="landing-card"
          href={editorHref}
          onClick={(e) => {
            e.preventDefault()
            navigateTo(send, { page: 'editor' })
          }}
        >
          <h2>Song Editor</h2>
          <p>
            Import or create JSON scores, edit tiers, interludes, and endings, then download a file
            the player can load.
          </p>
        </a>

        <a
          className="landing-card"
          href={pianoHref}
          onClick={(e) => {
            e.preventDefault()
            navigateTo(send, { page: 'qwertyPiano' })
          }}
        >
          <h2>QWERTY Piano</h2>
          <p>
            Play a soundfont keyboard from your computer keys with tempo, meter, and rhythmic
            quantization.
          </p>
        </a>
      </nav>
    </div>
  )
}
