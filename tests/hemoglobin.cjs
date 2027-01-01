const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8')
const entries=JSON.parse(read('web/hemoglobin/models.json'))
const {hemoglobinModel,plateView,symmetryDiagram,transformPoint}=new Function(
  read('glint_inertia/structure.js')+'\n'+read('web/hemoglobin/geometry.js')+
  '\nreturn {hemoglobinModel,plateView,symmetryDiagram,transformPoint}')()
const near=(x,y)=>assert(Math.abs(x-y)<1e-7,x+' != '+y)
const expected=[
  ['1OUT',['A','B'],2184,4368],
  ['2HHB',['A','B','C','D'],4384,4384],
  ['1HV4',['A','B','C','D','E','F','G','H'],8944,4472]
]
assert.equal(entries.length,expected.length)
for(const [i,entry] of entries.entries()) {
  const unit=hemoglobinModel(entry,false),whole=hemoglobinModel(entry,true)
  assert.deepEqual([entry.id,unit.chains,unit.atoms.length,whole.atoms.length],expected[i])
  assert.deepEqual(whole.chains,i===0?['A','B','A-2','B-2']:['A','B','C','D'])
  for(const model of [unit,whole]) {
    const m=plateView(model,whole)
    for(let i=0;i<3;i++)for(let j=0;j<3;j++)
      near(m[i]*m[j]+m[i+3]*m[j+3]+m[i+6]*m[j+6],i===j?1:0)
    const [a,b,c,d,e,f,g,h,k]=m
    near(a*(e*k-f*h)-b*(d*k-f*g)+c*(d*h-e*g),1)
  }
}

// Check the figure against the full 3D operator for every trout Cα.
// Projected distances from the centre must scale with the distance to
// each atom's mate, and a second half-turn must recover the starting point.
const trout=entries[0],traces=symmetryDiagram(trout)
assert.deepEqual(traces.map(p=>p.length),[142,146])
let scale
for(const [chain,rows] of Object.values(trout.chains).entries()) {
  for(const [i,[elements,ca,...xyz]] of rows.entries()) {
    assert.equal(elements[ca],'C')
    const p=xyz.slice(3*ca,3*ca+3).map(v=>v/1000)
    const mate=transformPoint(trout.mate,p)
    transformPoint(trout.mate,mate).forEach((v,j)=>near(v,p[j]))
    const radius=Math.hypot(...traces[chain][i])
    const distance=Math.hypot(...p.map((v,j)=>v-mate[j]))
    scale??=radius/distance
    near(radius,distance*scale)
  }
}
console.log('Hemoglobin coordinates, cameras and twofold symmetry passed')
