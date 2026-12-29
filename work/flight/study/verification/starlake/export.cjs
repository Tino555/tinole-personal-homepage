// Capture the authored layers before GPU batching. Does not modify the site bundle.
const fs=require('node:fs'),{join}=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 const T=await import('../../../../../outputs/tinole-home/vendor/build/three.module.min.js');
 let source=fs.readFileSync(join(__dirname,'../../starlake.js'),'utf8');
 const marks=[['// A curved','夜空','星穹'],['for(let i=0;i<145','夜空','繁星'],['// Full moon','夜空','满月'],['for(const [x,y,z,w]','夜空','晚霞'],['// Layer the two','远岸','群山'],['// Stepped shore','湖畔','湖水与岛屿'],['// Pine clusters','远岸','松林'],['function lodge','远岸','小屋'],['for(const [x,y,s]','湖畔','波光'],['for(const [x,y,z] of flowers)','湖畔','草丛与花朵'],['// Cat from','小猫','身体'],['round(0xb01b46','小猫','围巾结'],['const headStart','小猫','头部'],['const eyeStart','小猫','眼睛']];
 for(const [marker,group,name] of marks){assert(source.includes(marker));source=source.replace(marker,`layers.push({group:'${group}',name:'${name}',start:vertices.length/3});${marker}`)}
 const layers=[];
 const make=Function('layers',source.replace('return {exhibit,animate};','return {exhibit,animate,eyeStart,sections,rest};')+';return starLake')(layers);
 const {exhibit,animate,eyeStart,sections,rest}=make({T,power:{value:1}}),g=exhibit.geometry;
 for(let i=0;i<sections.length;i++){
  const {kind,start}=sections[i];const group={silk:'红围巾',tail:'尾巴',streak:'流星'}[kind];
  layers.push({group,name:group+' '+(1+layers.filter(k=>k.group===group).length).toString().padStart(2,'0'),start:start/3,kind,frames:[]});
 }
 const {position,color,pulse}=g.attributes;
 animate(.08);
 const xyz=Array.from(position.array);xyz.splice(eyeStart,rest.length,...rest);
 const colors=Array.from(color.array,(c,i)=>{
  const phase=pulse.array[Math.floor(i/3)];const v=c/255*(phase<0?.88+.19*Math.sin(.08*3.1+phase):phase>0?.79+.55*((1+Math.sin(.08*2.5+phase))/2)**3:1);
  return +T.ColorManagement.toWorkingColorSpace(new T.Color().setRGB(Math.min(1,v),0,0),T.SRGBColorSpace).r.toFixed(6);
 });
 const frames=141;
 for(let frame=0;frame<=frames;frame++){
  const t=frame/30+.08;
  // Preserve exact meteor period. Blend other tracks into the same loop.
  const p=position.array;animate(t);
  const f=T.MathUtils.smoothstep(t,4.22,4.78);
  const local=Array.from(p.slice(eyeStart));
  if(f)animate(t-4.7);
  for(const layer of layers.slice(marks.length)){
   const n=layer.start*3-eyeStart;
   // A voxel's first face can point in any direction. Use the longest
   // extent of the whole part so tiny edges do not amplify Float32 noise.
   if(layer.kind==='streak'&&!layer.span){
    const end=sections.find(s=>s.start===layer.start*3).end-eyeStart;
    let span=0;
    for(let axis=0;axis<3;axis++){
     let lo=n+axis,hi=lo;
     for(let j=lo+3;j<end;j+=3){if(rest[j]<rest[lo])lo=j;if(rest[j]>rest[hi])hi=j}
     if(rest[hi]-rest[lo]>span){span=rest[hi]-rest[lo];layer.span=[lo,hi]}
    }
   }
   const [lo,hi]=layer.span||[];
   const scale=layer.kind==='streak'?(local[hi]-local[lo])/(rest[hi]-rest[lo]):1;
   const d=[0,1,2].map(j=>{
    const v=layer.kind==='streak'?local[n+j]:T.MathUtils.lerp(local[n+j],p[n+j+eyeStart],f);
    return +(v-scale*rest[n+j]).toFixed(5);
   });
   assert(Number.isFinite(scale));layer.frames.push([...d,+scale.toFixed(6)]);
  }
 }
 const eye=layers[marks.length-1];animate(3.15);eye.closed=Array.from(position.array.slice(eyeStart,sections[0].start));
 const prepared=layers.map(({start,span,...layer},i)=>{
  const end=layers[i+1]?.start??position.count;assert((end-start)%4===0);
  return {...layer,points:xyz.slice(start*3,end*3),colors:colors.slice(start*3,end*3)};
 });
 fs.writeFileSync(join(__dirname,'sculpt.json'),JSON.stringify(prepared));
 console.log(prepared.length,'objects',position.count,'vertices',g.index.count/3,'triangles');
})();
