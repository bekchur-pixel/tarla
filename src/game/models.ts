import * as THREE from 'three';
import { createArenaFloorTexture, createContactShadowTexture } from './textures';

export interface StreamerRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  hypeBlaster: THREE.Group;
  blasterCoil: THREE.Mesh;
  banHammer: THREE.Group;
  shieldBubble: THREE.Mesh;
  iceCube: THREE.Mesh;
  dizzyStars: THREE.Group;
  discoRing: THREE.Mesh;
  eyebrows: THREE.Group;
  contactShadow: THREE.Mesh;
}

export interface EnemyRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  propeller?: THREE.Group;
  weaponArm?: THREE.Group;
  leftFoot: THREE.Mesh;
  rightFoot: THREE.Mesh;
  contactShadow: THREE.Mesh;
}

export interface ArenaEnvironment {
  group: THREE.Group;
  waterMesh: THREE.Mesh;
  clouds: THREE.Group[];
  floorMaterial: THREE.MeshStandardMaterial;
}

let sharedShadowTex: THREE.CanvasTexture | null = null;

function getShadowTexture(): THREE.CanvasTexture {
  if (!sharedShadowTex) {
    sharedShadowTex = createContactShadowTexture();
  }
  return sharedShadowTex;
}

export function createContactShadow(radius: number): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(radius * 2, radius * 2);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: getShadowTexture(),
    transparent: true,
    depthWrite: false,
    opacity: 0.55,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.025;
  return mesh;
}

export function createStreamerModel(isSoftwareGl: boolean): StreamerRig {
  const root = new THREE.Group();
  const contactShadow = createContactShadow(0.85);
  root.add(contactShadow);

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const hoodieMat = new THREE.MeshStandardMaterial({
    color: 0x3b82f6,
    roughness: 0.72,
    metalness: 0.05,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    roughness: 0.45,
    metalness: 0.1,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xfdba74,
    roughness: 0.65,
    metalness: 0.02,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.8,
    metalness: 0.05,
  });
  const shoeMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    roughness: 0.3,
    metalness: 0.15,
  });
  const soleMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.85,
    metalness: 0.0,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.4,
    metalness: 0.2,
  });

  // Legs + Chunky Sneakers (pivoted at hip y = 0.58)
  const makeLeg = (xOffset: number): THREE.Group => {
    const leg = new THREE.Group();
    leg.position.set(xOffset, 0.58, 0);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.24, 6, 12), pantsMat);
    thigh.position.y = -0.22;
    thigh.castShadow = true;
    leg.add(thigh);

    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.42), shoeMat);
    shoe.position.set(0, -0.47, 0.08);
    shoe.castShadow = true;
    leg.add(shoe);

    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.06, 0.45), soleMat);
    sole.position.set(0, -0.55, 0.08);
    leg.add(sole);

    return leg;
  };

  const leftLeg = makeLeg(-0.2);
  const rightLeg = makeLeg(0.2);
  bodyGroup.add(leftLeg, rightLeg);

  // Chunky Hoodie Torso
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.36, 0.36, 8, 16), hoodieMat);
  torso.position.y = 0.94;
  torso.scale.set(1.08, 1.0, 0.92);
  torso.castShadow = true;
  torso.receiveShadow = true;
  bodyGroup.add(torso);

  // Kangaroo Pocket
  const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.12), trimMat);
  pocket.position.set(0, 0.8, 0.32);
  pocket.castShadow = true;
  bodyGroup.add(pocket);

  // Hoodie Collar Ring
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.08, 10, 20), hoodieMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 1.28;
  bodyGroup.add(collar);

  // Head Group (scalable for "Koca Kafa"!)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.32, 0);
  bodyGroup.add(headGroup);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.38, 22, 18), skinMat);
  head.position.y = 0.32;
  head.scale.set(1.05, 0.98, 1.0);
  head.castShadow = true;
  headGroup.add(head);

  // Cartoon Hair Tufts
  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.75,
    metalness: 0.05,
  });
  for (let i = -1; i <= 1; i++) {
    const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.26, 8), hairMat);
    tuft.position.set(i * 0.14, 0.72 - Math.abs(i) * 0.05, 0.06);
    tuft.rotation.z = -i * 0.35;
    tuft.rotation.x = 0.2;
    headGroup.add(tuft);
  }

  // Big Expressive Googly Eyes
  const eyeWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.2,
    metalness: 0.0,
  });
  const pupilMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.1,
    metalness: 0.2,
  });
  const makeEye = (x: number): void => {
    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 14), eyeWhiteMat);
    sclera.position.set(x, 0.37, 0.33);
    sclera.scale.set(1, 1.15, 0.7);
    headGroup.add(sclera);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 10), pupilMat);
    pupil.position.set(x * 0.95, 0.37, 0.4);
    headGroup.add(pupil);
  };
  makeEye(-0.14);
  makeEye(0.14);

  // Expressive Eyebrows
  const eyebrows = new THREE.Group();
  eyebrows.position.set(0, 0.51, 0.36);
  const browL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.045, 0.04), hairMat);
  browL.position.set(-0.14, 0, 0);
  browL.rotation.z = 0.18;
  const browR = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.045, 0.04), hairMat);
  browR.position.set(0.14, 0, 0);
  browR.rotation.z = -0.18;
  eyebrows.add(browL, browR);
  headGroup.add(eyebrows);

  // Big Cartoon Nose & Mouth
  const nose = new THREE.Mesh(
    new THREE.SphereGeometry(0.075, 12, 12),
    new THREE.MeshStandardMaterial({ color: 0xfb923c, roughness: 0.5 }),
  );
  nose.position.set(0, 0.29, 0.4);
  headGroup.add(nose);

  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.025, 8, 16), darkMat);
  mouth.position.set(0, 0.18, 0.35);
  mouth.scale.set(1.2, 0.85, 1);
  headGroup.add(mouth);

  // Oversized Streaming Headphones + RGB Rim + Mic
  const headsetBandMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.35,
    metalness: 0.65,
  });
  const rgbAccentMat = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: 0x06b6d4,
    emissiveIntensity: 0.8,
    roughness: 0.2,
    metalness: 0.4,
  });

  const headband = new THREE.Mesh(
    new THREE.TorusGeometry(0.42, 0.055, 10, 24, Math.PI),
    headsetBandMat,
  );
  headband.position.set(0, 0.34, 0);
  headGroup.add(headband);

  for (const side of [-1, 1]) {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.11, 16), headsetBandMat);
    cup.rotation.z = Math.PI / 2;
    cup.position.set(side * 0.42, 0.34, 0);
    cup.castShadow = true;
    headGroup.add(cup);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.025, 8, 20), rgbAccentMat);
    ring.rotation.y = Math.PI / 2;
    ring.position.set(side * 0.48, 0.34, 0);
    headGroup.add(ring);
  }

  const micCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.42, 0.28, 0.06),
    new THREE.Vector3(-0.36, 0.18, 0.32),
    new THREE.Vector3(-0.16, 0.16, 0.42),
  ]);
  const micBoom = new THREE.Mesh(new THREE.TubeGeometry(micCurve, 12, 0.02, 8, false), darkMat);
  const micTip = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), rgbAccentMat);
  micTip.position.set(-0.15, 0.16, 0.43);
  headGroup.add(micBoom, micTip);

  // Arms
  const makeArm = (xOffset: number): THREE.Group => {
    const arm = new THREE.Group();
    arm.position.set(xOffset, 1.15, 0);
    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.26, 6, 10), hoodieMat);
    sleeve.position.y = -0.18;
    sleeve.castShadow = true;
    arm.add(sleeve);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 12), skinMat);
    hand.position.y = -0.36;
    arm.add(hand);
    return arm;
  };
  const leftArm = makeArm(-0.47);
  const rightArm = makeArm(0.47);
  bodyGroup.add(leftArm, rightArm);

  // Weapon 1: Cartoon RGB Hype Blaster (chunky neon streamer plasma cannon!)
  const hypeBlaster = new THREE.Group();
  hypeBlaster.position.set(0, -0.34, 0.12);
  hypeBlaster.rotation.x = Math.PI * 0.34;

  const blasterBodyMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.55,
    roughness: 0.3,
  });
  const blasterCyanMat = new THREE.MeshStandardMaterial({
    color: 0x25f4ee,
    emissive: 0x06b6d4,
    emissiveIntensity: 1.0,
    roughness: 0.2,
    metalness: 0.3,
  });
  const blasterPinkMat = new THREE.MeshStandardMaterial({
    color: 0xfe2c55,
    emissive: 0xe11d48,
    emissiveIntensity: 0.85,
    roughness: 0.2,
    metalness: 0.3,
  });
  const blasterGoldMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    metalness: 0.75,
    roughness: 0.25,
  });

  // Grip
  const blasterGrip = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.22, 0.12), blasterBodyMat);
  blasterGrip.position.set(0, 0.02, 0.02);
  blasterGrip.rotation.x = -0.22;

  // Main chunky receiver
  const blasterChassis = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.22, 0.56), blasterBodyMat);
  blasterChassis.position.set(0, 0.16, 0.22);
  blasterChassis.castShadow = true;

  // Glowing side energy strips (TikTok Cyan & Pink accents)
  const stripLeft = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.09, 0.44), blasterCyanMat);
  stripLeft.position.set(-0.105, 0.17, 0.22);
  const stripRight = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.09, 0.44), blasterPinkMat);
  stripRight.position.set(0.105, 0.17, 0.22);

  // Top holo sight
  const sightFrame = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.09, 0.16), blasterGoldMat);
  sightFrame.position.set(0, 0.3, 0.14);

  // Heavy flared barrel & muzzle cone
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.105, 0.34, 12), blasterBodyMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.16, 0.62);
  barrel.castShadow = true;

  const muzzleCone = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.09, 0.14, 12), blasterGoldMat);
  muzzleCone.rotation.x = Math.PI / 2;
  muzzleCone.position.set(0, 0.16, 0.8);

  const muzzleCore = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 10), blasterCyanMat);
  muzzleCore.position.set(0, 0.16, 0.85);

  // Spinning neon accelerator ring around barrel
  const blasterCoil = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.028, 8, 18), blasterCyanMat);
  blasterCoil.position.set(0, 0.16, 0.58);

  hypeBlaster.add(
    blasterGrip,
    blasterChassis,
    stripLeft,
    stripRight,
    sightFrame,
    barrel,
    muzzleCone,
    muzzleCore,
    blasterCoil,
  );
  rightArm.add(hypeBlaster);

  // Weapon 2: Giant Golden Ban Hammer (when Ban Hammer buff is active!)
  const banHammer = new THREE.Group();
  banHammer.position.set(0, -0.36, 0.15);
  banHammer.rotation.x = Math.PI / 3;
  banHammer.visible = false;
  const handle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.06, 1.35, 10),
    new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.75 }),
  );
  handle.position.y = 0.55;
  const hammerHead = new THREE.Mesh(
    new THREE.CylinderGeometry(0.34, 0.34, 0.85, 16),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.85, roughness: 0.2 }),
  );
  hammerHead.rotation.z = Math.PI / 2;
  hammerHead.position.y = 1.2;
  hammerHead.castShadow = true;
  const hammerStripe = new THREE.Mesh(
    new THREE.CylinderGeometry(0.355, 0.355, 0.22, 16),
    new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.3, metalness: 0.2 }),
  );
  hammerStripe.rotation.z = Math.PI / 2;
  hammerStripe.position.y = 1.2;
  banHammer.add(handle, hammerHead, hammerStripe);
  rightArm.add(banHammer);

  // Shield Bubble
  const shieldBubble = new THREE.Mesh(
    new THREE.SphereGeometry(1.15, 24, 18),
    new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.35,
      transparent: true,
      opacity: 0.32,
      roughness: 0.1,
      metalness: 0.1,
      depthWrite: false,
    }),
  );
  shieldBubble.position.y = 0.98;
  shieldBubble.visible = false;
  root.add(shieldBubble);

  // Ice Cube Freeze Block
  const iceCube = new THREE.Mesh(
    new THREE.BoxGeometry(1.45, 2.05, 1.45),
    new THREE.MeshPhysicalMaterial({
      color: 0xbae6fd,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.2,
      transmission: isSoftwareGl ? 0 : 0.78,
      transparent: true,
      opacity: isSoftwareGl ? 0.55 : 0.85,
      roughness: 0.12,
      ior: 1.35,
      thickness: 1.0,
      clearcoat: 1.0,
      depthWrite: false,
    }),
  );
  iceCube.position.y = 1.04;
  iceCube.visible = false;
  root.add(iceCube);

  // Dizzy Stars Group
  const dizzyStars = new THREE.Group();
  dizzyStars.position.y = 2.25;
  dizzyStars.visible = false;
  const starMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xeab308,
    emissiveIntensity: 0.8,
    roughness: 0.2,
  });
  for (let i = 0; i < 4; i++) {
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), starMat);
    const angle = (i / 4) * Math.PI * 2;
    star.position.set(Math.cos(angle) * 0.45, 0, Math.sin(angle) * 0.45);
    dizzyStars.add(star);
  }
  root.add(dizzyStars);

  // Disco Dance Floor Ring
  const discoRing = new THREE.Mesh(
    new THREE.RingGeometry(0.95, 1.45, 32),
    new THREE.MeshBasicMaterial({
      color: 0xec4899,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    }),
  );
  discoRing.rotation.x = -Math.PI / 2;
  discoRing.position.y = 0.04;
  discoRing.visible = false;
  root.add(discoRing);

  return {
    root,
    bodyGroup,
    headGroup,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    hypeBlaster,
    blasterCoil,
    banHammer,
    shieldBubble,
    iceCube,
    dizzyStars,
    discoRing,
    eyebrows,
    contactShadow,
  };
}

export function createGoblinModel(hueColor = 0x84cc16): EnemyRig {
  const root = new THREE.Group();
  const contactShadow = createContactShadow(0.55);
  root.add(contactShadow);

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const skinMat = new THREE.MeshStandardMaterial({
    color: hueColor,
    roughness: 0.65,
    metalness: 0.05,
  });
  const vestMat = new THREE.MeshStandardMaterial({
    color: 0x7c3aed,
    roughness: 0.75,
  });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3 });

  const leftFoot = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.26), darkMat);
  leftFoot.position.set(-0.15, 0.06, 0.04);
  const rightFoot = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.26), darkMat);
  rightFoot.position.set(0.15, 0.06, 0.04);
  bodyGroup.add(leftFoot, rightFoot);

  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 12), vestMat);
  belly.position.y = 0.42;
  belly.scale.set(1, 0.95, 0.92);
  belly.castShadow = true;
  bodyGroup.add(belly);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 12), skinMat);
  head.position.y = 0.85;
  head.scale.set(1.12, 0.95, 1);
  head.castShadow = true;
  bodyGroup.add(head);

  // Pointy Goblin Ears
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.28, 6), skinMat);
    ear.position.set(s * 0.36, 0.88, 0);
    ear.rotation.z = -s * 1.1;
    bodyGroup.add(ear);
  }

  // Huge Googly Eyes + Buck Teeth
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 10), whiteMat);
    eye.position.set(s * 0.13, 0.9, 0.25);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), darkMat);
    pupil.position.set(s * 0.13 + (s * 0.02), 0.9, 0.33);
    bodyGroup.add(eye, pupil);
  }

  const toothL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.09, 0.04), whiteMat);
  toothL.position.set(-0.06, 0.72, 0.29);
  const toothR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.09, 0.04), whiteMat);
  toothR.position.set(0.06, 0.72, 0.29);
  bodyGroup.add(toothL, toothR);

  // Propeller Beanie Hat!
  const beanie = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.4 }),
  );
  beanie.position.y = 1.07;
  bodyGroup.add(beanie);

  const propeller = new THREE.Group();
  propeller.position.y = 1.3;
  const blade = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.025, 0.08),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.3, metalness: 0.3 }),
  );
  propeller.add(blade);
  bodyGroup.add(propeller);

  return {
    root,
    bodyGroup,
    propeller,
    leftFoot,
    rightFoot,
    contactShadow,
  };
}

export function createKnightGremlinModel(): EnemyRig {
  const rig = createGoblinModel(0x38bdf8);
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    metalness: 0.85,
    roughness: 0.25,
  });

  // Cooking pot helmet over the beanie!
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.25, 0.26, 14), metalMat);
  pot.position.y = 1.12;
  pot.castShadow = true;
  rig.bodyGroup.add(pot);

  // Wooden Spoon Lance
  const weaponArm = new THREE.Group();
  weaponArm.position.set(0.36, 0.55, 0.08);
  const spoonStick = new THREE.Mesh(
    new THREE.CylinderGeometry(0.03, 0.03, 0.75, 8),
    new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.8 }),
  );
  spoonStick.rotation.x = Math.PI / 2.6;
  spoonStick.position.set(0, 0.1, 0.25);
  weaponArm.add(spoonStick);
  rig.bodyGroup.add(weaponArm);
  rig.weaponArm = weaponArm;

  return rig;
}

export function createHeavyBruteModel(): EnemyRig {
  const root = new THREE.Group();
  const contactShadow = createContactShadow(0.95);
  root.add(contactShadow);

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const skinMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.55 });
  const armorMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    metalness: 0.72,
    roughness: 0.28,
  });
  const hornMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    metalness: 0.65,
    roughness: 0.3,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: 0xfb923c,
    emissive: 0xea580c,
    emissiveIntensity: 1.1,
    roughness: 0.2,
  });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 });

  // Heavy Boots
  const leftFoot = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.38), darkMat);
  leftFoot.position.set(-0.24, 0.09, 0.05);
  const rightFoot = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.38), darkMat);
  rightFoot.position.set(0.24, 0.09, 0.05);
  bodyGroup.add(leftFoot, rightFoot);

  // Armored Broad Torso + Glowing Chest Core
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.74, 0.56), armorMat);
  torso.position.y = 0.62;
  torso.castShadow = true;
  const chestCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), glowMat);
  chestCore.position.set(0, 0.66, 0.29);
  bodyGroup.add(torso, chestCore);

  // Spiked Shoulder Pauldrons
  for (const s of [-1, 1]) {
    const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.23, 12, 10), armorMat);
    pauldron.position.set(s * 0.52, 0.92, 0);
    pauldron.castShadow = true;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.26, 6), hornMat);
    spike.position.set(s * 0.62, 1.1, 0);
    spike.rotation.z = -s * 0.6;
    bodyGroup.add(pauldron, spike);
  }

  // Head + Horned Gladiator Helmet + Glowing Visor Eyes
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 12), skinMat);
  head.position.y = 1.24;
  head.castShadow = true;
  const helmet = new THREE.Mesh(
    new THREE.SphereGeometry(0.37, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
    armorMat,
  );
  helmet.position.y = 1.28;
  helmet.castShadow = true;
  bodyGroup.add(head, helmet);

  for (const s of [-1, 1]) {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.42, 8), hornMat);
    horn.position.set(s * 0.34, 1.56, 0);
    horn.rotation.z = -s * 0.55;
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.06, 0.06), glowMat);
    eye.position.set(s * 0.13, 1.24, 0.32);
    bodyGroup.add(horn, eye);
  }

  // Heavy Spiked Battle Mace Arm
  const weaponArm = new THREE.Group();
  weaponArm.position.set(0.56, 0.78, 0.1);
  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.045, 0.95, 8),
    new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.75 }),
  );
  shaft.rotation.x = Math.PI / 2.5;
  shaft.position.set(0, 0.06, 0.35);
  const maceHead = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22, 0), hornMat);
  maceHead.position.set(0, 0.22, 0.75);
  maceHead.castShadow = true;
  weaponArm.add(shaft, maceHead);
  bodyGroup.add(weaponArm);

  return {
    root,
    bodyGroup,
    weaponArm,
    leftFoot,
    rightFoot,
    contactShadow,
  };
}

export function createMegaBossModel(): EnemyRig {
  const root = new THREE.Group();
  const contactShadow = createContactShadow(1.65);
  root.add(contactShadow);

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xfb7185, roughness: 0.55 });
  const armorMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.45 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.85, roughness: 0.2 });
  const capeMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.75, side: THREE.DoubleSide });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35 });

  // Stomping Boss Boots
  const leftFoot = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.32, 0.65), armorMat);
  leftFoot.position.set(-0.45, 0.16, 0.08);
  leftFoot.castShadow = true;
  const rightFoot = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.32, 0.65), armorMat);
  rightFoot.position.set(0.45, 0.16, 0.08);
  rightFoot.castShadow = true;
  bodyGroup.add(leftFoot, rightFoot);

  // Huge Round Boss Belly
  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.95, 20, 16), armorMat);
  torso.position.y = 1.25;
  torso.scale.set(1.12, 0.96, 0.95);
  torso.castShadow = true;
  bodyGroup.add(torso);

  // Golden Belt
  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.96, 0.11, 10, 24), goldMat);
  belt.rotation.x = Math.PI / 2;
  belt.position.y = 1.08;
  bodyGroup.add(belt);

  // Cape
  const cape = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.65), capeMat);
  cape.position.set(0, 1.35, -0.88);
  cape.rotation.x = 0.22;
  bodyGroup.add(cape);

  // Boss Head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.62, 18, 16), skinMat);
  head.position.y = 2.42;
  head.castShadow = true;
  bodyGroup.add(head);

  // Furious Glowing Eyes & Unibrow
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 12), whiteMat);
    eye.position.set(s * 0.22, 2.48, 0.52);
    const pupil = new THREE.Mesh(
      new THREE.SphereGeometry(0.07, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 0.9 }),
    );
    pupil.position.set(s * 0.22, 2.48, 0.63);
    bodyGroup.add(eye, pupil);
  }

  const unibrow = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.11, 0.12), darkMat);
  unibrow.position.set(0, 2.66, 0.56);
  bodyGroup.add(unibrow);

  // Giant Handlebar Mustache
  for (const s of [-1, 1]) {
    const stache = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.55, 8), darkMat);
    stache.position.set(s * 0.26, 2.24, 0.58);
    stache.rotation.z = s * 1.25;
    bodyGroup.add(stache);
  }

  // Shiny Golden Crown
  const crownBase = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.36, 0.3, 8), goldMat);
  crownBase.position.y = 3.06;
  bodyGroup.add(crownBase);

  // Giant Slipper ("Dev Anne Terliği") Weapon Arm!
  const weaponArm = new THREE.Group();
  weaponArm.position.set(1.08, 1.55, 0.1);
  const armMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.55, 6, 10), skinMat);
  armMesh.position.y = -0.35;
  const slipperSole = new THREE.Mesh(
    new THREE.BoxGeometry(0.5, 0.14, 1.05),
    new THREE.MeshStandardMaterial({ color: 0xec4899, roughness: 0.45 }),
  );
  slipperSole.position.set(0, -0.68, 0.45);
  slipperSole.castShadow = true;
  const slipperStrap = new THREE.Mesh(
    new THREE.TorusGeometry(0.24, 0.08, 8, 16, Math.PI),
    new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.5 }),
  );
  slipperStrap.position.set(0, -0.62, 0.52);
  weaponArm.add(armMesh, slipperSole, slipperStrap);
  bodyGroup.add(weaponArm);

  return {
    root,
    bodyGroup,
    weaponArm,
    leftFoot,
    rightFoot,
    contactShadow,
  };
}

export function createPickupModel(kind: 'coin' | 'ayran'): THREE.Group {
  const group = new THREE.Group();
  if (kind === 'coin') {
    const coinMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xca8a04,
      emissiveIntensity: 0.35,
      metalness: 0.85,
      roughness: 0.2,
    });
    const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.07, 16), coinMat);
    coin.rotation.x = Math.PI / 2;
    coin.position.y = 0.38;
    coin.castShadow = true;
    group.add(coin);
  } else {
    // Acil Ayran Cup!
    const cup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.14, 0.38, 14),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 }),
    );
    cup.position.y = 0.28;
    cup.castShadow = true;
    const lid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.21, 0.21, 0.04, 14),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.6, roughness: 0.25 }),
    );
    lid.position.y = 0.49;
    const straw = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.025, 0.24, 8),
      new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.3 }),
    );
    straw.position.set(0.06, 0.58, 0);
    straw.rotation.z = -0.22;
    group.add(cup, lid, straw);
  }
  return group;
}

export function createBananaPeelModel(): THREE.Group {
  const group = new THREE.Group();
  const bananaMat = new THREE.MeshStandardMaterial({
    color: 0xfde047,
    roughness: 0.4,
    metalness: 0.05,
  });
  for (let i = 0; i < 4; i++) {
    const petal = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.44, 7), bananaMat);
    const angle = (i / 4) * Math.PI * 2 + 0.3;
    petal.position.set(Math.cos(angle) * 0.16, 0.08, Math.sin(angle) * 0.16);
    petal.rotation.z = -Math.cos(angle) * 1.25;
    petal.rotation.x = Math.sin(angle) * 1.25;
    petal.castShadow = true;
    group.add(petal);
  }
  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.06, 0.16, 8),
    new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.8 }),
  );
  stem.position.y = 0.2;
  group.add(stem);
  return group;
}

export function createThrownSlipperModel(): THREE.Group {
  const group = new THREE.Group();
  const sole = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.14, 0.92),
    new THREE.MeshStandardMaterial({
      color: 0xec4899,
      emissive: 0xbe185d,
      emissiveIntensity: 0.35,
      roughness: 0.35,
    }),
  );
  sole.castShadow = true;
  const strap = new THREE.Mesh(
    new THREE.TorusGeometry(0.22, 0.08, 8, 16, Math.PI),
    new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.4 }),
  );
  strap.position.set(0, 0.06, 0.12);
  group.add(sole, strap);
  return group;
}

export function createArenaEnvironment(maxAnisotropy: number): ArenaEnvironment {
  const group = new THREE.Group();

  // Main Circular Colosseum Floor (y = 0)
  const floorTex = createArenaFloorTexture(maxAnisotropy);
  const floorMaterial = new THREE.MeshStandardMaterial({
    map: floorTex,
    roughness: 0.72,
    metalness: 0.05,
  });
  const arenaDisc = new THREE.Mesh(new THREE.CylinderGeometry(12.2, 12.6, 1.4, 48), floorMaterial);
  arenaDisc.position.y = -0.7;
  arenaDisc.receiveShadow = true;
  group.add(arenaDisc);

  // Island Grassy Base Rim
  const grassRim = new THREE.Mesh(
    new THREE.CylinderGeometry(13.8, 15.2, 1.1, 48),
    new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.85 }),
  );
  grassRim.position.y = -1.35;
  grassRim.receiveShadow = true;
  group.add(grassRim);

  // Stepped Colosseum Edge Posts via InstancedMesh
  const postCount = 24;
  const postGeo = new THREE.CylinderGeometry(0.32, 0.38, 1.1, 10);
  const postMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.65 });
  const postMesh = new THREE.InstancedMesh(postGeo, postMat, postCount);
  postMesh.castShadow = true;
  postMesh.receiveShadow = true;
  const dummy = new THREE.Object3D();
  for (let i = 0; i < postCount; i++) {
    const angle = (i / postCount) * Math.PI * 2;
    dummy.position.set(Math.cos(angle) * 12.35, 0.4, Math.sin(angle) * 12.35);
    dummy.rotation.set(0, -angle, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    postMesh.setMatrixAt(i, dummy.matrix);
  }
  postMesh.instanceMatrix.needsUpdate = true;
  postMesh.computeBoundingSphere();
  group.add(postMesh);

  // Stylized Ocean Plane around the Island
  const waterMesh = new THREE.Mesh(
    new THREE.CircleGeometry(110, 48),
    new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      roughness: 0.22,
      metalness: 0.15,
    }),
  );
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.y = -1.85;
  waterMesh.receiveShadow = true;
  group.add(waterMesh);

  // Outer Archipelago Rocks & Cartoon Trees using InstancedMesh with scale/color variation
  const rockCount = 26;
  const rockGeo = new THREE.DodecahedronGeometry(1.4, 0);
  const rockMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88 });
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
  const colorTmp = new THREE.Color();

  for (let i = 0; i < rockCount; i++) {
    const angle = (i / rockCount) * Math.PI * 2 + 0.17;
    const dist = 20 + (i % 4) * 5.5;
    const scale = 0.85 + (i % 5) * 0.25;
    dummy.position.set(Math.cos(angle) * dist, -1.35, Math.sin(angle) * dist);
    dummy.rotation.set(i * 0.4, i * 0.9, 0);
    dummy.scale.set(scale * 1.4, scale * 0.9, scale * 1.2);
    dummy.updateMatrix();
    rocks.setMatrixAt(i, dummy.matrix);
    colorTmp.setHex(i % 2 === 0 ? 0x64748b : 0x94a3b8);
    rocks.setColorAt(i, colorTmp);
  }
  rocks.instanceMatrix.needsUpdate = true;
  if (rocks.instanceColor) rocks.instanceColor.needsUpdate = true;
  rocks.computeBoundingSphere();
  group.add(rocks);

  // Distant Cartoon Tree Islands (Instanced trunks + foliage cones)
  const treeCount = 24;
  const trunkMesh = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.28, 0.36, 2.2, 8),
    new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.9 }),
    treeCount,
  );
  const crownMesh = new THREE.InstancedMesh(
    new THREE.ConeGeometry(1.45, 3.0, 9),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78 }),
    treeCount,
  );
  for (let i = 0; i < treeCount; i++) {
    const angle = (i / treeCount) * Math.PI * 2 + 0.08;
    const dist = 23 + (i % 3) * 6;
    const s = 0.85 + (i % 3) * 0.15;
    const x = Math.cos(angle) * dist;
    const z = Math.sin(angle) * dist;

    dummy.position.set(x, -0.4, z);
    dummy.rotation.set(0, angle, 0);
    dummy.scale.setScalar(s);
    dummy.updateMatrix();
    trunkMesh.setMatrixAt(i, dummy.matrix);

    dummy.position.set(x, 1.5 * s, z);
    dummy.updateMatrix();
    crownMesh.setMatrixAt(i, dummy.matrix);
    colorTmp.setHex(i % 2 === 0 ? 0x22c55e : 0x16a34a);
    crownMesh.setColorAt(i, colorTmp);
  }
  trunkMesh.instanceMatrix.needsUpdate = true;
  crownMesh.instanceMatrix.needsUpdate = true;
  if (crownMesh.instanceColor) crownMesh.instanceColor.needsUpdate = true;
  trunkMesh.computeBoundingSphere();
  crownMesh.computeBoundingSphere();
  group.add(trunkMesh, crownMesh);

  // Floating Cartoon Clouds
  const clouds: THREE.Group[] = [];
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
  for (let i = 0; i < 8; i++) {
    const cloud = new THREE.Group();
    const angle = (i / 8) * Math.PI * 2;
    const dist = 22 + (i % 2) * 8;
    cloud.position.set(Math.cos(angle) * dist, 9 + (i % 3) * 2.2, Math.sin(angle) * dist);
    for (let j = -1; j <= 1; j++) {
      const puff = new THREE.Mesh(
        new THREE.SphereGeometry(j === 0 ? 1.5 : 1.05, 12, 10),
        cloudMat,
      );
      puff.position.set(j * 1.15, j === 0 ? 0.25 : 0, 0);
      cloud.add(puff);
    }
    group.add(cloud);
    clouds.push(cloud);
  }

  return { group, waterMesh, clouds, floorMaterial };
}
