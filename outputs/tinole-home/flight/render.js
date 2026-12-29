import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {DRACOLoader} from 'three/addons/loaders/DRACOLoader.js';

export async function loadModels(files) {
  const draco=new DRACOLoader().setDecoderPath(new URL('../vendor/examples/jsm/libs/draco/gltf/',import.meta.url).href).setWorkerLimit(2);
  const loader=new GLTFLoader().setDRACOLoader(draco);
  try {
    return await Promise.all(files.map(name=>loader.loadAsync(new URL('../assets/3d/'+name+'.glb',import.meta.url).href)));
  } finally {draco.dispose()}
}

export function lighting(scene) {
  const sky=new T.HemisphereLight(0xcddfff,0x667fb7,1.5);
  sky.position.set(0,0,1);
  const sun=new T.DirectionalLight(0xfff2d8,2.15);
  sun.position.set(6,-4,8);
  const edge=new T.DirectionalLight(0x9cbdff,2.45);
  edge.position.set(-5,4,2);
  scene.add(sky,sun,edge);
  return {sky,sun,edge};
}

export function studio(canvas) {
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(35,1,1,6600);
  const lights=lighting(scene);
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.02;
  function resize(width,height){
    const ratio=Math.min(devicePixelRatio,1.75,Math.sqrt(2600000/(width*height)));
    renderer.setDrawingBufferSize(width,height,ratio);
  }
  return {scene,camera,renderer,lights,resize};
}

// Only hit test on demand. The visible surface under the pointer receives a
// local inspection light. Keep the camera and its collision envelope intact.
export function inspection(scene,camera,object,scale=1) {
  const ray=new T.Raycaster(), pointer=new T.Vector2(), point=new T.Vector3();
  const lamp=new T.PointLight(0xffb974,0,260,1.75);
  scene.add(lamp);
  return (x,y,inside)=>{
    if(x===null){lamp.intensity=0;return false}
    object.updateMatrixWorld();
    ray.setFromCamera(pointer.set(x,-y),camera);
    const hit=ray.intersectObject(object,true)[0];
    if(!hit)lamp.intensity=0;
    if(hit){
      const r=(inside?24:85)*scale;
      lamp.position.copy(hit.point).addScaledVector(point.copy(ray.ray.direction),-r*.6);
      lamp.distance=2.9*r;
      lamp.intensity=Math.pow(r,1.75)*1.8;
    }
    return !!hit;
  };
}
