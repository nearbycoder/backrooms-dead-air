// The UV chart is attached to each swept chain. A contraction or lunge
// deforms the weave and pores rather than dragging a world-space scan
// across them. Derive the texture's directions from the current triangle.
vec3 skinSlope(vec3 n,vec2 dx,vec2 dy,vec2 slope){
    vec3 across=cross(dFdy(vP),n);
    vec3 along=cross(n,dFdx(vP));
    vec3 tangent=across*dx.x+along*dy.x;
    vec3 bitangent=across*dx.y+along*dy.y;
    float m=max(dot(tangent,tangent),dot(bitangent,bitangent));
    return (tangent*slope.x+bitangent*slope.y)*inversesqrt(max(1.e-20,m));
}
#ifndef PHONE
float crazing(vec2 p,float width){
    // Hairline faults in the porcelain. Compare the two closest seeds.
    vec2 base=floor(p),f=fract(p);
    float a=8.,b=8.;
    for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
        vec2 k=vec2(i,j);
        vec2 q=k+.14+.72*vec2(hash(base+k),hash(base+k+7.13))-f;
        float d=dot(q,q);
        b=min(b,max(a,d));
        a=min(a,d);
    }
    float gap=sqrt(b)-sqrt(a);
    return smoothLine(gap,.008,width)*min(1.,.012/max(.012,width));
}
#endif
void skinMaterial(int style,vec2 uv,float aa,float nv,float detail,
                  inout vec3 col,inout vec2 slope,inout float rough){
    float relief=1.-smoothstep(.002,.011,aa);
    float close=1.-smoothstep(.0007,.0033,aa);
    float m=noise(uv*vec2(19.,8.));
    float nap=pow5(1.-nv);
    if(style==50){
        // Brushed wool. The grazing sheen catches along raised yarns.
        vec2 thread=uv*vec2(76,92);
        float warp=sin(2.*PI*(thread.x+.19*sin(2.*PI*thread.y)));
        float weft=cos(2.*PI*(thread.y+.37*uv.x));
        float fold=sin(2.*PI*(uv.x*6.+m*.169+uv.y*.218));
        float grain=warp*weft;
        slope+=vec2(.086*fold,.018*(m-.5))*relief+.046*vec2(warp,weft)*close;
        col*=.892+.18*detail+.196*(m-.5)+.072*grain*close+.31*nap;
        rough=clamp(rough+.073*grain*close-.11*nap,.44,.951);
    }else if(style==51||style==52){
        // A ridged and variegated cuticle. Wetness gathers between ridges.
        float bands=uv.x*(style==52?14.:7.);
        float band=sin(2.*PI*(bands+1.28*m+.591*detail+.285*sin(14.82*uv.y)));
        float low=1.-smoothstep(-1.,-.71,band);
        float film=mix(.31,1.,smoothstep(.3,.66,detail+.2*m))*relief;
        col*=mix(vec3(.82,.787,.76),vec3(1.14,1.053,.97),m);
        col*=1.-low*relief*.246;
        slope.x+=(.016+.059*m)*band*relief;
        slope.y+=.09*(detail-.5)*relief;
        rough=clamp(rough+(.35-m)*.22-film*(low*.106+.037),.175,.716);
        if(style==52)col*=mix(vec3(1.),vec3(.576,.945,1.09),nap*.63);
    }else if(style==53){
        // Old glaze darkens where it has cracked, leaving pits between
        // polished patches. Fade faults narrower than a screen pixel.
        float fault=0.;
#ifndef PHONE
        if(aa<.005)fault=crazing(uv*8.3+.137*m,max(.002,aa*24.))*relief;
#endif
        float pits=smoothstep(.748,.94,detail+.17*m)*relief;
        rough=clamp(rough-.07+.27*pits+.4*fault,.231,.93);
        col*=vec3(1.,.993,.978)*(.909+.101*m-.41*pits-.71*fault);
        slope+=vec2(.039,-.066)*(pits+fault);
    }
}
