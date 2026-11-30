import * as THREE from 'three';

export interface TractorRig {
  root: THREE.Group;
  wheels: THREE.Mesh[];
  exhaust: THREE.Object3D;
}

export function createCrazyTractor(): TractorRig {
  const root = new THREE.Group();
  const red = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.45 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.9 });
  const yellow = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.35, roughness: 0.45 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.65 });
  const silver = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.5, roughness: 0.5 });
  function box(w: number, h: number, d: number, material: THREE.Material, x: number, y: number, z: number) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    root.add(mesh);
    return mesh;
  }
  box(2.25, 0.55, 3.8, red, 0, 1.05, 0);
  box(1.9, 0.9, 1.9, red, 0, 1.7, 1);
  box(1.8, 1.4, 1.5, glass, 0, 2.25, -0.85);
  box(2.2, 0.22, 1.9, red, 0, 3.05, -0.85);
  box(1.5, 0.55, 0.12, dark, 0, 1.65, 2);
  for (const side of [-1, 1]) box(0.4, 0.4, 0.16, yellow, side * 0.65, 1.9, 2.03);
  const exhaust = box(0.22, 1.4, 0.22, dark, 0.65, 2.6, 1.1);
  const wheels: THREE.Mesh[] = [];
  for (const z of [-1.2, 1.25]) {
    for (const side of [-1, 1]) {
      const radius = z < 0 ? 0.95 : 0.65;
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 0.55, 12), dark);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(side * 1.35, radius, z);
      root.add(wheel);
      wheels.push(wheel);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.42, radius * 0.42, 0.58, 10), yellow);
      wheel.add(hub);
      // Bright tread blocks make wheel rotation visible on a phone screen.
      for (let i = 0; i < 8; i++) {
        const tread = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.2, 0.25), silver);
        const angle = i / 8 * Math.PI * 2;
        tread.position.set(radius * Math.cos(angle), 0, radius * Math.sin(angle));
        tread.rotation.y = -angle;
        wheel.add(tread);
      }
    }
  }
  return { root, wheels, exhaust };
}

