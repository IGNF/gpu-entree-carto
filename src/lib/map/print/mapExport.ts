/**
 * Fusionne les canvas des couches d’une carte OL dans `targetCtx`.
 * `pixelRatio` : celui de la carte — les matrices CSS des couches sont en px CSS,
 * le canvas cible en px physiques.
 */
export interface MergeLayerOptions {
  /** Matrice (px physiques) appliquée avant celle de chaque couche : recadrage / zoom (loupe tactile). */
  baseTransform?: readonly [number, number, number, number, number, number]
  /** Canvas à fusionner (ordre = empilement) ; défaut : couches `.ol-layer` seulement. */
  layerCanvases?: Iterable<Element>
  /** Multiplicateur d’opacité par canvas (ex. 0,5 pour estomper les features dans la loupe). */
  opacityFactor?: (canvas: HTMLCanvasElement) => number
}

export function mergeMapLayerCanvases(
  mapViewport: HTMLElement,
  targetCtx: CanvasRenderingContext2D,
  pixelRatio = 1,
  options: MergeLayerOptions = {},
): void {
  const { baseTransform, layerCanvases, opacityFactor } = options
  const applyLayerTransform = (m: number[]): void => {
    if (baseTransform) {
      targetCtx.setTransform(...baseTransform)
      targetCtx.transform(m[0], m[1], m[2], m[3], m[4], m[5])
    } else {
      targetCtx.setTransform(m[0], m[1], m[2], m[3], m[4], m[5])
    }
  }
  const canvases = Array.from(
    layerCanvases ?? mapViewport.querySelectorAll('.ol-layer canvas, canvas.ol-layer'),
  )
  targetCtx.setTransform(1, 0, 0, 1, 0, 0)
  targetCtx.clearRect(0, 0, targetCtx.canvas.width, targetCtx.canvas.height)

  canvases.forEach((layerCanvas) => {
    if (!(layerCanvas instanceof HTMLCanvasElement) || !layerCanvas.width || !layerCanvas.height) {
      return
    }
    const opacity = layerCanvas.parentElement?.style.opacity || layerCanvas.style.opacity
    targetCtx.globalAlpha =
      (opacity === '' ? 1 : Number(opacity)) * (opacityFactor?.(layerCanvas) ?? 1)
    const backgroundColor = layerCanvas.parentElement?.style.backgroundColor
    if (baseTransform) applyLayerTransform([pixelRatio, 0, 0, pixelRatio, 0, 0])
    if (backgroundColor) {
      targetCtx.fillStyle = backgroundColor
      targetCtx.fillRect(0, 0, layerCanvas.width, layerCanvas.height)
    }
    const transform = layerCanvas.style.transform
    if (transform) {
      const matrix = transform
        .match(/^matrix\(([^)]*)\)$/)?.[1]
        ?.split(',')
        .map(Number)
      if (matrix?.length === 6) {
        applyLayerTransform(matrix.map((v) => v * pixelRatio))
      }
    } else {
      const style = getComputedStyle(layerCanvas)
      const scaleX = parseFloat(style.width) / layerCanvas.width
      const scaleY = parseFloat(style.height) / layerCanvas.height
      applyLayerTransform([scaleX * pixelRatio, 0, 0, scaleY * pixelRatio, 0, 0])
    }
    targetCtx.drawImage(layerCanvas, 0, 0)
  })
  targetCtx.globalAlpha = 1
  targetCtx.setTransform(1, 0, 0, 1, 0, 0)
}
