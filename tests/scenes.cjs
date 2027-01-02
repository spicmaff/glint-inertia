// Run the shipped scene readers and writers without WebGL or the network.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const core=read('downloads/Glint-Inertia.html').split('<script>\n')[1].split('try{init();}')[0];
const elements={track:{value:'steady'},layout:{value:'single'},pdbDialog:{},alert:{}};
const run=new Function('document','location','assert','gallery','builtins','raw',
  core+'\n'+read('glint_inertia/links.js')+`
  return (async()=>{
    collection=gallery;molecules=builtins;
    initialScene=parsePDB(raw,'1EMA');
    renderer={fit:{zoom:1.04,y:.05}};
    pose={view:identity,yaw:3.781,pitch:-.017,x:.22,y:-.04,zoom:1.27};
    const bytes=doc=>new Blob([JSON.stringify(doc)]);
    let result=null;
    sources=()=>{};
    pickSource=(value,saved)=>{result={value,...saved};};
    async function roundtrip(expected){
      const doc=captureScene();
      const f=sceneFile();
      result=null;
      await openSceneFile(f);
      assert.equal(result.value,expected);
      const clean=JSON.parse(JSON.stringify(result));
      assert.deepEqual(clean.camera,doc.camera);
      assert.deepEqual(clean.options,JSON.parse(JSON.stringify(doc.settings)));
      if(expected==='file'){
        assert.deepEqual(imported.atoms,scene.atoms);
        assert.equal(sceneLink(doc),'');
        return;
      }
      const url=new URL(sceneLink(doc));
      assert.equal(url.origin,'https://spicmaff.github.io');
      assert(!url.search.includes('atoms'));
      result=null;
      restoreScene(readSceneLink(url));
      assert.deepEqual(JSON.parse(JSON.stringify(result)),clean);
    }
    const link=s=>readSceneLink(new URL('https://example.org/studio/?'+s));
    const hand=link('pdb=1out&assembly=1&chains=A,B-2&render=riso&color=chains');
    assert.deepEqual(hand.source,{type:'pdb',id:'1OUT'});
    assert.deepEqual(hand.chains,['A','B-2']);
    assert.equal(hand.settings.press,1);
    assert.equal(link('scene=caffeine'),null);
    for(const bad of ['pdb=../test','pdb=http://bad','pdb=4HHB&pdb=1OUT','demo=1EMA&pdb=4HHB',
                       'gallery=1CLL#v2=test','pdb=4hhb&render=unknown','pdb=1out#v1=!!'])
      assert.throws(()=>link(bad));

    scene=initialScene;model=filterAtoms(scene,opt);
    await roundtrip('initial');
    for(const [i,m] of molecules.entries()){
      scene=moleculeScene(m);
      opt={...defaults(),press:i%5,atomColours:'balance',spaceFill:!!(i%2),mode:'element',smallHydrogen:'show'};
      if(m.name==='Vanillin')Object.assign(opt,{press:4,spaceFill:false,smallHydrogen:'polar',
        facets:.82,moleculeGraphic:.31,graphic:.56});
      model=filterAtoms(scene,opt);
      await roundtrip('mol'+i);
    }
    for(const [i,entry] of collection.entries()){
      reference=entry;scene={view:entry.view};model=readReference(entry);
      opt={...defaults(),...galleryProfile(model.atoms.length),mode:'reference',press:i%5,graphic:.78,partition:-37};
      opt.palettes[4].teal="#133456";
      pose.view=entry.view;
      await roundtrip(String(i));
    }
    const print=sceneFile();collection=[];
    await openSceneFile(print);
    assert.deepEqual(imported.print,reference);

    reference=null;
    scene=imported=moleculeScene(builtins[0]);scene.name='private file';
    opt={...defaults(),mode:'element'};
    model=filterAtoms(scene,opt);
    pose.view=identity;
    await roundtrip('file');
    assert.deepEqual(imported.bonds,scene.bonds);
    const valid=JSON.parse(await sceneFile().text());
    result=null;
    for(const edit of [d=>d.glintScene++,d=>d.structure.atoms[0][0]=null,
        d=>d.structure.bonds[0][1]=1000,d=>d.settings.palettes[0].sand='bad',
        d=>d.camera.zoom=-1,d=>d.camera.view[0]=0,d=>d.settings.radius=45,
        d=>d.layout='bad',d=>d.track='bad',d=>d.chains=['unknown']]){
      const copy=structuredClone(valid);edit(copy);
      await assert.rejects(openSceneFile(bytes(copy)));
      assert.equal(result,null);
    }
    await assert.rejects(openSceneFile(bytes(styleData(opt))),/preset/);
    await assert.rejects(openSceneFile(new Blob(['{'])),/JSON/);
    await assert.rejects(openSceneFile({size:50000001}),/50 MB/);

    // Per-object colours can survive a source switch. Do not leak old names.
    const demo=link('pdb=1out');
    opt.palettes[0].overrides['private-object/A']='#cf3312';
    opt.palettes[0].overrides.A='#134647';
    model={chains:['A']};
    assert(!JSON.stringify(captureScene()).includes('private-object'));
    const url=new URL(sceneLink({...captureScene(),source:demo.source}));
    const decoded=readSceneLink(url);
    assert.deepEqual(decoded.settings.palettes[0].overrides,{A:'#134647'});
    opt=defaults();
    pose={view:identity,x:0,y:0,yaw:0,pitch:0,zoom:1};
    const simple={...captureScene(),track:'turn',source:demo.source};
    assert.equal(new URL(sceneLink(simple)).hash,'');
    assert.equal(sceneLink({...simple,chains:['a'.repeat(8300)]}),'');
    console.log('Scene JSON, public URLs, all 44 examples, private sources and invalid input passed');
  })()`);
run({getElementById:id=>elements[id]},new URL('file:///offline.html'),assert,
    JSON.parse(read('examples/orbit/structures.json')),JSON.parse(read('glint_inertia/molecules.json')),
    read('examples/1ema.pdb')).catch(error=>{console.error(error);process.exitCode=1;});
