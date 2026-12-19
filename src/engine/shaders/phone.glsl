// Phone keeps real baked transport, dynamic water and shadowed direct light.
// Use the scan and its normal map at a single scale and integrate narrow
// seams analytically. The more expensive relief and probe views are absent.
vec2 reliefUV(vec2 uv,vec2 view,float nv,float aa,float dist){return uv;}
void broadloom(vec2 p,vec2 look,float nv,float stain,float dirt,float aa,
               inout vec3 col,inout vec2 slope,inout float rough){
    float stained=smoothstep(.57,.807,stain+.04*dirt);
    float sheen=(1.-nv)*(1.-nv)*.157;
    float edge=(fract((p.x+.467)/3.66)-.5)*3.66;
    float seam=smoothLine(edge,.0018,.001+aa*.66)*(1.-smoothstep(.002,.014,aa));
    col=mix(vTint,col,.257)*(.964+sheen+.158*(dirt-.43))*(1.-.383*stained-.225*seam);
    slope*=.52;
    rough=.864-.154*stained;
}
void wallPaper(int style,vec2 p,vec2 look,float nv,float aa,float stain,float fiber,float grit,
               inout vec3 col,inout vec2 slope,inout float rough){
    float u=p.x/.547+.004*grit;
    float joint=(fract(u)-.5)*.547;
    float seamShade=hash(vec2(17.+floor(u+.5),uSeed));
    float close=1.-smoothstep(.014,.061,aa);
    vec2 cell=p*vec2(4./.547,6.8)+vec2(0.,.263*(seamShade-.5));
    cell.x+=mod(floor(cell.y),2.)*.5;
    vec2 q=fract(cell)-.5;
    float arc=q.y-abs(q.x)*.94;
    float motif=(1.-smoothstep(.018,.098,abs(arc+.19)))*(1.-smoothstep(.21,.43,abs(q.x)));
    if(style!=1)motif=smoothLine(abs(q.x)+abs(q.y)-.42,.033,.019);
    float angle=min(vLocal.y,uHeight-vLocal.y);
    float damp=(1.-smoothstep(.0,.57,angle))*smoothstep(.447,.842,stain+.069*grit);
    float seam=smoothLine(joint,.001,.0005+aa*.67)*close;
    col=mix(vTint,col,.47)*vec3(.962,1.026,.955);
    col*=1.-vec3(.194,.248,.271)*mix(.105,motif,close);
    col*=(.844+.248*stain+.044*seamShade)*(1.-.343*seam-.412*damp);
    slope*=.51;
    rough=clamp(rough-.112*damp,.46,.98);
}
void ceilingGrid(vec2 p,vec2 look,float nv,float aa,float stain,float dirt,
                 inout vec3 col,inout vec2 slope,inout float rough,inout float metal){
    vec2 d=abs(fract(p/.6)-.5);
    float edge=(.5-max(d.x,d.y))*.6;
    float line=1.-smoothstep(.009-aa*.38,.012+aa*.56,edge);
    float groove=1.-smoothstep(.012-aa*.56,.018+aa*.62,edge);
    float tone=hash(floor(p/.6)+uSeed);
    float dark=smoothstep(.577,.783,stain+.063*dirt+.047*tone);
    col*=mix(.869,1.054,tone)*(1.-.486*dark)*(1.-.612*groove);
    col=mix(col,vTint*.564,line);
    slope*=.59-.47*line;
    rough=mix(rough,.46,line);
    metal=.32*line;
}
float ceramic(int style,vec2 p,vec2 view,float nv,vec2 footprint,float dirt,float stain,
              bool vertical,inout vec3 col,inout vec2 slope,inout float rough,inout float ao){
    float size=style==3?.158:.768;
    vec2 q=p/size;
    float cell=hash(floor(q)+uSeed);
    vec2 edge=(.5-abs(fract(q)-.5))*size;
    vec2 px=max(vec2(.00065),footprint);
    vec2 lines=clamp((.00161-edge)/px+.5,vec2(0.),vec2(.00322)/px);
    float g=mix(.00644/size,max(lines.x,lines.y),1.-smoothstep(.1,.61,max(px.x,px.y)/size));
    float loss=uWorn*smoothstep(.664,.818,cell*.62+stain*.38);
    float exposed=max(loss,g);
    col=mix(col*(.888+.196*cell),vec3(.116,.122,.103)*(.65+.66*dirt),exposed);
    slope*=.62+exposed;
    rough=mix(rough,.819,exposed);
    ao*=1.-.26*exposed;
    return exposed;
}
vec3 fluorescent(vec3 eye,float nv){
    vec2 edge=min(vUv,1.-vUv);
    float line=.5+.5*cos((vUv.y-.25)*4.*PI);
    float cover=smoothstep(.002,.043,min(edge.x,edge.y*.64));
    float ends=smoothstep(.016,.116,edge.x);
    return mix(vec3(.004),mix(vTint,vec3(1),.49*line)*(.066+.223*line*line)*(.29+.71*ends),cover);
}
