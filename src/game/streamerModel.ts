import * as THREE from 'three';

// Shares the animation rig with V1, while keeping its geometry independent.
export function createStreamerModel() {
  const root=new THREE.Group();root.name='streamer-v2';
  const mat=(color:number,roughness=0.75)=>new THREE.MeshStandardMaterial({color,roughness});
  const skin=mat(0xc88e6d),skinLight=mat(0xdca783),hair=mat(0x28201d),shirt=mat(0x263c48),dark=mat(0x151b23),wood=mat(0x453b35),lip=mat(0x79483f),white=mat(0xdcd8cf),iris=mat(0x526851);
  function mesh(geometry:THREE.BufferGeometry,m:THREE.Material,parent:THREE.Object3D,x:number,y:number,z:number) {const o=new THREE.Mesh(geometry,m);o.position.set(x,y,z);parent.add(o);return o;}
  function ellipsoid(x:number,y:number,z:number,sx:number,sy:number,sz:number,m:THREE.Material,parent:THREE.Object3D=root) {const o=mesh(new THREE.SphereGeometry(1,40,28).scale(sx,sy,sz),m,parent,x,y,z);return o;}
  function box(w:number,h:number,d:number,m:THREE.Material,parent:THREE.Object3D,x:number,y:number,z:number) {return mesh(new THREE.BoxGeometry(w,h,d),m,parent,x,y,z);}
  function rod(a:THREE.Vector3,b:THREE.Vector3,r:number,m:THREE.Material,parent:THREE.Object3D=root) {const direction=b.clone().sub(a);const o=mesh(new THREE.CylinderGeometry(r,r,direction.length(),16),m,parent,...a.clone().add(b).multiplyScalar(0.5).toArray() as [number,number,number]);o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),direction.normalize());return o;}
  // Rounded upholstered chair, a low wooden desk and no monitor or computer tower.
  ellipsoid(0,2.35,-0.52,0.9,1.3,0.22,dark);
  ellipsoid(0,1.15,0,0.9,0.16,0.7,dark);
  box(5.2,0.14,1.6,wood,root,0,1.78,1.8);
  const body=new THREE.Group();body.position.y=1.35;root.add(body);
  ellipsoid(0,0.8,0,0.75,0.88,0.37,shirt,body);
  ellipsoid(0,1.1,0.03,0.87,0.4,0.35,shirt,body);
  mesh(new THREE.CylinderGeometry(0.19,0.24,0.52,24),skin,body,0,1.6,0);
  const head=new THREE.Group();head.position.set(0,2.1,0);body.add(head);
  ellipsoid(0,0,0,0.46,0.62,0.43,skinLight,head);
  ellipsoid(0,-0.27,0.035,0.38,0.33,0.36,skin,head);
  // Close cropped hair, temples and a softly shaped beard.
  mesh(new THREE.SphereGeometry(0.49,40,24,0,Math.PI*2,0,Math.PI*0.48),hair,head,0,0.16,-0.035).scale.set(1,0.96,0.94);
  const eyes:THREE.Mesh[]=[];
  for(const side of [-1,1]) {
    ellipsoid(side*0.445,-0.015,-0.01,0.09,0.17,0.1,skin,head);
    ellipsoid(side*0.425,0.18,-0.02,0.055,0.25,0.2,hair,head);
    ellipsoid(side*0.29,-0.29,0.26,0.13,0.19,0.14,hair,head);
    ellipsoid(side*0.195,0.085,0.382,0.105,0.065,0.045,skin,head);
    ellipsoid(side*0.195,0.085,0.417,0.079,0.041,0.025,white,head);
    ellipsoid(side*0.19,0.085,0.439,0.034,0.035,0.009,iris,head);
    eyes.push(ellipsoid(side*0.19,0.085,0.448,0.016,0.023,0.006,dark,head));
    ellipsoid(side*0.19-0.008,0.097,0.454,0.008,0.008,0.003,white,head);
    const brow=ellipsoid(side*0.195,0.205,0.403,0.108,0.025,0.025,hair,head);brow.rotation.z=side*-0.08;
  }
  ellipsoid(0,-0.38,0.19,0.25,0.14,0.23,hair,head);
  ellipsoid(0,-0.015,0.42,0.065,0.16,0.075,skin,head);
  ellipsoid(0,-0.11,0.485,0.083,0.065,0.075,skinLight,head);
  for(const side of [-1,1])ellipsoid(side*0.056,-0.136,0.49,0.023,0.015,0.018,lip,head);
  ellipsoid(0,-0.248,0.391,0.14,0.026,0.033,lip,head);
  const mouth=ellipsoid(0,-0.28,0.397,0.12,0.022,0.027,mat(0x311e1d),head);
  ellipsoid(0,-0.305,0.389,0.12,0.025,0.03,lip,head);
  // Headphones sit around the head, rather than oversized cartoon ear cups.
  mesh(new THREE.TorusGeometry(0.53,0.045,10,40,Math.PI),dark,head,0,0.04,-0.02);
  for(const side of [-1,1])ellipsoid(side*0.51,0,-0.02,0.11,0.21,0.16,dark,head);
  const leftArm=ellipsoid(-0.65,1.98,0.6,0.24,0.23,0.7,shirt);
  const rightArm=ellipsoid(0.75,1.98,0.65,0.24,0.23,0.7,shirt);
  const leftHand=ellipsoid(-0.55,2.05,1.4,0.15,0.09,0.24,skin);
  const rightHand=ellipsoid(1.1,2.04,1.55,0.15,0.09,0.24,skin);
  for(const x of [-0.4,0.4])ellipsoid(x,1.1,0.5,0.28,0.25,0.65,dark);
  const legs:THREE.Group[]=[];
  for(const x of [-0.4,0.4]){const knee=new THREE.Group();knee.position.set(x,1.1,1);root.add(knee);ellipsoid(0,-0.4,0,0.23,0.5,0.23,dark,knee);legs.push(knee);}
  // Articulated boom arm, shock mount and broadcast microphone beside the face.
  const microphone=new THREE.Group();microphone.name='broadcast-microphone';root.add(microphone);
  rod(new THREE.Vector3(-2.1,1.9,1.9),new THREE.Vector3(-1.65,3.1,1.2),0.045,dark,microphone);
  rod(new THREE.Vector3(-1.65,3.1,1.2),new THREE.Vector3(-0.72,2.95,0.94),0.045,dark,microphone);
  for(const [x,y,z] of [[-2.1,1.9,1.9],[-1.65,3.1,1.2],[-0.72,2.95,0.94]])ellipsoid(x,y,z,0.085,0.085,0.085,dark,microphone);
  const capsule=mesh(new THREE.CapsuleGeometry(0.14,0.42,8,24),mat(0x222833,0.45),microphone,-0.63,2.9,1.02);capsule.rotation.z=-0.3;
  const grille=mesh(new THREE.CapsuleGeometry(0.146,0.14,8,24),mat(0x4b525c,0.8),microphone,-0.59,3.03,1.02);grille.rotation.z=-0.3;
  for(const y of [2.77,2.87,2.97])mesh(new THREE.TorusGeometry(0.17,0.014,8,24),dark,microphone,-0.63,y,1.02).rotation.x=Math.PI/2;
  const sunglasses=new THREE.Group();head.add(sunglasses);sunglasses.visible=false;
  for(const x of [-0.195,0.195]){const lens=ellipsoid(x,0.085,0.48,0.15,0.09,0.025,dark,sunglasses);lens.material=new THREE.MeshStandardMaterial({color:0x101923,metalness:0.5,roughness:0.2});}
  box(0.1,0.025,0.025,dark,sunglasses,0,0.1,0.48);
  return {root,body,head,mouth,eyes,leftHand,rightHand,leftArm,rightArm,keys:[] as THREE.Mesh[],sunglasses,legs};
}

export function fitStreamerCamera(camera:THREE.PerspectiveCamera,aspect:number) {
  camera.aspect=Math.max(0.1,aspect);camera.fov=32;
  const target=new THREE.Vector3(0,3.1,0.15);
  const distance=Math.max(3.1,1.15/(Math.tan(THREE.MathUtils.degToRad(16))*camera.aspect));
  camera.position.set(0,3.12,distance+0.15);camera.lookAt(target);
  camera.updateProjectionMatrix();camera.updateMatrixWorld();
}
