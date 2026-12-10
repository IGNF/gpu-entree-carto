import type { Geometry } from 'geojson'
import type { GpuFicheInfoPayload } from '@/lib/fiche/ficheInfoFromGpuApi'
import { isMunicipalArrondissementInsee } from '@/lib/map/municipalArrondissement'
import type { ModeEmpriseKind } from '@/lib/map/searchResultGraphics'

export type ModeEmpriseGeometryPart = {
  kind: ModeEmpriseKind
  geometry: Geometry
}

function readGeometry(value: unknown): Geometry | null {
  if (!value || typeof value !== 'object') return null
  const g = value as Geometry
  return typeof g.type === 'string' ? g : null
}

function gridInseeFromPayload(payload: GpuFicheInfoPayload): string {
  const grid = payload.grid
  if (!grid || typeof grid !== 'object') return ''
  const insee = grid.insee
  return typeof insee === 'string' ? insee : ''
}

function parcelGeometryFromPayload(payload: GpuFicheInfoPayload): Geometry | null {
  const direct = readGeometry(payload.parcelGeometry)
  if (direct) return direct
  const raw = payload as Record<string, unknown>
  const parcelFeature = raw.parcelFeature
  if (parcelFeature && typeof parcelFeature === 'object') {
    return readGeometry((parcelFeature as { geometry?: unknown }).geometry)
  }
  return null
}

/**
 * Emprises affichées dans tous les modes, dans l’ordre de dessin : commune parente, commune ou arrondissement
 * du point, puis la parcelle (au-dessus).
 */
export function modeEmprisePartsFromFichePayload(
  payload: GpuFicheInfoPayload,
): ModeEmpriseGeometryPart[] {
  const insee = gridInseeFromPayload(payload)
  const parentGeometry = readGeometry(payload.parentGridGeometry)
  // gpu-site main (démo en ligne) : pas de `gridGeometry`, la géométrie est dans `grid.feature`.
  const gridGeometry =
    readGeometry(payload.gridGeometry) ?? readGeometry(payload.grid?.feature?.geometry)
  const parcelGeometry = parcelGeometryFromPayload(payload)
  const parts: ModeEmpriseGeometryPart[] = []

  if (parentGeometry) {
    parts.push({ kind: 'commune', geometry: parentGeometry })
  }

  if (gridGeometry) {
    const kind: ModeEmpriseKind =
      parentGeometry && insee && isMunicipalArrondissementInsee(insee)
        ? 'arrondissement'
        : 'commune'
    parts.push({ kind, geometry: gridGeometry })
  }

  if (parcelGeometry) {
    parts.push({ kind: 'parcel', geometry: parcelGeometry })
  }
  // Parcelles superposées au point (limite de communes) : surlignées avec la première.
  for (const other of payload.otherParcels ?? []) {
    const geometry = readGeometry(other.geometry)
    if (geometry) parts.push({ kind: 'parcel', geometry })
  }

  return parts
}
