// 04 Ribbon. Bake the pigment and the stepped silhouette into a molecular
// coordinate system once per structure. Only the camera moves during a turn.
const Ribbon=(()=>{
  const plus=(a,b)=>a.map((v,k)=>v+b[k]), minus=(a,b)=>a.map((v,k)=>v-b[k]);
  const times=(a,s)=>a.map(v=>v*s);
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const length=a=>Math.sqrt(dot(a,a));
  const unit=a=>times(a,1/Math.max(1e-8,length(a)));
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const reject=(v,n)=>minus(v,times(n,dot(v,n)));
  const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
  function smooth(l,h,x){
    const t=clamp((x-l)/(h-l),0,1);
    return t*t*(3-2*t);
  }
  function middle(points){
    const lo=[Infinity,Infinity,Infinity],hi=lo.map(v=>-v);
    for(const p of points)for(let k=0;k<3;k++){
      lo[k]=Math.min(lo[k],p[k]);hi[k]=Math.max(hi[k],p[k]);
    }
    return times(plus(lo,hi),.5);
  }
  function interpolate(points,t,a,b){
    const i=clamp(Math.floor(t),a,b-1),f=t-i;
    const A=points[Math.max(i-1,a)],B=points[i],C=points[i+1],D=points[Math.min(i+2,b)];
    return B.map((y,j)=>{
      const x=A[j],z=C[j],w=D[j];
      return y+.5*f*(z-x+f*(2*x-5*y+4*z-w+f*(3*(y-z)+w-x)));
    });
  }

  // Gallery residues have elements and ordered coordinates but no atom names.
  // ribbon.json contains inclusive, zero-based ranges in the displayed CA trace.
  function trace(model,view){
    const id=model.galleryID||'',ref=ribbonRanges[id];
    const roll=({'1EMA':-21,'2ZTA':-22,'1CAG':-25,'6XRY':-24}[id]||0)*Math.PI/180;
    const u=Math.cos(roll),v=Math.sin(roll);
    const rows=[],ca=[],carbonyl=[],ss=[],chain=[],groups=[],all=[];
    for(const atom of model.atoms){
      const [x,y,z]=atom.xyz;
      const X=x*view[0]+y*view[3]+z*view[6],Y=-(x*view[1]+y*view[4]+z*view[7]);
      const p=[u*X-v*Y,v*X+u*Y,x*view[2]+y*view[5]+z*view[8]];
      (rows[atom.res]??=[]).push({...atom,p});
      if(id==='1EMA')all.push(p);
    }
    function append(a,c,o){
      if(!a)return;
      ca.push(a.p);chain.push(a.polymer);
      carbonyl.push(c&&o?minus(o.p,c.p):null);
      ss.push(a.ss||'');
    }
    rows.forEach((row,i)=>{
      const first=row[0],name=first.resName;
      const get=key=>row.find(a=>a.atomName===key);
      if(ref){
        const code=row.slice(0,4).map(a=>a.element).join('');
        if(code==='NCCO'){append(row[1],row[2],row[3]);return;}
        if(id==='1EMA'&&i===63)for(const j of [1,10,11])append(row[j]);
        else if(id==='1ATP'&&i===182){append(row[1],row[9],row[10]);return;}
        else if(id==='1FHA'&&(code==='CCO'||code==='NCC')){append(row[code==='CCO'?0:1]);return;}
        else if(['1DPX','1TEN','2JU4','2ZTA'].includes(id))return;
      }else if(name==='CRO'){
        for(const key of ['CA1','CA2','CA3'])append(get(key));
      }else{
        const a=get('CA');
        if(a&&a.element==='C'&&(!a.isHet||get('N')||/^(MSE|SEC|SEP|TPO|PTR|HYP)$/.test(name))){
          append(a,get('C'),get('O'));return;
        }
        if(!first.isHet)return;
      }
      groups.push(row);
    });
    if(ref&&ca.length!==ref.count)throw Error('Ribbon annotation does not match '+id);
    const center=middle(id==='1EMA'?all:ca.length?ca:groups.flat().map(a=>a.p));
    if(id==='1EMA'){center[0]-=.075;center[1]-=.075;}
    for(const p of new Set([...ca,...groups.flat().map(a=>a.p)])){
      for(let j=0;j<3;j++)p[j]-=center[j];
    }
    const ranges=ref||classify(ca,chain,ss);
    return {id,ca,carbonyl,groups,...ranges};
  }

  // Respect PyMOL/PDB secondary structure. For unannotated CA traces,
  // approximate local turns and extended runs without bridging chain breaks.
  function classify(ca,chain,ss){
    const chains=[],helices=[],strands=[];
    const dist=(i,j)=>length(minus(ca[i],ca[j]));
    for(let i=0;i<ca.length;i++){
      if(!i||chain[i]!==chain[i-1]||dist(i,i-1)>4.65||dist(i,i-1)<1)
        chains.push([i,i]);
      else chains[chains.length-1][1]=i;
    }
    for(const [a,b] of chains){
      if(!ss.slice(a,b+1).some(Boolean)){
        for(let i=a;i+3<=b;i++){
          const d=dist(i,i+3);
          if(d>4.5&&d<6.45&&dist(i,i+2)<6.08)ss[i+1]=ss[i+2]='H';
          if(d>9.15&&dist(i,i+2)>6.35)ss[i+1]=ss[i+2]='S';
        }
      }
      for(let i=a,j;i<=b;i=j){
        for(j=i+1;j<=b&&ss[j]===ss[i];j++);
        if(ss[i]==='S'&&j-i>=2)strands.push([i,j-1]);
        if(ss[i]==='H'&&j-i>=3)helices.push([i,j-1]);
      }
    }
    return {chains,helices,strands};
  }

  // One short per occupied cell: nearest sample in the high bits, pigment
  // index in the low bits. Emit only faces that border empty space.
  class Volume{
    constructor(pitch,bounds){
      this.pitch=pitch;
      this.off=Math.ceil(bounds/pitch)+2;
      this.n=this.off*2;
      this.grid=new Uint16Array(this.n**3);
      this.used=[];
    }
    cell(x){return Math.floor(x/this.pitch)+this.off;}
    coord(x){return (x-this.off+.5)*this.pitch;}
    put(i,score,colour){
      if(!this.grid[i])this.used.push(i);
      this.grid[i]=Math.min(2047,score)*32+colour+1;
    }
    faces(colourMask=31){
      const {n,off,grid,used}=this,step=[-1,1,-n,n,-n*n,n*n];
      let data=new Int16Array(Math.max(100,used.length*8)),i=0,radius=0;
      for(const q of used){
        const x=q%n-off,y=Math.floor(q/n)%n-off,z=Math.floor(q/(n*n))-off;
        const col=(grid[q]&colourMask)-1;
        radius=Math.max(radius,Math.hypot(Math.abs(x+.5)+.5,Math.abs(z+.5)+.5),Math.abs(y+.5)+.5);
        for(let k=0;k<6;k++)if(!grid[q+step[k]]){
          if(i===data.length){const grown=new Int16Array(i*2);grown.set(data);data=grown;}
          data[i++]=x;data[i++]=y;data[i++]=z;data[i++]=col*6+k;
        }
      }
      return {data:data.subarray(0,i),radius:radius*this.pitch};
    }
  }

  function directions(m,back){
    const {ca,carbonyl,helices,strands}=m,axis=[],strand=[],helix=[];
    for(const [index,[a,b]] of strands.entries()){
      for(let i=a;i<=b;i++){
        strand[i]=index;
        const tangent=unit(minus(back[Math.min(b,i+1)],back[Math.max(a,i-1)]));
        const raw=carbonyl[i]||cross(tangent,ca[i]);
        let w=unit(reject(raw,tangent));
        if(i>a&&dot(w,axis[i-1])<0)w=times(w,-1);
        axis[i]=w;
      }
      const smooth=[];
      let sign=0;
      for(let i=a;i<=b;i++){
        let w=[0,0,0];
        for(let j=-3;j<=3;j++)w=plus(w,times(axis[clamp(i+j,a,b)],Math.exp(-j*j/2.2)));
        smooth[i]=unit(w);
        sign+=dot(cross(w,minus(back[Math.min(b,i+1)],back[Math.max(a,i-1)])),ca[i]);
      }
      for(let i=a;i<=b;i++)axis[i]=times(smooth[i],sign<0?-1:1);
    }
    for(const [index,[a,b]] of helices.entries()){
      const center=i=>{
        let p=[0,0,0];
        for(let j=-5;j<=5;j++)p=plus(p,times(ca[clamp(i+j,a,b)],Math.exp(-j*j/3.81)));
        return p;
      };
      for(let i=a;i<=b;i++){
        helix[i]=index;
        axis[i]=unit(minus(center(Math.min(i+1,b)),center(Math.max(a,i-1))));
      }
    }
    return {axis,strand,helix};
  }

  function sweep(m,V,span,depth){
    const {id,ca,chains,helices,strands}=m,gfp=id==='1EMA';
    const scale=clamp(.895+span*.00171,.94,1.12);
    const width=gfp?1.685:1.685*scale,thick=gfp?.76:.76*scale;
    const loop=({'1EMA':.95,'1CAG':1.36,'6XRY':1.34,'2JU4':1.34,'1IGT':1.18})[id]||.943*scale;
    const back=ca.slice(),kind=[];
    for(const [a,b] of helices)for(let i=a;i<=b;i++)kind[i]=1;
    for(const [a,b] of strands)for(let i=a;i<=b;i++)kind[i]=2;
    for(const [a,b] of chains){
      for(let pass=0;pass<3;pass++){
        const src=back.slice(a,b+1);
        for(let i=a;i<=b;i++){
          if(pass&&(i===a||i===b))continue;
          const w=kind[i]===2?(pass?.168:.255):(!gfp&&kind[i]===1?(pass?.015:.046):(pass?.046:.162));
          const j=i-a;
          back[i]=plus(times(src[j],1-2*w),times(plus(src[j-1]||src[j],src[j+1]||src[j]),w));
        }
      }
    }
    const {axis,strand,helix}=directions(m,back);
    const shade=[.05,-.068,.087,-.049,.077,-.055,.084,-.062,.085,-.065,.044];
    const barrel=unit([-.106546,1,.279064]),h=V.pitch,n=V.n;
    for(const [chain,[a,b]] of chains.entries()){
      const path=t=>a===b?ca[a]:interpolate(back,clamp(t,a,b),a,b);
      const steps=clamp(Math.ceil(6.5/h),6,32);
      for(let k=0;k<=(b-a)*steps;k++){
        const t=k/steps+a,phase=t+(gfp?2:0),p=path(t),[x,y,z]=p;
        const T=a===b?[1,0,0]:unit(minus(path(t+.105),path(t-.105)));
        const normal=gfp?unit(reject(minus(p,[.25777,0,-.04804]),barrel)):unit(p);
        const j=Math.round(t),s=strand[j],l=helix[j];
        const S=s!=null&&strands[s],H=l!=null&&helices[l];
        const beta=S&&t>=S[0]-.25&&t<=S[1]+.25;
        const hel=H&&t>=H[0]-.25&&t<=H[1]+.25;
        const ribbon=beta||(!gfp&&hel);
        let W=cross(T,normal);
        if(ribbon&&!gfp){
          const [start,end]=beta?S:H;
          W=reject(interpolate(axis,clamp(t,start,end),start,end),T);
        }
        if(length(W)<.001)W=cross(T,Math.abs(T[0])<.9?[1,0,0]:[0,1,0]);
        W=unit(W);
        const N=unit(cross(W,T));
        let w=loop,d=loop,flare=0;
        if(beta){
          const u=S[1]+.25-t,tip=Math.min(1.77,(S[1]-S[0]+.5)*.51);
          flare=1-smooth(tip-.02,tip+.02,u);
          w=loop+(width-loop)*smooth(0,.52,t-S[0]+.25);
          w=w*(1-flare)+flare*((width*1.72-.12)*Math.min(1,u/tip)+.12);
          d=thick;
        }else if(hel){
          const f=smooth(0,.64,Math.min(t-H[0]+.25,H[1]+.25-t));
          w=gfp?loop*1.13:loop+(1.635*scale-loop)*f;
          d=gfp?w:loop+(.68*scale-loop)*f;
        }
        const light=Math.max(dot(N,[-.42,-.45,.78]),dot(N,[.47,-.39,-.78]));
        const alt=beta?shade[s%11]:hel?shade[(l+3)%11]*.78:0;
        const grain=.46*Math.sin(.41*x+.32*y+.21*z)+.29*Math.sin(.61*y-.34*x+.38*z)+.19*Math.sin(.85*x+.87*y-.62*z);
        const base=.442+.179*light+alt-.0065*y/depth+.035*Math.sin(phase*.79)+.018*grain+(gfp?0:.018+.04*Math.sin(chain*2.7));
        const bias=.443-.0037*y/depth+.042*Math.sin(.69*phase)+(hel?.043:0)+(gfp?0:.057*Math.cos(2.6*chain));
        const radius=Math.ceil((Math.max(w,d)+.39)/h)+1;
        const X=V.cell(x),Y=V.cell(y),Z=V.cell(z);
        for(let iz=Z-radius;iz<=Z+radius;iz++)for(let iy=Y-radius;iy<=Y+radius;iy++){
          const dy=V.coord(iy)-y,dz=V.coord(iz)-z,proj=dy*T[1]+dz*T[2];
          for(let ix=X-radius;ix<=X+radius;ix++){
            const dx=V.coord(ix)-x,along=Math.abs(dx*T[0]+proj);
            if(a!==b&&along>Math.max(.26,h*.57))continue;
            const u=(dx*W[0]+dy*W[1]+dz*W[2])/w,f=(dx*N[0]+dy*N[1]+dz*N[2])/d;
            const distance=ribbon?Math.max(Math.abs(u),Math.abs(f))+.34*Math.max(0,Math.abs(u)+Math.abs(f)-1.68):
              Math.sqrt(u*u+f*f+(a===b?along*along:0));
            if(distance>1)continue;
            const index=(iz*n+iy)*n+ix,score=Math.round((distance+5.3*along)*380);
            if(V.grid[index]&&score>=(V.grid[index]>>5))continue;
            let tone;
            if(ribbon){
              tone=base+.134*(smooth(-.85,.64,u)-.5)+.083*flare+.060*(1-f*f);
              if(flare>.8&&f>.28)tone+=.087;
              if(f<-.35)tone=.155+.27*tone;
              if(Math.abs(u)>.79)tone+=u>0?.13:-.225;
              if(f<.58&&Math.abs(u)>.52)tone-=.127;
            }else{
              const key=Math.max(-.45*dx-.58*dy+.65*dz,.44*dx-.56*dy-.63*dz);
              tone=bias+(.244*key+.118*(dx*normal[0]+dy*normal[1]+dz*normal[2]))/Math.max(.001,Math.sqrt(dx*dx+dy*dy+dz*dz));
            }
            V.put(index,score,tone<.215?0:tone<.36?1:tone<.51?2:tone<.68?3:tone<.845?4:5);
          }
        }
      }
    }
  }

  // Geometry is shared between Copper and Jade. Only the metal ramp changes.
  // Slot 0..5 is the backbone, 6..10 the rim, 11..14 the small ion highlights.
  const ramps={
    copper:['#393042','#76504c','#b7805e','#e2ad71','#ffdd9d'],
    jade:['#33394c','#3e6567','#669180','#c3c698','#f8dfa1']
  };
  const amber=['#9d503c','#dc7546','#ffac5d','#ffde96'];
  const ocean=['#25253e','#30455a','#3e6f73','#649888','#a3c3a6','#e5ddb0'];
  const metalFields=style=>ramps[style].map((_,i)=>style+i);
  const amberFields=amber.map((_,i)=>'amber'+i);
  const fields={...Object.fromEntries(amberFields.map((k,i)=>[k,amber[i]]))};
  for(const [style,ramp] of Object.entries(ramps)){
    metalFields(style).forEach((k,i)=>fields[k]=ramp[i]);
  }
  function colours(o){
    const material=o.ligands==='jade'?'jade':'copper';
    return [...keys.map(k=>o[k]),...[...metalFields(material),...amberFields].map(k=>o.paint[k]||fields[k])];
  }

  function decorate(m,V){
    const {pitch:h,n}=V;
    function sample(c,r,fn){
      const size=Math.ceil(r/h),[x,y,z]=c.map(t=>V.cell(t));
      for(let i=x-size;i<=x+size;i++)for(let j=y-size;j<=y+size;j++)for(let k=z-size;k<=z+size;k++){
        const d=[V.coord(i)-c[0],V.coord(j)-c[1],V.coord(k)-c[2]];
        if(dot(d,d)<=r*r)fn(d,(k*n+j)*n+i);
      }
    }
    function rod(a,b,r,slot,priority=0){
      const line=minus(b,a),den=dot(line,line),mid=times(plus(a,b),.5);
      sample(mid,r+Math.sqrt(den)/2,(d,i)=>{
        const q=den?minus(d,times(line,clamp(dot(d,line)/den,-.5,.5))):d;
        const t=length(q)/r;
        if(t>1)return;
        const score=Math.round((2-priority+t)*300);
        if(V.grid[i]&&score>=V.grid[i]>>5)return;
        const normal=unit(q);
        let v=Math.max(dot(normal,[-.44,-.78,.44]),dot(normal,[.38,-.81,-.4]));
        if(slot!==11)v=.5*v+.24;
        V.put(i,score,slot+(v<-.16?0:v<.32?1:v<.78?2:3));
      });
    }
    // A flat four-lobed heme glyph in the plane of the four coordinating N atoms.
    // It intentionally omits side groups and is not a bond diagram.
    function heme(c,nitrogens){
      const u=unit(minus(nitrogens[0].p,c));
      const v=unit(nitrogens.map(a=>minus(a.p,c)).sort((a,b)=>Math.abs(dot(a,u))-Math.abs(dot(b,u)))[0]);
      const normal=unit(cross(u,v));
      if(length(normal)<.9)return false;
      sample(c,5.25,(delta,i)=>{
        const d=reject(delta,normal),r=length(d),a=Math.abs(dot(delta,normal));
        if(r<2.1||r>5.19||a>.61)return;
        const N=unit(d),sector=Math.atan2(dot(N,u),dot(N,v))*2/Math.PI;
        const align=Math.abs(sector-Math.round(sector));
        const outer=4.62-.98*clamp((align-.16)*3.1,0,1),inner=2.39+.32*align;
        if(r>outer||r<inner)return;
        const side=dot(N,[-.46,-.72,.35]);
        let ix=side>-.12?2:1;
        if(align<=.16)ix++;
        if(r>outer-.39)ix=side>.27?4:side>-.2?2:0;
        if(r<inner+.34)ix=side<-.25?3:1;
        if(a>.43&&align>.14)ix=Math.max(0,ix-1);
        V.put(i,0,6+ix);
      });
      rod(c,c,1.235,11,2);
      return true;
    }
    const singles=[];
    for(const group of m.groups){
      const iron=group.find(a=>a.element==='FE');
      if(iron){
        const N=group.filter(a=>a.element==='N'&&length(minus(a.p,iron.p))<2.6);
        if(N.length===4&&heme(iron.p,N))continue;
      }
      const core=group.filter(a=>/^(C|N|O|P|S|F|CL|BR|I|B|SE)$/.test(a.element));
      const metal=group.filter(a=>!/^(C|N|O|P|S|F|CL|BR|I|B|SE)$/.test(a.element));
      for(const {p} of metal){
        const r=Math.max(h,.96);
        rod(p,p,r,6,1);
        rod(p,p,.76*r,11,2);
      }
      if(core.length===1){singles.push(core[0]);continue;}
      // Short local sticks for the ring and linker skeleton. Spatial bins
      // keep large nonstandard groups linear in the usual sparse case.
      const bins=new Map(),edges=[],degree=new Uint32Array(core.length);
      for(const [i,a] of core.entries()){
        const [x,y,z]=a.p.map(v=>Math.floor(v/2.1));
        for(let l=x-1;l<=x+1;l++)for(let j=y-1;j<=y+1;j++)for(let k=z-1;k<=z+1;k++){
          for(const b of bins.get(l+','+j+','+k)||[]){
            const d=length(minus(a.p,core[b].p));
            if(d<.8||d>(/[PS]/.test(a.element+core[b].element)?2.05:1.82))continue;
            edges.push([i,b]);degree[i]++;degree[b]++;
          }
        }
        const key=x+','+y+','+z;
        if(!bins.has(key))bins.set(key,[]);
        bins.get(key).push(i);
      }
      const chromophore=group[0].resName==='CRO'||m.id==='1EMA';
      for(const [i,j] of edges){
        if(core.length>6&&edges.length>5&&(degree[i]===1||degree[j]===1))continue;
        rod(core[i].p,core[j].p,Math.max(h,chromophore?.54:.47),chromophore?8:6);
      }
      core.forEach(({p,element},i)=>{
        if(element==='P'||!degree[i]||(chromophore&&element==='O'))rod(p,p,Math.max(.56,h),11,1);
      });
    }
    for(const {p} of singles)rod(p,p,Math.max(.64,h),11,1);
  }

  // Small molecules use the same voxel grid, palette and stepped lighting as
  // the protein print. Keep every visible atom and the actual bond geometry.
  function smallPrint(model,view){
    const R=model.extent,pitch=R/91,V=new Volume(pitch,R+.25);
    const turn=p=>[0,1,2].map(k=>(k===1?-1:1)*(p[0]*view[k]+p[1]*view[k+3]+p[2]*view[k+6]));
    function fill(a,b,r,element){
      const d=minus(b,a),dd=dot(d,d);
      const slot=model.elementPalette&&element?cpkIndex(element):0;
      const lo=a.map((x,k)=>V.cell(Math.min(x,b[k])-r));
      const hi=a.map((x,k)=>V.cell(Math.max(x,b[k])+r));
      for(let z=lo[2];z<=hi[2];z++)for(let y=lo[1];y<=hi[1];y++)for(let x=lo[0];x<=hi[0];x++){
        const i=(z*V.n+y)*V.n+x;
        const q=[V.coord(x)-a[0],V.coord(y)-a[1],V.coord(z)-a[2]];
        const v=dd?minus(q,times(d,clamp(dot(q,d)/dd,0,1))):q;
        if(dot(v,v)>r*r)continue;
        const n=unit(v);
        const light=Math.max(dot(n,[-.44,-.64,.63]),dot(n,[.42,-.64,-.63]));
        const tone=clamp(.37+.54*light+.07*Math.abs(n[2]),0,.999);
        let ink=Math.floor(tone*6);
        if(model.elementPalette)ink+=slot*6;
        else if(!element)ink=1+Math.floor(tone*4);
        else if(element==='O')ink=11+Math.floor(tone*4);
        else if(/^[HD]$/.test(element))ink=3+Math.floor(tone*3);
        else if(element!=='C')ink=6+Math.floor(tone*5);
        V.put(i,0,ink);
      }
    }
    for(const {a,b,r} of model.rods)fill(turn(a),turn(b),Math.max(pitch*.8,r));
    for(const atom of model.atoms){
      const p=turn(atom.xyz);
      fill(p,p,atom.radius,atom.element);
    }
    // This grid has no priority scores. Use the high bits for additional inks.
    return {body:V.faces(65535).data,ligand:new Int16Array(),span:R/.445,pitch,depth:R/14};
  }

  function build(model,view){
    if(model.small)return smallPrint(model,view);
    const m=trace(model,view);
    let r=0;
    for(const [x,y,z] of [...m.ca,...m.groups.flat().map(a=>a.p)])r=Math.max(r,Math.hypot(x,z),Math.abs(y));
    const gfp=m.id==='1EMA';
    const span=gfp?59.5:(r+2.9)*2/.831,depth=clamp(span/59.5,.54,3.8);
    const pitch=gfp?.314:Math.max((r+9)/211,clamp(span/202,.20,.508));
    const grid=new Volume(pitch,r+9);
    sweep(m,grid,span,depth);
    const body=grid.faces();
    for(const i of grid.used)grid.grid[i]=0;
    grid.used.length=0;
    decorate(m,grid);
    const ligand=grid.faces();
    const radius=Math.max(body.radius,ligand.radius,1);
    return {pitch,depth,body:body.data,ligand:ligand.data,span:gfp?59.5:2*radius/.85};
  }
  return {build,trace,colours,fields,metalFields,amberFields,ocean};
})();
