#include "irradiance.hpp"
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
