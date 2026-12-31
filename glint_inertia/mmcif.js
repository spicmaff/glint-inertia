// Read the first PDBx/mmCIF data block. Token boundaries are independent
// of line breaks. Only a bare word can be a tag, a keyword or a null marker.
function cifRows(source,visit){
  const text=source.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
  const malformed=()=>{throw Error('Incomplete or invalid mmCIF data.');};
  const space=c=>c===' '||c==='\t'||c==='\n';
  let i=0,kind='';
  function next(){
    while(i<text.length){
      if(space(text[i])){i++;continue;}
      if(text[i]!=='#')break;
      const end=text.indexOf('\n',i);
      i=end<0?text.length:end+1;
    }
    if(i===text.length){kind='end';return '';}
    kind='value';
    const start=i,c=text[i++];
    if(c===';'&&(!start||text[start-1]==='\n')){
      const end=text.indexOf('\n;',i);
      if(end<0)malformed();
      i=end+2;
      if(i<text.length&&!space(text[i]))malformed();
      return text.slice(start+1,end);
    }
    if(c==="'"||c==='"'){
      while(i<text.length&&text[i]!=='\n'){
        if(text[i++]===c&&(i===text.length||space(text[i])))return text.slice(start+1,i-1);
      }
      malformed();
    }
    while(i<text.length&&!space(text[i]))i++;
    const token=text.slice(start,i);
    if(c==='_'){kind='tag';return token.toLowerCase();}
    if(/^(?:loop_$|stop_$|data_|save_|global_$)/i.test(token)){
      kind=token.slice(0,4).toLowerCase();
    }
    return token==='.'||token==='?'?'':token;
  }

  const keep=new Set(['_atom_site','_struct_conf','_struct_sheet_range','_entry','_struct',
    '_pdbx_struct_assembly','_pdbx_struct_assembly_gen','_pdbx_struct_oper_list']);
  const singles=new Map();
  let word=next();
  if(kind==='data')word=next();
  while(kind!=='end'&&kind!=='data'){
    if(kind==='tag'){
      const [category,field]=word.split('.');
      const value=next();
      if(kind!=='value')malformed();
      if(keep.has(category)){
        if(!singles.has(category))singles.set(category,Object.create(null));
        const row=singles.get(category);
        if(!field||Object.hasOwn(row,field))malformed();
        row[field]=value;
      }
      word=next();
      continue;
    }
    if(kind!=='loop')malformed();
    word=next();
    const category=word.split('.')[0],fields=[],row=Object.create(null);
    while(kind==='tag'){
      const [group,field]=word.split('.');
      if(group!==category||!field||Object.hasOwn(row,field))malformed();
      fields.push(field);
      row[field]='';
      word=next();
    }
    if(!fields.length||kind!=='value')malformed();
    // Reuse a single row even for large coordinate tables.
    const wanted=keep.has(category);
    while(kind==='value'){
      for(const field of fields){
        if(kind!=='value')malformed();
        if(wanted)row[field]=word;
        word=next();
      }
      if(wanted)visit(category,row);
    }
    if(kind==='stop')word=next();
  }
  for(const [category,row] of singles)visit(category,row);
}

function parseMMCIF(text,name){
  const atoms=[],trace=[],ranges=new Map();
  const assemblyData={definitions:[],generators:[],operators:[]};
  let model,entry='',title='';
  function coordinate(value){
    const number=Number(value?.replace(/\(\d+\)$/,''));
    if(!value||!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?(?:\(\d+\))?$/.test(value)||
       !Number.isFinite(number)||Math.abs(number)>=1e7)throw Error('Invalid atom coordinates in the mmCIF file.');
    return number;
  }
  // Prefer label sequence positions for secondary structure. Author numbers
  // can skip, repeat with insertion codes, or differ between depositions.
  function secondary(row,ss){
    let labelled=false;
    for(const mode of ['label','auth']){
      const chain=row['beg_'+mode+'_asym_id'];
      const lo=row['beg_'+mode+'_seq_id'],hi=row['end_'+mode+'_seq_id'];
      if(!chain||chain!==row['end_'+mode+'_asym_id']||!lo||!hi||
         !Number.isInteger(+lo)||!Number.isInteger(+hi))continue;
      const key=mode+':'+chain;
      if(!ranges.has(key))ranges.set(key,[]);
      ranges.get(key).push({lo:+lo,hi:+hi,ss,labelled,
        begin:mode==='auth'&&row.pdbx_beg_pdb_ins_code||'',
        end:mode==='auth'&&row.pdbx_end_pdb_ins_code||''});
      labelled=true;
    }
  }
  cifRows(text,(category,row)=>{
    // cifRows reuses the loop record. Keep the assembly instructions, not
    // the expanded coordinates, until the user picks a specific assembly.
    if(category==='_pdbx_struct_assembly'){assemblyData.definitions.push({...row});return;}
    if(category==='_pdbx_struct_assembly_gen'){assemblyData.generators.push({...row});return;}
    if(category==='_pdbx_struct_oper_list'){assemblyData.operators.push({...row});return;}
    if(category==='_entry'){entry=row.id||'';return;}
    if(category==='_struct'){title=(row.title||'').replace(/\s+/g,' ').trim();return;}
    if(category==='_struct_conf'){
      if(/^HELX/i.test(row.conf_type_id))secondary(row,'H');
      return;
    }
    if(category==='_struct_sheet_range'){secondary(row,'S');return;}
    const current=row.pdbx_pdb_model_num||'1';
    model??=current;
    if(current!==model)return;
    if(atoms.length>=LIMIT)throw Error('Over 200,000 atoms. Send a smaller selection from PyMOL.');
    const el=row.type_symbol?.toUpperCase(),atom=row.label_atom_id||row.auth_atom_id;
    const comp=row.label_comp_id||row.auth_comp_id;
    if(!el||!atom||!comp)throw Error('Missing element, atom or residue name in mmCIF.');
    const chain=row.auth_asym_id||row.label_asym_id||'';
    const ins=row.pdbx_pdb_ins_code||'';
    const seq=row.auth_seq_id||row.label_seq_id||'';
    const a=[coordinate(row.cartn_x),coordinate(row.cartn_y),coordinate(row.cartn_z),
      el,chain,seq+ins,comp,atom,row.label_alt_id||row.auth_alt_id||'',
      Number(row.group_pdb?.toUpperCase()==='HETATM'),'',null,row.label_asym_id||'',''];
    atoms.push(a);
    if(atom==='CA'&&el==='C')trace.push({a,label:row.label_seq_id,auth:row.auth_seq_id,ins});
  });
  if(!atoms.length)throw Error('No atom coordinates found in mmCIF.');
  for(const {a,label,auth,ins} of trace){
    const hasLabel=label&&a[12];
    const match=hasLabel&&ranges.get('label:'+a[12])?.find(r=>+label>=r.lo&&+label<=r.hi)||
      auth&&ranges.get('auth:'+a[4])?.find(r=>!(hasLabel&&r.labelled)&&
        (+auth>r.lo||+auth===r.lo&&ins>=r.begin)&&(+auth<r.hi||+auth===r.hi&&ins<=r.end));
    if(match)a[13]=match.ss;
  }
  return {atoms,name,view:identity,entry,title,modelNumber:model,assemblyData};
}
