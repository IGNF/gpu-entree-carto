import { coerceDisplayString } from '@/lib/coerceDisplayString'
import type { GpuFicheInfoPayload } from '@/lib/fiche/ficheInfoFromGpuApi'
import { escapeHtml } from '@/lib/fiche/ficheInfoHtml'
import { documentIsNonExecutoireEffectiveStatus } from '@/lib/fiche/ficheDocumentPresentation'
import { documentTilesListHtml, procedureTileHtml } from '@/lib/fiche/ficheDocumentTiles'
import { resolveMecDocumentTileHref } from '@/lib/fiche/ficheGpuSiteUrls'
import { mecTileDetail } from '@/lib/fiche/ficheProcedureText'
import { isFicheMecTerritoryPartitionCatalogVisible } from '@/lib/fiche/ficheProcedureCatalogFamilies'

export const MEC_DOCUMENT_NOTICE =
  'Une ou plusieurs zones de ce document ont été modifiées par une procédure de mise en compatibilité.'

type GpuFichePartition = {
  documents?: Array<Record<string, unknown>>
}

function normalizePartitionsMap(
  value: Record<string, GpuFichePartition> | GpuFichePartition[] | null | undefined,
): Record<string, GpuFichePartition> {
  if (!value || Array.isArray(value)) return {}
  return value
}

/** Équivalent client de gpu-site {@see FicheInfoFeatureAssembler::getDocumentPartitionByMecPartition}. */
export function documentPartitionKeyFromMecPartition(mecPartition: string): string {
  return mecPartition.replace(/^MEC(_\d+)?_/i, '')
}

function normalizeDocKey(value: string): string {
  return value
    .trim()
    .toUpperCase()
    .replace(/^(DU|SCOT)_/i, '')
}

function isGpuSiteDocumentRecord(doc: Record<string, unknown>): boolean {
  const id = coerceDisplayString(doc.id).trim()
  return /^[a-f0-9]{32}$/i.test(id)
}

/** Partition MEC enrichie gpu-site (ignore les clés issues seules du WFS). */
function mecPartitionHasGpuSiteDocument(partition: GpuFichePartition): boolean {
  return (partition.documents ?? []).some(isGpuSiteDocumentRecord)
}

/**
 * Le document affiché est-il ciblé par une partition MEC (mecsDu / mecsScot) ?
 * Ne pas confondre avec `notUnforceableByDocument` (procédures non exécutoires sans lien MEC).
 */
export function documentNameAffectedByMec(
  data: GpuFicheInfoPayload,
  documentName: string,
  documentPartitionName?: string,
): boolean {
  const original = documentName.trim()
  if (!original) return false

  const partitionLabel = documentPartitionName?.trim()
  const originalKey = normalizeDocKey(original)
  const partitionKey = partitionLabel ? normalizeDocKey(partitionLabel) : ''

  for (const map of [normalizePartitionsMap(data.mecsDu), normalizePartitionsMap(data.mecsScot)]) {
    for (const [mecPartitionKey, partition] of Object.entries(map)) {
      if (!/^MEC_\d+_/i.test(mecPartitionKey)) continue
      if (!mecPartitionHasGpuSiteDocument(partition)) continue
      const parentKey = documentPartitionKeyFromMecPartition(mecPartitionKey).trim().toUpperCase()
      const parentBody = normalizeDocKey(parentKey)

      if (original.toUpperCase() === parentKey) return true
      if (partitionLabel && partitionLabel.toUpperCase() === parentKey) return true
      if (originalKey && parentBody && originalKey === parentBody) return true
      if (partitionKey && parentBody && partitionKey === parentBody) return true
    }
  }

  return false
}

export function mecNoticeHtmlForDocumentName(
  data: GpuFicheInfoPayload,
  documentName: string,
  documentPartitionName?: string,
): string | undefined {
  return documentNameAffectedByMec(data, documentName, documentPartitionName)
    ? escapeHtml(MEC_DOCUMENT_NOTICE)
    : undefined
}

function pickProductionDocument(
  documents: Array<Record<string, unknown>> | undefined,
): Record<string, unknown> | null {
  if (!documents?.length) return null
  // MEC non publiée (autre statut) : pas de tuile.
  return documents.find((d) => d.status === 'document.production') ?? null
}

/** Titre du document parent (DU / SCoT) d'une MEC : clé de partition sans préfixe `MEC_n_`. */
function mecParentTitle(data: GpuFicheInfoPayload | undefined, mecName: string): string | null {
  if (!data || !mecName) return null
  const parent = documentPartitionKeyFromMecPartition(mecName).toLowerCase()
  for (const map of [data.dus, data.psmvs, data.sups, data.scots]) {
    for (const [key, partition] of Object.entries(normalizePartitionsMap(map))) {
      if (key.toLowerCase() !== parent) continue
      const title = coerceDisplayString(pickProductionDocument(partition.documents)?.title)
      if (title) return title
    }
  }
  return null
}

/** « Procédure de mise en compatibilité (MEC) n°1 concernant {document parent} ». */
function mecTileTitle(doc: Record<string, unknown>, data?: GpuFicheInfoPayload): string {
  const name = coerceDisplayString(doc.name)
  const mecTitle = coerceDisplayString(doc.title)
  const number = /^MEC_(\d+)_/i.exec(name)?.[1] ?? /n°(\d+)/.exec(mecTitle)?.[1]
  const parent = mecParentTitle(data, name)
  if (parent) {
    return `Procédure de mise en compatibilité (MEC)${number ? ` n°${number}` : ''} concernant ${parent}`
  }
  return mecTitle
    ? mecTitle.replace(/^Mise en compatibilité/i, 'Procédure de mise en compatibilité')
    : 'Procédure de mise en compatibilité (MEC)'
}

/** Tuile procédure MEC (territoire onglet Procédures, parcelle onglet Documents). */
export function mecProcedureTileHtmlFromGpuDocument(
  doc: Record<string, unknown>,
  data?: GpuFicheInfoPayload,
): string | null {
  if (!isGpuSiteDocumentRecord(doc)) return null
  return procedureTileHtml({
    title: mecTileTitle(doc, data),
    href: resolveMecDocumentTileHref({
      documentId: coerceDisplayString(doc.id),
      viewUrl: typeof doc.viewUrl === 'string' ? doc.viewUrl : undefined,
    }),
    inProgress: false,
    nonExecutoire: documentIsNonExecutoireEffectiveStatus(coerceDisplayString(doc.effectiveStatus)),
    detailLine: mecTileDetail(coerceDisplayString(doc.uploadDate)),
  })
}

function partitionEntry(
  map: Record<string, GpuFichePartition>,
  partitionKey: string,
): GpuFichePartition | null {
  const trimmed = partitionKey.trim()
  if (!trimmed) return null
  if (map[trimmed]) return map[trimmed]
  const found = Object.entries(map).find(([k]) => k.toLowerCase() === trimmed.toLowerCase())
  return found?.[1] ?? null
}

/** Document MEC gpu-site pour une partition MEC WFS (clé exacte, puis même document parent). */
export function findGpuSiteMecDocument(
  data: GpuFicheInfoPayload,
  mecPartitionKey: string,
): Record<string, unknown> | null {
  const trimmed = mecPartitionKey.trim()
  if (!trimmed) return null

  for (const map of [normalizePartitionsMap(data.mecsDu), normalizePartitionsMap(data.mecsScot)]) {
    const exact = partitionEntry(map, trimmed)
    const doc = pickProductionDocument(exact?.documents)
    if (doc && isGpuSiteDocumentRecord(doc)) return doc
  }

  const parent = documentPartitionKeyFromMecPartition(trimmed).toLowerCase()
  for (const map of [normalizePartitionsMap(data.mecsDu), normalizePartitionsMap(data.mecsScot)]) {
    for (const [key, partition] of Object.entries(map)) {
      if (documentPartitionKeyFromMecPartition(key).toLowerCase() !== parent) continue
      const doc = pickProductionDocument(partition.documents)
      if (doc && isGpuSiteDocumentRecord(doc)) return doc
    }
  }

  return null
}

/** Tuile MEC parcelle alignée sur le rendu territoire. */
export function mecProcedureTileHtmlForParcelFeature(
  data: GpuFicheInfoPayload | null | undefined,
  options: {
    mecPartitionKey?: string
    fallbackTitle?: string
    fallbackDocumentId?: string
  },
): string {
  const mecPartitionKey = options.mecPartitionKey?.trim() ?? ''
  if (data && mecPartitionKey) {
    const doc = findGpuSiteMecDocument(data, mecPartitionKey)
    if (doc) {
      const tile = mecProcedureTileHtmlFromGpuDocument(doc, data)
      if (tile) return tile
    }
  }

  return ''
}

/** Tuiles MEC + procédures MEC pour l’onglet Procédures (territoire). */
export function buildMecTerritoryProceduresHtml(data: GpuFicheInfoPayload): string {
  const tiles: string[] = []

  const mecsDu = normalizePartitionsMap(data.mecsDu)
  if (isFicheMecTerritoryPartitionCatalogVisible('mecsDu')) {
    for (const partition of Object.values(mecsDu)) {
      const doc = pickProductionDocument(partition.documents)
      if (!doc) continue
      const tile = mecProcedureTileHtmlFromGpuDocument(doc, data)
      if (tile) tiles.push(tile)
    }
  }

  const mecsScot = normalizePartitionsMap(data.mecsScot)
  if (isFicheMecTerritoryPartitionCatalogVisible('mecsScot')) {
    for (const partition of Object.values(mecsScot)) {
      const doc = pickProductionDocument(partition.documents)
      if (!doc) continue
      const tile = mecProcedureTileHtmlFromGpuDocument(doc, data)
      if (tile) tiles.push(tile)
    }
  }

  if (!tiles.length) return ''
  const seenIds = new Set<string>()
  const unique: string[] = []
  for (const tile of tiles) {
    const match = tile.match(/\/document\/([a-f0-9]{32})/i)
    const key = match?.[1]?.toLowerCase() ?? tile
    if (seenIds.has(key)) continue
    seenIds.add(key)
    unique.push(tile)
  }
  return documentTilesListHtml(unique)
}
