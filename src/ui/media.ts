export function media(file: string) {
  const version = import.meta.env.PROD ? '?cut=' + import.meta.env.MEDIA_VERSION : ''
  return './media/' + file + version
}
