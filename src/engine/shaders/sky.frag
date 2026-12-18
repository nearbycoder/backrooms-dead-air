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
void main(){
    vec3 rd=normalize(vDirection);
    float h=clamp(rd.y,0.,1.);
    float angle=clamp(dot(rd,sun),0.,1.);
    float f=pow(h,.49);
    vec3 col=mix(horizon,zenith,smoothstep(.02,.922,f));
    vec2 p=rd.xz*1.77/(h+.116)+vec2(.0065,-.0021)*time;
    float coverage=field(p);
    float cl=smoothstep(.43-opacity*.36,.82-opacity*.34,coverage);
    vec3 illuminated=overcast+sunColor*.074*pow(angle,5.)*(1.22-coverage);
    vec3 cloud=illuminated*(1.08-.56*smoothstep(.413,.868,coverage));
    if(level>1.){
        float trough=field(p*1.337+sun.xz*.28+coverage*2.);
        cloud*=.74+.39*trough;
        cl*=.62+.38*smoothstep(.02,.498,trough);
    }
    col+=sunColor*(.044*pow(angle,3.)+.12*pow(angle,48.));
    if(night>.5){
        vec2 sphere=vec2(atan(rd.z,rd.x),asin(h))*vec2(137.,95.);
        vec2 id=floor(sphere),q=fract(sphere)-.5;
        float star=rand(id);
        float extent=.004+star*.039;
        col+=vec3(.52,.73,.86)*step(.932,star)*smoothstep(.052,.385,h)*(1.-smoothstep(.0,extent+.021,length(q)));
    }
    col=mix(col,cloud,cl*smoothstep(.008,.111,h));
    float disc=smoothstep(.99986,.999951,angle);
    col+=sunColor*(disc*4.71+.41*pow(angle,617.)+.176*pow(angle,173.))*(1.-cl*.892);
    color=vec4(col,1);
}
