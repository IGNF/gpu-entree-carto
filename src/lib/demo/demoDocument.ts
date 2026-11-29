/**
 * Démo « Fiche info » : document gpu-site affiché sur la carte, comme `/map/?documentId=` sur gpu-site
 * (statut → mode prévisualisation, emprise → vue initiale). Identifiant passé dans l’adresse
 * (`?documentId=`), la page est rechargée pour que `config.document` précède la construction du catalogue.
 */
import config from '@/lib/config'
import { isValidBbox } from '@/lib/demo/demoConfig'
import type { StandardViewerDocument } from '@/lib/types'

/** Même règle que gpu-site (`Document::ID_REGEX`). */
export const DOCUMENT_ID_PATTERN = /^[a-f0-9]{32}$/

const DOCUMENT_ID_PARAM = 'documentId'
/** Substitut de l’identifiant dans `gpu.config.apiDocumentDetailsUrl`. */
const DOCUMENT_ID_PLACEHOLDER = '0'.repeat(32)

export type DocumentForMap = {
  document: StandardViewerDocument
  /** `[xmin, ymin, xmax, ymax]` EPSG:4326, ou `null` si gpu-site n’en a pas. */
  bbox: [number, number, number, number] | null
}

export function normalizeDocumentId(raw: string): string | null {
  const id = raw.trim().toLowerCase()
  return DOCUMENT_ID_PATTERN.test(id) ? id : null
}

export function readDocumentIdFromLocation(): string | null {
  if (typeof window === 'undefined') return null
  const raw = new URLSearchParams(window.location.search).get(DOCUMENT_ID_PARAM)
  return raw ? normalizeDocumentId(raw) : null
}

/** Recharge la page avec le document (ou sans, si `null`) ; le hash est abandonné. */
export function reloadWithDocumentId(id: string | null): void {
  const params = new URLSearchParams(window.location.search)
  if (id) params.set(DOCUMENT_ID_PARAM, id)
  else params.delete(DOCUMENT_ID_PARAM)
  const search = params.toString()
  window.location.assign(`${window.location.pathname}${search ? `?${search}` : ''}`)
}

export function documentDetailsUrl(id: string): string | null {
  const template = config.apiDocumentDetailsUrl
  if (typeof template !== 'string' || !template.includes(DOCUMENT_ID_PLACEHOLDER)) return null
  return template.replace(DOCUMENT_ID_PLACEHOLDER, id)
}

const readString = (value: unknown): string | undefined =>
  typeof value === 'string' && value.length ? value : undefined

/** `GET /api/document/{id}/details` (public) : `null` si le document n’existe pas. */
export async function fetchDocumentForMap(id: string): Promise<DocumentForMap | null> {
  const url = documentDetailsUrl(id)
  if (!url) throw new Error('apiDocumentDetailsUrl absent de gpu.config')
  const res = await fetch(url)
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`Détails du document : HTTP ${res.status}`)
  const details = (await res.json()) as Record<string, unknown>
  return {
    document: {
      id: readString(details.id) ?? id,
      status: readString(details.status),
      // Type brut (PLU, SUP…) : accepté tel quel pour cocher les familles du catalogue.
      type: readString(details.type),
      name: readString(details.name),
    },
    bbox: isValidBbox(details.bbox) ? details.bbox : null,
  }
}
