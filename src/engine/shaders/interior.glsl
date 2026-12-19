// Broadloom is laid in long strips. The scan supplies its faded dye and
// stains. A much finer layer carries the arch and direction of each loop.
void broadloom(vec2 p,vec2 look,float nv,float stain,float dirt,float aa,
               inout vec3 col,inout vec2 slope,inout float rough){
    vec2 weave=mat2(.9968,.07991,-.07991,.9968)*p;
    float lay=floor((weave.x+.467)/3.66+.5);
    float offset=hash(vec2(lay,9.8));
    vec2 roll=weave/vec2(.757,.69)+vec2(.024,offset);
    float edge=(fract((weave.x+.467)/3.66)-.5)*3.66;
    float seam=smoothLine(edge,.0018,.0011+aa*.66);
    float tuft=texture(uAlbedo,vec3(roll,16)).r;
    vec2 nap=texture(uNormal,vec3(roll,16)).rg*2.-1.;
    float brush=noise(weave*vec2(2.15,.71)+dirt*.27)-.5;
    float satin=(1.-nv)*(1.-nv);
    float sheen=(.12+.26*brush+.072*look.y)*satin;
    float stainMask=smoothstep(.584,.796,stain+.04*dirt);
    float pressure=1.-.55*stainMask-.52*seam;
    float fibre=(tuft-.665)*(.82+.43*pressure);
    slope=slope*.32+nap*.63*pressure;
    slope.x+=.11*sign(edge)*seam;
    // Dried liquid mats down the pile and darkens it at the edges.
    col=mix(vTint,col,.257);
    col*=.98+fibre+sheen+.127*brush+.158*(dirt-.43)-.047*offset;
    col*=1.-.39*stainMask-.225*seam-.018*sign(edge)*(1.-smoothstep(.004,.04,abs(edge)));
    rough=clamp(.862+.086*(tuft-.57)-.153*stainMask,.62,.99);
}

// This pattern belongs to the wallpaper roll. The two sides of a seam
// drift out of register, with the edge lifting where the paste is wet.
void wallPaper(int style,vec2 p,vec2 look,float nv,float aa,float stain,float fiber,float grit,
               inout vec3 col,inout vec2 slope,inout float rough){
    float u=p.x/.547+.004*grit;
    float joint=(fract(u)-.5)*.547;
    float grain=noise(vec2(p.x*23.,p.y*1.63)+uSeed);
    float capillary=stain+.14*grain;
    float bottom=1.-smoothstep(.0,.58,vLocal.y);
    float top=smoothstep(uHeight-.59,uHeight,vLocal.y);
    float damp=bottom*smoothstep(.4,.78,capillary)+top*smoothstep(.51,.85,fiber+.17*grain)*.52;
    float curl=1.-smoothstep(.001,.004+.018*grain,abs(joint));
    float lift=curl*(.4+.6*grit)*smoothstep(.267,.76,grain+.26*damp);
    p-=look*lift*.004/max(nv,.25);
    vec2 cell=p*vec2(4./.547,6.8);
    float seamShade=hash(vec2(17.+floor(u+.5),uSeed));
    cell.y+=.263*(seamShade-.5);
    cell.x+=mod(floor(cell.y),2.)*.5;
    vec2 q=fract(cell)-.5;
    float motif=0.,press=0.;
    if(style==1){
        float arc=q.y-abs(q.x)*.94;
        float leaf=1.-smoothstep(.018,.098,abs(arc+.19));
        float tip=(1.-smoothstep(.21,.43,abs(q.x)))*smoothstep(.012,.095,abs(q.x));
        motif=tip*(leaf+.61*(1.-smoothstep(.014,.061,abs(arc+.414))))+.47*smoothLine(q.x,.012,.011)*smoothLine(q.y+.12,.29,.08);
        press=tip*sign(arc+.19)*leaf*(1.-leaf);
    }else{
        vec2 l=abs(q);
        motif=(1.-smoothstep(.021,.059,abs(length(l-vec2(.15))-.165)))*.79+smoothLine(l.x+l.y-.42,.033,.019);
    }
    float close=1.-smoothstep(.014,.061,aa);
    float print=mix(.105,motif,close);
    float seam=smoothLine(joint,.00098,.0005+aa*.67);
    float rag=noise(p*vec2(46.,15.));
    float torn=smoothstep(.611,.783,grain*.43+stain*.658+.19*rag)*(bottom+.47*top);
    float mildew=smoothstep(.71,.94,rag*.69+.44*grit)*min(1.,damp+lift*.61);
    col=mix(vTint,col,.47)*vec3(.962,1.026,.955);
    col*=vec3(1.)-vec3(.194,.248,.271)*print*(.81+.54*stain);
    col=mix(col,vec3(.483,.369,.206),torn*.664);
    col*=vec3(1.)-vec3(.39,.48,.51)*damp;
    col*=(.844+.248*stain+.044*seamShade)*(1.-.343*seam-.37*mildew);
    col*=1.+.106*lift*sign(joint)-.155*curl*lift;
    slope*=.54;
    slope+=vec2(-sign(q.x)*.94,1.)*press*close*.279;
    slope.x+=sign(joint)*(.142*seam+.394*lift);
    rough=clamp(rough-.081*print-.185*lift-.134*damp,.44,.98);
}

// The metal T is below the mineral fibre. Intersect the two heights
// separately, including the narrow shadow where the board rests on the rail.
void ceilingGrid(vec2 p,vec2 look,float nv,float aa,float stain,float dirt,
                 inout vec3 col,inout vec2 slope,inout float rough,inout float metal){
    vec2 cell=fract(p/.6)-.5;
    vec2 d=(.5-abs(cell))*.6;
    float edge=min(d.x,d.y);
    vec2 dir=d.x<d.y?vec2(sign(cell.x),0):vec2(0,sign(cell.y));
    vec2 inset=p-.0062*look/max(nv,.19);
    vec2 tile=floor(inset/.6);
    vec2 gaps=abs(fract(inset/.6)-.5);
    float shadow=(.5-max(gaps.x,gaps.y))*.6;
    float line=1.-smoothstep(.0097-aa*.38,.0111+aa*.56,edge);
    float bead=smoothLine(edge-.0087,.00085,.00056+aa*.48);
    float groove=1.-smoothstep(.012-aa*.56,.018+aa*.62,shadow);
    float tone=hash(tile+uSeed);
    float pin=hash(floor(inset*238.+vec2(dirt*3.,stain)));
    float pores=(1.-smoothstep(.012,.127,pin))*(1.-smoothstep(.002,.009,aa));
    float leak=stain+.063*dirt+.047*tone;
    float moisture=smoothstep(.577,.783,leak);
    float tide=smoothLine(leak-.695-.014*pin,.009,.021+aa)*moisture;
    float halo=1.-smoothstep(.007,.098,shadow);
    col*=mix(.869,1.054,tone)*(1.-.413*moisture-.257*pores-.129*halo);
    col*=vec3(1.)-vec3(.144,.279,.396)*(moisture*.48+tide);
    col*=1.-.617*groove;
    vec3 rail=vTint*vec3(.604,.631,.653)*(.8+.188*dirt+.144*bead);
    col=mix(col,rail,line);
    slope*=.63-.55*line;
    slope+=dir*(.35*bead+.207*(groove-line));
    rough=mix(rough,.463,line);
    metal=mix(metal,.32,line);
}
