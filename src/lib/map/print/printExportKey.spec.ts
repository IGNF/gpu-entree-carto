import { describe, expect, it } from 'vitest'
import { buildPrintExportKey } from '@/lib/map/print/printExportKey'

describe('buildPrintExportKey', () => {
  const base = { form: { dpi: 96, printTitle: 'A' }, map: null, annexes: ['x'] }

  it('identique pour les mêmes valeurs', () => {
    expect(buildPrintExportKey({ ...base, form: { dpi: 96, printTitle: 'A' } })).toBe(
      buildPrintExportKey(base),
    )
  })

  it('change si une option ou une annexe change', () => {
    const key = buildPrintExportKey(base)
    expect(buildPrintExportKey({ ...base, form: { dpi: 300, printTitle: 'A' } })).not.toBe(key)
    expect(buildPrintExportKey({ ...base, annexes: ['y'] })).not.toBe(key)
  })
})
