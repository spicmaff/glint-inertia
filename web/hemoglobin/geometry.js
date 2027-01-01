// Read the packed protein atoms in deposition coordinates (thousandths
// of an angstrom). Each row is a residue, with a zero-based Cα index.
const add3=(a,b)=>a.map((v,i)=>v+b[i])
const sub3=(a,b)=>a.map((v,i)=>v-b[i])
const mul3=(v,f)=>v.map(x=>x*f)
const unit3=v=>mul3(v,1/Math.hypot(...v))
const cross3=([x,y,z],[X,Y,Z])=>[y*Z-z*Y,z*X-x*Z,x*Y-y*X]
const dot3=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0)
const mean3=points=>mul3(points.reduce(add3),1/points.length)
function transformPoint(m,p) {
  return [0,4,8].map(i=>m[i]*p[0]+m[i+1]*p[1]+m[i+2]*p[2]+m[i+3])
}

function hemoglobinModel(entry,assembled) {
  const names=assembled?entry.assembly:Object.keys(entry.chains)
  const atoms=[]
  let res=0
  for(const name of names) {
    const source=name.split('-')[0]
    for(const [elements,,...coords] of entry.chains[source]) {
      for(let i=0;i<elements.length;i++) {
        const element=elements[i],xyz=coords.slice(i*3,i*3+3).map(n=>n/1000)
        atoms.push({xyz:name===source?xyz:transformPoint(entry.mate,xyz),
          ch:name,element,radius:radii.get(element),res})
      }
      res++
    }
  }
  return centreModel(atoms,names,res)
}

// Orient homologous tetramers by their four chain centroids. For 1HV4 the
// deposited view also needs to separate the two tetramers horizontally.
function plateView(model,assembled) {
  const centres=m=>m.chains.map(key=>mean3(m.atoms.filter(a=>a.ch===key).map(a=>a.xyz)))
  const [a,b,c,d]=centres(assembled)
  let x=unit3(add3(sub3(b,a),sub3(c,d)))
  let z=unit3(cross3(x,sub3(add3(a,b),add3(c,d))))
  let y=cross3(z,x)
  if(model.chains.length===8) {
    const points=centres(model)
    const span=unit3(sub3(mean3(points.slice(4)),mean3(points.slice(0,4))))
    const horizontal=unit3(sub3(span,mul3(z,.35)))
    y=unit3(cross3(add3(z,mul3(x,.1)),horizontal))
    x=horizontal
    z=cross3(x,y)
  }
  return x.flatMap((v,i)=>[v,y[i],z[i]])
}

// Look down the deposited twofold axis. Its positive eigenvector is a
// nonzero column of I + R. For a half turn, t/2 lies on the fixed line.
function symmetryDiagram(entry) {
  const m=entry.mate
  const axis=unit3([1+m[0],m[4],m[8]])
  const origin=mul3([m[3],m[7],m[11]],.5)
  const x=unit3(cross3([0,0,1],axis)),y=cross3(axis,x)
  const traces=Object.values(entry.chains).map(rows=>rows.map(([,ca,...coords])=>{
    const point=sub3(coords.slice(3*ca,3*ca+3).map(v=>v/1000),origin)
    return [dot3(x,point),dot3(y,point)]
  }))
  const [u,v]=mean3(traces.flat())
  const angle=Math.atan2(u,-v)
  const scale=142/Math.max(...traces.flat().map(p=>Math.hypot(...p)))
  return traces.map(path=>path.map(([x,y])=>[
    scale*(x*Math.cos(angle)+y*Math.sin(angle)),
    scale*(y*Math.cos(angle)-x*Math.sin(angle))
  ]))
}
