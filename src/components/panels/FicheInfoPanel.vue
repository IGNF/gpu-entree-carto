<script setup lang="ts">
/**
 * Contenu onglet fiche info — modes Parcelle / Territoire (gpu-client / Figma).
 */
import { computed, inject, nextTick, ref, shallowRef, watch, type ShallowRef } from 'vue'
import { mapPrintModalKey } from '@/map/mapPrintModalContext'
import { useMapLegendZoom } from '@/composables/useMapLegendZoom'
import type Map from 'ol/Map'
import SanitizedHtml from '@/components/common/SanitizedHtml.vue'
import FicheCadastreReferencesModal from '@/components/panels/FicheCadastreReferencesModal.vue'
import FicheParcelBlock from '@/components/panels/FicheParcelBlock.vue'
import type { CadastreReferences } from '@/lib/fiche/ficheCadastreReferences'
import {
  DEFAULT_FICHE_EMPTY,
  emptyFicheBodyHtml,
  type FicheInfoSelection,
} from '@/composables/tabPanels'
import { useMapMode } from '@/composables/mapMode'
import {
  MAP_MODE_COORDINATES,
  MAP_MODE_PARCEL,
  MAP_MODE_TERRITORY,
  type MapModeId,
} from '@/lib/map/mapMode'
import { fromLonLat } from 'ol/proj'
import { getMapPermalinkParams, readMapPermalinkMarker } from '@/lib/map/mapPermalink'
import { FICHE_LOADING_SPINNER_HTML } from '@/lib/fiche/ficheInfoHtml'
import { gpuClientConfigStatus } from '@/lib/demo/gpuClientConfigState'
import { focusGeometryOnMap, focusModeEmpriseOnMap } from '@/lib/map/focusModeEmprise'
import {
  ficheSupplementError,
  loadFicheForMapPoint,
  loadParcelFicheDetail,
  refreshFicheForCatalogVisibility,
  refreshFicheForMapModeChange,
} from '@/lib/fiche/ficheInfoService'
import { resolveParcelIdFromRaw } from '@/lib/fiche/parcelId'
import {
  isGpuParcelFichePayload,
  type GpuParcelFichePayload,
} from '@/lib/fiche/parcelFicheFromGpuApi'
import { buildParcelFichePanelFootnotesHtml } from '@/lib/fiche/ficheParcelCallouts'
import '@gouvfr/dsfr/dist/component/tab/tab.min.css'
import '@gouvfr/dsfr/dist/component/callout/callout.min.css'
import '@gouvfr/dsfr/dist/component/button/button.min.css'
import '@/assets/custom-icons/custom-remix-icons.css'
import '@/styles/fiche-info.css'
import '@/styles/slide-transition.css'
import '@gouvfr/dsfr/dist/component/tile/tile.min.css'
import { discloseDsfrTabPanel } from '@/lib/dsfrTabs'
import { onFicheCatalogLinkClick } from '@/lib/fiche/ficheNoDataMessages'
import {
  ficheRetryParamsFromSelection,
  isFicheRetryClick,
  isFicheUnavailableSelection,
} from '@/lib/fiche/ficheRetry'

const props = defineProps<{
  selection: FicheInfoSelection | null
}>()

const mapMode = useMapMode()
/** Absente (ex. démo fiche info) : boutons Imprimer masqués. */
const printModal = inject(mapPrintModalKey, null)
const mapRef = inject<ShallowRef<Map | null>>('olMap', shallowRef(null))
const { legendZoom } = useMapLegendZoom(mapRef)

const configLoading = computed(() => gpuClientConfigStatus.value === 'loading')
const dataLoading = computed(() => props.selection?.loading === 'data')

const isEmpty = computed(
  () =>
    !configLoading.value &&
    !dataLoading.value &&
    !props.selection?.mapMode &&
    !props.selection?.raw,
)

const effectiveMode = computed((): MapModeId | null => {
  if (configLoading.value || dataLoading.value || isEmpty.value) return null
  // Requête en échec : affichage générique (message + Réessayer) — la mise en page parcelle
  // n’affichait que des onglets vides.
  if (isFicheUnavailableSelection(props.selection)) return null
  return mapMode.mode.value
})

const isCoordinatesMode = computed(() => effectiveMode.value === MAP_MODE_COORDINATES)
/** Mode Coordonnées : même mise en page que la parcelle (règles au point). */
const showParcelLayout = computed(
  () => effectiveMode.value === MAP_MODE_PARCEL || isCoordinatesMode.value,
)
/** Clé et suffixe des identifiants : les deux sous-panneaux coexistent pendant le glissement. */
const parcelLayoutKind = computed(() => (isCoordinatesMode.value ? 'coordinates' : 'parcel'))

/**
 * Glissement latéral au changement de mode, dans l’ordre du sélecteur (Parcelle puis Territoire).
 * Neutre hors changement de mode (nouveau clic, chargement) : pas d’animation.
 */
const MODE_SLIDE_NONE = 'ec-slide-none'
/** Ordre des boutons du sélecteur de mode (sens du glissement). */
const MODE_ORDER: MapModeId[] = [MAP_MODE_COORDINATES, MAP_MODE_PARCEL, MAP_MODE_TERRITORY]
const modeSlideName = ref(MODE_SLIDE_NONE)
watch(
  () => mapMode.mode.value,
  (next, previous) => {
    if (previous === undefined || next === previous) return
    modeSlideName.value =
      MODE_ORDER.indexOf(next) > MODE_ORDER.indexOf(previous) ? 'ec-slide-next' : 'ec-slide-prev'
  },
)
function onModeSlideEnd(el: Element): void {
  // Le passage peut traverser l’état « chargement » : on attend la fiche du nouveau mode.
  if (
    el.matches(
      '.ec-fiche-info__inner--parcel, .ec-fiche-info__inner--coordinates, .ec-fiche-info__inner--territory',
    )
  ) {
    modeSlideName.value = MODE_SLIDE_NONE
  }
  syncDsfrTabsWithVue()
}
const showTerritoryLayout = computed(() => effectiveMode.value === MAP_MODE_TERRITORY)

const parcelSwitchLabel = computed(
  () => props.selection?.parcelSwitchLabel ?? props.selection?.parcelLabel ?? 'Parcelle',
)
const territoryTitle = computed(
  () => props.selection?.territoryTitle ?? props.selection?.title ?? 'Territoire',
)

const documentTabs = computed(() =>
  configLoading.value ? [] : (props.selection?.documentTabs ?? []),
)

const parcelTabLoading = ref(false)
const parcelTabError = ref<string | null>(null)
/** Références de la parcelle dont le bouton info a été cliqué (modale ouverte si non nul). */
const cadastreReferencesShown = ref<CadastreReferences | null>(null)

/** Identifiant gpu-site résolu — requis pour `loadParcelFicheDetail` (ne pas retomber sur le libellé). */
function parcelDetailLoadKey(selection: FicheInfoSelection | null): string {
  if (!selection) return ''
  const raw = selection.raw && typeof selection.raw === 'object' ? selection.raw : null
  return resolveParcelIdFromRaw(raw) ?? ''
}

/** Changement de résultat fiche (id parcelle ou point) → réinitialiser onglets / erreurs. */
function parcelPanelIdentityKey(selection: FicheInfoSelection | null): string {
  if (!selection) return ''
  const id = parcelDetailLoadKey(selection)
  if (id) return id
  const raw = selection.raw && typeof selection.raw === 'object' ? selection.raw : null
  const lon = raw?.lon
  const lat = raw?.lat
  if (typeof lon === 'number' && typeof lat === 'number') {
    return `pt:${lon}|${lat}`
  }
  return selection.parcelLabel ?? selection.title ?? ''
}

const parcelDetailReady = computed(() => {
  const s = props.selection
  if (parcelFichePayloadFromSelection(s)) return true
  return Boolean(s?.parcelInfosHtml?.trim() && s?.parcelDocumentsHtml?.trim())
})

watch(
  () => parcelPanelIdentityKey(props.selection),
  (next, prev) => {
    if (next === prev) return
    parcelTabLoading.value = false
    parcelTabError.value = null
    cadastreReferencesShown.value = null
  },
)

watch(
  () =>
    [
      parcelDetailLoadKey(props.selection),
      parcelDetailReady.value,
      showParcelLayout.value,
    ] as const,
  ([key, ready, parcelMode]) => {
    if (!parcelMode || !key || ready || props.selection?.parcelMissingAtPoint) return
    void loadParcelDetail()
  },
  { immediate: true },
)

const activeDocTabId = ref<string | null>(null)
watch(
  () => props.selection?.documentTabs,
  (tabs) => {
    activeDocTabId.value = tabs?.length ? tabs[0].id : null
  },
  { immediate: true },
)

const activeDocTab = computed(() => {
  const tabs = documentTabs.value
  if (!tabs.length) return null
  const id = activeDocTabId.value
  return tabs.find((t) => t.id === id) ?? tabs[0]
})

const ficheRootEl = ref<HTMLElement | null>(null)

/**
 * Onglets choisis par Vue, animés par le JS DSFR : après chaque changement (mode, onglet, liste
 * d’onglets), réaligne DSFR sur le panneau sélectionné. Sinon, un changement de mode pendant le
 * chargement pouvait laisser DSFR sans onglet affiché (onglets non sélectionnés, contenu vide).
 */
function syncDsfrTabsWithVue(): void {
  const root = ficheRootEl.value
  if (!root) return
  for (const panel of root.querySelectorAll('.ec-fiche-info__tabs > .fr-tabs__panel--selected')) {
    discloseDsfrTabPanel(panel)
  }
}
watch(
  () =>
    [
      effectiveMode.value,
      activeDocTab.value?.id,
      documentTabs.value.map((t) => t.id).join('|'),
    ].join('#'),
  async () => {
    await nextTick()
    syncDsfrTabsWithVue()
    // Le JS DSFR initialise les nouveaux onglets de façon asynchrone (observateur DOM).
    requestAnimationFrame(syncDsfrTabsWithVue)
  },
  { flush: 'post' },
)

function selectDocTab(id: string): void {
  activeDocTabId.value = id
}

/**
 * Boutons de bascule de la fiche (« Parcelle … » / commune) : change de mode et recentre sur l’emprise
 * (le sélecteur de mode de la carte, lui, ne recentre pas).
 */
async function switchModeFromFiche(mode: MapModeId): Promise<void> {
  if (mapMode.mode.value === mode) return
  mapMode.setMode(mode)
  refreshFicheForMapModeChange(mode, legendZoom.value)
  const map = mapRef.value
  if (map) await focusModeEmpriseOnMap(map, mode, { skipFicheRefresh: true })
}

/** Bascule proposée seulement vers un mode activé par la config (sinon simple texte). */
const canSwitchToParcel = computed(() => mapMode.modes.includes(MAP_MODE_PARCEL))
const canSwitchToTerritory = computed(() => mapMode.modes.includes(MAP_MODE_TERRITORY))

function activateParcelMode(): void {
  void switchModeFromFiche(MAP_MODE_PARCEL)
}

function activateTerritoryMode(): void {
  void switchModeFromFiche(MAP_MODE_TERRITORY)
}

/**
 * Tags Parcelle / Territoire : seul recentrage de la vue sur l’emprise (parcelle ou commune).
 * Tag Coordonnées : pas d’emprise, recentrage sur la cerise au zoom actuel.
 */
async function recenterOnModeEmprise(): Promise<void> {
  const map = mapRef.value
  if (!map) return
  if (mapMode.mode.value === MAP_MODE_COORDINATES) {
    const marker = readMapPermalinkMarker(getMapPermalinkParams())
    if (marker)
      map.getView().animate({ center: fromLonLat([marker.lon, marker.lat]), duration: 300 })
    return
  }
  await focusModeEmpriseOnMap(map, mapMode.mode.value, { skipFicheRefresh: true })
}

/** Tag « Parcelle » d’un bloc : recentre sur cette parcelle (plusieurs parcelles au point). */
function recenterOnParcel(selection: FicheInfoSelection | null): void {
  const map = mapRef.value
  const geometry = isCoordinatesMode.value ? null : selection?.raw?.parcelGeometry
  if (map && focusGeometryOnMap(map, geometry)) return
  void recenterOnModeEmprise()
}

async function loadParcelDetail(): Promise<void> {
  if (!props.selection || parcelDetailReady.value) return
  parcelTabError.value = null
  parcelTabLoading.value = true
  try {
    await loadParcelFicheDetail(props.selection)
  } catch (e) {
    parcelTabError.value =
      e instanceof Error ? e.message : 'Impossible de charger la fiche parcelle.'
  } finally {
    parcelTabLoading.value = false
  }
}

/** Clics délégués dans le contenu HTML de la fiche : lien catalogue, bouton « Réessayer ». */
function onFicheContentClick(event: MouseEvent): void {
  onFicheCatalogLinkClick(event)
  if (!isFicheRetryClick(event)) return
  const retry = ficheRetryParamsFromSelection(props.selection)
  if (!retry) return
  // Cerise déjà en place : relance seulement la requête fiche-info.
  void loadFicheForMapPoint({ ...retry, markerPlacedAtClick: true, skipLocationMarker: true })
}

function printParcelFiche(): void {
  if (!printModal) return
  printModal.open({
    hasParcelFiche: true,
    hasTerritoryFiche: false,
    hasLegends: false,
    hasAllLegends: false,
  })
}

function printTerritoryFiche(): void {
  if (!printModal) return
  printModal.open({
    hasTerritoryFiche: true,
    hasParcelFiche: false,
    hasLegends: false,
    hasAllLegends: false,
  })
}

function parcelFichePayloadFromSelection(
  selection: FicheInfoSelection | null,
): GpuParcelFichePayload | null {
  const raw = selection?.raw
  if (!raw || typeof raw !== 'object') return null
  const payload = raw._parcelFiche
  return isGpuParcelFichePayload(payload) ? payload : null
}

/** Parcelle superposée sans fiche (échec côté serveur) : pas de rechargement, message seul. */
function extraParcelError(extra: FicheInfoSelection): string | null {
  return parcelFichePayloadFromSelection(extra) ? null : 'Fiche indisponible pour cette parcelle.'
}

const emptyBodyHtml = computed(() => props.selection?.bodyHtml ?? emptyFicheBodyHtml(mapMode.modes))

const parcelPanelFootnotesHtml = computed(() => {
  void gpuClientConfigStatus.value
  // Le hash n’est pas réactif : la cerise est relue à chaque nouvelle fiche.
  const selection = props.selection
  return buildParcelFichePanelFootnotesHtml(envergoPoint(selection))
})

/** Point de la cerise (`mlon` / `mlat`), à défaut le point cliqué de la fiche. */
function envergoPoint(selection: FicheInfoSelection | null): { lon: number; lat: number } | null {
  const marker = readMapPermalinkMarker(getMapPermalinkParams())
  if (marker) return marker
  const raw = selection?.raw
  const lon = raw?.lon
  const lat = raw?.lat
  return typeof lon === 'number' && typeof lat === 'number' ? { lon, lat } : null
}
</script>

<template>
  <article
    ref="ficheRootEl"
    class="ec-fiche-info"
    :class="{ 'ec-fiche-info--territory': showTerritoryLayout }"
    @click="onFicheContentClick"
  >
    <p
      v-if="ficheSupplementError && !configLoading && !dataLoading && !isEmpty"
      class="ec-fiche-info__error ec-fiche-info__supplement-error"
      role="alert"
    >
      {{ ficheSupplementError }}
      <button
        type="button"
        class="fr-btn fr-btn--tertiary fr-btn--sm"
        title="Réessayer"
        aria-label="Réessayer"
        @click.stop="refreshFicheForCatalogVisibility"
      >
        <i class="ri-refresh-line" aria-hidden="true"></i>
      </button>
    </p>

    <div class="ec-fiche-info__stage">
      <Transition :name="modeSlideName" @after-enter="onModeSlideEnd">
        <SanitizedHtml
          v-if="configLoading || dataLoading"
          class="ec-fiche-info__body"
          :html="FICHE_LOADING_SPINNER_HTML"
          aria-live="polite"
          link-target-blank
        />

        <div v-else-if="isEmpty" class="ec-fiche-info__inner">
          <h2 class="ec-fiche-info__title">{{ DEFAULT_FICHE_EMPTY.title }}</h2>
          <SanitizedHtml class="ec-fiche-info__body" :html="emptyBodyHtml" link-target-blank />
        </div>

        <!-- Modes Parcelle et Coordonnées : même gabarit, un sous-panneau par mode (glissement) -->
        <div
          v-else-if="showParcelLayout"
          :key="parcelLayoutKind"
          class="ec-fiche-info__inner"
          :class="`ec-fiche-info__inner--${parcelLayoutKind}`"
        >
          <FicheParcelBlock
            :key="parcelPanelIdentityKey(selection)"
            :selection="selection"
            :id-suffix="parcelLayoutKind"
            :coordinates-mode="isCoordinatesMode"
            :loading="parcelTabLoading"
            :error="parcelTabError"
            :printable="Boolean(printModal)"
            @recenter="recenterOnParcel(selection)"
            @print="printParcelFiche"
            @show-references="cadastreReferencesShown = $event"
          >
            <template #lead>
              <template
                v-if="
                  isCoordinatesMode &&
                  !selection?.parcelMissingAtPoint &&
                  selection?.parcelSwitchLabel
                "
              >
                <button
                  v-if="canSwitchToParcel"
                  type="button"
                  class="ec-fiche-info__back-parcel fr-btn fr-btn--tertiary fr-btn--icon-left"
                  @click="activateParcelMode"
                >
                  <span class="ri-arrow-right-line" aria-hidden="true" />
                  Parcelle {{ parcelSwitchLabel }}
                </button>
                <p v-else class="ec-fiche-info__mode-switch-text">
                  Parcelle {{ parcelSwitchLabel }}
                </p>
              </template>
            </template>
            <template #intro>
              <p
                v-if="isCoordinatesMode && selection?.coordinatesLabel"
                class="ec-fiche-info__coordinates"
              >
                {{ selection.coordinatesLabel }}
              </p>

              <template v-if="selection?.territoryTitle">
                <button
                  v-if="canSwitchToTerritory"
                  type="button"
                  class="ec-fiche-info__territory-cta fr-btn fr-btn--primary"
                  @click="activateTerritoryMode"
                >
                  {{ territoryTitle }}
                  <span class="ri-arrow-right-line" aria-hidden="true" />
                </button>
                <p v-else class="ec-fiche-info__mode-switch-text">{{ territoryTitle }}</p>
              </template>
            </template>
          </FicheParcelBlock>
          <template v-if="!isCoordinatesMode">
            <FicheParcelBlock
              v-for="(extra, index) in selection?.extraParcels ?? []"
              :key="parcelPanelIdentityKey(extra)"
              :selection="extra"
              :id-suffix="`parcel-${index + 2}`"
              :error="extraParcelError(extra)"
              :printable="Boolean(printModal)"
              @recenter="recenterOnParcel(extra)"
              @print="printParcelFiche"
              @show-references="cadastreReferencesShown = $event"
            />
          </template>

          <div class="ec-fiche-info__parcel-footnotes">
            <SanitizedHtml
              class="ec-fiche-info__body"
              :html="parcelPanelFootnotesHtml"
              link-target-blank
            />
          </div>
        </div>

        <!-- Mode Territoire -->
        <div
          v-else-if="showTerritoryLayout"
          class="ec-fiche-info__inner ec-fiche-info__inner--territory"
        >
          <template v-if="selection?.parcelSwitchLabel || selection?.parcelLabel">
            <button
              v-if="canSwitchToParcel"
              type="button"
              class="ec-fiche-info__back-parcel fr-btn fr-btn--tertiary fr-btn--icon-left"
              @click="activateParcelMode"
            >
              <span class="ri-arrow-left-line" aria-hidden="true" />
              <template v-if="selection?.parcelMissingAtPoint">{{ parcelSwitchLabel }}</template>
              <template v-else>Parcelle {{ parcelSwitchLabel }}</template>
            </button>
            <p v-else class="ec-fiche-info__mode-switch-text">
              <template v-if="selection?.parcelMissingAtPoint">{{ parcelSwitchLabel }}</template>
              <template v-else>Parcelle {{ parcelSwitchLabel }}</template>
            </p>
          </template>

          <header class="ec-fiche-info__topbar">
            <div class="ec-fiche-info__mode-tags">
              <a
                href="#"
                class="fr-tag fr-tag--green-archipel ec-fiche-info__mode-tag-link"
                title="Recentrer sur le territoire"
                @click.prevent="recenterOnModeEmprise"
              >
                <span
                  class="ec-fiche-info__mode-tag-icon fr-icon fr-icon-france-fill"
                  aria-hidden="true"
                />
                Territoire
              </a>
            </div>
          </header>

          <div class="ec-fiche-info__territory-head">
            <h2 class="ec-fiche-info__title">{{ territoryTitle }}</h2>
            <button
              v-if="printModal"
              type="button"
              class="fr-btn fr-btn--secondary fr-btn--sm"
              title="Imprimer la fiche territoire"
              @click="printTerritoryFiche"
            >
              <span class="ri-printer-line" aria-hidden="true" />
              Imprimer
            </button>
          </div>

          <div v-if="documentTabs.length" class="fr-tabs ec-fiche-info__tabs">
            <ul class="fr-tabs__list" role="tablist" aria-label="Documents et procédures">
              <li v-for="tab in documentTabs" :key="tab.id" role="presentation">
                <button
                  :id="`ec-fiche-doc-tab-${tab.id}`"
                  type="button"
                  role="tab"
                  class="fr-tabs__tab"
                  :aria-selected="activeDocTab?.id === tab.id"
                  :aria-controls="`ec-fiche-doc-panel-${tab.id}`"
                  @click="selectDocTab(tab.id)"
                >
                  {{ tab.label }}
                </button>
              </li>
            </ul>
            <!-- Tous les panneaux rendus : carrousel DSFR (glissement entre onglets). -->
            <SanitizedHtml
              v-for="tab in documentTabs"
              :id="`ec-fiche-doc-panel-${tab.id}`"
              :key="tab.id"
              class="fr-tabs__panel ec-fiche-info__body ec-fiche-info__doc-panel"
              :class="{ 'fr-tabs__panel--selected': activeDocTab?.id === tab.id }"
              role="tabpanel"
              :aria-labelledby="`ec-fiche-doc-tab-${tab.id}`"
              :tabindex="activeDocTab?.id === tab.id ? 0 : -1"
              :html="tab.bodyHtml"
              link-target-blank
            />
          </div>
          <SanitizedHtml
            v-else
            class="ec-fiche-info__body"
            :html="emptyBodyHtml"
            link-target-blank
          />
        </div>

        <div v-else class="ec-fiche-info__inner">
          <h2 class="ec-fiche-info__title">{{ selection?.title }}</h2>
          <SanitizedHtml
            class="ec-fiche-info__body"
            :html="selection?.bodyHtml ?? ''"
            link-target-blank
          />
        </div>
      </Transition>
    </div>

    <Teleport to="body">
      <FicheCadastreReferencesModal
        :open="cadastreReferencesShown !== null"
        :references="cadastreReferencesShown"
        @close="cadastreReferencesShown = null"
      />
    </Teleport>
  </article>
</template>
