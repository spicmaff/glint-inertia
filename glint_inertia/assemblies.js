// All operators are row-major 3 × 4 affine matrices in Cartesian Å.
// A plan holds references to original atoms. Expand just the checked copies.
const assemblyError='Missing or invalid biological assembly instructions.';
const selectionLimit='Over 200,000 atoms. Select fewer chains.';
const maxInstances=8192;

function readOperator(values){
  if(values.length!==12||!values.every(v=>v!=null&&String(v).trim()!==''&&Number.isFinite(+v)))
    throw Error(assemblyError);
  const m=values.map(Number);
  // A rotation must preserve distances, up to rounding of BIOMT fields.
  for(let i=0;i<12;i+=4)for(let j=i;j<12;j+=4){
    const dot=m[i]*m[j]+m[i+1]*m[j+1]+m[i+2]*m[j+2];
    if(!Number.isFinite(dot)||Math.abs(dot-(i===j?1:0))>.001)throw Error(assemblyError);
  }
  const det=m[0]*(m[5]*m[10]-m[6]*m[9])-m[1]*(m[4]*m[10]-m[6]*m[8])+m[2]*(m[4]*m[9]-m[5]*m[8]);
  if(!Number.isFinite(det)||Math.abs(Math.abs(det)-1)>.001)throw Error(assemblyError);
  return m;
}

function composeOperators(a,b){
  const out=[];
  for(let i=0;i<12;i+=4)for(let j=0;j<4;j++){
    out.push(a[i]*b[j]+a[i+1]*b[4+j]+a[i+2]*b[8+j]+(j===3?a[i+3]:0));
  }
  return out;
}

// PDBx oper_expression supports lists, ranges and Cartesian products.
// (X0)(1-60) means apply each numbered operation first, then X0.
function assemblyOperators(expression,operators){
  const text=(expression||'').replace(/\s/g,'');
  const groups=text.startsWith('(')?text.match(/\([^()]+\)/g):[text];
  if(!groups||groups.join('')!==text||groups.length>8)throw Error(assemblyError);
  let result=[];
  for(const group of groups){
    const choices=[];
    function append(id){
      if(choices.length>=maxInstances)throw Error(assemblyError);
      const row=operators.get(id);
      if(!row)throw Error(assemblyError);
      const values=[];
      for(let i=1;i<=3;i++){
        for(let j=1;j<=3;j++)values.push(row['matrix['+i+']['+j+']']);
        values.push(row['vector['+i+']']);
      }
      choices.push(readOperator(values));
    }
    for(const id of group.replace(/^\(|\)$/g,'').split(',')){
      const range=id.match(/^(\d+)-(\d+)$/);
      if(!range){append(id);continue;}
      const start=+range[1],end=+range[2];
      if(!Number.isSafeInteger(end)||start>end||end-start>=maxInstances)throw Error(assemblyError);
      for(let n=start;n<=end;n++)append(String(n));
    }
    if(result.length*choices.length>maxInstances)throw Error(assemblyError);
    result=result.length?result.flatMap(a=>choices.map(b=>composeOperators(a,b))):choices;
  }
  return result;
}

function pdbAssemblies(lines){
  const entries=new Map();
  let active=[],group;
  for(const line of lines){
    const ids=line.match(/^BIOMOLECULE:\s*(.+)/);
    if(ids){
      group=null;
      active=ids[1].split(',').map(s=>s.trim()).filter(Boolean).map(id=>{
        if(!entries.has(id))entries.set(id,{groups:[]});
        return entries.get(id);
      });
      continue;
    }
    const chains=line.match(/^(APPLY THE FOLLOWING TO CHAINS|AND CHAINS):\s*(.*)/);
    if(chains){
      if(chains[1]!=='AND CHAINS'){
        group={keys:[],matrices:new Map()};
        for(const entry of active)entry.groups.push(group);
      }
      if(group)for(const id of chains[2].split(',').map(s=>s.trim()).filter(Boolean))
        group.keys.push(id==='NULL'?'':id);
      continue;
    }
    if(!group||!line.startsWith('BIOMT'))continue;
    const [tag,id,...row]=line.split(/\s+/);
    if(!/^BIOMT[123]$/.test(tag)||!id||row.length!==4){group.invalid=true;continue;}
    if(!group.matrices.has(id))group.matrices.set(id,Array(12).fill(null));
    const m=group.matrices.get(id),offset=(+tag.at(-1)-1)*4;
    if(m[offset]!==null)group.invalid=true;
    m.splice(offset,4,...row);
  }
  return entries;
}

function assemblyCatalog(source){
  const data=source.assemblyData;
  if(!data)return pdbAssemblies(source.remark350||[]);
  const entries=new Map(),operators=new Map();
  for(const row of data.operators)operators.set(row.id,operators.has(row.id)?null:row);
  for(const row of data.definitions)if(row.id)entries.set(row.id,{groups:[],count:+row.oligomeric_count});
  for(const row of data.generators){
    const id=row.assembly_id;
    if(!id)continue;
    if(!entries.has(id))entries.set(id,{groups:[]});
    entries.get(id).groups.push({
      keys:(row.asym_id_list||'').split(',').map(s=>s.trim()).filter(Boolean),
      expression:row.oper_expression,operators
    });
  }
  return entries;
}

function chainPlan(source,id='',catalog=assemblyCatalog(source)){
  const chains=new Map(),multiple=new Set(source.atoms.map(a=>a[10])).size>1;
  function add(name,rows,matrix){
    if(!chains.has(name))chains.set(name,{size:0,parts:[]});
    const chain=chains.get(name);
    chain.size+=rows.length;
    chain.parts.push({rows,matrix});
  }
  // Deposited coordinates include all chains, even if none of the
  // biological assemblies in this entry includes a particular chain.
  if(!id){
    const groups=new Map();
    for(const atom of source.atoms){
      const name=chainName(atom,multiple);
      if(!groups.has(name))groups.set(name,[]);
      groups.get(name).push(atom);
    }
    for(const [name,rows] of groups)add(name,rows,null);
    return {id,chains};
  }
  const entry=catalog.get(id);
  if(!entry?.groups.length)throw Error(assemblyError);
  const segments=new Map(),reserved=new Set();
  for(const atom of source.atoms){
    // Generators address label_asym_id. Ligands and waters often have
    // different labels but share the polymer's author chain ID.
    const key=source.assemblyData?atom[12]:atom[4],name=chainName(atom,multiple);
    reserved.add(name);
    if(!segments.has(key))segments.set(key,new Map());
    const segment=segments.get(key);
    if(!segment.has(name))segment.set(name,[]);
    segment.get(name).push(atom);
  }
  const instances=new Map(),seen=new Set();
  let work=0;
  for(const group of entry.groups){
    if(group.invalid||!group.keys.length)throw Error(assemblyError);
    const matrices=group.matrices?Array.from(group.matrices.values(),readOperator):
      assemblyOperators(group.expression,group.operators);
    if(!matrices.length)throw Error(assemblyError);
    work+=group.keys.length*matrices.length;
    if(work>LIMIT)throw Error(assemblyError);
    for(const matrix of matrices){
      const op=matrix.join(',');
      for(const key of group.keys){
        if(!segments.has(key))throw Error(assemblyError);
        const pair=JSON.stringify([op,key]);
        if(seen.has(pair))continue;
        seen.add(pair);
        for(const [name,rows] of segments.get(key)){
          if(!instances.has(name))instances.set(name,new Map());
          const copies=instances.get(name);
          if(!copies.has(op)){
            if(chains.size>=maxInstances)throw Error(assemblyError);
            let label=name,n=copies.size+1;
            if(copies.size){
              do{label=name+'-'+n++;}while(reserved.has(label)||chains.has(label));
            }
            copies.set(op,label);
          }
          add(copies.get(op),rows,matrix);
        }
      }
    }
  }
  if(!chains.size)throw Error(assemblyError);
  return {id,chains};
}

function selectChains(plan,selected){
  const {id,chains}=plan;
  const names=[...chains.keys()].filter(name=>selected.has(name));
  if(!names.length)throw Error('Select at least one chain.');
  if(!id&&names.length===chains.size)return null;
  if(names.reduce((n,key)=>n+chains.get(key).size,0)>LIMIT)throw Error(selectionLimit);
  const atoms=[];
  for(const name of names)for(const {rows,matrix:m} of chains.get(name).parts){
    for(const atom of rows){
      if(!m){atoms.push(atom);continue;}
      const copy=atom.slice(),[x,y,z]=atom;
      for(let i=0;i<3;i++){
        const k=i*4;
        copy[i]=m[k]*x+m[k+1]*y+m[k+2]*z+m[k+3];
        if(!Number.isFinite(copy[i])||Math.abs(copy[i])>=1e7)throw Error(assemblyError);
      }
      copy[4]=name;
      atoms.push(copy);
    }
  }
  return {assembly:id,names,total:chains.size,order:[...chains.keys()],atoms};
}
