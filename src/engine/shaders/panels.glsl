// Linearly transformed cosines, Heitz, Dupuy, Hill & Neubelt (SIGGRAPH 2016).
// Inverse lobe fit via the Three.js light library. The two planes contain
// high and low bytes of the same affine coefficients, so each channel can
// be interpolated by the normal array sampler. See public/licenses/ltc.txt.
mat3 panelBasis(vec3 n,vec3 v,float nv,float rough){
    ivec3 size=textureSize(uNormal,0);
    vec2 p=vec2(max(.09,rough),sqrt(1.-max(.048,nv)))*63.+vec2(64.5,.5);
    vec4 hi=textureLod(uNormal,vec3(p/vec2(size.xy),float(size.z-1)),0.);
    vec4 lo=textureLod(uNormal,vec3((p+vec2(0,64))/vec2(size.xy),float(size.z-1)),0.);
    vec4 k=(256.*hi+lo)*(vec4(1.01,.34,.62,1.67)/257.)-vec4(0,.31,.02,0);
    vec3 t=v-n*dot(v,n);
    if(dot(t,t)<1.e-8)t=cross(n,abs(n.y)>.91?vec3(1,0,0):vec3(0,1,0));
    t=normalize(t);
    return transpose(mat3(k.x*t+k.z*n,cross(n,t),k.y*t+k.w*n));
}
// Each edge sweeps a great circle arc on the transformed unit sphere.
// Fit acos(x)/(2*pi*sqrt(1-x*x)) on [0,1] and fold obtuse angles back.
vec4 arcWeights(vec4 x){
    vec4 d=abs(x);
    vec4 w=(.25+.10026521*d)/(1.+(1.03733279+.16350313*d)*d);
    return mix(.5*inversesqrt(max(vec4(1.e-8),1.-x*x))-w,w,greaterThanEqual(x,vec4(0.)));
}
float panelIntegral(vec3 p,vec3 u,vec3 v){
    if(p.z+abs(u.z)+abs(v.z)<=0.)return 0.;
    vec3 a=normalize(p-u-v), b=normalize(p-u+v);
    vec3 c=normalize(p+u+v), d=normalize(p+u-v);
    vec4 w=arcWeights(vec4(dot(a,b),dot(b,c),dot(c,d),dot(d,a)));
    vec3 integral=cross(a,b*w.x-d*w.w)+cross(c,d*w.z-b*w.y);
    float l2=dot(integral,integral);
    // Approximate the part that crosses the local shading horizon with
    // the spherical cap of the same projected area.
    return clamp((integral.z+l2)/(1.+sqrt(l2)),0.,1.);
}
