// Orthographic product art, rendered from the live geometry without the
// flight material ID in the alpha channel. Transparent, 920:800 artboard.
const fs=require('node:fs'),{join}=require('node:path');
const output=join(__dirname,'../../../../outputs/gridworks-model');
fs.mkdirSync(output,{recursive:true});
(async()=>{
 const {b,p}=await require('../../test.cjs')();
 try{
  const three=fs.readFileSync(join(__dirname,'../../../../outputs/tinole-home/vendor/build/three.module.min.js'),'utf8');
  await p.addScriptTag({path:join(__dirname,'../gridworks.js')});
  const shots=await p.evaluate(async three=>{
   const T=await import(URL.createObjectURL(new Blob([three],{type:'text/javascript'})));
   const renderer=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});
   const scene=new T.Scene(),{exhibit:m,animate,groups}=gridworks({T,power:{value:1}});
   scene.add(m);
   m.material.fragmentShader=m.material.fragmentShader.replace('5./255.','1.');
   const camera=new T.OrthographicCamera(-92,92,80,-80,1,1000);
   const result={};
   function take(key,theta,elevation,t,scale){
    const r=Math.PI/180;
    const direction=new T.Vector3(Math.sin(theta*r),-Math.cos(theta*r),Math.tan(elevation*r));
    camera.position.copy(direction.normalize().multiplyScalar(350));
    camera.up.set(0,0,1);camera.lookAt(0,0,0);
    animate(t);camera.updateMatrixWorld(true);
    const point=new T.Vector3(),bbox=new T.Box3(),a=m.geometry.attributes.position;
    for(let j=0;j<a.count;j++)bbox.expandByPoint(point.fromBufferAttribute(a,j).applyMatrix4(camera.matrixWorldInverse));
    const center=bbox.getCenter(point);
    const height=Math.max((bbox.max.x-bbox.min.x)*800/920,bbox.max.y-bbox.min.y)*1.105;
    camera.zoom=160/height;
    camera.left=-92+center.x;camera.right=92+center.x;
    camera.top=80+center.y;camera.bottom=-80+center.y;
    camera.updateProjectionMatrix();
    renderer.setSize(920*scale,800*scale);
    renderer.render(scene,camera);
    result[key]=renderer.domElement.toDataURL('image/png').split(',')[1];
   }
   take('works',33,28,3.46,2);
   take('preview',33,28,3.46,1);
   take('rear',-141,28,1.2,.75);
   take('profile',60,20,5,.75);
   return result;
  },three);
  for(const [k,data] of Object.entries(shots))fs.writeFileSync(join(output,k+'.png'),Buffer.from(data,'base64'));
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
