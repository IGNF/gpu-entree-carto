import { describe, expect, it } from 'vitest'
import {
  buildUniformSupplementSlicePlan,
  computeSupplementSlicePlan,
  countSupplementPageSlices,
  hideSupplementElementsForSlice,
  hideSupplementElementsSplitAtSliceBottom,
  measureSupplementSlicePlan,
  finalizeFicheParcelFootnoteSlicePlan,
  measureSupplementSlicePlanFromPage,
  trimTrailingSupplementSliceStarts,
  ficheFootnotesVisibleForSlice,
  resolveSupplementSliceEndPx,
  sanitizeSupplementSliceStarts,
  supplementSliceContentInsetPx,
  supplementSliceLayoutHeightPx,
} from '@/lib/map/print/printSupplementLayout'

describe('countSupplementPageSlices', () => {
  it('retourne la dernière tranche contenant un repère visible', () => {
    const root = document.createElement('div')
    root.innerHTML = `
      <div class="print-supplement-measure__viewport">
        <div class="print-supplement-measure__content" style="width: 400px;">
          <article class="ec-print-supplement-page" style="width: 400px; height: 2000px;">
            <h2 class="ec-print-legends__title">Légendes</h2>
            <li class="ec-layer-legends__item" style="display:block;height:20px;margin-top:900px;"></li>
          </article>
        </div>
      </div>
    `
    const content = root.querySelector('.print-supplement-measure__content') as HTMLElement
    const page = root.querySelector('.ec-print-supplement-page') as HTMLElement
    const title = root.querySelector('.ec-print-legends__title') as HTMLElement
    const item = root.querySelector('.ec-layer-legends__item') as HTMLElement

    Object.defineProperty(content, 'scrollHeight', { configurable: true, value: 2000 })
    Object.defineProperty(page, 'scrollHeight', { configurable: true, value: 1500 })

    page.getBoundingClientRect = () => ({
      top: 0,
      bottom: 2000,
      left: 0,
      right: 400,
      width: 400,
      height: 2000,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    })

    title.getBoundingClientRect = () => ({
      top: 0,
      bottom: 24,
      left: 0,
      right: 400,
      width: 400,
      height: 24,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    })

    item.getBoundingClientRect = () => ({
      top: 920,
      bottom: 940,
      left: 0,
      right: 200,
      width: 200,
      height: 20,
      x: 0,
      y: 920,
      toJSON: () => ({}),
    })

    Object.defineProperty(title, 'offsetHeight', { configurable: true, value: 24 })
    Object.defineProperty(item, 'offsetHeight', { configurable: true, value: 20 })

    document.body.appendChild(root)
    try {
      expect(countSupplementPageSlices(root, 400)).toBe(3)
    } finally {
      root.remove()
    }
  })

  it('calcule la hauteur de tranche avec retrait intérieur', () => {
    expect(supplementSliceLayoutHeightPx(1000, 96)).toBe(
      1000 - supplementSliceContentInsetPx(96) * 2,
    )
  })

  it('remonte la fin de tranche avant une ligne légende', () => {
    const page = document.createElement('article')
    page.className = 'ec-print-supplement-page ec-print-legends'
    const item = document.createElement('li')
    item.className = 'ec-layer-legends__item'
    page.appendChild(item)

    page.getBoundingClientRect = () => ({
      top: 0,
      bottom: 500,
      left: 0,
      right: 400,
      width: 400,
      height: 500,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    })
    item.getBoundingClientRect = () => ({
      top: 360,
      bottom: 420,
      left: 0,
      right: 200,
      width: 200,
      height: 60,
      x: 0,
      y: 360,
      toJSON: () => ({}),
    })
    Object.defineProperty(item, 'offsetHeight', { configurable: true, value: 60 })

    expect(resolveSupplementSliceEndPx(page, 0, 400)).toBe(360)
  })

  it('évite de couper un repère entre deux tranches', () => {
    const page = document.createElement('article')
    page.className = 'ec-print-supplement-page'
    page.style.width = '400px'
    const item = document.createElement('li')
    item.className = 'ec-layer-legends__item'
    page.appendChild(item)

    page.getBoundingClientRect = () => ({
      top: 0,
      bottom: 500,
      left: 0,
      right: 400,
      width: 400,
      height: 500,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    })

    item.getBoundingClientRect = () => ({
      top: 360,
      bottom: 420,
      left: 0,
      right: 200,
      width: 200,
      height: 60,
      x: 0,
      y: 360,
      toJSON: () => ({}),
    })
    Object.defineProperty(item, 'offsetHeight', { configurable: true, value: 60 })
    Object.defineProperty(page, 'scrollHeight', { configurable: true, value: 500 })

    const pageHeightPx = 400
    const plan = computeSupplementSlicePlan(page, pageHeightPx)
    expect(plan.sliceCount).toBe(2)
    expect(plan.sliceStarts).toEqual([0, 360])
  })

  it('ne crée pas une page de plus si un bloc tient en bas de feuille (tuile fiche)', () => {
    const page = document.createElement('article')
    page.className = 'ec-print-supplement-page ec-print-fiche'
    const tile = document.createElement('div')
    tile.className = 'ec-fiche-info__tile'
    page.appendChild(tile)

    page.getBoundingClientRect = () => ({
      top: 0,
      bottom: 400,
      left: 0,
      right: 400,
      width: 400,
      height: 400,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    })
    tile.getBoundingClientRect = () => ({
      top: 385,
      bottom: 398,
      left: 0,
      right: 400,
      width: 400,
      height: 13,
      x: 0,
      y: 385,
      toJSON: () => ({}),
    })
    Object.defineProperty(tile, 'offsetHeight', { configurable: true, value: 13 })
    Object.defineProperty(page, 'scrollHeight', { configurable: true, value: 398 })

    expect(computeSupplementSlicePlan(page, 400).sliceCount).toBe(1)
  })

  it('supprime les tranches quasi vides', () => {
    expect(sanitizeSupplementSliceStarts([0, 800, 805, 1600], 400)).toEqual([0, 800, 1600])
  })

  it('fiche parcelle : ne pagine pas sur un scrollHeight HTML gonflé', () => {
    const page = document.createElement('article')
    page.className = 'ec-print-supplement-page ec-print-fiche'
    page.innerHTML = `
      <div class="ec-fiche-info__body">
        <div class="ec-fiche-info__tile"></div>
      </div>
    `
    const tile = page.querySelector('.ec-fiche-info__tile') as HTMLElement
    Object.defineProperty(page, 'scrollHeight', { configurable: true, value: 20_000 })
    Object.defineProperty(page, 'offsetHeight', { configurable: true, value: 20_000 })
    page.getBoundingClientRect = () => ({
      top: 0,
      bottom: 520,
      left: 0,
      right: 400,
      width: 400,
      height: 520,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    })
    tile.getBoundingClientRect = () => ({
      top: 40,
      bottom: 520,
      left: 0,
      right: 400,
      width: 400,
      height: 480,
      x: 0,
      y: 40,
      toJSON: () => ({}),
    })
    Object.defineProperty(tile, 'offsetHeight', { configurable: true, value: 480 })

    expect(measureSupplementSlicePlanFromPage(page, 400).sliceCount).toBe(2)
    expect(measureSupplementSlicePlanFromPage(page, 400).sliceCount).toBeLessThan(10)
  })

  it('mesure les légendes sur la hauteur scroll du bloc de mesure', () => {
    const root = document.createElement('div')
    root.innerHTML = `
      <div class="print-supplement-measure__viewport">
        <div class="print-supplement-measure__content">
          <article class="ec-print-supplement-page ec-print-legends">
            <h2 class="ec-print-legends__title">Légendes</h2>
            <li class="ec-layer-legends__item"></li>
          </article>
        </div>
      </div>
    `
    const content = root.querySelector('.print-supplement-measure__content') as HTMLElement
    const page = root.querySelector('.ec-print-supplement-page') as HTMLElement
    const item = root.querySelector('.ec-layer-legends__item') as HTMLElement

    Object.defineProperty(content, 'scrollHeight', { configurable: true, value: 2500 })
    Object.defineProperty(page, 'scrollHeight', { configurable: true, value: 2500 })

    page.getBoundingClientRect = () => ({
      top: 0,
      bottom: 400,
      left: 0,
      right: 400,
      width: 400,
      height: 400,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    })
    item.getBoundingClientRect = () => ({
      top: 40,
      bottom: 70,
      left: 0,
      right: 200,
      width: 200,
      height: 30,
      x: 0,
      y: 40,
      toJSON: () => ({}),
    })
    Object.defineProperty(item, 'offsetHeight', { configurable: true, value: 30 })

    document.body.appendChild(root)
    try {
      expect(measureSupplementSlicePlan(root, 400).sliceCount).toBeGreaterThan(1)
      expect(buildUniformSupplementSlicePlan(2500, 400).sliceCount).toBe(7)
    } finally {
      root.remove()
    }
  })

  it('utilise scrollHeight pour paginer les légendes', () => {
    const page = document.createElement('article')
    page.className = 'ec-print-supplement-page ec-print-legends'
    const item = document.createElement('li')
    item.className = 'ec-layer-legends__item'
    page.appendChild(item)

    page.getBoundingClientRect = () => ({
      top: 0,
      bottom: 900,
      left: 0,
      right: 400,
      width: 400,
      height: 900,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    })
    item.getBoundingClientRect = () => ({
      top: 50,
      bottom: 80,
      left: 0,
      right: 200,
      width: 200,
      height: 30,
      x: 0,
      y: 50,
      toJSON: () => ({}),
    })
    Object.defineProperty(item, 'offsetHeight', { configurable: true, value: 30 })
    Object.defineProperty(page, 'scrollHeight', { configurable: true, value: 850 })

    expect(computeSupplementSlicePlan(page, 400).sliceCount).toBe(3)
  })

  it('regroupe les items légende sur deux colonnes en lignes indivisibles', () => {
    const page = document.createElement('article')
    page.className = 'ec-print-supplement-page ec-print-legends'
    page.innerHTML = `
      <section class="ec-print-legends__group">
        <h3 class="ec-print-legends__group-title">Couche</h3>
        <ul class="ec-layer-legends__list">
          <li class="ec-layer-legends__item"></li>
          <li class="ec-layer-legends__item"></li>
        </ul>
      </section>
    `
    const left = page.querySelectorAll('.ec-layer-legends__item')[0] as HTMLElement
    const right = page.querySelectorAll('.ec-layer-legends__item')[1] as HTMLElement

    page.getBoundingClientRect = () => ({
      top: 0,
      bottom: 200,
      left: 0,
      right: 400,
      width: 400,
      height: 200,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    })

    left.getBoundingClientRect = () => ({
      top: 100,
      bottom: 130,
      left: 0,
      right: 180,
      width: 180,
      height: 30,
      x: 0,
      y: 100,
      toJSON: () => ({}),
    })
    right.getBoundingClientRect = () => ({
      top: 102,
      bottom: 132,
      left: 200,
      right: 380,
      width: 180,
      height: 30,
      x: 200,
      y: 102,
      toJSON: () => ({}),
    })
    Object.defineProperty(left, 'offsetHeight', { configurable: true, value: 30 })
    Object.defineProperty(right, 'offsetHeight', { configurable: true, value: 30 })

    const pageHeightPx = 80
    const plan = computeSupplementSlicePlan(page, pageHeightPx)
    expect(plan.sliceCount).toBe(2)
    expect(plan.sliceStarts[1]).toBeLessThanOrEqual(100)
  })

  it('masque les repères coupés en bas de tranche', () => {
    const page = document.createElement('article')
    page.className = 'ec-print-supplement-page'
    const item = document.createElement('li')
    item.className = 'ec-layer-legends__item'
    page.appendChild(item)

    page.getBoundingClientRect = () => ({
      top: 0,
      bottom: 200,
      left: 0,
      right: 400,
      width: 400,
      height: 200,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    })
    item.getBoundingClientRect = () => ({
      top: 70,
      bottom: 110,
      left: 0,
      right: 200,
      width: 200,
      height: 40,
      x: 0,
      y: 70,
      toJSON: () => ({}),
    })
    Object.defineProperty(item, 'offsetHeight', { configurable: true, value: 40 })

    hideSupplementElementsSplitAtSliceBottom(page, 0, 90)
    expect(item.style.visibility).toBe('hidden')
  })

  it('masque les repères coupés quand la page est dans un transform scale (aperçu)', () => {
    const page = document.createElement('article')
    page.className = 'ec-print-supplement-page'
    const item = document.createElement('li')
    item.className = 'ec-layer-legends__item'
    page.appendChild(item)

    page.getBoundingClientRect = () => ({
      top: 0,
      bottom: 60,
      left: 0,
      right: 400,
      width: 400,
      height: 60,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    })
    item.getBoundingClientRect = () => ({
      top: 21,
      bottom: 33,
      left: 0,
      right: 200,
      width: 200,
      height: 12,
      x: 0,
      y: 21,
      toJSON: () => ({}),
    })
    Object.defineProperty(item, 'offsetHeight', { configurable: true, value: 40 })

    hideSupplementElementsSplitAtSliceBottom(page, 0, 90, 0.3)
    expect(item.style.visibility).toBe('hidden')
  })

  it('masque les repères réservés à la tranche suivante (coupure remontée)', () => {
    const page = document.createElement('article')
    page.className = 'ec-print-supplement-page'
    const kept = document.createElement('li')
    kept.className = 'ec-layer-legends__item'
    const nextSlice = document.createElement('li')
    nextSlice.className = 'ec-layer-legends__item'
    page.appendChild(kept)
    page.appendChild(nextSlice)

    page.getBoundingClientRect = () => ({
      top: 0,
      bottom: 200,
      left: 0,
      right: 400,
      width: 400,
      height: 200,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    })

    kept.getBoundingClientRect = () => ({
      top: 300,
      bottom: 330,
      left: 0,
      right: 200,
      width: 200,
      height: 30,
      x: 0,
      y: 300,
      toJSON: () => ({}),
    })
    nextSlice.getBoundingClientRect = () => ({
      top: 360,
      bottom: 390,
      left: 0,
      right: 200,
      width: 200,
      height: 30,
      x: 0,
      y: 360,
      toJSON: () => ({}),
    })
    Object.defineProperty(kept, 'offsetHeight', { configurable: true, value: 30 })
    Object.defineProperty(nextSlice, 'offsetHeight', { configurable: true, value: 30 })

    hideSupplementElementsForSlice(page, 0, 360)
    expect(kept.style.visibility).toBe('')
    expect(nextSlice.style.visibility).toBe('hidden')
  })

  it('affiche en tête de tranche une ligne légende chevauchant le début (aperçu)', () => {
    const page = document.createElement('article')
    page.className = 'ec-print-supplement-page ec-print-legends'
    const left = document.createElement('li')
    left.className = 'ec-layer-legends__item'
    const right = document.createElement('li')
    right.className = 'ec-layer-legends__item'
    page.appendChild(left)
    page.appendChild(right)

    page.getBoundingClientRect = () => ({
      top: 0,
      bottom: 900,
      left: 0,
      right: 400,
      width: 400,
      height: 900,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    })
    const rowTop = 796
    for (const item of [left, right]) {
      item.getBoundingClientRect = () => ({
        top: rowTop,
        bottom: rowTop + 28,
        left: 0,
        right: 200,
        width: 200,
        height: 28,
        x: 0,
        y: rowTop,
        toJSON: () => ({}),
      })
      Object.defineProperty(item, 'offsetHeight', { configurable: true, value: 28 })
    }

    hideSupplementElementsForSlice(page, 800, 1200)
    expect(left.style.visibility).toBe('')
    expect(right.style.visibility).toBe('')
  })

  it('ne masque pas le conteneur ec-fiche-info__body entier sur une tranche', () => {
    const page = document.createElement('article')
    page.className = 'ec-print-supplement-page ec-print-fiche'
    page.innerHTML = `
      <div class="ec-fiche-info__body">
        <div class="ec-fiche-info__tile"></div>
        <div class="ec-fiche-info__tile"></div>
      </div>
    `
    const body = page.querySelector('.ec-fiche-info__body') as HTMLElement
    const firstTile = page.querySelectorAll('.ec-fiche-info__tile')[0] as HTMLElement
    const secondTile = page.querySelectorAll('.ec-fiche-info__tile')[1] as HTMLElement

    page.getBoundingClientRect = () => ({
      top: 0,
      bottom: 900,
      left: 0,
      right: 400,
      width: 400,
      height: 900,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    })
    body.getBoundingClientRect = () => ({
      top: 0,
      bottom: 900,
      left: 0,
      right: 400,
      width: 400,
      height: 900,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    })
    firstTile.getBoundingClientRect = () => ({
      top: 40,
      bottom: 120,
      left: 0,
      right: 400,
      width: 400,
      height: 80,
      x: 0,
      y: 40,
      toJSON: () => ({}),
    })
    secondTile.getBoundingClientRect = () => ({
      top: 420,
      bottom: 520,
      left: 0,
      right: 400,
      width: 400,
      height: 100,
      x: 0,
      y: 420,
      toJSON: () => ({}),
    })
    Object.defineProperty(body, 'offsetHeight', { configurable: true, value: 900 })
    Object.defineProperty(firstTile, 'offsetHeight', { configurable: true, value: 80 })
    Object.defineProperty(secondTile, 'offsetHeight', { configurable: true, value: 100 })

    hideSupplementElementsForSlice(page, 0, 400)
    expect(body.style.visibility).toBe('')
    expect(firstTile.style.visibility).toBe('')
    expect(secondTile.style.visibility).toBe('hidden')
  })

  it('paginer les encarts de fin de fiche parcelle sur une tranche dédiée', () => {
    const page = document.createElement('article')
    page.className = 'ec-print-supplement-page ec-print-fiche'
    const tile = document.createElement('div')
    tile.className = 'ec-fiche-info__tile'
    const foot1 = document.createElement('div')
    foot1.className = 'ec-print-fiche__footnote-callout'
    const foot2 = document.createElement('div')
    foot2.className = 'ec-print-fiche__footnote-callout'
    page.append(tile, foot1, foot2)

    page.getBoundingClientRect = () => ({
      top: 0,
      bottom: 900,
      left: 0,
      right: 400,
      width: 400,
      height: 900,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    })
    tile.getBoundingClientRect = () => ({
      top: 20,
      bottom: 360,
      left: 0,
      right: 400,
      width: 400,
      height: 340,
      x: 0,
      y: 20,
      toJSON: () => ({}),
    })
    foot1.getBoundingClientRect = () => ({
      top: 820,
      bottom: 860,
      left: 0,
      right: 400,
      width: 400,
      height: 40,
      x: 0,
      y: 820,
      toJSON: () => ({}),
    })
    foot2.getBoundingClientRect = () => ({
      top: 868,
      bottom: 908,
      left: 0,
      right: 400,
      width: 400,
      height: 40,
      x: 0,
      y: 868,
      toJSON: () => ({}),
    })
    Object.defineProperty(tile, 'offsetHeight', { configurable: true, value: 340 })
    Object.defineProperty(foot1, 'offsetHeight', { configurable: true, value: 40 })
    Object.defineProperty(foot2, 'offsetHeight', { configurable: true, value: 40 })

    const pageHeightPx = 400
    const plan = measureSupplementSlicePlanFromPage(page, pageHeightPx)
    expect(plan.sliceCount).toBeGreaterThanOrEqual(2)
    expect(plan.sliceStarts[1]).toBeLessThanOrEqual(820)
  })

  it('finalizeFicheParcelFootnoteSlicePlan force une 2e tranche si les encarts dépassent la feuille', () => {
    const page = document.createElement('article')
    page.className = 'ec-print-supplement-page ec-print-fiche'
    const foot = document.createElement('div')
    foot.className = 'ec-print-fiche__footnote-callout'
    page.appendChild(foot)

    page.getBoundingClientRect = () => ({
      top: 0,
      bottom: 900,
      left: 0,
      right: 400,
      width: 400,
      height: 900,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    })
    foot.getBoundingClientRect = () => ({
      top: 850,
      bottom: 900,
      left: 0,
      right: 400,
      width: 400,
      height: 50,
      x: 0,
      y: 850,
      toJSON: () => ({}),
    })
    Object.defineProperty(foot, 'offsetHeight', { configurable: true, value: 50 })

    const finalized = finalizeFicheParcelFootnoteSlicePlan(
      page,
      { sliceCount: 1, sliceStarts: [0] },
      400,
    )
    expect(finalized.sliceCount).toBe(2)
    expect(finalized.sliceStarts[1]).toBe(850)
  })

  it('finalizeFicheParcelFootnoteSlicePlan ne conserve pas de tranches uniformes après les encarts', () => {
    const page = document.createElement('article')
    page.className = 'ec-print-supplement-page ec-print-fiche'
    const tile = document.createElement('div')
    tile.className = 'ec-fiche-info__tile'
    const foot = document.createElement('div')
    foot.className = 'ec-print-fiche__footnote-callout'
    page.append(tile, foot)

    page.getBoundingClientRect = () => ({
      top: 0,
      bottom: 900,
      left: 0,
      right: 400,
      width: 400,
      height: 900,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    })
    tile.getBoundingClientRect = () => ({
      top: 40,
      bottom: 420,
      left: 0,
      right: 400,
      width: 400,
      height: 380,
      x: 0,
      y: 40,
      toJSON: () => ({}),
    })
    foot.getBoundingClientRect = () => ({
      top: 850,
      bottom: 900,
      left: 0,
      right: 400,
      width: 400,
      height: 50,
      x: 0,
      y: 850,
      toJSON: () => ({}),
    })
    Object.defineProperty(tile, 'offsetHeight', { configurable: true, value: 380 })
    Object.defineProperty(foot, 'offsetHeight', { configurable: true, value: 50 })

    const finalized = finalizeFicheParcelFootnoteSlicePlan(
      page,
      { sliceCount: 4, sliceStarts: [0, 400, 800, 1200] },
      400,
    )
    expect(finalized.sliceStarts).toEqual([0, 400, 850])
    expect(finalized.sliceCount).toBe(3)
  })

  /** Fiche parcelle de test : tuiles (corps) puis encarts, positions en px. */
  function ficheWithBlocks(tiles: Array<[number, number]>, foot: [number, number]): HTMLElement {
    const page = document.createElement('article')
    page.className = 'ec-print-supplement-page ec-print-fiche'
    const rect = (top: number, bottom: number) => () =>
      ({
        top,
        bottom,
        left: 0,
        right: 400,
        width: 400,
        height: bottom - top,
        x: 0,
        y: top,
        toJSON: () => ({}),
      }) as DOMRect
    page.getBoundingClientRect = rect(0, foot[1])
    for (const [top, bottom] of [...tiles, foot]) {
      const el = document.createElement('div')
      el.className = top === foot[0] ? 'ec-print-fiche__footnote-callout' : 'ec-fiche-info__tile'
      el.getBoundingClientRect = rect(top, bottom)
      Object.defineProperty(el, 'offsetHeight', { configurable: true, value: bottom - top })
      page.appendChild(el)
    }
    return page
  }

  it('finalizeFicheParcelFootnoteSlicePlan garde les encarts sur la dernière feuille du corps s’ils y tiennent', () => {
    const page = ficheWithBlocks(
      [
        [40, 380],
        [400, 600],
      ],
      [620, 700],
    )
    const finalized = finalizeFicheParcelFootnoteSlicePlan(
      page,
      { sliceCount: 2, sliceStarts: [0, 400] },
      400,
    )
    expect(finalized.sliceStarts).toEqual([0, 400])
  })

  it('finalizeFicheParcelFootnoteSlicePlan conserve toutes les coupures d’un corps sur trois feuilles', () => {
    const page = ficheWithBlocks(
      [
        [40, 380],
        [400, 780],
        [800, 1180],
      ],
      [1190, 1250],
    )
    const finalized = finalizeFicheParcelFootnoteSlicePlan(
      page,
      { sliceCount: 4, sliceStarts: [0, 400, 800, 1200] },
      400,
    )
    expect(finalized.sliceStarts).toEqual([0, 400, 800, 1190])
  })

  it('ficheFootnotesVisibleForSlice : encarts en limite de feuille visibles sur la suivante seulement', () => {
    const page = ficheWithBlocks(
      [
        [40, 380],
        [400, 780],
      ],
      [800, 860],
    )
    expect(ficheFootnotesVisibleForSlice(page, 400, 800)).toBe(false)
    expect(ficheFootnotesVisibleForSlice(page, 800, 1200)).toBe(true)
  })

  it('trimTrailingSupplementSliceStarts retire les tranches au-delà du contenu', () => {
    const page = document.createElement('article')
    page.className = 'ec-print-supplement-page ec-print-fiche'
    const tile = document.createElement('div')
    tile.className = 'ec-fiche-info__tile'
    page.appendChild(tile)

    page.getBoundingClientRect = () => ({
      top: 0,
      bottom: 720,
      left: 0,
      right: 400,
      width: 400,
      height: 720,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    })
    tile.getBoundingClientRect = () => ({
      top: 20,
      bottom: 700,
      left: 0,
      right: 400,
      width: 400,
      height: 680,
      x: 0,
      y: 20,
      toJSON: () => ({}),
    })
    Object.defineProperty(tile, 'offsetHeight', { configurable: true, value: 680 })

    const trimmed = trimTrailingSupplementSliceStarts(
      page,
      { sliceCount: 3, sliceStarts: [0, 400, 800] },
      300,
    )
    expect(trimmed.sliceStarts).toEqual([0, 400])
    expect(trimmed.sliceCount).toBe(2)
  })

  it('finalizeFicheParcelFootnoteSlicePlan limite à 2 tranches si le corps tient sur une feuille', () => {
    const page = document.createElement('article')
    page.className = 'ec-print-supplement-page ec-print-fiche'
    const tile = document.createElement('div')
    tile.className = 'ec-fiche-info__tile'
    const foot = document.createElement('div')
    foot.className = 'ec-print-fiche__footnote-callout'
    page.append(tile, foot)

    page.getBoundingClientRect = () => ({
      top: 0,
      bottom: 900,
      left: 0,
      right: 400,
      width: 400,
      height: 900,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    })
    tile.getBoundingClientRect = () => ({
      top: 40,
      bottom: 360,
      left: 0,
      right: 400,
      width: 400,
      height: 320,
      x: 0,
      y: 40,
      toJSON: () => ({}),
    })
    foot.getBoundingClientRect = () => ({
      top: 850,
      bottom: 900,
      left: 0,
      right: 400,
      width: 400,
      height: 50,
      x: 0,
      y: 850,
      toJSON: () => ({}),
    })
    Object.defineProperty(tile, 'offsetHeight', { configurable: true, value: 320 })
    Object.defineProperty(foot, 'offsetHeight', { configurable: true, value: 50 })

    const finalized = finalizeFicheParcelFootnoteSlicePlan(
      page,
      { sliceCount: 4, sliceStarts: [0, 400, 800, 1200] },
      400,
    )
    expect(finalized.sliceStarts).toEqual([0, 850])
    expect(finalized.sliceCount).toBe(2)
  })

  it('ficheFootnotesVisibleForSlice cible la tranche qui contient les encarts', () => {
    const page = document.createElement('article')
    page.className = 'ec-print-supplement-page ec-print-fiche'
    const foot = document.createElement('div')
    foot.className = 'ec-print-fiche__footnote-callout'
    page.appendChild(foot)
    page.getBoundingClientRect = () => ({
      top: 0,
      bottom: 900,
      left: 0,
      right: 400,
      width: 400,
      height: 900,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    })
    foot.getBoundingClientRect = () => ({
      top: 850,
      bottom: 900,
      left: 0,
      right: 400,
      width: 400,
      height: 50,
      x: 0,
      y: 850,
      toJSON: () => ({}),
    })
    Object.defineProperty(foot, 'offsetHeight', { configurable: true, value: 50 })

    expect(ficheFootnotesVisibleForSlice(page, 0, 600)).toBe(false)
    expect(ficheFootnotesVisibleForSlice(page, 600, 900)).toBe(true)
  })
})

describe('mesure sur l’aperçu réduit (transform: scale)', () => {
  it('coupe avant la ligne de légende à cheval, même sans layoutScale explicite', () => {
    // Page de 1000 px export affichée à ×0,1 : les rectangles écran sont 10× plus petits.
    const page = document.createElement('article')
    page.className = 'ec-print-supplement-page ec-print-legends'
    const item = document.createElement('li')
    item.className = 'ec-layer-legends__item'
    page.appendChild(item)
    Object.defineProperty(page, 'offsetWidth', { configurable: true, value: 1000 })
    Object.defineProperty(page, 'scrollHeight', { configurable: true, value: 1500 })
    Object.defineProperty(item, 'offsetHeight', { configurable: true, value: 200 })
    const rect = (top: number, height: number, width: number) => () =>
      ({
        top,
        bottom: top + height,
        left: 0,
        right: width,
        width,
        height,
        x: 0,
        y: top,
        toJSON: () => ({}),
      }) as DOMRect
    page.getBoundingClientRect = rect(0, 200, 100)
    item.getBoundingClientRect = rect(90, 20, 50)
    document.body.appendChild(page)
    try {
      // Ligne à 900–1100 px export : la 2e page doit commencer à 900, pas à 1000 (coupure uniforme).
      expect(measureSupplementSlicePlanFromPage(page, 1000).sliceStarts).toEqual([0, 900])
    } finally {
      page.remove()
    }
  })
})
