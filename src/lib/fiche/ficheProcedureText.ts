/** Textes des tuiles de procédures et de MEC (titre « Procédure … concernant … », date de validation / démarrage). */

type ProcedureTextSource = {
  inProgress?: boolean
  approbationDate?: string | null
  procedureType?: { title?: string; name?: string; standardised?: boolean; number?: number }
  files?: Array<{ date?: string; uploadedAt?: string; uploadDate?: string }>
}

/** `dd/mm/yyyy` (+ heure éventuelle) côté gpu-site, ou date ISO → timestamp UTC. */
export function parseGpuDate(raw: string | null | undefined): number | null {
  const value = raw?.trim()
  if (!value) return null
  const fr = /^(\d{2})\/(\d{2})\/(\d{4})(?:\s|$)/.exec(value)
  const ts = fr ? Date.UTC(+fr[3], +fr[2] - 1, +fr[1]) : Date.parse(value)
  return Number.isFinite(ts) ? ts : null
}

const LONG_DATE = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})

/** « 2 février 2026 » (même format que gpu-site). */
export function formatGpuLongDate(raw: string | null | undefined): string | null {
  const ts = parseGpuDate(raw)
  return ts == null ? null : LONG_DATE.format(ts)
}

/** Approbation, sinon acte le plus ancien (comme `Procedure::getProcedureLabel` côté gpu-site). */
function procedureDate(procedure: ProcedureTextSource): string | null {
  const approved = formatGpuLongDate(procedure.approbationDate)
  if (approved) return approved
  let oldest: number | null = null
  for (const file of procedure.files ?? []) {
    const ts =
      parseGpuDate(file.date) ?? parseGpuDate(file.uploadedAt) ?? parseGpuDate(file.uploadDate)
    if (ts != null && (oldest == null || ts < oldest)) oldest = ts
  }
  return oldest == null ? null : LONG_DATE.format(oldest)
}

/** « d'élaboration (E) », « de modification (M) n°1 », « de type X » (cf. `Procedure::getProcedureTypeLabel`). */
function procedureTypeLabel(procedure: ProcedureTextSource): string {
  const type = procedure.procedureType
  const title = type?.title?.trim()
  if (!type || !title) return ''
  const base = title.replace(/\s+n°\d+$/, '')
  const code = type.standardised !== false && /^[A-Z]{1,4}$/.test(type.name ?? '') ? type.name : ''
  let label: string
  if (type.standardised === false) label = `de type ${base}`
  else if (type.name === 'E') label = "d'élaboration"
  else if (type.name === 'A') label = "d'abrogation"
  else label = `de ${base.toLowerCase()}`
  if (code) label += ` (${code})`
  return type.number && type.number > 0 ? `${label} n°${type.number}` : label
}

/** « Procédure d'élaboration (E) concernant le Schéma de Cohérence Territorial (SCoT) X ». */
export function procedureTileTitle(procedure: ProcedureTextSource, documentTitle?: string): string {
  const title = ['Procédure', procedureTypeLabel(procedure)].filter(Boolean).join(' ')
  const doc = documentTitle?.trim()
  return doc ? `${title} concernant ${doc}` : title
}

/** « Validée le 10 octobre 2025. » / « Démarrée le 1 juillet 2025. » ; null sans date. */
export function procedureTileDetail(procedure: ProcedureTextSource): string | null {
  const date = procedureDate(procedure)
  if (!date) return null
  return `${procedure.inProgress === true ? 'Démarrée' : 'Validée'} le ${date}.`
}

/** Détail d'une MEC : « Validée le {date de dépôt}. » ; null sans date. */
export function mecTileDetail(uploadDate: string | null | undefined): string | null {
  const date = formatGpuLongDate(uploadDate)
  return date ? `Validée le ${date}.` : null
}
