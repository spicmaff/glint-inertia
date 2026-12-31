// Public studio builds only. No requests on start, typing or example selection.
function pdbIdentifier(value){
  const id=value.trim();
  if(/^[1-9][a-z0-9]{3}$/i.test(id))return id.toUpperCase();
  if(/^pdb_[a-z0-9]{8}$/i.test(id)){
    return /^pdb_0000[1-9]/i.test(id)?id.slice(-4).toUpperCase():id.toLowerCase();
  }
  return '';
}

async function loadPDBEntry(value,signal){
  const id=pdbIdentifier(value);
  if(!id)throw Error('Enter a PDB ID such as 4HHB or pdb_00004hhb.');
  const response=await fetch('https://files.rcsb.org/download/'+id+'.cif',{
    signal,credentials:'omit',referrerPolicy:'no-referrer',redirect:'error'
  });
  if(!response.ok){
    if(response.status===404)throw Error('Entry not found. Check the PDB ID.');
    throw Error('RCSB could not serve this entry. Try again later.');
  }
  const length=Number(response.headers.get('Content-Length'));
  if(length>byteLimit){
    response.body?.cancel().catch(()=>{});
    checkSize(length);
  }
  const result=parseMMCIF(await structureText(response.body),'PDB · '+id);
  if(pdbIdentifier(result.entry)!==id)throw Error('The returned PDB ID does not match the request.');
  result.pdbID=id;
  return result;
}

function openLookup(galleryID=''){
  const parts=!!galleryID;
  $('pdbInfo').hidden=parts;
  $('pdbPartsInfo').hidden=!parts;
  $('pdbID').setAttribute('aria-describedby',(parts?'pdbPartsInfo':'pdbInfo')+' pdbMessage');
  if(parts)$('pdbID').value=galleryID;
  $('pdbMessage').textContent='';
  $('pdbDialog').showModal();
  $('pdbID').select();
}

function mountLookup(){
  const dialog=$('pdbDialog'),input=$('pdbID'),message=$('pdbMessage');
  const controls=dialog.querySelectorAll('input,button:not(#pdbClose)');
  let request=null;
  function showMessage(text,error=false){
    message.textContent=text;
    message.classList.toggle('error',error);
  }
  function busy(value){
    for(const node of controls)node.disabled=value;
    $('pdbForm').setAttribute('aria-busy',String(value));
  }
  function stop(){
    request?.abort();
    request=null;
    busy(false);
  }
  $('lookup').hidden=false;
  $('lookup').onclick=()=>openLookup();
  $('pdbClose').onclick=()=>{stop();dialog.close();};
  dialog.oncancel=stop;
  input.oninput=()=>showMessage('');
  for(const button of $('pdbExamples').querySelectorAll('button')){
    button.onclick=()=>{
      showMessage('');
      input.value=button.textContent;
      input.focus();input.select();
    };
  }
  $('pdbForm').onsubmit=async e=>{
    e.preventDefault();
    if(request)return;
    const controller=request=new AbortController();
    const timer=setTimeout(()=>controller.abort(),30000);
    try{
      busy(true);
      showMessage(tr('Loading structure…','Загружаем структуру…'));
      const data=await loadPDBEntry(input.value,controller.signal);
      if(request!==controller||!dialog.open)return;
      showImport(data);
      showMessage('');
      dialog.close();
      if(!$('pdbPartsInfo').hidden&&!data.small)$('pickParts').click();
    }catch(error){
      if(request!==controller)return;
      const reason=controller.signal.aborted?'RCSB took too long to respond. Try again.':
        error instanceof TypeError?'Could not reach RCSB. Check your connection or open a local file.':error.message;
      showMessage(errorText(reason),true);
    }finally{
      clearTimeout(timer);
      if(request===controller){
        request=null;
        busy(false);
        if(dialog.open){input.focus();input.select();}
      }
    }
  };
}
if(renderer)mountLookup();
