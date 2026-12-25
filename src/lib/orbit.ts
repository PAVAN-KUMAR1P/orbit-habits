/** More planets than this would sit too close to tap. The rest are in the list below. */
export const MAX_IN_ORBIT = 8;

/** Half the width and height of the orbit, as a share of the box it is drawn in. */
export const ORBIT = { x: 0.36, y: 0.295 };

/**
 * Where planet `index` of `total` sits: first at the top, then clockwise. A
 * habit keeps its place, so a tap becomes muscle memory. The page and the 3D
 * scene both use this, which is what keeps the buttons on top of the planets.
 */
export function orbitSlot(index: number, total: number) {
  const angle = (index / total) * Math.PI * 2 - Math.PI / 2;
  const x = Math.cos(angle);
  const y = Math.sin(angle);
  // Lower planets are nearer to the viewer.
  return { x, y, size: 1 + y * 0.13 };
}

export const planetRadius = (total: number) => (total > 6 ? 22 : 26);
