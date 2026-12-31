// One renderer per geometry, shared by four finishes. Allocate the extra
// WebGL contexts only when a comparison is first opened.
function mountComparison(){
  const panel=$('compare'), select=$('substance'), angle=$('orbitAngle'), playButton=$('goOrbit');
  const buttons=panel.querySelectorAll('[data-ink]');
  const russian=navigator.language.toLowerCase().startsWith('ru');
  const names={
    Caffeine:'Кофеин',Aspirin:'Аспирин',Benzene:'Бензол',Pyridine:'Пиридин',
    Naphthalene:'Нафталин',Cyclohexane:'Циклогексан',Ethanol:'Этанол',Acetone:'Ацетон',
    Acetonitrile:'Ацетонитрил','Acetic acid':'Уксусная кислота',DMSO:'Диметилсульфоксид',
    Dichloromethane:'Дихлорметан',Glycine:'Глицин',Vanillin:'Ванилин',
    'β-D-Glucose':'β-D-глюкоза',Adamantane:'Адамантан'
  };
  if(russian){
    panel.lang='ru';
    for(const node of document.querySelectorAll('[data-ru]'))node.textContent=node.dataset.ru;
    for(const node of panel.querySelectorAll('[data-label-ru]'))node.setAttribute('aria-label',node.dataset.labelRu);
  }
  const rotate=playButton.textContent;
  const cfg={...defaults(),mode:'element',atomColours:'balance'};
  const tide=ribbonStyles.find(style=>style.id==='05');
  applyRibbonStyle(cfg,tide);
  const titles=['Glint','Riso','Raster','Ribbon'],inks=['#222824','#203aa3','#211e13','#fff7e2'];
  const camera={view:identity,x:0,y:-.04,yaw:0,pitch:0,zoom:.941,lag:new Inertia().sample(0)};
  const rows=[];
  let theta=0,spin=false,mark=null,request=0,dragX=null,hydrogenChanged=false;

  function makeRow(index){
    const draw=new Renderer(document.createElement('canvas'));
    const tiles=titles.map((title,i)=>{
      const div=document.createElement('div'), label=document.createElement('b'), tag=document.createElement('span');
      const canvas=document.createElement('canvas'), key=document.createElement('div');
      div.className='tile'; tag.textContent='0'+(i+1);
      label.append(tag,title);label.style.color=inks[i];
      canvas.setAttribute('aria-label',title+' · '+$('geometry'+index).textContent);
      key.className='localKey';key.style.color=inks[i];
      div.append(canvas,label,key);
      $('grid'+index).append(div);
      return {ctx:canvas.getContext('2d',{alpha:false}),key};
    });
    return {draw,tiles};
  }
  function update(){
    if(!request&&panel.open)request=requestAnimationFrame(paint);
  }
  function play(flag){
    spin=flag;mark=null;
    playButton.textContent=flag?(russian?'Пауза':'Pause'):rotate;
    playButton.setAttribute('aria-pressed',String(flag));update();
  }
  function load(){
    const input=select.value===$('protein').value?scene:moleculeScene(molecules[+select.value.slice(3)]);
    $('chemFormula').textContent=input.formula?formulaText(input.formula):'';
    for(const button of buttons)button.setAttribute('aria-pressed',String(button.dataset.ink===cfg.atomColours));
    const hydrogen=$('explicitH');
    const hasH=input.atoms.some(a=>/^[HD]$/.test(a[3]));
    const allH=input.atoms.every(a=>/^[HD]$/.test(a[3]));
    hydrogen.disabled=!hasH||allH;
    hydrogen.checked=hasH&&showHydrogens(input,cfg.smallHydrogen);
    camera.view=input.view||identity;
    rows.forEach(({draw,tiles},i)=>{
      const mol=filterAtoms(input,{...cfg,spaceFill:!!i});
      draw.load(mol,cfg);
      const elements=[...new Set(mol.atoms.map(a=>a.element))].sort((a,b)=>cpkIndex(a)-cpkIndex(b));
      function chips(key,palette){
        key.replaceChildren();
        if(!palette)return;
        for(const el of elements){
          const chip=document.createElement('span');
          chip.textContent=el[0]+el.slice(1).toLowerCase();
          chip.style.setProperty('--dye',palette[cpkIndex(el)]);
          key.append(chip);
        }
      }
      chips($('key'+i),cfg.atomColours==='cpk'?cpkPalette:null);
      tiles.forEach(({key},j)=>chips(key,cfg.atomColours==='balance'?balancePalettes[j]:null));
    });
    mark=null;update();
  }
  function paint(now){
    request=0;
    if(!panel.open)return;
    if(spin&&mark!==null)theta=(theta+(now-mark)*360/8000)%360;
    mark=now;
    camera.yaw=theta*TAU/360;angle.value=theta;$('orbitDegrees').value=Math.round(theta)+'°';
    const width=rows[0].tiles[0].ctx.canvas.clientWidth,moving=spin||dragX!==null;
    const side=Math.max(128,Math.min(moving?390:850,Math.round(width*(moving?Math.min(devicePixelRatio,1.28):2))));
    for(const {draw,tiles} of rows){
      draw.resize(side,side);
      tiles.forEach(({ctx},i)=>{
        if(ctx.canvas.width!==side||ctx.canvas.height!==side)ctx.canvas.width=ctx.canvas.height=side;
        draw.draw(camera,forPress(cfg,i));
        ctx.drawImage(draw.canvas,0,0);
      });
    }
    if(spin)update();
  }
  for(const button of buttons)button.onclick=()=>{
    if(cfg.atomColours===button.dataset.ink)return;
    cfg.atomColours=button.dataset.ink;load();
  };
  select.onchange=load;
  $('explicitH').onchange=()=>{
    hydrogenChanged=true;
    cfg.smallHydrogen=$('explicitH').checked?'show':'hide';load();
  };
  playButton.onclick=()=>play(!spin);
  angle.oninput=()=>{theta=+angle.value;play(false);};
  $('originAngle').onclick=()=>{theta=0;play(false);};
  panel.onpointerdown=e=>{
    if(e.target.tagName!=='CANVAS'||!e.isPrimary)return;
    e.target.setPointerCapture(e.pointerId);
    dragX={id:e.pointerId,x:e.clientX,angle:theta,scale:180/e.target.clientWidth};play(false);
  };
  panel.onpointermove=e=>{
    if(!dragX||e.pointerId!==dragX.id)return;
    theta=((dragX.angle+(e.clientX-dragX.x)*dragX.scale)%360+360)%360;update();
  };
  panel.onlostpointercapture=()=>{dragX=null;update();};
  panel.onkeydown=e=>{
    e.stopPropagation();
    if(e.code==='Space'&&!e.target.closest('button,input,select')){
      e.preventDefault();play(!spin);
    }
  };
  function enter(){
    if(!model?.small)return;
    pause();
    const source=$('protein').value;
    select.replaceChildren();
    if(!source.startsWith('mol'))select.add(new Option(scene.name,source));
    molecules.forEach((m,i)=>select.add(new Option((russian&&names[m.name])||m.name,'mol'+i)));
    select.value=source;
    cfg.atomColours=opt.atomColours;
    cfg.smallHydrogen=opt.smallHydrogen;
    hydrogenChanged=false;
    theta=((pose.yaw*360/TAU)%360+360)%360;
    camera.pitch=pose.pitch;
    try{
      while(rows.length<2)rows.push(makeRow(rows.length));
      panel.showModal();load();
    }catch(error){
      if(panel.open)panel.close();
      warn(error);
    }
  }
  $('goCompare').onclick=enter;
  $('editOne').onclick=()=>panel.close();
  panel.onclose=()=>{
    play(false);dragX=null;
    opt.atomColours=cfg.atomColours;
    if(hydrogenChanged)opt.smallHydrogen=cfg.smallHydrogen;
    if($('protein').value!==select.value)pickSource(select.value);
    else reload();
    pose.yaw=theta*TAU/360;pose.pitch=camera.pitch;
    sync();wake();
  };
  new ResizeObserver(update).observe($('grid0'));
  if(document.body.dataset.start==='balance'&&model?.small){
    opt.atomColours='balance';opt.smallHydrogen='show';
    applyRibbonStyle(opt,tide);
    $('track').value='steady';opt.period=8;
    reload();sync();enter();
  }
}
