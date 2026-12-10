<script setup lang="ts">
/**
 * En-tête démo façon gpu-site : logo RF + service + nav Accueil / Carte (menu DSFR rétractable en mobile).
 * Hors accueil : pas de logo ni de titre, seulement la barre de navigation (bouton « Menu » en mobile).
 */
import { computed } from 'vue'
import { useRoute } from 'vue-router'

const DEMO_HEADER_MENU_BUTTON_ID = 'ec-demo-button-header'
const DEMO_HEADER_MODAL_ID = 'ec-demo-modal-header'
const THEME_MODAL_ID = 'fr-theme-modal'

const route = useRoute()

const links = [
  { name: 'home', to: '/', label: 'Accueil' },
  { name: 'map', to: '/map', label: 'Carte' },
  { name: 'geometry-editor', to: '/geometry-editor', label: 'Géométries' },
  { name: 'sketch', to: '/sketch', label: 'Croquis' },
  { name: 'fiche-info', to: '/fiche-info', label: 'Fiche info' },
] as const

/** Logo et titre seulement sur l’accueil : les autres démos gardent la hauteur pour la carte. */
const isHome = computed(() => route.name === 'home')

const isActive = computed(() => (name: string) => {
  return route.name === name
})
</script>

<template>
  <header role="banner" class="fr-header ec-demo-header">
    <div v-if="isHome" class="fr-header__body">
      <div class="fr-container">
        <div class="fr-header__body-row">
          <div class="fr-header__brand fr-enlarge-link">
            <div class="fr-header__brand-top">
              <div class="fr-header__logo">
                <p class="fr-logo">République<br />Française</p>
              </div>
              <div class="fr-header__navbar">
                <button
                  :id="DEMO_HEADER_MENU_BUTTON_ID"
                  type="button"
                  class="fr-btn--menu fr-btn"
                  data-fr-opened="false"
                  :aria-controls="DEMO_HEADER_MODAL_ID"
                  aria-haspopup="menu"
                  title="Menu"
                >
                  Menu
                </button>
              </div>
            </div>
            <div class="fr-header__service">
              <RouterLink to="/" title="Accueil - entree-carto">
                <p class="fr-header__service-title">entree-carto</p>
              </RouterLink>
              <p class="fr-header__service-tagline">Démonstration — refonte GPU / DSFR</p>
            </div>
          </div>
        </div>
      </div>
    </div>
    <!-- Hors accueil : DSFR masque `fr-header__navbar` à partir de 62em (barre de navigation seule). -->
    <div v-else class="fr-container">
      <div class="fr-header__navbar">
        <button
          :id="DEMO_HEADER_MENU_BUTTON_ID"
          type="button"
          class="fr-btn--menu fr-btn"
          data-fr-opened="false"
          :aria-controls="DEMO_HEADER_MODAL_ID"
          aria-haspopup="menu"
          title="Menu"
        >
          Menu
        </button>
      </div>
    </div>
    <div
      :id="DEMO_HEADER_MODAL_ID"
      class="fr-header__menu fr-modal"
      :aria-labelledby="DEMO_HEADER_MENU_BUTTON_ID"
      aria-modal="true"
    >
      <div class="fr-container">
        <button
          type="button"
          class="fr-btn--close fr-btn"
          :aria-controls="DEMO_HEADER_MODAL_ID"
          title="Fermer"
        >
          Fermer
        </button>
        <div class="fr-header__menu-links">
          <button
            type="button"
            class="fr-btn fr-icon-theme-fill fr-btn--icon-left"
            :aria-controls="THEME_MODAL_ID"
            data-fr-opened="false"
          >
            Paramètres d’affichage
          </button>
        </div>
        <nav id="ec-demo-navigation" class="fr-nav" role="navigation" aria-label="Menu principal">
          <ul class="fr-nav__list">
            <li v-for="link in links" :key="link.name" class="fr-nav__item">
              <RouterLink
                class="fr-nav__link"
                :to="link.to"
                :aria-current="isActive(link.name) ? 'page' : undefined"
              >
                {{ link.label }}
              </RouterLink>
            </li>
          </ul>
        </nav>
        <!-- Ordinateur : bouton icône tout à droite de la barre de navigation. -->
        <button
          type="button"
          class="fr-btn fr-btn--tertiary-no-outline fr-icon-theme-fill ec-demo-header__theme"
          :aria-controls="THEME_MODAL_ID"
          data-fr-opened="false"
          title="Paramètres d’affichage"
        >
          Paramètres d’affichage
        </button>
      </div>
    </div>
  </header>
</template>

<style scoped>
.ec-demo-header {
  flex-shrink: 0;
}

.ec-demo-header__theme {
  display: none;
}

@media (min-width: 62em) {
  .ec-demo-header__theme {
    display: inline-flex;
    position: fixed;
    top: 0.5rem;
    right: 0.75rem;
    z-index: 10000;
  }
}
</style>
