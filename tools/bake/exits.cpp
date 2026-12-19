// Baked light arriving at the open face of an exterior door. The maze on
// the receiving side is only known at run time. Match scene.ts units here.
#include "irradiance.hpp"

int main(){
  int w,h,nx,ny,count,lightCount;
  float width,height,z,y0;
  int cols,rows,spp,bounces;
  cin>>width>>height>>z>>y0>>cols>>rows>>spp>>bounces;
  cin>>w>>h>>nx>>ny>>ceiling>>sky>>sun>>sunColor>>cx>>cz>>radius>>glassY>>count>>lightCount>>sceneScale;
  hasSun=length(sunColor)>.001f;
  sun=norm(sun);
  for(int i=0;i<count;i++){
    Quad q;int trace;
    cin>>q.p>>q.u>>q.v>>q.albedo>>trace>>q.x>>q.y>>q.w>>q.h;
    if(trace){q.init();tree.quads.push_back(q);}
  }
  for(int i=0;i<lightCount;i++){
    Quad q;
    cin>>q.p>>q.u>>q.v>>q.albedo;
    q.init();
    lights.push_back(q);
    cdf.push_back((cdf.empty()?0:cdf.back())+max(.001f,luminance(q.albedo)*q.area));
  }
  if(!cin||tree.quads.empty()||min(cols,rows)<1||spp<1)throw runtime_error("invalid exterior");
  tree.build(0,tree.quads.size());
  const auto opening=[=](float u,float v){
    return V{(u-.5f)*width,v*height+y0,z}*sceneScale;
  };

  // Integrate the hemisphere facing out of the doorway. Keep direct sky
  // separate from diffuse paths. The sun itself uses the mask below.
  constexpr int U=12,H=14;
  array<Energy,U*H> field;
  #pragma omp parallel for schedule(dynamic)
  for(int i=0;i<U*H;i++){
    V p=opening((i%U+.5f)/U,(i/U+.5f)/H);
    field[i]=sample(p,{0,0,-1},spp,bounces,i+61039,nullptr);
  }
  V direct{},bounce{};
  for(auto& item:field){
    direct+=item.direct/float(field.size());
    bounce+=item.indirect/float(field.size());
  }
  auto print=[](V v){cout<<v.x<<" "<<v.y<<" "<<v.z<<" ";};
  print(direct);
  print(bounce);

  // One ray bundle per cell. UV is oriented as seen from the hallway.
  // This includes the handrails and any structure between the sun and sill.
  vector<int> mask(rows*cols);
  if(hasSun&&sun.z<0){
    constexpr int samples=4;
    #pragma omp parallel for
    for(int i=0;i<cols*rows;i++){
      int open=0;
      for(int y=0;y<samples;y++)for(int x=0;x<samples;x++){
        V p=opening((i%cols+(x+.5f)/samples)/cols,(i/cols+(y+.5f)/samples)/rows);
        if(tree.clear(p,sun))open++;
      }
      mask[i]=roundf(open*255.f/(samples*samples));
    }
  }
  for(int m:mask)cout<<m<<" ";
  cout<<"\n";
}
