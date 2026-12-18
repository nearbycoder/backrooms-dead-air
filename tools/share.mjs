// A social card using the same lockup, masks and artwork as the landing page.
import { browser, local, monitor } from '../tests/browser.mjs'
const b = await browser()
try {
  const p = await b.newPage({ viewport: { width: 1200, height: 630 } })
  const errors = monitor(p)
  await p.goto(local, { waitUntil: 'networkidle' })
  await p.addStyleTag({
    content: `
  nav,.foot,.calls{display:none!important}
  #home{justify-content:center!important}
  .hero{padding:0 0 0 1px}
  .mast{position:absolute;top:51px}
  .brand{font-size:26px;gap:12px}
  .genre{font-size:14px;gap:13px}
  h1{font-size:143px;margin-top:15px}
  #pitch{font-size:20px;line-height:1.51}
  .noise{animation:none}
  `,
  })
  await p.evaluate(async () => {
    await document.fonts.ready
    await document.querySelector('#cover').decode()
  })
  await p.screenshot({ path: 'public/media/share.jpg', quality: 93 })
  if (errors.length) throw Error(errors.join('\n'))
} finally {
  await b.close()
}
