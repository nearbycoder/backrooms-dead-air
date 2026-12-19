// A clear paint film, dark solar glass, moulded reflectors and embossed
// plates share the same car-local coordinates at either level of detail.
void bodyFinish(int style,vec3 axis,float nv,float aa,float grime,float fleck,
                inout vec3 col,inout vec2 slope,inout float rough,inout float metal){
    vec2 p=vUv;
    if(style==45){
        float splash=1.-smoothstep(.279,.714+.19*grime,p.y);
        float dust=clamp(.069+.16*grime+splash*(.26+.52*fleck),0.,1.);
        float soot=noise(p*vec2(17.,39.)+vMap.y);
        float scuff=smoothstep(.774,.91,soot+.108*fleck)*splash;
        rough=.136+.274*dust+.094*scuff;
        slope*=.34+.63*dust;
        vec3 paint=mix(vTint,col,.106);
        col=mix(paint,vec3(.122,.096,.066),splash*splash*(.34*soot+.219*grime));
        col*=.95+.11*fleck-.41*scuff;
        metal*=1.-dust;
    }else if(style==46){
        float along=p.x;
        float run=noise(vec2(along*34.,p.y*2.361)+vMap.y);
        float wipe=noise(vec2(along*95.,p.y*8.26))*.227;
        float residue=smoothstep(.48,.97,.17*grime+.72*run+wipe);
        float sill=1.-smoothstep(.852,.96,p.y);
        float chips=(1.-smoothstep(.001,.013,aa))*smoothstep(.948,.998,hash(floor(p*vec2(370.,254.))));
        // Cabin is in shade. Through the smoky glass, the seat silhouettes
        // move at a different rate to the outside reflections.
        vec3 eye=normalize(cameraPosition-vP);
        vec3 facing=normalize(vN);
        float shift=dot(eye,cross(facing,vec3(0.,1.,0.)));
        float through=along-.372*shift;
        float gap=abs(fract((through+.48)/.96)-.5)*.96;
        vec2 pad=vec2(gap-.157,p.y-1.123+.132*(eye.y-.11));
        float rest=1.-smoothstep(.064,.083,length(max(vec2(pad.x,abs(pad.y)-.047),0.)));
        float chair=max(rest,1.-smoothstep(.97,1.051,p.y-.03*grime+.131*eye.y));
        col=vec3(.007,.018,.023)*(.41+.62*nv)*(1.-.872*chair);
        col+=vec3(.105,.088,.065)*(.13*residue+.017*chips+.061*sill);
        slope*=.32+residue;
        rough=.069+.089*residue+.046*sill;
        metal=.051;
    }else if(style==47){
        // Small flutes in the lens disperse the image of each light.
        vec2 prism=p*vec2(74.,38.);
        float crisp=1.-smoothstep(.004,.024,aa);
        vec2 flute=sin(prism*2.*PI);
        float reflector=.56+.28*flute.x+.114*flute.y;
        col=vTint*mix(.713,reflector,crisp);
        col*=.986+.367*noise(floor(prism))*(1.-smoothstep(.003,.018,aa));
        slope=vec2(.43,.194)*flute*crisp;
        rough=.164+.062*grime;
        metal=.284;
    }else{
        vec2 rim=min(p,1.-p);
        float edge=clamp(min(rim.x*2.69,rim.y),0.,2.);
        float border=smoothLine(edge-.088,.015,.01+3.*aa);
        float screw=smoothLine(length((vec2(abs(p.x-.5),p.y)-vec2(.437,.553))*vec2(2.72,1.)),.022,.012+aa*5.);
        int code=10193+int(round(vMap.y))*1199;
        vec2 letter=vec2((p.x-.154)*34.8,(.726-p.y)*9.81);
        int n=int(floor(letter.x/4.));
        int divisor=n<1?10000:n==1?1000:n==2?100:n==4?10:1;
        float glyph=n==3?smoothLine(letter.y-2.41,.32,.161)*step(mod(letter.x,4.),2.6):
           counterDigit(ivec2(floor(vec2(mod(letter.x,4.),letter.y))),code/divisor%10);
        glyph*=step(.0,letter.x)*step(letter.x,23.);
        col=vTint*(.827+.261*grime);
        col=mix(col,vec3(.052,.143,.189),smoothstep(.798,.855,p.y));
        col=mix(col,vec3(.007,.024,.027),max(screw,max(.71*border,glyph*(1.-smoothstep(.009,.023,aa)))));
        rough=.355;
    }
}
