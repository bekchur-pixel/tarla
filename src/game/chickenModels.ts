import * as THREE from 'three';

export interface ChickenRig {
  root: THREE.Group;
  body: THREE.Group;
  wings: THREE.Mesh[];
  feet: THREE.Mesh[];
}

export function createGoldenChicken(golden = true): ChickenRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const gold = new THREE.MeshStandardMaterial({ color: golden ? 0xfbbf24 : 0xfffbeb, metalness: golden ? 0.65 : 0, roughness: 0.3, emissive: 0x713f12, emissiveIntensity: golden ? 0.25 : 0 });
  const paleGold = new THREE.MeshStandardMaterial({ color: golden ? 0xfef08a : 0xe7ddd0, roughness: 0.5 });
  const red = new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.6 });
  const orange = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.6 });
  const black = new THREE.MeshBasicMaterial({ color: 0x0f172a });
  function box(w: number, h: number, d: number, material: THREE.Material, x: number, y: number, z: number, parent: THREE.Group = body) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }
  box(1.5, 1.35, 1.8, gold, 0, 1.3, 0);
  box(0.95, 1.05, 0.95, paleGold, 0, 2.15, 0.65);
  box(0.45, 0.3, 0.6, orange, 0, 2.03, 1.32);
  box(0.25, 0.48, 0.65, red, 0, 2.88, 0.65);
  box(0.28, 0.4, 0.25, red, 0, 1.7, 1.12);
  for (const side of [-1, 1]) box(0.09, 0.2, 0.2, black, side * 0.49, 2.3, 0.92);
  const wings = [-1, 1].map(side => box(0.3, 0.8, 1.1, paleGold, side * 0.85, 1.4, -0.05));
  const feet = [-1, 1].map(side => box(0.28, 0.5, 0.55, orange, side * 0.4, 0.35, 0.12, root));
  for (let i = -1; i <= 1; i++) {
    const tail = box(0.32, 1.05, 0.38, gold, i * 0.3, 1.75, -1.05);
    tail.rotation.x = -0.55;
    tail.rotation.z = -i * 0.3;
  }
  const halo = new THREE.Mesh(new THREE.RingGeometry(1.2, 1.4, 32), new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.7, side: THREE.DoubleSide }));
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = 0.06;
  if (golden) root.add(halo);
  else { halo.geometry.dispose(); halo.material.dispose(); }
  return { root, body, wings, feet };
}

export function disposeChickenObject(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  root.traverse(object => {
    if (!(object instanceof THREE.Mesh)) return;
    geometries.add(object.geometry);
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) materials.add(material);
  });
  geometries.forEach(geometry => geometry.dispose());
  materials.forEach(material => material.dispose());
  root.removeFromParent();
}
