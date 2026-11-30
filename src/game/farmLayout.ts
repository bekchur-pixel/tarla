export const FIELD_HALF = 23.5;
// Terrain can grow independently of camera framing and player movement.
export const FIELD_BOUNDS = { left: -30.5, right: 30.5, back: -26.5, front: 31.5 };
export const FARM_CAMERA_TARGET_Z = 5;
export const COOP = { x: -12, z: -32, radius: 4.6 };
export function outsideCoop(x: number, z: number): boolean {
  return Math.hypot(x - COOP.x, z - COOP.z) > COOP.radius;
}
// Use a closer overview; allow the outer field edge to extend beyond the frame.
export function farmCameraPosition(aspect: number, fov = 50) {
  const up = 0.85, forward = Math.sqrt(1 - up * up);
  const tanV = Math.tan(fov * Math.PI / 360) / 1.13;
  const tanH = tanV * Math.max(0.1, aspect);
  let distance = 0;
  for (const x of [-FIELD_HALF, FIELD_HALF]) for (const z of [-FIELD_HALF, FIELD_HALF]) for (const y of [0, 7]) {
    const depth = y * up + z * forward;
    const screenY = y * forward - z * up;
    distance = Math.max(distance, depth + Math.max(Math.abs(x) / tanH, Math.abs(screenY) / tanV));
  }
  distance *= 0.82;
  return { x: 0, y: distance * up, z: distance * forward + FARM_CAMERA_TARGET_Z };
}
