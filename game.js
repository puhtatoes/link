import * as THREE from 'three';
import { GLTFLoader } from 'https://unpkg.com/three@0.160.0/examples/jsm/loaders/GLTFLoader.js';

// 1. Scene & Renderer
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87ceeb);
const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.1, 250);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight, false);
document.body.appendChild(renderer.domElement);

// 2. Lighting & Map
scene.add(new THREE.HemisphereLight(0xffffff, 0x668844, 1.5));

const sun = new THREE.DirectionalLight(0xffffff, 1.2);
sun.position.set(20, 40, 15);
scene.add(sun);

const ground = new THREE.Mesh(
  new THREE.BoxGeometry(80, 1, 80),
  new THREE.MeshLambertMaterial({ color: 0x55a630 })
);
ground.position.y = -0.5;
scene.add(ground);

// Simple low-poly cover blocks
for (let i = 0; i < 14; i++) {
  const block = new THREE.Mesh(
    new THREE.BoxGeometry(2.5, 2.5, 2.5),
    new THREE.MeshLambertMaterial({ color: 0x6c757d })
  );
  block.position.set((Math.random() - 0.5) * 60, 1.25, (Math.random() - 0.5) * 60);
  scene.add(block);
}

// 3. Player Setup (Single Cube)
const player = new THREE.Group();
const playerCube = new THREE.Mesh(
  new THREE.BoxGeometry(1.1, 1.1, 1.1),
  new THREE.MeshLambertMaterial({ color: 0xe63946 })
);
playerCube.position.y = 0.55;
player.add(playerCube);

// Weapon Pivot
const weaponPivot = new THREE.Group();
weaponPivot.position.set(0.72, 0.65, 0);
const swordMesh = new THREE.Group();
const bowMesh = new THREE.Group();
bowMesh.visible = false;

const arrowTemplate = new THREE.Group();
const weaponLoader = new GLTFLoader();
const weaponTuning = {
  sword: {
    scale: 0.03,
    position: [0, 0, 0],
    rotation: [Math.PI / 2, 0, 0]
  },

    bow: {
      scale: 0.045,
      position:[0,0,0],
      rotation: [Math.PI / 2, 0, Math.PI / 2]

    },



  arrow: {
    scale: 0.3,
    position: [0, 0, 0],
    rotation: [Math.PI / 2, 0, 0]
  }
};

function loadWeapon(path, target, tuning) {
  weaponLoader.load(
    path,
    (gltf) => {
      const model = gltf.scene;
      model.scale.setScalar(tuning.scale);
      model.position.set(...tuning.position);
      model.rotation.set(...tuning.rotation);
      target.add(model);
    },
    undefined,
    (error) => console.error(`Could not load ${path}`, error)
  );
}

loadWeapon('assets/weapons/class1/sword.glb', swordMesh, weaponTuning.sword);
loadWeapon('assets/weapons/class2/bow.glb', bowMesh, weaponTuning.bow);
loadWeapon('assets/weapons/class2/arrow.glb', arrowTemplate, weaponTuning.arrow);

weaponPivot.add(swordMesh, bowMesh);
player.add(weaponPivot);
scene.add(player);

// 4. Training Dummies (Single Cubes)
const dummies = [];
for (let i = 0; i < 5; i++) {
  const d = new THREE.Mesh(
    new THREE.BoxGeometry(1.5, 1.5, 1.5),
    new THREE.MeshLambertMaterial({ color: 0x1d3557 })
  );
  d.position.set((i - 2) * 6, 0.75, -12);
  d.userData = { vel: new THREE.Vector3(), flash: 0 };
  scene.add(d);
  dummies.push(d);
}

// 5. Class State
let currentClass = 'knight';
const projectiles = [];

document.getElementById('knightBtn').onclick = () => {
  currentClass = 'knight';
  swordMesh.visible = true;
  bowMesh.visible = false;
  setActive('knightBtn', 'rangerBtn');
};
document.getElementById('rangerBtn').onclick = () => {
  currentClass = 'ranger';
  swordMesh.visible = false;
  bowMesh.visible = true;
  setActive('rangerBtn', 'knightBtn');
};

function setActive(on, off) {
  document.getElementById(on).classList.add('active');
  document.getElementById(off).classList.remove('active');
}

// 6. Pointer Lock & Controls
let yaw = 0;
let pitch = 0.25;
let cameraMode = 'third';
let cameraYaw = 0;
let cameraPitch = 0.25;
let rightMouseDown = false;
let velY = 0;
let grounded = true;
let swingTimer = 0;
const keys = {};

renderer.domElement.addEventListener('click', (e) => {
  if (e.button !== 0) return;

  if (document.pointerLockElement !== renderer.domElement) {
    renderer.domElement.requestPointerLock();
  } else {
    attack();
  }
});

window.addEventListener('mousemove', (e) => {
  if (document.pointerLockElement !== renderer.domElement) return;

  if (cameraMode === 'first') {
    yaw -= e.movementX * 0.0025;
    pitch = Math.max(-1.2, Math.min(1.2, pitch + e.movementY * 0.0025));
  } else if (rightMouseDown) {
    // Right-drag is selfie mode: orbit the camera without turning the player.
    cameraYaw -= e.movementX * 0.0025;
    cameraPitch = Math.max(-0.3, Math.min(1.1, cameraPitch + e.movementY * 0.0025));
  } else {
    // Normal third-person mouse look turns both the player and the camera.
    yaw -= e.movementX * 0.0025;
    pitch = Math.max(-0.3, Math.min(1.1, pitch + e.movementY * 0.0025));
    cameraYaw = yaw;
    cameraPitch = pitch;
  }
});

renderer.domElement.addEventListener('contextmenu', (e) => e.preventDefault());

renderer.domElement.addEventListener('mousedown', (e) => {
  if (e.button === 2) {
    rightMouseDown = true;
    if (document.pointerLockElement !== renderer.domElement) {
      renderer.domElement.requestPointerLock();
    }
  }
});

window.addEventListener('mouseup', (e) => {
  if (e.button === 2) rightMouseDown = false;
});

window.addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
    e.preventDefault();
  }

  if (e.code === 'KeyV') {
    if (cameraMode === 'third') {
      cameraMode = 'first';
      yaw = cameraYaw;
      pitch = cameraPitch;
    } else {
      cameraMode = 'third';
      cameraYaw = yaw;
      cameraPitch = pitch;
    }
    playerCube.visible = cameraMode !== 'first';
  }
});
window.addEventListener('keyup', (e) => (keys[e.code] = false));

function attack() {
  const aimDirection = new THREE.Vector3();
  camera.getWorldDirection(aimDirection);

  if (currentClass === 'knight') {
    if (swingTimer > 0) return;
    swingTimer = 0.22;

    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);
    const hit = raycaster.intersectObjects(dummies, false)[0];

    if (hit && hit.object.position.distanceTo(player.position) <= 3.4) {
      const d = hit.object;
      d.userData.vel.add(aimDirection.clone().multiplyScalar(0.35));
      d.userData.vel.y = 0.15;
      d.userData.flash = 0.15;
    }
  } else {
    // Shoot arrow
    const arrow = arrowTemplate.clone(true);
    arrow.position.copy(player.position).add(new THREE.Vector3(0, 1.0, 0));
    arrow.position
      .copy(player.position)
      .add(new THREE.Vector3(0, 1.0, 0))
      .addScaledVector(aimDirection, 0.6);

    arrow.lookAt(
      arrow.position.clone().add(aimDirection)
    );
    arrow.userData = { vel: aimDirection.multiplyScalar(32), life: 2 };
    scene.add(arrow);
    projectiles.push(arrow);
  }
}

// 7. Main Game Loop
const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const dt = clock.getDelta();

  // Movement relative to camera yaw
  const movementYaw = yaw;
  const forward = new THREE.Vector3(-Math.sin(movementYaw), 0, -Math.cos(movementYaw));
  const right = new THREE.Vector3(Math.cos(movementYaw), 0, -Math.sin(movementYaw));
  const move = new THREE.Vector3();

  if (keys['KeyW']) move.add(forward);
  if (keys['KeyS']) move.sub(forward);
  if (keys['KeyD']) move.add(right);
  if (keys['KeyA']) move.sub(right);
  if (keys['ArrowUp']) move.add(forward);
  if (keys['ArrowDown']) move.sub(forward);
  if (keys['ArrowRight']) move.add(right);
  if (keys['ArrowLeft']) move.sub(right);

  if (move.lengthSq() > 0) {
    move.normalize();
    const moveSpeed = keys['ShiftLeft'] || keys['ShiftRight'] ? 16 : 9;
    player.position.addScaledVector(move, moveSpeed * dt);
  }

  player.rotation.y = yaw;

  if (keys['Space'] && grounded) {
    velY = 0.24;
    grounded = false;
  }

  // Gravity
  player.position.y += velY;
  if (player.position.y > 0) velY -= 0.014;
  else {
    player.position.y = 0;
    velY = 0;
    grounded = true;
  }

  // Sword animation
  if (swingTimer > 0) {
    swingTimer -= dt;
    weaponPivot.rotation.x = -Math.sin((0.22 - swingTimer) * Math.PI * 4.5) * 1.6;
  } else {
    weaponPivot.rotation.x = 0;
  }

  // Projectiles
for (let i = projectiles.length - 1; i >= 0; i--) {
  const p = projectiles[i];
  p.userData.life -= dt;

  // Stuck arrows stay attached to the dummy
  if (p.userData.stuckTo) {
    if (p.userData.life <= 0) {
      p.removeFromParent();
      projectiles.splice(i, 1);
    }
    continue;
  }

  const previousPosition = p.position.clone();
  const step = p.userData.vel.clone().multiplyScalar(dt);
  const distance = step.length();

  p.position.add(step);

  // Check the arrowhead's path, not the whole arrow model
  if (distance > 0) {
    const raycaster = new THREE.Raycaster();
    raycaster.set(
      previousPosition,
      step.clone().normalize()
    );

    const hit = raycaster
      .intersectObjects(dummies, false)
      .find((entry) => entry.distance <= distance);

    if (hit) {
      const dummy = hit.object;
      const hitPoint = hit.point.clone();

      // Put the arrow exactly where its arrowhead hit
      p.position.copy(hitPoint);

      // Attach it so it moves with the dummy
      dummy.attach(p);
      p.position.copy(dummy.worldToLocal(hitPoint));

      p.userData.stuckTo = dummy;
      p.userData.life = 10;
      continue;
    }
  }

  if (p.userData.life <= 0) {
    p.removeFromParent();
    projectiles.splice(i, 1);
  }
}

  // Dummies physics & hit flash
  dummies.forEach((d) => {
    d.position.add(d.userData.vel);
    d.userData.vel.multiplyScalar(0.88);
    if (d.position.y > 0.75) d.userData.vel.y -= 0.014;
    else {
      d.position.y = 0.75;
      d.userData.vel.y = 0;
    }

    if (d.userData.flash > 0) {
      d.userData.flash -= dt;
      d.material.color.setHex(0xffffff);
    } else {
      d.material.color.setHex(0x1d3557);
    }
  });

  if (cameraMode === 'first') {
    camera.position.set(
      player.position.x,
      player.position.y + 1.15,
      player.position.z
    );
    camera.up.set(0, 1, 0);
    camera.rotation.order = 'YXZ';
    camera.rotation.set(pitch, yaw, 0);
    camera.updateMatrixWorld();
  } else {
    const camDist = 6.5;
    camera.position.set(
      player.position.x + Math.sin(cameraYaw) * Math.cos(cameraPitch) * camDist,
      player.position.y + 1.8 + Math.sin(cameraPitch) * camDist,
      player.position.z + Math.cos(cameraYaw) * Math.cos(cameraPitch) * camDist
    );
    camera.up.set(0, 1, 0);
    camera.rotation.z = 0;
    camera.lookAt(player.position.x, player.position.y + 1.2, player.position.z);
  }

  renderer.render(scene, camera);
}
animate();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
});

