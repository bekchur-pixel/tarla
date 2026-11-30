import * as THREE from 'three';

export function createGamerModel() {
  const root = new THREE.Group();
  const mat = (color: number, glow = false) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...(glow ? { emissive: color, emissiveIntensity: 1.2 } : {}) });
  const dark = mat(0x171827), purple = mat(0x7c3aed), skin = mat(0xf3b88b), cyan = mat(0x38bdf8, true), pink = mat(0xfb7185, true), white = mat(0xffffff);
  function mesh(geometry: THREE.BufferGeometry, material: THREE.Material, parent: THREE.Object3D, x: number, y: number, z: number) {
    const object = new THREE.Mesh(geometry, material); object.position.set(x,y,z); parent.add(object); return object;
  }
  const box = (w:number,h:number,d:number,m:THREE.Material,parent:THREE.Object3D,x:number,y:number,z:number) => mesh(new THREE.BoxGeometry(w,h,d),m,parent,x,y,z);
  const sphere = (r:number,m:THREE.Material,parent:THREE.Object3D,x:number,y:number,z:number) => mesh(new THREE.SphereGeometry(r,24,16),m,parent,x,y,z);
  // Gaming chair and desk, facing the audience at a three-quarter angle.
  box(1.65,2.8,0.3,dark,root,0,2.2,-0.6);
  box(0.15,2.5,0.32,purple,root,-0.73,2.2,-0.4); box(0.15,2.5,0.32,purple,root,0.73,2.2,-0.4);
  box(1.8,0.25,1.5,dark,root,0,1.1,0);
  box(5.6,0.2,2.25,dark,root,0,1.85,1.4);
  box(5.6,0.04,0.05,cyan,root,0,1.85,2.53);
  for(const x of [-2.3,2.3]) box(0.18,1.8,0.2,dark,root,x,0.9,1.7);
  // Hoodie, seated legs and shoes.
  const body = new THREE.Group(); root.add(body); body.position.y = 1.35;
  mesh(new THREE.CapsuleGeometry(0.62,0.8,8,20),purple,body,0,0.8,0);
  // Flat chicken print on the front of the shirt, attached to the moving torso.
  const chickenPrint=new THREE.Group();chickenPrint.name='shirt-chicken-print';
  chickenPrint.position.set(0.18,1.1,0.64);body.add(chickenPrint);
  const printWhite=new THREE.MeshBasicMaterial({color:0xfff8e7}),printRed=new THREE.MeshBasicMaterial({color:0xf43f5e}),printGold=new THREE.MeshBasicMaterial({color:0xffb52e}),printInk=new THREE.MeshBasicMaterial({color:0x24152c});
  const inkCircle=(x:number,y:number,r:number,material:THREE.Material,z=0)=>mesh(new THREE.CircleGeometry(r,28),material,chickenPrint,x,y,z);
  inkCircle(0,-0.03,0.22,printWhite).scale.set(1.15,0.95,1);
  inkCircle(0.13,0.16,0.13,printWhite,0.005);
  for(const [x,y] of [[0.05,0.28],[0.13,0.3],[0.21,0.27]])inkCircle(x,y,0.047,printRed,0.01);
  inkCircle(0.2,0.04,0.045,printRed,0.012);
  inkCircle(-0.04,-0.04,0.11,printGold,0.012).scale.set(1.1,0.65,1);
  inkCircle(0.17,0.18,0.023,printInk,0.018);
  inkCircle(0.176,0.188,0.007,printWhite,0.02);
  const beakShape=new THREE.Shape();beakShape.moveTo(0.24,0.17);beakShape.lineTo(0.35,0.12);beakShape.lineTo(0.24,0.08);beakShape.closePath();
  mesh(new THREE.ShapeGeometry(beakShape),printGold,chickenPrint,0,0,0.015);
  for(const x of [-0.08,0.08]){box(0.025,0.1,0.004,printGold,chickenPrint,x,-0.25,0.01);box(0.09,0.025,0.004,printGold,chickenPrint,x+0.02,-0.3,0.01);}
  for(const y of [-0.04,0.04,0.12])inkCircle(-0.22,y,0.07,printWhite,-0.005).scale.set(1.1,0.55,1);
  const legs: THREE.Group[]=[];
  for(const x of [-0.4,0.4]) {
    box(0.5,0.45,1.1,dark,root,x,1.2,0.55);
    const knee=new THREE.Group();knee.position.set(x,1.1,1);root.add(knee);
    box(0.42,0.95,0.42,dark,knee,0,-0.45,0);
    box(0.5,0.25,0.75,white,knee,0,-0.92,0.2);
    legs.push(knee);
  }
  const head = new THREE.Group(); head.position.set(0,2.1,0); body.add(head);
  const face=sphere(0.78,skin,head,0,0,0); face.scale.set(0.92,1.06,0.95);
  const hair=sphere(0.79,dark,head,0,0.35,-0.1); hair.scale.y=0.65;
  box(1.1,0.23,0.5,dark,head,0,0.6,0.35);
  const eyes: THREE.Mesh[] = [];
  for(const x of [-0.28,0.28]) { sphere(0.18,white,head,x,0.1,0.66); eyes.push(sphere(0.085,dark,head,x,0.08,0.81)); box(0.34,0.07,0.1,dark,head,x,0.38,0.67); }
  sphere(0.15,skin,head,0,-0.13,0.78);
  const mouth=box(0.34,0.09,0.06,mat(0x652c39),head,0,-0.4,0.69);
  const sunglasses=new THREE.Group();head.add(sunglasses);sunglasses.visible=false;
  const lens=new THREE.MeshStandardMaterial({color:0x090d20,metalness:0.65,roughness:0.15});
  for(const x of [-0.29,0.29]) {
    box(0.52,0.33,0.1,dark,sunglasses,x,0.1,0.87);
    box(0.43,0.25,0.035,lens,sunglasses,x,0.1,0.94);
    const shine=box(0.16,0.025,0.02,cyan,sunglasses,x-0.07,0.17,0.965);shine.rotation.z=-0.4;
  }
  box(0.13,0.055,0.08,dark,sunglasses,0,0.12,0.87);
  for(const x of [-0.58,0.58]) box(0.06,0.06,0.7,dark,sunglasses,x,0.18,0.55);
  // Oversized headphones and microphone.
  const band=mesh(new THREE.TorusGeometry(0.85,0.09,8,32,Math.PI),dark,head,0,0.05,0); band.rotation.z=0;
  for(const x of [-0.8,0.8]) { box(0.25,0.65,0.55,dark,head,x,0,0); box(0.05,0.4,0.38,cyan,head,x*1.18,0,0); }
  box(0.65,0.06,0.06,dark,head,0.6,-0.3,0.68); sphere(0.09,dark,head,0.3,-0.3,0.72);
  const leftHand=sphere(0.22,skin,root,-0.55,2.05,1.4),rightHand=sphere(0.22,skin,root,1.1,2.04,1.55);
  const leftArm=box(0.35,0.35,1.2,purple,root,-0.57,1.99,0.65),rightArm=box(0.35,0.35,1.3,purple,root,0.86,1.99,0.7);
  rightArm.rotation.y=0.3;
  box(1.65,0.09,0.65,dark,root,-0.45,2.02,1.65);
  const keys: THREE.Mesh[]=[];
  for(let row=0;row<3;row++) for(let col=0;col<10;col++) keys.push(box(0.12,0.025,0.13,col%2?cyan:pink,root,-1.14+col*0.15,2.08,1.45+row*0.18));
  sphere(0.16,dark,root,1.1,1.99,1.7).scale.set(0.8,0.5,1.2);
  // Monitor is below face level; RGB logo and back face remain visible to the audience.
  const monitor=new THREE.Group(); monitor.position.set(-0.6,2.65,2.1); monitor.rotation.y=-0.13; root.add(monitor);
  box(2.5,1.35,0.16,dark,monitor,0,0,0); box(2.2,1.05,0.025,cyan,monitor,0,0,-0.1);
  const logo=box(0.4,0.4,0.04,pink,monitor,0,0,0.1); logo.rotation.z=Math.PI/4;
  box(0.12,0.7,0.12,dark,root,-0.6,2.2,2.1);
  box(0.85,0.08,0.45,dark,root,-0.6,1.99,2.1);
  // Desktop PC with illuminated fans.
  box(0.8,1.5,1.1,dark,root,2.05,2.7,1.35);
  for(const y of [2.3,2.8,3.3]) mesh(new THREE.TorusGeometry(0.19,0.035,8,24),y===2.8?pink:cyan,root,2.05,y,1.92);
  return {root,body,head,mouth,eyes,leftHand,rightHand,leftArm,rightArm,keys,sunglasses,legs};
}
