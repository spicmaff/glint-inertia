// Selection is per source. Presets, renderers and language changes keep it.
function partsLabel(selection){
  if(!selection)return tr('Original','Исходная');
  const label=selection.assembly?tr('Assembly ','Сборка ')+selection.assembly:'';
  const subset=selection.names.length<selection.total;
  const names=subset?(selection.names.length<=3?selection.names.join(', '):
    selection.names.length+tr(' of ',' из ')+selection.total):'';
  return [label,names].filter(Boolean).join(' · ');
}

function syncSelection(){
  const button=$('pickParts');
  button.hidden=!scene||!!scene.small||!!(reference&&!$('pdbDialog'));
  if(button.hidden)return;
  const label=reference?'RCSB · '+reference.id:partsLabel(scene.selection);
  $('partSummary').textContent=label;
  button.title=reference?tr('Load full entry to select chains','Загрузить полную запись для выбора цепей'):label;
}

function mountSelection(){
  const dialog=$('partsDialog'),assembly=$('assembly'),list=$('chainList');
  let catalog,plan;
  const checks=()=>Array.from(list.querySelectorAll('input'));
  function message(text){
    $('partsError').textContent=text;
    $('partsError').hidden=!text;
  }
  function update(){
    const items=checks(),on=items.filter(c=>c.checked);
    const count=on.reduce((sum,c)=>sum+plan.chains.get(c.value).size,0);
    $('chainCount').textContent=tr('Chains ','Цепи ')+on.length+' / '+items.length;
    $('partsSize').textContent=plan?quantity(count,'atom','atoms',['атом','атома','атомов'])+
      tr(' before filtering',' до фильтрации'):'';
    $('clearChains').disabled=!on.length;
    $('allChains').disabled=on.length===items.length;
    $('applyParts').disabled=!on.length||count>LIMIT;
    message(!plan?errorText(assemblyError):count>LIMIT?errorText(selectionLimit):'');
  }
  function choose(test){
    for(const input of checks())input.checked=test(input);
    update();
  }
  function populate(){
    list.replaceChildren();
    plan=null;
    try{plan=chainPlan(scene,assembly.value,catalog);}
    catch{update();return;}
    const current=scene.selection;
    const saved=current?.assembly===plan.id?new Set(current.names):null;
    const rows=document.createDocumentFragment();
    for(const [name,chain] of plan.chains){
      const row=document.createElement('div'),label=document.createElement('label');
      const check=document.createElement('input'),id=document.createElement('b');
      check.type='checkbox';check.value=name;check.checked=!saved||saved.has(name);
      check.setAttribute('aria-label',tr('Chain ','Цепь ')+name);
      id.textContent=name;
      const size=document.createElement('small');
      size.textContent=quantity(chain.size,'atom','atoms',['атом','атома','атомов']);
      const only=document.createElement('button');
      only.className='link';
      only.textContent=tr('Only','Только');
      only.setAttribute('aria-label',tr('Only chain ','Только цепь ')+name);
      only.onclick=()=>choose(c=>c===check);
      label.append(check,id,size);
      row.append(label,only);
      rows.append(row);
    }
    list.append(rows);
    list.scrollTop=0;
    update();
  }
  function open(){
    if(!scene||scene.small)return;
    if(reference){
      // Gallery prints lack chain IDs. Let the user explicitly request the
      // complete record before offering its assemblies.
      if($('pdbDialog'))openLookup(reference.id);
      return;
    }
    catalog=assemblyCatalog(scene);
    $('partsSource').textContent=scene.name+' · '+tr('Biological assembly','Биологическая сборка');
    assembly.replaceChildren(new Option(tr('Original coordinates','Исходные координаты'),''));
    for(const [id,entry] of catalog){
      const count=entry.count>0?' · '+quantity(entry.count,'subunit','subunits',['субъединица','субъединицы','субъединиц']):'';
      assembly.add(new Option(tr('Assembly ','Сборка ')+id+count,id));
    }
    assembly.value=scene.selection?.assembly||'';
    $('noAssembly').hidden=!!catalog.size;
    assembly.disabled=!catalog.size;
    populate();
    dialog.showModal();
  }
  $('pickParts').onclick=open;
  assembly.onchange=populate;
  list.onchange=update;
  $('allChains').onclick=()=>choose(()=>true);
  $('clearChains').onclick=()=>choose(()=>false);
  $('closeParts').onclick=()=>dialog.close();
  dialog.onclose=()=>{
    if(dialog.open)return;
    plan=catalog=null;
    list.replaceChildren();
  };
  $('applyParts').onclick=()=>{
    const previous=scene.selection;
    try{
      const names=new Set(checks().filter(c=>c.checked).map(c=>c.value));
      scene.selection=selectChains(plan,names);
      reload();
    }catch(error){
      scene.selection=previous;
      message(errorText(error.message));
      return;
    }
    // Fit the new extent while retaining the viewing angle and playback.
    for(const p of playing?[pose,basePose]:[pose])Object.assign(p,{zoom:1,x:0,y:0});
    dialog.close();
  };
}
