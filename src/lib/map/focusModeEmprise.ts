import type Map from 'ol/Map'
import type { Extent } from 'ol/extent'
import GeoJSON from 'ol/format/GeoJSON'
import { refreshFicheForMapModeChange } from '@/lib/fiche/ficheInfoService'
import { animateViewFit } from '@/lib/map/animateViewFit'
import { defaultMapViewFitPadding } from '@/lib/map/mapViewFitPadding'
import { MAP_MODE_PARCEL, type MapModeId } from '@/lib/map/mapMode'
import { getMapPermalinkParams, readMapPermalinkMarker } from '@/lib/map/mapPermalink'
import {
  empriseTargetKeyForModeFocus,
  ensureModeEmpriseForMapPointAsync,
  modeEmpriseViewExtent,
  readCherryOrModeEmprisePoint,
  searchEngineLayerHostRef,
} from '@/lib/map/searchResultGraphics'

export type FocusModeEmpriseOptions = {
  /** Évite un second chargement fiche quand `scheduleFicheLoadForCherryWhenReady` tourne déjà. */
  skipFicheRefresh?: boolean
  /** Emprise et fiche à jour sans déplacer la vue (changement de mode, permalien). */
  skipFit?: boolean
}

/** Parcelle : zoom serré (souvent > 15) ; territoire : plafond type recherche lieu. */
export function maxZoomForModeEmpriseFit(map: Map, mode: MapModeId): number {
  const viewMax = map.getView().getMaxZoom()
  const cap = mode === MAP_MODE_PARCEL ? 19 : 15
  return viewMax != null ? Math.min(viewMax, cap) : cap
}

/** Emprise rouge du mode (fiche-info v2, cerise ou emprise déjà affichée). */
function extentFromVisibleModeEmprise(): Extent | null {
  const host = searchEngineLayerHostRef.value
  return host ? modeEmpriseViewExtent(host) : null
}

export async function focusModeEmpriseOnMap(
  map: Map,
  mode: MapModeId,
  options: FocusModeEmpriseOptions = {},
): Promise<void> {
  const marker = readMapPermalinkMarker(getMapPermalinkParams()) ?? readCherryOrModeEmprisePoint()
  let extent = extentFromVisibleModeEmprise()
  if (marker) {
    const key = empriseTargetKeyForModeFocus(marker.lon, marker.lat)
    extent = (await ensureModeEmpriseForMapPointAsync(marker.lon, marker.lat, mode, key)) ?? extent
    // Cerise déplacée pendant l’attente (nouvelle interrogation) : elle gère déjà vue et fiche.
    const current = readMapPermalinkMarker(getMapPermalinkParams())
    if (current && (current.lon !== marker.lon || current.lat !== marker.lat)) return
  }
  // Pas d’emprise (point sans parcelle) : pas de recentrage, mais la fiche du nouveau mode doit suivre.
  if (extent && !options.skipFit) {
    const maxZoom = maxZoomForModeEmpriseFit(map, mode)
    requestAnimationFrame(() => {
      animateViewFit(map, extent, {
        padding: defaultMapViewFitPadding(),
        maxZoom,
        size: map.getSize(),
      })
    })
  }
  if (options.skipFicheRefresh) return
  const zoom = map.getView().getZoom() ?? 6
  refreshFicheForMapModeChange(mode, zoom)
}

/** Recentre la vue sur une géométrie GeoJSON (EPSG:4326), ex. une des parcelles superposées au point. */
export function focusGeometryOnMap(map: Map, geometry: unknown): boolean {
  if (!geometry || typeof geometry !== 'object') return false
  const olGeometry = new GeoJSON().readGeometry(geometry, {
    dataProjection: 'EPSG:4326',
    featureProjection: map.getView().getProjection(),
  })
  if (!olGeometry) return false
  animateViewFit(map, olGeometry.getExtent(), {
    padding: defaultMapViewFitPadding(),
    maxZoom: maxZoomForModeEmpriseFit(map, MAP_MODE_PARCEL),
    size: map.getSize(),
  })
  return true
}
