// An original, sample-accurate score. No recordings or external sample packs.
// Run it with node. The edit list is shared by camera, footsteps and mix.
import {edit,fps,frameCount} from './edit.mjs'
import {writeFileSync,mkdirSync} from 'node:fs'
const rate=48000, length=frameCount*rate/fps
const {sin,cos,exp,PI,sqrt,tanh}=Math, tau=PI*2
let seed=972341
const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
const noise=()=>rand()*2-1
const starts=Object.fromEntries(edit.map(s=>[s.name,s.start/fps]))
const mix=new Float32Array(length*2),send=new Float32Array(length)
function event(at,duration,level,pan,fn,reverb=.18){
  const from=Math.round(at*rate),len=Math.round(duration*rate)
  const left=level*cos((pan+1)*PI/4),right=level*sin((pan+1)*PI/4)
  for(let i=0;i<len&&from+i<length;i++){
    const t=i/rate,u=i/len
    const v=fn(t,u,i)*Math.min(1,i/47,(len-i)/132)
    if(from+i<0)continue
    mix[(from+i)*2]+=v*left;mix[2*(from+i)+1]+=v*right
    send[from+i]+=reverb*v*level
  }
}
function tone(at,d,hz,v,decay=4,pan=0,start=hz,attack=.015,wet=.2,flutter=.003){
  let phase=rand()*tau
  event(at,d,v,pan,(t,u)=>{
    const f=hz+(start-hz)*exp(-9*u)+hz*flutter*(sin(t*15+at)+.42*sin(t*47))
    phase+=tau*f/rate
    return sin(phase)*Math.min(1,t/attack,(1-u)*15)*exp(-decay*u)
  },wet)
}
// Two-pole high- and low-pass difference, with gain compensation for bandwidth.
function wind(at,d,low,high,v,pan=0,decay=0,attack=.09,wet=.12){
  const lo=1-exp(-tau*low/rate),hi=1-exp(-tau*high/rate)
  let a=0,b=0
  event(at,d,v*sqrt(2/hi),pan,(t,u)=>{
    const x=noise()
    a+=(x-a)*lo;b+=(x-b)*hi
    return (b-a)*Math.min(1,t/attack,15*(1-u))*exp(-decay*u)*(.89+.11*sin(t*5.9))
  },wet)
}
function bell(at,hz,p,v=1,d=2.44){
  for(const [k,amp] of [[1,.032],[2.009,.015],[3.99,.003],[5.861,.0025],[1.495,.007]]){
    tone(at,d,hz*k,v*amp,5,p,hz*k*1.007,.008,.64)
  }
}
function step(at,p,m=1){
  wind(at,.205,68,434,.142*m,p,4,.015)
  wind(at+.042,.18,712,4011,.059*m,p,5,.011)
  tone(at,.208,66+rand()*8,.188*m,6,p*.6,139,.007)
  wind(at+.092,.206,156,458,.036*m,p,4,.013)
}
function click(at,p,v){
  wind(at,.061,900,5800,.179*v,p,4,.002)
  tone(at,.087,364,.084*v,7,p,690,.002)
  wind(at+.046,.091,308,994,.111*v,p,4.5,.004)
}
function hit(at,v=1,base=40,d=2.1){
  tone(at,d,base,.25*v,4,0,base*2.18,.011,.2)
  tone(at,d*.73,base*1.522,.148*v,5,.1,base*1.91,.003,.31)
  tone(at,d*1.06,base*2.014,.063*v,4,-.06,base*3,.008)
  wind(at,d,18,192,.152*v,0,5,.019,.48)
  wind(at,d*.48,106,1942,.073*v,.28,8,.003,.42)
}
function drag(at,d,v,p,base=1265){
  for(let i=1;i<=4;i++){
    let phase=0
    const wobble=rand()*4
    event(at,d,v*.018/(i*.8),p,(t,u)=>{
      const f=base*(.6+.4*u+.1*sin(8*t+wobble)+.017*sin(49*t)+.063*noise())*i
      phase+=tau*f/rate
      return sin(phase)*sin(PI*u)*(.6+.4*sin(72*t))
    },.69)
  }
}
function fluorescent(a,b,level){
  for(const [hz,v,p] of [[59.87,.065,-.21],[119.84,.032,0],[241.3,.011,.38],[360.2,.011,-.54],[479,.006,.6]])tone(a,b-a,hz,v*level,0,p,hz,.24,.28,.001)
  wind(a,b-a,2051,5698,.012*level,.5)
  wind(a,b-a,81,385,.036*level,-.53)
}
const s=starts
// Tape transport, chime and a cheap three-note retail jingle that reappears at the end.
click(.042,-.27,1);click(.124,.38,.7)
wind(.032,.66,201,9100,.106,0,2,.001)
tone(.15,.69,233,.063,3,.29,61,.01)
bell(s.video+.063,912,-.57,1.1);bell(s.video+.27,721,-.44)
for(const [i,hz] of [369.99,554.37,523.25,277.18].entries())bell(.968+i*1.061,hz,.512,.617)
fluorescent(.41,s.fall,.84)
tone(2.64,3.61,46.25,.096,0,0,46.25,3.03)
wind(3.87,2.24,44,434,.131,-.2,0,2.21)
drag(5.12,.92,1,.49,650)
wind(s.fall-.163,.359,419,9077,.092,0,3,.08)
hit(s.fall+.057,1.04,35.1,3.1)
fluorescent(s.fall,s.cue,1.24)
drag(8.827,1.03,.604,.53,2200)
for(const [i,t] of [9.334,9.697,10.467,10.579].entries())click(t,.57-i*.14,.33)
wind(s.table,1.48,563,9781,.056,-.23,0,1.1)
click(12.66,-.28,.94);click(12.772,.32,.91)
tone(s.cue,1.63,49,.114,2,0,125)
wind(s.cue,1.41,91,536,.061,.15,3)
tone(13.626,.838,392,.039,0,.65,440,.83,.73)
// Long wet reflections in the baths, then the hotel.
for(const p of [-.75,.81]){
  wind(s.basin-.14,3.88,135,4416,.023,p)
  tone(s.basin-.18,5.928,46.25+p*.257,.069,1,p,46.25,.46)
}
for(let i=0;i<19;i++){
  const t=s.basin+rand()*3.1
  const f=rand()*402+620
  tone(t,.125,f,.029,6,.7*noise(),f*.67,.003,.66)
  wind(t,.147,1200,4142,.018,.6*noise(),4,.007,.65)
}
for(const [i,hz] of [369.99,554.37,523.25,277.18,261.63].entries()){
  bell(s.basin+.18+i*1.011,hz/2,i%2?-.5:.43,1.5,3.68)
  bell(s.basin+.455+i*1.011,hz/2,-.53,.677)
}
hit(s.stairs,.49,46.25,2.62)
drag(18.217,1.537,.675,-.54,334)
fluorescent(s.door-.12,s.highway,1.11)
for(const [at,hz] of [[20.55,482],[20.8,426]])bell(at,hz,-.21,.876)
for(const p of [-.5,.5])wind(s.door+1.04,3.15,36,818,.093,p,0,.936)
hit(s.highway,.71,39.89)
wind(s.broadcast-.1,1.69,215,8430,.044,.25)
for(const [i,span] of [.091,.091,.251,.09,.091,.25].entries())tone(s.broadcast+.096+i*.234,span,877,.04,1,.38,877,.002,.14,0)
tone(s.broadcast,1.71,52,.126,1,-.3,66,.039)
// A small answering noise in the ceiling, the flashlight and a stuttering pursuit.
fluorescent(s.waiting,s.run,.56)
for(const [i,t] of [25.973,26.105,26.37,27.22,27.481,27.588].entries()){
  click(t,-.34+i*.084,.302+i*.044)
  tone(t,.118,128,.036,4,.14,238,.003,.52)
}
click(s.waiting+.747,-.157,1.017)
drag(27.12,.928,1.06,.061,934)
for(const [i,name] of ['run','other','heart','burn','rain','pursuit'].entries()){
  const at=s[name]
  hit(at,.932,46.25+i*1.42,1.5)
  tone(at,.962,92.5+(i%3)*5.432,.046,2.2,0,184.16,.02,.387)
  wind(at-.277,.28,240,2069,.062,.56*noise(),0,.27)
}
wind(s.burn,.71,72,2181,.081,-.39)
for(let i=0;i<12;i++)click(s.burn+.68*rand(),noise()*.5,rand()*.33)
bell(s.rain,554.37,.71,1.2)
for(const shot of edit){
  if(!shot.walk)continue
  const start=shot.start/fps,end=start+shot.frames/fps
  for(let i=Math.ceil(start*shot.walk);i/shot.walk<end-.062;i++){
    step(i/shot.walk,i%2?-.164:.164,shot.walk>=2.8?1.17:.756)
  }
}
let t=s.run-.02
for(let i=0;t<s.break;i++){
  tone(t,.197,44,.196,4,0,89,.011)
  tone(t+.132,.172,54,.127,4,0,86,.012)
  t+=.683-i*.0237
}
const chase=s.break-s.pursuit
for(const p of [-.64,.67]){
  wind(s.pursuit,chase,52,742,.148,p,0,1.63)
  drag(s.pursuit-.132,chase+.132,2.15,p,351+noise()*35)
  tone(s.pursuit,chase,59+p*3,.122,0,p,39,1.531,.31,.031)
}
for(let i=0;i<17;i++){
  const t=i/17
  const at=s.pursuit+t*1.98+.013*noise()
  click(at,.55*noise(),.315+.73*t)
  tone(at,.213,181+t*39,.071,4,0,337,.002,.311)
}
wind(s.break-.125,.331,364,9900,.169,0,2,.05)
click(s.break+.053,.12,.919)
hit(s.title,.87,46.25,3.29)
for(const [i,hz] of [369.99,554.37,523.25,277.18].entries()){
  bell(s.title+.014+i*.551,hz/2,i%2?-.49:.43,.833)
}
click(s.title+3.315,.061,.475)
// The same transient is reflected through twelve damped, unequal combs.
for(let j=0;j<12;j++){
  const delay=Math.round((.031+rand()*.097)*rate)
  const mark=new Float32Array(delay);let low=0
  const fb=.86-delay/rate*1.52
  for(let i=0;i<length;i++){
    let k=i%delay
    low+=(mark[k]-low)*.37
    mark[k]=send[i]+fb*low
    mix[i*2+(j%2)]+=.224*low
  }
}
let sum=0,peak=0
for(let i=0;i<mix.length;i++){
  const t=i/(2*rate)
  const gap=(t>s.break+.042&&t<s.title)?Math.max(0,1-(t-s.break-.042)*10):1
  const f=Math.min(1,(length/rate-t)*3.72)
  const v=mix[i]=.836*tanh(mix[i]*2.319)*gap*f
  sum+=v*v;peak=Math.max(peak,Math.abs(v))
}
console.log('Stereo mix',length/rate+'s',20*Math.log10(sqrt(sum/mix.length))+' dB RMS','peak',peak)
mkdirSync('.work/cinema',{recursive:true})
writeFileSync('.work/cinema/mix.f32',new Uint8Array(mix.buffer))
