import { lastApprovedProcedureTileDetail } from '@/lib/fiche/ficheDocumentPresentation'
import { escapeHtml } from '@/lib/fiche/ficheInfoHtml'
import {
  scotWfsStatusBadgeLabel,
  scotWfsStatusBannerMessage,
  type ScotWfsUnpublishedState,
} from '@/lib/fiche/scotWfsStatus'
import {
  documentIsNonExecutoireEffectiveStatus,
  documentIsPreviewStatus,
  DOCUMENT_PREVIEW_BADGE_HTML,
  FICHE_NON_EXECUTOIRE_CALLOUT_HTML,
} from '@/lib/fiche/ficheDocumentPresentation'
import {
  resolveDocumentTileHref,
  resolveGpuProcedureViewUrl,
  resolveGpuSiteNavigationUrl,
} from '@/lib/fiche/ficheGpuSiteUrls'

export type FicheDocumentTileModel = {
  title: string
  href?: string
  effectiveStatus?: string
  legalStatus?: string
  status?: string
  datapproLabel?: string | null
  /** Nature de la dernière procédure approuvée (ex. « Mise à jour n°2 »). */
  procedureNatureLabel?: string | null
  defaultApprovedWhenStatusMissing?: boolean
  /** Texte rouge sous la tuile (MEC sur document DU). */
  mecNoticeHtml?: string
  /** Document issu du WFS sans entrée gpu-site. */
  notInDatabase?: boolean
  /**
   * SCoT présent dans les données carte mais absent de la base (non publié / arrêté) :
   * badge gris seul, message explicatif, aucun lien (le document n’existe pas).
   */
  scotWfsStatus?: ScotWfsUnpublishedState
}

export type FicheProcedureTileModel = {
  title: string
  href?: string
  inProgress?: boolean
  /** Procédure approuvée dont le document n’est pas exécutoire. */
  nonExecutoire?: boolean
  detailLine?: string | null
}

const LEGAL_STATUS_BADGE: Record<string, { className: string; label: string }> = {
  APPROVED: { className: 'ec-fiche-info__badge--approuve', label: 'APPROUVÉ' },
  APPROUVE: { className: 'ec-fiche-info__badge--approuve', label: 'APPROUVÉ' },
  PARTIALLY_CANCELLED: {
    className: 'ec-fiche-info__badge--partiel-annule',
    label: 'PARTIELLEMENT ANNULÉ',
  },
  PARTIELLEMENT_ANNULE: {
    className: 'ec-fiche-info__badge--partiel-annule',
    label: 'PARTIELLEMENT ANNULÉ',
  },
  CANCELLED: { className: 'ec-fiche-info__badge--annule', label: 'ANNULÉ' },
  ANNULE: { className: 'ec-fiche-info__badge--annule', label: 'ANNULÉ' },
  HISTORICAL: { className: 'ec-fiche-info__badge--historique', label: 'HISTORIQUE' },
  HISTORIQUE: { className: 'ec-fiche-info__badge--historique', label: 'HISTORIQUE' },
}

function effectiveBadgeHtml(effectiveStatus?: string): string {
  if (documentIsNonExecutoireEffectiveStatus(effectiveStatus)) {
    return '<span class="ec-fiche-info__badge ec-fiche-info__badge--non-executoire">NON EXÉCUTOIRE</span>'
  }
  return '<span class="ec-fiche-info__badge ec-fiche-info__badge--vigueur">EN VIGUEUR</span>'
}

function legalBadgeHtml(model: FicheDocumentTileModel): string {
  const raw = model.legalStatus?.trim().toUpperCase().replace(/\s+/g, '_')
  if (raw && LEGAL_STATUS_BADGE[raw]) {
    const b = LEGAL_STATUS_BADGE[raw]
    return `<span class="ec-fiche-info__badge ${b.className}">${escapeHtml(b.label)}</span>`
  }
  const approved =
    model.status === 'document.production' ||
    (model.defaultApprovedWhenStatusMissing && !model.status)
  if (approved) {
    return '<span class="ec-fiche-info__badge ec-fiche-info__badge--approuve">APPROUVÉ</span>'
  }
  return ''
}

function tileBadgesRow(model: FicheDocumentTileModel, includeEffective: boolean): string {
  if (documentIsPreviewStatus(model.status)) {
    const parts = [DOCUMENT_PREVIEW_BADGE_HTML]
    if (model.notInDatabase) {
      parts.push(
        '<span class="ec-fiche-info__badge ec-fiche-info__badge--not-in-bdd">NOT IN BDD</span>',
      )
    }
    return `<div class="ec-fiche-info__tile-badges">${parts.join('')}</div>`
  }
  const parts: string[] = []
  if (includeEffective) parts.push(effectiveBadgeHtml(model.effectiveStatus))
  const legal = legalBadgeHtml(model)
  if (legal) parts.push(legal)
  if (model.notInDatabase) {
    parts.push(
      '<span class="ec-fiche-info__badge ec-fiche-info__badge--not-in-bdd">NOT IN BDD</span>',
    )
  }
  if (!parts.length) return ''
  return `<div class="ec-fiche-info__tile-badges">${parts.join('')}</div>`
}

function dsfrHorizontalTile(
  title: string,
  href: string | undefined,
  detail: string | readonly string[] | null,
): string {
  const enlarge = href ? ' fr-enlarge-link' : ''
  const titleInner = escapeHtml(title)
  const titleBlock = href
    ? `<h3 class="fr-tile__title"><a class="fr-tile__link" href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">${titleInner}</a></h3>`
    : `<h3 class="fr-tile__title">${titleInner}</h3>`
  // Plusieurs lignes : échappées une à une, séparées par un retour à la ligne.
  const detailHtml = (typeof detail === 'string' ? [detail] : (detail ?? []))
    .map((line) => escapeHtml(/[.!?…]$/.test(line.trim()) ? line : `${line.trim()}.`))
    .join('<br>')
  const detailBlock = detailHtml ? `<p class="fr-tile__detail">${detailHtml}</p>` : ''
  return `<div class="fr-tile fr-tile--horizontal${enlarge} ec-fiche-info__tile"><div class="fr-tile__body"><div class="fr-tile__content">${titleBlock}${detailBlock}</div></div></div>`
}

/** Tuile SCoT hors base : badge gris « NON PUBLIÉ » / « ARRÊTÉ », sans lien. */
function scotWfsStatusTileHtml(title: string, state: ScotWfsUnpublishedState): string {
  const badge = `<div class="ec-fiche-info__tile-badges"><span class="ec-fiche-info__badge ec-fiche-info__badge--scot-status">${escapeHtml(scotWfsStatusBadgeLabel(state))}</span></div>`
  return dsfrHorizontalTile(title, undefined, scotWfsStatusBannerMessage(state)).replace(
    '<div class="fr-tile__content">',
    `<div class="fr-tile__content">${badge}`,
  )
}

/** Tuile document DU / PSMV / SCoT (badges effectif + légal). */
export function documentUrbanismTileHtml(model: FicheDocumentTileModel): string {
  if (model.scotWfsStatus) return scotWfsStatusTileHtml(model.title, model.scotWfsStatus)
  const detail = lastApprovedProcedureTileDetail(model.datapproLabel, model.procedureNatureLabel)
  const badges = tileBadgesRow(model, true)
  let core = dsfrHorizontalTile(model.title, model.href, detail)
  if (badges) {
    core = core.replace('<div class="fr-tile__content">', `<div class="fr-tile__content">${badges}`)
  }
  if (model.mecNoticeHtml) {
    core = core.replace(
      '</div></div></div>',
      `<p class="ec-fiche-info__mec-notice">${model.mecNoticeHtml}</p></div></div></div>`,
    )
  }
  return core
}

/** Tuile SUP : titre = catégorie SUP, détail = titre du document (optionnel). */
export function documentSupTileHtml(
  model: Pick<FicheDocumentTileModel, 'title' | 'href'> & {
    detail?: string | readonly string[] | null
  },
): string {
  const lines = (typeof model.detail === 'string' ? [model.detail] : (model.detail ?? []))
    .map((line) => line.trim())
    .filter(Boolean)
  return dsfrHorizontalTile(model.title, model.href, lines.length ? lines : null)
}

/** Tuile procédure. */
export function procedureTileHtml(model: FicheProcedureTileModel): string {
  const inProgress = model.inProgress === true
  const statusBadge = inProgress
    ? '<span class="ec-fiche-info__badge ec-fiche-info__badge--procedure">EN COURS DE PROCÉDURE</span>'
    : '<span class="ec-fiche-info__badge ec-fiche-info__badge--vigueur">APPROUVÉE</span>'
  const nonExecutoireBadge = model.nonExecutoire
    ? '<span class="ec-fiche-info__badge ec-fiche-info__badge--non-executoire">NON EXÉCUTOIRE</span>'
    : ''
  const core = dsfrHorizontalTile(model.title, model.href, model.detailLine ?? null)
  return core.replace(
    '<div class="fr-tile__content">',
    `<div class="fr-tile__content"><div class="ec-fiche-info__tile-badges">${statusBadge}${nonExecutoireBadge}</div>`,
  )
}

export function documentTilesListHtml(tiles: string[]): string {
  if (!tiles.length) return ''
  return `<div class="ec-fiche-info__tile-list">${tiles.join('')}</div>`
}

export { FICHE_NON_EXECUTOIRE_CALLOUT_HTML }

/** Page du document (`viewUrl` ou id) ; `archiveUrl` n’est jamais exposé. */
export function documentTileHrefFromApiFields(fields: {
  id?: string
  viewUrl?: string
}): string | undefined {
  return resolveDocumentTileHref({ documentId: fields.id, viewUrl: fields.viewUrl })
}

export function procedureTileHref(procedureId?: string, url?: string): string | undefined {
  const id = procedureId?.trim()
  if (id) return resolveGpuProcedureViewUrl(id)
  const direct = url?.trim()
  if (direct) return resolveGpuSiteNavigationUrl(direct)
  return undefined
}
