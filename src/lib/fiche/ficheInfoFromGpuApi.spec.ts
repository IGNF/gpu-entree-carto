import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { MAP_MODE_COORDINATES, MAP_MODE_PARCEL, MAP_MODE_TERRITORY } from '@/lib/map/mapMode'
import { setFicheCatalogFamilyVisibility } from '@/lib/fiche/ficheCatalogVisibilityFilter'
import { ficheSelectionFromGpuApi, isGpuFicheInfoPayload } from '@/lib/fiche/ficheInfoFromGpuApi'
import { escapeHtml } from '@/lib/fiche/ficheInfoHtml'

const samplePayload = {
  parcel: {
    section: 'AK',
    numero: '0432',
    nom_com: 'Deuil-la-Barre',
    code_insee: '95197',
    contenance: 11663,
    idu: '95197000AK0432',
  },
  grid: { name: 'DEUIL-LA-BARRE', insee: '95197' },
  dus: {
    DU_95197: {
      features: [
        {
          typezone: 'U',
          libelle: 'UM',
          libelong: 'Zone urbaine pavillonnaire',
          urlfic: 'https://example.com/plu.pdf',
        },
      ],
      documents: [
        {
          title: "Plan Local d'Urbanisme (PLU) de la commune de DEUIL-LA-BARRE",
          type: 'PLU',
          status: 'document.production',
          originalName: '95197_PLU_20200121',
          typeproc_title: 'Elaboration',
        },
      ],
    },
  },
  sups: {
    SUP_X: {
      features: [{ libelle: 'Servitude test' }],
      documents: [{ title: 'SUP AC1', status: 'document.production', name: 'SUP_X' }],
    },
  },
  scots: [],
  psmvs: {},
  proceduresByDocument: {
    '95197_PLU_20200121': [
      {
        inProgress: true,
        procedureType: { title: 'Révision' },
        documentName: '95197_PLU_20200121',
      },
    ],
  },
}

describe('isGpuFicheInfoPayload', () => {
  it('reconnaît la réponse gpu-site', () => {
    expect(isGpuFicheInfoPayload(samplePayload)).toBe(true)
    expect(isGpuFicheInfoPayload({ title: 'x', bodyHtml: 'y' })).toBe(false)
  })

  it('accepte une réponse partielle (ex. activeFamilies=sup)', () => {
    expect(isGpuFicheInfoPayload({ sups: { PARTITION_SUP: { documents: [] } } })).toBe(true)
  })
})

describe('ficheSelectionFromGpuApi', () => {
  beforeEach(() => {
    setFicheCatalogFamilyVisibility(null)
  })

  afterEach(() => {
    setFicheCatalogFamilyVisibility(null)
  })

  it('mode territoire : commune + onglets DU, SUP et procédures', () => {
    const sel = ficheSelectionFromGpuApi(samplePayload, MAP_MODE_TERRITORY, 2.33, 48.96)
    expect(sel.title).toBe('Deuil-la-Barre (95197)')
    expect(sel.territoryTitle).toBe('Deuil-la-Barre (95197)')
    expect(sel.documentTabs?.map((t) => t.id)).toEqual(['du', 'sup', 'procedures'])
    expect(sel.documentTabs?.[0]?.label).toBe('Documents')
    expect(sel.documentTabs?.[0]?.bodyHtml).toContain('Plan Local')
    expect(sel.documentTabs?.[0]?.bodyHtml).toContain(
      escapeHtml("Procédure d'elaboration approuvée le 21/01/2020"),
    )
    expect(sel.documentTabs?.[1]?.bodyHtml).toContain('SUP AC1')
  })

  it('mode territoire : onglet Procédures sans procédures SCOT si SCoT masqué au catalogue', () => {
    const payload = {
      ...samplePayload,
      proceduresByDocument: {
        ...samplePayload.proceduresByDocument,
        '200051183_SCOT_20251010': [
          {
            inProgress: true,
            procedureType: { title: 'Élaboration' },
            documentName: '200051183_SCOT_20251010',
          },
        ],
      },
    }
    setFicheCatalogFamilyVisibility({
      du: true,
      psmv: true,
      sup: true,
      scot: false,
      mec: true,
    })
    const sel = ficheSelectionFromGpuApi(payload, MAP_MODE_TERRITORY, 2.33, 48.96)
    const procTab = sel.documentTabs?.find((t) => t.id === 'procedures')
    expect(procTab).toBeDefined()
    expect(procTab?.bodyHtml).toContain('de révision')
    expect(procTab?.bodyHtml).not.toContain('Élaboration')
    expect(procTab?.bodyHtml).not.toContain("d'élaboration")
  })

  it('mode territoire : onglet Procédures présent avec une procédure approuvée (non en cours)', () => {
    const payload = {
      ...samplePayload,
      proceduresByDocument: {
        '95197_PLU_20200121': [
          {
            id: '96',
            inProgress: false,
            approbationDate: '20/04/2023',
            procedureType: { title: 'Modification n°1', name: 'M', standardised: true, number: 1 },
            documentName: '95197_PLU_20200121',
          },
        ],
      },
    }
    const sel = ficheSelectionFromGpuApi(payload, MAP_MODE_TERRITORY, 2.33, 48.96)
    const procTab = sel.documentTabs?.find((t) => t.id === 'procedures')
    expect(procTab).toBeDefined()
    expect(procTab?.bodyHtml).toContain('Procédure de modification (M) n°1 concernant')
    expect(procTab?.bodyHtml).toContain('Validée le 20 avril 2023.')
  })

  it('mode territoire : badge NON EXÉCUTOIRE sur la tuile d’une procédure non exécutoire', () => {
    const payload = {
      ...samplePayload,
      proceduresByDocument: {
        '95197_PLU_20200121': [
          {
            id: '1',
            inProgress: false,
            approbationDate: '01/01/2020',
            documentNotEnforceable: true,
          },
          {
            id: '2',
            inProgress: false,
            approbationDate: '01/01/2019',
            documentNotEnforceable: false,
          },
        ],
      },
    }
    const sel = ficheSelectionFromGpuApi(payload, MAP_MODE_TERRITORY, 2.33, 48.96)
    const html = sel.documentTabs?.find((t) => t.id === 'procedures')?.bodyHtml ?? ''
    expect(html.match(/NON EXÉCUTOIRE/g)).toHaveLength(1)
  })

  it('mode territoire : encart non exécutoire seulement sur l’onglet document concerné', () => {
    const payload = {
      ...samplePayload,
      dus: {
        DU_95197: {
          ...samplePayload.dus.DU_95197,
          documents: [
            {
              ...samplePayload.dus.DU_95197.documents[0],
              effectiveStatus: 'NON_EXECUTOIRE',
            },
          ],
        },
      },
      sups: {
        SUP_X: {
          features: [{ libelle: 'Servitude test' }],
          documents: [
            {
              title: 'SUP AC1',
              status: 'document.production',
              name: 'SUP_X',
              effectiveStatus: 'EXECUTOIRE',
            },
          ],
        },
      },
    }
    const sel = ficheSelectionFromGpuApi(payload, MAP_MODE_TERRITORY, 2.33, 48.96)
    const callout = 'Certains documents ne sont pas exécutoires'
    expect(sel.documentTabs?.[0]?.bodyHtml).toContain(callout)
    expect(sel.documentTabs?.[1]?.bodyHtml).not.toContain(callout)
    expect(sel.documentTabs?.[2]?.bodyHtml).not.toContain(callout)
  })

  it('mode parcelle : en-tête parcelle, documents depuis partitions si pas de parcelFiche', () => {
    const sel = ficheSelectionFromGpuApi(samplePayload, MAP_MODE_PARCEL, 2.33, 48.96)
    expect(sel.title).toBe('AK 0432')
    expect(sel.parcelLabel).toBe('AK 0432')
    expect(sel.cadastreReferences?.headline).toContain('AK')
    expect(sel.parcelInfosHtml).toBeUndefined()
    expect(sel.parcelDocumentsHtml).toContain('fr-tile')
    expect(sel.documentTabs).toBeUndefined()
  })

  it('mode parcelle : parcelles superposées au point à la suite de la première', () => {
    const other = {
      id: '95_197_000_000_AK_0433',
      section: 'AK',
      numero: '0433',
      nom_com: 'Deuil-la-Barre',
      code_insee: '95197',
      geometry: { type: 'Point', coordinates: [2.33, 48.96] },
      parcelFiche: { features: [] },
    }
    const data = { ...samplePayload, otherParcels: [other] }
    const sel = ficheSelectionFromGpuApi(data, MAP_MODE_PARCEL, 2.33, 48.96)
    expect(sel.parcelLabel).toBe('AK 0432')
    expect(sel.extraParcels?.map((p) => p.parcelLabel)).toEqual(['AK 0433'])
    expect(sel.parcelSwitchLabel).toBe('AK 0432 / AK 0433')
    expect(ficheSelectionFromGpuApi(data, MAP_MODE_TERRITORY, 2.33, 48.96).parcelSwitchLabel).toBe(
      'AK 0432 / AK 0433',
    )
    expect(sel.extraParcels?.[0]?.cadastreReferences?.headline).toContain('0433')
    expect(sel.extraParcels?.[0]?.raw?._parcelFiche).toEqual({ features: [] })
    expect(
      ficheSelectionFromGpuApi(data, MAP_MODE_TERRITORY, 2.33, 48.96).extraParcels,
    ).toBeUndefined()
  })

  it('mode parcelle : Infos WFS masquées sans DU en production, affichées sinon', () => {
    const sansBdd = ficheSelectionFromGpuApi(
      {
        ...samplePayload,
        dus: { DU_95197: { documents: [] } },
        parcelFiche: {
          features: [
            {
              id: 'zone_urba.1',
              properties: {
                typezone: 'U',
                libelle: 'UM',
                libelong: 'Zone pavillonnaire',
                partition: 'DU_95197',
              },
            },
          ],
        },
      },
      MAP_MODE_PARCEL,
      2.33,
      48.96,
    )
    expect(sansBdd.parcelInfosHtml).toContain('Pas de règle d’urbanisme trouvé')
    const avecBdd = ficheSelectionFromGpuApi(
      {
        ...samplePayload,
        dus: {
          DU_95197: {
            documents: [
              {
                id: 'a'.repeat(32),
                name: 'DU_95197',
                title: 'PLU test',
                status: 'document.production',
                originalName: '95197_PLU_20200121',
              },
            ],
          },
        },
        parcelFiche: {
          features: [
            {
              id: 'zone_urba.1',
              properties: {
                typezone: 'U',
                libelle: 'UM',
                libelong: 'Zone pavillonnaire',
                partition: 'DU_95197',
              },
            },
          ],
        },
      },
      MAP_MODE_PARCEL,
      2.33,
      48.96,
    )
    expect(avecBdd.parcelInfosHtml).toContain('Zonage(s)')
    expect(avecBdd.parcelInfosHtml).toContain('Zone pavillonnaire')
    expect(avecBdd.raw?._parcelFiche).toBeTruthy()
  })
})

describe('fiche territoire sans parcelle au point', () => {
  afterEach(() => setFicheCatalogFamilyVisibility(null))

  it('affiche le SCoT de la commune (pas de filtre par la fiche parcelle absente)', () => {
    setFicheCatalogFamilyVisibility(null)
    const payload = {
      parcel: null,
      grid: { name: 'EGUILLES', insee: '13032', is_rnu: false },
      dus: [],
      psmvs: [],
      sups: [],
      scots: {
        scot_200054807: {
          documents: [
            {
              id: '160033dee4d62bdc5485ba6b5ace47c9',
              title: 'Schéma de Cohérence Territorial (SCoT) METROPOLE AIX-MARSEILLE-PROVENCE',
              name: 'scot_200054807',
              type: 'SCoT',
              status: 'document.production',
            },
          ],
        },
      },
    }
    const sel = ficheSelectionFromGpuApi(payload, MAP_MODE_TERRITORY, 5.3387, 43.5682)
    expect(sel.documentTabs?.map((t) => t.label).join(' ')).toMatch(/SCoT/)
    expect(sel.documentTabs?.find((t) => /SCoT/.test(t.label))?.bodyHtml).toContain(
      'METROPOLE AIX-MARSEILLE-PROVENCE',
    )
  })
})

describe('fiche territoire sans parcelle : SCoT hors base (données carte)', () => {
  afterEach(() => setFicheCatalogFamilyVisibility(null))

  const payload = (title: string, approved: boolean) => ({
    parcel: null,
    grid: { name: 'COMMUNE', insee: '76000', is_rnu: false },
    dus: [],
    psmvs: [],
    sups: [],
    scots: {
      scot_200049591: {
        documents: [],
        features: [
          { partition: 'scot_200049591', name: 'scot_200049591', title, gpu_id: '', approved },
        ],
      },
    },
  })

  it('SCoT arrêté : tuile avec badge « ARRÊTÉ »', () => {
    const sel = ficheSelectionFromGpuApi(
      payload('SCOT DU PAYS DE BRAY', false),
      MAP_MODE_TERRITORY,
      1.44,
      49.47,
    )
    const body = sel.documentTabs?.find((t) => /SCoT/.test(t.label))?.bodyHtml ?? ''
    expect(body).toContain('ARRÊTÉ')
    expect(body).toMatch(/pays de bray/i)
  })

  it('SCoT approuvé non publié : tuile avec badge « NON PUBLIÉ »', () => {
    const sel = ficheSelectionFromGpuApi(
      payload("SCOT DE L'AGGLOMERATION TOULOUSAINE", true),
      MAP_MODE_TERRITORY,
      1.26,
      43.57,
    )
    expect(sel.documentTabs?.find((t) => /SCoT/.test(t.label))?.bodyHtml ?? '').toContain(
      'NON PUBLIÉ',
    )
  })
})

describe('fiche territoire : pas de commune au point', () => {
  it('titre « Pas de commune à cet emplacement » et message « à cet emplacement »', () => {
    const sel = ficheSelectionFromGpuApi(
      { grid: null, dus: [], sups: [] },
      MAP_MODE_TERRITORY,
      -2.5,
      47.0,
    )
    expect(sel.territoryTitle).toBe('Pas de commune à cet emplacement')
    expect(sel.title).toBe('Pas de commune à cet emplacement')
    expect(sel.bodyHtml).toContain('Pas de document trouvé à cet emplacement dans les données')
    expect(sel.bodyHtml).not.toContain('sur ce territoire')
  })
})

describe('fiche territoire : servitude de passage sur le littoral (EL9)', () => {
  afterEach(() => setFicheCatalogFamilyVisibility(null))
  const supTab = (payload: Parameters<typeof ficheSelectionFromGpuApi>[0]) =>
    ficheSelectionFromGpuApi(payload, MAP_MODE_TERRITORY, 3.69, 43.39).documentTabs?.find(
      (t) => t.id === 'sup',
    )

  it('commune littorale (grid.is_coastline) : onglet Servitude avec le bloc EL9', () => {
    setFicheCatalogFamilyVisibility(null)
    const tab = supTab({ grid: { name: 'SETE', insee: '34301', is_coastline: true }, sups: [] })
    expect(tab?.bodyHtml).toContain('legifrance.gouv.fr')
  })

  it('zone d’alerte (is_el9_alert) sans commune littorale : pas de bloc EL9 en territoire', () => {
    setFicheCatalogFamilyVisibility(null)
    const tab = supTab({
      grid: { name: 'SETE', insee: '34301', is_coastline: false },
      sups: [],
      is_el9_alert: true,
    })
    expect(tab).toBeUndefined()
  })
})

describe('point sans parcelle : fiches Parcelle et Coordonnées distinctes', () => {
  const noParcel = {
    grid: { name: 'BELLEGARDE-EN-FOREZ', insee: '42013' },
    pointFiche: { features: [] },
  }

  it('Coordonnées : coordonnées affichées et « Aucune règle d’urbanisme trouvée. »', () => {
    const s = ficheSelectionFromGpuApi(noParcel, MAP_MODE_COORDINATES, 4.29839, 45.64713)
    expect(s.coordinatesLabel).toBe('Longitude 4.29839, latitude 45.64713')
    expect(s.parcelInfosHtml).toContain('Aucune règle d’urbanisme trouvée.')
    expect(s.parcelInfosHtml).not.toContain('Pas de parcelle')
  })

  it('Parcelle : « Pas de parcelle à cet emplacement. »', () => {
    const s = ficheSelectionFromGpuApi(noParcel, MAP_MODE_PARCEL, 4.29839, 45.64713)
    expect(s.parcelInfosHtml).toContain('Pas de parcelle à cet emplacement.')
    expect(s.parcelDocumentsHtml).toContain('Pas de parcelle à cet emplacement.')
  })
})
