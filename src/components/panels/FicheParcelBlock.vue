<script setup lang="ts">
/**
 * Bloc d’une parcelle dans la fiche info (modes Parcelle / Coordonnées) : tag, bouton références
 * cadastrales, titre, onglets Infos / Documents. Répété pour chaque parcelle superposée au point.
 */
import { computed, inject, nextTick, ref, shallowRef, watch, type ShallowRef } from 'vue'
import type Map from 'ol/Map'
import SanitizedHtml from '@/components/common/SanitizedHtml.vue'
import type { FicheInfoSelection } from '@/composables/tabPanels'
import type { CadastreReferences } from '@/lib/fiche/ficheCadastreReferences'
import { useMapLegendZoom } from '@/composables/useMapLegendZoom'
import { FICHE_LOADING_SPINNER_HTML } from '@/lib/fiche/ficheInfoHtml'
import { ficheCatalogVisibilityRevision } from '@/lib/fiche/ficheCatalogVisibilityFilter'
import { isGpuFicheInfoPayload } from '@/lib/fiche/ficheInfoFromGpuApi'
import {
  buildParcelDocumentsHtmlFromFiche,
  buildParcelInfosHtmlFromFiche,
  isGpuParcelFichePayload,
  type GpuParcelFichePayload,
} from '@/lib/fiche/parcelFicheFromGpuApi'
import { POINT_NO_RULE_HTML } from '@/lib/fiche/ficheNoDataMessages'
import { discloseDsfrTabPanel } from '@/lib/dsfrTabs'

const props = defineProps<{
  selection: FicheInfoSelection | null
  /** Suffixe des identifiants d’onglets (unique par bloc). */
  idSuffix: string
  coordinatesMode?: boolean
  loading?: boolean
  error?: string | null
  printable?: boolean
}>()

const emit = defineEmits<{
  recenter: []
  print: []
  'show-references': [references: CadastreReferences]
}>()

const mapRef = inject<ShallowRef<Map | null>>('olMap', shallowRef(null))
const { legendZoom } = useMapLegendZoom(mapRef)

const activeTab = ref<'infos' | 'documents'>('infos')
const blockEl = ref<HTMLElement | null>(null)

const title = computed(() =>
  props.coordinatesMode
    ? 'Coordonnées'
    : (props.selection?.parcelLabel ?? props.selection?.title ?? 'Parcelle'),
)

function parcelFichePayload(selection: FicheInfoSelection | null): GpuParcelFichePayload | null {
  const raw = selection?.raw
  if (!raw || typeof raw !== 'object') return null
  const payload = raw._parcelFiche
  return isGpuParcelFichePayload(payload) ? payload : null
}

const payload = computed(() => parcelFichePayload(props.selection))
const ficheApi = computed(() => {
  const raw = props.selection?.raw
  return raw && typeof raw === 'object' && isGpuFicheInfoPayload(raw) ? raw : null
})

const detailReady = computed(() => {
  if (payload.value) return true
  const s = props.selection
  return Boolean(s?.parcelInfosHtml?.trim() && s?.parcelDocumentsHtml?.trim())
})

/** Pictos scaleDependant recalculés au zoom (données `_parcelFiche`, pas le HTML figé en cache). */
const infosHtml = computed((): string => {
  void ficheCatalogVisibilityRevision.value
  if (!detailReady.value) return ''
  if (payload.value) {
    return buildParcelInfosHtmlFromFiche(
      payload.value,
      legendZoom.value,
      ficheApi.value,
      props.coordinatesMode ? POINT_NO_RULE_HTML : undefined,
    )
  }
  return props.selection?.parcelInfosHtml ?? '<p>Aucune information.</p>'
})

const documentsHtml = computed((): string => {
  void ficheCatalogVisibilityRevision.value
  if (!detailReady.value) return ''
  if (payload.value) return buildParcelDocumentsHtmlFromFiche(payload.value, ficheApi.value)
  return props.selection?.parcelDocumentsHtml ?? ''
})

/** Onglet « Documents » masqué une fois le détail chargé s’il n’y a aucun document. */
const showDocumentsTab = computed(() => !detailReady.value || Boolean(documentsHtml.value.trim()))
watch(showDocumentsTab, (visible) => {
  if (!visible && activeTab.value === 'documents') activeTab.value = 'infos'
})

/** Onglets choisis par Vue, animés par le JS DSFR : réaligne DSFR sur le panneau sélectionné. */
function syncDsfrTabs(): void {
  for (const panel of blockEl.value?.querySelectorAll('.fr-tabs__panel--selected') ?? []) {
    discloseDsfrTabPanel(panel)
  }
}
watch(activeTab, async () => {
  await nextTick()
  syncDsfrTabs()
  requestAnimationFrame(syncDsfrTabs)
})
</script>

<template>
  <div ref="blockEl" class="ec-fiche-info__parcel-block">
    <slot name="lead" />
    <header class="ec-fiche-info__topbar">
      <div class="ec-fiche-info__mode-tags">
        <a
          v-if="coordinatesMode"
          href="#"
          class="fr-tag fr-tag--blue-cumulus ec-fiche-info__mode-tag-link"
          title="Recentrer sur le point"
          @click.prevent="emit('recenter')"
        >
          <span
            class="ec-fiche-info__mode-tag-icon fr-icon fr-icon-map-pin-2-line"
            aria-hidden="true"
          />
          Coordonnées
        </a>
        <a
          v-else
          href="#"
          class="fr-tag fr-tag--purple-glycine ec-fiche-info__mode-tag-link"
          title="Recentrer sur la parcelle"
          @click.prevent="emit('recenter')"
        >
          <span class="ec-fiche-info__mode-tag-icon ec-icon-parcelle" aria-hidden="true" />
          Parcelle
        </a>
      </div>
      <button
        v-if="selection?.cadastreReferences"
        type="button"
        class="ec-fiche-info__info-btn fr-btn fr-btn--tertiary fr-btn--icon-left"
        :title="`Références cadastrales — ${title}`"
        @click="emit('show-references', selection.cadastreReferences)"
      >
        <span class="ri-information-line" aria-hidden="true" />
        <span class="visually-hidden">Références cadastrales — {{ title }}</span>
      </button>
    </header>

    <h2 class="ec-fiche-info__title">{{ title }}</h2>
    <slot name="intro" />

    <div class="fr-tabs ec-fiche-info__tabs">
      <ul class="fr-tabs__list" role="tablist" :aria-label="`Fiche parcelle ${title}`">
        <li role="presentation">
          <button
            :id="`ec-fiche-${idSuffix}-tab-infos`"
            type="button"
            role="tab"
            class="fr-tabs__tab"
            :aria-selected="activeTab === 'infos'"
            :aria-controls="`ec-fiche-${idSuffix}-panel-infos`"
            @click="activeTab = 'infos'"
          >
            Infos
          </button>
        </li>
        <li v-if="showDocumentsTab" role="presentation">
          <button
            :id="`ec-fiche-${idSuffix}-tab-documents`"
            type="button"
            role="tab"
            class="fr-tabs__tab"
            :aria-selected="activeTab === 'documents'"
            :aria-controls="`ec-fiche-${idSuffix}-panel-documents`"
            @click="activeTab = 'documents'"
          >
            Documents
          </button>
        </li>
      </ul>

      <div
        :id="`ec-fiche-${idSuffix}-panel-infos`"
        class="fr-tabs__panel ec-fiche-info__parcel-panel"
        :class="{ 'fr-tabs__panel--selected': activeTab === 'infos' }"
        role="tabpanel"
        :aria-labelledby="`ec-fiche-${idSuffix}-tab-infos`"
        :tabindex="activeTab === 'infos' ? 0 : -1"
      >
        <div
          v-if="(loading || !detailReady) && activeTab === 'infos'"
          class="ec-fiche-info__load-wrap"
        >
          <SanitizedHtml
            v-if="loading"
            class="ec-fiche-info__body"
            :html="FICHE_LOADING_SPINNER_HTML"
            link-target-blank
          />
          <SanitizedHtml
            v-else-if="selection?.parcelInfosHtml"
            class="ec-fiche-info__body"
            :html="selection.parcelInfosHtml"
            link-target-blank
          />
          <p v-if="error" class="ec-fiche-info__error">{{ error }}</p>
        </div>
        <template v-else-if="detailReady">
          <div class="ec-fiche-info__infos-toolbar">
            <h3 class="ec-fiche-info__section-title">Règles d’urbanisme</h3>
            <button
              v-if="printable"
              type="button"
              class="fr-btn fr-btn--secondary fr-btn--sm"
              :disabled="!payload"
              title="Imprimer la fiche parcelle"
              @click="emit('print')"
            >
              <span class="ri-printer-line" aria-hidden="true" />
              Imprimer
            </button>
          </div>
          <SanitizedHtml class="ec-fiche-info__body" :html="infosHtml" link-target-blank />
        </template>
      </div>

      <div
        :id="`ec-fiche-${idSuffix}-panel-documents`"
        class="fr-tabs__panel ec-fiche-info__parcel-panel"
        :class="{ 'fr-tabs__panel--selected': activeTab === 'documents' }"
        role="tabpanel"
        :aria-labelledby="`ec-fiche-${idSuffix}-tab-documents`"
        :tabindex="activeTab === 'documents' ? 0 : -1"
      >
        <div
          v-if="(loading || !detailReady) && activeTab === 'documents'"
          class="ec-fiche-info__load-wrap"
        >
          <SanitizedHtml
            v-if="loading"
            class="ec-fiche-info__body"
            :html="FICHE_LOADING_SPINNER_HTML"
            link-target-blank
          />
          <SanitizedHtml
            v-else-if="documentsHtml"
            class="ec-fiche-info__body"
            :html="documentsHtml"
            link-target-blank
          />
          <p v-if="error" class="ec-fiche-info__error">{{ error }}</p>
        </div>
        <SanitizedHtml
          v-else
          class="ec-fiche-info__body ec-fiche-info__body--parcel-documents"
          :html="documentsHtml || '<p>Aucun document.</p>'"
          link-target-blank
        />
      </div>
    </div>
  </div>
</template>
