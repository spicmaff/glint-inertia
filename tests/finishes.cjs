// Run from any directory. No browser, npm or network needed.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const core = name => read('downloads/'+name+'.html').split('<script>\n')[1].split('</script>')[0];
const studio = new Function(core('Glint-Inertia').split('try{init();}')[0] +
    ';return {defaults, readFinish, activePress, lightStrength, lightForward, lightNet}')();
const viewer = new Function(core('Glint-360').split('const duration=8, tabs=')[0] +
    ';return {readReference, printProfile, atomData, frameModel, lightTexture, orientation, highlight, okLab, rgb}')();
const db = JSON.parse(read('examples/orbit/structures.json'));
assert.equal(db.length,28);
const config = studio.defaults();
assert.equal(studio.activePress(config),0);
for (const name of ['gfp','groel','nucleosome','hemoglobin']) {
  const legacy = JSON.parse(read('examples/'+name+'.json')).settings;
  assert.equal(studio.activePress(studio.readFinish(legacy)),0);
}
const style = {...config,press:2,lighting:.65};
assert.deepEqual(studio.readFinish(JSON.parse(JSON.stringify(style))),
                 {press:2,rasterLight:2,autoML:true,lighting:.65,pressMix:.87,pressDots:1,pressInk:1});
assert.equal(studio.activePress(style),2);
assert.equal(studio.activePress({...style,pressMix:0}),0);
assert.equal(studio.activePress({...style,mode:'pymol'}),0);
assert.equal(studio.activePress({...style,mode:'element'}),0);
assert.equal(studio.readFinish({press:9}).press,0);
assert.equal(studio.readFinish({lighting:4}).lighting,1);
assert.equal(studio.readFinish({pressDots:-5}).pressDots,.45);
assert.equal(studio.lightNet.layers.reduce((n,l)=>n+l.w.length+l.b.length,0),2029);
assert.deepEqual([154,1771,32184].map(studio.lightStrength),[.27,.38,.49]);
for (const item of db) {
  const model=viewer.readReference(item),n=model.atoms.length,v=item.view;
  const opts={...viewer.printProfile(n),mode:'reference'};
  const cloud=viewer.atomData(model,opts);
  assert.ok(cloud.every(Number.isFinite));
  const pose=viewer.frameModel(cloud,n,model.extent,v),scale=.417*pose.zoom/model.extent;
  // The maximum horizontal distance over a full revolution follows from XZ.
  for(let i=16;i<=n*16;i+=16){
    const p=k=>cloud[i]*v[k]+cloud[i+1]*v[k+3]+cloud[i+2]*v[k+6];
    assert.ok(scale*(Math.hypot(p(0),p(2))+cloud[i+3])<.45,item.id);
    assert.ok(Math.abs(scale*p(1)+pose.y)+scale*cloud[i+3]<.45,item.id);
  }
  const field=yaw=>viewer.lightTexture(cloud,n,model.extent,viewer.orientation(v,yaw,0),1);
  const a=field(0),b=field(.75),c=field(0);
  assert.equal(a.length,48*48*4);
  assert.ok(a.some((value,j)=>j%4!==3 && value!==b[j]),item.id);
  assert.deepEqual(a,c);
}
// The optional trainer saves the final validation input and NumPy output.
if(process.argv.includes('--trained')){
  const fixture = name => new Float32Array(Uint8Array.from(
    fs.readFileSync(path.join(__dirname,'../dist/training',name+'.bin'))).buffer);
  const actual=studio.lightForward(fixture('valid')),expected=fixture('out');
  assert.equal(expected.length,actual.length);
  const error=actual.reduce((m,x,i)=>Math.max(m,Math.abs(x-expected[i])),0);
  assert.ok(error<.00005,'JS vs NumPy maximum error: '+error);
  console.log('JS vs NumPy maximum error',error);
}
console.log('28 full orbits, view-dependent light, model size and style compatibility passed.');
