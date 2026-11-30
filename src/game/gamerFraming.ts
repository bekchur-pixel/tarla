import * as THREE from 'three';

// Includes breathing, waving and the tallest comic gestures, not just the resting pose.
export const GAMER_BOUNDS = new THREE.Box3(new THREE.Vector3(-3.25,-0.15,-1.2),new THREE.Vector3(3.25,4.9,2.9));
export function fitGamerCamera(camera: THREE.PerspectiveCamera, aspect: number): void {
  camera.aspect = Math.max(0.1, aspect);
  camera.fov = 36;
  const center = GAMER_BOUNDS.getCenter(new THREE.Vector3());
  const outward = new THREE.Vector3(0.62,0.23,1).normalize();
  const right = new THREE.Vector3(1,0,-0.62).normalize();
  const up = new THREE.Vector3().crossVectors(outward,right).normalize();
  const tanY = Math.tan(THREE.MathUtils.degToRad(camera.fov/2));
  let distance = 0;
  for(const x of [GAMER_BOUNDS.min.x,GAMER_BOUNDS.max.x]) for(const y of [GAMER_BOUNDS.min.y,GAMER_BOUNDS.max.y]) for(const z of [GAMER_BOUNDS.min.z,GAMER_BOUNDS.max.z]) {
    const point = new THREE.Vector3(x,y,z).sub(center);
    distance = Math.max(distance,point.dot(outward)+Math.abs(point.dot(up))/tanY,point.dot(outward)+Math.abs(point.dot(right))/(tanY*camera.aspect));
  }
  camera.position.copy(center).addScaledVector(outward,distance*1.06);
  camera.lookAt(center);
  camera.updateProjectionMatrix();camera.updateMatrixWorld();
}
