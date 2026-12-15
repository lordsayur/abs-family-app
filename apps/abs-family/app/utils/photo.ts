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
