import * as T from 'three'
import {rubblePatches,flakesPerCluster,clusters,type RubblePatch} from '../world/rubble'
import type {Room} from '../world/room'
import vertexShader from './shaders/flake.vert?raw'
import fragmentShader from './shaders/room.frag?raw'
import type {Preset} from './quality'

// Per-group instancing advances the patch attribute once per entire pile.
// Even the maximum detail level never allocates a 2.4 million element array.
const levels=[8,24,64,144,352,896,2048,4864,flakesPerCluster]
function group(count:number,mat:T.ShaderMaterial){
  const geo=new T.InstancedBufferGeometry()
  const p=new T.InstancedBufferAttribute(new Float32Array(4*clusters),4,false,count)
  const size=new T.InstancedBufferAttribute(new Float32Array(clusters).fill(count),1,false,count)
  p.setUsage(T.DynamicDrawUsage)
  geo.setAttribute('groupPos',p)
  geo.setAttribute('groupSize',size)
  const a=[-.48,0,-.31],b=[-.31,0,.45],c=[.52,0,-.159],top=[-.166,.382,.068]
  geo.setAttribute('position',new T.Float32BufferAttribute([...a,...b,...top,...b,...c,...top,...c,...a,...top],3))
  geo.computeVertexNormals()
  const mesh=new T.Mesh(geo,mat)
  geo.instanceCount=0
  mesh.layers.set(1)
  mesh.frustumCulled=false
  mesh.visible=false
  return {geo,mesh,p,count,used:0}
}
export class Rubble{
  private mat:T.ShaderMaterial
  private groups:ReturnType<typeof group>[]
  private patches:RubblePatch[]
  private matrix=new T.Matrix4()
  private frustum=new T.Frustum()
  private limit=new T.Sphere()
  visible=0
  constructor(room:Room,public scene:T.Object3D,shader:T.ShaderMaterial){
    this.patches=rubblePatches(room)
    this.mat=new T.ShaderMaterial({glslVersion:T.GLSL3,uniforms:shader.uniforms,side:T.DoubleSide,vertexShader,fragmentShader})
    this.groups=levels.map(level=>group(level,this.mat))
    for(const item of this.groups)scene.add(item.mesh)
  }
  update(camera:T.PerspectiveCamera,local:T.Vector3,q:Preset,height:number,near:boolean){
    this.visible=0
    for(const g of this.groups){g.mesh.visible=false;g.used=0}
    if(!near||q.grit<.5)return
    const pixels=height*camera.projectionMatrix.elements[5]*.5
    const m=this.matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(this.scene.matrixWorld)
    this.frustum.setFromProjectionMatrix(m)
    const threshold=.964/q.grit
    for(const patch of this.patches){
      const {x,y,z,r}=patch
      this.limit.center.set(x,y,z);this.limit.radius=r+.025
      if(!this.frustum.intersectsSphere(this.limit))continue
      const distance=Math.max(.5,local.distanceTo(this.limit.center)-r*.71)
      // Inverse of the width distribution in flake.vert.
      const minWidth=threshold*distance/pixels
      if(minWidth>.01018)continue
      const count=(.010/Math.max(.00001,minWidth-.00018)-1)/.017
      const g=this.groups.find(g=>g.count>=count)??this.groups[this.groups.length-1]
      g.p.setXYZW(g.used++,x,y,z,r)
    }
    for(const g of this.groups)if(g.used){
      g.mesh.visible=true;g.p.needsUpdate=true
      g.geo.instanceCount=g.used*g.count
      this.visible+=g.geo.instanceCount
    }
  }
  dispose(){
    for(const g of this.groups)g.geo.dispose()
    this.mat.dispose()
  }
}
