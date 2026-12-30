// A small U-Net for broad lighting. Inputs are in object-normalized camera
// coordinates so neither zoom nor a change in canvas size shifts the light.
for(const l of lightNet.layers){ l.w=Float32Array.from(l.w);l.b=Float32Array.from(l.b); }
const lightBanks=new Map();
function lightingMemory(key,n){
  if(!lightBanks.has(key))lightBanks.set(key,new Float32Array(n));
  return lightBanks.get(key);
}
function conv(idx,v,N,C){
  const {w,b,k,c}=lightNet.layers[idx],half=k>>1;
  const out=lightingMemory(idx,N*N*c);
  for(let y=0,d=0;y<N;y++)for(let x=0;x<N;x++,d+=c){
    for(let j=0;j<c;j++)out[d+j]=b[j];
    for(let u=0;u<k;u++){
      let row=y+u-half;
      if(row<0||row>=N)continue;
      let first=Math.max(0,half-x),end=Math.min(k,N+half-x);
      let h=(u*k+first)*C*c,base=(row*N+x+first-half)*C;
      let stop=base+(end-first)*C;
      for(let pos=base;pos<stop;pos++){
        let f=v[pos];for(let j=0;j<c;j++)out[d+j]+=w[h++]*f;
      }
    }
    if(idx!==4)for(let j=0;j<c;j++)if(out[d+j]<0)out[d+j]*=.09;
  }
  return out;
}
function lightForward(input){
  const enc=conv(0,input,48,4),pool=lightingMemory('pool',24*24*6);
  for(let y=0,t=0;y<24;y++)for(let x=0;x<24;x++)for(let j=0;j<6;j++){
    const i=(96*y+x*2)*6+j;
    pool[t++]=(enc[i]+enc[i+6]+enc[i+288]+enc[i+294])*.25;
  }
  const dec=conv(2,conv(1,pool,24,6),24,8),joined=lightingMemory('merge',48*48*14);
  for(let y=0,t=0,d=0;y<48;y++)for(let x=0;x<48;x++){
    let i=((y>>1)*24+(x>>1))*8;
    for(let j=0;j<6;j++)joined[t++]=enc[d++];
    for(let j=0;j<8;j++)joined[t++]=dec[i++];
  }
  return conv(4,conv(3,joined,48,14),48,6);
}
function lightTexture(data,n,extent,rot,radius){
  const input=lightingMemory('in',48*48*4);
  const D=48/2.3;
  for(let y=0,t=0;y<48;y++)for(let x=0;x<48;x++){
    input[t++]=0;input[t++]=0;input[t++]=(x-23.5)/D;input[t++]=(y-23.5)/D;
  }
  // Rasterize a soft silhouette / depth proxy in a fixed-size buffer.
  for(let i=16;i<=(n*16);i+=16){
    const x=data[i]/extent,y=data[i+1]/extent,z=data[i+2]/extent;
    const r=data[i+3]*radius/extent;
    const u=(rot[0]*x+rot[3]*y+rot[6]*z)*D+23.5;
    const v=(rot[1]*x+rot[4]*y+rot[7]*z)*D+23.5;
    const h=(rot[2]*x+rot[5]*y+rot[8]*z+r)*.5+.5;
    const R=r*D+1.35;
    for(let yy=Math.max(0,Math.ceil(v-R));yy<=Math.min(47,v+R);yy++){
      for(let xx=Math.max(0,Math.ceil(u-R));xx<=Math.min(47,u+R);xx++){
        const d=Math.sqrt((xx-u)**2+(yy-v)**2)-r*D;
        if(d>1.35)continue;
        const j=(yy*48+xx)*4,f=Math.min(1,(1.35-d)/1.57);
        input[j+1]=Math.max(input[j+1],f);
        input[j]=Math.max(input[j],(h-.11*Math.max(0,d)**2)*Math.min(1,2.2*f));
      }
    }
  }
  const out=lightForward(input),bytes=new Uint8ClampedArray(48*48*4);
  for(let i=0,k=0;i<bytes.length;i+=4){
    for(let c=0;c<3;c++)bytes[i+c]=255*out[k++];
    bytes[i+3]=255;
  }
  return new Uint8Array(bytes.buffer);
}


function okLab(c){
  const [r,g,b]=c.map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
  const l=Math.cbrt(.41222147*r+.53633254*g+.05144599*b);
  const m=Math.cbrt(.2119035*r+.68069955*g+.10739696*b);
  const s=Math.cbrt(.08830246*r+.28171884*g+.6299787*b);
  return [.21045426*l+.79361779*m-.00407205*s,1.9779985*l-2.4285922*m+.4505937*s,.025904*l+.78277177*m-.80867577*s];
}

// The transition colours for the Reef palette used in the two print finishes.
// Other pigments fade towards a lighter version of the user's chosen colour.
const reef = ['#e0b57c','#d85b35','#24786f'];
const transition = ['#ffdb98','#f78961','#49aca0'];
function highlight(key, index){
  const c=key.toLowerCase()===reef[index] ? rgb(transition[index]) : rgb(key).map(x=>x+.36*(1-x));
  return [...okLab(c),.72];
}

function lightStrength(count){
  return count>5000 ? .49 : count<500 ? .27 : .38;
}
