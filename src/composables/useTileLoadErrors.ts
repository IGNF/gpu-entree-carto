/**
 * Tuiles en erreur (service WMS/WMTS indisponible, clé refusée…) : une alerte par couche, sans répétition,
 * et l’ensemble des entrées catalogue en échec pour le repère du panneau Couches de données.
 */
import { onUnmounted, ref, watch, type ShallowRef } from 'vue'
import type Map from 'ol/Map'
import type BaseLayer from 'ol/layer/Base'
import LayerGroup from 'ol/layer/Group'
import Layer from 'ol/layer/Layer'
import TileSource from 'ol/source/Tile'
import type Collection from 'ol/Collection'
import type { EventsKey } from 'ol/events'
import { unByKey } from 'ol/Observable'
import { push } from '@/lib/notifications/cartoNotifications'
import { GPU_WMS_CATALOG_IDS_PROP } from '@/lib/layerConfig/gpuWmsLayers'

/** Fenêtre glissante et seuil : quelques tuiles vides (404 en mer, hors emprise) ne déclenchent rien. */
export const TILE_ERROR_WINDOW_MS = 10_000
export const TILE_ERROR_MIN_COUNT = 3
/** Pas de nouvelle alerte pour la même couche avant ce délai. */
export const TILE_ERROR_NOTIFY_COOLDOWN_MS = 5 * 60_000

type Counter = { errors: number[]; loads: number[] }

/** Erreurs dominantes dans la fenêtre : au moins `TILE_ERROR_MIN_COUNT` et pas moins que les succès. */
export function isTileSourceFailing(c: Counter, now: number): boolean {
  const since = now - TILE_ERROR_WINDOW_MS
  const errors = c.errors.filter((t) => t >= since).length
  const loads = c.loads.filter((t) => t >= since).length
  return errors >= TILE_ERROR_MIN_COUNT && errors >= loads
}

export function useTileLoadErrors(
  mapRef: ShallowRef<Map | null>,
  titleForCatalogId: (id: string) => string | undefined,
) {
  /** Entrées catalogue (feuilles WMS) dont le service échoue. */
  const failingCatalogIds = ref<ReadonlySet<string>>(new Set())
  const counters = new WeakMap<BaseLayer, Counter>()
  let keys: EventsKey[] = []
  const keysByLayer = new globalThis.Map<BaseLayer, EventsKey[]>()
  // Par entrée catalogue (ou fond de plan) : les couches WMS seules sont recréées à chaque recomposition
  const notifiedAt = new globalThis.Map<string, number>()

  function setFailing(ids: string[], failing: boolean): void {
    const next = new Set(failingCatalogIds.value)
    let changed = false
    for (const id of ids) {
      if (failing === next.has(id)) continue
      if (failing) next.add(id)
      else next.delete(id)
      changed = true
    }
    if (changed) failingCatalogIds.value = next
  }

  function onTile(layer: Layer, ok: boolean): void {
    // Groupe WMS (plusieurs entrées) : une erreur le dégroupe (`gpuWmsLayers`), les couches seules jugent.
    const ids = (layer.get(GPU_WMS_CATALOG_IDS_PROP) as string[] | undefined) ?? []
    if (ids.length > 1) return
    const now = Date.now()
    let c = counters.get(layer)
    if (!c) counters.set(layer, (c = { errors: [], loads: [] }))
    const since = now - TILE_ERROR_WINDOW_MS
    ;(ok ? c.loads : c.errors).push(now)
    c.errors = c.errors.filter((t) => t >= since)
    c.loads = c.loads.filter((t) => t >= since)
    const failing = isTileSourceFailing(c, now)
    setFailing(ids, failing)
    const notifyKey = ids[0] ?? 'fond-de-plan'
    if (
      !failing ||
      now - (notifiedAt.get(notifyKey) ?? -Infinity) < TILE_ERROR_NOTIFY_COOLDOWN_MS
    ) {
      return
    }
    notifiedAt.set(notifyKey, now)
    const title = ids[0] ? titleForCatalogId(ids[0]) : undefined
    push.warning({
      title: 'Données indisponibles',
      message: title
        ? `« ${title} » ne s’affiche pas entièrement : le service ne répond pas.`
        : 'Le fond de plan ne s’affiche pas entièrement : le service ne répond pas.',
    })
  }

  function watchLayer(layer: BaseLayer): void {
    if (layer instanceof LayerGroup) {
      watchCollection(layer.getLayers())
      return
    }
    if (!(layer instanceof Layer)) return
    const source = layer.getSource()
    if (!(source instanceof TileSource) || keysByLayer.has(layer)) return
    keysByLayer.set(layer, [
      source.on('tileloaderror', () => onTile(layer, false)),
      source.on('tileloadend', () => onTile(layer, true)),
    ])
  }

  function unwatchLayer(layer: BaseLayer): void {
    if (layer instanceof LayerGroup) {
      layer.getLayers().forEach(unwatchLayer)
      return
    }
    unByKey(keysByLayer.get(layer) ?? [])
    keysByLayer.delete(layer)
    // Couche retirée (case décochée, groupe WMS recomposé) : plus d’alerte en cours pour elle
    setFailing((layer.get(GPU_WMS_CATALOG_IDS_PROP) as string[] | undefined) ?? [], false)
  }

  function watchCollection(collection: Collection<BaseLayer>): void {
    collection.forEach(watchLayer)
    keys.push(
      collection.on('add', (e) => watchLayer(e.element)),
      collection.on('remove', (e) => unwatchLayer(e.element)),
    )
  }

  function detach(): void {
    unByKey(keys)
    keys = []
    for (const layerKeys of keysByLayer.values()) unByKey(layerKeys)
    keysByLayer.clear()
  }

  watch(
    mapRef,
    (map) => {
      detach()
      if (map) watchCollection(map.getLayers())
    },
    { immediate: true },
  )
  onUnmounted(detach)

  return { failingCatalogIds }
}
