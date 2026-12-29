import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {loadModels,inspection} from './render.js';
import {compose,flight,ramp} from './direction.js';

// Batch the interior panels, cable runs and fasteners by finish.
function payload(ship){
  const steel=new T.MeshStandardMaterial({color:0x66748b,metalness:.33,roughness:.55});
  const enamel=new T.MeshStandardMaterial({color:0xd9dce3});
  const dark=new T.MeshStandardMaterial({color:0x131d31});
  const copper=new T.MeshStandardMaterial({color:0xcd7430,metalness:.3});
  const neon=new T.MeshBasicMaterial({color:0xff8944,toneMapped:false});
  const white=new T.MeshBasicMaterial({color:0xbdeaff,toneMapped:false});
  neon.color.multiplyScalar(3.4);white.color.multiplyScalar(1.8);
  const batches=new Map();
  function add(mat,geo){if(!batches.has(mat))batches.set(mat,[]);batches.get(mat).push(geo)}
  function box(mat,x,y,z,w,d,h,roll=0){add(mat,new T.BoxGeometry(w,d,h).rotateX(roll).translate(x,y,z))}
  function tube(mat,x,r,t){add(mat,new T.TorusGeometry(r,t,8,80).rotateY(Math.PI/2).translate(x,0,1))}
  function disc(mat,x,r,d){add(mat,new T.CylinderGeometry(r,r,d,64).rotateZ(Math.PI/2).translate(x,0,1))}
  // A telescope cradle on the forward bulkhead leaves the central route clear.
  disc(dark,404,71,34);disc(steel,385,64,9);disc(dark,379,54,5);
  tube(enamel,385,66,3);tube(copper,379,56,3);tube(neon,376,51,1.1);
  tube(steel,377,46,3.4);tube(white,374,43,.55);tube(dark,375,36,3.8);
  tube(steel,374,32,1);tube(neon,375,29,.8);
  for(let j=0;j<48;j++){
    const a=j*Math.PI/24,c=Math.cos(a),s=Math.sin(a);
    box(j%6?steel:copper,380,61*c,1+61*s,9,6,5,a);
    box(j%6?white:neon,374,61*c,1+61*s,1,j%6?1:4,2,a);
    if(j%4===0)box(enamel,374,38*c,1+38*s,5,5,9,a);
  }
  for(const sign of [-1,1]){
    box(dark,51,sign*86,-29,707,5,24);
    for(let j=0;j<13;j++){
      const x=-277+j*54;
      box(steel,x,sign*83,-27,49,4,21);box(dark,x,sign*80,-26,45,2,16);
      box(white,x,sign*78,-22,37,1.7,2);box(copper,x-10,sign*78,-29,16,2,3);
      for(let k=0;k<4;k++)box(enamel,x+4+k*4,sign*78,-30,2,2,5);
      box(steel,x,sign*83,1,51,9,4);box(neon,x,sign*80,4,41,3,1);
      box(enamel,x,sign*59,-56,2.3,40,3,-sign*.85);
    }
    for(let j=0;j<4;j++)box([steel,copper,dark,enamel][j],44,sign*(50+j*4),-72+j*3.25,700,3,3);
    box(dark,45,sign*27,-82,710,9,4);box(white,45,sign*27,-79,707,2,2);
    box(steel,401,sign*79,0,32,19,65);
    for(let k=0;k<9;k++)box(k%3===0?neon:dark,384,sign*79,k*7-28,3,16,4);
  }
  for(const [mat,geos]of batches){
    const m=new T.Mesh(mergeGeometries(geos),mat);m.name='Instrument deck';ship.add(m);
    geos.forEach(g=>g.dispose());
  }
  const optic=new T.Mesh(new T.SphereGeometry(27,48,24),new T.MeshPhysicalMaterial({color:0x1269b4,metalness:.3,roughness:.18,clearcoat:1,emissive:0x031232}));
  optic.scale.x=.34;optic.position.set(376,0,1);ship.add(optic);
  const lamp=new T.PointLight(0x74baff,0,360,2);lamp.position.set(311,-28,26);ship.add(lamp);
  return lamp;
}

function blankets(interior){
  const canvas=document.createElement('canvas');canvas.width=1536;canvas.height=320;
  const c=canvas.getContext('2d');
  c.fillStyle=interior?'#66768c':'#8893a4';c.fillRect(0,0,1536,320);
  for(let i=0;i<12;i++)for(let j=0;j<4;j++){
    const x=i*128,y=j*80;
    const level=(i*31+j*17)%11;
    c.fillStyle=interior?`rgb(${133+level} ${151+level} ${170+level})`:`rgb(${230+level} ${230+level} ${227+level})`;
    c.fillRect(x+1,y+1,126,79);
    c.fillStyle=interior?'#adbed0':'#b0b6bc';
    for(const edge of [6,122])for(const line of [7,40,73])c.fillRect(x+edge,y+line,2,2);
    if(interior){for(let k=0;k<10;k++)c.fillRect(x+6,y+5+k*7,115,1)}
    if(j===3&&i%3===1){c.fillStyle='#6c717c';c.fillRect(x+39,y+52,50,7);c.fillStyle='#e79439';c.fillRect(x+41,y+54,12,3)}
  }
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return map;
}
function door(ship,mesh,sign,panels){
  const hinge=new T.Group();hinge.name=sign>0?'Port hinge':'Starboard hinge';
  hinge.position.set(0,sign*106,19);
  mesh.position.sub(hinge.position);hinge.add(mesh);ship.add(hinge);
  mesh.traverse(o=>{
    if(!o.isMesh)return;
    const name=o.material.name;
    const inside=name.includes('inside'),edge=name.includes('edge');
    const map=edge?null:panels[inside?1:0];
    if(map){
      const {position,uv}=o.geometry.attributes;
      for(let i=0;i<position.count;i++){
        const angle=Math.atan2(-position.getY(i)-19,Math.abs(position.getZ(i)));
        uv.setXY(i,(position.getX(i)+311.1)/735.1,1-angle/(Math.PI/2));
      }
      uv.needsUpdate=true;
    }
    o.material=new T.MeshStandardMaterial({map,color:edge?0x3b475c:0xffffff,roughness:inside ? .48 : .73,metalness:inside ? .32 : .08});
  });
  return hinge;
}

async function parts(launch){
  const data=await launch?.data;
  if(launch?.signal.aborted)throw launch.signal.reason;
  if(!data)return loadModels(['orbit-hull','orbit-door-prt','orbit-door-stb','nasa-eng','nasa-rcs']);
  const loader=new GLTFLoader(),files=[],header=new DataView(data);
  for(let offset=0;offset<data.byteLength;){
    const size=header.getUint32(offset+8,true);
    if(size<20||size>data.byteLength-offset)throw Error('Invalid orbiter component');
    files.push(loader.parseAsync(data.slice(offset,offset+size),''));offset+=size;
  }
  return Promise.all(files);
}
export async function build({scene,camera,lights,renderer},launch){
  const [body,prt,stb,engine,rcs]=await parts(launch);
  if(launch)launch.data=null;
  launch?.update(85,'正在调整光照');
  const ship=body.scene;
  ship.traverse(o=>{
    if(!o.isMesh)return;
    const m=o.material;
    m.transparent=false;m.opacity=1;m.depthWrite=true;
    m.metalness=.08;m.roughness=.75;
    if(m.map)m.map.anisotropy=4;
    if(m.name.includes('glass')){m.color.set(0x122846);m.roughness=.16}
  });
  const panels=[blankets(false),blankets(true)];
  const port=door(ship,prt.scene,1,panels),starboard=door(ship,stb.scene,-1,panels);
  const lamp=payload(ship);
  const engines=[];
  for(const [model,x,y,z] of [[engine,-502,0,44],[engine,-521,55,-58],[engine,-521,-55,-58],[rcs,-505,95,90],[rcs,-505,-95,90]]){
    const nozzle=model.scene.clone();nozzle.position.set(x,y,z);
    nozzle.traverse(o=>{if(o.isMesh){o.material.color.set(o.material.name.includes('in')?0x1a2333:0x566580);o.material.metalness=.32}});
    ship.add(nozzle);engines.push(nozzle);
  }
  scene.add(ship);
  const sun=lights.sun;
  sun.position.set(925,-730,1200);
  sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-770,right:770,top:770,bottom:-770,near:480,far:2700});
  sun.shadow.camera.updateProjectionMatrix();
  const quality=innerWidth<700?1024:2048;
  sun.shadow.mapSize.set(quality,quality);
  sun.shadow.bias=-.00023;sun.shadow.normalBias=1.25;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate=false;
  ship.traverse(m=>{if(m.isMesh){m.receiveShadow=true;m.castShadow=m.material.isMeshStandardMaterial===true}});
  // Leave clearance above the lettering at the outer end of each door.
  const openAngle=T.MathUtils.degToRad(150);
  let lastShadow=-1;
  const inspect=inspection(scene,camera,ship);
  function pose(t,w,h,mx=0,my=0){
    const s=flight(t);
    port.rotation.x=-s.port*openAngle;
    starboard.rotation.x=s.starboard*openAngle;
    const shadowPose=s.port+s.starboard+3*ramp(2.5,2.93,t);
    if(lastShadow!==shadowPose){renderer.shadowMap.needsUpdate=true;lastShadow=shadowPose}
    lamp.intensity=s.light*13200;
    lights.sun.intensity=2.55-1.28*s.light;
    lights.sky.intensity=1.15-.51*s.light;
    lights.edge.intensity=1.9-.94*s.light;
    engines.forEach((engine,i)=>{engine.rotation.y=(i===0?-.055:i<3?.04:0)*ramp(2.5,2.93,t)});
    compose(camera,s,w,h,mx,my);
    return s;
  }
  // Spend more time on the threshold and on the pitch to the overhead view.
  function speed(t){
    const slowIn=ramp(1.32,1.56,t)*(1-ramp(1.83,2,t));
    const slowOut=ramp(2.05,2.27,t)*(1-ramp(2.46,2.7,t));
    return .84-.34*slowIn-.56*slowOut;
  }
  return {pose,inspect,speed,subject:ship};
}
