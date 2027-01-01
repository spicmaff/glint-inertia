// Optional data refresh. Pass a directory containing the RCSB CIF files
// listed in web/README.md. The normal site build needs no network or Node.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const read=file=>fs.readFileSync(file,'utf8')
const studio=['structure','mmcif','assemblies'].map(s=>read(path.join(__dirname,'../../glint_inertia',s+'.js'))).join('\n')
const {parseMMCIF,chainPlan,selectChains,filterAtoms,hemoglobinModel}=new Function(
  studio+'\n'+read(path.join(__dirname,'geometry.js'))+
  '\nreturn {parseMMCIF,chainPlan,selectChains,filterAtoms,hemoglobinModel}')()
const file=id=>parseMMCIF(read(path.join(process.argv[2],id+'.cif')),id)

function pack(id) {
  const source=file(id)
  assert.equal(source.entry,id)
  const plan=chainPlan(source,'1')
  const assembly=[...plan.chains.keys()]
  const selected=selectChains(plan,new Set(assembly))
  const model=filterAtoms(source,{})
  const first=source.atoms.find(a=>!a[9])
  assert.equal(first[7],model.atoms[0].atomName)
  const offset=model.atoms[0].xyz.map((v,i)=>first[i]-v)
  const chains={},rows=[]
  for(const a of model.atoms) {
    if(!rows[a.res]) {
      rows[a.res]=['',-1]
      ;(chains[a.ch]??=[]).push(rows[a.res])
    }
    const row=rows[a.res]
    if(a.atomName==='CA')row[1]=row[0].length
    assert.match(a.element,/^[CNOS]$/)
    row[0]+=a.element
    row.push(...a.xyz.map((v,i)=>Math.round((v+offset[i])*1000)))
  }
  assert(rows.every(r=>r[1]>=0))
  const entry={id,chains,assembly}
  if(id==='1OUT')entry.mate=plan.chains.get('A-2').parts[0].matrix
  for(const built of [false,true]) {
    const actual=hemoglobinModel(entry,built)
    const expected=filterAtoms(built?{...source,selection:selected}:source,{})
    assert.deepEqual(actual.chains,expected.chains)
    assert.equal(actual.atoms.length,expected.atoms.length)
    expected.atoms.forEach((a,i)=>{
      const b=actual.atoms[i]
      assert(a.ch===b.ch&&a.element===b.element&&a.res===b.res&&a.xyz.every((v,k)=>Math.abs(v-b.xyz[k])<1e-8))
    })
  }
  checkAssembly(id,1,selected)
  if(id==='1HV4') {
    const second=chainPlan(source,'2')
    assert.deepEqual([...second.chains.keys()],['E','F','G','H'])
    checkAssembly(id,2,selectChains(second,new Set(second.chains.keys())))
  }
  console.log(id,model.atoms.length,'protein atoms, assemblies checked')
  return entry
}

// An independent reference including waters, alternate sites and hemes.
function checkAssembly(id,n,selected) {
  const key=a=>JSON.stringify(a.slice(3,9))
  const deposited=file(id+'-assembly'+n)
  const reference=new Map(deposited.atoms.map(a=>[key(a),a]))
  assert.equal(selected.atoms.length,reference.size)
  for(const a of selected.atoms) {
    const b=reference.get(key(a))
    assert(b&&a.slice(0,3).every((v,k)=>Math.abs(v-b[k])<=.00051))
    reference.delete(key(a))
  }
  assert.equal(reference.size,0)
}
const data=['1OUT','2HHB','1HV4'].map(pack)
fs.writeFileSync(path.join(__dirname,'models.json'),'[\n'+data.map(e=>JSON.stringify(e)).join(',\n')+'\n]\n')
