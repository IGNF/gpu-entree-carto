import config from '@/lib/config'
import { MAP_MODE_COORDINATES, MAP_MODE_TERRITORY, type MapModeId } from '@/lib/map/mapMode'

export type FicheInfoEndpointKind = 'combined' | 'territoire' | 'parcelle' | 'coordonnees'

function readConfigUrl(key: string): string | null {
  const bag: Record<string, unknown> = config
  const raw = bag[key]
  if (typeof raw !== 'string') return null
  const trimmed = raw.trim()
  return trimmed.length ? trimmed : null
}

/** Ancien suffixe de périmètre (routes gpu-site supprimées, remplacées par le paramètre `scope`). */
const SCOPE_SUFFIX_RE = /\/(territoire|parcelle|coordonnees)$/

function normalizeBaseUrl(raw: string): string {
  return raw.trim().replace(/\/$/, '').replace(SCOPE_SUFFIX_RE, '')
}

/**
 * Résout l’URL d’appel fiche-info gpu-site : `apiFicheInfoCombinedUrl`, sinon `apiFicheInfoUrl`,
 * avec le périmètre en paramètre `scope` (`both` pour l’appel combiné).
 */
export function resolveFicheInfoEndpointUrl(kind: FicheInfoEndpointKind): string | null {
  const base = readConfigUrl('apiFicheInfoCombinedUrl') ?? readConfigUrl('apiFicheInfoUrl')
  if (!base) return null
  const normalized = normalizeBaseUrl(base)
  const scope = kind === 'combined' ? 'both' : kind
  return `${normalized}${normalized.includes('?') ? '&' : '?'}scope=${scope}`
}

/** URL combinée (territoire + parcelle en un appel). */
export function resolveFicheInfoCombinedFetchUrl(): string | null {
  return resolveFicheInfoEndpointUrl('combined')
}

/**
 * Un seul fetch combiné pour alimenter les deux modes en cache (gpu-site).
 * Désactivable via `gpu.config.apiFicheInfoPreferCombined = false`.
 */
export function preferFicheInfoV2CombinedFetch(): boolean {
  if (!resolveFicheInfoCombinedFetchUrl()) return false
  const bag = config as { apiFicheInfoPreferCombined?: boolean }
  return bag.apiFicheInfoPreferCombined !== false
}

export function resolveFicheInfoFetchUrl(mode: MapModeId): string | null {
  if (mode === MAP_MODE_COORDINATES) return resolveFicheInfoEndpointUrl('coordonnees')
  return resolveFicheInfoEndpointUrl(mode === MAP_MODE_TERRITORY ? 'territoire' : 'parcelle')
}
