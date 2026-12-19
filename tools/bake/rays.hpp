// Dead Air — offline Lambertian transport for one room plate.
// Build with c++ -std=c++20 -O3 -fopenmp tracer.cpp -o trace
#include <algorithm>
#include <array>
#include <chrono>
#include <cmath>
#include <cstdint>
#include <fstream>
#include <iostream>
#include <stdexcept>
#include <vector>
using namespace std;
constexpr float Pi=3.141592654f, eps=.002f, farClip=1000.f;
struct V {
  float x=0,y=0,z=0;
  float operator[](int a) const {return a==0?x:(a==1?y:z);}
  V operator+(V b)const{return {x+b.x,y+b.y,z+b.z};}
  V operator-(V b)const{return {x-b.x,y-b.y,z-b.z};}
  V operator*(V b)const{return {x*b.x,y*b.y,z*b.z};}
  V operator*(float b)const{return {x*b,y*b,z*b};}
  V operator/(float b)const{return *this*(1.f/b);}
  V operator-()const{return {-x,-y,-z};}
  V &operator+=(V b){return *this=*this+b;}
};
istream& operator>>(istream& f,V& p){return f>>p.x>>p.y>>p.z;}
float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}
V cross(V a,V b){return {a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x};}
float length(V a){return sqrtf(dot(a,a));}
V norm(V a){return a/max(.0000001f,length(a));}
V lo(V a,V b){return {min(a.x,b.x),min(a.y,b.y),min(a.z,b.z)};}
V hi(V a,V b){return {max(a.x,b.x),max(a.y,b.y),max(a.z,b.z)};}
V absolute(V a){return {fabsf(a.x),fabsf(a.y),fabsf(a.z)};}
float luminance(V v){return .213f*v.x+.715f*v.y+.072f*v.z;}
const V one={1,1,1};
uint32_t mixBits(uint32_t x){
  x^=x>>16;x*=0x7feb352du;x^=x>>15;x*=0x846ca68bu;x^=x>>16;return x;
}
struct RNG{
  uint32_t s;
  float next(){
    s^=s<<13;s^=s>>17;s^=s<<5;return (s>>8)*(1.f/16777216.f);
  }
};
float vdc(uint32_t bits){
  bits=(bits<<16)|(bits>>16);
  bits=((bits&0x55555555u)<<1)|((bits&0xAAAAAAAAu)>>1);
  bits=((bits&0x33333333u)<<2)|((bits&0xCCCCCCCCu)>>2);
  bits=((bits&0x0F0F0F0Fu)<<4)|((bits&0xF0F0F0F0u)>>4);
  bits=((bits&0x00FF00FFu)<<8)|((bits&0xFF00FF00u)>>8);
  return (bits>>8)*(1.f/16777216.f);
}
struct Frame {
  V n,u,v;
  explicit Frame(V N):n(N){
    u=norm(cross(n,abs(n.x)>.9f?V{0,1,0}:V{1,0,0}));v=cross(n,u);
  }
  V cosine(float r,float phi)const{
    float t=2*Pi*phi;
    return n*sqrtf(max(0.f,1-r))+(u*cosf(t)+v*sinf(t))*sqrtf(r);
  }
};
struct Quad {
  V p,u,v,albedo,n,U,W;
  float area=0;
  int x=0,y=0,w=0,h=0;
  void init(){
    n=norm(cross(u,v));area=length(u)*length(v);U=u/dot(u,u);W=v/dot(v,v);
  }
  float intersect(V o,V d,float stop)const{
    float den=dot(n,d);
    if(abs(den)<1e-8f)return stop;
    float t=dot(n,p-o)/den;
    if(t<=eps||t>=stop)return stop;
    V q=o+d*t-p;
    return abs(dot(q,U))<.50001f&&abs(dot(q,W))<.50001f?t:stop;
  }
};
struct Ray {
  V o,d,inv;
  Ray(V O,V D):o(O),d(D),inv{abs(d.x)<1e-9f?1.e12f:1/d.x,abs(d.y)<1e-9f?1.e12f:1/d.y,abs(d.z)<1e-9f?1.e12f:1/d.z}{}
};
struct Node {
  V bmin=one*farClip,bmax=-one*farClip;
  int left=-1,right=-1,begin=0,end=0,axis=0;
  bool test(const Ray& r,float stop)const{
    V a=(bmin-r.o)*r.inv,b=(bmax-r.o)*r.inv;
    V near=lo(a,b),far=hi(a,b);
    return max(max(near.x,near.y),max(near.z,eps))<=min(min(far.x,far.y),min(far.z,stop));
  }
};
struct BVH{
  vector<Quad> quads;
  vector<Node> nodes;
  int build(int a,int b){
    int id=nodes.size();nodes.emplace_back();
    Node n;V m=one*farClip,M=-one*farClip;
    for(int i=a;i<b;i++){
      auto& q=quads[i];V e=(absolute(q.u)+absolute(q.v))*.5f+one*.0001f;
      n.bmin=lo(n.bmin,q.p-e);n.bmax=hi(n.bmax,q.p+e);m=lo(m,q.p);M=hi(M,q.p);
    }
    if(b-a<=4){n.begin=a;n.end=b;}
    else {
      V range=M-m;int ax=n.axis=range.x>=max(range.y,range.z)?0:(range.y>range.z?1:2);
      int mid=(a+b)/2;
      nth_element(quads.begin()+a,quads.begin()+mid,quads.begin()+b,[ax](auto&p,auto&q){return p.p[ax]<q.p[ax];});
      n.left=build(a,mid);n.right=build(mid,b);
    }
    nodes[id]=n;return id;
  }
  template<bool shadow> int hit(const Ray& r,float &stop)const{
    int stack[64]={}, count=1, found=-1;
    while(count){
      const auto& n=nodes[stack[--count]];
      if(!n.test(r,stop))continue;
      if(n.left<0){
        for(int i=n.begin;i<n.end;i++){
          float t=quads[i].intersect(r.o,r.d,stop);
          if(t<stop){stop=t;found=i;if(shadow)return i;}
        }
      }else if(r.d[n.axis]<0){stack[count++]=n.left;stack[count++]=n.right;}
      else {stack[count++]=n.right;stack[count++]=n.left;}
    }
    return found;
  }
  bool clear(V o,V d,float t=farClip)const{return hit<true>({o,d},t)<0;}
} tree;
