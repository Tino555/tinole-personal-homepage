// Portable copy of the same production mesh with one animated node per
// machine assembly, in metres, Y up. No renderer, network or Blender required.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import * as T from '../../../../outputs/tinole-home/vendor/build/three.module.min.js';
const path=name=>new URL(name,import.meta.url);
const gridworks=Function(readFileSync(path('../gridworks.js'),'utf8')+';return gridworks')();
const {exhibit,groups,motion,animate}=gridworks({T,power:{value:1}});
const geometry=exhibit.geometry,attr=geometry.attributes;
const animation={name:'Gridworks',channels:[],samplers:[]};
const doc={asset:{version:'2.0',generator:'Tinole · Gridworks'},scene:0,scenes:[{nodes:[0]}],
 nodes:[{name:'Gridworks',rotation:[-Math.SQRT1_2,0,0,Math.SQRT1_2],scale:[.01,.01,.01],children:[]}],
 meshes:[],materials:[{name:'Powder coat',pbrMetallicRoughness:{metallicFactor:.08,roughnessFactor:.72}}],
 animations:[animation],buffers:[{byteLength:0}],bufferViews:[],accessors:[]};
const blocks=[];
function accessor(values,type,target){
 const stride={SCALAR:1,VEC3:3,VEC4:4}[type];
 const min=Array(stride).fill(Infinity),max=min.map(()=>-Infinity);
 for(let i=0;i<values.length;i++){
  assert(Number.isFinite(values[i]));
  const k=i%stride;
  min[k]=Math.min(min[k],values[i]);max[k]=Math.max(max[k],values[i]);
 }
 const data=Buffer.from(values.buffer,values.byteOffset,values.byteLength),padding=Buffer.alloc(-data.length&3);
 const bufferView=doc.bufferViews.push({buffer:0,byteOffset:doc.buffers[0].byteLength,byteLength:data.length,target})-1;
 blocks.push(data,padding);doc.buffers[0].byteLength+=data.length+padding.length;
 return doc.accessors.push({bufferView,type,componentType:values instanceof Uint16Array?5123:5126,count:values.length/stride,min,max})-1;
}
const times=new Float32Array(Array.from({length:301},(_,i)=>i/30));
const input=accessor(times,'SCALAR');
function track(node,path,values,interpolation='LINEAR'){
 const output=accessor(new Float32Array(values.flat()),path==='rotation'?'VEC4':'VEC3');
 const sampler=animation.samplers.push({input,output,interpolation})-1;
 animation.channels.push({sampler,target:{node,path}});
}
for(const part of groups){
 const {name,first,last,index,count}=part;
 const pos=attr.position.array.slice(first,last);
 const pivot=name==='Roof extractor'?[-2,-18,0]:name==='Suspension'?[0,0,75]:[0,0,0];
 for(let j=0;j<pos.length;j++)pos[j]-=pivot[j%3];
 const colors=attr.color.array.slice(first,last).map(v=>T.ColorManagement.toWorkingColorSpace(new T.Color(v,0,0),T.SRGBColorSpace).r);
 const indices=new Uint16Array(geometry.index.array.slice(index,index+count)).map(n=>n-first/3);
 assert(indices.every(n=>n<pos.length/3));
 const attributes={POSITION:accessor(pos,'VEC3',34962),NORMAL:accessor(attr.normal.array.slice(first,last),'VEC3',34962),COLOR_0:accessor(colors,'VEC3',34962)};
 const mesh=doc.meshes.push({name,primitives:[{attributes,indices:accessor(indices,'SCALAR',34963),material:0}]})-1;
 const node=doc.nodes.push({name,mesh,translation:pivot})-1;
 doc.nodes[0].children.push(node);
 const moving=motion.find(p=>p.first===first);
 if(!moving)continue;
 const keys=Array.from(times,t=>moving.move(t));
 if(name==='Roof extractor'){
  track(node,'rotation',keys.map(([,,,,angle])=>[0,0,Math.sin(angle/2),Math.cos(angle/2)]));
 }else{
  track(node,'translation',keys.map(([x,y,z])=>[x+pivot[0],y+pivot[1],z+pivot[2]]),/belt|billet|plate/.test(name)?'STEP':'LINEAR');
  if(name==='Suspension')track(node,'scale',keys.map(([,,,s])=>[1,1,s]));
 }
}
function u32(...values){return Buffer.from(new Uint32Array(values).buffer)}
const json=Buffer.from(JSON.stringify(doc)),meta=Buffer.concat([json,Buffer.alloc(-json.length&3,32)]),bin=Buffer.concat(blocks);
const glb=Buffer.concat([u32(0x46546c67,2,28+meta.length+bin.length,meta.length,0x4e4f534a),meta,u32(bin.length,0x004e4942),bin]);
// Re-import with the same Three revision and compare static and animated
// positions at the lift, both stop positions and belt wraps.
const vendor=path('../../../../outputs/tinole-home/vendor/');
function moduleUrl(file,utils){
 const src=readFileSync(new URL('examples/jsm/'+file,vendor),'utf8')
  .replace("from 'three'", "from '"+new URL('build/three.module.min.js',vendor)+"'")
  .replace("from '../utils/BufferGeometryUtils.js'", "from '"+utils+"'");
 return 'data:text/javascript;base64,'+Buffer.from(src).toString('base64');
}
const {GLTFLoader}=await import(moduleUrl('loaders/GLTFLoader.js',moduleUrl('utils/BufferGeometryUtils.js')));
const loaded=await new GLTFLoader().parseAsync(glb.buffer.slice(glb.byteOffset,glb.byteOffset+glb.length),'');
const root=loaded.scene.children[0],mixer=new T.AnimationMixer(root);
mixer.clipAction(loaded.animations[0]).play();
assert.equal(root.children.length,groups.length);
const v=new T.Vector3(),w=v.clone();
for(const t of [0,.5,1,1.5,2,3.5,4.5,5,6.5,8.5,9.5,10]){
 animate(t);mixer.setTime(t);root.updateMatrixWorld(true);
 for(const [i,mesh] of root.children.entries()){
  const g=groups[i],p=mesh.geometry.attributes.position;
  for(let j=0;j<p.count;j++){
   v.fromBufferAttribute(p,j).applyMatrix4(mesh.matrix);
   w.fromBufferAttribute(attr.position,g.first/3+j);
   assert(v.distanceTo(w)<.001,mesh.name+' motion at '+t);
  }
 }
}
const dir=path('../../../../outputs/gridworks-model/');
mkdirSync(dir,{recursive:true});const file=new URL('Gridworks.glb',dir);writeFileSync(file,glb);
console.log(fileURLToPath(file),glb.length,'bytes',groups.length,'parts',geometry.index.count/3,'triangles',animation.channels.length,'tracks',loaded.animations[0].duration,'seconds');
