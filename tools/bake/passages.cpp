// Fraction of a surface's cosine-weighted hemisphere occupied by the
// opening into its next section. The neighbor is chosen at run time.
#include "rays.hpp"
struct Opening {
  V p{},right{},inward{};
  float width=0, height=0;
};
Opening openings[12];

// Integrate azimuth and sin(elevation). This remains well behaved a
// centimeter from the sill, where uniform samples on the opening miss
// nearly all of the incident energy. Angles in the local frame point
// from this receiver through the opening into the adjacent room.
float form(V p,V n,const Opening& s,float width,float x,float depth) {
  constexpr int U=6,H=5;
  float start=atan2f(-.5f*width-x,depth);
  float du=(atan2f(.5f*width-x,depth)-start)/U;
  float sum=0;
  for(int u=0;u<U;u++){
    float az=start+du*(u+.5f);
    V forward=s.right*sinf(az)-s.inward*cosf(az);
    float run=depth/cosf(az);
    float low=-p.y,high=s.height-p.y;
    low/=sqrtf(run*run+low*low);
    high/=sqrtf(run*run+high*high);
    float dy=(high-low)/H;
    for(int h=0;h<H;h++){
      float y=low+dy*(h+.5f), r=sqrtf(max(0.f,1-y*y));
      V ray=forward*r+V{0,y,0};
      float q=dot(n,ray);
      if(q>0 && tree.clear(p,ray,run/max(r,.00001f)))sum+=dy*q;
    }
  }
  return sum*du/Pi;
}
float roll(float x) {
  x=clamp(x,0.f,1.f);
  return x*x*(3-2*x);
}
uint8_t encode(float x) {
  return uint8_t(roundf(63*sqrtf(clamp(x,0.f,1.f))))*4;
}
void sample(V p,V n,uint8_t* out) {
  p+=n*.009f;
  bool axis=abs(p.x)>abs(p.z);
  float across=axis?p.z:p.x;
  int side=axis?(p.x>0?3:1):(p.z>0?2:0);
  int lane=clamp(int(roundf(across/7.2f)),-1,1);
  const Opening& s=openings[side*3+lane+1];
  if(s.width<=0)return;
  float depth=dot(p-s.p,s.inward),x=dot(p-s.p,s.right);
  if(depth<=.001f||depth>=4.85f||abs(x)>3.6f||p.y>s.height+3)return;
  float fade=roll((4.85f-depth)/1.45f)*roll((3.6f-abs(x))/.86f);
  // A wall or floor at the diagonal could face either side. Fade to
  // zero in the corner before the nearest opening changes.
  fade*=roll((abs(axis?p.x:p.z)-abs(across))/.96f);
  if(fade<.001f)return;
  float wide=form(p,n,s,s.width,x,depth)*fade;
  if(wide<.0001f)return;
  float slit=form(p,n,s,1.24f,x,depth)*fade;
  out[0]=encode(wide);
  out[1]=encode(min(wide,slit));
}
int main(int argc,char** argv) {
  if(argc!=4)throw runtime_error("usage: passages room ports coefficients");
  ifstream f(argv[1]),ports(argv[2]);
  int w,h,nx,ny,count,total;
  float ceiling,scale,cx,cz,r,glass;
  V sky,sun,day;
  f>>w>>h>>nx>>ny>>ceiling>>sky>>sun>>day>>cx>>cz>>r>>glass>>count>>total>>scale;
  if(!f||w!=512||h<1||scale!=1||!ports)throw runtime_error("invalid interior");
  int slot;
  while(ports>>slot) {
    if(slot<0||slot>=12)throw runtime_error("invalid passage slot");
    auto& s=openings[slot];
    ports>>s.p>>s.width>>s.height;
    if(!ports)throw runtime_error("invalid aperture");
    s.inward=slot/3==0?V{0,0,1}:slot/3==1?V{1,0,0}:slot/3==2?V{0,0,-1}:V{-1,0,0};
    s.right=cross(V{0,1,0}, s.inward);
  }
  vector<Quad> charts;
  for(int i=0;i<count;i++){
    Quad q;int trace;
    f>>q.p>>q.u>>q.v>>q.albedo>>trace>>q.x>>q.y>>q.w>>q.h;
    q.init();if(trace)tree.quads.push_back(q);if(q.w>0)charts.push_back(q);
  }
  if(!f || charts.empty()||tree.quads.empty())throw runtime_error("missing room geometry");
  tree.build(0,tree.quads.size());
  vector<uint8_t> field(w*h*3,0);
  vector<pair<int,int>> rows;
  for(int k=0;k<(int)charts.size();k++)for(int j=0;j<charts[k].h;j++)rows.emplace_back(k,j);
  #pragma omp parallel for schedule(dynamic,4)
  for(size_t k=0;k<rows.size();k++){
    auto [i,j]=rows[k];
    const auto& q=charts[i];
    for(int x=0;x<q.w;x++){
      V p=q.p+q.u*((x+.5f)/q.w-.5f)+q.v*((j+.5f)/q.h-.5f);
      sample(p,q.n,&field[(q.x+x+w*(q.y+j))*3]);
    }
  }
  for(auto& q:charts)for(int y=-1;y<=q.h;y++)for(int x=-1;x<=q.w;x++){
    if(x>=0&&x<q.w&&y>=0&&y<q.h)continue;
    int i=clamp(x,0,q.w-1),j=clamp(y,0,q.h-1);
    for(int c=0;c<2;c++)
      field[(q.x+x+w*(q.y+y))*3+c]=field[(q.x+i+w*(q.y+j))*3+c];
  }
  ofstream output(argv[3],ios::binary);
  output.write(reinterpret_cast<char*>(field.data()),field.size());
  if(!output)throw runtime_error("cannot write form factors");
}
