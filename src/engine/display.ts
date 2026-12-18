// WebGL draws the scene in half-float linear light. On a compatible HDR display
// the last pass encodes the SDR image and a highlight shoulder in a transfer
// canvas. WebGPU expands them back to extended range without CPU readbacks.
const shader = `
@group(0) @binding(0) var image:texture_2d<f32>;
@vertex fn vertex(@builtin(vertex_index) id:u32)->@builtin(position) vec4f {
  let pos=array<vec2f,3>(vec2f(-1,-1),vec2f(3,-1),vec2f(-1,3));
  return vec4f(pos[id],0,1);
}
@fragment fn fragment(@builtin(position) p:vec4f)->@location(0) vec4f {
  let encoded=textureLoad(image,vec2i(p.xy),0).rgb;
  let white=vec3f(1.);
  let shoulder=max(vec3f(0.),(encoded-.77)/.23);
  return vec4f(min(encoded/.77,white)+1.34*shoulder*shoulder,1.);
}`
export function offersHDR() {
  return !!navigator.gpu && matchMedia('(dynamic-range: high)').matches
}
export class ExtendedDisplay {
  canvas = document.createElement('canvas')
  ctx?: GPUCanvasContext
  device?: GPUDevice
  pipeline?: GPURenderPipeline
  transfer?: GPUTexture
  binding?: GPUBindGroup
  requested = false
  ready = false
  failed = false
  ticket = 0
  constructor(public source: HTMLCanvasElement) {
    this.canvas.className = 'extended'
    this.canvas.setAttribute('aria-hidden', 'true')
  }
  stop() {
    this.ticket++
    this.ready = false
    this.canvas.remove()
    this.transfer?.destroy()
    this.transfer = undefined
    this.binding = undefined
    this.pipeline = undefined
    this.ctx?.unconfigure()
    this.device?.destroy()
    this.device = undefined
  }
  async enable(on: boolean, rerender: () => void) {
    if (this.requested === on) return
    this.requested = on
    this.failed = false
    this.stop()
    if (!on || !offersHDR()) return
    const ticket = this.ticket
    const failure = () => {
      if (ticket !== this.ticket) return
      this.stop()
      this.failed = true
      rerender()
    }
    try {
      const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' })
      if (ticket !== this.ticket) return
      if (!adapter) {
        failure()
        return
      }
      const device = await adapter.requestDevice()
      if (ticket !== this.ticket) {
        device.destroy()
        return
      }
      this.device = device
      device.lost.then(failure)
      device.onuncapturederror = failure
      const context = this.canvas.getContext('webgpu')
      if (!context) {
        failure()
        return
      }
      this.ctx = context
      const format = 'rgba16float'
      context.configure({
        device,
        format,
        alphaMode: 'opaque',
        colorSpace: 'srgb',
        toneMapping: { mode: 'extended' },
        usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC,
      })
      if (context.getConfiguration?.()?.toneMapping?.mode !== 'extended') {
        failure()
        return
      }
      const module = device.createShaderModule({ code: shader })
      const pipeline = await device.createRenderPipelineAsync({
        layout: 'auto',
        vertex: { module, entryPoint: 'vertex' },
        fragment: { module, entryPoint: 'fragment', targets: [{ format }] },
      })
      if (ticket !== this.ticket) return
      this.pipeline = pipeline
      this.source.after(this.canvas)
      this.ready = true
      rerender()
    } catch {
      failure()
    }
  }
  present() {
    const { source, canvas, device, ctx, pipeline } = this
    if (!this.ready || !device || !ctx || !pipeline) return false
    try {
      const w = source.width,
        h = source.height
      if (!this.transfer || canvas.width !== w || canvas.height !== h) {
        canvas.width = w
        canvas.height = h
        this.transfer?.destroy()
        this.transfer = device.createTexture({
          size: [w, h],
          format: 'rgba8unorm',
          usage:
            GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT,
        })
        this.binding = device.createBindGroup({
          layout: pipeline.getBindGroupLayout(0),
          entries: [{ binding: 0, resource: this.transfer.createView() }],
        })
      }
      device.queue.copyExternalImageToTexture({ source }, { texture: this.transfer }, [w, h])
      const encoder = device.createCommandEncoder()
      const pass = encoder.beginRenderPass({
        colorAttachments: [
          {
            view: ctx.getCurrentTexture().createView(),
            loadOp: 'clear',
            storeOp: 'store',
            clearValue: [0, 0, 0, 1],
          },
        ],
      })
      pass.setPipeline(pipeline)
      pass.setBindGroup(0, this.binding!)
      pass.draw(3)
      pass.end()
      device.queue.submit([encoder.finish()])
      return true
    } catch {
      this.stop()
      this.failed = true
      return false
    }
  }
}
