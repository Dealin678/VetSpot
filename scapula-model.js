// Builds a simple PLACEHOLDER left scapula out of basic 3D shapes.
// It is not a real bone scan. The shape changes a little for each species,
// following the comparison table in the notes.
//
// Each tappable piece has a "partId" that matches an "id" in
// data/thoracic-limb-notes.json, and a "labelAt" point for its label.
//
// Directions (looking at the lateral surface):
//   up (+y)    = dorsal        down (-y)  = ventral (shoulder joint)
//   left (-x)  = cranial       right (+x) = caudal
//   front (+z) = lateral side  back (-z)  = medial (costal) side

import * as THREE from 'three';

const BONE_COLOR = 0xe8dcc0;
const CARTILAGE_COLOR = 0xa8d0e6;
const THICKNESS = 0.12;

// Fixed points around the neck (same for every species)
const NOTCH_TOP = [-0.55, -0.8];
const NECK_CRANIAL = [-0.45, -1.2];
const NECK_CAUDAL = [0.35, -1.3];
const SPINE_BOTTOM_Y = -0.9;

// ---------- species settings ----------
// ca / cda   = cranial and caudal angle positions
// cr1, cr2   = two points down the cranial border (further left = more convex)
// cd1, cd2   = two points down the caudal border
// arch       = how much the dorsal border bulges upwards
// spineTopX / spineBottomX = where the spine runs (left = cranial)
// acromion   = 'none', 'small', 'normal', 'hamate' or 'hamate+suprahamate'
// cartilage  = height of the scapular cartilage
// tuber      = size of the tuber spinae (0 = none), tuberRecurved = bent caudally
// coracoid   = size of the coracoid process

export const SPECIES_SHAPES = {
  dog: {
    ca: [-0.95, 2.4], cda: [1.05, 2.25], cr1: [-1.15, 1.4], cr2: [-0.9, 0.2],
    cd1: [0.85, 1.0], cd2: [0.55, -0.2], arch: 0.12, spineTopX: 0.05, spineBottomX: 0,
    acromion: 'hamate', cartilage: 0.15, tuber: 0.25, tuberRecurved: false, coracoid: 0.06
  },
  cat: {
    ca: [-1.15, 2.0], cda: [1.25, 1.9], cr1: [-1.5, 1.0], cr2: [-1.2, -0.1],
    cd1: [1.15, 0.9], cd2: [0.7, -0.3], arch: 0.35, spineTopX: 0.05, spineBottomX: 0,
    acromion: 'hamate+suprahamate', cartilage: 0.15, tuber: 0.5, tuberRecurved: false, coracoid: 0.08
  },
  horse: {
    ca: [-1.25, 2.4], cda: [1.25, 2.35], cr1: [-0.97, 1.1], cr2: [-0.72, 0.0],
    cd1: [0.95, 1.1], cd2: [0.6, -0.2], arch: 0.05, spineTopX: 0.35, spineBottomX: 0.05,
    acromion: 'none', cartilage: 0.5, tuber: 1.0, tuberRecurved: false, coracoid: 0.14
  },
  cattle: {
    ca: [-1.0, 2.45], cda: [1.5, 2.3], cr1: [-0.82, 1.1], cr2: [-0.66, 0.0],
    cd1: [1.1, 1.0], cd2: [0.65, -0.2], arch: 0.05, spineTopX: -0.35, spineBottomX: -0.15,
    acromion: 'small', cartilage: 0.5, tuber: 0.6, tuberRecurved: false, coracoid: 0.08
  },
  pig: {
    ca: [-1.3, 2.1], cda: [1.35, 2.2], cr1: [-1.55, 1.2], cr2: [-1.05, 0.0],
    cd1: [1.1, 0.9], cd2: [0.6, -0.2], arch: 0.1, spineTopX: 0.05, spineBottomX: 0,
    acromion: 'none', cartilage: 0.3, tuber: 1.3, tuberRecurved: true, coracoid: 0.08
  },
  // Your notes have no sheep/goat columns for the scapula table, so these
  // follow the cattle (ruminant) pattern. Acromion is present per your notes.
  sheep: {
    ca: [-1.0, 2.4], cda: [1.4, 2.25], cr1: [-0.85, 1.1], cr2: [-0.68, 0.0],
    cd1: [1.05, 1.0], cd2: [0.62, -0.2], arch: 0.08, spineTopX: -0.3, spineBottomX: -0.12,
    acromion: 'small', cartilage: 0.45, tuber: 0.5, tuberRecurved: false, coracoid: 0.08
  },
  goat: {
    ca: [-1.0, 2.4], cda: [1.4, 2.25], cr1: [-0.85, 1.1], cr2: [-0.68, 0.0],
    cd1: [1.05, 1.0], cd2: [0.62, -0.2], arch: 0.08, spineTopX: -0.3, spineBottomX: -0.12,
    acromion: 'small', cartilage: 0.45, tuber: 0.5, tuberRecurved: false, coracoid: 0.08
  }
};

// ---------- small helpers ----------

function boneMaterial(color = BONE_COLOR, clippingPlanes = null) {
  return new THREE.MeshStandardMaterial({
    color: color,
    roughness: 0.8,
    side: THREE.DoubleSide,
    clippingPlanes: clippingPlanes
  });
}

function flatShape(points) {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    shape.lineTo(points[i][0], points[i][1]);
  }
  return shape;
}

// Give a mesh its part name and where its label should go
function tag(mesh, partId, labelX, labelY, labelZ) {
  mesh.userData.partId = partId;
  mesh.userData.labelAt = new THREE.Vector3(labelX, labelY, labelZ);
  return mesh;
}

function edgeTube(points, radius) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(p[0], p[1], 0)));
  return new THREE.Mesh(new THREE.TubeGeometry(curve, 40, radius, 10, false), boneMaterial());
}

function ball(x, y, z, radius) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 20, 14), boneMaterial());
  mesh.position.set(x, y, z);
  return mesh;
}

// Points along the dorsal border, from cranial angle to caudal angle.
// The spot where the spine meets the border is included.
function dorsalBorderPoints(shape) {
  const [x1, y1] = shape.ca;
  const [x2, y2] = shape.cda;
  const yAt = x => {
    const t = (x - x1) / (x2 - x1);
    return y1 + t * (y2 - y1) + shape.arch * Math.sin(Math.PI * t);
  };
  const xs = [x1, x1 + (x2 - x1) * 0.33, shape.spineTopX, x1 + (x2 - x1) * 0.67, x2];
  xs.sort((a, b) => a - b);
  return xs.map(x => [x, yAt(x)]);
}

// ---------- the scapula ----------

export function makeScapula(speciesName) {
  const s = SPECIES_SHAPES[speciesName];
  const scapula = new THREE.Group();
  const lateralZ = THICKNESS / 2 + 0.01;

  const dorsal = dorsalBorderPoints(s);
  const spineTop = dorsal.find(p => p[0] === s.spineTopX);
  const spineBottom = [s.spineBottomX, SPINE_BOTTOM_Y];
  const cranialBorder = [s.ca, s.cr1, s.cr2, NOTCH_TOP];
  const caudalBorder = [s.cda, s.cd1, s.cd2, NECK_CAUDAL, [0.36, -1.5]];
  const outline = [...dorsal, s.cd1, s.cd2, NECK_CAUDAL, NECK_CRANIAL, NOTCH_TOP, s.cr2, s.cr1];

  // 1. The blade: one solid plate (not tappable on its own)
  const bladeGeometry = new THREE.ExtrudeGeometry(flatShape(outline), { depth: THICKNESS, bevelEnabled: false });
  bladeGeometry.translate(0, 0, -THICKNESS / 2);
  scapula.add(new THREE.Mesh(bladeGeometry, boneMaterial()));

  // 2. Lateral surface patches, cut in two along the spine line.
  //    "Clipping planes" hide everything on one side of a line.
  const spineDirX = spineTop[0] - spineBottom[0];
  const spineDirY = spineTop[1] - spineBottom[1];
  const caudalSide = new THREE.Vector3(spineDirY, -spineDirX, 0).normalize();
  const spineBottomPoint = new THREE.Vector3(spineBottom[0], spineBottom[1], 0);
  const keepCaudal = new THREE.Plane(caudalSide.clone(), -caudalSide.dot(spineBottomPoint));
  const keepCranial = new THREE.Plane(caudalSide.clone().negate(), caudalSide.dot(spineBottomPoint));

  const patchGeometry = new THREE.ShapeGeometry(flatShape(outline));
  const supra = new THREE.Mesh(patchGeometry, boneMaterial(BONE_COLOR, [keepCranial]));
  supra.position.z = lateralZ;
  scapula.add(tag(supra, 'supraspinous-fossa', (s.cr1[0] + spineTop[0]) / 2, 1.0, lateralZ));

  const infra = new THREE.Mesh(patchGeometry, boneMaterial(BONE_COLOR, [keepCaudal]));
  infra.position.z = lateralZ;
  scapula.add(tag(infra, 'infraspinous-fossa', (s.cd1[0] + spineTop[0]) / 2, 1.0, lateralZ));

  // 3. Medial surface patches: serrated face above, subscapular fossa below
  const splitY = s.ca[1] - 1.0;
  const serrated = new THREE.Mesh(patchGeometry, boneMaterial(BONE_COLOR, [new THREE.Plane(new THREE.Vector3(0, 1, 0), -splitY)]));
  serrated.position.z = -lateralZ;
  scapula.add(tag(serrated, 'serrated-face', 0, splitY + 0.5, -lateralZ));

  const subscapular = new THREE.Mesh(patchGeometry, boneMaterial(BONE_COLOR, [new THREE.Plane(new THREE.Vector3(0, -1, 0), splitY)]));
  subscapular.position.z = -lateralZ;
  scapula.add(tag(subscapular, 'subscapular-fossa', 0, splitY - 1.0, -lateralZ));

  // 4. The spine: a thin ridge standing up from the lateral surface,
  //    low near the dorsal border and taller towards the neck.
  const length = Math.hypot(spineDirX, spineDirY);
  const profile = flatShape([[0, 0], [0, 0.35], [0.2, 0.45], [length * 0.6, 0.3], [length, 0.08], [length, 0]]);
  const spineGeometry = new THREE.ExtrudeGeometry(profile, { depth: 0.06, bevelEnabled: false });
  // Stand the flat profile up: profile x -> bone y, profile y -> bone z
  spineGeometry.applyMatrix4(new THREE.Matrix4().makeBasis(
    new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0)
  ));
  spineGeometry.translate(-0.03, 0, THICKNESS / 2);
  const spine = new THREE.Mesh(spineGeometry, boneMaterial());
  spine.position.set(spineBottom[0], spineBottom[1], 0);
  spine.rotation.z = Math.atan2(-spineDirX, spineDirY);
  scapula.add(tag(spine, 'spine', spineBottom[0] + spineDirX * 0.8, spineBottom[1] + spineDirY * 0.8, 0.2));

  // Helper: a point part-way up the spine (0 = bottom, 1 = top)
  const alongSpine = t => [spineBottom[0] + spineDirX * t, spineBottom[1] + spineDirY * t];

  // 5. Tuber spinae: a thickening part-way up the spine
  if (s.tuber > 0) {
    const [tx, ty] = alongSpine(0.55);
    const tuber = ball(tx, ty, THICKNESS / 2 + 0.3, 0.1 + 0.08 * s.tuber);
    tuber.scale.set(0.9, 1.6, 0.8);
    if (s.tuberRecurved) {
      tuber.rotation.z = -0.6; // tilted caudally
      tuber.position.x += 0.1;
    }
    scapula.add(tag(tuber, 'tuber-spinae', tx, ty, THICKNESS / 2 + 0.45));
  }

  // 6. Acromion (and hamate / suprahamate processes in carnivores)
  const acromionZ = THICKNESS / 2 + 0.38;
  if (s.acromion !== 'none') {
    const size = s.acromion === 'small' ? 0.09 : 0.12;
    const acromion = ball(spineBottom[0], spineBottom[1] - 0.05, acromionZ, size);
    acromion.scale.set(0.8, 1.3, 1);
    scapula.add(tag(acromion, 'acromion', spineBottom[0], spineBottom[1] - 0.05, acromionZ + 0.1));
  }
  if (s.acromion.startsWith('hamate')) {
    const hamate = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.35, 12), boneMaterial());
    hamate.position.set(spineBottom[0] - 0.02, spineBottom[1] - 0.3, acromionZ);
    hamate.rotation.x = Math.PI; // point downwards (ventrally)
    scapula.add(tag(hamate, 'hamate-process', spineBottom[0], spineBottom[1] - 0.45, acromionZ));
  }
  if (s.acromion === 'hamate+suprahamate') {
    const supra = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.35, 12), boneMaterial());
    supra.position.set(spineBottom[0] + 0.22, spineBottom[1] + 0.05, acromionZ - 0.05);
    supra.rotation.z = -Math.PI / 2 - 0.4; // point caudally and a little up
    scapula.add(tag(supra, 'suprahamate-process', spineBottom[0] + 0.4, spineBottom[1] + 0.12, acromionZ));
  }

  // 7. Borders and the scapular notch
  scapula.add(tag(edgeTube(dorsal, 0.08), 'dorsal-border', spineTop[0] + 0.5, spineTop[1], 0));
  scapula.add(tag(edgeTube(cranialBorder, 0.07), 'cranial-border', s.cr1[0], s.cr1[1], 0));
  scapula.add(tag(edgeTube([NOTCH_TOP, NECK_CRANIAL, [-0.36, -1.5]], 0.075), 'scapular-notch', -0.5, -1.1, 0));
  scapula.add(tag(edgeTube(caudalBorder, 0.1), 'caudal-border', s.cd1[0], s.cd1[1], 0));

  // 8. Scapular cartilage: see-through blue band above the dorsal border
  const cartilagePoints = [...dorsal, ...dorsal.slice().reverse().map(p => [p[0], p[1] + s.cartilage])];
  const cartilageGeometry = new THREE.ExtrudeGeometry(flatShape(cartilagePoints), { depth: THICKNESS * 0.7, bevelEnabled: false });
  cartilageGeometry.translate(0, 0.02, -THICKNESS * 0.35);
  const cartilage = new THREE.Mesh(cartilageGeometry, new THREE.MeshStandardMaterial({
    color: CARTILAGE_COLOR, transparent: true, opacity: 0.6, side: THREE.DoubleSide
  }));
  scapula.add(tag(cartilage, 'scapular-cartilage', spineTop[0] - 0.5, spineTop[1] + s.cartilage, 0));

  // 9. Cranial and caudal angles
  scapula.add(tag(ball(s.ca[0], s.ca[1], 0, 0.13), 'cranial-angle', s.ca[0], s.ca[1], 0));
  scapula.add(tag(ball(s.cda[0], s.cda[1], 0, 0.13), 'caudal-angle', s.cda[0], s.cda[1], 0));

  // 10. Neck
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.36, 0.5, 24), boneMaterial());
  neck.position.set(-0.03, -1.45, 0);
  neck.scale.set(1, 1, 0.45);
  scapula.add(tag(neck, 'neck', -0.03, -1.45, 0.2));

  // 11. Ventral angle: the expanded end that forms the shoulder joint
  const ventralAngle = ball(-0.03, -1.9, 0, 0.45);
  ventralAngle.scale.set(1.05, 0.65, 0.75);
  scapula.add(tag(ventralAngle, 'ventral-angle', 0.2, -1.95, 0.3));

  // 12. Glenoid cavity: shallow cup on the very bottom
  const glenoid = new THREE.Mesh(new THREE.CircleGeometry(0.34, 32), boneMaterial(0xc9b48a));
  glenoid.rotation.x = Math.PI / 2; // face downwards
  glenoid.position.set(0.02, -2.18, 0);
  glenoid.scale.set(1, 0.85, 1);
  scapula.add(tag(glenoid, 'glenoid-cavity', 0.02, -2.2, 0));

  // 13. Tubercles and the coracoid process
  scapula.add(tag(ball(-0.5, -1.95, 0.02, 0.14), 'supraglenoid-tubercle', -0.55, -1.95, 0.1));
  scapula.add(tag(ball(-0.5, -1.9, -0.22, s.coracoid + 0.03), 'coracoid-process', -0.5, -1.9, -0.3));
  scapula.add(tag(ball(0.4, -1.6, 0, 0.12), 'infraglenoid-tubercle', 0.45, -1.6, 0));

  return scapula;
}
