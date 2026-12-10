/**
 * @vitest-environment jsdom
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { swapSvgLogosForPng } from '@/lib/map/print/drawPrintAttribution'

function stubImage(loads: boolean): void {
  vi.stubGlobal(
    'Image',
    class {
      onload: () => void = () => {}
      onerror: () => void = () => {}
      set src(_v: string) {
        queueMicrotask(() => (loads ? this.onload() : this.onerror()))
      }
    },
  )
}

function logoRoot(): HTMLElement {
  const root = document.createElement('div')
  root.innerHTML = '<img src="http://x/img/logos/logo-ign.svg">'
  const img = root.querySelector('img') as HTMLImageElement
  img.decode = () => Promise.resolve()
  return root
}

afterEach(() => vi.unstubAllGlobals())

describe('swapSvgLogosForPng', () => {
  it('remplace le SVG par le PNG quand il se charge', async () => {
    stubImage(true)
    const root = logoRoot()
    await swapSvgLogosForPng(root)
    expect(root.querySelector('img')?.src).toBe('http://x/img/logos/logo-ign.png')
  })

  it('garde le SVG quand le PNG est introuvable', async () => {
    stubImage(false)
    const root = logoRoot()
    await swapSvgLogosForPng(root)
    expect(root.querySelector('img')?.src).toBe('http://x/img/logos/logo-ign.svg')
  })
})
