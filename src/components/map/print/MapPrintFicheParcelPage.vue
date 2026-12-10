<script setup lang="ts">
import { computed } from 'vue'
import SanitizedHtml from '@/components/common/SanitizedHtml.vue'
import type { CadastreReferences } from '@/lib/fiche/ficheCadastreReferences'
import { buildParcelFichePrintFootnotesHtml } from '@/lib/fiche/ficheParcelCallouts'
import '@gouvfr/dsfr/dist/component/callout/callout.min.css'
import '@/styles/fiche-info.css'
import '@/styles/map-print-supplement.css'

const parcelPrintFootnotesHtml = buildParcelFichePrintFootnotesHtml()

export type ParcelPrintEntry = {
  title: string
  infosHtml: string
  documentsHtml: string
  cadastreReferences: CadastreReferences | null
}

const props = defineProps<
  ParcelPrintEntry & {
    /** Parcelles superposées au point, imprimées à la suite de la première. */
    extraParcels?: ParcelPrintEntry[]
  }
>()

const parcels = computed((): ParcelPrintEntry[] => [
  {
    title: props.title,
    infosHtml: props.infosHtml,
    documentsHtml: props.documentsHtml,
    cadastreReferences: props.cadastreReferences,
  },
  ...(props.extraParcels ?? []),
])
</script>

<template>
  <article class="ec-print-supplement-page ec-print-fiche">
    <template v-for="(parcel, index) in parcels" :key="index">
      <h2 class="ec-print-fiche__title">{{ parcel.title }}</h2>
      <div class="ec-print-fiche__sections">
        <section
          v-if="parcel.cadastreReferences"
          class="ec-print-fiche__section ec-print-fiche__section--cadastre"
        >
          <h3 class="ec-print-fiche__section-title">Références cadastrales</h3>
          <p class="ec-print-fiche__cadastre-headline">{{ parcel.cadastreReferences.headline }}</p>
          <dl class="ec-print-fiche__cadastre-dl">
            <template v-for="row in parcel.cadastreReferences.rows" :key="row.label">
              <dt>{{ row.label }}</dt>
              <dd>{{ row.value }}</dd>
            </template>
          </dl>
        </section>
        <section v-if="parcel.infosHtml.trim()" class="ec-print-fiche__section">
          <h3 class="ec-print-fiche__section-title">Règles d’urbanisme</h3>
          <SanitizedHtml class="ec-fiche-info__body" :html="parcel.infosHtml" />
        </section>
        <section
          v-if="parcel.documentsHtml.trim()"
          class="ec-print-fiche__section ec-print-fiche__section--documents"
        >
          <h3 class="ec-print-fiche__section-title">Documents couvrant la parcelle</h3>
          <SanitizedHtml
            class="ec-fiche-info__body ec-fiche-info__body--parcel-documents"
            :html="parcel.documentsHtml"
          />
        </section>
      </div>
    </template>
    <div class="ec-print-fiche__sections">
      <section class="ec-print-fiche__section ec-print-fiche__section--footnotes">
        <SanitizedHtml class="ec-fiche-info__body" :html="parcelPrintFootnotesHtml" />
      </section>
    </div>
  </article>
</template>
