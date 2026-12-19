// Fetch the body under the same deadline as the headers. This also covers a
// stalled transfer with a valid HTTP status when a phone changes networks.
export async function asset(url: string, seconds = 20, background = false) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), seconds * 1000)
  try {
    const response = await fetch(url, { signal: controller.signal, priority: background ? 'low' : 'auto' })
    if (!response.ok) throw new Error('Unavailable asset ' + url + ' (' + response.status + ')')
    return await response.blob()
  } finally {
    clearTimeout(timer)
  }
}
