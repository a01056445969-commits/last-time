// Run after python app.py --build: node test_room_controls.js
const assert=require('assert'),fs=require('fs'),path=require('path'),vm=require('vm');
const root=__dirname,T=require(path.join(root,'docs/three.min.js'));
class El{
 constructor(){this.children=[];this.hidden=true;this.textContent='';this.style={}}
 append(...xs){this.children.push(...xs)} replaceChildren(...xs){this.children=xs}
 addEventListener(type,fn){this[type]=fn} focus(){} blur(){}
}
const panel=new El(),book=new El();
global.window=global;global.document={getElementById:k=>k==='room-tools'?panel:book,createElement:()=>new El()};
global.sessionStorage={getItem:()=>null,setItem:()=>{}};
for(const n of ['core','studyroom','science'])vm.runInThisContext(fs.readFileSync(path.join(root,'docs/features/'+n+'.js'),'utf8'));
function context(id,name){
 const [nodes,fixed,items,featureData]=JSON.parse(fs.readFileSync(path.join(root,'docs/rooms/'+id+'.json'),'utf8'));
 const state={x:0,y:0,z:0,held:0,seat:false,mode:2,face:0,v:0},scene=new T.Scene(),groups=[];
 for(const [name,parent,pos,heading] of nodes){const g=new T.Group();(groups[parent]||scene).add(g);g.position.set(...pos);g.rotation.z=heading*Math.PI/180;groups.push(g)}
 for(const l of featureData.lamps||[]){groups[l.node]?.add(new T.Mesh(new T.BoxGeometry(),new T.MeshStandardMaterial()))}
 return {id,meta:{name},T,scene,groups,nodes,items,fixed,featureData,state,
  position(i){return groups[i].getWorldPosition(new T.Vector3())},label(i){return nodes[i][0]},
  tell(m){this.message=m},sitAt(p){if(state.seat){state.seat=false;return true}state.seat=true;state.x=p.x;state.y=p.y;return true}};
}
let c=context('studyroom','자습실'),f=RoomFeatures.attach(c);
const lamps=c.featureData.lamps,lights=c.scene.children.filter(x=>x.isPointLight);
assert.equal(lamps.length,16);assert.equal(lights.length,16);
function at(p){[c.state.x,c.state.y]=p}function update(){f.update(.1,0)}
function lit(i){return lights[i].intensity>0}
f.reset();update();assert(lights.every(l=>!l.intensity));
const personal=lamps.findIndex(x=>x.kind==='personal'),shared=lamps.findIndex(x=>x.kind==='shared');
at(lamps[personal].seatSpots[0]);f.key('KeyL');update();assert(!lit(personal));
f.key('KeyF');update();assert(!lit(personal));f.key('KeyL');update();assert(lit(personal));
f.key('KeyF');f.key('KeyL');update();assert(lit(personal)); // can't switch standing
at(lamps[shared].seatSpots[0]);f.key('KeyF');update();assert(!lit(shared));f.key('KeyL');update();assert(lit(shared)&&lit(personal));assert.equal(lights.filter(l=>l.intensity>0).length,2);
f.key('KeyF');at(lamps[shared].seatSpots[5]);f.key('KeyF');f.key('KeyL');update();assert(!lit(shared)&&lit(personal));
f.reset();update();assert(lights.every(l=>!l.intensity));
console.log('Studyroom: standing rejected, no automatic light, independent desk switching passed');
if(fs.existsSync(path.join(root,'incoming/science_lab.json'))){
 c=context('science_lab','과학실');f=RoomFeatures.attach(c);const cords=c.featureData.scienceCords;
 assert.equal(cords.length,5);assert.equal(cords.filter(d=>d.generated).length,3);
 for(const d of cords)assert(c.groups[d.line].scale.z<.2);
 f.key('KeyC');for(let i=0;i<200;i++)f.update(.016,i*16);
 for(const d of cords){assert.equal(c.groups[d.line].scale.z,1);assert.equal(c.groups[d.plug].position.z,d.anchor[2])}
 f.key('KeyC');for(let i=0;i<200;i++)f.update(.016,i*16);
 for(const d of cords)assert(c.groups[d.line].scale.z<.2);
 const effect=c.scene.children.at(-1),sinks=c.featureData.scienceSinks;
 at(sinks[0].outlet);f.key('KeyQ');assert.deepEqual(effect.children.map(g=>g.visible),[true,false]);
 at(sinks[1].outlet);f.key('KeyQ');assert.deepEqual(effect.children.map(g=>g.visible),[false,true]);
 f.key('KeyQ');assert.deepEqual(effect.children.map(g=>g.visible),[false,false]);
 console.log('Science: all five cords lower/raise, existing sink controls passed');
}
