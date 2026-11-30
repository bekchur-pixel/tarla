import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {disposeChickenObject} from './chickenModels';
export function prepareGamingChair(scene:THREE.Group):THREE.Group {
  const chair=new THREE.Group();chair.name='imported-gaming-chair';chair.add(scene);
  // Source model faces away from the webcam. Its seat is 2.05 units above its wheels.
  chair.rotation.y=Math.PI;
  const scale=0.76; // A smaller backrest, while the seat stays underneath the same seated pose.
  chair.scale.setScalar(scale);chair.position.set(0,1.8025-2.05*scale,-0.1);
  scene.traverse(object=>{if(object instanceof THREE.Mesh)for(const material of Array.isArray(object.material)?object.material:[object.material])if(material instanceof THREE.MeshStandardMaterial){material.envMapIntensity=0.55;material.roughness=Math.max(0.4,material.roughness);}});
  return chair;
}
export function attachGamingChair(root:THREE.Group,onError:(message:string)=>void) {
  let disposed=false;let chair:THREE.Group|undefined;
  new GLTFLoader().load('/models/gaming-chair.glb',asset=>{
    if(disposed){disposeChickenObject(asset.scene);return;}
    chair=prepareGamingChair(asset.scene);
    for(const part of root.children.slice(0,2)){part.visible=false;part.userData.replacedByChair=true;}
    root.add(chair);
  },undefined,()=>{if(!disposed)onError('Oyuncu koltuğu yüklenemedi. Sayfayı yenileyip tekrar dene.');});
  return {dispose(){disposed=true;chair?.traverse(object=>{if(object instanceof THREE.Mesh)for(const material of Array.isArray(object.material)?object.material:[object.material])for(const value of Object.values(material))if(value instanceof THREE.Texture)value.dispose();});}};
}
