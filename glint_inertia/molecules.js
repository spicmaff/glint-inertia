// CPK-inspired inks. The first entry is for bonds and the last for unlisted
// elements. The voxel shader and the atom texture share these same indices.
const cpkInks={
  bond:'#989893',C:'#3b414a',H:'#fff9e9',N:'#2456ce',O:'#e23923',
  S:'#e9b416',P:'#fa7822',CL:'#239451',F:'#89cc61',BR:'#952f25',
  I:'#8346aa',B:'#ec91a4',SI:'#c99d76',FE:'#b55d34',other:'#ae699b'
};
const cpkPalette=Object.values(cpkInks);
// The palette follows the active finish, while the slot in the atom buffer
// stays fixed. Riso and Raster can therefore draw the same molecule in a pair.
const balancePalettes=[
  // Glint: pine, cornflower and vermilion.
  {bond:'#b99a73',C:'#126560',H:'#fff3da',N:'#677ddc',O:'#e75036',
   S:'#d9a324',P:'#eb8334',CL:'#6c9637',F:'#add45c',BR:'#933c2b',
   I:'#884590',B:'#df87a2',SI:'#c59672',FE:'#b46648',other:'#ab7198'},
  // Riso: dense indigo, light cyan and raspberry.
  {bond:'#9787ae',C:'#302d70',H:'#fff3db',N:'#60c0e0',O:'#f04073',
   S:'#edb439',P:'#ff7e3b',CL:'#2b9e77',F:'#90cd6a',BR:'#a33b49',
   I:'#8c47b9',B:'#f59fb7',SI:'#c6927b',FE:'#c16d41',other:'#b073b2'},
  // Raster: a dark key plate with two spot colours.
  {bond:'#a48b56',C:'#39322f',H:'#fff9e9',N:'#398dc9',O:'#f25b35',
   S:'#d3a014',P:'#f68d21',CL:'#488d55',F:'#98be39',BR:'#a13a2a',
   I:'#7d50ac',B:'#ec85a7',SI:'#b59265',FE:'#b86430',other:'#b273a2'},
  // Ribbon: lagoon, periwinkle and tangerine.
  {bond:'#639399',C:'#268b89',H:'#fff1d2',N:'#8688f1',O:'#fa744e',
   S:'#e6bc47',P:'#ff9c3d',CL:'#74bd61',F:'#c7e97b',BR:'#ba4b41',
   I:'#ba65ce',B:'#fa9bc0',SI:'#e1b58a',FE:'#c57646',other:'#c37eb3'},
  // Tempera: verdigris, ultramarine and vermilion.
  {bond:'#b29b72',C:'#087571',H:'#fff3d4',N:'#5653be',O:'#dd3220',
   S:'#eba81b',P:'#fa7029',CL:'#609639',F:'#add45c',BR:'#933c2b',
   I:'#884590',B:'#df87a2',SI:'#c59672',FE:'#b46648',other:'#ab7198'}
].map(palette=>Object.keys(cpkInks).map(el=>palette[el]));
function atomColourMode(s){
  if(['style','balance','cpk'].includes(s.atomColours))return s.atomColours;
  return s.cpk===true?'cpk':'style'; // Read the original CPK preview.
}
function elementPalette(mode,finish){
  return mode==='balance'?balancePalettes[finish]:cpkPalette;
}
const cpkSlots=new Map(Object.keys(cpkInks).map((el,i)=>[el,i]));
function cpkIndex(el){
  return cpkSlots.get(el==='D'?'H':el)??cpkSlots.get('other');
}

// Coordinates in Å. Bond endpoints always index the original atom table until
// filtering. Keep actual connectivity separate from the cylinders used to draw it.
function moleculeScene({atoms,bonds,name,formula}){
  return {name,formula,view:identity,small:true,bonds,atoms:atoms.map(([x,y,z,el],i)=>
    [x,y,z,el,'','1','MOL',el+(i+1),'',1,'',null,''])};
}
function parseMol(text,name){
  // Read only the first MOL block of a V2000 SD file, preserving 2D coordinates.
  const end=text.search(/^\$\$\$\$\s*$/m);
  const lines=(end<0?text:text.slice(0,end)).split(/\r?\n/),header=lines[3]||'';
  if(!/V2000\s*$/.test(header))throw Error('Use a V2000 MOL or SDF file.');
  const field=(s,i,n=3)=>Number(s?.slice(i,i+n).trim()||NaN);
  const n=field(header,0),m=field(header,3);
  if(!Number.isInteger(n)||n<1||n>999||!Number.isInteger(m)||m<0||m>999)
    throw Error('Invalid V2000 counts.');
  const atoms=[],bonds=[],pairs=new Set();
  for(let i=0;i<n;i++){
    const line=lines[4+i],p=[0,10,20].map(j=>field(line,j,10));
    const el=line?.slice(31,34).trim().toUpperCase();
    if(!el||!/^[A-Z]{1,2}$/.test(el)||!p.every(x=>Number.isFinite(x)&&Math.abs(x)<1e7))
      throw Error('Invalid MOL atom '+(i+1)+'.');
    atoms.push([...p,el]);
  }
  for(let k=0;k<m;k++){
    const line=lines[4+n+k],i=field(line,0)-1,j=field(line,3)-1,order=field(line,6);
    const key=Math.min(i,j)*n+Math.max(i,j);
    if(!atoms[i]||!atoms[j]||i===j||pairs.has(key)||![1,2,3,4].includes(order))
      throw Error('Invalid or unsupported MOL bond '+(k+1)+'.');
    pairs.add(key);
    bonds.push([i,j,order]);
  }
  if(!lines.slice(4+n+m).some(s=>/^M  END\s*$/.test(s)))throw Error('Incomplete MOL record.');
  return moleculeScene({atoms,bonds,name});
}

// Guess only for a single small residue without a backbone. Never infer bond
// orders from distance or connect separate objects, solvent or protein chains.
function smallSelection(atoms){
  if(atoms.length<2||atoms.length>256)return false;
  const first=atoms[0];
  return !/^(HOH|WAT|DOD|H2O|CRO|MSE|SEC|SEP|TPO|PTR|HYP)$/.test(first[6])&&atoms.every(a=>
    [4,5,6,10,12].every(k=>a[k]===first[k])&&
    !(a[3]==='C'&&a[7]==='CA'&&!a[9])&&!a[13]);
}
function guessBonds(atoms){
  const cov={H:.31,D:.31,B:.84,C:.76,N:.71,O:.66,F:.57,SI:1.11,P:1.07,S:1.05,CL:1.02,BR:1.2,I:1.39};
  const bonds=[];
  for(let i=0;i<atoms.length;i++)for(let j=0;j<i;j++){
    const a=atoms[i],b=atoms[j],r=cov[a[3]]+cov[b[3]];
    const d=Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
    if(d>.4&&d<1.17*r+.06)bonds.push([j,i,1]);
  }
  return bonds;
}
function prepareMolecule(input){
  input.small??=smallSelection(input.atoms);
  if(input.small&&!input.bonds){
    input.bonds=guessBonds(input.atoms);
    input.estimated=true;
  }
}
function showHydrogens(scene,mode){
  return mode==='show'||(mode!=='hide'&&scene.atoms.length<=12)||
    scene.atoms.every(a=>/^[HD]$/.test(a[3]));
}
function moleculeModel(model,scene,indices,settings){
  const {spaceFill}=settings;
  const atoms=model.atoms;
  const bonds=[];
  for(const [a,b,order] of scene.bonds){
    if(indices.has(a)&&indices.has(b))bonds.push([indices.get(a),indices.get(b),order]);
  }
  model.small=true;
  model.spaceFill=!!spaceFill;
  const mode=atomColourMode(settings);
  model.elementPalette=mode==='style'?null:mode;
  model.bonds=bonds;
  model.rods=[];
  if(!spaceFill){
    for(const a of atoms)a.radius=/^[HD]$/.test(a.element)?.26:.27*a.radius;
    model.extent=Math.max(...atoms.map(a=>Math.hypot(...a.xyz)+a.radius));
    model.rods=bondRods(atoms,bonds);
  }
  return model;
}
function bondRods(atoms,bonds){
  const rods=[],neighbours=atoms.map(()=>[]);
  for(const [i,j] of bonds){neighbours[i].push(j);neighbours[j].push(i);}
  const diff=(a,b)=>a.map((x,k)=>x-b[k]);
  const unit=v=>{const n=Math.hypot(...v);return v.map(x=>x/n);};
  for(const [i,j,order] of bonds){
    const a=atoms[i].xyz,b=atoms[j].xyz,d=diff(b,a);
    if(Math.hypot(...d)<1e-5)continue;
    if(order===1){
      rods.push({a,b,r:.128,i,j});continue;
    }
    // Place multiple bonds in the local molecular plane. Offsets rotate with
    // the molecule, including when a bond is seen end-on.
    const axis=unit(d);
    const perp=v=>{
      const dot=v.reduce((s,x,k)=>s+x*axis[k],0);
      return v.map((x,k)=>x-dot*axis[k]);
    };
    let normal;
    for(const k of [...neighbours[i],...neighbours[j]]){
      if(k===i||k===j)continue;
      const v=perp(diff(atoms[k].xyz,a));
      if(Math.hypot(...v)>.08){normal=unit(v);break;}
    }
    // A linear group has no preferred plane. Fall back to the XY plane.
    if(!normal)normal=Math.hypot(axis[0],axis[1])>.01?unit([-axis[1],axis[0],0]):[1,0,0];
    function rod(offset,r,start=0,end=1){
      const p=t=>a.map((x,k)=>x+t*d[k]+offset*normal[k]);
      rods.push({a:p(start),b:p(end),r,i,j});
    }
    if(order===3){
      for(const shift of [-.24,0,.24])rod(shift,.062);
    }else{
      rod(-.139,.083);
      if(order===4){ // Aromatic, distinct from a Kekulé double bond.
        for(let k=0;k<5;k++)rod(.139,.069,k/5,(k+.56)/5);
      }else rod(.139,.083);
    }
  }
  return rods;
}
