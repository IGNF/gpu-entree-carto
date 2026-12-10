import type { FicheInfoDocumentTab, FicheInfoSelection } from '@/composables/tabPanels'
import {
  NO_MUNICIPALITY_AT_POINT_DOCUMENT_HTML,
  POINT_NO_RULE_HTML,
  TERRITORY_NO_DOCUMENT_HTML,
} from '@/lib/fiche/ficheNoDataMessages'
import { cadastreReferencesFromParcel, parcelShortLabel } from '@/lib/fiche/ficheCadastreReferences'
import {
  ficheHasParcelAtPoint,
  ficheHasTerritoryAtPoint,
  NO_MUNICIPALITY_AT_POINT_TITLE,
  NO_PARCEL_AT_POINT_MESSAGE,
  NO_PARCEL_AT_POINT_SWITCH_LABEL,
} from '@/lib/fiche/ficheAvailability'
import {
  buildDocumentTypeTabTilesHtml,
  buildParcelDocumentsPresentationHtml,
  formatDatapproFromDocumentName,
  prependNonExecutoireCalloutForPartitionMap,
  resolveLastApprovedProcedureNatureLabel,
} from '@/lib/fiche/ficheDocumentPresentation'
import { mecNoticeHtmlForDocumentName } from '@/lib/fiche/ficheMecPresentation'
import { buildGroupedSupTabHtml } from '@/lib/fiche/ficheSupGroupedPresentation'
import { buildMecTerritoryProceduresHtml } from '@/lib/fiche/ficheMecPresentation'
import {
  applyCatalogVisibilityToFicheSelection,
  isFicheDocumentFamilyVisible,
} from '@/lib/fiche/ficheCatalogVisibilityFilter'
import { isFicheProcedureVisibleForDocumentKey } from '@/lib/fiche/ficheProcedureCatalogFamilies'
import {
  documentTileHrefFromApiFields,
  documentTilesListHtml,
  documentUrbanismTileHtml,
  procedureTileHtml,
  procedureTileHref,
} from '@/lib/fiche/ficheDocumentTiles'
import {
  buildParcelDocumentsHtmlFromFiche,
  buildParcelInfosHtmlFromFiche,
  buildScotWfsStatusTiles,
  filterScotPartitionsByWfsGpuId,
  isGpuParcelFichePayload,
  type GpuParcelFichePayload,
} from '@/lib/fiche/parcelFicheFromGpuApi'
import {
  MAP_MODE_COORDINATES,
  MAP_MODE_PARCEL,
  MAP_MODE_TERRITORY,
  type MapModeId,
} from '@/lib/map/mapMode'
import { escapeHtml } from '@/lib/fiche/ficheInfoHtml'
import { procedureTileDetail, procedureTileTitle } from '@/lib/fiche/ficheProcedureText'

type GpuFicheFeature = Record<string, unknown>

type GpuFicheDocument = {
  id?: string
  title?: string
  name?: string
  originalName?: string
  type?: string
  status?: string
  typeref?: string | null
  archiveUrl?: string
  viewUrl?: string
  legalStatus?: string
  typeproc_title?: string
  effectiveStatus?: string
  /** `dd/mm/yyyy HH:MM:SS` : date de dépôt (date affichée des MEC). */
  uploadDate?: string
}

type GpuFichePartition = {
  features?: GpuFicheFeature[]
  documents?: GpuFicheDocument[]
  pets?: unknown[]
}

type GpuFicheProcedure = {
  id?: string
  name?: string
  documentName?: string
  documentType?: string
  documentNotEnforceable?: boolean
  inProgress?: boolean
  approbationDate?: string
  procedureType?: { title?: string; name?: string; standardised?: boolean; number?: number }
  files?: Array<{ title?: string; name?: string; url?: string; date?: string }>
  grid?: { title?: string; name?: string; type?: string }
}

export type GpuFicheDeletedGrid = {
  id?: string
  properties?: { insee?: string; name?: string; is_rnu?: boolean }
}

/** Parcelle superposée au point (ex. limite de communes) : propriétés cadastre + géométrie + fiche. */
export type GpuFicheOtherParcel = Record<string, unknown> & {
  id?: string
  geometry?: unknown
  parcelFiche?: GpuParcelFichePayload
}

export type GpuFicheInfoPayload = {
  parcel?: Record<string, unknown> | null
  parcelId?: string
  parcelFiche?: GpuParcelFichePayload
  /** Autres parcelles contenant le point, en plus de `parcel`. */
  otherParcels?: GpuFicheOtherParcel[]
  /** Mode coordonnées (`/api/fiche-info?scope=coordonnees`) : règles au point cliqué, même format. */
  pointFiche?: GpuParcelFichePayload
  features?: GpuParcelFichePayload['features']
  parcelGeometry?: unknown
  gridGeometry?: unknown
  /** Contour commune « ville » (Paris / Lyon / Marseille) lorsque le point est dans un arrondissement. */
  parentGridGeometry?: unknown
  territoryParcelId?: string
  grid?: {
    name?: string
    insee?: string
    is_rnu?: boolean
    /** Commune littorale : fiche territoire avec la servitude de passage EL9. */
    is_coastline?: boolean | null
    viewUrl?: string
    /** gpu-site main : entité commune (géométrie EPSG:4326), à défaut de `gridGeometry`. */
    feature?: { geometry?: unknown } | null
  } | null
  deletedGrids?: GpuFicheDeletedGrid[]
  /** Référentiel cadastral (CNIG), renvoyé par `/api/fiche-info` — pilote la couche cadastre basse. */
  typeref?: string | null
  dus?: Record<string, GpuFichePartition> | GpuFichePartition[]
  psmvs?: Record<string, GpuFichePartition> | GpuFichePartition[]
  sups?: Record<string, GpuFichePartition> | GpuFichePartition[]
  scots?: Record<string, GpuFichePartition> | GpuFichePartition[]
  lowScaleDocument?: Record<string, GpuFicheDocument> | GpuFicheDocument[] | null
  proceduresByDocument?: Record<string, GpuFicheProcedure[]>
  notUnforceableByDocument?: Record<string, boolean>
  mecsDu?: Record<string, GpuFichePartition> | GpuFichePartition[]
  mecsScot?: Record<string, GpuFichePartition> | GpuFichePartition[]
  is_el9_alert?: boolean | null
  /** `false` : famille non demandée (`activeFamilies`), à compléter si elle devient affichable. */
  supIncluded?: boolean
  scotIncluded?: boolean
}

const TAB_DU = 'du'
const TAB_PSMV = 'psmv'
const TAB_SUP = 'sup'
const TAB_SCOT = 'scot'
const TAB_PROCEDURES = 'procedures'

export function isGpuFicheInfoPayload(data: unknown): data is GpuFicheInfoPayload {
  if (!data || typeof data !== 'object') return false
  const o = data as Record<string, unknown>
  return (
    'parcel' in o ||
    'grid' in o ||
    'dus' in o ||
    'sups' in o ||
    'scots' in o ||
    'psmvs' in o ||
    'partitions' in o ||
    'parcelFeature' in o
  )
}

function normalizePartitionsMap(
  value: Record<string, GpuFichePartition> | GpuFichePartition[] | null | undefined,
): Record<string, GpuFichePartition> {
  if (!value) return {}
  if (Array.isArray(value)) return {}
  return value
}

const MUNICIPALITY_LOWER_PARTS = new Set([
  'de',
  'la',
  'le',
  'les',
  'du',
  'des',
  'en',
  'sur',
  'sous',
  'aux',
])

function formatMunicipalityName(raw: string): string {
  return raw
    .split('-')
    .map((part, index) => {
      if (!part) return part
      const lower = part.toLowerCase()
      if (index > 0 && MUNICIPALITY_LOWER_PARTS.has(lower)) return lower
      return lower.charAt(0).toUpperCase() + lower.slice(1)
    })
    .join('-')
}

function pickProductionDocument(
  documents: GpuFicheDocument[] | undefined,
): GpuFicheDocument | null {
  if (!documents?.length) return null
  const production = documents.filter((d) => d.status === 'document.production')
  return production[0] ?? documents[0] ?? null
}

function partitionHasProductionDocument(partition: GpuFichePartition): boolean {
  return pickProductionDocument(partition.documents) != null
}

function mapHasProductionDocument(map: Record<string, GpuFichePartition>): boolean {
  return Object.values(map).some(partitionHasProductionDocument)
}

function buildDocumentTypeTabHtml(
  partitions: Record<string, GpuFichePartition>,
  kind: 'du' | 'psmv' | 'scot' | 'sup',
  proceduresByDocument?: GpuFicheInfoPayload['proceduresByDocument'],
): string {
  return buildDocumentTypeTabTilesHtml(partitions, kind, proceduresByDocument)
}

function collectProcedures(
  proceduresByDocument: Record<string, GpuFicheProcedure[]> | undefined,
): GpuFicheProcedure[] {
  if (!proceduresByDocument) return []
  const out: GpuFicheProcedure[] = []
  for (const [docKey, list] of Object.entries(proceduresByDocument)) {
    for (const procedure of list) {
      if (!isFicheProcedureVisibleForDocumentKey(docKey, procedure.documentType)) continue
      out.push(procedure)
    }
  }
  // En cours d'abord (tri stable).
  return out.sort((a, b) => Number(b.inProgress === true) - Number(a.inProgress === true))
}

/** `originalName` (minuscules) → titre du document, pour « … concernant {titre} ». */
function documentTitlesByOriginalName(data: GpuFicheInfoPayload): Map<string, string> {
  const out = new Map<string, string>()
  const add = (doc: GpuFicheDocument) => {
    const key = doc.originalName?.trim().toLowerCase()
    const title = doc.title?.trim()
    if (key && title && !out.has(key)) out.set(key, title)
  }
  for (const map of [data.dus, data.psmvs, data.sups, data.scots]) {
    for (const partition of Object.values(normalizePartitionsMap(map))) {
      partition.documents?.forEach(add)
    }
  }
  normalizeLowScaleDocuments(data.lowScaleDocument).forEach(add)
  return out
}

function buildProceduresTabHtml(
  procedures: GpuFicheProcedure[],
  documentTitles: Map<string, string>,
): string {
  if (!procedures.length) return ''
  const tiles = procedures.map((procedure) => {
    const documentTitle = documentTitles.get((procedure.documentName ?? '').trim().toLowerCase())
    return procedureTileHtml({
      title: procedureTileTitle(procedure, documentTitle),
      href: procedureTileHref(procedure.id, procedure.files?.[0]?.url),
      inProgress: procedure.inProgress === true,
      nonExecutoire: procedure.documentNotEnforceable === true,
      detailLine: procedureTileDetail(procedure),
    })
  })
  return documentTilesListHtml(tiles)
}

function collectMecProcedures(
  proceduresByDocument: Record<string, GpuFicheProcedure[]> | undefined,
): GpuFicheProcedure[] {
  if (!proceduresByDocument) return []
  const out: GpuFicheProcedure[] = []
  for (const [docName, list] of Object.entries(proceduresByDocument)) {
    if (!/^MEC_/i.test(docName)) continue
    for (const procedure of list) {
      if (!isFicheProcedureVisibleForDocumentKey(docName, procedure.documentType)) continue
      out.push(procedure)
    }
  }
  return out
}

/** Onglet SCoT : tuiles documents en base + tuiles de statut WFS (non publié / arrêté). */
function buildScotTabTilesHtml(
  partitions: Record<string, GpuFichePartition>,
  data: GpuFicheInfoPayload,
  statusTiles: string[],
): string {
  const docsHtml = buildDuTabTilesHtml(partitions, data, statusTiles)
  if (docsHtml || !statusTiles.length) return docsHtml
  return documentTilesListHtml(statusTiles)
}

function buildDuTabTilesHtml(
  partitions: Record<string, GpuFichePartition>,
  data: GpuFicheInfoPayload,
  extraTiles: string[] = [],
): string {
  const keys = Object.keys(partitions)
  if (!keys.length) return ''
  const tiles: string[] = []
  for (const partition of Object.values(partitions)) {
    const doc = pickProductionDocument(partition.documents)
    if (!doc) continue
    const title = doc.title?.trim() || doc.type || 'Document'
    const name = doc.originalName ?? doc.name ?? ''
    const partitionName = typeof doc.name === 'string' ? doc.name : undefined
    const datappro = name ? formatDatapproFromDocumentName(name) : null
    tiles.push(
      documentUrbanismTileHtml({
        title,
        href: documentTileHrefFromApiFields(doc),
        effectiveStatus: doc.effectiveStatus,
        legalStatus: doc.legalStatus,
        status: doc.status,
        datapproLabel: datappro,
        procedureNatureLabel: resolveLastApprovedProcedureNatureLabel(
          doc,
          data.proceduresByDocument,
        ),
        mecNoticeHtml: mecNoticeHtmlForDocumentName(data, name, partitionName),
      }),
    )
  }
  if (!tiles.length) return ''
  const list = documentTilesListHtml([...tiles, ...extraTiles])
  if (keys.length > 1) {
    return `<p class="ec-fiche-info__intro">Zone d’incertitude où se superposent plusieurs documents.</p>${list}`
  }
  return list
}

function normalizeLowScaleDocuments(
  value: GpuFicheInfoPayload['lowScaleDocument'],
): GpuFicheDocument[] {
  if (!value) return []
  if (Array.isArray(value)) return value
  if (typeof value === 'object') return Object.values(value)
  return []
}

function buildLowScaleDocumentsHtml(
  documents: GpuFicheDocument[],
  proceduresByDocument?: GpuFicheInfoPayload['proceduresByDocument'],
): string {
  if (!documents.length) return ''
  const tiles = documents.map((doc) => {
    const title = doc.title?.trim() || doc.type || 'Document'
    const name = doc.originalName ?? doc.name ?? ''
    const datappro = name ? formatDatapproFromDocumentName(name) : null
    return documentUrbanismTileHtml({
      title,
      href: documentTileHrefFromApiFields(doc),
      effectiveStatus: doc.effectiveStatus,
      legalStatus: doc.legalStatus,
      status: doc.status,
      datapproLabel: datappro,
      procedureNatureLabel: resolveLastApprovedProcedureNatureLabel(doc, proceduresByDocument),
    })
  })
  if (documents.length === 1) return documentTilesListHtml(tiles)
  return `<p class="ec-fiche-info__intro">Zone d’incertitude où se superposent plusieurs documents.</p>${documentTilesListHtml(tiles)}`
}

function territoryDocumentTabLabel(id: string, defaultLabel: string): string {
  if (id === TAB_DU) return 'Documents'
  if (id === TAB_SUP) return 'SUP'
  if (id === TAB_PROCEDURES) return 'Procédures'
  return defaultLabel
}

function wrapTerritoryTabBody(
  bodyHtml: string,
  partitions: Record<string, GpuFichePartition>,
): string {
  let html = bodyHtml
  if (html && !html.includes('ec-fiche-info__section-title')) {
    html = `<h3 class="ec-fiche-info__section-title">Documents d’urbanisme</h3>${html}`
  }
  return prependNonExecutoireCalloutForPartitionMap(html, partitions)
}

/** Partitions SCoT sans document en base : propriétés WFS (titre, approuvé…) au format couche `scot.*`. */
function scotWfsFeaturesWithoutDocument(
  scots: GpuFicheInfoPayload['scots'],
): Array<{ id: string; properties: Record<string, unknown> }> {
  const out: Array<{ id: string; properties: Record<string, unknown> }> = []
  for (const [partition, panel] of Object.entries(normalizePartitionsMap(scots))) {
    if (panel.documents?.length) continue
    for (const properties of panel.features ?? []) {
      if (properties && typeof properties === 'object') {
        out.push({ id: `scot.${partition}`, properties })
      }
    }
  }
  return out
}

function buildDocumentTabs(data: GpuFicheInfoPayload, mode: MapModeId): FicheInfoDocumentTab[] {
  const tabs: FicheInfoDocumentTab[] = []
  const proceduresByDocument = data.proceduresByDocument
  const territory = mode === MAP_MODE_TERRITORY

  const dus = normalizePartitionsMap(data.dus)
  if (mapHasProductionDocument(dus) && isFicheDocumentFamilyVisible('du')) {
    const bodyHtml = buildDuTabTilesHtml(dus, data)
    tabs.push({
      id: TAB_DU,
      label: territory
        ? territoryDocumentTabLabel(TAB_DU, 'Document d’urbanisme')
        : 'Document d’urbanisme',
      bodyHtml: territory ? wrapTerritoryTabBody(bodyHtml, dus) : bodyHtml,
    })
  }

  const psmvs = normalizePartitionsMap(data.psmvs)
  if (mapHasProductionDocument(psmvs) && isFicheDocumentFamilyVisible('psmv')) {
    const bodyHtml = buildDocumentTypeTabHtml(psmvs, 'psmv', proceduresByDocument)
    tabs.push({
      id: TAB_PSMV,
      label: territory ? territoryDocumentTabLabel(TAB_PSMV, 'PSMV') : 'PSMV',
      bodyHtml: territory ? prependNonExecutoireCalloutForPartitionMap(bodyHtml, psmvs) : bodyHtml,
    })
  }

  const sups = normalizePartitionsMap(data.sups)
  // Territoire : servitude EL9 pour toute commune littorale (la zone d’alerte `is_el9_alert` sert à la parcelle).
  const isCoastline = data.grid?.is_coastline === true
  if (isFicheDocumentFamilyVisible('sup') && (mapHasProductionDocument(sups) || isCoastline)) {
    const body =
      buildGroupedSupTabHtml(sups, { isEl9Alert: isCoastline }) ||
      buildDocumentTypeTabHtml(sups, 'sup', proceduresByDocument)
    tabs.push({
      id: TAB_SUP,
      label: territory ? territoryDocumentTabLabel(TAB_SUP, 'Servitude') : 'Servitude',
      bodyHtml: territory ? prependNonExecutoireCalloutForPartitionMap(body, sups) : body,
    })
  }

  const scots = filterScotPartitionsByWfsGpuId(
    normalizePartitionsMap(data.scots),
    isGpuParcelFichePayload(data.parcelFiche) ? data.parcelFiche : undefined,
  )
  // SCoT présents sur la carte mais absents de la base (non publié / arrêté) : couches WFS de la fiche
  // parcelle, ou, sans parcelle au point, celles renvoyées par gpu-site avec la partition sans document.
  const scotStatusTiles = buildScotWfsStatusTiles(
    extractParcelFichePayload(data)?.features ?? scotWfsFeaturesWithoutDocument(data.scots),
  )
  if (
    (mapHasProductionDocument(scots) || scotStatusTiles.length) &&
    isFicheDocumentFamilyVisible('scot')
  ) {
    const bodyHtml = buildScotTabTilesHtml(scots, data, scotStatusTiles)
    tabs.push({
      id: TAB_SCOT,
      label: territory ? territoryDocumentTabLabel(TAB_SCOT, 'SCoT') : 'SCoT',
      bodyHtml: territory ? prependNonExecutoireCalloutForPartitionMap(bodyHtml, scots) : bodyHtml,
    })
  }

  const inProgress = collectProcedures(proceduresByDocument)
  const mecProceduresHtml = buildMecTerritoryProceduresHtml(data)
  const mecProcedures = mecProceduresHtml ? [] : collectMecProcedures(proceduresByDocument)
  const procedureTiles = [...inProgress]
  for (const mecProc of mecProcedures) {
    if (!procedureTiles.some((p) => p.id === mecProc.id)) procedureTiles.push(mecProc)
  }
  if (procedureTiles.length || mecProceduresHtml) {
    let bodyHtml = procedureTiles.length
      ? buildProceduresTabHtml(procedureTiles, documentTitlesByOriginalName(data))
      : ''
    if (mecProceduresHtml) bodyHtml += mecProceduresHtml
    tabs.push({
      id: TAB_PROCEDURES,
      label: territory ? territoryDocumentTabLabel(TAB_PROCEDURES, 'Procédures') : 'Procédures',
      bodyHtml,
    })
  }

  if (!tabs.some((t) => t.id === TAB_DU)) {
    const lowScaleDocs = normalizeLowScaleDocuments(data.lowScaleDocument)
    if (lowScaleDocs.length && isFicheDocumentFamilyVisible('du')) {
      tabs.unshift({
        id: TAB_DU,
        label: 'Document d’urbanisme',
        bodyHtml: buildLowScaleDocumentsHtml(lowScaleDocs, data.proceduresByDocument),
      })
    }
  }

  return tabs
}

function absorbedMunicipalityHint(data: GpuFicheInfoPayload): string {
  const deleted = data.deletedGrids ?? []
  const grid = data.grid
  if (!deleted.length || !grid?.name) return ''
  const absorbed = deleted.find((g) => g.properties?.name)?.properties?.name
  if (!absorbed) return ''
  const current = formatMunicipalityName(grid.name.trim())
  const former = formatMunicipalityName(String(absorbed).trim())
  return `<p class="ec-fiche-info__absorbed">Zone de ${escapeHtml(former)} (fusionnée au sein de la commune de ${escapeHtml(current)}).</p>`
}

function municipalityTitle(data: GpuFicheInfoPayload): string {
  const grid = data.grid
  if (!grid?.name) return 'Commune non trouvée'
  const label = formatMunicipalityName(grid.name.trim())
  const insee = grid.insee ? ` (${grid.insee})` : ''
  return `${label}${insee}`
}

function fallbackBodyHtml(data: GpuFicheInfoPayload): string {
  if (data.grid?.is_rnu) {
    return '<p>Cette commune est couverte par le Règlement National d’Urbanisme (RNU).</p>'
  }
  const lowScaleHtml = buildLowScaleDocumentsHtml(
    normalizeLowScaleDocuments(data.lowScaleDocument),
    data.proceduresByDocument,
  )
  if (lowScaleHtml) return lowScaleHtml
  return ficheHasTerritoryAtPoint(data)
    ? TERRITORY_NO_DOCUMENT_HTML
    : NO_MUNICIPALITY_AT_POINT_DOCUMENT_HTML
}

export function extractParcelFichePayload(data: GpuFicheInfoPayload): GpuParcelFichePayload | null {
  if (data.parcelFiche && isGpuParcelFichePayload(data.parcelFiche)) {
    return data.parcelFiche
  }
  if (data.features?.length && isGpuParcelFichePayload({ features: data.features })) {
    return { features: data.features }
  }
  return null
}

/** Libellé du point de la fiche « Coordonnées » (5 décimales, ~1 m). */
export function formatCoordinatesLabel(lon: number, lat: number): string {
  return `Longitude ${lon.toFixed(5)}, latitude ${lat.toFixed(5)}`
}

/**
 * Mode Coordonnées : même fiche que la parcelle (Infos + Documents, bascules parcelle et commune), avec les
 * règles au point cliqué (`pointFiche`) au lieu de celles de la parcelle entière, sans références cadastrales.
 */
function coordinatesSelectionFromGpuApi(
  data: GpuFicheInfoPayload,
  lon: number,
  lat: number,
): FicheInfoSelection {
  const base = ficheSelectionFromGpuApi(data, MAP_MODE_PARCEL, lon, lat)
  const pointFiche: GpuParcelFichePayload = isGpuParcelFichePayload(data.pointFiche)
    ? data.pointFiche
    : { features: [] }
  return {
    ...base,
    title: 'Coordonnées',
    mapMode: MAP_MODE_COORDINATES,
    coordinatesLabel: formatCoordinatesLabel(lon, lat),
    cadastreReferences: null,
    raw: { ...base.raw, mode: MAP_MODE_COORDINATES, _parcelFiche: pointFiche },
    parcelInfosHtml: buildParcelInfosHtmlFromFiche(pointFiche, undefined, data, POINT_NO_RULE_HTML),
    parcelDocumentsHtml: buildParcelDocumentsHtmlFromFiche(pointFiche, data),
  }
}

export function ficheSelectionFromGpuApi(
  data: GpuFicheInfoPayload,
  mode: MapModeId,
  lon: number,
  lat: number,
): FicheInfoSelection {
  if (mode === MAP_MODE_COORDINATES) return coordinatesSelectionFromGpuApi(data, lon, lat)
  const hasParcel = ficheHasParcelAtPoint(data)
  const hasTerritory = ficheHasTerritoryAtPoint(data)
  const parcel = data.parcel ?? null
  const territoryTitle = hasTerritory ? municipalityTitle(data) : NO_MUNICIPALITY_AT_POINT_TITLE
  const parcelLabel = hasParcel
    ? parcelShortLabel(parcel) || 'Parcelle'
    : NO_PARCEL_AT_POINT_MESSAGE
  // Parcelles superposées au point : « 0B 0140 / 0D 0182 » sur le bouton de bascule.
  const parcelSwitchLabel = hasParcel
    ? [parcel, ...(data.otherParcels ?? [])]
        .map((p) => parcelShortLabel(p))
        .filter(Boolean)
        .join(' / ') || 'Parcelle'
    : NO_PARCEL_AT_POINT_SWITCH_LABEL
  const documentTabs = mode === MAP_MODE_TERRITORY ? buildDocumentTabs(data, mode) : undefined
  const bodyHtml =
    mode === MAP_MODE_TERRITORY && !documentTabs?.length ? fallbackBodyHtml(data) : undefined

  const absorbedHtml = absorbedMunicipalityHint(data)

  const base: FicheInfoSelection = {
    title: mode === MAP_MODE_PARCEL ? parcelLabel : territoryTitle,
    mapMode: mode,
    parcelLabel,
    territoryTitle,
    parcelSwitchLabel,
    parcelMissingAtPoint: !hasParcel,
    cadastreReferences: hasParcel ? cadastreReferencesFromParcel(parcel) : null,
    documentTabs: documentTabs?.length ? documentTabs : undefined,
    bodyHtml:
      mode === MAP_MODE_TERRITORY && absorbedHtml && !documentTabs?.length
        ? `${absorbedHtml}${fallbackBodyHtml(data)}`
        : bodyHtml,
    headerHtml: mode === MAP_MODE_TERRITORY && absorbedHtml ? absorbedHtml : undefined,
    raw: { ...data, lon, lat, mode, source: 'gpu-fiche-info-api' },
  }

  if (mode === MAP_MODE_PARCEL) {
    base.headerHtml = undefined
    if (!hasParcel) {
      const msg = `<p>${escapeHtml(NO_PARCEL_AT_POINT_MESSAGE)}</p>`
      base.parcelInfosHtml = msg
      base.parcelDocumentsHtml = msg
    } else {
      const parcelFiche = extractParcelFichePayload(data)
      if (parcelFiche) {
        base.raw = { ...base.raw, _parcelFiche: parcelFiche }
        base.parcelInfosHtml = buildParcelInfosHtmlFromFiche(parcelFiche, undefined, data)
        base.parcelDocumentsHtml = buildParcelDocumentsHtmlFromFiche(parcelFiche, data)
      } else {
        base.parcelDocumentsHtml = buildParcelDocumentsPresentationHtml(data)
        base.parcelInfosHtml = undefined
      }
    }
  }

  if (mode === MAP_MODE_PARCEL && hasParcel && data.otherParcels?.length) {
    base.extraParcels = data.otherParcels.map(({ parcelFiche, geometry, ...parcel }) =>
      ficheSelectionFromGpuApi(
        {
          ...data,
          parcel,
          parcelId: parcel.id,
          parcelFiche,
          parcelGeometry: geometry,
          features: undefined,
          otherParcels: undefined,
        },
        MAP_MODE_PARCEL,
        lon,
        lat,
      ),
    )
  }

  if (mode === MAP_MODE_TERRITORY && documentTabs?.length && absorbedHtml) {
    base.documentTabs = documentTabs.map((tab, index) =>
      index === 0 ? { ...tab, bodyHtml: `${absorbedHtml}${tab.bodyHtml}` } : tab,
    )
  }

  applyCatalogVisibilityToFicheSelection(base)
  return base
}

function extractGpuFichePayloadFromSelectionRaw(
  raw: Record<string, unknown>,
): GpuFicheInfoPayload | null {
  if (raw.source !== 'gpu-fiche-info-api') return null
  const copy: Record<string, unknown> = { ...raw }
  delete copy.lon
  delete copy.lat
  delete copy.mode
  delete copy.source
  if (!isGpuFicheInfoPayload(copy)) return null
  return copy
}

/** Recalcule Infos / Documents / onglets territoire selon les cases catalogue (hash permalink). */
export function refreshFicheSelectionCatalogVisibility(
  selection: FicheInfoSelection,
): FicheInfoSelection {
  const raw = selection.raw
  if (!raw || typeof raw !== 'object') return selection
  if (selection.loading) return selection

  const data = extractGpuFichePayloadFromSelectionRaw(raw)
  if (!data) {
    const copy: FicheInfoSelection = {
      ...selection,
      documentTabs: selection.documentTabs?.map((tab) => ({ ...tab })),
    }
    applyCatalogVisibilityToFicheSelection(copy)
    return copy
  }

  const lon = Number(raw.lon) || 0
  const lat = Number(raw.lat) || 0
  const mode = selection.mapMode ?? (raw.mode as MapModeId) ?? MAP_MODE_TERRITORY
  const rebuilt = ficheSelectionFromGpuApi(data, mode, lon, lat)

  const rawRecord = selection.raw && typeof selection.raw === 'object' ? selection.raw : null
  const parcelFicheFromRaw = rawRecord?._parcelFiche
  if (
    isGpuParcelFichePayload(parcelFicheFromRaw) &&
    rebuilt.raw &&
    typeof rebuilt.raw === 'object'
  ) {
    rebuilt.raw = { ...rebuilt.raw, _parcelFiche: parcelFicheFromRaw }
    rebuilt.parcelInfosHtml = buildParcelInfosHtmlFromFiche(
      parcelFicheFromRaw,
      undefined,
      data,
      mode === MAP_MODE_COORDINATES ? POINT_NO_RULE_HTML : undefined,
    )
    rebuilt.parcelDocumentsHtml = buildParcelDocumentsHtmlFromFiche(parcelFicheFromRaw, data)
  }

  return {
    ...selection,
    raw: rebuilt.raw ?? selection.raw,
    documentTabs: rebuilt.documentTabs,
    bodyHtml: rebuilt.bodyHtml,
    headerHtml: rebuilt.headerHtml,
    parcelInfosHtml: rebuilt.parcelInfosHtml,
    parcelDocumentsHtml: rebuilt.parcelDocumentsHtml,
    extraParcels: rebuilt.extraParcels,
  }
}
