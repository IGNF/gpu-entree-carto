<script setup lang="ts">
/** Modale « Paramètres d’affichage » DSFR (identique à gpu-site) : le DSFR JS gère thème et localStorage. */
</script>

<template>
  <dialog
    id="fr-theme-modal"
    class="fr-modal"
    aria-modal="true"
    aria-labelledby="fr-theme-modal-title"
  >
    <div class="fr-container fr-container--fluid fr-container-md">
      <div class="fr-grid-row fr-grid-row--center">
        <div class="fr-col-12 fr-col-md-6 fr-col-lg-4">
          <div class="fr-modal__body">
            <div class="fr-modal__header">
              <button
                type="button"
                class="fr-btn--close fr-btn"
                aria-controls="fr-theme-modal"
                title="Fermer"
              >
                Fermer
              </button>
            </div>
            <div class="fr-modal__content">
              <h2 id="fr-theme-modal-title" class="fr-modal__title">
                <span class="fr-icon-theme-fill fr-icon--lg" aria-hidden="true"></span>
                Paramètres d’affichage
              </h2>
              <div class="fr-display">
                <fieldset
                  id="fr-fieldset-theme"
                  class="fr-fieldset"
                  aria-labelledby="fr-fieldset-theme-legend fr-fieldset-theme-messages"
                  role="group"
                >
                  <legend
                    id="fr-fieldset-theme-legend"
                    class="fr-fieldset__legend fr-fieldset__legend--regular"
                  >
                    Choisissez un thème pour personnaliser l’apparence de la démo.
                  </legend>
                  <div class="fr-fieldset__element">
                    <div class="fr-radio-group">
                      <input
                        id="fr-radios-theme-light"
                        type="radio"
                        name="fr-radios-theme"
                        value="light"
                      />
                      <label class="fr-label" for="fr-radios-theme-light">
                        Thème clair
                        <span class="fr-hint-text">Utilise un thème de couleur claire.</span>
                      </label>
                    </div>
                  </div>
                  <div class="fr-fieldset__element">
                    <div class="fr-radio-group">
                      <input
                        id="fr-radios-theme-dark"
                        type="radio"
                        name="fr-radios-theme"
                        value="dark"
                      />
                      <label class="fr-label" for="fr-radios-theme-dark">
                        Thème sombre
                        <span class="fr-hint-text">Utilise un thème de couleur sombre.</span>
                      </label>
                    </div>
                  </div>
                  <div class="fr-fieldset__element">
                    <div class="fr-radio-group">
                      <input
                        id="fr-radios-theme-system"
                        type="radio"
                        name="fr-radios-theme"
                        value="system"
                      />
                      <label class="fr-label" for="fr-radios-theme-system">
                        Thème système
                        <span class="fr-hint-text"
                          >Utilise les paramètres système actifs sur cet appareil.</span
                        >
                      </label>
                    </div>
                  </div>
                  <div class="fr-fieldset__footer">
                    <div
                      id="fr-fieldset-theme-messages"
                      class="fr-messages-group"
                      aria-live="assertive"
                    ></div>
                  </div>
                </fieldset>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </dialog>
</template>
