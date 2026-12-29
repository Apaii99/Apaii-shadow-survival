import * as THREE from 'three';

const host = document.querySelector('#game');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x09091c);
scene.fog = new THREE.Fog(0x09091c, 22, 75);

const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, .1, 120);
camera.position.set(0, 8, 12);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
host.prepend(renderer.domElement);

scene.add(new THREE.HemisphereLight(0x9f9aff, 0x171027, 2));
const key = new THREE.DirectionalLight(0xc9a4ff, 3);
key.position.set(-4, 10, 5);
key.castShadow = true;
scene.add(key);

const glow = new THREE.PointLight(0x5c42ff, 35, 30);
glow.position.set(0, 5, -13);
scene.add(glow);

const mat = (c, em = 0, roughness = .45) =>
  new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: em, roughness });

const floor = new THREE.Mesh(new THREE.PlaneGeometry(13, 100), mat(0x10152b));
floor.rotation.x = -Math.PI / 2;
floor.position.z = -35;
floor.receiveShadow = true;
scene.add(floor);

for (const x of [-6.4, 6.4]) {
  const rail = new THREE.Mesh(new THREE.BoxGeometry(.16, .5, 100), mat(0x4c2a8b, 1));
  rail.position.set(x, .25, -35);
  scene.add(rail);
}
for (let z = 3; z > -85; z -= 6) {
  const line = new THREE.Mesh(new THREE.BoxGeometry(.08, .02, 2.2), mat(0x57369a, 1));
  line.position.set(0, .02, z);
  scene.add(line);
}

// Player
const player = new THREE.Group();
scene.add(player);

const body = new THREE.Mesh(new THREE.CapsuleGeometry(.34, .7, 4, 8), mat(0x171a32));
body.position.y = .85;
body.castShadow = true;
player.add(body);

const head = new THREE.Mesh(new THREE.SphereGeometry(.25, 16, 12), mat(0xe6c4ff));
head.position.y = 1.48;
player.add(head);

const hair = new THREE.Mesh(new THREE.SphereGeometry(.27, 12, 8), mat(0x11101e));
hair.scale.set(1, 1.1, .9);
hair.position.set(0, 1.65, 0);
player.add(hair);

const aura = new THREE.Mesh(
  new THREE.TorusGeometry(.65, .035, 8, 40),
  new THREE.MeshBasicMaterial({ color: 0x9c4dff })
);
aura.rotation.x = Math.PI / 2;
aura.position.y = .08;
player.add(aura);

function soldier(x, z = 0) {
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.CapsuleGeometry(.25, .5, 3, 7), mat(0x25204b));
  b.position.y = .65;
  g.add(b);
  const h = new THREE.Mesh(new THREE.SphereGeometry(.18, 12, 8), mat(0x6d52a5, 1));
  h.position.y = 1.15;
  g.add(h);
  g.position.set(x, 0, z);
  scene.add(g);
  return g;
}

// Igris becomes a special red-armoured shadow ally after the boss is defeated.
function igrisSoldier(x, z = 0) {
  const g = new THREE.Group();
  const armour = mat(0x551d3d, .8, .3);
  const dark = mat(0x171326, .35, .35);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(.48, .72, .34), armour);
  torso.position.y = .8;
  g.add(torso);

  const helmet = new THREE.Mesh(new THREE.SphereGeometry(.25, 14, 10), armour);
  helmet.position.y = 1.35;
  g.add(helmet);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(.29, .055, .28),
    new THREE.MeshBasicMaterial({ color: 0xff4d8d }));
  visor.position.set(0, 1.36, .19);
  g.add(visor);

  const sword = new THREE.Mesh(new THREE.BoxGeometry(.09, .85, .08),
    new THREE.MeshStandardMaterial({ color: 0xc9b5ff, emissive: 0x6730ff, emissiveIntensity: 1.2 }));
  sword.position.set(.34, .85, .02);
  sword.rotation.z = -.22;
  g.add(sword);

  const legs = new THREE.Mesh(new THREE.BoxGeometry(.38, .35, .3), dark);
  legs.position.y = .25;
  g.add(legs);

  g.position.set(x, 0, z);
  scene.add(g);
  return g;
}

let allies = [player];
let enemies = [];
let gates = [];
let bullets = [];
let running = false;
let paused = false;
let level = 1;
let wave = 1;
let gems = 0;
let squad = 1;
let progress = 0;
let last = 0;
let spawn = 0;
let gateAt = 0;
let shotTimer = 0;
let bossWaveSpawned = 0;
let igrisRecruited = false;

function zombie(x, z) {
  const g = new THREE.Group();
  const skin = mat(0x557b70);
  const torso = new THREE.Mesh(new THREE.BoxGeometry(.62, .9, .38), skin);
  torso.position.y = .8;
  g.add(torso);
  const h = new THREE.Mesh(new THREE.SphereGeometry(.29, 12, 10), mat(0x9ce5ae));
  h.position.y = 1.45;
  g.add(h);
  const eye = new THREE.Mesh(new THREE.SphereGeometry(.055, 8, 8), mat(0xff275d, 2));
  eye.position.set(-.1, 1.48, .25);
  g.add(eye);
  g.position.set(x, 0, z);
  scene.add(g);
  enemies.push({ g, hp: 2, maxHp: 2, boss: false, shot: 0 });
}

function spawnIgrisBoss() {
  const g = new THREE.Group();
  const redArmour = mat(0x7b244d, .75, .28);
  const black = mat(0x171326, .35, .3);
  const bladeMat = new THREE.MeshStandardMaterial({
    color: 0xe4d7ff, emissive: 0x8d3cff, emissiveIntensity: 1.6, metalness: .65, roughness: .25
  });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.45, .65), redArmour);
  torso.position.y = 1.65;
  g.add(torso);

  const chest = new THREE.Mesh(new THREE.BoxGeometry(1.12, .24, .72), black);
  chest.position.set(0, 1.75, .03);
  g.add(chest);

  const helmet = new THREE.Mesh(new THREE.SphereGeometry(.48, 18, 14), redArmour);
  helmet.position.y = 2.65;
  g.add(helmet);

  for (const side of [-1, 1]) {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(.13, .65, 8), black);
    horn.position.set(side * .38, 3.05, -.02);
    horn.rotation.z = side * -.45;
    g.add(horn);

    const shoulder = new THREE.Mesh(new THREE.BoxGeometry(.48, .5, .55), black);
    shoulder.position.set(side * .68, 2.05, 0);
    g.add(shoulder);

    const eye = new THREE.Mesh(new THREE.SphereGeometry(.07, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xff315f }));
    eye.position.set(side * .18, 2.68, .42);
    g.add(eye);
  }

  const sword = new THREE.Mesh(new THREE.BoxGeometry(.16, 2.15, .12), bladeMat);
  sword.position.set(.92, 1.75, .12);
  sword.rotation.z = -.28;
  g.add(sword);

  const legs = new THREE.Mesh(new THREE.BoxGeometry(.8, .75, .48), black);
  legs.position.y = .55;
  g.add(legs);

  const bossAura = new THREE.Mesh(
    new THREE.TorusGeometry(1.05, .045, 8, 40),
    new THREE.MeshBasicMaterial({ color: 0xff3f8c })
  );
  bossAura.rotation.x = Math.PI / 2;
  bossAura.position.y = .08;
  g.add(bossAura);

  g.position.set(0, 0, -25);
  scene.add(g);
  enemies.push({ g, hp: 35, maxHp: 35, boss: true, shot: 0 });
  document.querySelector('#message').textContent = 'BOSS DUNGEON: IGRIS MUNCUL!';
}

function gate(z, label, good) {
  const g = new THREE.Group();
  const m = mat(good ? 0x4bdbb0 : 0xff4e91, 1.5);
  const a = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.8, .15), m);
  a.position.y = 1.4;
  g.add(a);
  const inner = new THREE.Mesh(new THREE.BoxGeometry(2.25, 2.55, .2), mat(0x11142b));
  inner.position.set(0, 1.4, .04);
  g.add(inner);
  g.position.set(label === '×2' ? 2.7 : -2.7, 0, z);
  scene.add(g);
  gates.push({ g, label, good, z, used: false });
}

function updateHUD() {
  document.querySelector('#level').textContent = level;
  document.querySelector('#gems').textContent = gems;
  document.querySelector('#squad').textContent = squad;
  document.querySelector('#wave').textContent = wave;
}

function addAlly() {
  if (squad >= 18) return;
  squad++;
  const x = ((squad - 1) % 5 - 2) * .55;
  allies.push(soldier(x, .4 + Math.floor((squad - 1) / 5) * .55));
  updateHUD();
}

function recruitIgris() {
  if (igrisRecruited) return;
  igrisRecruited = true;

  if (squad < 18) {
    squad++;
    const x = ((squad - 1) % 5 - 2) * .55;
    const z = .4 + Math.floor((squad - 1) / 5) * .55;
    allies.push(igrisSoldier(x, z));
  } else {
    // Replace the last regular shadow so Igris can still join the squad.
    const old = allies.pop();
    if (old && old !== player) scene.remove(old);
    const x = ((squad - 1) % 5 - 2) * .55;
    const z = .4 + Math.floor((squad - 1) / 5) * .55;
    allies.push(igrisSoldier(x, z));
  }

  gems += 30;
  updateHUD();
  document.querySelector('#message').textContent = 'IGRIS DIREKRUT! +30 SHADOW COIN';
}

function reset() {
  for (const a of allies.slice(1)) scene.remove(a);
  allies = [player];

  for (const e of enemies) scene.remove(e.g);
  enemies = [];

  for (const g of gates) scene.remove(g.g);
  gates = [];

  for (const b of bullets) scene.remove(b.m);
  bullets = [];

  squad = 1;
  progress = 0;
  spawn = 0;
  gateAt = 0;
  shotTimer = 0;
  bossWaveSpawned = 0;
  igrisRecruited = false;
  player.position.set(0, 0, 2);
  updateHUD();
}

function start() {
  reset();
  running = true;
  paused = false;
  document.querySelector('#overlay').classList.add('hide');
  document.querySelector('#message').textContent = 'Seret kiri / kanan • Auto attack aktif';
}

document.querySelector('#start').onclick = start;
document.querySelector('#pause').onclick = () => {
  if (!running) return;
  paused = !paused;
  document.querySelector('#pause').textContent = paused ? '▶' : 'Ⅱ';
  document.querySelector('#message').textContent = paused
    ? 'PAUSED'
    : 'Seret kiri / kanan untuk bergerak';
};

let targetX = 0;
let down = false;
let lastX = 0;

renderer.domElement.addEventListener('pointerdown', e => {
  down = true;
  lastX = e.clientX;
});
renderer.domElement.addEventListener('pointermove', e => {
  if (down) {
    targetX = THREE.MathUtils.clamp(
      targetX + (e.clientX - lastX) / innerWidth * 12,
      -4.8,
      4.8
    );
    lastX = e.clientX;
  }
});
addEventListener('pointerup', () => down = false);
addEventListener('pointercancel', () => down = false);


function shoot() {
  if (enemies.length === 0) return;

  const target = enemies[0];

  // Setiap Shadow Squad akan menembak
  for (let i = 0; i < allies.length; i++) {
    const shooter = allies[i];

    const startPoint = new THREE.Vector3(
      shooter.position.x,
      shooter === player ? 0.9 : 0.85,
      shooter.position.z - 0.2
    );

    const end = target.g.position.clone().add(
      new THREE.Vector3(0, target.boss ? 1.7 : 1, 0)
    );

    const d = end.sub(startPoint);

    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.09, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0x9d5cff })
    );

    mesh.position.copy(startPoint);
    scene.add(mesh);

    bullets.push({
      m: mesh,
      d: d.normalize(),
      life: 0,
      target: target
    });
  }
}

function loop(t) {
  requestAnimationFrame(loop);
  const dt = Math.min((t - last) / 1000, .04);
  last = t;

  if (running && !paused) {
    progress += dt * 7;
    player.position.x = THREE.MathUtils.lerp(player.position.x, targetX, .12);
    player.position.z = 2 + Math.sin(t * .004) * .08;
    camera.position.x = THREE.MathUtils.lerp(camera.position.x, player.position.x * .25, .04);
    camera.lookAt(player.position.x * .2, .5, -5);

    for (let a = 1; a < allies.length; a++) {
      const row = Math.floor((a - 1) / 5);
      const col = (a - 1) % 5 - 2;
      allies[a].position.x = THREE.MathUtils.lerp(
        allies[a].position.x, player.position.x + col * .65, .1
      );
      allies[a].position.z = THREE.MathUtils.lerp(
        allies[a].position.z, player.position.z + 1 + row * .65, .1
      );
    }

    shotTimer += dt;
    if (shotTimer > .55) {
      shotTimer = 0;
      shoot();
    }

    for (const b of bullets) {
      b.m.position.addScaledVector(b.d, dt * 17);
      b.life += dt;
      if (
        b.target &&
        b.target.g.parent &&
        b.m.position.distanceTo(
          b.target.g.position.clone().add(new THREE.Vector3(0, b.target.boss ? 1.7 : 1, 0))
        ) < (b.target.boss ? 1.1 : .65)
      ) {
        b.target.hp--;
        if (b.target.hp <= 0) {
          scene.remove(b.target.g);
          enemies = enemies.filter(x => x !== b.target);
          if (b.target.boss) {
            recruitIgris();
          } else {
            gems += 5;
            updateHUD();
          }
        }
        b.life = 3;
      }
    }

    bullets = bullets.filter(b => {
      if (b.life > 2) {
        scene.remove(b.m);
        return false;
      }
      return true;
    });

    for (const e of enemies) {
      e.g.position.z += dt * (e.boss ? 1.05 : 1.8);
      if (e.g.position.z > player.position.z + 1) {
        scene.remove(e.g);
        e.hp = 0;
        if (e.boss) {
          document.querySelector('#message').textContent = 'IGRIS MELEPASI ANDA! Cuba lagi.';
        }
      }
    }
    enemies = enemies.filter(e => e.hp > 0);

    spawn += dt;
    if (spawn > 2.3 && enemies.length < 7 && !enemies.some(e => e.boss)) {
      spawn = 0;
      zombie((Math.random() - .5) * 8, -23 - Math.random() * 5);
    }

    // Igris appears on Wave 5, 10, 15 and so on.
    if (wave % 5 === 0 && bossWaveSpawned !== wave && !enemies.some(e => e.boss)) {
      bossWaveSpawned = wave;
      spawnIgrisBoss();
    }

    gateAt += dt;
    if (gateAt > 5.5 && gates.length === 0 && !enemies.some(e => e.boss)) {
      gateAt = 0;
      gate(-13, '+3', true);
      gate(-13, '×2', true);
    }

    for (const q of gates) {
      q.g.position.z += dt * 5;
      if (
        !q.used &&
        q.g.position.z > player.position.z - 1 &&
        q.g.position.z < player.position.z + 1 &&
        Math.abs(q.g.position.x - player.position.x) < 2
      ) {
        q.used = true;
        if (q.label === '+3') {
          addAlly();
          addAlly();
          addAlly();
        } else {
          const count = Math.min(squad, 8);
          for (let i = 0; i < count; i++) addAlly();
        }
        gems += 3;
        updateHUD();
      }
    }

    gates = gates.filter(q => {
      if (q.g.position.z > 7) {
        scene.remove(q.g);
        return false;
      }
      return true;
    });

    if (progress > 35) {
      progress = 0;
      wave++;
      level++;
      gems += 20;
      updateHUD();
      document.querySelector('#message').textContent =
        wave % 5 === 0
          ? 'WAVE ' + wave + ' • BOSS DUNGEON!'
          : 'WAVE CLEAR! +20 SHADOW COIN';
      setTimeout(() => {
        if (running && !paused && !enemies.some(e => e.boss)) {
          document.querySelector('#message').textContent = 'Seret kiri / kanan • Auto attack aktif';
        }
      }, 1200);
    }
  }

  renderer.render(scene, camera);
}

requestAnimationFrame(loop);

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
