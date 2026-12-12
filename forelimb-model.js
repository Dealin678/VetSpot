// Builds a simple PLACEHOLDER left forelimb (thoracic limb) out of basic shapes.
// It is not a real bone scan. The number of metacarpals, digits and phalanges,
// and how the radius and ulna sit, follow the species tables in the notes.
//
// Directions (looking at the lateral side of the left limb):
//   up (+y) = proximal, left (-x) = cranial, front (+z) = lateral.
//
// Part ids used here:
//   scapula, humerus, radius, ulna, carpal-bones, metacarpal-1 ... metacarpal-5,
//   cannon-bone, splint-bone, dewclaw, phalanx-P-digit-D (P = 1, 2, 3)

import * as THREE from 'three';
import { mergeGeometries } from 'three/BufferGeometryUtils';

const BONE_COLOR = 0xe8dcc0;

// Joint positions (x, y)
const SHOULDER = [0.05, 1.45];
const ELBOW = [0.35, 0.0];
const CARPUS = [0.3, -1.65];
const FETLOCK_Y = -2.45; // where the metacarpals end

// ---------- species settings ----------
// ulna:       'full' (whole length, separate), 'reduced' (ends mid-forearm), 'partial' (most of the length)
// ulnaGap:    space between radius and ulna (0 = touching / fused)
// metacarpals: list of { digit, length (0..1), thick } or a cannon bone
// digits:     list of { digit, phalanges: [1,2,3] or [1,3], length (0..1), raised (true if it doesn't reach the ground) }
const SPECIES_LIMBS = {
  dog: {
    ulna: 'full', ulnaGap: 0.05,
    metacarpals: [
      { digit: 1, length: 0.35, thick: 0.035 },
      { digit: 2, length: 0.9, thick: 0.045 },
      { digit: 3, length: 1.0, thick: 0.05 },
      { digit: 4, length: 1.0, thick: 0.05 },
      { digit: 5, length: 0.9, thick: 0.045 }
    ],
    digits: [
      { digit: 1, phalanges: [1, 3], length: 0.5, raised: true },
      { digit: 2, phalanges: [1, 2, 3], length: 0.9 },
      { digit: 3, phalanges: [1, 2, 3], length: 1.0 },
      { digit: 4, phalanges: [1, 2, 3], length: 1.0 },
      { digit: 5, phalanges: [1, 2, 3], length: 0.9 }
    ]
  },
  pig: {
    ulna: 'partial', ulnaGap: 0.03,
    metacarpals: [
      { digit: 2, length: 0.75, thick: 0.04 },
      { digit: 3, length: 1.0, thick: 0.065 },
      { digit: 4, length: 1.0, thick: 0.065 },
      { digit: 5, length: 0.75, thick: 0.04 }
    ],
    digits: [
      { digit: 2, phalanges: [1, 2, 3], length: 0.6, raised: true },
      { digit: 3, phalanges: [1, 2, 3], length: 1.0 },
      { digit: 4, phalanges: [1, 2, 3], length: 1.0 },
      { digit: 5, phalanges: [1, 2, 3], length: 0.6, raised: true }
    ]
  },
  cattle: {
    ulna: 'partial', ulnaGap: 0, cannon: true, dewclaws: true,
    digits: [
      { digit: 3, phalanges: [1, 2, 3], length: 1.0 },
      { digit: 4, phalanges: [1, 2, 3], length: 1.0 }
    ]
  },
  horse: {
    ulna: 'reduced', ulnaGap: 0, cannon: true, splints: true,
    digits: [
      { digit: 3, phalanges: [1, 2, 3], length: 1.0 }
    ]
  }
};
SPECIES_LIMBS.cat = SPECIES_LIMBS.dog;
SPECIES_LIMBS.sheep = SPECIES_LIMBS.cattle;
SPECIES_LIMBS.goat = SPECIES_LIMBS.cattle;

// ---------- helpers ----------

function boneMaterial() {
  return new THREE.MeshStandardMaterial({ color: BONE_COLOR, roughness: 0.8 });
}

// A rounded rod from point a to point b (each [x, y, z])
function rodGeometry(a, b, radius) {
  const start = new THREE.Vector3(...a);
  const end = new THREE.Vector3(...b);
  const length = start.distanceTo(end);
  const geometry = new THREE.CapsuleGeometry(radius, Math.max(length - 2 * radius, 0.01), 4, 12);
  // Capsules point along y: turn it to point from a to b, then move it to the middle
  const direction = end.clone().sub(start).normalize();
  geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction));
  geometry.translate(...start.clone().add(end).multiplyScalar(0.5).toArray());
  return geometry;
}

function part(geometry, partId, labelAt) {
  const mesh = new THREE.Mesh(geometry, boneMaterial());
  mesh.userData.partId = partId;
  mesh.userData.labelAt = new THREE.Vector3(...labelAt);
  return mesh;
}

// Side-to-side position of each digit (digit V is on the lateral side)
function digitZ(digit, isRuminant) {
  return isRuminant ? (digit - 3.5) * 0.16 : (digit - 3) * 0.12;
}

// ---------- the forelimb ----------

export function makeForelimb(speciesName) {
  const s = SPECIES_LIMBS[speciesName];
  const limb = new THREE.Group();
  const ruminant = !!s.cannon && !s.splints;

  // Scapula: a flat plate
  const blade = new THREE.Shape();
  blade.moveTo(-0.7, 3.0);
  blade.lineTo(0.6, 2.9);
  blade.lineTo(0.12, SHOULDER[1] + 0.1);
  blade.lineTo(-0.08, SHOULDER[1] + 0.1);
  const scapulaGeometry = new THREE.ExtrudeGeometry(blade, { depth: 0.08, bevelEnabled: false });
  scapulaGeometry.translate(0, 0, -0.04);
  limb.add(part(scapulaGeometry, 'scapula', [-0.05, 2.5, 0.06]));

  // Humerus
  limb.add(part(rodGeometry([...SHOULDER, 0], [...ELBOW, 0], 0.13), 'humerus', [0.2, 0.75, 0.14]));

  // Radius (cranial bone of the forearm)
  limb.add(part(rodGeometry([ELBOW[0] - 0.08, ELBOW[1] - 0.05, 0], [CARPUS[0] - 0.05, CARPUS[1] + 0.05, 0], 0.09), 'radius', [0.25, -0.8, 0.1]));

  // Ulna (caudal bone, with the olecranon sticking up behind the elbow)
  const ulnaX = ELBOW[0] + 0.1 + s.ulnaGap;
  const ulnaLength = { full: 1.0, partial: 0.8, reduced: 0.45 }[s.ulna];
  const ulnaEndY = ELBOW[1] + (CARPUS[1] - ELBOW[1]) * ulnaLength;
  const ulnaEndX = ulnaX + (CARPUS[0] + 0.05 - ulnaX) * ulnaLength;
  const ulnaRadius = s.ulna === 'full' ? 0.06 : 0.055;
  limb.add(part(rodGeometry([ulnaX + 0.12, ELBOW[1] + 0.3, -0.02], [ulnaEndX, ulnaEndY, -0.02], ulnaRadius), 'ulna', [ulnaX + 0.1, ELBOW[1] + 0.2, 0.06]));

  // Carpal bones: two rows of small blocks
  const blocks = [];
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < 4; i++) {
      const block = new THREE.BoxGeometry(0.1, 0.1, 0.1);
      block.translate(CARPUS[0] - 0.12 + i * 0.09, CARPUS[1] - 0.08 - row * 0.12, (i - 1.5) * 0.04);
      blocks.push(block);
    }
  }
  limb.add(part(mergeGeometries(blocks), 'carpal-bones', [CARPUS[0], CARPUS[1] - 0.14, 0.12]));

  // Metacarpals
  const mcTop = CARPUS[1] - 0.32;
  const mcX = CARPUS[0] - 0.02;
  if (s.cannon) {
    limb.add(part(rodGeometry([mcX, mcTop, 0], [mcX - 0.03, FETLOCK_Y, 0], 0.09), 'cannon-bone', [mcX, (mcTop + FETLOCK_Y) / 2, 0.1]));
  }
  if (s.splints) {
    const splints = [-1, 1].map(side => rodGeometry([mcX + 0.06, mcTop - 0.02, side * 0.08], [mcX + 0.08, mcTop - 0.45, side * 0.08], 0.03));
    limb.add(part(mergeGeometries(splints), 'splint-bone', [mcX + 0.1, mcTop - 0.25, 0.12]));
  }
  if (s.dewclaws) {
    const claws = [-1, 1].map(side => rodGeometry([mcX + 0.18, FETLOCK_Y - 0.05, side * 0.2], [mcX + 0.25, FETLOCK_Y - 0.17, side * 0.22], 0.04));
    limb.add(part(mergeGeometries(claws), 'dewclaw', [mcX + 0.25, FETLOCK_Y - 0.12, 0.25]));
  }
  for (const mc of s.metacarpals || []) {
    const z = digitZ(mc.digit, ruminant);
    const bottom = mcTop + (FETLOCK_Y - mcTop) * mc.length;
    limb.add(part(rodGeometry([mcX, mcTop, z], [mcX - 0.03, bottom, z], mc.thick), 'metacarpal-' + mc.digit, [mcX, (mcTop + bottom) / 2, z + 0.05]));
  }

  // Digits and phalanges
  const phalanxLengths = { 1: 0.32, 2: 0.22, 3: 0.2 };
  for (const d of s.digits) {
    const z = digitZ(d.digit, ruminant);
    // Raised digits start higher, as they don't reach the ground
    let point = [mcX - 0.03, d.raised ? FETLOCK_Y + 0.15 : FETLOCK_Y - 0.02, z];
    const direction = d.raised ? [-0.5, -0.86] : [-0.55, -0.83]; // pointing down and cranially
    for (const p of d.phalanges) {
      const length = phalanxLengths[p] * d.length * (p === 3 && d.phalanges.length === 2 ? 1.3 : 1);
      const end = [point[0] + direction[0] * length, point[1] + direction[1] * length, z];
      const radius = (p === 3 ? 0.045 : 0.055) * (d.raised ? 0.75 : 1);
      limb.add(part(rodGeometry(point, end, radius), 'phalanx-' + p + '-digit-' + d.digit, [(point[0] + end[0]) / 2, (point[1] + end[1]) / 2, z + 0.06]));
      point = end;
    }
  }

  return limb;
}
