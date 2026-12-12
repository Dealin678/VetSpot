// VetSpot main file: sets up the 3D view, species picker, tapping parts,
// labels, and the quiz.

import * as THREE from 'three';
import { OrbitControls } from 'three/OrbitControls';
import { GLTFLoader } from 'three/GLTFLoader';
import { makeScapula } from './scapula-model.js';
import { makeForelimb } from './forelimb-model.js';

// ================= 1. Load the notes data =================

const response = await fetch('data/thoracic-limb-notes.json');
const notes = await response.json();

// Look up a part's info by its id, e.g. partsById['spine']
const partsById = {};
for (const part of notes.scapula.parts) {
  partsById[part.id] = part;
}

const SPECIES = ['dog', 'cat', 'pig', 'horse', 'cattle', 'goat', 'sheep'];

// Which row of the species table belongs to which part
const PART_TO_TABLE_ROW = {
  'spine': 'Position of spine',
  'supraspinous-fossa': 'Supraspinous fossa',
  'infraspinous-fossa': 'Infraspinous fossa',
  'acromion': 'Acromion',
  'hamate-process': 'Hamate process',
  'suprahamate-process': 'Suprahamate process',
  'scapular-cartilage': 'Scapular cartilage',
  'cranial-border': 'Cranial border',
  'coracoid-process': 'Coracoid process',
  'tuber-spinae': 'Tuber spinae'
};

// What you can look at: just the scapula, or the whole forelimb
const BONES = {
  scapula: { label: 'Scapula', makePlaceholder: makeScapula },
  forelimb: { label: 'Whole forelimb', makePlaceholder: makeForelimb }
};

// Real 3D bone models, by bone and then species. Species not listed here use
// the simple placeholder shape. Each model file contains one mesh per part,
// named with the part's id.
const HORSE_SOURCE = 'https://sketchfab.com/3d-models/horse-skeleton-eaca504567604e879b8ab2cf2763025e';
const REAL_MODELS = {
  scapula: {
    horse: {
      file: 'models/horse-scapula.glb',
      credit: 'Based on "Horse Skeleton" by Diego Luján García (CC BY 4.0), scapula cut out and labelled',
      link: HORSE_SOURCE
    }
  },
  forelimb: {
    horse: {
      file: 'models/horse-forelimb.glb',
      credit: 'Based on "Horse Skeleton" by Diego Luján García (CC BY 4.0), left forelimb cut out and labelled',
      link: HORSE_SOURCE
    }
  }
};

// ---------- Names and notes for every part id ----------

const ROMAN = { 1: 'I', 2: 'II', 3: 'III', 4: 'IV', 5: 'V' };
const PHALANX_NAMES = { 1: 'Proximal phalanx (P1)', 2: 'Middle phalanx (P2)', 3: 'Distal phalanx (P3)' };

// The name shown for a part, e.g. 'phalanx-1-digit-3' -> 'Proximal phalanx (P1), digit III'
function partName(partId) {
  if (partsById[partId]) return partsById[partId].name;
  const phalanx = partId.match(/^phalanx-(\d)-digit-(\d)$/);
  if (phalanx) return PHALANX_NAMES[phalanx[1]] + ', digit ' + ROMAN[phalanx[2]];
  const metacarpal = partId.match(/^metacarpal-(\d)$/);
  if (metacarpal) return 'Metacarpal bone ' + ROMAN[metacarpal[1]];
  const names = {
    'scapula': 'Scapula',
    'humerus': 'Humerus',
    'radius': 'Radius',
    'ulna': 'Ulna',
    'radius-ulna': 'Radius and ulna',
    'carpal-bones': 'Carpal bones',
    'cannon-bone': currentSpecies === 'horse' ? 'Cannon bone (metacarpal III)' : 'Cannon bone (metacarpals III and IV fused)',
    'splint-bone': 'Splint bones (metacarpals II and IV)',
    'dewclaw': 'Dewclaws'
  };
  return names[partId] || partId;
}

// A shorter name for the labels on the bone, e.g. 'P1 (III)'
function shortName(partId) {
  const phalanx = partId.match(/^phalanx-(\d)-digit-(\d)$/);
  if (phalanx) return 'P' + phalanx[1] + ' (' + ROMAN[phalanx[2]] + ')';
  const metacarpal = partId.match(/^metacarpal-(\d)$/);
  if (metacarpal) return 'MC ' + ROMAN[metacarpal[1]];
  if (partId === 'cannon-bone') return 'Cannon bone';
  if (partId === 'splint-bone') return 'Splint bones';
  return partName(partId);
}

// The notes have no sheep or goat column for the radius and ulna
function radiusUlnaSpecies() {
  return notes.radiusAndUlna.species.includes(currentSpecies) ? currentSpecies : 'cattle';
}

// Facts from the notes' species lists (metacarpals, digits, phalanges)
function speciesEntry(list) {
  return list.find(entry => entry.species === currentSpecies) || {};
}

// The heading line and fact list shown when a forelimb part is tapped
function forelimbPartInfo(partId) {
  const facts = [];
  let where = 'Thoracic limb';

  if (partId === 'scapula') {
    where = 'Shoulder region';
    facts.push(...notes.scapula.generalFeatures);
    const shape = tableValue('Shape', currentSpecies);
    if (shape) facts.push('Shape in the ' + currentSpecies + ': ' + shape);
    facts.push('Acromion in the ' + currentSpecies + ': ' + notes.scapula.comparative.acromionPresence[currentSpecies]);
    facts.push('Pick "Scapula" at the top to study all its parts.');
  } else if (partId === 'humerus') {
    where = 'Arm (brachium)';
    facts.push(notes.scapula.shoulderJoint.note);
    facts.push('Your notes don\'t cover the humerus yet, so there are no species facts for it here.');
  } else if (partId === 'radius' || partId === 'ulna' || partId === 'radius-ulna') {
    where = 'Forearm (antebrachium)';
    const species = radiusUlnaSpecies();
    if (species !== currentSpecies) {
      facts.push('Your notes have no ' + currentSpecies + ' column for the radius and ulna, so these are the cattle notes.');
    }
    for (const row of notes.radiusAndUlna.rows) {
      const isRadiusRow = row.feature.startsWith('Radius:');
      const isUlnaRow = row.feature.startsWith('Ulna:');
      const wanted = partId === 'radius-ulna' || (partId === 'radius' ? !isUlnaRow : !isRadiusRow);
      if (wanted && row[species]) facts.push(row.feature + ': ' + row[species]);
    }
  } else if (partId === 'carpal-bones') {
    where = 'Carpus';
    facts.push('Your notes don\'t cover the carpal bones yet, so there are no species facts for them here.');
  } else if (partId === 'dewclaw') {
    where = 'Digits';
    const digits = speciesEntry(notes.digits);
    facts.push('Digits in the manus: ' + digits.digitsInManus);
    facts.push('Weight-bearing digits: ' + digits.weightBearing);
  } else if (partId.startsWith('metacarpal') || partId === 'cannon-bone' || partId === 'splint-bone') {
    where = 'Metacarpus';
    const metacarpals = speciesEntry(notes.metacarpals);
    facts.push('Metacarpal bones in the ' + currentSpecies + ': ' + metacarpals.bones);
    facts.push(metacarpals.features);
  } else if (partId.startsWith('phalanx')) {
    where = 'Digits';
    const digits = speciesEntry(notes.digits);
    const phalanges = speciesEntry(notes.phalanges);
    facts.push('Phalanges per main digit: ' + phalanges.perMainDigit);
    facts.push(phalanges.features);
    facts.push('Digits in the manus: ' + digits.digitsInManus);
    facts.push('Weight-bearing digits: ' + digits.weightBearing);
  }
  return { where, facts };
}

const gltfLoader = new GLTFLoader();

// Find a label spot that lies on the part's surface: the corner point
// closest to the middle of the part, nudged slightly outwards.
function pointOnSurface(geometry) {
  geometry.computeBoundingBox();
  geometry.computeVertexNormals();
  const middle = geometry.boundingBox.getCenter(new THREE.Vector3());
  const positions = geometry.attributes.position;
  const normals = geometry.attributes.normal;
  const point = new THREE.Vector3();
  let best = 0;
  let bestDistance = Infinity;
  for (let i = 0; i < positions.count; i++) {
    const distance = point.fromBufferAttribute(positions, i).distanceTo(middle);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = i;
    }
  }
  const normal = new THREE.Vector3().fromBufferAttribute(normals, best);
  return new THREE.Vector3().fromBufferAttribute(positions, best).addScaledVector(normal, 0.03);
}

function loadRealModel(file) {
  return gltfLoader.loadAsync(file).then(gltf => {
    const group = new THREE.Group();
    // Copy the meshes out so each one is a direct child (needed for tapping)
    gltf.scene.updateMatrixWorld(true);
    gltf.scene.traverse(object => {
      if (!object.isMesh) return;
      const mesh = new THREE.Mesh(
        object.geometry.clone().applyMatrix4(object.matrixWorld),
        new THREE.MeshStandardMaterial({ color: 0xe8dcc0, roughness: 0.75, side: THREE.DoubleSide })
      );
      mesh.userData.partId = object.name;
      mesh.userData.labelAt = pointOnSurface(mesh.geometry);
      group.add(mesh);
    });
    return group;
  });
}

function capitalise(word) {
  return word.charAt(0).toUpperCase() + word.slice(1);
}

// Find what the species table says, e.g. tableValue('Shape', 'horse') -> 'Triangular'
function tableValue(feature, species) {
  const row = notes.scapula.comparative.table.rows.find(r => r.feature === feature);
  return row ? row[species] : undefined;
}

// ================= 2. Set up the 3D scene =================

const viewer = document.getElementById('viewer');
const labelLayer = document.getElementById('labels');

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x2b2b33);

const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(window.devicePixelRatio);
renderer.localClippingEnabled = true; // lets one surface be split into two fossae
viewer.insertBefore(renderer.domElement, labelLayer);

// Lights so the bone has shading
scene.add(new THREE.AmbientLight(0xffffff, 0.7));
const frontLight = new THREE.DirectionalLight(0xffffff, 1.6);
frontLight.position.set(3, 4, 5);
scene.add(frontLight);
const backLight = new THREE.DirectionalLight(0xffffff, 1.0);
backLight.position.set(-3, -2, -5);
scene.add(backLight);

// Drag to rotate, pinch to zoom
const controls = new OrbitControls(camera, renderer.domElement);
controls.enablePan = false;
controls.minDistance = 3;
controls.maxDistance = 12;
controls.addEventListener('change', updateLabels);

// ================= 3. The bone and the species picker =================

let currentMode = 'explore';
let currentSpecies = 'dog';
let currentBone = 'scapula';
let boneModel = null; // the 3D model on screen
let tappableMeshes = [];

async function loadSpecies(species, bone = currentBone) {
  const boneChanged = bone !== currentBone;
  currentSpecies = species;
  currentBone = bone;
  const realModel = REAL_MODELS[bone][species];
  const newModel = realModel ? await loadRealModel(realModel.file) : BONES[bone].makePlaceholder(species);
  if (currentSpecies !== species || currentBone !== bone) return; // another pick was made while loading
  if (boneModel) {
    scene.remove(boneModel);
  }
  boneModel = newModel;
  scene.add(boneModel);

  // Every mesh that has a partId can be tapped
  tappableMeshes = [];
  boneModel.traverse(object => {
    if (object.isMesh && object.userData.partId) {
      object.userData.originalColor = object.material.color.getHex();
      tappableMeshes.push(object);
    }
  });

  // Mark the chosen species button
  for (const button of document.querySelectorAll('#species-picker button')) {
    button.classList.toggle('active', button.dataset.species === species);
  }
  for (const button of document.querySelectorAll('#bone-picker button')) {
    button.classList.toggle('active', button.dataset.bone === bone);
  }
  document.getElementById('viewer-note').textContent = capitalise(species) + ' ' +
    BONES[bone].label.toLowerCase() + ' (left) · ' +
    (realModel ? 'real 3D model' : 'placeholder shape, not a real bone');
  const credit = document.getElementById('model-credit');
  credit.classList.toggle('hidden', !realModel);
  if (realModel) {
    credit.textContent = realModel.credit;
    credit.href = realModel.link;
  }

  makeLabels();
  if (boneChanged) {
    showView('lateral'); // the new bone is a different size, so reframe it
  }
  if (currentMode === 'explore') {
    showSpeciesSummary();
  }
}

// Build the bone buttons
const bonePicker = document.getElementById('bone-picker');
for (const bone of Object.keys(BONES)) {
  const button = document.createElement('button');
  button.textContent = BONES[bone].label;
  button.dataset.bone = bone;
  button.addEventListener('click', () => {
    clearHighlights();
    loadSpecies(currentSpecies, bone);
  });
  bonePicker.appendChild(button);
}

// Build the species buttons
const picker = document.getElementById('species-picker');
for (const species of SPECIES) {
  const button = document.createElement('button');
  button.textContent = capitalise(species);
  button.dataset.species = species;
  button.addEventListener('click', () => loadSpecies(species));
  picker.appendChild(button);
}

// ================= 4. Views =================

const VIEWS = {
  lateral: [2.2, 0.8, 6.6],
  medial: [-2.2, 0.8, -6.6],
  cranial: [-7, 0.5, 0.01],
  caudal: [7, 0.5, 0.01],
  dorsal: [0.01, 7, 0.5],
  ventral: [0.01, -7, 0.5]
};

// How far away the camera sits, and where it aims, for each bone.
// The scapula is aimed a little above the middle so the cartilage on top fits.
const FRAMING = {
  scapula: { target: [0, 0.3, 0], distance: 7, min: 3, max: 12 },
  forelimb: { target: [0, 0, 0], distance: 8.5, min: 2.5, max: 16 }
};

function showView(name) {
  const frame = FRAMING[currentBone];
  const direction = new THREE.Vector3(...VIEWS[name]).normalize();
  controls.minDistance = frame.min;
  controls.maxDistance = frame.max;
  controls.target.set(...frame.target);
  camera.position.copy(controls.target).addScaledVector(direction, frame.distance);
  controls.update();
}

for (const button of document.querySelectorAll('[data-view]')) {
  button.addEventListener('click', () => showView(button.dataset.view));
}

// Keep the 3D picture the same size as its box
function resize() {
  const width = viewer.clientWidth;
  const height = viewer.clientHeight;
  renderer.setSize(width, height);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  updateLabels();
}
window.addEventListener('resize', resize);

function animate() {
  controls.update();
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}

// ================= 5. Labels on the bone =================

let labelsOn = false;
const labelToggle = document.getElementById('toggle-labels');
labelToggle.addEventListener('click', () => {
  labelsOn = !labelsOn;
  labelToggle.classList.toggle('active', labelsOn);
  labelToggle.textContent = labelsOn ? 'Hide labels' : 'Show labels';
  updateLabels();
});

function makeLabels() {
  labelLayer.innerHTML = '';
  for (const mesh of tappableMeshes) {
    const label = document.createElement('span');
    label.className = 'label';
    label.textContent = shortName(mesh.userData.partId);
    labelLayer.appendChild(label);
    mesh.userData.label = label;
  }
  updateLabels();
}

const labelRay = new THREE.Raycaster();

// Put each label over its part, and hide labels whose part is behind the bone
function updateLabels() {
  const showLabels = labelsOn && currentMode === 'explore';
  labelLayer.classList.toggle('hidden', !showLabels);
  if (!showLabels) return;

  camera.updateMatrixWorld(); // make sure the camera's latest position is used
  const width = viewer.clientWidth;
  const height = viewer.clientHeight;
  for (const mesh of tappableMeshes) {
    const point = mesh.userData.labelAt;
    const label = mesh.userData.label;

    // Is another part in front of this point?
    const toPoint = point.clone().sub(camera.position);
    const distance = toPoint.length();
    labelRay.set(camera.position, toPoint.normalize());
    const hit = firstVisibleHit(labelRay.intersectObjects(boneModel.children, false));
    const hidden = hit && hit.object.userData.partId !== mesh.userData.partId && hit.distance < distance - 0.05;

    const onScreen = point.clone().project(camera);
    label.style.left = ((onScreen.x + 1) / 2) * width + 'px';
    label.style.top = ((1 - onScreen.y) / 2) * height + 'px';
    label.style.display = hidden ? 'none' : 'block';
  }
}

// ================= 6. Highlighting parts =================

const SELECTED_COLOR = 0xffa040;
const QUIZ_TARGET_COLOR = 0x50c8ff;
const CORRECT_COLOR = 0x40c040;

function clearHighlights() {
  for (const mesh of tappableMeshes) {
    mesh.material.color.setHex(mesh.userData.originalColor);
  }
}

function highlightPart(partId, color) {
  clearHighlights();
  for (const mesh of tappableMeshes) {
    if (mesh.userData.partId === partId) {
      mesh.material.color.setHex(color);
    }
  }
}

// ================= 7. Tapping on the bone =================

const raycaster = new THREE.Raycaster();
let pointerDownAt = null;

renderer.domElement.addEventListener('pointerdown', event => {
  pointerDownAt = { x: event.clientX, y: event.clientY };
});

renderer.domElement.addEventListener('pointerup', event => {
  if (!pointerDownAt) return;
  // If the finger moved a lot, it was a rotate, not a tap
  const moved = Math.hypot(event.clientX - pointerDownAt.x, event.clientY - pointerDownAt.y);
  pointerDownAt = null;
  if (moved > 8) return;

  const partId = findTappedPart(event);
  if (partId) {
    onPartTapped(partId);
  }
});

// Skip hits on hidden (clipped) halves of a surface
function firstVisibleHit(hits) {
  for (const hit of hits) {
    const planes = hit.object.material.clippingPlanes;
    const isHidden = planes && planes.some(plane => plane.distanceToPoint(hit.point) < 0);
    if (!isHidden) return hit;
  }
  return null;
}

function findTappedPart(event) {
  const box = renderer.domElement.getBoundingClientRect();
  const pointer = new THREE.Vector2(
    ((event.clientX - box.left) / box.width) * 2 - 1,
    -((event.clientY - box.top) / box.height) * 2 + 1
  );
  raycaster.setFromCamera(pointer, camera);
  const hit = firstVisibleHit(raycaster.intersectObjects(boneModel.children, false));
  return hit ? hit.object.userData.partId || null : null;
}

function onPartTapped(partId) {
  if (currentMode === 'explore') {
    highlightPart(partId, SELECTED_COLOR);
    showPartInfo(partId);
  } else if (currentQuestion && currentQuestion.type === 'find' && !currentQuestion.answered) {
    checkFindAnswer(partId);
  }
}

// ================= 8. Explore mode =================

function fillList(items) {
  const list = document.getElementById('part-facts');
  list.innerHTML = '';
  for (const text of items) {
    const item = document.createElement('li');
    item.textContent = text;
    list.appendChild(item);
  }
}

function showPartInfo(partId) {
  document.getElementById('part-name').textContent = partName(partId);
  const part = partsById[partId];
  if (!part) {
    const info = forelimbPartInfo(partId);
    document.getElementById('part-where').textContent = info.where;
    fillList(info.facts);
    return;
  }
  document.getElementById('part-where').textContent = 'Group: ' + part.group + ' · Surface: ' + part.surface;

  const facts = part.facts.slice();
  const feature = PART_TO_TABLE_ROW[partId];
  const value = feature ? tableValue(feature, currentSpecies) : undefined;
  if (value) {
    facts.push('In the ' + currentSpecies + ': ' + value);
  }
  fillList(facts);
}

// When nothing is tapped, show the key features of the chosen species
function showSpeciesSummary() {
  if (currentBone === 'forelimb') {
    showForelimbSummary();
    return;
  }
  document.getElementById('part-name').textContent = capitalise(currentSpecies) + ' scapula: key features';
  document.getElementById('part-where').textContent = 'Tap any part of the bone for its notes. Drag to rotate, pinch to zoom.';

  const items = [];
  for (const row of notes.scapula.comparative.table.rows) {
    if (row[currentSpecies]) {
      items.push(row.feature + ': ' + row[currentSpecies]);
    }
  }
  if (items.length === 0) {
    items.push('Acromion: ' + notes.scapula.comparative.acromionPresence[currentSpecies]);
    items.push('Your notes have no ' + currentSpecies + ' column in the scapula species table yet, so this shape follows the cattle pattern.');
  }
  fillList(items);
}

function showForelimbSummary() {
  document.getElementById('part-name').textContent = capitalise(currentSpecies) + ' forelimb: key features';
  document.getElementById('part-where').textContent = 'Tap any bone for its notes. Switch species to compare.';
  const metacarpals = speciesEntry(notes.metacarpals);
  const digits = speciesEntry(notes.digits);
  const phalanges = speciesEntry(notes.phalanges);
  const species = radiusUlnaSpecies();
  const fused = notes.radiusAndUlna.rows.find(row => row.feature === 'Radius / ulna fused or not');
  const ulna = notes.radiusAndUlna.rows.find(row => row.feature === 'Ulna: shaft');
  const items = [
    'Bones: ' + notes.thoracicLimbBones.join(', '),
    'Acromion: ' + notes.scapula.comparative.acromionPresence[currentSpecies]
  ];
  if (fused && fused[species]) items.push('Radius and ulna: ' + fused[species]);
  if (ulna && ulna[species]) items.push('Ulna shaft: ' + ulna[species]);
  if (species !== currentSpecies) items.push('(Radius and ulna lines use the cattle notes; no ' + currentSpecies + ' column.)');
  items.push('Metacarpal bones: ' + metacarpals.bones + '. ' + metacarpals.features);
  items.push('Digits in the manus: ' + digits.digitsInManus + '. Weight-bearing: ' + digits.weightBearing);
  items.push('Phalanges per main digit: ' + phalanges.perMainDigit + '. ' + phalanges.features);
  fillList(items);
}

// ================= 9. Switching between Explore and Quiz =================

document.getElementById('tab-explore').addEventListener('click', () => setMode('explore'));
document.getElementById('tab-quiz').addEventListener('click', () => setMode('quiz'));

function setMode(mode) {
  currentMode = mode;
  document.getElementById('tab-explore').classList.toggle('active', mode === 'explore');
  document.getElementById('tab-quiz').classList.toggle('active', mode === 'quiz');
  document.getElementById('explore-panel').classList.toggle('hidden', mode !== 'explore');
  document.getElementById('quiz-panel').classList.toggle('hidden', mode !== 'quiz');
  clearHighlights();
  if (mode === 'explore') {
    showSpeciesSummary();
  }
  resize();
}

// ================= 10. Quiz: building the questions =================

function randomItem(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function shuffle(list) {
  const copy = list.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// Pick the right answer plus up to 3 different wrong answers, in random order
function makeChoices(correct, wrongOptions) {
  const wrong = shuffle([...new Set(wrongOptions)].filter(option => option !== correct)).slice(0, 3);
  return shuffle([correct, ...wrong]);
}

// Only ask about parts that exist on the bone on screen (e.g. no acromion in the horse).
// Gives a list like [{ id: 'spine', name: 'Spine of scapula' }, ...]
function partsOnScreen() {
  const ids = [...new Set(tappableMeshes.map(mesh => mesh.userData.partId))];
  return ids.map(id => ({ id: id, name: partName(id) }));
}

// Extra wrong answers for "name it" questions on the forelimb
const FORELIMB_NAME_IDS = ['scapula', 'humerus', 'radius', 'ulna', 'carpal-bones', 'cannon-bone',
  'splint-bone', 'dewclaw', 'metacarpal-1', 'metacarpal-3', 'metacarpal-5',
  'phalanx-1-digit-3', 'phalanx-2-digit-3', 'phalanx-3-digit-3', 'phalanx-1-digit-4', 'phalanx-3-digit-2'];

// "Find the part": tap the named part on the bone
function makeFindQuestion() {
  const part = randomItem(partsOnScreen());
  return { type: 'find', partId: part.id, text: 'Tap the ' + part.name.toLowerCase() + '.' };
}

// "Name it": a part is highlighted, pick its name
function makeNameQuestion() {
  const part = randomItem(partsOnScreen());
  return {
    type: 'choice',
    text: 'What is the highlighted (blue) part?',
    highlight: part.id,
    correct: part.name,
    choices: makeChoices(part.name, currentBone === 'scapula'
      ? notes.scapula.parts.map(p => p.name)
      : [...partsOnScreen().map(p => p.name), ...FORELIMB_NAME_IDS.map(partName)])
  };
}

// "Which species?": show a random species' scapula or forelimb
async function makeWhichSpeciesQuestion() {
  // Sheep and goat share the cattle-like placeholder shape, so leave them out here.
  // The dog and cat placeholder forelimbs are the same, so leave the cat out there.
  const choices = currentBone === 'forelimb'
    ? ['dog', 'pig', 'horse', 'cattle']
    : ['dog', 'cat', 'pig', 'horse', 'cattle'];
  const species = randomItem(choices);
  await loadSpecies(species);
  showView('lateral');
  return {
    type: 'choice',
    text: 'Spot test: which species does this ' + BONES[currentBone].label.toLowerCase() + ' belong to?',
    correct: capitalise(species),
    choices: makeChoices(capitalise(species), choices.map(capitalise))
  };
}

// Collect all species comparison tables into one simple list of rows.
// Each row looks like: { topic, feature, values: { horse: '...', dog: '...' } }
function collectComparisonRows() {
  const rows = [];

  for (const row of notes.scapula.comparative.table.rows) {
    const { feature, ...values } = row;
    rows.push({ topic: 'Scapula', feature: feature, values: values });
  }
  rows.push({ topic: 'Scapula', feature: 'Acromion', values: notes.scapula.comparative.acromionPresence });

  for (const row of notes.radiusAndUlna.rows) {
    const { feature, ...values } = row;
    rows.push({ topic: 'Radius & ulna', feature: feature, values: values });
  }

  const simpleTables = [
    { list: notes.metacarpals, key: 'bones', topic: 'Metacarpals', feature: 'Metacarpal bones' },
    { list: notes.metacarpals, key: 'features', topic: 'Metacarpals', feature: 'Important feature' },
    { list: notes.digits, key: 'digitsInManus', topic: 'Digits', feature: 'Number of digits in the manus' },
    { list: notes.digits, key: 'weightBearing', topic: 'Digits', feature: 'Weight-bearing digits' },
    { list: notes.phalanges, key: 'perMainDigit', topic: 'Phalanges', feature: 'Phalanges per main digit' }
  ];
  for (const table of simpleTables) {
    const values = {};
    for (const entry of table.list) {
      values[entry.species] = entry[table.key];
    }
    rows.push({ topic: table.topic, feature: table.feature, values: values });
  }

  return rows;
}

const comparisonRows = collectComparisonRows();

// Empty or vague answers ("Intermediate") make bad quiz answers, so skip them
function isUsableAnswer(value) {
  return value && value !== 'Intermediate';
}

function makeSpeciesQuestion() {
  // Try a few times to find a row that makes a good question
  for (let attempt = 0; attempt < 30; attempt++) {
    const row = randomItem(comparisonRows);
    const species = Object.keys(row.values).filter(s => isUsableAnswer(row.values[s]));
    if (species.length < 2) continue;

    const chosenSpecies = randomItem(species);
    const answer = row.values[chosenSpecies];
    const otherAnswers = species.map(s => row.values[s]).filter(v => v !== answer);
    if (otherAnswers.length === 0) continue;

    // If only one species has this answer, sometimes ask it the other way round
    const speciesWithAnswer = species.filter(s => row.values[s] === answer);
    if (speciesWithAnswer.length === 1 && Math.random() < 0.5) {
      return {
        type: 'choice',
        text: row.topic + ' (' + row.feature + '): which species is "' + answer + '"?',
        correct: capitalise(chosenSpecies),
        choices: makeChoices(capitalise(chosenSpecies), species.map(capitalise))
      };
    }

    return {
      type: 'choice',
      text: row.topic + ': ' + row.feature + ' in the ' + chosenSpecies + '?',
      correct: answer,
      choices: makeChoices(answer, otherAnswers)
    };
  }
  return makeNameQuestion();
}

function makeMuscleQuestion() {
  const muscles = [
    ...notes.scapula.muscleAttachments.extrinsic,
    ...notes.scapula.muscleAttachments.intrinsic
  ];
  const muscle = randomItem(muscles);
  return {
    type: 'choice',
    text: 'Where does the ' + muscle.muscle + ' attach on the scapula?',
    correct: muscle.attachment,
    choices: makeChoices(muscle.attachment, muscles.map(m => m.attachment))
  };
}

async function makeQuestion(kind) {
  if (kind === 'mixed') {
    kind = randomItem(['find', 'name', 'whichspecies', 'species', 'muscles']);
  }
  if (kind === 'find') return makeFindQuestion();
  if (kind === 'name') return makeNameQuestion();
  if (kind === 'whichspecies') return makeWhichSpeciesQuestion();
  if (kind === 'species') return makeSpeciesQuestion();
  return makeMuscleQuestion();
}

// ================= 11. Quiz: showing questions and checking answers =================

let currentQuestion = null;
let score = 0;
let asked = 0;

const questionText = document.getElementById('question');
const choicesBox = document.getElementById('choices');
const feedback = document.getElementById('feedback');

document.getElementById('next-question').addEventListener('click', showNextQuestion);

async function showNextQuestion() {
  const kind = document.getElementById('quiz-type').value;
  currentQuestion = await makeQuestion(kind);
  asked++;
  updateScore();

  questionText.textContent = currentQuestion.text;
  feedback.textContent = '';
  choicesBox.innerHTML = '';
  clearHighlights();

  if (currentQuestion.highlight) {
    highlightPart(currentQuestion.highlight, QUIZ_TARGET_COLOR);
  }

  if (currentQuestion.type === 'choice') {
    for (const choice of currentQuestion.choices) {
      const button = document.createElement('button');
      button.textContent = choice;
      button.addEventListener('click', () => checkChoiceAnswer(button, choice));
      choicesBox.appendChild(button);
    }
  }
}

function checkChoiceAnswer(clickedButton, choice) {
  if (currentQuestion.answered) return;
  currentQuestion.answered = true;

  // Colour the right answer green, and the wrong pick red
  for (const button of choicesBox.children) {
    if (button.textContent === currentQuestion.correct) {
      button.classList.add('correct');
    }
  }
  if (choice === currentQuestion.correct) {
    score++;
    feedback.textContent = 'Correct!';
  } else {
    clickedButton.classList.add('wrong');
    feedback.textContent = 'Not quite. The answer is shown in green.';
  }
  updateScore();
}

function checkFindAnswer(tappedPartId) {
  currentQuestion.answered = true;
  highlightPart(currentQuestion.partId, CORRECT_COLOR);
  if (tappedPartId === currentQuestion.partId) {
    score++;
    feedback.textContent = 'Correct!';
  } else {
    feedback.textContent = 'You tapped the ' + partName(tappedPartId).toLowerCase() +
      '. The ' + partName(currentQuestion.partId).toLowerCase() + ' is shown in green.';
  }
  updateScore();
}

function updateScore() {
  document.getElementById('score').textContent = 'Score: ' + score + ' / ' + asked;
}

// ================= 12. Start =================

await loadSpecies('dog');
showView('lateral');
resize();
animate();

// Make it work offline (installable app).
// Some places (like a preview inside Claude) don't allow this, so ignore errors.
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
