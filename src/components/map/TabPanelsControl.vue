<script setup lang="ts">
/**
 * Contrôle OpenLayers — panneau latéral à 4 onglets (droite de la carte).
 * Masqué par défaut ; ouverture via onglet ou `showSelection` (localisation).
 */
import {
  computed,
  inject,
  nextTick,
  onMounted,
  onUnmounted,
  provide,
  markRaw,
  ref,
  shallowRef,
  toRef,
  watch,
  type ShallowRef,
} from 'vue'
import { syncFicheCatalogLayerScopes } from '@/lib/fiche/ficheCatalogLayerScope'
import {
  computeFicheCatalogFamilyVisibility,
  computeFicheSupInZoomRange,
  setFicheCatalogFamilyVisibility,
  setFicheSupInZoomRange,
} from '@/lib/fiche/ficheCatalogVisibilityFilter'
import { refreshFicheForCatalogVisibility } from '@/lib/fiche/ficheInfoService'
import {
  registerMapPermalinkLayersBridge,
  unregisterMapPermalinkLayersBridge,
} from '@/composables/mapPermalinkLayersBridge'
import {
  getMapPermalinkParams,
  layerPermalinkEntriesFromParams,
  replaceLayerPermalinkParams,
  type MapPermalinkParams,
} from '@/lib/map/mapPermalink'
import {
  buildCatalogIdByPermalinkId,
  decodeLayerPermalinkValue,
  defaultOpacityFromCatalogEntry,
  encodeLayerPermalinkValue,
  type LayerPermalinkState,
} from '@/lib/map/mapPermalinkLayers'
import {
  layerConfigToCatalogEntries,
  resolveLayerConfig,
  type GpuLayerCatalogEntry,
} from '@/lib/layerConfig/gpuLayerConfig'
import { gpuWmsLayerRegistry } from '@/lib/layerConfig/gpuWmsLayers'
import { catalogCheckedForStartupDocument } from '@/lib/layerConfig/documentCatalogVisibility'
import { initialHashHadLayerPermalinkParams } from '@/lib/layerConfig/documentCatalogStartup'
import { catalogChildNodes } from '@/lib/layerConfig/catalogLayerTargets'
import { buildCatalogTreeIndex } from '@/lib/layerConfig/catalogTreeIndex'
import {
  isSameAsDescendants,
  shouldPersistOnlyLegendLayerInPermalink,
} from '@/lib/layerConfig/catalogCheckboxLogic'
import { getDemoConfig } from '@/lib/demo/demoConfig'
import config from '@/lib/config'
import type { StandardViewerDocument } from '@/lib/types'
import Control from 'ol/control/Control'
import type Map from 'ol/Map'
import {
  legendPanelFocusRef,
  registerTabPanelsApi,
  unregisterTabPanelsApi,
  TAB_PANELS_KEY,
  TAB_PANEL_IDS,
  panelTabs,
  type PanelTabDef,
  type FicheInfoSelection,
  type TabPanelsApi,
} from '@/composables/tabPanels'
import { useMapZoom } from '@/composables/useMapZoom'
import { useManagedLayers, type LayerMapHooks } from '@/composables/managedLayers'
import FicheInfoPanel from '@/components/panels/FicheInfoPanel.vue'
import LayerCataloguePanel from '@/components/panels/LayerCataloguePanel.vue'
import DataLayersManagerPanel from '@/components/panels/DataLayersManagerPanel.vue'
import LayerLegendsPanel from '@/components/panels/LayerLegendsPanel.vue'
import type { TreeLayerNode } from '@/types/treeLayerNode'
import type { GpuBaseLayerId, GpuBaseLayerPreset } from '@/ol/gpuBaseLayerPresets'
import {
  mapPrintPanelsKey,
  registerMapPrintPanels,
  unregisterMapPrintPanels,
} from '@/map/mapPrintPanelsContext'
import { TAB_PANELS_AUTO_OPEN_SNAP, type TabPanelsSheetSnapIndex } from '@/lib/map/tabPanelsLayout'
import { useTabPanelsLayout } from '@/composables/useTabPanelsLayout'
import { useTabPanelsMobileSheet } from '@/composables/useTabPanelsMobileSheet'
import { useMapViewportControls } from '@/composables/useMapViewportControls'
import { useMapRotation } from '@/composables/useMapRotation'
import '@/assets/custom-icons/custom-remix-icons.css'
import { useMobileBottomBarGeopf } from '@/composables/useMobileBottomBarGeopf'
import '@/styles/tab-panels.css'

const props = withDefaults(
  defineProps<{
    basePresets?: GpuBaseLayerPreset[]
    baseModelValue?: GpuBaseLayerId
    layerNodes?: TreeLayerNode[]
    layerMapHooks?: LayerMapHooks
    catalogLayersLoading?: boolean
    /** Onglets retirés (`TAB_PANEL_IDS`) — ex. démo fiche info sans couches ni légendes. */
    hiddenTabs?: number[]
    /** Onglet supplémentaire, contenu fourni par le slot `extra`. */
    extraTab?: Omit<PanelTabDef, 'id'>
  }>(),
  {
    basePresets: () => [],
    baseModelValue: 'carte',
    layerNodes: () => [],
    layerMapHooks: undefined,
    catalogLayersLoading: false,
    hiddenTabs: () => [],
    extraTab: undefined,
  },
)

const emit = defineEmits<{
  'update:baseModelValue': [id: GpuBaseLayerId]
  'toggle-layer': [id: string, visible: boolean]
}>()

const mapRef = inject<ShallowRef<Map | null>>('olMap', shallowRef(null))
/** Overlay carte : panneau contenu (hors `.ol-control`). */
const shellEl = ref<HTMLElement | null>(null)
/** Seul nœud passé à OpenLayers — colonne / barre d’onglets. */
const tabsControlEl = ref<HTMLElement | null>(null)
const mobileSketchSlotEl = ref<HTMLElement | null>(null)
const mobilePrintSlotEl = ref<HTMLElement | null>(null)
const mobileOverviewSlotEl = ref<HTMLElement | null>(null)
const mobileTerritoriesSlotEl = ref<HTMLElement | null>(null)
let olControl: Control | null = null

const isOpen = ref(false)
const activeTab = ref<number | null>(null)
const selection = shallowRef<FicheInfoSelection | null>(null)

function storeFicheSelection(next: FicheInfoSelection): FicheInfoSelection {
  if (next.raw && typeof next.raw === 'object') {
    return { ...next, raw: markRaw({ ...next.raw }) }
  }
  return next
}

const { layoutMode, refreshLayoutMetrics } = useTabPanelsLayout(shellEl)
const {
  sheetSnapIndex,
  sheetDragPercent,
  sheetFractionPercent,
  openSheetDefault,
  setSheetSnap,
  closeSheet,
  syncSheetCssVars,
  onSheetGrabPointerDown,
  onSheetGrabPointerMove,
  onSheetGrabPointerUp,
} = useTabPanelsMobileSheet(layoutMode, shellEl)

const isBottomLayout = computed(() => layoutMode.value === 'bottom')
const tabListOrientation = computed(() => (isBottomLayout.value ? 'horizontal' : 'vertical'))
const { zoomIn, zoomOut, toggleFullscreen, isFullscreen } = useMapViewportControls()
const { displayRotation, canRestore, toggleNorth } = useMapRotation(mapRef)
const compassLabel = computed(() =>
  canRestore.value ? 'Revenir à l’orientation précédente' : 'Réorienter la carte vers le nord',
)
const { startMobileBottomBarGeopfObserver } = useMobileBottomBarGeopf(
  layoutMode,
  mobileSketchSlotEl,
  mobilePrintSlotEl,
  mobileOverviewSlotEl,
  mobileTerritoriesSlotEl,
)

const layerNodesRef = toRef(props, 'layerNodes')
const { mapZoom } = useMapZoom()

const {
  layers,
  legendLayers,
  legendLayersAll,
  catalogCheckedById,
  catalogEntryInZoomRange,
  setCatalogChecked,
  applyCatalogCheckedFromPermalink,
  applyDataLayerPermalinkPanelState,
  setVisible,
  setOpacity,
  toggleGrayscale,
  removeFromStack,
  reorderStackByDisplayIndex,
  applyStackOrderFromPermalink,
  enableAggregateDetail,
  regroupAggregate,
  notifyStackOrder,
  reapplyCatalogMapState,
  replaceCatalogChecked,
} = useManagedLayers(
  layerNodesRef,
  (id, visible) => emit('toggle-layer', id, visible),
  props.layerMapHooks,
)

watch(
  () =>
    layers.value
      .filter((l) => l.inStack)
      .map((l) => l.id)
      .join(','),
  () => notifyStackOrder(),
  { immediate: true },
)

const tabs = computed(() => panelTabs({ hiddenTabs: props.hiddenTabs, extraTab: props.extraTab }))

function openTab(index: number, sheetSnap?: TabPanelsSheetSnapIndex) {
  if (!tabs.value.some((tab) => tab.id === index)) return
  activeTab.value = index
  if (layoutMode.value === 'bottom') {
    if (sheetSnap !== undefined) setSheetSnap(sheetSnap)
    else openSheetDefault()
    isOpen.value = sheetSnapIndex.value > 0
  } else {
    isOpen.value = true
  }
}

function closePanels() {
  if (layoutMode.value === 'bottom') closeSheet()
  isOpen.value = false
  activeTab.value = null
}

function onTabClick(index: number) {
  if (isOpen.value && activeTab.value === index) {
    closePanels()
    return
  }
  openTab(index)
}

function showSelection(next: FicheInfoSelection) {
  selection.value = storeFicheSelection(next)
  // Panneau déjà ouvert : on garde l’onglet affiché et la hauteur (mobile) ; seule la fiche change.
  if (isOpen.value) return
  openTab(TAB_PANEL_IDS.fiche, TAB_PANELS_AUTO_OPEN_SNAP)
}

function updateSelection(next: FicheInfoSelection) {
  selection.value = storeFicheSelection(next)
}

function openLegendForLayer(layerId: string) {
  legendPanelFocusRef.value = { layerId, at: Date.now() }
  openTab(TAB_PANEL_IDS.legends)
}

function clearSelection() {
  selection.value = null
}

function syncShellOpenClass(open: boolean) {
  const target = mapRef.value?.getTargetElement()
  const shell =
    (target instanceof HTMLElement ? target.closest('.ec-map-shell') : null) ??
    shellEl.value?.closest('.ec-map-shell')
  if (!(shell instanceof HTMLElement)) return
  shell.classList.toggle('ec-map-shell--tab-panels-open', open)
  refreshLayoutMetrics()
  if (layoutMode.value === 'bottom') {
    syncSheetCssVars(open ? sheetFractionPercent.value : 0)
  }
}

function syncFicheCatalogFamilyVisibilityFromCatalog(): void {
  const visibilityEntries = catalogEntries.value.map((entry) => ({
    id: entry.id,
    path: entry.path,
    permalinkId: primaryPermalinkIdForEntry(entry),
  }))
  setFicheCatalogFamilyVisibility(
    computeFicheCatalogFamilyVisibility(
      catalogCheckedById.value,
      visibilityEntries,
      layerNodesRef.value,
    ),
  )
  syncFicheCatalogLayerScopes(catalogCheckedById.value, catalogEntries.value)
}

const api: TabPanelsApi = {
  openTab,
  openLegendForLayer,
  closePanels,
  showSelection,
  updateSelection,
  clearSelection,
  isOpen,
  activeTab,
  selection,
}

provide(TAB_PANELS_KEY, api)
const mapPrintPanelsCtx = {
  selection,
  legendLayers,
  legendLayersAll,
  mapZoom,
  catalogEntryInZoomRange,
}

provide(mapPrintPanelsKey, mapPrintPanelsCtx)
registerMapPrintPanels(mapPrintPanelsCtx)
registerTabPanelsApi(api)
defineExpose(api)

watch(isOpen, (open) => syncShellOpenClass(open))

watch(sheetSnapIndex, (idx) => {
  if (layoutMode.value !== 'bottom') return
  if (idx === 0 && isOpen.value) {
    isOpen.value = false
    activeTab.value = null
  }
})

watch(layoutMode, (mode) => {
  refreshLayoutMetrics()
  if (mode === 'side') {
    closeSheet()
    if (isOpen.value) syncShellOpenClass(true)
    return
  }
  if (isOpen.value && activeTab.value !== null) {
    setSheetSnap(TAB_PANELS_AUTO_OPEN_SNAP)
    isOpen.value = true
    syncShellOpenClass(true)
  } else {
    closeSheet()
    syncShellOpenClass(false)
  }
  void nextTick(() => mapRef.value?.updateSize())
})

watch(
  [mapRef, tabsControlEl],
  ([map, el], _prev, onCleanup) => {
    if (olControl) {
      mapRef.value?.removeControl(olControl)
      olControl = null
    }
    if (!map || !el) return

    olControl = new Control({ element: el })
    map.addControl(olControl)
    syncShellOpenClass(isOpen.value)

    onCleanup(() => {
      syncShellOpenClass(false)
      if (olControl && map) {
        map.removeControl(olControl)
        olControl = null
      }
    })
  },
  { immediate: true },
)

const catalogEntries = computed(() => {
  // Re-calcul quand LAYER_CONFIG / arbre catalogue est prêt (chargement async gpu-client-config).
  void layerNodesRef.value.length
  return layerConfigToCatalogEntries(resolveLayerConfig() ?? [])
})
const catalogIdByPermalink = computed(() => buildCatalogIdByPermalinkId(catalogEntries.value))

function findCatalogTreeNode(id: string, roots = layerNodesRef.value): TreeLayerNode | undefined {
  for (const node of roots) {
    if (node.id === id) return node
    if (node.children?.length) {
      const hit = findCatalogTreeNode(id, node.children)
      if (hit) return hit
    }
  }
  return undefined
}

function configDefaultCatalogChecked(entry: GpuLayerCatalogEntry): boolean {
  return Boolean(findCatalogTreeNode(entry.id)?.visible)
}

function layerPermalinkStateForEntry(entry: GpuLayerCatalogEntry): LayerPermalinkState {
  const nodeId = entry.id
  const checked = Boolean(catalogCheckedById.value[nodeId])
  const row = layers.value.find((l) => l.id === nodeId)
  const stackIds = layers.value.filter((l) => l.inStack).map((l) => l.id)
  const stackIndex = row?.inStack ? stackIds.indexOf(nodeId) : 0
  const opacity = row ? row.opacity / 100 : defaultOpacityFromCatalogEntry(entry)
  return {
    checked,
    opacity,
    stackIndex: stackIndex >= 0 ? stackIndex : 0,
    grayscale: row?.grayscale ?? false,
    visible: row?.visible ?? true,
  }
}

function layerStateDiffersFromConfig(entry: GpuLayerCatalogEntry): boolean {
  const state = layerPermalinkStateForEntry(entry)
  const defaultChecked = configDefaultCatalogChecked(entry)
  if (state.checked !== defaultChecked) return true
  const defaultOpacity = defaultOpacityFromCatalogEntry(entry)
  if (Math.abs(state.opacity - defaultOpacity) > 0.0001) return true
  if (state.grayscale) return true
  if (state.checked && !state.visible) return true
  return false
}

function primaryPermalinkIdForEntry(entry: GpuLayerCatalogEntry): string {
  const parts = entry.path.split('/').filter(Boolean)
  if (!parts.length) return entry.config.name ?? entry.id
  if (parts.length === 1) return parts[0]
  return parts.join(',')
}

function collectLayerParamsForPermalink(): MapPermalinkParams {
  const out: MapPermalinkParams = {}
  const treeIndex = buildCatalogTreeIndex(layerNodesRef.value)
  const opacityById: Record<string, number> = {}
  for (const layer of layers.value) {
    opacityById[layer.id] = layer.opacity
  }
  const checked = catalogCheckedById.value
  // Document de démarrage (ex. SUP) : sans couche dans le permalink, le rechargement le réapplique.
  // Une case qui en diffère doit donc être écrite, même si elle est identique à la config.
  const startupDocChecked = catalogCheckedForStartupDocument(
    layerNodesRef.value,
    resolveDocumentForCatalogStartup(),
  )
  const writtenUncheckedPaths: string[] = []
  for (const entry of catalogEntries.value) {
    const state = layerPermalinkStateForEntry(entry)
    const onlyLegend = Boolean(entry.config.onlyLegend)
    const differsFromStartupDoc =
      startupDocChecked !== null && state.checked !== Boolean(startupDocChecked[entry.id])
    const differs = layerStateDiffersFromConfig(entry) || differsFromStartupDoc
    // Sous un groupe écrit décoché : restauré par la lecture (branche décochée en cascade).
    if (
      !state.checked &&
      !state.grayscale &&
      Math.abs(state.opacity - defaultOpacityFromCatalogEntry(entry)) < 0.0001 &&
      writtenUncheckedPaths.some((path) => entry.path.startsWith(`${path}/`))
    ) {
      continue
    }
    if (onlyLegend) {
      if (
        !shouldPersistOnlyLegendLayerInPermalink(
          entry.id,
          checked,
          treeIndex,
          differs,
          configDefaultCatalogChecked(entry),
          state.checked,
        )
      ) {
        continue
      }
    } else {
      if (!state.checked && !differs) continue
      const node = findCatalogTreeNode(entry.id)
      if (
        state.checked &&
        node &&
        catalogChildNodes(node).length > 0 &&
        !isSameAsDescendants(checked, node, treeIndex, opacityById)
      ) {
        continue
      }
    }
    const permalinkId = primaryPermalinkIdForEntry(entry)
    if (!permalinkId) continue
    out[permalinkId] = encodeLayerPermalinkValue(state)
    if (!state.checked) writtenUncheckedPaths.push(entry.path)
  }
  return out
}

function resolveDocumentForCatalogStartup(): StandardViewerDocument | null {
  const injected = config.document
  if (injected && typeof injected === 'object' && 'type' in injected) {
    return injected as StandardViewerDocument
  }
  const demoDoc = getDemoConfig().document
  if (demoDoc?.type) return demoDoc
  return null
}

function wmsDocumentSyncKey(): string {
  const doc = resolveDocumentForCatalogStartup()
  if (!doc) return ''
  return `${doc.id ?? ''}|${doc.status ?? ''}|${doc.name ?? ''}|${doc.type ?? ''}`
}

/** Alimente le registre WMS puis réapplique visibilité catalogue (cases cochées → tuiles). */
function syncGpuWmsRegistryFromLayerConfig(): void {
  const layerConfig = resolveLayerConfig()
  if (!layerConfig?.length) return
  gpuWmsLayerRegistry.loadFromLayerConfig(layerConfig, resolveDocumentForCatalogStartup())
  const map = mapRef.value
  if (map) gpuWmsLayerRegistry.attachMap(map)
  reapplyCatalogMapState()
}

function applyDocumentCatalogFromStartupConfig(): void {
  const doc = resolveDocumentForCatalogStartup()
  if (!doc?.type || !layerNodesRef.value.length) return
  // Sur les cases seulement : l’arbre garde la visibilité de la layerConfig, référence du permalink
  // (le modifier faisait omettre les couches décochées par le document, recochées au rechargement).
  const checked = catalogCheckedForStartupDocument(layerNodesRef.value, doc)
  if (!checked) return
  replaceCatalogChecked(checked)
  replaceLayerPermalinkParams(collectLayerParamsForPermalink())
}

function applyLayerParamsFromPermalink(params: MapPermalinkParams): void {
  const startupDoc = resolveDocumentForCatalogStartup()
  if (startupDoc?.type && !initialHashHadLayerPermalinkParams()) {
    return
  }
  const items = layerPermalinkEntriesFromParams(params)
  if (!items.length) return
  if (!layerNodesRef.value.length) return
  const stackIndexByNodeId: Record<string, number> = {}
  const panelOverrides: Array<{ nodeId: string; state: LayerPermalinkState }> = []
  const checkboxChanges: Array<{ id: string; checked: boolean }> = []
  for (const { permalinkId, value } of items) {
    const nodeId = catalogIdByPermalink.value.get(permalinkId)
    if (!nodeId) continue
    const state = decodeLayerPermalinkValue(value)
    if (!state) continue
    checkboxChanges.push({ id: nodeId, checked: state.checked })
    if (state.checked) {
      panelOverrides.push({ nodeId, state })
      stackIndexByNodeId[nodeId] = state.stackIndex
    }
  }
  applyCatalogCheckedFromPermalink(checkboxChanges)
  for (const { nodeId, state } of panelOverrides) {
    applyDataLayerPermalinkPanelState(nodeId, {
      visible: state.visible,
      opacity: Math.round(state.opacity * 100),
      grayscale: state.grayscale,
    })
  }
  applyStackOrderFromPermalink(stackIndexByNodeId)
  syncFicheCatalogFamilyVisibilityFromCatalog()
  refreshFicheForCatalogVisibility()
}

function scheduleApplyLayerParamsFromPermalink(): void {
  void nextTick(() => {
    const params = getMapPermalinkParams()
    const startupDoc = resolveDocumentForCatalogStartup()
    if (startupDoc?.type && !initialHashHadLayerPermalinkParams()) {
      applyDocumentCatalogFromStartupConfig()
      return
    }
    if (layerPermalinkEntriesFromParams(params).length) {
      applyLayerParamsFromPermalink(params)
    }
  })
}

const permalinkLayersBridge = {
  applyLayerParamsFromPermalink,
  collectLayerParamsForPermalink,
}
registerMapPermalinkLayersBridge(permalinkLayersBridge)

watch(
  () => [catalogEntries.value.length, layerNodesRef.value.length, wmsDocumentSyncKey()] as const,
  ([entryLen, nodeLen], prev) => {
    const [prevEntryLen = 0, prevNodeLen = 0, prevDocKey = ''] = prev ?? [0, 0, '']
    const becameReady = entryLen > 0 && nodeLen > 0 && (prevEntryLen === 0 || prevNodeLen === 0)
    const docChanged =
      entryLen > 0 && nodeLen > 0 && prev != null && wmsDocumentSyncKey() !== prevDocKey
    if (becameReady || docChanged) {
      syncGpuWmsRegistryFromLayerConfig()
    }
    if (becameReady) {
      scheduleApplyLayerParamsFromPermalink()
      syncFicheCatalogFamilyVisibilityFromCatalog()
    }
  },
)

let layerPermalinkSyncTimer: ReturnType<typeof setTimeout> | null = null
function scheduleLayerPermalinkSync(): void {
  if (layerPermalinkSyncTimer) clearTimeout(layerPermalinkSyncTimer)
  layerPermalinkSyncTimer = setTimeout(() => {
    layerPermalinkSyncTimer = null
    replaceLayerPermalinkParams(collectLayerParamsForPermalink())
  }, 300)
}

watch(
  () => JSON.stringify(catalogCheckedById.value),
  () => {
    syncFicheCatalogFamilyVisibilityFromCatalog()
    refreshFicheForCatalogVisibility()
    scheduleLayerPermalinkSync()
  },
)

/** SUP demandées à la fiche seulement dans leur plage de zoom : complément au point si on y entre. */
watch(
  () => computeFicheSupInZoomRange(layerNodesRef.value, mapZoom.value),
  (inRange, wasInRange) => {
    setFicheSupInZoomRange(inRange)
    if (wasInRange !== undefined) refreshFicheForCatalogVisibility()
  },
  { immediate: true },
)

watch(
  () =>
    layers.value
      .map((l) => `${l.id}:${l.inStack}:${l.visible}:${l.opacity}:${l.grayscale}`)
      .join('|'),
  () => {
    scheduleLayerPermalinkSync()
  },
)

onMounted(() => {
  startMobileBottomBarGeopfObserver()
})

onUnmounted(() => {
  // Seulement si encore enregistrés : en changeant d’onglet, le panneau de la page suivante est déjà monté.
  unregisterMapPrintPanels(mapPrintPanelsCtx)
  syncShellOpenClass(false)
  unregisterMapPermalinkLayersBridge(permalinkLayersBridge)
  unregisterTabPanelsApi(api)
  if (olControl && mapRef.value) {
    mapRef.value.removeControl(olControl)
  }
  olControl = null
})
</script>

<template>
  <div
    ref="shellEl"
    class="ec-tab-panels-shell"
    :class="{ 'is-open': isOpen, 'is-sheet-dragging': sheetDragPercent !== null }"
    :data-ec-tab-panels-layout="layoutMode"
    :style="{ '--ec-tab-panels-sheet-fraction': String(sheetFractionPercent) }"
    role="complementary"
    aria-label="Panneau cartographique"
  >
    <div ref="tabsControlEl" class="ec-tab-panels__tabs-control ol-unselectable ol-control">
      <div
        class="ec-tab-panels__bottom-chrome"
        :class="{ 'ec-tab-panels__bottom-chrome--mobile': isBottomLayout }"
      >
        <div
          v-show="isBottomLayout"
          class="ec-tab-panels__geopf-slots"
          role="group"
          aria-label="Outils carte"
        >
          <div
            ref="mobileSketchSlotEl"
            class="ec-tab-panels__geopf-slot ec-tab-panels__geopf-slot--sketch"
          />
          <div
            ref="mobilePrintSlotEl"
            class="ec-tab-panels__geopf-slot ec-tab-panels__geopf-slot--print"
          />
          <div
            ref="mobileOverviewSlotEl"
            class="ec-tab-panels__geopf-slot ec-tab-panels__geopf-slot--overview"
          />
          <div
            ref="mobileTerritoriesSlotEl"
            class="ec-tab-panels__geopf-slot ec-tab-panels__geopf-slot--territories"
          />
        </div>
        <div
          class="ec-tab-panels__tabs"
          role="tablist"
          :aria-orientation="tabListOrientation"
          aria-label="Onglets du panneau"
        >
          <button
            v-for="tab in tabs"
            :id="`ec-tab-${tab.id}`"
            :key="tab.id"
            type="button"
            role="tab"
            class="ec-tab-panels__tab"
            :class="[
              tab.iconKind === 'dsfr' ? tab.iconClass : 'ec-tab-panels__tab--remix',
              { 'is-active': isOpen && activeTab === tab.id },
            ]"
            :aria-selected="isOpen && activeTab === tab.id"
            :aria-controls="`ec-tab-panel-${tab.id}`"
            :aria-label="tab.label"
            @click="onTabClick(tab.id)"
          >
            <i v-if="tab.iconKind === 'remix'" :class="tab.iconClass" aria-hidden="true" />
          </button>
        </div>
      </div>
      <div
        v-show="isBottomLayout"
        class="ec-tab-panels__viewport-stack"
        role="group"
        aria-label="Boussole, zoom et plein écran"
      >
        <button
          type="button"
          class="ec-tab-panels__viewport-tool ec-tab-panels__viewport-tool--compass"
          :aria-label="compassLabel"
          @click="toggleNorth"
        >
          <span
            class="ec-icon-compass-north ec-rotate-control__icon"
            :style="{ transform: `rotate(${displayRotation}rad)` }"
            aria-hidden="true"
          />
        </button>
        <div class="ec-tab-panels__viewport-stack-zoom">
          <button
            type="button"
            class="ec-tab-panels__viewport-tool ec-tab-panels__viewport-tool--zoom"
            aria-label="Zoom avant"
            @click="zoomIn"
          >
            <span aria-hidden="true">+</span>
          </button>
          <button
            type="button"
            class="ec-tab-panels__viewport-tool ec-tab-panels__viewport-tool--zoom"
            aria-label="Zoom arrière"
            @click="zoomOut"
          >
            <span aria-hidden="true">−</span>
          </button>
        </div>
        <button
          type="button"
          class="ec-tab-panels__viewport-tool ec-tab-panels__viewport-tool--remix"
          :class="isFullscreen ? 'ri-fullscreen-exit-line' : 'ri-fullscreen-line'"
          :aria-label="isFullscreen ? 'Quitter le plein écran' : 'Plein écran'"
          :aria-pressed="isFullscreen"
          @click="toggleFullscreen"
        />
      </div>
    </div>

    <div class="ec-tab-panels__surface" :class="{ 'ec-tab-panels__surface--visible': isOpen }">
      <div class="ec-tab-panels__panel">
        <div
          v-if="isBottomLayout"
          class="ec-tab-panels__sheet-grab ec-tab-panels__modal-slider"
          role="separator"
          aria-orientation="horizontal"
          aria-label="Slider modale — redimensionner le panneau"
          @pointerdown="onSheetGrabPointerDown"
          @pointermove="onSheetGrabPointerMove"
          @pointerup="onSheetGrabPointerUp"
          @pointercancel="onSheetGrabPointerUp"
        />
        <div class="ec-tab-panels__panel-body">
          <div
            :id="`ec-tab-panel-${TAB_PANEL_IDS.fiche}`"
            class="ec-tab-panels__pane"
            role="tabpanel"
            :hidden="activeTab !== TAB_PANEL_IDS.fiche"
            :aria-labelledby="`ec-tab-${TAB_PANEL_IDS.fiche}`"
          >
            <FicheInfoPanel :selection="selection" />
          </div>

          <div
            :id="`ec-tab-panel-${TAB_PANEL_IDS.catalogue}`"
            class="ec-tab-panels__pane"
            role="tabpanel"
            :hidden="activeTab !== TAB_PANEL_IDS.catalogue"
            :aria-labelledby="`ec-tab-${TAB_PANEL_IDS.catalogue}`"
          >
            <LayerCataloguePanel
              :layer-nodes="layerNodes"
              :in-stack-by-id="catalogCheckedById"
              :map-zoom="mapZoom"
              :base-presets="basePresets"
              :base-model-value="baseModelValue"
              :catalog-layers-loading="catalogLayersLoading"
              @update:base-model-value="emit('update:baseModelValue', $event)"
              @catalog-toggle="setCatalogChecked"
            />
          </div>

          <div
            :id="`ec-tab-panel-${TAB_PANEL_IDS.dataLayers}`"
            class="ec-tab-panels__pane"
            role="tabpanel"
            :hidden="activeTab !== TAB_PANEL_IDS.dataLayers"
            :aria-labelledby="`ec-tab-${TAB_PANEL_IDS.dataLayers}`"
          >
            <DataLayersManagerPanel
              :layers="layers"
              :catalog-layers-loading="catalogLayersLoading"
              :map-zoom="mapZoom"
              :catalog-entry-in-zoom-range="catalogEntryInZoomRange"
              @visible="setVisible"
              @opacity="setOpacity"
              @toggle-grayscale="toggleGrayscale"
              @remove="removeFromStack"
              @reorder="reorderStackByDisplayIndex"
              @enable-aggregate-detail="enableAggregateDetail"
              @regroup-aggregate="regroupAggregate"
            />
          </div>

          <div
            :id="`ec-tab-panel-${TAB_PANEL_IDS.legends}`"
            class="ec-tab-panels__pane"
            role="tabpanel"
            :hidden="activeTab !== TAB_PANEL_IDS.legends"
            :aria-labelledby="`ec-tab-${TAB_PANEL_IDS.legends}`"
          >
            <LayerLegendsPanel
              :layers="legendLayers"
              :catalog-layers-loading="catalogLayersLoading"
              :map-zoom="mapZoom"
              :catalog-entry-in-zoom-range="catalogEntryInZoomRange"
            />
          </div>

          <div
            v-if="extraTab"
            :id="`ec-tab-panel-${TAB_PANEL_IDS.extra}`"
            class="ec-tab-panels__pane"
            role="tabpanel"
            :hidden="activeTab !== TAB_PANEL_IDS.extra"
            :aria-labelledby="`ec-tab-${TAB_PANEL_IDS.extra}`"
          >
            <slot name="extra" />
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
