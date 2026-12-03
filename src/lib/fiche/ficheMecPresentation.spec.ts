import { describe, expect, it, beforeEach } from 'vitest'
import type { GpuFicheInfoPayload } from '@/lib/fiche/ficheInfoFromGpuApi'
import { setFicheCatalogFamilyVisibility } from '@/lib/fiche/ficheCatalogVisibilityFilter'
import {
  buildMecTerritoryProceduresHtml,
  documentNameAffectedByMec,
  documentPartitionKeyFromMecPartition,
  mecNoticeHtmlForDocumentName,
  mecProcedureTileHtmlFromGpuDocument,
} from '@/lib/fiche/ficheMecPresentation'

describe('documentPartitionKeyFromMecPartition', () => {
  it('retire le préfixe MEC_n_', () => {
    expect(documentPartitionKeyFromMecPartition('MEC_12_DU_12345_20240101')).toBe(
      'DU_12345_20240101',
    )
  })

  it('retire le préfixe MEC_ sans numéro', () => {
    expect(documentPartitionKeyFromMecPartition('MEC_DU_31526')).toBe('DU_31526')
  })
})

describe('mecProcedureTileHtmlFromGpuDocument', () => {
  const id = 'a'.repeat(32)
  const scotData = {
    scots: {
      scot_1: {
        documents: [{ id: 'b'.repeat(32), title: 'Schéma X', status: 'document.production' }],
      },
    },
  }

  it('titre « Procédure … concernant {parent} » et date de validation', () => {
    const html = mecProcedureTileHtmlFromGpuDocument(
      {
        id,
        name: 'MEC_1_scot_1',
        title: 'Mise en compatibilité (MEC) n°1 concernant le SCoT X',
        uploadDate: '02/02/2026 15:37:31',
        archiveUrl: `http://example.test/api/document/${id}/download/mec.zip`,
      },
      scotData,
    )
    expect(html).toContain(`/document/by-id/${id}`)
    expect(html).not.toContain('/download/')
    expect(html).toContain('Procédure de mise en compatibilité (MEC) n°1 concernant Schéma X')
    expect(html).toContain('Validée le 2 février 2026.')
    expect(html).toContain('ec-fiche-info__badge--vigueur')
    expect(html).not.toContain('EN COURS DE PROCÉDURE')
  })

  it('sans document parent : titre MEC préfixé', () => {
    const html = mecProcedureTileHtmlFromGpuDocument({
      id,
      title: 'Mise en compatibilité (MEC) n°1 concernant le SCoT X',
    })
    expect(html).toContain('Procédure de mise en compatibilité (MEC) n°1 concernant le SCoT X')
  })
})

describe('buildMecTerritoryProceduresHtml', () => {
  beforeEach(() => {
    setFicheCatalogFamilyVisibility({
      du: true,
      psmv: true,
      sup: true,
      scot: true,
      mec: true,
    })
  })

  it('n’affiche qu’une tuile MEC quand proceduresByDocument répète la même partition', () => {
    const mecId = '2e7fac47f27a0825cd0091dd1471d985'
    const html = buildMecTerritoryProceduresHtml({
      mecsScot: {
        MEC_1_scot_200051183: {
          documents: [{ id: mecId, title: 'MEC SCoT', status: 'document.production' }],
        },
      },
      proceduresByDocument: {
        MEC_1_scot_200051183: [
          {
            id: 'proc-1',
            name: 'MEC SCoT',
            inProgress: true,
            documentName: 'MEC_1_scot_200051183',
          },
        ],
      },
    })
    expect(html.match(/\/document\/by-id\/2e7fac47f27a0825cd0091dd1471d985/gi)?.length ?? 0).toBe(1)
  })
})

describe('documentNameAffectedByMec', () => {
  const nonExecutoireOnly: GpuFicheInfoPayload = {
    mecsDu: [],
    mecsScot: [],
    notUnforceableByDocument: { '95197_PLU_20251224': true },
    proceduresByDocument: {
      '95197_PLU_20251224': [{ documentNotEnforceable: true, inProgress: false }],
    },
  }

  it('ignore notUnforceableByDocument (non exécutoire ≠ MEC)', () => {
    expect(documentNameAffectedByMec(nonExecutoireOnly, '95197_PLU_20251224', 'DU_95197')).toBe(
      false,
    )
    expect(mecNoticeHtmlForDocumentName(nonExecutoireOnly, '95197_PLU_20251224', 'DU_95197')).toBe(
      undefined,
    )
  })

  it('ignore une partition MEC sans document gpu-site (WFS seul)', () => {
    const wfsOnly: GpuFicheInfoPayload = {
      mecsDu: {
        MEC_1_DU_95197_PLU_20251224: {
          documents: [{ title: 'MEC WFS', status: 'document.production' }],
        },
      },
    }
    expect(documentNameAffectedByMec(wfsOnly, '95197_PLU_20251224', 'DU_95197')).toBe(false)
  })

  it('affiche la notice si une partition MEC cible le document', () => {
    const gpuId = 'a'.repeat(32)
    const withMec: GpuFicheInfoPayload = {
      mecsDu: {
        MEC_1_DU_95197_PLU_20251224: {
          documents: [{ id: gpuId, title: 'MEC test', status: 'document.production' }],
        },
      },
    }
    expect(documentNameAffectedByMec(withMec, '95197_PLU_20251224', 'DU_95197')).toBe(true)
    expect(mecNoticeHtmlForDocumentName(withMec, '95197_PLU_20251224')).toContain('compatibilit')
  })

  it('ne matche pas un autre document de la commune', () => {
    const withMec: GpuFicheInfoPayload = {
      mecsDu: {
        MEC_1_DU_95197_PLU_20200121: {
          documents: [{ id: 'b'.repeat(32), title: 'MEC', status: 'document.production' }],
        },
      },
    }
    expect(documentNameAffectedByMec(withMec, '95197_PLU_20251224', 'DU_95197')).toBe(false)
  })
})
