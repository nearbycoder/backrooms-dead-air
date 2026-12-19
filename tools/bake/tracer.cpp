#include "rays.hpp"
vector<Quad> lights;
vector<float> cdf;
V sky,sun,sunColor;
float ceiling; float cx,cz,radius,glassY;
bool hasSun=false;
// Directional irradiance. A baked RGB value alone leaves a bump-mapped
// wall looking painted on whenever the flashlight is off. Accumulate the
// change of the cosine term with normal direction along the very same paths.
struct Energy {
  V direct,indirect,gradD,gradI;
  float sunlit=0,contact=0;
  uint32_t lamps=0;
};
struct Lobe {
  V faces[6]{};
  void add(V rgb,V dir) {
    for(int k=0;k<3;k++)
      faces[2*k+(dir[k]<0)]+=rgb*(4.f*abs(dir[k]));
  }
};
struct Cube { Lobe direct,indirect; };
float sceneScale=1.f;
V gradient(V dir,V power,V n){
  // Bound the variance of the estimator very near the horizon.
  return dir*(luminance(power)/max(.132f,dot(dir,n)));
}
// The glazing, projected sun and indirect spectrum all share this polar drawing.
V transmission(V p){
  if(radius<=0||p.y>glassY||sun.y<=0)return one;
  V q=p+sun*((glassY-p.y)/sun.y);
  float x=(q.x-cx)/radius,z=(q.z-cz)/radius;
  float r=sqrtf(x*x+z*z);if(r>1)return one;
  float a=atan2f(z,x);
  float arc=.48f+.26f*cosf(a*8);
  if(abs(r-arc)<.018f||abs(r-.83f)<.015f||abs(r-.15f)<.02f||abs(sinf(8*a))*r<.026f)return {.04f,.03f,.03f};
  if(r<.15f||r>.83f)return {1,.52f,.064f};
  if(r<arc)return {.12f,.46f,1};
  return cosf(a*8)<0?V{.08f,.9f,.61f}:V{1,.135f,.22f};
}
V skyLight(V p,V d) {
  if(abs(p.x)>11.94f||abs(p.z)>11.94f)return sky*.15f;
  return sky*(d.y>0?.45f+.55f*d.y:.12f);
}
V directSun(V p,V n,bool probe=false){
  float scale=probe?.25f:dot(n,sun);
  if(!hasSun||scale<=0||!tree.clear(p,sun))return {};
  return transmission(p)*sunColor*scale;
}
V areaLight(const Quad& q,V p,V n,float u,float v,bool probe,V* direction=nullptr){
  V ray=q.p+q.u*(u-.5f)+q.v*(v-.5f)-p;
  float l2=dot(ray,ray);float l=sqrtf(max(1.e-9f,l2));
  V dir=ray/l;
  if(direction)*direction=dir;
  float cos1=probe?.25f:dot(n,dir), cos2=-dot(q.n,dir);
  if(cos1<=0||cos2<=0)return {};
  float weight=cos1*cos2*q.area/(Pi*l2+.12f*q.area);
  if(weight<.00001f||!tree.clear(p,dir,l-.003f))return {};
  return q.albedo*weight;
}
void fixtureLight(V p,V n,RNG& rng,int steps,Energy& e,Cube* cube){
  bool probe=cube!=nullptr;
  for(size_t index=0;index<lights.size();index++){
    auto &q=lights[index];
    V d=q.p-p;
    if(dot(q.n,d)>=0||(!probe&&dot(n,d)<-(abs(dot(n,q.u))+abs(dot(n,q.v)))*.5f))continue;
    float r2=dot(d,d);
    int samples=clamp(int(steps*25/(r2+3)),1,steps);
    V term{},flux{};float s=rng.next();
    for(int j=0;j<samples;j++){
      float v=vdc(j)+s;
      V d;
      V rgb=areaLight(q,p,n,(j+rng.next())/samples,v-floorf(v),probe,&d);
      term+=rgb;
      if(cube)cube->direct.add(rgb/float(samples),d);
      else flux+=gradient(d,rgb,n);
    }
    e.direct+=term/float(samples);
    e.gradD+=flux/float(samples);
    // Bits belong to fixture indices in the room, independent of the
    // view-dependent selection used by the reflection shader.
    if(index<31 && luminance(term)>.000001f)e.lamps|=1u<<index;
  }
}
V bounceLight(V p,V n,RNG &rng){
  V result=directSun(p,n);
  if(!lights.empty()){
    float f=rng.next()*cdf.back();
    int i=min(int(cdf.size())-1,int(lower_bound(cdf.begin(),cdf.end(),f)-cdf.begin()));
    float rescale=cdf.back()/(cdf[i]-(i?cdf[i-1]:0));
    result+=lo(areaLight(lights[i],p,n,rng.next(),rng.next(),false)*rescale,one*12.f);
  }
  return result;
}
Energy sample(V p,V n,int spp,int depth,uint32_t seed,Cube* cube){
  const bool probe=cube!=nullptr;
  RNG rng{mixBits(seed+1)|1u};
  Frame surface(n);
  Energy e;
  if(!probe)p+=n*.009f;
  fixtureLight(p,n,rng,clamp(spp/6,6,96),e,cube);
  if(hasSun && (probe||dot(n,sun)>0)&&tree.clear(p,sun))e.sunlit=1;
  const float angle=rng.next();
  V first{},rest{},flux{},bounce{};
  for(int j=0;j<spp;j++){
    float t=(j+rng.next())/spp,phi=vdc(j)+angle;
    V d=surface.cosine(t,phi);
    if(probe){float y=t*2-1,w=sqrtf(max(0.f,1-y*y)); d={cosf(phi*2*Pi)*w,y,sinf(phi*2*Pi)*w};}
    V incoming=d,o=p,weight=one,path{};
    for(int k=0;k<=depth;k++){
      float dist=farClip;
      int id=tree.hit<false>({o,d},dist);
      if(id<0){
        V L=skyLight(o,d);
        if(k==0){
          first+=L;
          if(probe)cube->direct.add(L/float(spp),d);
          else flux+=gradient(d,L,n);
        }else{
          V energy=weight*L;
          rest+=energy;path+=energy;
        }
        break;
      }
      if(k==0 && !probe){
        float contact=max(0.f,1.f-dist/(.96f*sceneScale));
        e.contact+=contact*contact;
      }
      if(k==depth)break;
      const Quad& q=tree.quads[id];
      V N=dot(q.n,d)<0?q.n:-q.n;
      o=o+d*dist+N*.008f;
      weight=weight*q.albedo;
      V energy=weight*bounceLight(o,N,rng);
      rest+=energy;path+=energy;
      if(k>=1){
        float prob=clamp(max(max(weight.x,weight.y),weight.z),.12f,.9f);
        if(rng.next()>=prob)break;
        weight=weight/prob;
      }
      d=Frame(N).cosine(rng.next(),rng.next());
    }
    if(probe)cube->indirect.add(path/float(spp),incoming);
    else bounce+=gradient(incoming,path,n);
  }
  e.contact/=float(spp);
  e.gradD+=flux/float(spp);
  e.gradI=bounce/float(spp);
  e.direct+=first/float(spp);
  e.indirect=rest/float(spp);
  return e;
}
int main(int argc,char**argv){
  if(argc<5){cerr<<"usage: trace input output samples bounces\n";return 1;}
  ifstream f(argv[1]);
  int w,h,nx,ny,count,lightCount;
  f>>w>>h>>nx>>ny>>ceiling>>sky>>sun>>sunColor>>cx>>cz>>radius>>glassY>>count>>lightCount>>sceneScale;
  hasSun=length(sunColor)>.001f;sun=norm(sun);
  vector<Quad> maps;
  for(int i=0;i<count;i++){
    Quad q;int trace;
    f>>q.p>>q.u>>q.v>>q.albedo>>trace>>q.x>>q.y>>q.w>>q.h;
    q.init();if(trace)tree.quads.push_back(q);if(q.w>0)maps.push_back(q);
  }
  for(int i=0;i<lightCount;i++){
    Quad q;f>>q.p>>q.u>>q.v>>q.albedo;q.init();
    lights.push_back(q);
    cdf.push_back((cdf.empty()?0:cdf.back())+max(.001f,luminance(q.albedo)*q.area));
  }
  if(!f||w<1||h<1||maps.empty())throw runtime_error("invalid scene");
  tree.build(0,tree.quads.size());
  int spp=stoi(argv[3]),depth=stoi(argv[4]);
  if(w!=512||nx!=16||ny!=6)throw runtime_error("unsupported probe layout");
  vector<Energy> pixels(w*h);
  vector<Cube> probes(nx*nx*ny);
  struct Job{int q,j;};vector<Job> jobs;
  for(int i=0;i<(int)maps.size();i++)for(int j=0;j<maps[i].h;j++)jobs.push_back({i,j});
  auto start=chrono::steady_clock::now();
  #pragma omp parallel for schedule(dynamic,1)
  for(size_t k=0;k<jobs.size();k++){
    auto job=jobs[k];auto& q=maps[job.q];
    int j=job.j;
    for(int i=0;i<q.w;i++){
      V p=q.p+q.u*((i+.5f)/q.w-.5f)+q.v*((j+.5f)/q.h-.5f);
      int id=q.x+i+w*(q.y+j);
      pixels[id]=sample(p,q.n,spp,depth,id,nullptr);
    }
  }
  #pragma omp parallel for schedule(dynamic,8)
  for(int i=0;i<nx*nx*ny;i++){
    int x=i%nx,z=(i/nx)%nx,y=i/(nx*nx);
    V p={24.f*((x+.5f)/nx-.5f),.18f+(min(ceiling,9.f)-.36f)*y/(ny-1),24.f*((z+.5f)/nx-.5f)};
    pixels[i]=sample(p,{0,1,0},max(64,spp),depth,1234567+i,&probes[i]);
  }
  // Keep the direct layer sharp. Denoise the indirect irradiance within each
  // chart only. Replicate chart borders to protect bilinear interpolation.
  auto out=pixels;
  for(auto&q:maps){
    int r=spp>=256?1:2;
    for(int y=-1;y<=q.h;y++)for(int x=-1;x<=q.w;x++){
      int i=clamp(x,0,q.w-1),j=clamp(y,0,q.h-1);
      int idx=q.x+i+w*(q.y+j);
      auto e=pixels[idx];V sum{},grad{};float wt=0;
      for(int b=max(-j,-r);b<=min(q.h-1-j,r);b++)for(int a=max(-i,-r);a<=min(q.w-1-i,r);a++){
        auto &tap=pixels[idx+b*w+a];
        float dl=abs(luminance(tap.direct)-luminance(e.direct));
        float weight=1.f/(1+float(a*a+b*b)*.85f+dl*6.f);
        sum+=tap.indirect*weight;grad+=tap.gradI*weight;wt+=weight;
      }
      e.indirect=sum/wt;e.gradI=grad/wt;
      out[q.x+x+w*(q.y+y)]=e;
    }
  }
  // Four 512-wide slabs. The last 16 rows store 6 incoming directions
  // at each probe for direct and bounced irradiance, plus fixture masks.
  // Keep the two RGB layers contiguous in the raw file for hinge deltas.
  int layer=w*h;
  vector<uint8_t> encoded(4*(4*layer+4*w*nx),0);
  auto put=[&](int offset,V v,float a){
    int i=offset*4;
    for(int k=0;k<3;k++)encoded[i+k]=clamp(int(255.f*sqrtf(max(0.f,v[k])*.25f)+.5f),0,255);
    encoded[i+3]=clamp(int(127+128*a),0,255);
  };
  auto mask=[&](int offset,uint32_t value){
    value|=0x80000000u; // lossless WebP may omit RGB where alpha is zero
    for(int j=0;j<4;j++)encoded[4*offset+j]=(value>>(j*8))&255;
  };
  for(int i=0;i<layer;i++){
    const auto& e=out[i];
    put(i,e.direct,e.sunlit);
    put(i+layer,e.indirect,1);
    encoded[(i+layer)*4+3]=255-2*int(.5f+min(1.f,e.contact)*63);
    mask(i+3*layer,e.lamps);
  }
  for(const auto&q:maps){
    V tangent=norm(cross(abs(q.n.y)>.8f?V{0,0,-1}:V{0,1,0},q.n));
    V bitangent=cross(q.n,tangent);
    for(int y=-1;y<=q.h;y++)for(int x=-1;x<=q.w;x++){
      int at=q.x+x+w*(q.y+y);
      const auto& e=out[at];
      auto slope=[&](int channel,V flow,V energy){
        // Quantize fractional derivatives to 1/16 per radian. The floor in
        // the normalization keeps unlit surfaces from amplifying Monte Carlo noise.
        V g=flow/(luminance(energy)+.008f);
        int start=(at+layer*2)*4+channel;
        encoded[start]=128+clamp(int(roundf(dot(tangent,g)*16.f)),-76,76);
        encoded[start+1]=128+clamp(int(roundf(dot(bitangent,g)*16.f)),-76,76);
      };
      slope(0,e.gradD,e.direct);
      slope(2,e.gradI,e.indirect);
    }
  }
  for(int i=0;i<nx*nx*ny;i++){
    int x=i%nx,z=(i/nx)%nx,y=i/(nx*nx);
    int start=layer*4+z*w*4+x+y*nx;
    for(int face=0;face<6;face++){
      put(start+face*nx*ny,probes[i].direct.faces[face],1);
      put(start+(face+6)*nx*ny,probes[i].indirect.faces[face],1);
    }
    mask(start+12*nx*ny,pixels[i].lamps);
  }
  ofstream raw(argv[2],ios::binary);raw.write((char*)encoded.data(),encoded.size());
  auto dt=chrono::duration<double>(chrono::steady_clock::now()-start).count();
  cout<<maps.size()<<" charts, "<<tree.quads.size()<<" traceable quads, "<<lights.size()<<" lamps, "<<w<<"x"<<h<<" x4, "<<spp<<" spp, "<<dt<<"s\n";
}
