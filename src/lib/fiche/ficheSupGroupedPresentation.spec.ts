import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest'
import {
  buildEl9SupGroupHtml,
  buildGroupedSupTabHtml,
  EL9_SUP_ALERT_DETAIL,
  supCategoryLegalLinkLabel,
} from '@/lib/fiche/ficheSupGroupedPresentation'
import { escapeHtml } from '@/lib/fiche/ficheInfoHtml'

const categoriesFixture = [
  {
    name: 'AC1',
    libelle:
      'Servitudes relatives aux monuments historiques (immeubles classés et inscrits, abords des monuments historiques)',
    urlFiche: 'https://example.com/fiche-ac1.pdf',
  },
  {
    name: 'EL9',
    libelle: 'Servitude de passage des piétons sur le littoral',
    urlFiche: 'https://example.com/fiche-el9.pdf',
  },
]

describe('supCategoryLegalLinkLabel', () => {
  it('utilise le libellé gpu-client', () => {
    expect(
      supCategoryLegalLinkLabel(
        { name: 'AC1', libelle: 'Servitudes monuments historiques' },
        'AC1',
      ),
    ).toBe('Lien vers la fiche juridique de la SUP (AC1)')
  })
})

describe('buildGroupedSupTabHtml', () => {
  beforeEach(() => {
    vi.stubGlobal('SUP_CATEGORIES', categoriesFixture)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('lien juridique + tuile catégorie / détail document', () => {
    const html = buildGroupedSupTabHtml({
      p1: {
        documents: [
          {
            title: 'SUP AC1 test',
            status: 'document.production',
            typepsc: 'AC1',
            id: 'abc1234567890123456789012345678',
          },
        ],
      },
    })
    expect(html).toContain('Lien vers la fiche juridique de la SUP (AC1)')
    expect(html).toContain('fr-tile__detail')
    expect(html).toContain('Servitudes relatives aux monuments historiques')
    expect(html).toContain('<p class="fr-tile__detail">SUP AC1 test.</p>')
  })

  it('ajoute le bloc EL9 en tête si is_el9_alert', () => {
    const html = buildGroupedSupTabHtml({}, { isEl9Alert: true })
    expect(html.indexOf('fiche-el9.pdf')).toBeLessThan(
      html.indexOf(escapeHtml(EL9_SUP_ALERT_DETAIL)),
    )
    expect(html).toContain('Lien vers la fiche juridique de la SUP (EL9)')
    expect(html).toContain(escapeHtml(EL9_SUP_ALERT_DETAIL))
  })

  it('deux SUP de la même catégorie : un seul lien juridique, au-dessus de la première', () => {
    const doc = (id: string, title: string) => ({
      documents: [{ id, title, status: 'document.production', typepsc: 'AC1' }],
    })
    const html = buildGroupedSupTabHtml({
      p1: doc('a1', 'SUP AC1 un'),
      p2: doc('a2', 'SUP AC1 deux'),
    })
    expect(html.split('Lien vers la fiche juridique de la SUP (AC1)')).toHaveLength(2)
    expect(html.indexOf('fiche-ac1.pdf')).toBeLessThan(html.indexOf('SUP AC1 un'))
    expect(html).toContain('SUP AC1 deux')
  })

  it('alerte EL9 et document EL9 : un seul lien EL9, tuile d’alerte en premier', () => {
    const html = buildGroupedSupTabHtml(
      {
        p1: {
          documents: [
            { id: 'e1', title: 'SUP EL9 doc', status: 'document.production', typepsc: 'EL9' },
          ],
        },
      },
      { isEl9Alert: true },
    )
    expect(html.split('Lien vers la fiche juridique de la SUP (EL9)')).toHaveLength(2)
    expect(html.indexOf(escapeHtml(EL9_SUP_ALERT_DETAIL))).toBeLessThan(html.indexOf('SUP EL9 doc'))
  })
})

describe('buildEl9SupGroupHtml', () => {
  it('fonctionne sans window.SUP_CATEGORIES', () => {
    const html = buildEl9SupGroupHtml(categoriesFixture)
    expect(html).toContain('Servitude de passage des piétons sur le littoral')
    expect(html).toContain(escapeHtml(EL9_SUP_ALERT_DETAIL))
  })

  it('référence de l’article sur une nouvelle ligne, tuile cliquable vers Légifrance (nouvel onglet)', () => {
    const html = buildEl9SupGroupHtml(categoriesFixture)
    expect(html).toContain(
      `${escapeHtml(EL9_SUP_ALERT_DETAIL)}<br>${escapeHtml("(article L. 121-31 du code de l'urbanisme)")}`,
    )
    expect(html).toContain(
      'href="https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000031210502" target="_blank" rel="noopener noreferrer"',
    )
    expect(html).toContain('fr-enlarge-link')
  })
})
