/** A picture ready to send: a small JPEG, without the location a camera may have saved in it. */
export type Shot = { data: string; w: number; h: number }
export const src = (data: string) => `data:image/jpeg;base64,${data}`

const LIMIT = 340_000 // characters; the database refuses anything over 480,000

export async function shrink(file: Blob): Promise<Shot> {
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode().catch(() => { throw new Error('That picture could not be opened. Try a JPG or PNG.') })
    for (const [side, quality] of [[1280, 0.76], [1080, 0.66], [860, 0.6], [640, 0.5]]) {
      const k = Math.min(1, side / Math.max(img.naturalWidth, img.naturalHeight))
      const c = document.createElement('canvas')
      c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k))
      const g = c.getContext('2d')!
      g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height) // see-through pictures turn black without this
      g.drawImage(img, 0, 0, c.width, c.height)
      const data = c.toDataURL('image/jpeg', quality).split(',')[1]
      if (data.length <= LIMIT) return { data, w: c.width, h: c.height }
    }
    throw new Error('That picture is too big to send. Try a smaller one.')
  } finally { URL.revokeObjectURL(url) }
}
