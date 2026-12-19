import { chromium, firefox, webkit } from 'playwright'
import fs from 'node:fs'
export const local = process.env.SITE || 'http://127.0.0.1:5173/'
export async function browser() {
  if (process.env.ENGINE === 'webkit') return webkit.launch()
  if (process.env.ENGINE === 'firefox')
    return firefox.launch({ firefoxUserPrefs: { 'webgl.force-enabled': true, 'webgl.disabled': false } })
  const chrome = process.env.CHROME || chromium.executablePath()
  const executablePath = fs.existsSync(chrome)
    ? chrome
    : fs.existsSync('/usr/bin/google-chrome-stable')
      ? '/usr/bin/google-chrome-stable'
      : undefined
  const args = process.env.CPU
    ? ['--enable-unsafe-swiftshader', '--use-angle=swiftshader']
    : ['--enable-gpu', '--use-angle=gl']
  if (process.env.VULKAN)
    args.push('--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-vulkan=native')
  return chromium.launch({ executablePath, args })
}
export function monitor(p) {
  const errors = []
  p.on('console', (m) => {
    if (m.type() === 'warning' || m.type() === 'error') console.log(m.text().slice(-1500))
    if (
      m.type() === 'error' ||
      /GL_INVALID_|WebGL: INVALID_|WebGL: OUT_OF_MEMORY|[Ff]ramebuffer is incomplete|Shader Error/.test(
        m.text(),
      )
    )
      errors.push(m.text())
  })
  p.on('pageerror', (e) => {
    console.log('page error', e.message, e.stack)
    errors.push(e.message)
  })
  p.on('requestfailed', (r) => {
    if (r.failure()?.errorText !== 'net::ERR_ABORTED') console.log(r.url(), r.failure())
  })
  return errors
}

// Send through page.addInitScript before loading the game. Keep WebGL 2
// running on the same GPU and exercise the path without float attachments.
export function byteColorBuffers() {
  const gl = WebGL2RenderingContext.prototype
  const extension = gl.getExtension
  gl.getExtension = function (name) {
    if (/^EXT_color_buffer_(half_)?float$/i.test(name)) return null
    return extension.call(this, name)
  }
}
