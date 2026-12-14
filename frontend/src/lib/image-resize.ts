const MAX_BYTES = 70000
const START_SIDE = 800
const MIN_SIDE = 320
const QUALITY_STEPS = [0.8, 0.7, 0.6, 0.5, 0.4]

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const image = new Image()
    image.onload = () => {
      URL.revokeObjectURL(url)
      resolve(image)
    }
    image.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Image could not be loaded.'))
    }
    image.src = url
  })
}

function canvasToBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality))
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () =>
      typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Unexpected result.'))
    reader.onerror = () => reject(reader.error ?? new Error('Image could not be read.'))
    reader.readAsDataURL(blob)
  })
}

/** Scales the picture down and re-encodes it as a JPEG that fits into the upload limit. */
export async function resizeImageToDataUrl(file: File): Promise<string> {
  const image = await loadImage(file)
  let side = START_SIDE

  while (side >= MIN_SIDE) {
    const scale = Math.min(1, side / Math.max(image.width, image.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(image.width * scale))
    canvas.height = Math.max(1, Math.round(image.height * scale))

    const context = canvas.getContext('2d')
    if (!context) throw new Error('Canvas is not supported.')
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(image, 0, 0, canvas.width, canvas.height)

    for (const quality of QUALITY_STEPS) {
      const blob = await canvasToBlob(canvas, quality)
      if (blob && blob.size <= MAX_BYTES) return blobToDataUrl(blob)
    }
    side = Math.round(side * 0.75)
  }

  throw new Error('Image is too large.')
}