// Public editions only. The query also works on its own for hand-written
// links. Camera and non-default style controls live in a versioned fragment.
const renderNames=['glint','riso','raster','ribbon','tempera'];
const linkLimit=8192;

function changes(values,base){
  return Object.fromEntries(Object.entries(values).filter(([k,v])=>JSON.stringify(v)!==JSON.stringify(base[k])));
}

function sceneLink(doc){
  const {source,settings,assembly,chains,camera,layout,track}=doc;
  if(source.type==='local')return '';
  const url=new URL(/https?:/.test(location.protocol)&&location.pathname.endsWith('/studio/')?
    location.origin+location.pathname:'https://spicmaff.github.io/glint-inertia/studio/');
  const q=url.searchParams;
  q.set(source.type,source.id);
  if(assembly)q.set('assembly',assembly);
  if(chains)for(const chain of chains)q.append('chain',chain);
  q.set('render',renderNames[settings.press]);
  q.set('color',settings.mode);
  q.set('lang',language);
  // Palette banks follow source changes. Never send an earlier PyMOL object's
  // name or colour map along with a public gallery or PDB link.
  const allowed=new Set(model.chains);
  const base=defaults(),style=changes(settings,base);
  delete style.press;delete style.mode;
  // Distinguish an independent default from the old shared graphic slider.
  if('graphic' in style)style.moleculeGraphic=settings.moleculeGraphic;
  if(style.palettes){
    style.palettes=style.palettes.map((p,i)=>{
      const overrides=Object.fromEntries(Object.entries(p.overrides).filter(([name])=>allowed.has(name)));
      return changes({...p,overrides,remap:{}},base.palettes[i]);
    });
  }
  if(!Object.keys(style).length&&track==='turn'&&layout==='single'&&!camera.fit&&
     !camera.x&&!camera.y&&!camera.pitch&&!camera.yaw&&camera.zoom===1&&
     camera.view.every((v,i)=>v===scene.view[i]))return url.href.length<=linkLimit?url.href:'';
  const bytes=new TextEncoder().encode(JSON.stringify({style,camera,layout,track}));
  if(bytes.length>linkLimit)return '';
  url.hash='v1='+btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  return url.href.length<=linkLimit?url.href:'';
}

function readSceneLink(url){
  const q=url.searchParams;
  const types=['pdb','gallery','molecule','demo'].filter(k=>q.has(k));
  if(!types.length)return null;
  const type=types[0],value=q.get(type);
  const id=type==='pdb'?pdbIdentifier(value):value;
  requireScene(types.length===1&&q.getAll(type).length===1&&id&&url.href.length<=linkLimit,invalidLink);
  const press=renderNames.indexOf((q.get('render')||'glint').toLowerCase());
  const mode=q.get('color')||({gallery:'reference',molecule:'element'})[type]||'segments';
  requireScene(press>=0&&['reference','chains','element','segments','domains','mono'].includes(mode),invalidLink);
  let extra={};
  if(url.hash){
    const encoded=url.hash.slice(4);
    requireScene(url.hash.startsWith('#v1=')&&/^[\w-]+$/.test(encoded),invalidLink);
    const text=atob(encoded.replace(/-/g,'+').replace(/_/g,'/'));
    extra=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(text,c=>c.charCodeAt(0))));
    requireScene(record(extra)&&record(extra.style)&&record(extra.camera),invalidLink);
    readCamera(extra.camera);
  }
  const chains=q.getAll('chain');
  if(q.has('chains'))chains.push(...q.get('chains').split(','));
  requireScene(chains.every(Boolean),invalidLink);
  return {source:{type,id},assembly:q.get('assembly')||'',chains:chains.length?chains:null,
    settings:{palettes:[],...extra.style,press,mode},camera:extra.camera??null,
    track:extra.track??'turn',layout:extra.layout??'single'};
}

function openSceneLink(url){
  try{
    const doc=readSceneLink(url);
    if(!doc)return false;
    if(doc.source.type==='pdb'){
      openLinkedPDB(doc.source.id,structure=>{
        if(!url.searchParams.has('color')&&smallSelection(structure.atoms))doc.settings.mode='element';
        restoreScene({...doc,structure});
      });
    }else restoreScene(doc);
  }catch{warn(Error(invalidLink));}
  return true;
}
