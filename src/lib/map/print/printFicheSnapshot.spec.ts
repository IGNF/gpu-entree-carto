import { describe, expect, it } from 'vitest'
import { MAP_MODE_PARCEL, MAP_MODE_TERRITORY } from '@/lib/map/mapMode'
import {
  buildParcelDocumentsPrintHtml,
  isParcelFichePrintReady,
  isTerritoryFichePrintReady,
  normalizeFicheSelectionForPrint,
  sanitizeTerritoryTabHtmlForPrint,
} from '@/lib/map/print/printFicheSnapshot'
import type { FicheInfoSelection } from '@/composables/tabPanels'

describe('printFicheSnapshot', () => {
  it('active la fiche parcelle depuis une sélection territoire avec JSON combiné', () => {
    const territoryPanel: FicheInfoSelection = {
      title: 'Commune',
      mapMode: MAP_MODE_TERRITORY,
      documentTabs: [{ id: 'du', label: 'DU', bodyHtml: '<p>Doc</p>' }],
      raw: {
        lon: 1.4,
        lat: 43.6,
        grid: { insee: '31526', label: 'La Salvetat-Saint-Gilles' },
        parcel: { section: 'AO', numero: '0015' },
      },
    }
    expect(isTerritoryFichePrintReady(territoryPanel)).toBe(true)
    expect(isParcelFichePrintReady(territoryPanel)).toBe(true)
    const parcel = normalizeFicheSelectionForPrint(territoryPanel, MAP_MODE_PARCEL)
    expect(parcel?.mapMode).toBe(MAP_MODE_PARCEL)
    expect(parcel?.cadastreReferences).toBeTruthy()
  })

  it('retire les liens fiche juridique SUP pour l’impression territoire', () => {
    const html = sanitizeTerritoryTabHtmlForPrint(
      '<p class="ec-fiche-info__sup-legal-link"><a href="https://example.com/sup">Lien vers la fiche juridique de la SUP (AC1)</a></p><div class="ec-fiche-info__tile-list">x</div>',
    )
    expect(html).not.toContain('ec-fiche-info__sup-legal-link')
    expect(html).not.toContain('fiche juridique')
    expect(html).toContain('ec-fiche-info__tile-list')
  })

  it('retire les liens fiche juridique SUP de l’impression fiche parcelle', () => {
    const selection: FicheInfoSelection = {
      title: 'AK 0432',
      parcelDocumentsHtml:
        '<p class="ec-fiche-info__sup-legal-link"><a href="https://example.com/sup">Lien vers la fiche juridique de la SUP (AC1)</a></p><div class="ec-fiche-info__tile">x</div>',
    }
    const html = buildParcelDocumentsPrintHtml(selection)
    expect(html).not.toContain('fiche juridique')
    expect(html).toContain('ec-fiche-info__tile')
  })

  it('active la fiche territoire depuis une sélection parcelle avec JSON combiné', () => {
    const parcelPanel: FicheInfoSelection = {
      title: 'AO 0015',
      mapMode: MAP_MODE_PARCEL,
      parcelLabel: 'AO 0015',
      cadastreReferences: {
        headline: '31526000AO0015',
        rows: [{ label: 'Commune', value: 'La Salvetat-Saint-Gilles' }],
      },
      parcelInfosHtml: '<p>Infos</p>',
      raw: {
        lon: 1.4,
        lat: 43.6,
        grid: { insee: '31526', label: 'La Salvetat-Saint-Gilles' },
        parcel: { section: 'AO', numero: '0015' },
      },
    }
    expect(isParcelFichePrintReady(parcelPanel)).toBe(true)
    expect(isTerritoryFichePrintReady(parcelPanel)).toBe(true)
    const territory = normalizeFicheSelectionForPrint(parcelPanel, MAP_MODE_TERRITORY)
    expect(territory?.mapMode).toBe(MAP_MODE_TERRITORY)
    expect(isTerritoryFichePrintReady(territory)).toBe(true)
  })
})

describe('fiche territoire : texte par défaut « aucune sélection »', () => {
  it('n’active pas l’impression territoire tant qu’aucune fiche n’est récupérée', async () => {
    const { DEFAULT_FICHE_EMPTY } = await import('@/composables/tabPanels')
    expect(isTerritoryFichePrintReady(DEFAULT_FICHE_EMPTY)).toBe(false)
    expect(
      isTerritoryFichePrintReady({ ...DEFAULT_FICHE_EMPTY, title: 'Saint-Pere (89364)' }),
    ).toBe(false)
  })
})
