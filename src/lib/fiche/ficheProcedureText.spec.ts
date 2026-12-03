import { describe, expect, it } from 'vitest'
import {
  mecTileDetail,
  procedureTileDetail,
  procedureTileTitle,
} from '@/lib/fiche/ficheProcedureText'

const modif = { title: 'Modification n°1', name: 'M', standardised: true, number: 1 }
const elab = { title: 'Elaboration', name: 'E', standardised: true }
const scot = 'Schéma de Cohérence Territorial (SCoT) CAEN METROPOLE'

describe('procedureTileTitle', () => {
  it('élaboration avec code', () => {
    expect(procedureTileTitle({ procedureType: elab }, scot)).toBe(
      `Procédure d'élaboration (E) concernant ${scot}`,
    )
  })

  it('modification numérotée', () => {
    expect(procedureTileTitle({ procedureType: modif }, 'PLU de LA FERRIERE')).toBe(
      'Procédure de modification (M) n°1 concernant PLU de LA FERRIERE',
    )
  })

  it('type personnalisé, document inconnu', () => {
    expect(
      procedureTileTitle({
        procedureType: { title: 'Mon type', name: 'Mon type', standardised: false },
      }),
    ).toBe('Procédure de type Mon type')
  })
})

describe('procedureTileDetail', () => {
  it('approuvée : date d’approbation', () => {
    expect(procedureTileDetail({ approbationDate: '10/10/2025' })).toBe(
      'Validée le 10 octobre 2025.',
    )
  })

  it('en cours : acte le plus ancien', () => {
    expect(
      procedureTileDetail({
        inProgress: true,
        files: [{ date: '15/09/2025' }, { date: '01/07/2025' }],
      }),
    ).toBe('Démarrée le 1 juillet 2025.')
  })

  it('sans date : pas de détail', () => {
    expect(procedureTileDetail({ inProgress: true })).toBeNull()
  })
})

describe('mecTileDetail', () => {
  it('date de dépôt avec heure', () => {
    expect(mecTileDetail('02/02/2026 15:37:31')).toBe('Validée le 2 février 2026.')
  })
})
