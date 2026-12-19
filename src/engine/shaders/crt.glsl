uniform vec4 uFilm; // index, shutdown progress, columns, rows
uniform vec4 uTube;
uniform vec4 uTubePlane;
uniform vec3 uEmission;
vec3 tubeLight(vec3 geometric,vec3 normal){
    vec3 ray=uTube.xyz-vLocal;
    float d2=dot(ray,ray);
    float toViewer=-dot(ray,uTubePlane.xyz);
    float incidence=dot(mat3(uWorldRoom)*normal,ray);
    if(d2>23.||toViewer<=.0||incidence<=.0)return vec3(0.);
    vec4 weights;
    uvec4 m=fixtureVisibility(geometric,weights);
    uint bit=1u<<uint(uTube.w);
    float vis=dot(vec4(notEqual(m&uvec4(bit),uvec4(0))),weights);
    float area=uTubePlane.w;
    float fall=incidence*toViewer*area/(max(.01,d2)*(PI*d2+.169*area));
    return uEmission*(vis*min(.89,fall)*(1.-smoothstep(15.,23.,d2)));
}
vec3 tapePicture(vec2 uv,vec2 centered,float roll,float focus){
    if(uFilm.x<0.)return vec3(.001);
    vec2 tile=vec2(mod(uFilm.x,uFilm.z),floor(uFilm.x/uFilm.z));
    vec2 p=clamp(vec2(uv.x,1.-uv.y),vec2(.008,.012),vec2(.992,.988));
    vec3 picture=textureLod(uPlayback,(tile+p)/uFilm.zw,0.).rgb;
    picture=picture*picture*.872+vec3(.009,.014,.018);
    // When the motor stops, the deflection coils discharge before the
    // phosphor fades. First a line remains and then a single small point.
    if(uFilm.y>0.){
        vec2 q=abs(centered);
        float open=1.-smoothstep(0.,.225,uFilm.y);
        float width=1.-smoothstep(.166,.616,uFilm.y);
        vec2 trim=1.-smoothstep(vec2(width,open),vec2(width,open)+.037,q);
        float glow=1.-smoothstep(.52,1.,uFilm.y);
        picture=picture*trim.x*trim.y+vec3(.39,.644,.882)*glow*trim.x*exp(-38.*q.y);
    }
    return picture*(1.+.019*roll*focus);
}
// The faceplate UVs span the curved part of the glass inside each bezel.
float counterDigit(ivec2 p,int value) {
    if(p.x<0||p.x>=3||p.y<0||p.y>=5)return 0.;
    const int glyph[10]=int[10](31599,29850,29671,31207,18925,31183,31695,18727,31727,31215);
    return float((glyph[value]>>(p.x+3*p.y))&1);
}
float counterClock(vec2 uv) {
    ivec2 p=ivec2(floor(vec2(uv.x-.12,.193-uv.y)*vec2(121.,91.)));
    if(p.x<0||p.y<0||p.y>=5||p.x>=28)return 0.;
    int t=int(uTime)+77922;
    int col=p.x%10;
    if(col==8)return float(p.y==1||p.y==3);
    int value=p.x<10?t/3600%24:p.x<20?t/60%60:t%60;
    return counterDigit(ivec2(col%4,p.y),col<4?value/10:value%10);
}
vec3 television(vec2 uv,float station,float pixel) {
    vec2 centered=uv*2.-1.;
    float edge=dot(centered*centered,centered*centered);
    float time=floor(23.98*uTime);
    int channel=int(station+.5);
    float focus=1.-smoothstep(.013,.058,pixel);
    vec2 screen=.5+centered*(.488+.022*edge);
    float tear=fract(screen.y+.078*uTime+.174*station);
    float roll=smoothLine(tear-.24,.021,.047);
    float line=hash(vec2(floor(screen.y*291.),time+station*2.183))-.5;
    screen.x+=line*(.002+.009*roll);
    float storm=hash(floor(screen*vec2(379.,258.))+time*vec2(.421,9.783));
    float snow=mix(.36,storm*storm,focus);
    vec3 image=vec3(.477,.716,.816)*(.079+.516*snow+.089*line*focus);
    if(channel==6&&uFilm.x!=-1.)image=tapePicture(screen,centered,roll,focus);
    else if(channel==1||channel==2){
        if(uPass<1.5&&textureSize(uPlayback,0).x>2){
            vec2 pos=clamp(screen,.006,.994);
            pos.x=(pos.x+float(channel-1))*.5;
            vec3 capture=textureLod(uPlayback,pos,0.).rgb;
            float luma=dot(capture,vec3(.231,.668,.101));
            float gain=channel==1?.15:.34;
            float value=.69*max(.0,(luma-.006)/(luma+gain));
            float clock=counterClock(screen)*(1.-smoothstep(.005,.017,pixel));
            float tally=smoothLine(length(screen-vec2(.13,.827)),.019,.003+min(.025,pixel));
            image=vec3(.68,.932,.871)*(value+.012+clock*.59+.013*line);
            image+=vec3(.71,.025,.011)*tally*step(.46,fract(uTime*.5))*focus;
        }else image=vec3(.068,.17,.183);
    }else if(channel==3){
        int n=7-clamp(int(7.*screen.x),0,6);
        if(screen.y<.266)n=7-(n/2)*2;
        vec3 bars=vec3(float(n&2)*.5,float(n&4)*.25,float(n&1));
        image=.349*bars+.008;
        if(screen.y<.18)image=screen.x<.34?vec3(.016,.041,.107):screen.x<.516?vec3(.48):vec3(.009);
    }else if(channel==4){
        float dash=smoothLine(screen.y-.43,.011,.006+pixel)*smoothLine(screen.x-.5,.125,.016);
        image=vec3(.004,.019,.273)+vec3(.329,.548,.63)*(dash+counterClock(screen)*focus);
    }else if(channel==5){
        vec2 pos=floor(screen*vec2(152.,105.))/vec2(152.,105.);
        float d=pos.y-.57;
        float z=1./max(.037,abs(d));
        vec2 grid=fract(vec2((pos.x-.5)*z*2.,z*.4-uTime*1.52));
        float lines=step(min(grid.x,grid.y),.096);
        float sun=step(length((pos-vec2(.5,.616))*vec2(1.226,1.)),.208);
        float skyline=step(.585+.148*hash(vec2(floor(pos.x*32.),45.)),pos.y+.093);
        image=vec3(.032,.011,.078)+sun*vec3(.778,.133,.015)*step(.28,fract(pos.y*26.));
        if(d<.08&&skyline<.5)image=vec3(.011,.008,.039);
        if(d<0.)image+=vec3(.02,.221,.381)*lines*smoothstep(.025,.19,-d);
    }
    float scan=1.-(.18+.14*sin(screen.y*238.*2.*PI))*(1.-smoothstep(.0014,.005,pixel));
    float grille=screen.x*304.*2.*PI;
    vec3 triad=1.+.16*cos(grille+vec3(0.,2.094,4.189))*(1.-smoothstep(.001,.0038,pixel));
    image*=triad*scan*(.945+.019*line*focus+.046*roll);
    image=mix(image,vec3(.168,.26,.319),.034*roll);
    float rim=1.-smoothstep(.681,1.029,edge);
    return image*rim*(1.-.16*edge)+.003;
}
