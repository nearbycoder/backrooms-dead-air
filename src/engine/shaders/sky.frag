uniform sampler2D previousSky;
uniform sampler2D nextSky;
uniform float fill;
uniform float interval;
uniform float blend;
uniform vec2 drift;
in vec3 vDirection;
out vec4 color;
uniform vec3 sun;
uniform vec3 sunColor;
uniform vec3 zenith;
uniform vec3 horizon;
uniform vec3 overcast;
uniform float opacity;
uniform float night;
uniform float time;
uniform float level;
float rand(vec2 p){
    vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
    p3+=dot(p3,p3.yzx+33.33);
    return fract((p3.x+p3.y)*p3.z);
}
float n(vec2 p){
    vec2 i=floor(p),f=fract(p);
    f=f*f*(3.-f*2.);
    return mix(mix(rand(i),rand(i+vec2(1,0)),f.x),mix(rand(i+vec2(0,1)),rand(i+1.),f.x),f.y);
}
float field(vec2 p){
    mat2 curl=mat2(1.65,1.22,-1.22,1.65);
    float a=.53;
    float total=0.;
    for(int i=0;i<6;i++){
        total+=n(p)*a;
        p=curl*p+vec2(91.53,15.728);
        a*=.49;
        if(level<1.&&i==2)break;
    }
    return total;
}
// Thin fallback for the first frames of a slow transfer.
vec3 lowClouds(vec3 col,vec3 rd,float h,float angle){
    vec2 p=rd.xz*1.77/(h+.116)+vec2(.0065,-.0021)*time;
    float coverage=field(p);
    float cl=smoothstep(.43-opacity*.36,.82-opacity*.34,coverage);
    vec3 illuminated=overcast+sunColor*.074*pow(angle,5.)*(1.22-coverage);
    vec3 cloud=illuminated*(1.08-.56*smoothstep(.413,.868,coverage));
    return mix(col,cloud,cl*smoothstep(.008,.111,h));
}
// Translate each integrated view by the observer and wind displacement
// since its sample, then interpolate. The sun, moon and stars stay fixed.
vec2 skyUV(vec3 rd,vec2 motion){
    vec2 q=rd.xz+motion*(sqrt(rd.y*rd.y+.009)*3.93);
    return .5+.5*vec2(q.x+q.y,q.x-q.y)/(dot(abs(q),vec2(1.))+rd.y);
}
vec3 vapor(vec3 col,vec3 rd,float h,float angle){
    vec2 stepWind=drift*interval;
    vec2 motion=stepWind*blend+cameraPosition.xz/6510.;
    vec4 early=textureLod(previousSky,skyUV(rd,motion),0.);
    vec4 late=textureLod(nextSky,skyUV(rd,motion-stepWind),0.);
    vec4 cloud=mix(early,late,blend);
    float forward=.31*pow(angle,11.)+.82*pow(angle,89.);
    vec3 beam=sunColor*(.143+forward);
    vec3 sum=cloud.r*overcast+cloud.g*beam;
    if(level>=2.&&cloud.a<.995){
        // Small billows at the mean scattering depth. Carry them with
        // the same wind and use the local sunward slope to break the rim.
        float depth=.25+.019*(cloud.b-.33*(1.-cloud.a));
        vec2 p=rd.xz*(2.*depth/(sqrt(h*h+.009)+h))+cameraPosition.xz/6510.+drift*time;
        vec2 q=122.*p;
        float front=n(q+.48*n(q*.41));
        float shade=n(q+sun.xz*.86);
        float strands=n(q*2.74+front*.87);
        float fine=n(q*6.72+.79*strands);
        float slope=(front-shade)*.35+.12*(strands-.5)+.081*(fine-.5);
        float rim=1.-abs(cloud.a*2.-1.);
        float strength=smoothstep(.058,.303,h)*(.31+.69*rim);
        sum*=1.+slope*strength;
        sum+=max(0.,slope)*strength*rim*beam*.31;
    }
    vec3 air=mix(horizon,overcast,.21)*(.763+.117*angle);
    sum=mix(air*(1.-cloud.a),sum,smoothstep(.005,.242,h));
    return col*cloud.a+sum;
}
float stars(vec3 direction){
    // Octahedral upper hemisphere. Projected widths keep faint points
    // from blinking in and out between adjacent pixels as the eye moves.
    vec2 p=direction.xz/dot(abs(direction),vec3(1.))*278.;
    vec2 id=floor(p),q=fract(p)-.5;
    vec2 offset=vec2(rand(id+31.),rand(id+7.))-.5;
    float width=clamp(length(fwidth(p))*.47,.023,.53);
    float point=rand(id);
    float r=.027+.058*pow(point,57.);
    float b=r*r/(r*r+width*width);
    return b*step(.936,point)*exp(-dot(q-offset*.557,q-offset*.557)*b/(r*r));
}
vec3 disk(vec3 rd,float angle){
    float extent=night>.5?.0089:.0056;
    float d=length(rd-sun);
    float aa=max(.0004,.57*fwidth(d));
    float mask=1.-smoothstep(extent-aa,extent+aa,d);
    if(night<.5)return sunColor*(4.96*mask+.61*pow(angle,900.)+.113*pow(angle,116.));
    vec3 right=normalize(cross(sun,vec3(0,1,0)));
    vec2 face=vec2(dot(rd,right),dot(rd,cross(right,sun)))/extent;
    float incidence=.22+.78*max(0.,.882*sqrt(max(0.,1.-dot(face,face)))-.471*face.x);
    float dust=.743+.32*n(face*3.77)+.27*n(face*11.3);
    return vec3(.891,.951,1.)*(mask*incidence*dust*2.83+.113*pow(angle,920.)+.054*pow(angle,114.));
}
void main(){
    vec3 rd=normalize(vDirection);
    float h=clamp(rd.y,0.,1.);
    float angle=clamp(dot(rd,sun),0.,1.);
    float f=pow(h,.49);
    vec3 col=mix(horizon,zenith,smoothstep(.02,.922,f));
    col+=sunColor*(.049*pow(angle,3.)+.093*pow(angle,48.));
    if(night>.5)col+=vec3(.71,.791,1.)*stars(rd)*smoothstep(.057,.273,h);
    col+=disk(rd,angle);
    vec3 analytic=fill<1.?lowClouds(col,rd,h,angle):col;
    if(fill>0.&&h>.001){
        vec3 layer=mix(col,vapor(col,rd,h,angle),smoothstep(.001,.057,h));
        col=mix(analytic,layer,fill);
    }else col=analytic;
    color=vec4(storeLight(col),1);
}
