import { escapeHtml } from '@/lib/fiche/ficheInfoHtml'
import { documentSupTileHtml, documentTileHrefFromApiFields } from '@/lib/fiche/ficheDocumentTiles'
import { resolveGpuSiteNavigationUrl } from '@/lib/fiche/ficheGpuSiteUrls'
import { isSupCategoryCatalogVisible } from '@/lib/fiche/ficheCatalogLayerScope'
import { readSupCategories, type SupCategory } from '@/lib/fiche/parcelLegendImage'

type GpuFicheDocument = {
  id?: string
  title?: string
  name?: string
  originalName?: string
  type?: string
  status?: string
  viewUrl?: string
  archiveUrl?: string
  typepsc?: string
}

type GpuFichePartition = {
  documents?: GpuFicheDocument[]
}

export type BuildGroupedSupTabOptions = {
  isEl9Alert?: boolean
}

export const EL9_SUP_ALERT_DETAIL =
  "Les propriétés privées riveraines du domaine public maritime (DPM) sont grevées d'une servitude destinée à assurer exclusivement le passage des piétons sur le littoral, sur une bande de trois mètres de largeur à partir de la limite du DPM. Elle s'applique directement sans qu'une mesure règlementaire soit nécessaire pour son instauration."

/** Base légale de la servitude EL9, affichée sous le texte de la tuile. */
export const EL9_SUP_LEGAL_REFERENCE = "(article L. 121-31 du code de l'urbanisme)"

/** Article L. 121-31 sur Légifrance (tuile EL9 cliquable, nouvel onglet). */
export const EL9_SUP_LEGAL_URL =
  'https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000031210502'

export function findSupCategoryByName(
  name: string,
  categories: SupCategory[] = readSupCategories(),
): SupCategory | null {
  const key = name.trim().toUpperCase()
  if (!key) return null
  return categories.find((c) => c.name?.trim().toUpperCase() === key) ?? null
}

export function supCategoryForDocument(
  doc: GpuFicheDocument,
  categories: SupCategory[],
): SupCategory | null {
  const typepsc = String(doc.typepsc ?? doc.type ?? '').trim()
  if (typepsc) {
    const hit = categories.find((c) => c.name === typepsc)
    if (hit) return hit
  }
  const title = (doc.title ?? doc.originalName ?? '').toUpperCase()
  return categories.find((c) => c.name && title.includes(String(c.name).toUpperCase())) ?? null
}

function pickProductionDocument(
  documents: GpuFicheDocument[] | undefined,
): GpuFicheDocument | null {
  if (!documents?.length) return null
  const production = documents.filter((d) => d.status === 'document.production')
  return production[0] ?? documents[0] ?? null
}

function supCategoryUrlFiche(category: SupCategory | null): string {
  if (!category) return ''
  const raw = (category.url_fiche ?? category.urlFiche ?? '').trim()
  if (!raw) return ''
  return resolveGpuSiteNavigationUrl(raw)
}

export function supCategoryLibelle(category: SupCategory | null): string {
  return (
    category?.libelle ??
    category?.libelle_court ??
    category?.libelleCourt ??
    category?.name ??
    'Autres servitudes'
  )
}

/** Texte du lien fiche juridique (gpu-client) — nom court de catégorie (ex. AC1, EL9). */
export function supCategoryLegalLinkLabel(
  category: SupCategory | null,
  categoryKey: string,
): string {
  const code =
    category?.name?.trim() || (categoryKey !== '_other' ? categoryKey.trim() : '') || 'SUP'
  return `Lien vers la fiche juridique de la SUP (${code})`
}

function buildSupCategoryGroupHtml(
  category: SupCategory | null,
  categoryKey: string,
  tiles: string[],
): string {
  if (!tiles.length) return ''
  const parts: string[] = []
  const urlFiche = supCategoryUrlFiche(category)
  if (urlFiche) {
    const linkLabel = supCategoryLegalLinkLabel(category, categoryKey)
    parts.push(
      `<p class="ec-fiche-info__sup-legal-link"><a class="fr-link" href="${escapeHtml(urlFiche)}" target="_blank" rel="noopener noreferrer">${escapeHtml(linkLabel)}</a></p>`,
    )
  }
  parts.push(`<div class="ec-fiche-info__tile-list">${tiles.join('')}</div>`)
  return parts.join('')
}

/** Tuile EL9 (servitude de passage sur le littoral) vers l’article L. 121-31. */
function el9AlertTileHtml(el9Category: SupCategory | null): string {
  return documentSupTileHtml({
    title: supCategoryLibelle(el9Category),
    detail: [EL9_SUP_ALERT_DETAIL, EL9_SUP_LEGAL_REFERENCE],
    href: EL9_SUP_LEGAL_URL,
  })
}

/**
 * Bloc SUP EL9 (servitude de passage sur le littoral) : lien juridique + tuile catégorie EL9 vers l’article
 * L. 121-31. Territoire : commune littorale (`grid.is_coastline`) ; parcelle : zone d’alerte (`is_el9_alert`).
 */
export function buildEl9SupGroupHtml(categories: SupCategory[] = readSupCategories()): string {
  const el9Category = findSupCategoryByName('EL9', categories)
  return buildSupCategoryGroupHtml(el9Category, 'EL9', [el9AlertTileHtml(el9Category)])
}

export type SupTileGroups = Map<string, { category: SupCategory | null; tiles: string[] }>

/**
 * SUP groupées par catégorie (ordre alphabétique, « autres » en dernier), un seul lien fiche juridique
 * par groupe. Alerte EL9 : groupe EL9 en tête, tuile d’alerte avant les documents EL9.
 */
export function buildSupGroupsHtml(
  groups: SupTileGroups,
  options?: BuildGroupedSupTabOptions,
  categories: SupCategory[] = readSupCategories(),
): string {
  const parts: string[] = []
  if (options?.isEl9Alert) {
    const el9 = groups.get('EL9')
    const el9Category = el9?.category ?? findSupCategoryByName('EL9', categories)
    parts.push(
      buildSupCategoryGroupHtml(el9Category, 'EL9', [
        el9AlertTileHtml(el9Category),
        ...(el9?.tiles ?? []),
      ]),
    )
  }
  const sortedKeys = [...groups.keys()]
    .filter((key) => !(options?.isEl9Alert && key === 'EL9'))
    .sort((a, b) => {
      if (a === '_other') return 1
      if (b === '_other') return -1
      return a.localeCompare(b)
    })
  for (const key of sortedKeys) {
    const group = groups.get(key)!
    parts.push(buildSupCategoryGroupHtml(group.category, key, group.tiles))
  }
  return parts.join('')
}

/** SUP territoire : groupes par catégorie + lien fiche juridique. */
export function buildGroupedSupTabHtml(
  partitions: Record<string, GpuFichePartition>,
  options?: BuildGroupedSupTabOptions,
): string {
  const categories = readSupCategories()
  const groups: SupTileGroups = new Map()
  for (const partition of Object.values(partitions)) {
    const doc = pickProductionDocument(partition.documents)
    if (!doc) continue
    const cat = supCategoryForDocument(doc, categories)
    const key = cat?.name ?? '_other'
    if (key !== '_other' && !isSupCategoryCatalogVisible(key)) continue
    const group = groups.get(key) ?? { category: cat, tiles: [] }
    group.tiles.push(
      documentSupTileHtml({
        title: supCategoryLibelle(cat),
        detail: doc.title?.trim() || doc.originalName?.trim() || doc.type || 'Servitude',
        href: documentTileHrefFromApiFields(doc),
      }),
    )
    groups.set(key, group)
  }
  return buildSupGroupsHtml(groups, options, categories)
}
