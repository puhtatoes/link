import * as THREE from 'https://unpkg.com/three@0.160.0/build/three.module.js';

// 1. Scene & Renderer
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87ceeb);
const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.1, 250);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

// 2. Lighting & Map
scene.add(new THREE.AmbientLight(0xffffff, 0.7));
const sun = new THREE.DirectionalLight(0xffffff, 0.85);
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

// 3. Player Setup
const player = new THREE.Group();
const bodyMat = new THREE.MeshLambertMaterial({ color: 0xe63946 });
const body = new THREE.Mesh(new THREE.BoxGeometry(1, 1.4, 1), bodyMat);
body.position.y = 0.7;
player.add(body);

const head = new THREE.Mesh(
  new THREE.BoxGeometry(0.8, 0.8, 0.8),
  new THREE.MeshLambertMaterial({ color: 0xffd166 })
);
head.position.y = 1.8;
player.add(head);

// Weapon Pivot
const weaponPivot = new THREE.Group();
weaponPivot.position.set(0.65, 1.1, 0);
const swordMesh = new THREE.Mesh(
  new THREE.BoxGeometry(0.18, 0.18, 1.5),
  new THREE.MeshLambertMaterial({ color: 0xdee2e6 })
);
swordMesh.position.z = -0.6;
const bowMesh = new THREE.Mesh(
  new THREE.BoxGeometry(0.15, 1.1, 0.35),
  new THREE.MeshLambertMaterial({ color: 0x8d5524 })
);
bowMesh.position.z = -0.4;
bowMesh.visible = false;

weaponPivot.add(swordMesh, bowMesh);
player.add(weaponPivot);
scene.add(player);

// 4. Training Dummies (Enemies to hit)
const dummies = [];
for (let i = 0; i < 5; i++) {
  const d = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 2, 1.1),
    new THREE.MeshLambertMaterial({ color: 0x1d3557 })
  );
  d.position.set((i - 2) * 6, 1, -12);
  d.userData = { vel: new THREE.Vector3(), flash: 0 };
  scene.add(d);
  dummies.push(d);
}

// 5. Faction & Class State
let currentClass = 'knight';
const projectiles = [];

document.getElementById('redBtn').onclick = () => {
  bodyMat.color.setHex(0xe63946);
  setActive('redBtn', 'blueBtn');
};
document.getElementById('blueBtn').onclick = () => {
  bodyMat.color.setHex(0x1d3557);
  setActive('blueBtn', 'redBtn');
};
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
let yaw = 0, pitch = 0.25, velY = 0, grounded = true, swingTimer = 0;
const keys = {};

renderer.domElement.addEventListener('click', () => {
  if (document.pointerLockElement !== renderer.domElement) {
    renderer.domElement.requestPointerLock();
  } else {
    attack();
  }
});

window.addEventListener('mousemove', (e) => {
  if (document.pointerLockElement === renderer.domElement) {
    yaw -= e.movementX * 0.0025;
    pitch = Math.max(-0.3, Math.min(1.1, pitch + e.movementY * 0.0025));
  }
});

window.addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (e.code === 'Space' && grounded) {
    velY = 0.24;
    grounded = false;
  }
});
window.addEventListener('keyup', (e) => (keys[e.code] = false));

function attack() {
  const forward = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
  if (currentClass === 'knight') {
    if (swingTimer > 0) return;
    swingTimer = 0.22;
    // Melee cone check
    dummies.forEach((d) => {
      const toEnemy = d.position.clone().sub(player.position);
      toEnemy.y = 0;
      if (toEnemy.length() < 3.2 && forward.dot(toEnemy.normalize()) > 0.4) {
        d.userData.vel.add(forward.clone().multiplyScalar(0.35));
        d.userData.vel.y = 0.15;
        d.userData.flash = 0.15;
      }
    });
  } else {
    // Shoot arrow
    const arrow = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.12, 0.9),
      new THREE.MeshLambertMaterial({ color: 0xffbe0b })
    );
    arrow.position.copy(player.position).add(new THREE.Vector3(0, 1.3, 0));
    arrow.rotation.y = yaw;
    arrow.userData = { vel: forward.multiplyScalar(32), life: 2 };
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
  const forward = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
  const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
  const move = new THREE.Vector3();

  if (keys['KeyW']) move.add(forward);
  if (keys['KeyS']) move.sub(forward);
  if (keys['KeyD']) move.add(right);
  if (keys['KeyA']) move.sub(right);

  if (move.lengthSq() > 0) {
    move.normalize();
    player.position.addScaledVector(move, 9 * dt);
  }
  player.rotation.y = yaw;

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
    p.position.addScaledVector(p.userData.vel, dt);
    p.userData.life -= dt;
    let hit = false;
    dummies.forEach((d) => {
      if (p.position.distanceTo(d.position) < 1.2) {
        d.userData.vel.add(p.userData.vel.clone().normalize().multiplyScalar(0.25));
        d.userData.flash = 0.15;
        hit = true;
      }
    });
    if (hit || p.userData.life <= 0) {
      scene.remove(p);
      projectiles.splice(i, 1);
    }
  }

  // Dummies physics & hit flash
  dummies.forEach((d) => {
    d.position.add(d.userData.vel);
    d.userData.vel.multiplyScalar(0.88);
    if (d.position.y > 1) d.userData.vel.y -= 0.014;
    else {
      d.position.y = 1;
      d.userData.vel.y = 0;
    }

    if (d.userData.flash > 0) {
      d.userData.flash -= dt;
      d.material.color.setHex(0xffffff);
    } else {
      d.material.color.setHex(0x1d3557);
    }
  });

  // Third-person orbit camera
  const camDist = 6.5;
  camera.position.set(
    player.position.x + Math.sin(yaw) * Math.cos(pitch) * camDist,
    player.position.y + 1.8 + Math.sin(pitch) * camDist,
    player.position.z + Math.cos(yaw) * Math.cos(pitch) * camDist
  );
  camera.lookAt(player.position.x, player.position.y + 1.4, player.position.z);

  renderer.render(scene, camera);
}
animate();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});