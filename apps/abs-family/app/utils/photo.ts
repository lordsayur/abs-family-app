const SIZE = 256

/** Centre-crops to a square and shrinks to 256px JPEG (~20KB), so uploads are fast even on a phone connection. */
export const shrinkPhoto = async (file: File): Promise<Blob> => {
  const img = await createImageBitmap(file)
  const side = Math.min(img.width, img.height)
  const c = document.createElement('canvas')
  c.width = c.height = SIZE
  c.getContext('2d')!.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, SIZE, SIZE)
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('Could not read that picture.'))), 'image/jpeg', 0.85))
}

/** Uploads a photo and returns its public address. Each upload gets a new name, so old copies never linger in caches. */
export const uploadPhoto = async (memberId: string, file: File) => {
  if (!file.type.startsWith('image/')) throw new Error('Please choose a picture.')
  const sb = useSupabase()
  const path = `${memberId}-${Date.now()}.jpg`
  const { error } = await sb.storage.from('member-photos').upload(path, await shrinkPhoto(file), { contentType: 'image/jpeg' })
  if (error) throw new Error('Could not upload the photo. Check your connection and try again.')
  return sb.storage.from('member-photos').getPublicUrl(path).data.publicUrl
}

const EVENT_IMAGE_MAX = 1280

/** Shrinks a picture to at most 1280px on its long side (JPEG, white behind transparency) and uploads it for an event's details. */
export const uploadEventImage = async (file: File) => {
  if (!file.type.startsWith('image/')) throw new Error('Please choose a picture.')
  const img = await createImageBitmap(file)
  const k = Math.min(1, EVENT_IMAGE_MAX / Math.max(img.width, img.height))
  const c = document.createElement('canvas')
  c.width = Math.round(img.width * k)
  c.height = Math.round(img.height * k)
  const g = c.getContext('2d')!
  g.fillStyle = '#fff'
  g.fillRect(0, 0, c.width, c.height)
  g.drawImage(img, 0, 0, c.width, c.height)
  const blob = await new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('Could not read that picture.'))), 'image/jpeg', 0.82))
  const sb = useSupabase()
  const path = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`
  const { error } = await sb.storage.from('event-images').upload(path, blob, { contentType: 'image/jpeg' })
  if (error) throw new Error('Could not upload the picture. Check your connection and try again.')
  return sb.storage.from('event-images').getPublicUrl(path).data.publicUrl
}
