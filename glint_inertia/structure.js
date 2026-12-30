// Atom rows follow the order emitted by snapshot() in __init__.py.
const LIMIT = 200000;
const identity = [1,0,0, 0,1,0, 0,0,1];
const radii = new Map(Object.entries({
  C:1.70, N:1.55, O:1.52, S:1.80, P:1.80, F:1.47, SE:1.90, CL:1.75, BR:1.85, I:1.98,
  FE:1.72, MG:1.73, ZN:1.39, CA:1.94, NA:2.27, H:1.2, D:1.2
}));
function parsePDB(text,name){
  const atoms=[],ranges=[];
  let model=false;
  for(const s of text.split(/\r?\n/)){
    const rec=s.slice(0,6).trim();
    if(rec==='HELIX'||rec==='SHEET'){
      const h=rec==='HELIX',start=h?21:22;
      ranges.push({chain:s[h?19:21]?.trim(),lo:+s.slice(start,start+4),hi:+s.slice(33,37),ss:h?'H':'S'});
    }
    if(rec==='MODEL'){if(model || atoms.length)break; model=true;}
    if(rec==='ENDMDL')break;
    if(rec!=='ATOM' && rec!=='HETATM')continue;
    const field=(i,j)=>s.slice(i,j).trim(), atom=field(12,16);
    const el=field(76,78)||atom.replace(/^[0-9]+/,'')[0]||'C';
    const xyz=[30,38,46].map(i=>Number(field(i,i+8)||NaN));
    if(!xyz.every(Number.isFinite))throw Error('Invalid atom coordinates in the PDB file.');
    atoms.push([...xyz,el.toUpperCase(),field(21,22),field(22,27),field(17,20),atom,
      field(16,17),Number(rec==='HETATM'),'',null,field(72,76)]);
    if(atoms.length>LIMIT)throw Error('Over 200,000 atoms. Send a smaller selection from PyMOL.');
  }
  if(!atoms.length)throw Error('No PDB atoms found. For mmCIF use the PyMOL plugin.');
  for(const a of atoms){
    if(a[7]!=='CA')continue;
    const pos=parseInt(a[5],10);
    a[13]=ranges.find(r=>r.chain===a[4]&&pos>=r.lo&&pos<=r.hi)?.ss||'';
  }
  return {atoms,name,view:identity};
}
function filterAtoms(scene,opts){
  // Keep a single alternate per site. Prefer an unlabelled site, then A.
  const uniq=new Map(),chains=new Set(),residues=new Map();
  const objects=new Set(scene.atoms.map(a=>a[10]));
  for(const a of scene.atoms){
    if(!opts.water && /^(HOH|WAT|DOD|H2O)$/.test(a[6]))continue;
    if(!opts.hydrogen && (a[3]==='H'||a[3]==='D'))continue;
    if(!opts.hetero && a[9] && !/^(MSE|CRO|SEC|SEP|TPO|PTR)$/.test(a[6]))continue;
    const k=JSON.stringify([a[10],a[12],a[4],a[5],a[6],a[7]]);
    const prev=uniq.get(k);
    if(!prev || (prev[8] && (!a[8] || a[8]==='A')))uniq.set(k,a);
  }
  if(!uniq.size)throw Error('No atoms left. Enable water, hydrogen or ligands under Structure.');
  const result=[];
  for(const a of uniq.values()){
    const ch=(objects.size>1?a[10]+'/':'')+(a[4]||a[12]||'–');
    const key=JSON.stringify([a[10],a[12],a[4],a[5],a[6]]);
    if(!residues.has(key))residues.set(key,residues.size);
    chains.add(ch);
    result.push({xyz:a.slice(0,3),radius:radii.get(a[3])||1.7,element:a[3],
      ch,atomName:a[7],resName:a[6],ss:a[13],polymer:JSON.stringify([a[10],a[12],a[4]]),
      res:residues.get(key),resi:a[5],colour:a[11],isHet:a[9]});
  }
  return centreModel(result,[...chains],residues.size);
}
function centreModel(result,chains,residues){
  const lo=[Infinity,Infinity,Infinity], hi=lo.map(v=>-v);
  for(const {xyz} of result){
    for(let i=0;i<3;i++){lo[i]=Math.min(lo[i],xyz[i]);hi[i]=Math.max(hi[i],xyz[i]);}
  }
  const center=lo.map((x,i)=>(x+hi[i])/2);
  let extent=0;
  for(const a of result){
    a.xyz=a.xyz.map((x,j)=>x-center[j]);
    extent=Math.max(extent,Math.hypot(...a.xyz)+a.radius);
  }
  return {atoms:result,extent,chains,residues};
}
function random2(x,y=0){
  let w=(Math.imul(x,0x7d36fd95)^Math.imul(y,0xab93c51f))+0x6265ac5f|0;
  w^=w>>>16;w=Math.imul(w,0x7feb352d);w^=w>>>15;w=Math.imul(w,0x846ca68b);
  return ((w^(w>>>16))&0xffffff)/16777216;
}
const hex=values=>'#'+values.map(v=>Math.round(v*255).toString(16).padStart(2,'0')).join('');
function rgb(hex){return [1,3,5].map(k=>parseInt(hex.slice(k,k+2),16)/255);}
// Four RGBA texels per atom. No limits on residue numbering or chain letters.
function atomData(model,opt){
  const texels=new Float32Array(4096*Math.ceil((model.atoms.length+1)/256));
  const chains=new Map(model.chains.map((c,i)=>[c,i]));
  // Composition of the original print in normalized sequence coordinates.
  const bands=[[.011,0],[.042,1],[.100,2],[.153,1],[.166,0],[.237,1],
    [.246,0],[.378,2],[.414,1],[.493,0],[.551,1],[.586,0],[.723,2],
    [.746,0],[.852,1],[.856,0],[.900,2],[.927,0],[.993,2],[1,0]];
  model.atoms.forEach((a,i)=>{
    const [x,y,z]=a.xyz, t=a.res/Math.max(1,model.residues);
    let col=bands.find(stop=>t<stop[0])[1];
    let base=null;
    if(opt.mode==='reference'){
      col=a.slot;
    }else if(opt.mode==='chains'){
      const j=chains.get(a.ch);col=j%3;
      if(Object.hasOwn(opt.overrides,a.ch))base=rgb(opt.overrides[a.ch]);
    }else if(opt.mode==='domains'){
      const f=18/model.extent;
      const u=Math.sin(f*(.27*x-.22*y+.12*z))+.5*Math.cos(f*(.31*z+.17*y));
      col=u<-.34?1:u>.38?2:0;
    }else if(opt.mode==='element'){
      col=a.element==='C'?0:a.element==='O'?1:2;
    }else if(opt.mode==='pymol' && a.colour){
      const value=hex(a.colour.map(v=>v/255));
      base=rgb(opt.remap?.[value]||value);
      col=0;
    }else if(opt.mode==='mono'){col=0;}
    const lum=.078*(random2(a.res+121)-.5)+.058*(random2(i+35)-.5)-
      (a.element==='O'?.117:a.element==='N'?.064:a.element==='C'?0:.149);
    const seed=random2(i+812);
    const group=base ? 3+Math.round(base[0]*255)*65536+Math.round(base[1]*255)*256+Math.round(base[2]*255) : col;
    texels.set([x,y,z,a.radius, col,a.res,lum,seed, ...(base||[-1,-1,-1]),group,
      random2(i,28),random2(i,72),random2(i,15),random2(i,33)],(i+1)*16);
  });
  return texels;
}
