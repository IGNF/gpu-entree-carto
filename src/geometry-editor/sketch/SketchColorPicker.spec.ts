import { describe, expect, it, vi } from 'vitest'
import { SketchColorPicker } from './SketchColorPicker'

describe('SketchColorPicker', () => {
  it("l'input natif recouvre la pastille et met à jour la couleur", () => {
    const picker = new SketchColorPicker('Contour', '#000091')
    const pick = picker.root.querySelector('.ec-sketch-color__pick')!
    const native = pick.querySelector<HTMLInputElement>('input[type="color"]')!
    expect(pick.querySelector('.ec-sketch-color__swatch')).not.toBeNull()
    const onChange = vi.fn()
    picker.setOnChange(onChange)
    native.value = '#ff0000'
    native.dispatchEvent(new Event('input'))
    expect(onChange).toHaveBeenCalled()
    expect(picker.getValue()).toContain('255, 0, 0')
  })
})
