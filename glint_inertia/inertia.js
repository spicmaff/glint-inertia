// Column-major rotations compatible with PyMOL and GLSL.
const TAU=2*Math.PI;
function mul(m,n){
  return n.map((_,i)=>{const a=i%3,b=i-a;return m[a]*n[b]+m[a+3]*n[b+1]+m[a+6]*n[b+2];});
}
function orientation(view,yaw,pitch){
  const c=Math.cos(yaw),s=Math.sin(yaw),u=Math.cos(pitch),v=Math.sin(pitch);
  return mul([1,0,0,0,u,v,0,-v,u],mul([c,0,-s,0,1,0,s,0,c],view));
}
// Finite signed impulse responses for pixel grid, dye, tracer, and engraving.
// Each has one negative lobe. A constant velocity generates no impulses.
const kernels=[[.175,.064,.130,4.7],[.290,.119,.190,3.8],[.320,.142,.220,3.35],[.105,.034,.084,6.1]];
function kernel(t,[end,tau,half,gain]){
  const g=Math.min(1,Math.max(0,(end-t)/(.27*end)));
  return Math.exp(-t/tau)*Math.sin(Math.PI*t/half)*g*g*(3-2*g)*gain;
}
class Inertia{
  constructor(){this.clear();}
  clear(){this.events=[];this.v=[0,0,0,0];}
  update(t,vel){
    const dv=vel.map((v,i)=>v-this.v[i]);
    if(dv.some(x=>Math.abs(x)>1e-6))this.events.push({t,dv});
    this.v=vel;
  }
  sample(t,gain=1){
    this.events=this.events.filter(e=>t-e.t<.32);
    return kernels.map(k=>{
      const v=[0,0,0,0];
      for(const e of this.events){
        const w=kernel(t-e.t,k);
        for(let i=0;i<4;i++)v[i]-=w*e.dv[i];
      }
      return v.map(x=>Math.tanh(x*gain));
    });
  }
}
// Exact integral of a raised-cosine acceleration. t in seconds.
function easeMotion(t,d,r){
  const T=d-2*r, norm=T+r;
  if(t<=0)return [0,0];
  if(t>=d)return [1,0];
  if(t>d-r){const [x,v]=easeMotion(d-t,d,r);return [1-x,v];}
  if(t>=r)return [(t-.5*r)/norm,1/norm];
  const a=t/r;
  return [r*(.5*a*a+(Math.cos(TAU*a)-1)/(TAU*TAU))/norm,(a-Math.sin(TAU*a)/TAU)/norm];
}
function motion(t,kind,period){
  const slot=period/2, step=Math.min(1,Math.floor(t/slot)),pan=kind==='shift';
  const d=slot-Math.min(.62,slot*.22), r=Math.min(.29,d/5);
  const [x,v]=easeMotion(t-step*slot,d,r);
  if(pan)return {yaw:0,x:(step?1-x:x)*.36-.18,v:[0,0,(step?-1:1)*v*2.7,0]};
  if(kind==='steady')return {yaw:TAU*t/period,x:0,v:[0,0,0,0]};
  return {yaw:(step+x)*Math.PI,x:0,v:[v*3.1,0,0,0]};
}
