// Integrate a narrow joint across the pixel footprint. Widening the
// line with distance makes a far wall much too dark.
float stripeCoverage(float d,float radius,float width){
    float a=abs(d);
    return sat((min(radius,a+width*.5)-max(-radius,a-width*.5))/width);
}
float ceramic(int style,vec2 p,vec2 view,float nv,vec2 footprint,float dirt,float stain,
              bool vertical,inout vec3 col,inout vec2 slope,inout float rough,inout float ao){
    float size=style==3?.158:.768;
    vec2 tile=p/size,ip=floor(tile),q=fract(tile)-.5;
    vec2 edge=(.5-abs(q))*size;
    float cell=hash(ip+uSeed);
    float side=hash(ip.yx+27.92-uSeed);
    vec2 toward=edge.x<edge.y?vec2(sign(q.x),0.):vec2(0.,sign(q.y));
    float d=min(edge.x,edge.y);
    vec2 width=max(vec2(.00065),footprint);
    float fine=1.-smoothstep(.004,.022,max(width.x,width.y));
    float damage=smoothstep(.661,.92,noise(p*83.7)*.733+.267*cell);
    float crack=.00156+.00034*side+.00483*damage*fine;
    float thickness=style==3?.0023:.0017;
    vec2 inside=vec2(stripeCoverage(edge.x,crack,width.x),stripeCoverage(edge.y,crack,width.y));
    float grout=max(inside.x,inside.y);
    float distant=1.-smoothstep(.1,.61,max(width.x,width.y)/size);
    grout=mix(4.*crack/size,grout,distant);
    float border=smoothstep(crack-.0006,crack+.0006,d)*(1.-smoothstep(crack+.0006,crack+.0033,d))*fine;
    float sideWall=sat(.5+.5*dot(toward,view)/max(.21,nv));
    float lip=grout*sideWall*fine;
    // Project through the depth of the joint. The hidden face of the
    // ceramic creates the darker side of the grout line at grazing angles.
    vec2 recess=p-view*thickness/max(.29,nv);
    vec2 sub=.5-abs(fract(recess/size)-.5);
    float occluded=grout*smoothstep(crack,crack+.0016,min(sub.x,sub.y)*size)*fine;
    float gradient=.78+.22*side;
    col*=.923+.137*cell;
    rough=clamp(rough+(.105*cell-.046)+.054*(dirt-.57),.082,.94);
    // Slight crowning of the glaze changes a long reflected fluorescent
    // tube at each tile, while the face of the floor stays continuous.
    slope+=vec2(side-.5,cell-.5)*.028+q*(.029*gradient);
    slope+=toward*(.276*border+.197*lip);
    float wetLine=abs(vP.y-uWaterLine-.034*(stain-.5));
    float waterline=vertical?1.-smoothstep(.021,.22,wetLine):0.;
    float mineral=waterline*smoothLine(wetLine-.084,.015,.022)*dirt;
    float bare=damage*max(border,grout)*fine;
    // Faint glaze crazing near the rim. Use undistorted derivatives so
    // the per-tile offset doesn't blur the two sides of a seam together.
    if(fine>.0&&style==3&&uLevel>=2.&&uPass<.5){
        vec2 uv=p*.95+vec2(cell,side);
        vec3 baked=textureGrad(uAlbedo,vec3(uv,3.),dFdx(p)*.95,dFdy(p)*.95).rgb;
        float mark=(1.-smoothstep(.389,.568,baked.r))*fine*(.28+.72*stain);
        col*=1.-.37*mark;
        rough+=.218*mark;
        slope+=mark*(vec2(dirt,cell)-.5)*.331;
    }
    vec3 mortar=vec3(.207,.215,.191)*(.96+.23*(stain-.5));
    mortar=mix(mortar,vec3(.115,.086,.058),.475*waterline+.28*damage);
    col=mix(col,mortar,grout);
    col=mix(col,vec3(.421,.349,.246)*(.67+.38*dirt),bare*.72);
    col*=1.-.233*waterline*dirt-.225*mineral;
    ao*=1.-.261*grout-.21*occluded;
    rough=mix(rough,.834,max(grout,bare));
    if(uWorn>.5){
        float band=1.-smoothstep(.11,.84,abs(vLocal.y+.393+dirt*.32));
        float seep=grain(vec2(p.x*1.52,p.y*.471)+uSeed);
        float scale=grain(ip*.169+uSeed);
        float missing=smoothstep(.746,.781,scale*.87+cell*.128+band*.218);
        float rust=smoothstep(.47,.92,seep+.133*noise(p*vec2(37,1.74)));
        vec3 under=texture(uAlbedo,vec3(p*.681,13)).rgb;
        col=mix(col,vec3(.167,.125,.096)*under*(.74+.38*cell),missing);
        col*=mix(vec3(1.),vec3(.642,.461,.322),rust*(.17+.82*band));
        col*=1.-.226*band*dirt;
        rough=mix(rough,.907,missing);
        slope+=missing*(under.xy-.5)*.623;
        grout=max(grout,missing*.78);
    }
    return grout;
}
