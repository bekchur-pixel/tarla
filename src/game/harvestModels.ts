import * as THREE from 'three';

export interface FarmerRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  sickleGroup: THREE.Group;
  badgeSprite: THREE.Sprite;
  boostRing: THREE.Mesh;
}

export function createPixelSoilTexture(maxAniso = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;

  // Rich tiled furrow pixel-art dirt palette
  const palette = ['#7c4a24', '#6d3f1d', '#87532b', '#5e3517'];
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      // Horizontal furrow stripes with pixel noise
      const furrow = y % 4 === 0 ? 3 : y % 4 === 2 ? 2 : (x + y * 3) % 2;
      ctx.fillStyle = palette[furrow % palette.length];
      ctx.fillRect(x * 4, y * 4, 4, 4);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(18, 18);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestMipmapLinearFilter;
  tex.anisotropy = maxAniso;
  return tex;
}

export function createPixelMeadowTexture(maxAniso = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;

  const greens = ['#4d8c3a', '#5ca343', '#447d32', '#6ab34b'];
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const idx = (x * 7 + y * 13 + ((x ^ y) & 3)) % greens.length;
      ctx.fillStyle = greens[idx];
      ctx.fillRect(x * 4, y * 4, 4, 4);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(34, 34);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestMipmapLinearFilter;
  tex.anisotropy = maxAniso;
  return tex;
}

export function createPixelFarmerModel(shirtColor: number): FarmerRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xfbd3a8, roughness: 0.72 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.72 });
  const overallMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.85 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x3f2414, roughness: 0.88 });
  const strawMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.9 });
  const ribbonMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.6 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x854d0e, roughness: 0.88 });
  const bladeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.88,
    roughness: 0.2,
  });

  // Left & Right Pixel Legs + Boots (bottom-center grounded at y = 0)
  const makeLeg = (xOffset: number): THREE.Group => {
    const leg = new THREE.Group();
    leg.position.set(xOffset, 0.48, 0);
    const pant = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.34, 0.24), overallMat);
    pant.position.y = -0.17;
    pant.castShadow = true;
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.16, 0.3), bootMat);
    boot.position.set(0, -0.4, 0.03);
    boot.castShadow = true;
    leg.add(pant, boot);
    return leg;
  };
  const leftLeg = makeLeg(-0.16);
  const rightLeg = makeLeg(0.16);
  bodyGroup.add(leftLeg, rightLeg);

  // Torso (Pixel Shirt + Overall Bib)
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.6, 0.36), shirtMat);
  torso.position.y = 0.78;
  torso.castShadow = true;
  bodyGroup.add(torso);

  const bib = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.38, 0.4), overallMat);
  bib.position.y = 0.68;
  bib.castShadow = true;
  bodyGroup.add(bib);

  // Pixel Head + Eyes + Straw Farmer Hat
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.52, 0.54), skinMat);
  head.position.y = 1.36;
  head.castShadow = true;
  bodyGroup.add(head);

  const leftEye = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, 0.04), eyeMat);
  leftEye.position.set(-0.12, 1.38, 0.27);
  const rightEye = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, 0.04), eyeMat);
  rightEye.position.set(0.12, 1.38, 0.27);
  bodyGroup.add(leftEye, rightEye);

  const hatBrim = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.08, 0.92), strawMat);
  hatBrim.position.y = 1.62;
  hatBrim.castShadow = true;
  const hatRibbon = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.09, 0.6), ribbonMat);
  hatRibbon.position.y = 1.69;
  const hatCrown = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.24, 0.54), strawMat);
  hatCrown.position.y = 1.82;
  hatCrown.castShadow = true;
  bodyGroup.add(hatBrim, hatRibbon, hatCrown);

  // Left Arm
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.42, 1.0, 0);
  const leftSleeve = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.46, 0.22), shirtMat);
  leftSleeve.position.y = -0.2;
  leftSleeve.castShadow = true;
  leftArm.add(leftSleeve);
  bodyGroup.add(leftArm);

  // Right Arm + Pixel Curved Sickle (Orak)
  const rightArm = new THREE.Group();
  rightArm.position.set(0.42, 1.0, 0);
  const rightSleeve = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.46, 0.22), shirtMat);
  rightSleeve.position.y = -0.2;
  rightSleeve.castShadow = true;
  rightArm.add(rightSleeve);

  const sickleGroup = new THREE.Group();
  sickleGroup.position.set(0, -0.4, 0.14);
  sickleGroup.rotation.x = Math.PI * 0.42;

  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.46, 0.1), woodMat);
  handle.position.y = 0.18;
  handle.castShadow = true;

  // Pixel-stepped crescent sickle blade (3 stepped segments curving forward/inward)
  const blade1 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.09, 0.36), bladeMat);
  blade1.position.set(-0.08, 0.42, 0.16);
  blade1.rotation.y = 0.25;
  blade1.castShadow = true;

  const blade2 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.1), bladeMat);
  blade2.position.set(-0.24, 0.42, 0.34);
  blade2.rotation.y = -0.3;
  blade2.castShadow = true;

  const bladeTip = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.07, 0.09), bladeMat);
  bladeTip.position.set(-0.4, 0.42, 0.24);
  bladeTip.rotation.y = -0.95;

  sickleGroup.add(handle, blade1, blade2, bladeTip);
  rightArm.add(sickleGroup);
  bodyGroup.add(rightArm);

  // Speed/Rose glow ring at feet
  const boostRing = new THREE.Mesh(
    new THREE.RingGeometry(0.54, 0.68, 24),
    new THREE.MeshBasicMaterial({
      color: 0xf43f5e,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    }),
  );
  boostRing.rotation.x = -Math.PI / 2;
  boostRing.position.y = 0.04;
  boostRing.visible = false;
  root.add(boostRing);

  // Floating Overhead Profile Picture + Nameplate Sprite
  const badgeSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: false,
    }),
  );
  badgeSprite.position.set(0, 2.75, 0);
  badgeSprite.scale.set(2.15, 1.35, 1);
  badgeSprite.renderOrder = 10;
  root.add(badgeSprite);

  return {
    root,
    bodyGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    sickleGroup,
    badgeSprite,
    boostRing,
  };
}

export function buildFarmerBadgeTexture(
  username: string,
  colorHex: string,
  roseStacks: number,
  avatarImg?: HTMLImageElement | null,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const cx = 128;
  const cy = 54;
  const radius = 42;

  // Outer boost aura ring if Rose boosted
  if (roseStacks > 0) {
    ctx.beginPath();
    ctx.arc(cx, cy, radius + 9, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(244, 63, 94, 0.45)';
    ctx.fill();
  }

  // Colored frame ring
  ctx.beginPath();
  ctx.arc(cx, cy, radius + 4, 0, Math.PI * 2);
  ctx.fillStyle = roseStacks > 0 ? '#fb7185' : colorHex;
  ctx.fill();

  // Clip avatar circle
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.clip();

  if (avatarImg && avatarImg.complete && avatarImg.naturalWidth > 0) {
    ctx.drawImage(avatarImg, cx - radius, cy - radius, radius * 2, radius * 2);
  } else {
    // Crisp colorful pixel-portrait fallback
    ctx.fillStyle = colorHex;
    ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
    ctx.fillRect(cx - radius, cy + 8, radius * 2, radius);
    const initial = (username.trim()[0] || '?').toUpperCase();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 42px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(initial, cx, cy + 2);
  }
  ctx.restore();

  // Rose boost badge on top-right of avatar
  if (roseStacks > 0) {
    const pillText = `🌹x${roseStacks}`;
    ctx.font = '800 20px "JetBrains Mono", monospace';
    const w = Math.max(54, ctx.measureText(pillText).width + 16);
    ctx.fillStyle = '#be123c';
    ctx.beginPath();
    ctx.roundRect(cx + 22, cy - 48, w, 28, 10);
    ctx.fill();
    ctx.strokeStyle = '#fda4af';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(pillText, cx + 22 + w / 2, cy - 33);
  }

  // Compact @username bar below circle
  const label = `@${username.slice(0, 14)}`;
  ctx.font = '700 23px "Plus Jakarta Sans", sans-serif';
  const textW = Math.min(240, ctx.measureText(label).width + 24);
  ctx.fillStyle = 'rgba(2, 6, 23, 0.88)';
  ctx.beginPath();
  ctx.roundRect(cx - textW / 2, 106, textW, 38, 12);
  ctx.fill();
  ctx.strokeStyle = roseStacks > 0 ? '#fb7185' : colorHex;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, cx, 126);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createHayBaleModel(): THREE.Group {
  const g = new THREE.Group();
  const hayMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.92 });
  const bandMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.88 });

  const bale = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.95, 1.0), hayMat);
  bale.position.y = 0.475;
  bale.castShadow = true;
  bale.receiveShadow = true;
  g.add(bale);

  const strap1 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.98, 1.04), bandMat);
  strap1.position.set(-0.35, 0.475, 0);
  const strap2 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.98, 1.04), bandMat);
  strap2.position.set(0.35, 0.475, 0);
  g.add(strap1, strap2);
  return g;
}

export function createPixelTreeModel(): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 });
  const leafMat1 = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.85 });
  const leafMat2 = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.85 });

  const trunk = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.6, 0.55), trunkMat);
  trunk.position.y = 0.8;
  trunk.castShadow = true;

  const crown1 = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.3, 2.1), leafMat2);
  crown1.position.y = 2.1;
  crown1.castShadow = true;

  const crown2 = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.0, 1.45), leafMat1);
  crown2.position.y = 3.0;
  crown2.castShadow = true;

  g.add(trunk, crown1, crown2);
  return g;
}

export function createPixelVillageHouseModel(
  roofColor = 0xc2410c,
  wallColor = 0xfef3c7,
): THREE.Group {
  const g = new THREE.Group();

  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.94 });
  const wallMat = new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.88 });
  const beamMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 });
  const roofMat = new THREE.MeshStandardMaterial({ color: roofColor, roughness: 0.84 });
  const windowMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.42,
    roughness: 0.4,
  });
  const doorMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.86 });

  // Stone foundation plinth
  const base = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.42, 4.8), stoneMat);
  base.position.y = 0.21;
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);

  // Cottage walls
  const walls = new THREE.Mesh(new THREE.BoxGeometry(5.1, 2.8, 4.3), wallMat);
  walls.position.y = 1.82;
  walls.castShadow = true;
  walls.receiveShadow = true;
  g.add(walls);

  // Corner timber posts
  const cornerOffsets: Array<[number, number]> = [
    [-2.5, -2.1],
    [2.5, -2.1],
    [-2.5, 2.1],
    [2.5, 2.1],
  ];
  for (const [cx, cz] of cornerOffsets) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.28, 2.85, 0.28), beamMat);
    beam.position.set(cx, 1.82, cz);
    beam.castShadow = true;
    g.add(beam);
  }

  // Stepped pixel-art gable roof (3 tiers)
  const roof1 = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.55, 5.2), roofMat);
  roof1.position.y = 3.45;
  roof1.castShadow = true;
  const roof2 = new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.55, 3.8), roofMat);
  roof2.position.y = 3.98;
  roof2.castShadow = true;
  const roof3 = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.48, 2.2), roofMat);
  roof3.position.y = 4.46;
  roof3.castShadow = true;
  g.add(roof1, roof2, roof3);

  // Stone chimney
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.68, 1.5, 0.68), stoneMat);
  chimney.position.set(1.5, 4.75, -0.7);
  chimney.castShadow = true;
  g.add(chimney);

  // Wooden front door + stoop
  const stoop = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.16, 0.7), stoneMat);
  stoop.position.set(0, 0.08, 2.65);
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.65, 0.14), doorMat);
  door.position.set(0, 1.24, 2.17);
  g.add(stoop, door);

  // Warm windows on front & sides
  const windowPositions: Array<[number, number, number, number]> = [
    [-1.45, 1.75, 2.18, 0],
    [1.45, 1.75, 2.18, 0],
    [-2.58, 1.75, 0, Math.PI / 2],
    [2.58, 1.75, 0, Math.PI / 2],
  ];
  for (const [wx, wy, wz, ry] of windowPositions) {
    const winGroup = new THREE.Group();
    winGroup.position.set(wx, wy, wz);
    winGroup.rotation.y = ry;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.92, 0.12), beamMat);
    const pane = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.7, 0.15), windowMat);
    winGroup.add(frame, pane);
    g.add(winGroup);
  }

  return g;
}
