// A soft envelope for illustration. The two density scales control shape and
// shading only. Neither is an experimental density map or a solvent surface.
const TemperaMesh=(()=>{
  const unit=a=>{const s=Math.hypot(...a)||1;return a.map(x=>x/s);};
  const sub=(a,b)=>a.map((x,k)=>x-b[k]);
  const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
  const clamp=x=>Math.max(0,Math.min(1,x));

  // Splat onto a bounded grid and convolve in three passes. Cost is linear
  // in the number of input atoms, even for large biological assemblies.
  function density(atoms,lo,range,sigma,step){
    const pad=Math.ceil(3*sigma/step)+2;
    const origin=lo.map(x=>x-pad*step);
    const dims=range.map(x=>Math.ceil(x/step)+2*pad+1);
    const [nx,ny,nz]=dims,plane=nx*ny;
    let field=new Float32Array(plane*nz),tmp=new Float32Array(field.length);
    const grid=p=>p.map((x,i)=>(x-origin[i])/step);
    function sample(p,weight){
      const [x,y,z]=grid(p),ix=Math.floor(x),iy=Math.floor(y),iz=Math.floor(z);
      let value=0;
      for(let k=0;k<8;k++){
        const a=k&1,b=(k>>1)&1,c=k>>2;
        const i=ix+a+nx*(iy+b)+plane*(iz+c);
        if(i<0||i>=field.length||ix+a<0||ix+a>=nx||iy+b<0||iy+b>=ny)continue;
        const w=(a?x-ix:1-x+ix)*(b?y-iy:1-y+iy)*(c?z-iz:1-z+iz);
        if(weight)field[i]+=w*weight;
        else value+=w*field[i];
      }
      return value;
    }
    for(const a of atoms)sample(a.xyz,(a.radius/1.62)**2.4);
    const width=Math.ceil(3*sigma/step);
    const kernel=Array.from({length:width+1},(_,i)=>Math.exp(-.5*(i*step/sigma)**2));
    for(const stride of [1,nx,plane]){
      // Padding keeps every nonzero sample at least 'width' cells from
      // the ends of the axis that is about to be blurred.
      tmp.fill(0);
      for(let i=0;i<field.length;i++){
        const v=field[i];
        if(!v)continue;
        tmp[i]+=v;
        for(let j=1;j<=width;j++){
          tmp[i-j*stride]+=v*kernel[j];tmp[i+j*stride]+=v*kernel[j];
        }
      }
      [tmp,field]=[field,tmp];
    }
    return {field,origin,dims,step,sample};
  }

  // Surface nets. A crossing grid edge joins the four adjacent cells.
  function surface({field:f,dims:[nx,ny,nz],origin,step},level){
    const points=[],indices=[],plane=nx*ny;
    const delta=[1,nx,plane],verts=new Uint32Array(f.length);
    const offsets=[0,1,nx,nx+1,plane,plane+1,plane+nx,plane+nx+1];
    let peak=0;
    for(const v of f)peak=Math.max(v,peak);
    level=Math.min(level,.38*peak);
    for(let z=0;z<nz-1;z++)for(let y=0;y<ny-1;y++)for(let x=0;x<nx-1;x++){
      const i=x+y*nx+z*plane;
      let mask=0;
      for(let j=0;j<8;j++)if(f[i+offsets[j]]>=level)mask|=1<<j;
      if(!mask||mask===255)continue;
      const p=[0,0,0];
      let cuts=0;
      for(let a=0;a<3;a++){
        const bit=1<<a;
        for(let j=0;j<8;j++){
          if((j&bit)||!(((mask>>j)^(mask>>(j+bit)))&1))continue;
          const s=i+offsets[j];
          p[0]+=j&1;p[1]+=(j>>1)&1;p[2]+=j>>2;
          p[a]+=(level-f[s])/(f[s+delta[a]]-f[s]);
          cuts++;
        }
        if(((mask>>bit)^mask)&1){
          const u=delta[(a+1)%3],v=delta[(a+2)%3];
          const A=points.length,B=verts[i-u],C=verts[i-u-v],D=verts[i-v];
          if(mask&1)indices.push(A,B,C,A,C,D);
          else indices.push(A,D,C,A,C,B);
        }
      }
      verts[i]=points.length;
      points.push([x,y,z].map((v,k)=>origin[k]+step*(v+p[k]/cuts)));
    }
    return {points,indices};
  }

  function bounds(points){
    const lo=[Infinity,Infinity,Infinity],hi=lo.map(x=>-x);
    for(const p of points)for(let k=0;k<3;k++){
      lo[k]=Math.min(lo[k],p[k]);hi[k]=Math.max(hi[k],p[k]);
    }
    return {lo,range:sub(hi,lo)};
  }
  function envelope(atoms){
    const {lo,range}=bounds(atoms.map(a=>a.xyz));
    const extent=Math.max(...range);
    const sigma=Math.max(extent/90,Math.min(3.2,Math.max(.82,1.31*(atoms.length/327)**.21)));
    const step=Math.max(extent/96,sigma/3.3);
    const level=(atoms.length>9000?.017:.019)*(2.50663*sigma)**3;
    const {points,indices}=surface(density(atoms,lo,range,sigma,step),level);
    const wide=density(atoms,lo,range,2.7*sigma,1.8*step);
    const ao=points.map(p=>wide.sample(p));
    const sorted=ao.slice().sort((a,b)=>a-b);
    const high=sorted[Math.floor(.96*ao.length)],low=sorted[Math.floor(.04*ao.length)];
    const {lo:min,range:span}=bounds(points);
    const centre=min.map((x,k)=>x+.5*span[k]);
    const xyz=points.map(p=>sub(p,centre));
    let radius=0;
    for(const p of xyz)radius=Math.max(radius,Math.hypot(...p));
    const count=points.length;
    const neighbours=Array.from({length:count},()=>[]);
    const normals=points.map(()=>[0,0,0]);
    for(let i=0;i<indices.length;i+=3){
      const a=indices[i],b=indices[i+1],c=indices[i+2];
      const n=cross(sub(xyz[b],xyz[a]),sub(xyz[c],xyz[a]));
      for(const j of [a,b,c])for(let k=0;k<3;k++)normals[j][k]+=n[k];
      neighbours[a].push(b);neighbours[b].push(c);neighbours[c].push(a);
    }
    // Diffuse normals over the mesh twice, at different scales. Their
    // difference gives a moving highlight, the displacement gives curvature.
    function smooth(values,times){
      let tmp=values.map(()=>[0,0,0]);
      for(let t=0;t<times;t++){
        for(let i=0;i<count;i++){
          const list=neighbours[i],w=.68/list.length;
          for(let k=0;k<3;k++){
            let s=0;
            for(const j of list)s+=values[j][k];
            tmp[i][k]=.32*values[i][k]+w*s;
          }
        }
        [values,tmp]=[tmp,values];
      }
      return values;
    }
    const fine=smooth(normals.map(unit),2).map(unit);
    const broad=smooth(fine.map(n=>n.slice()),24).map(unit);
    const base=smooth(xyz.map(p=>p.slice()),16);
    const bend=xyz.map((p,i)=>sub(p,base[i]).reduce((s,x,k)=>s+x*fine[i][k],0));
    const scale=Math.max(.001,bend.map(Math.abs).sort((a,b)=>a-b)[Math.floor(.85*count)]);
    const vertices=xyz.map((p,i)=>{
      const pos=p.map(x=>x/radius);
      const exposure=high-low<1e-6?.5:clamp((high-ao[i])/(high-low));
      return [...pos,...fine[i],exposure,relief(pos,exposure),...broad[i],bend[i]/scale,0];
    });
    return {vertices,indices};
  }
  function relief([x,y,z],exposure){
    return .55*Math.hypot(x,y,z)+.165*exposure+.014*(Math.sin(7*x+3*z)+Math.sin(7*y-3*x));
  }

  // Pigment II. Work on the rotated copy so this finish cannot change the
  // atom radii or line weights of the other views in the comparison.
  function molecule(atoms,rods,model){
    const vertices=[],indices=[],contacts=atoms.map(()=>[]);
    const isH=a=>/^[HD]$/.test(a.element);
    let extent=0;
    for(const a of atoms){
      if(!model.spaceFill)a.radius*=isH(a)?.83:1.14;
      extent=Math.max(extent,Math.hypot(...a.xyz)+a.radius);
    }
    // A single local brush direction per atom, away from its neighbours.
    // Use the bond table once, even for double and triple bonds.
    for(const [i,j] of model.bonds){
      const ray=sub(atoms[j].xyz,atoms[i].xyz),dist=Math.hypot(...ray);
      if(dist<1e-5)continue;
      const v=unit(ray);
      contacts[i].push({v,dist,r:atoms[j].radius});
      contacts[j].push({v:v.map(x=>-x),dist,r:atoms[i].radius});
    }
    let flow,near,index=0;
    function ring(centre,r,axis,u,v,angle,slot,connect,steps,along=0){
      const start=vertices.length;
      for(let j=0;j<steps;j++){
        const t=2*Math.PI*j/steps;
        const n=axis.map((x,k)=>Math.sin(angle)*x+Math.cos(angle)*(u[k]*Math.cos(t)+v[k]*Math.sin(t)));
        const p=centre.map((x,k)=>(x+r*n[k])/extent);
        let contact=0;
        if(slot)for(const e of near){
          const dot=n[0]*e.v[0]+n[1]*e.v[1]+n[2]*e.v[2];
          const weight=Math.max(0,(dot-.39)/.61);
          contact+=weight*weight*(.24+.54*e.r/e.dist);
        }
        vertices.push([...p,...n,contact,along,...flow,.1+index,slot]);
        if(connect){
          const a=start+j,b=start+(j+1)%steps;
          indices.push(a-steps,b-steps,b,a-steps,b,a);
        }
      }
    }
    const slices=atoms.length>120?8:24;
    for(const a of atoms){
      near=contacts[index++];
      const dir=[0,0,0];
      for(const c of near)for(let k=0;k<3;k++)dir[k]-=c.v[k]*c.r/(c.dist*c.dist);
      flow=Math.hypot(...dir)>.02?unit(dir):(near[0]?.v||[0,1,0]);
      for(let i=0;i<=slices;i++)
        ring(a.xyz,a.radius,[0,0,1],[1,0,0],[0,1,0],Math.PI*(i/slices-.5),cpkIndex(a.element),i,2*slices);
    }
    for(const {a,b,r,i,j} of rods){
      index++;
      const d=unit(sub(b,a)),u=unit(cross(d,Math.abs(d[2])<.9?[0,0,1]:[1,0,0]));
      const v=cross(d,u),len=Math.hypot(...sub(b,a));
      const radius=r*(isH(atoms[i])||isH(atoms[j]) ? .54 : r<.10 ? .74 : .82);
      const left=atoms[i].radius,visible=Math.max(.15,len-left-atoms[j].radius);
      flow=d;
      ring(a,radius,d,u,v,0,0,false,18,-left/visible);
      ring(b,radius,d,u,v,0,0,true,18,(len-left)/visible);
    }
    return {vertices,indices};
  }

  // Sample the surface in object space. Each 0.05-wide voxel keeps its
  // twelve closest seeds so the shader can follow the same facets on rotation.
  function facets(vertices){
    const map=new Uint16Array(40**3*12),dist=new Float32Array(map.length).fill(Infinity);
    const seeds=[8,8,8,0,1,0,0,0];
    let state=37533;
    function random(){
      state=(Math.imul(state,1664525)+1013904223)>>>0;
      return state/4294967296;
    }
    const order=vertices.map((_,i)=>i);
    for(let i=order.length-1;i>0;i--){
      const j=Math.floor(random()*(i+1));
      [order[i],order[j]]=[order[j],order[i]];
    }
    for(const i of order){
      const [x,y,z,nx,ny,nz]=vertices[i];
      const [u,v,w]=[x,y,z].map(c=>Math.min(39,Math.max(0,Math.floor((1+c)*20))));
      const base=12*(u+40*v+1600*w);
      let accept=true;
      for(let j=base;j<base+12&&map[j];j++){
        const s=8*map[j];
        if((seeds[s]-x)**2+(seeds[s+1]-y)**2+(seeds[s+2]-z)**2<.034**2){accept=false;break;}
      }
      if(!accept)continue;
      const id=seeds.length/8;
      if(id>65535)break;
      const axis=unit(cross([nx,ny,nz],[x+.17,y+.12,z-.08]));
      seeds.push(x,y,z,random(),...axis,random());
      for(let c=Math.max(w-3,0);c<=Math.min(w+3,39);c++)
        for(let b=Math.max(v-3,0);b<=Math.min(v+3,39);b++)
          for(let a=Math.max(u-3,0);a<=Math.min(u+3,39);a++){
            const r=((a+.5)*.05-1-x)**2+((b+.5)*.05-1-y)**2+((c+.5)*.05-1-z)**2;
            if(r>.16**2)continue;
            const start=12*(a+40*b+1600*c);
            let j=start+11;
            if(r>=dist[j])continue;
            while(j>start&&r<dist[j-1]){map[j]=map[j-1];dist[j]=dist[j-1];j--;}
            map[j]=id;dist[j]=r;
          }
    }
    const data=new Float32Array(Math.ceil(seeds.length/2048)*2048);
    data.set(seeds);
    return {map,seeds:data};
  }
  function build(model,view){
    const rotate=([x,y,z])=>[0,1,2].map(k=>x*view[k]+y*view[k+3]+z*view[k+6]);
    const atoms=model.atoms.map(a=>({...a,xyz:rotate(a.xyz)}));
    const rods=(model.rods||[]).map(r=>({...r,a:rotate(r.a),b:rotate(r.b)}));
    const {vertices,indices}=model.small?molecule(atoms,rods,model):envelope(atoms);
    const data=new Float32Array(vertices.length*13);
    vertices.forEach((v,i)=>data.set(v,13*i));
    return {data,triangles:new Uint32Array(indices),...facets(vertices)};
  }
  return {build};
})();
