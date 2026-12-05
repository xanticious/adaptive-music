import type { CompiledSong } from '../audio/songCompile'
import { MIN_TIER } from '../audio/types'
import { diffTierContent, tierShortTitle, tierThermometerFillPercent } from '../audio/tierContent'

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

export function renderTierThermometerMarkup(maxTier: number): string {
  const marks = Array.from({ length: maxTier }, (_, i) => maxTier - i)
  return `
    <div class="tier-panel" aria-label="Tier level">
      <div class="tier-thermo-wrap">
        <div class="tier-thermo" role="meter" aria-valuemin="${MIN_TIER}" aria-valuemax="${maxTier}" aria-valuenow="1">
          <div class="tier-thermo-track">
            <div class="tier-thermo-fill" id="tier-thermo-fill"></div>
            <ul class="tier-thermo-marks">
              ${marks
                .map(
                  (t) =>
                    `<li class="tier-thermo-mark" data-tier="${t}" role="button" tabindex="0" title="Jump to tier ${t}"><span class="tier-thermo-num">${t}</span></li>`
                )
                .join('')}
            </ul>
          </div>
        </div>
      </div>
      <div class="tier-panel-actions">
        <button type="button" id="tier-up" class="primary">Tier up</button>
        <button type="button" id="tier-down">Tier down</button>
        <button type="button" id="tier-reset">Back to Tier 1</button>
        <p class="hint tier-keys"><kbd>↑</kbd> up · <kbd>↓</kbd> down · click thermometer · <kbd>Home</kbd> reset</p>
      </div>
      <div class="tier-panel-detail">
        <h3 class="tier-detail-title" id="tier-detail-title">Tier 1</h3>
        <p class="hint tier-detail-desc" id="tier-detail-desc"></p>
        <ul class="tier-detail-list" id="tier-detail-list"></ul>
        <p class="tier-detail-removed hint" id="tier-detail-removed" hidden></p>
      </div>
    </div>
  `
}

function highlightIdsForTier(song: CompiledSong, tier: number): Set<string> {
  const diff = diffTierContent(song, tier)
  const ids = new Set<string>()
  for (const a of diff.added) ids.add(a.id)
  for (const c of diff.changed) ids.add(c.to.id)
  return ids
}

export function updateTierThermometer(root: HTMLElement, tier: number, song: CompiledSong): void {
  const maxTier = song.maxTier
  const clamped = Math.max(MIN_TIER, Math.min(maxTier, tier))
  const thermo = root.querySelector<HTMLElement>('.tier-thermo')!
  const fill = root.querySelector<HTMLElement>('#tier-thermo-fill')!
  const title = root.querySelector<HTMLElement>('#tier-detail-title')!
  const desc = root.querySelector<HTMLElement>('#tier-detail-desc')!
  const list = root.querySelector<HTMLElement>('#tier-detail-list')!
  const removedEl = root.querySelector<HTMLElement>('#tier-detail-removed')!
  const compiledTier = song.tiers[clamped - 1]

  thermo.setAttribute('aria-valuemax', String(maxTier))
  thermo.setAttribute('aria-valuenow', String(clamped))
  fill.style.height = `${tierThermometerFillPercent(clamped, maxTier)}%`

  root.querySelectorAll<HTMLElement>('.tier-thermo-mark').forEach((el) => {
    const t = Number(el.dataset.tier)
    el.classList.toggle('is-active', t <= clamped)
    el.classList.toggle('is-current', t === clamped)
  })

  title.textContent = tierShortTitle(compiledTier)
  desc.textContent = compiledTier?.description ?? ''

  const items = compiledTier?.items ?? []
  const highlights = highlightIdsForTier(song, clamped)
  const diff = diffTierContent(song, clamped)

  list.innerHTML = items
    .map((item) => {
      const classes = ['tier-detail-item']
      if (highlights.has(item.id)) classes.push('is-new')
      const changed = diff.changed.find((c) => c.to.id === item.id)
      const titleAttr = changed
        ? ` title="Was: ${escapeHtml(changed.from.label)}"`
        : ''
      return `<li class="${classes.join(' ')}"${titleAttr}>${escapeHtml(item.label)}</li>`
    })
    .join('')

  if (diff.removed.length > 0 || diff.changed.length > 0) {
    const parts: string[] = []
    for (const r of diff.removed) {
      parts.push(`Removed: ${r.label}`)
    }
    for (const c of diff.changed) {
      parts.push(`Changed: ${c.from.label} → ${c.to.label}`)
    }
    removedEl.textContent = parts.join(' · ')
    removedEl.hidden = false
  } else {
    removedEl.textContent = ''
    removedEl.hidden = true
  }
}