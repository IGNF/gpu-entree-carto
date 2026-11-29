<script setup lang="ts">
/**
 * Démo « Fiche info » : saisie d’un identifiant de document gpu-site. Le document est vérifié puis la page
 * rechargée avec `?documentId=` (affichage comme `/map/?documentId=` sur gpu-site).
 */
import { ref } from 'vue'
import {
  fetchDocumentForMap,
  normalizeDocumentId,
  readDocumentIdFromLocation,
  reloadWithDocumentId,
} from '@/lib/demo/demoDocument'
import { documentIsPreviewStatus } from '@/lib/fiche/ficheDocumentPresentation'
import type { StandardViewerDocument } from '@/lib/types'

const props = defineProps<{
  /** Document affiché sur la carte (chargé depuis l’adresse). */
  loaded?: StandardViewerDocument | null
  /** Erreur de chargement du document de l’adresse. */
  loadError?: string | null
}>()

// Prérempli depuis l’adresse : le document lui-même n’arrive qu’après le montage.
const value = ref(readDocumentIdFromLocation() ?? props.loaded?.id ?? '')
const error = ref<string | null>(null)
const loading = ref(false)

async function onSubmit(): Promise<void> {
  const id = normalizeDocumentId(value.value)
  if (!id) {
    error.value = 'Format attendu : 32 caractères hexadécimaux (0-9, a-f).'
    return
  }
  error.value = null
  loading.value = true
  try {
    if (!(await fetchDocumentForMap(id))) {
      error.value = 'Document introuvable.'
      return
    }
    reloadWithDocumentId(id)
  } catch {
    error.value = 'Recherche du document impossible, réessayez.'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <form class="ec-document-id-form" novalidate @submit.prevent="onSubmit">
    <div class="fr-input-group" :class="{ 'fr-input-group--error': error || loadError }">
      <label class="fr-label" for="ec-document-id-input">
        Identifiant de document
        <span class="fr-hint-text">Ex. 739310b51d368195603b444ff84431b3</span>
      </label>
      <div class="ec-document-id-form__row">
        <input
          id="ec-document-id-input"
          v-model="value"
          class="fr-input"
          :class="{ 'fr-input--error': error || loadError }"
          type="text"
          autocomplete="off"
          spellcheck="false"
          :aria-invalid="error || loadError ? 'true' : undefined"
          :aria-describedby="error || loadError ? 'ec-document-id-error' : undefined"
        />
        <button type="submit" class="fr-btn" :disabled="loading">Afficher</button>
        <button
          v-if="loaded"
          type="button"
          class="fr-btn fr-btn--secondary"
          @click="reloadWithDocumentId(null)"
        >
          Retirer le document
        </button>
      </div>
      <p v-if="error || loadError" id="ec-document-id-error" class="fr-error-text">
        {{ error ?? loadError }}
      </p>
      <p v-else-if="loaded" class="fr-text--sm fr-mt-1w fr-mb-0">
        Document affiché : <strong>{{ loaded.name ?? loaded.id }}</strong> ({{ loaded.type }})
        <span
          v-if="documentIsPreviewStatus(loaded.status)"
          class="fr-badge fr-badge--sm fr-badge--new fr-ml-1v"
          >Prévisualisation</span
        >
        <span
          v-else-if="loaded.status === 'document.production'"
          class="fr-badge fr-badge--sm fr-badge--success fr-ml-1v"
          >Production</span
        >
      </p>
    </div>
  </form>
</template>

<style scoped>
.ec-document-id-form__row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  align-items: flex-end;
  max-width: 48rem;
}

.ec-document-id-form__row .fr-input {
  flex: 1 1 18rem;
}
</style>
