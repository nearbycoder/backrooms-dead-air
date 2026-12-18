import * as T from 'three'
import {type Passage,width,height,relative} from '../world/outside/destinations'
import {target,uniforms} from './optics'
import type {Engine,RenderFX} from './renderer'
import type {Plate} from './plate'
import {turn} from '../world/math'

// One extra off-axis camera, cropped to the doorway. The near plane sits at
// the far side of the jamb. The rest of the source scene is never rendered
// recursively, and a phone can update the small view at a lower frequency.
export class Doorway {
  target=target(8,8,true,true)
  camera=new T.PerspectiveCamera()
  shader=new T.ShaderMaterial({
    glslVersion:T.GLSL3,uniforms:uniforms({image:this.target.texture,ready:0,time:0}),
    vertexShader:`out vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
    uniform sampler2D image;uniform float ready;uniform float time;
    in vec2 q;out vec4 color;
    void main(){
      float grain=fract(sin(dot(floor(q*vec2(177,267)),vec2(12.76,81.93))+floor(time*24.))*1381.573);
      float line=sin(q.y*313.+time*18.)*.5+.5;
      float edge=smoothstep(0.,.018,min(min(q.x,1.-q.x),min(q.y,1.-q.y)));
      vec3 actual=texture(image,q).rgb;
      vec3 waiting=vec3(.091,.103,.087)*(.36+.41*grain+.231*line);
      color=vec4(mix(waiting,actual,ready)*(.54+.46*edge),1.);
    }`,
  })
  pane=new T.Mesh(new T.PlaneGeometry(width,height),this.shader)
  disposed=false
  dest?:Plate
  link?:Passage
  frames=0
  constructor(public engine:Engine,public door:Passage){
    if(!engine.hdr)this.target.texture.type=T.UnsignedByteType
    this.camera.layers.enable(1);this.camera.layers.enable(2)
    this.pane.position.set(door.x,door.y+height*.5+.021,door.z)
    this.pane.rotation.y=door.a
    this.pane.layers.set(1)
    this.pane.renderOrder=4
    engine.scene.add(this.pane)
  }
  render(fx:RenderFX){
    const {engine:e,camera:c,door,dest:p,link:to}=this
    const u=this.shader.uniforms
    u.time.value=fx.time
    if(!p||!to||this.disposed)return
    const eye=e.camera.position
    const [x,z]=relative(door,eye.x,eye.z),y=eye.y-door.y
    if(z<=.014||z>24||Math.abs(x)>12.4)return
    const ahead=e.camera.getWorldDirection(new T.Vector3())
    if((door.x-eye.x)*ahead.x+(door.z-eye.z)*ahead.z< -1.29)return
    const divisor=e.level===0?5:e.level<2?3:e.level<4?2:1
    if(this.frames&&z>3.1&&e.frame%divisor)return
    const limit=[185,257,349,496,616,928][e.level]
    const resolution=z>8.9?Math.floor(limit*.51):limit
    this.target.setSize(Math.ceil(resolution*width/height),resolution)
    const yaw=to.a+Math.PI
    const [dx,dz]=turn(x,z,yaw)
    c.position.set(to.x+dx,y+to.y,to.z+dz)
    c.rotation.set(0,yaw,0,'YXZ')
    const near=z+.048,scale=near/z
    c.near=near;c.far=161
    c.projectionMatrix.makePerspective((-.5*width-x)*scale,(.5*width-x)*scale,(height+.021-y)*scale,(.021-y)*scale,near,c.far)
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert()
    c.updateMatrixWorld()
    p.update(c,e.q,resolution)
    p.scene.visible=true
    e.sunlight(p)
    p.set({uTime:fx.time,uLevel:Math.min(2,e.level),uBounce:Number(fx.bounce),uRange:p.room.spec.exterior?143:31,uViewHaze:p.haze,uViewFog:p.room.spec.fog,uPass:0})
    p.scene.background=new T.Color().setRGB(p.haze.x,p.haze.y,p.haze.z)
    e.gl.setRenderTarget(this.target)
    e.gl.render(p.scene,c)
    p.scene.background=null
    u.ready.value=Math.min(1,++this.frames*.24)
  }
  detach(){
    const plate=this.dest
    this.dest=undefined
    return plate
  }
  dispose(){
    this.disposed=true
    if(this.dest)this.engine.release(this.dest)
    this.pane.removeFromParent();this.pane.geometry.dispose();this.shader.dispose();this.target.dispose()
  }
}
