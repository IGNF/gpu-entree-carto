import type { GpuLayerCatalogEntry } from '@/lib/layerConfig/gpuLayerConfig'
import { pathToPermalinkId } from '@/lib/map/mapPermalink'

/** gpu-client : `v:w:x:y:z` (catalogue, opacité, pile, gris, visibilité panneau). */
export type LayerPermalinkState = {
  /** v — case catalogue */
  checked: boolean
  /** w — opacité 0–1 */
  opacity: number
  /** x — index pile Couches de données (0 = haut) ; absent = ordre par défaut */
  stackIndex?: number
  /** y — niveaux de gris (0 couleur, 1 gris) */
  grayscale: boolean
  /** z — visible sur la carte dans le panneau (1 affichée, 0 masquée) */
  visible: boolean
}

export function formatPermalinkOpacity(opacity: number): string {
  const n = Math.min(1, Math.max(0, opacity))
  const rounded = Math.round(n * 100) / 100
  return String(rounded)
}

/**
 * Formats lus : `v:w:x:y:z` (actuel), `v:w:x:y` et `v:w` (anciens liens gpu-client : case + opacité).
 * Sans `x`, l'ordre de la pile reste celui par défaut.
 */
export function decodeLayerPermalinkValue(raw: string): LayerPermalinkState | null {
  const parts = raw.split(':')
  if (parts.length < 2) return null
  const head = parts[0]
  if (head !== '0' && head !== '1') return null
  const checked = head === '1'
  const opacity = Number(parts[1])
  if (parts[1] === '' || !Number.isFinite(opacity)) return null
  const x = parts.length >= 3 && parts[2] !== '' ? Number(parts[2]) : NaN
  const state: LayerPermalinkState = {
    checked,
    opacity: Math.min(1, Math.max(0, opacity)),
    grayscale: parts.length >= 4 ? parts[3] === '1' : false,
    // z absent (anciens formats) : affichée si cochée
    visible: parts.length >= 5 ? parts[4] === '1' : checked,
  }
  if (Number.isInteger(x) && x >= 0) state.stackIndex = x
  return state
}

/** Forme courte `v:w` (= ancien format gpu-client) quand pile, gris et affichage sont par défaut. */
export function encodeLayerPermalinkValue(state: LayerPermalinkState): string {
  const v = state.checked ? 1 : 0
  const w = formatPermalinkOpacity(state.opacity)
  if (state.stackIndex === undefined && !state.grayscale && (state.visible || !state.checked)) {
    return `${v}:${w}`
  }
  // x vide = ordre par défaut (ex. `1:0.7::0:0` couche masquée sans pile personnalisée)
  const x = state.stackIndex ?? ''
  const y = state.grayscale ? 1 : 0
  const z = state.visible ? 1 : 0
  return `${v}:${w}:${x}:${y}:${z}`
}

/** Clés permalink gpu-client pour une entrée catalogue (alias `scot`, chemins `a,b`). */
export function permalinkIdsForCatalogEntry(entry: GpuLayerCatalogEntry): string[] {
  const ids = new Set<string>()
  const parts = entry.path.split('/').filter(Boolean)
  if (parts.length) {
    ids.add(parts.join(','))
    ids.add(parts[parts.length - 1])
  }
  const legacy = pathToPermalinkId(entry.path)
  if (legacy) ids.add(legacy)
  const name = entry.config.name?.trim()
  if (name) ids.add(name)
  return [...ids]
}

function shouldPreferPermalinkTarget(
  current: GpuLayerCatalogEntry,
  existing: GpuLayerCatalogEntry,
): boolean {
  const curLegend = Boolean(current.config.onlyLegend)
  const exLegend = Boolean(existing.config.onlyLegend)
  if (curLegend && !exLegend) return false
  if (!curLegend && exLegend) return true
  return current.path.length < existing.path.length
}

export function buildCatalogIdByPermalinkId(entries: GpuLayerCatalogEntry[]): Map<string, string> {
  const byId = new Map(entries.map((e) => [e.id, e]))
  const map = new Map<string, string>()
  for (const entry of entries) {
    for (const permalinkId of permalinkIdsForCatalogEntry(entry)) {
      const prevId = map.get(permalinkId)
      if (!prevId) {
        map.set(permalinkId, entry.id)
        continue
      }
      const prevEntry = byId.get(prevId)
      if (prevEntry && shouldPreferPermalinkTarget(entry, prevEntry)) {
        map.set(permalinkId, entry.id)
      }
    }
  }
  return map
}

export function defaultOpacityFromCatalogEntry(entry: GpuLayerCatalogEntry): number {
  if (typeof entry.config.opacity === 'number' && Number.isFinite(entry.config.opacity)) {
    return entry.config.opacity
  }
  return 0.7
}
