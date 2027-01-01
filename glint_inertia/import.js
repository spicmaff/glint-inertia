function pdbIdentifier(value){
  const id=value.trim();
  if(/^[1-9][a-z0-9]{3}$/i.test(id))return id.toUpperCase();
  if(/^pdb_[a-z0-9]{8}$/i.test(id)){
    return /^pdb_0000[1-9]/i.test(id)?id.slice(-4).toUpperCase():id.toLowerCase();
  }
  return '';
}

const byteLimit=50000000;
function checkSize(bytes){
  if(bytes>byteLimit)throw Error('File exceeds 50 MB. Select a smaller part of the structure in PyMOL.');
}

// Check the decoded byte count too. HTTP lengths may be absent or compressed.
async function structureText(stream){
  const reader=stream.getReader(),decoder=new TextDecoder(),parts=[];
  let size=0;
  try{
    for(;;){
      const {value,done}=await reader.read();
      if(done)break;
      size+=value.byteLength;
      checkSize(size);
      parts.push(decoder.decode(value,{stream:true}));
    }
    parts.push(decoder.decode());
    return parts.join('');
  }catch(error){
    reader.cancel().catch(()=>{});
    throw error;
  }finally{reader.releaseLock();}
}

async function parseStructureFile(file){
  checkSize(file.size);
  const zipped=/\.(?:mm)?cif\.gz$/i.test(file.name);
  const filename=zipped?file.name.slice(0,-3):file.name;
  const name=filename.replace(/\.[^.]*$/,'');
  let text;
  if(zipped){
    if(typeof DecompressionStream==='undefined')throw Error('Unzip this file and open the .cif file.');
    try{text=await structureText(file.stream().pipeThrough(new DecompressionStream('gzip')));}
    catch(error){
      if(error instanceof TypeError)throw Error('Cannot decompress this mmCIF file.');
      throw error;
    }
  }else text=await file.text();
  if(/\.(mol|sdf)$/i.test(filename))return parseMol(text,name);
  if(/\.(?:mm)?cif$/i.test(filename)||/^(?:\s|#[^\n]*\n)*data_\S/i.test(text))return parseMMCIF(text,name);
  return parsePDB(text,name);
}

function showImport(data){
  // Validate coordinates before replacing the current selection or camera.
  validateScene(data);
  const previous=imported,selection=$('protein').value;
  try{
    imported=data;
    sources();pickSource('file');
    $('alert').hidden=true;
  }catch(error){
    imported=previous;
    sources();
    if(selection)pickSource(selection);
    throw error;
  }
}

function mountImport(){
  $('open').onclick=()=>$('file').click();
  $('file').onchange=async e=>{
    const f=e.target.files[0];e.target.value='';
    if(!f)return;
    $('open').disabled=$('lookup').disabled=$('sceneMenu').disabled=true;
    try{
      if(/\.json$/i.test(f.name))await openSceneFile(f);
      else showImport(await parseStructureFile(f));
    }
    catch(error){warn(error);}
    finally{$('open').disabled=$('lookup').disabled=$('sceneMenu').disabled=false;}
  };
}
