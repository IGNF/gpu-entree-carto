import { shallowRef } from 'vue'
import Feature from 'ol/Feature'
import GeoJSON from 'ol/format/GeoJSON'
import { createEmpty, extend, isEmpty } from 'ol/extent'
import type { Extent } from 'ol/extent'
import { Stroke, Style } from 'ol/style'
import type Map from 'ol/Map'
import type { Feature as GeoJsonFeature } from 'geojson'
import {
  MAP_MODE_COORDINATES,
  MAP_MODE_PARCEL,
  MAP_MODE_TERRITORY,
  readMapModeFromPermalinkParams,
  type MapModeId,
} from '@/lib/map/mapMode'
import { getMapPermalinkParams } from '@/lib/map/mapPermalink'
import {
  fetchGpuFicheInfoCombinedPayload,
  fetchGpuFicheInfoPayload,
} from '@/lib/fiche/ficheInfoFetch'
import { preferFicheInfoV2CombinedFetch } from '@/lib/fiche/ficheInfoApiUrls'
import { resolveFicheInfoActiveFamiliesForFetch } from '@/lib/fiche/ficheActiveFamilies'
import { resolveFicheInfoActiveSupTypesForFetch } from '@/lib/fiche/ficheActiveSupTypes'
import type { GpuFicheInfoPayload } from '@/lib/fiche/ficheInfoFromGpuApi'
import { modeEmprisePartsFromFichePayload } from '@/lib/map/modeEmpriseFromFiche'
import { whenGpuClientConfigReady } from '@/lib/demo/gpuClientConfigState'

/** Propriété OL : emprise mode parcelle / territoire (distincte de l’emprise lieu geopf). */
export const MODE_EMPRISE_PROP = 'ec-mode-emprise'

export type ModeEmpriseKind = 'commune' | 'parcel' | 'arrondissement'

export type SearchEngineLayerHost = {
  getMap: () => Map | null
  layer?: {
    getSource: () => {
      getFeatures: () => Feature[]
      addFeature: (feature: Feature) => void
      removeFeature?: (feature: Feature) => void
      clear?: () => void
    } | null
  }
  popup?: {
    setPosition: (coordinate: number[] | undefined) => void
  }
}

export const searchEngineLayerHostRef = shallowRef<SearchEngineLayerHost | null>(null)

let empriseTargetKey: string | null = null

const EMPRISE_POINT_EPS = 1e-7

type EmprisePointCache = {
  lon: number
  lat: number
  byMode: Partial<Record<MapModeId, Feature[]>>
}

/** Emprises mode déjà chargées au point cerise (évite un second appel fiche-info au changement de mode). */
let emprisePointCache: EmprisePointCache | null = null

const geoJson = new GeoJSON()

function sameEmprisePoint(
  a: { lon: number; lat: number },
  b: { lon: number; lat: number },
): boolean {
  return (
    Math.abs(a.lon - b.lon) <= EMPRISE_POINT_EPS && Math.abs(a.lat - b.lat) <= EMPRISE_POINT_EPS
  )
}

function syncEmprisePointCache(lon: number, lat: number): void {
  if (!emprisePointCache || !sameEmprisePoint(emprisePointCache, { lon, lat })) {
    emprisePointCache = { lon, lat, byMode: {} }
  }
}

function cloneEmpriseFeature(feature: Feature): Feature {
  const clone = feature.clone()
  const kind = feature.get(MODE_EMPRISE_PROP) as ModeEmpriseKind | undefined
  if (kind) {
    clone.set(MODE_EMPRISE_PROP, kind)
    clone.setStyle(EMPRISE_STYLES[kind])
  }
  return clone
}

function storeEmpriseInCache(lon: number, lat: number, mode: MapModeId, features: Feature[]): void {
  syncEmprisePointCache(lon, lat)
  emprisePointCache!.byMode[mode] = features.map(cloneEmpriseFeature)
}

function cachedEmpriseForMode(lon: number, lat: number, mode: MapModeId): Feature[] | null {
  if (!emprisePointCache || !sameEmprisePoint(emprisePointCache, { lon, lat })) return null
  if (!Object.prototype.hasOwnProperty.call(emprisePointCache.byMode, mode)) return null
  const stored = emprisePointCache.byMode[mode] ?? []
  return stored.map(cloneEmpriseFeature)
}

/** Emprises sans fond (100 % transparent) : parcelle bleue, commune rouge et arrondissement orange pointillés. */
const EMPRISE_STYLES: Record<ModeEmpriseKind, Style> = {
  parcel: new Style({ stroke: new Stroke({ color: 'rgba(0, 0, 145, 0.9)', width: 2 }) }),
  commune: new Style({
    stroke: new Stroke({ color: 'rgba(200, 16, 46, 0.95)', width: 2, lineDash: [8, 8] }),
  }),
  arrondissement: new Style({
    stroke: new Stroke({ color: 'rgba(230, 126, 34, 0.95)', width: 2, lineDash: [8, 8] }),
  }),
}

/** Emprises sur lesquelles recentrer selon le mode. */
function empriseKindsForMode(mode: MapModeId): ModeEmpriseKind[] {
  return mode === MAP_MODE_TERRITORY ? ['commune', 'arrondissement'] : ['parcel']
}

function extentOfKinds(features: Feature[], kinds: ModeEmpriseKind[]): Extent | null {
  const extent = createEmpty()
  for (const feature of features) {
    const geometry = feature.getGeometry()
    if (!kinds.includes(feature.get(MODE_EMPRISE_PROP))) continue
    if (!geometry || geometry.getType() === 'Point') continue
    extend(extent, geometry.getExtent())
  }
  return isEmpty(extent) ? null : extent
}

/**
 * Étendue de recentrage : parcelle (Parcelle), commune / arrondissement (Territoire), parcelle à défaut la
 * commune (Coordonnées). Partagée avec l’aperçu d’impression.
 */
export function modeEmpriseExtent(features: Feature[], mode: MapModeId): Extent | null {
  const extent = extentOfKinds(features, empriseKindsForMode(mode))
  if (extent || mode !== MAP_MODE_COORDINATES) return extent
  return extentOfKinds(features, empriseKindsForMode(MAP_MODE_TERRITORY))
}

export function dismissSearchEnginePopup(host: SearchEngineLayerHost): void {
  host.popup?.setPosition(undefined)
}

export function hasSearchEmprisePolygon(host: SearchEngineLayerHost): boolean {
  const features = host.layer?.getSource()?.getFeatures() ?? []
  return features.some((f) => {
    const type = f.getGeometry()?.getType()
    return type != null && type !== 'Point' && !f.get(MODE_EMPRISE_PROP)
  })
}

function removeModeEmpriseFeatures(host: SearchEngineLayerHost): void {
  const source = host.layer?.getSource()
  if (!source) return
  for (const feature of [...source.getFeatures()]) {
    if (!feature.get(MODE_EMPRISE_PROP)) continue
    if (typeof source.removeFeature === 'function') {
      source.removeFeature(feature)
    }
  }
}

function readGeoJsonFeature(raw: GeoJsonFeature, kind: ModeEmpriseKind): Feature | null {
  if (!raw?.geometry) return null
  const map = searchEngineLayerHostRef.value?.getMap()
  const projection = map?.getView().getProjection()
  if (!projection) return null
  const feature = geoJson.readFeature(raw, {
    dataProjection: 'EPSG:4326',
    featureProjection: projection,
  }) as Feature
  feature.set(MODE_EMPRISE_PROP, kind)
  feature.setStyle(EMPRISE_STYLES[kind])
  return feature
}

function readMapZoom(): number {
  const map = searchEngineLayerHostRef.value?.getMap()
  return map?.getView().getZoom() ?? 15
}

function featuresFromFichePayload(
  payload: Parameters<typeof modeEmprisePartsFromFichePayload>[0],
): Feature[] {
  const parts = modeEmprisePartsFromFichePayload(payload)
  const features: Feature[] = []
  for (const part of parts) {
    const feature = readGeoJsonFeature(
      { type: 'Feature', geometry: part.geometry, properties: {} },
      part.kind,
    )
    if (feature) features.push(feature)
  }
  return features
}

function fetchEmpriseFichePayload(
  lon: number,
  lat: number,
  mode: MapModeId,
  zoom: number,
): Promise<GpuFicheInfoPayload | null> {
  const activeFamilies = resolveFicheInfoActiveFamiliesForFetch()
  const activeSupTypes = resolveFicheInfoActiveSupTypesForFetch()
  if (preferFicheInfoV2CombinedFetch()) {
    return fetchGpuFicheInfoCombinedPayload({
      lon,
      lat,
      zoom,
      activeFamilies,
      activeSupTypes,
      fetchRole: 'background',
    })
  }
  return fetchGpuFicheInfoPayload({
    lon,
    lat,
    zoom,
    // `/coordonnees` ne renvoie pas la géométrie de la parcelle : route parcelle pour les emprises.
    mode: mode === MAP_MODE_COORDINATES ? MAP_MODE_PARCEL : mode,
    activeFamilies,
    activeSupTypes,
    fetchRole: 'background',
  })
}

/** Remplit le cache emprise (tous les modes) après un GET v2 combiné — évite un second fetch réseau. */
export function seedModeEmpriseCacheFromFichePayload(
  lon: number,
  lat: number,
  payload: Parameters<typeof modeEmprisePartsFromFichePayload>[0],
): void {
  for (const mapMode of [MAP_MODE_TERRITORY, MAP_MODE_PARCEL, MAP_MODE_COORDINATES] as const) {
    storeEmpriseInCache(lon, lat, mapMode, featuresFromFichePayload(payload))
  }
}

async function fetchModeEmpriseFeatures(
  lon: number,
  lat: number,
  mode: MapModeId,
  zoom: number,
): Promise<Feature[]> {
  if (typeof window === 'undefined') return []

  return new Promise((resolve) => {
    whenGpuClientConfigReady(() => {
      void fetchEmpriseFichePayload(lon, lat, mode, zoom)
        .then((payload) => {
          if (!payload) {
            resolve([])
            return
          }
          if (preferFicheInfoV2CombinedFetch()) {
            seedModeEmpriseCacheFromFichePayload(lon, lat, payload)
          } else {
            storeEmpriseInCache(lon, lat, mode, featuresFromFichePayload(payload))
          }
          const features = preferFicheInfoV2CombinedFetch()
            ? (cachedEmpriseForMode(lon, lat, mode) ?? [])
            : featuresFromFichePayload(payload)
          resolve(features.map(cloneEmpriseFeature))
        })
        .catch(() => resolve([]))
    })
  })
}

/**
 * Emprise communale ou parcellaire selon le mode (géométries fiche-info v2), sur la couche SearchEngine.
 * @param targetKey identifiant du clic / recherche courante (ignore les réponses obsolètes).
 */
export async function ensureModeEmpriseOnSearchLayer(
  host: SearchEngineLayerHost,
  lon: number,
  lat: number,
  mode: MapModeId,
  targetKey: string,
  zoom = readMapZoom(),
): Promise<void> {
  empriseTargetKey = targetKey
  removeModeEmpriseFeatures(host)

  const fromCache = cachedEmpriseForMode(lon, lat, mode)
  if (fromCache !== null && fromCache.length > 0) {
    if (empriseTargetKey !== targetKey) return
    const source = host.layer?.getSource()
    if (!source) return
    for (const feature of fromCache) {
      source.addFeature(feature)
    }
    return
  }

  const features = await fetchModeEmpriseFeatures(lon, lat, mode, zoom)
  if (empriseTargetKey !== targetKey) return

  const source = host.layer?.getSource()
  if (!source) return
  for (const feature of features) {
    source.addFeature(feature)
  }
}

/** Point cerise pour recentrage mode (permalink ou dernier chargement emprise). */
export function readCherryOrModeEmprisePoint(): { lon: number; lat: number } | null {
  if (emprisePointCache) {
    return { lon: emprisePointCache.lon, lat: emprisePointCache.lat }
  }
  return null
}

export function empriseTargetKeyForPoint(lon: number, lat: number): string {
  return `${lon.toFixed(6)}|${lat.toFixed(6)}|${Date.now()}`
}

/** Clé stable (changemenent Parcelle / Territoire) — évite les courses avec les clés horodatées. */
export function empriseTargetKeyForModeFocus(lon: number, lat: number): string {
  return `${lon.toFixed(6)}|${lat.toFixed(6)}|mode-emprise`
}

export function ensureModeEmpriseForMapPoint(
  lon: number,
  lat: number,
  mode: MapModeId,
  targetKey: string,
): void {
  const host = searchEngineLayerHostRef.value
  if (!host) return
  void ensureModeEmpriseOnSearchLayer(host, lon, lat, mode, targetKey)
}

/** Étendue de recentrage du mode (permalien par défaut) parmi les emprises de la couche SearchEngine. */
export function modeEmpriseViewExtent(
  host: SearchEngineLayerHost,
  mode?: MapModeId,
): Extent | null {
  const features = host.layer?.getSource()?.getFeatures() ?? []
  const resolved =
    mode ?? readMapModeFromPermalinkParams(getMapPermalinkParams()) ?? MAP_MODE_TERRITORY
  return modeEmpriseExtent(features, resolved)
}

/** Met à jour l’emprise mode puis retourne son extent (null si aucune géométrie). */
export async function ensureModeEmpriseForMapPointAsync(
  lon: number,
  lat: number,
  mode: MapModeId,
  targetKey: string,
): Promise<Extent | null> {
  const host = searchEngineLayerHostRef.value
  if (!host) return null
  await ensureModeEmpriseOnSearchLayer(host, lon, lat, mode, targetKey)
  return modeEmpriseViewExtent(host, mode)
}

/**
 * Réaffiche l’emprise rouge après chargement fiche (cache geometries) ou quand la couche SearchEngine est prête.
 */
export function syncModeEmpriseToSearchLayer(lon: number, lat: number, mode?: MapModeId): void {
  const host = searchEngineLayerHostRef.value
  if (!host) return
  const resolvedMode =
    mode ?? readMapModeFromPermalinkParams(getMapPermalinkParams()) ?? MAP_MODE_TERRITORY
  void ensureModeEmpriseOnSearchLayer(
    host,
    lon,
    lat,
    resolvedMode,
    empriseTargetKeyForModeFocus(lon, lat),
  )
}
