import * as THREE from 'three';

export function createVillageMosque(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'village-mosque';
  const plaster = new THREE.MeshStandardMaterial({ color: 0xf3ead8, roughness: 0.92 });
  const stone = new THREE.MeshStandardMaterial({ color: 0xc5b89f, roughness: 0.95 });
  const roof = new THREE.MeshStandardMaterial({ color: 0x438b88, roughness: 0.65, metalness: 0.15 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xe8bf63, roughness: 0.4, metalness: 0.55 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x355460, roughness: 0.65 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x69442d, roughness: 0.9 });
  function mesh(geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number) {
    const object = new THREE.Mesh(geometry, material);
    object.position.set(x, y, z); object.castShadow = true; object.receiveShadow = true;
    root.add(object); return object;
  }
  function box(w: number, h: number, d: number, material: THREE.Material, x: number, y: number, z: number) {
    return mesh(new THREE.BoxGeometry(w, h, d), material, x, y, z);
  }
  function arch(w: number, h: number, material: THREE.Material, x: number, y: number, z: number) {
    const shape = new THREE.Shape();
    shape.moveTo(-w / 2, 0); shape.lineTo(w / 2, 0); shape.lineTo(w / 2, h - w / 2);
    shape.absarc(0, h - w / 2, w / 2, 0, Math.PI, false); shape.closePath();
    return mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.06, bevelEnabled: false, curveSegments: 8 }), material, x, y, z);
  }
  function crescent(x: number, y: number, z: number, size: number) {
    mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.55, 8), gold, x, y - 0.35, z);
    const moon = mesh(new THREE.TorusGeometry(size, size * 0.2, 6, 20, Math.PI * 1.55), gold, x, y, z);
    moon.rotation.z = Math.PI * 0.225;
  }
  // Pale stone courtyard, broad steps and the prayer hall.
  box(9.1, 0.18, 8.1, stone, 0, 0.05, 0.5);
  box(7.2, 0.35, 6.2, stone, 0, 0.2, 0);
  box(6.6, 3.9, 5.5, plaster, 0, 2.25, 0);
  box(6.95, 0.22, 5.85, stone, 0, 4.25, 0);
  mesh(new THREE.CylinderGeometry(2.35, 2.5, 0.55, 16), plaster, 0, 4.6, 0);
  mesh(new THREE.SphereGeometry(2.45, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), roof, 0, 4.85, 0);
  crescent(0, 7.9, 0, 0.26);
  // Arched doorway and lit-looking blue windows across the front.
  arch(1.65, 2.55, stone, 0, 0.35, 2.78);
  arch(1.28, 2.3, wood, 0, 0.35, 2.86);
  box(0.045, 1.9, 0.08, gold, 0, 1.3, 2.96);
  for (const x of [-2.3, 2.3]) {
    arch(0.98, 1.95, stone, x, 1.05, 2.79);
    arch(0.71, 1.68, dark, x, 1.15, 2.88);
    box(0.05, 1.3, 0.08, gold, x, 1.8, 2.97);
  }
  box(3.1, 0.18, 0.8, stone, 0, 0.05, 4.3);
  box(2.6, 0.25, 0.7, stone, 0, 0.16, 3.65);
  // One slender minaret with a balcony and a pointed turquoise cap.
  box(1.6, 0.65, 1.6, stone, -4, 0.35, -1.1);
  mesh(new THREE.CylinderGeometry(0.45, 0.65, 7.8, 12), plaster, -4, 4.5, -1.1);
  mesh(new THREE.CylinderGeometry(0.95, 0.7, 0.28, 12), stone, -4, 7.1, -1.1);
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2;
    box(0.08, 0.5, 0.08, plaster, -4 + Math.cos(a) * 0.83, 7.48, -1.1 + Math.sin(a) * 0.83);
  }
  mesh(new THREE.TorusGeometry(0.85, 0.06, 5, 12), stone, -4, 7.73, -1.1).rotation.x = Math.PI / 2;
  mesh(new THREE.ConeGeometry(0.62, 1.75, 12), roof, -4, 9.15, -1.1);
  crescent(-4, 10.6, -1.1, 0.18);
  return root;
}
