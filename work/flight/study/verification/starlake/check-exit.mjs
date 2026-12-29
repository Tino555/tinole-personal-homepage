// The animated pieces may overlap the moon while passing it, but no part
// may begin its exit until their on-screen silhouettes are separated.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import * as T from '../../../../../outputs/tinole-home/vendor/build/three.module.min.js';
const read=n=>fs.readFileSync(new URL(n,import.meta.url),'utf8');
const parts=JSON.parse(read('sculpt.json')),moon=parts.find(p=>p.name==='满月'),meteor=parts.filter(p=>p.kind==='streak');
const route=Function('T',read('../../route.js').replace(/import .*?;/,'').replaceAll('export ','')+';return {compose,flight}')(T);
const mount=Function('T',read('../../starlake.js')+read('../../cargo.js')+';return mountWorlds')(T);
const camera=new T.PerspectiveCamera(38,1,1,48000),subject=new T.Group();
const gallery=mount(T,{subject},()=>new T.BoxGeometry());camera.userData.focusX=-184;
const positions=gallery.items[0].exhibit.geometry.attributes.position;
assert.equal(meteor.length,18);assert(positions.count<65535);
const v=new T.Vector3(),mvp=new T.Matrix4(),view=new T.Matrix4();
const samples=new Map();
for(const part of [moon,...meteor]){
 let seen=new Map();
 for(let j=0;j<part.points.length;j+=3){const v=part.points.slice(j,j+3);seen.set(v.join(),v)}
 samples.set(part,[...seen.values()]);
}
for(const [w,h] of [[1440,900],[390,844],[844,390],[1024,900]]){
 let minimum=Infinity,tests=0;
 for(let n=0;n<141;n++){
  const t=.08+n/30;
  const active=meteor.filter(p=>p.frames[n][3]>0&&p.frames[n][3]<.99998&&p.frames[n][0]<0);
  if(!active.length)continue;
  for(const cycle of [0,1,2,4,5,8]){
   const clock=t+cycle*4.7;
   gallery.pose(2,[1,0,0],w/h<.96,clock);subject.updateMatrixWorld(true);
   camera.userData.bayTime=clock;
   for(const [px,py] of [[-1,-1],[-1,1],[0,0],[1,-1],[1,1]]){
    route.compose(camera,route.flight(2),w,h,px,py);
    view.multiplyMatrices(camera.matrixWorldInverse,gallery.items[0].exhibit.matrixWorld);
    mvp.multiplyMatrices(camera.projectionMatrix,view);
    const m=new T.Vector3(-30,24,78).applyMatrix4(mvp);
    for(const p of active){
     const [x,y,z,s]=p.frames[n];assert(x<-49);
     const d=v.set(x,y,z+s*22).applyMatrix4(mvp).sub(m);
     const dir=new T.Vector2(d.x*w,d.y*h).normalize();
     const X=dir.x*w/2,Y=dir.y*h/2;
     let edge=-Infinity,near=Infinity;
     for(const a of samples.get(moon)){
      v.fromArray(a).applyMatrix4(mvp);edge=Math.max(edge,v.x*X+v.y*Y);
     }
     for(const [a,b,c] of samples.get(p)){
      v.set(a*s+x,b*s+y,c*s+z).applyMatrix4(mvp);near=Math.min(near,v.x*X+v.y*Y);
     }
     minimum=Math.min(minimum,near-edge);tests++;
    }
   }
  }
 }
 assert(minimum>4&&tests>0);console.log({w,h,minimum:minimum.toFixed(2),tests});
}
