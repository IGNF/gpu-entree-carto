/**
 * @vitest-environment jsdom
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { canShareExportFiles, deliverExportFiles } from '@/lib/map/print/printDelivery'

const file = new File(['%PDF'], 'carte.pdf', { type: 'application/pdf' })

function setup(opts: { coarse: boolean; canShare?: boolean; share?: () => Promise<void> }) {
  vi.stubGlobal('matchMedia', () => ({ matches: opts.coarse }))
  Object.assign(navigator, {
    canShare: opts.canShare === undefined ? undefined : () => opts.canShare,
    share: opts.share,
  })
}

afterEach(() => {
  vi.unstubAllGlobals()
  Object.assign(navigator, { canShare: undefined, share: undefined })
})

describe('canShareExportFiles', () => {
  it('téléphone avec partage de fichiers : oui', () => {
    setup({ coarse: true, canShare: true })
    expect(canShareExportFiles([file])).toBe(true)
  })

  it('ordinateur (souris) ou sans partage : non, téléchargement direct', () => {
    setup({ coarse: false, canShare: true })
    expect(canShareExportFiles([file])).toBe(false)
    setup({ coarse: true })
    expect(canShareExportFiles([file])).toBe(false)
  })
})

describe('deliverExportFiles', () => {
  it('partage refusé : téléchargement', async () => {
    const click = vi.fn()
    vi.stubGlobal('URL', { createObjectURL: () => 'blob:x', revokeObjectURL: () => {} })
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(click)
    setup({
      coarse: true,
      canShare: true,
      share: () => Promise.reject(new DOMException('no', 'NotAllowedError')),
    })
    expect(await deliverExportFiles([file])).toBe(true)
    expect(click).toHaveBeenCalledTimes(1)
  })

  it('ordinateur : téléchargement direct', async () => {
    const click = vi.fn()
    vi.stubGlobal('URL', { createObjectURL: () => 'blob:x', revokeObjectURL: () => {} })
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(click)
    setup({ coarse: false })
    await deliverExportFiles([file])
    expect(click).toHaveBeenCalledTimes(1)
  })

  it('annulé par l’utilisateur : rien d’autre', async () => {
    const click = vi.fn()
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(click)
    setup({
      coarse: true,
      canShare: true,
      share: () => Promise.reject(new DOMException('x', 'AbortError')),
    })
    expect(await deliverExportFiles([file])).toBe(false)
    expect(click).not.toHaveBeenCalled()
  })
})
