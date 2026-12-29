
import * as THREE from 'three';

const host = document.querySelector('#game');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x09091c);
scene.fog = new THREE.Fog(0x09091c, 22, 75);

const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, .1, 120);
camera.position.set(0, 8, 12);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
host.prepend(renderer.domElement);

scene.add(new THREE.HemisphereLight(0x9f9aff, 0x171027, 2));

const key = new THREE.DirectionalLight(0xc9a4ff, 3);
key.position.set(-4, 10, 5);
key.castShadow = true;
scene.add(key);

const purpleLight = new THREE.PointLight(0x783cff, 35, 30);
purpleLight.position.set(0, 5, -13);
scene.add(purpleLight);

const mat = (c, em = 0) => new THREE.MeshStandardMaterial({
  color: c,
  emissive: c,
  emissiveIntensity: em,
  roughness: .45
});

// DUNGEON ROAD
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(13, 100),
  mat(0x10152b)
);
floor.rotation.x = -Math.PI / 2;
floor.position.z = -35;
floor.receiveShadow = true;
scene.add(floor);

for (let x of [-6.4, 6.4]) {
  const rail = new THREE.Mesh(
    new THREE.BoxGeometry(.16, .5, 100),
    mat(0x7136c9, 1)
  );
  rail.position.set(x, .25, -35);
  scene.add(rail);
}

for (let z = 3; z > -85; z -= 6) {
  const line = new THREE.Mesh(
    new THREE.BoxGeometry(.08, .02, 2.2),
    mat(0x8c42ff, 1)
  );
  line.position.set(0, .02, z);
  scene.add(line);
}

// PLAYER
const player = new THREE.Group();
scene.add(player);

const body = new THREE.Mesh(
  new THREE.CapsuleGeometry(.34, .7, 4, 8),
  mat(0x171a32)
);
body.position.y = .85;
body.castShadow = true;
player.add(body);

const head = new THREE.Mesh(
  new THREE.SphereGeometry(.25, 16, 12),
  mat(0xe6c4ff)
);
head.position.y = 1.48;
player.add(head);

const hair = new THREE.Mesh(
  new THREE.SphereGeometry(.27, 12, 8),
  mat(0x11101e)
);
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

// SHADOW SOLDIERS
function soldier(x, z = 0) {
  const g = new THREE.Group();

  const b = new THREE.Mesh(
    new THREE.CapsuleGeometry(.25, .5, 3, 7),
    mat(0x25204b)
  );
  b.position.y = .65;
  g.add(b);

  const h = new THREE.Mesh(
    new THREE.SphereGeometry(.18, 12, 8),
    mat(0x9c52ff, 2)
  );
  h.position.y = 1.15;
  g.add(h);

  g.position.set(x, 0, z);
  scene.add(g);
  return g;
}

let allies = [player];
let enemies = [];
let gates = [];
let bullets = [];
let effects = [];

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
let bossSpawned = false;

// MONSTER HP BAR
function createHPBar() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 48;

  const ctx = canvas.getContext('2d');

  function draw(percent, boss) {
    ctx.clearRect(0, 0, 256, 48);

    ctx.fillStyle = '#161020';
    ctx.fillRect(0, 5, 256, 32);

    ctx.strokeStyle = boss ? '#ff4d9d' : '#9b55ff';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 7, 252, 28);

    ctx.fillStyle = boss ? '#ff347e' : '#a855ff';
    ctx.fillRect(5, 10, 246 * percent, 22);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 17px Arial';
    ctx.textAlign = 'center';
    ctx.fillText(boss ? 'BOSS' : 'MONSTER', 128, 46);

    texture.needsUpdate = true;
  }

  const texture = new THREE.CanvasTexture(canvas);
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      depthTest: false
    })
  );

  sprite.scale.set(1.7, .35, 1);
  draw(1, false);

  return {
    sprite,
    draw
  };
}

// MONSTER
function zombie(x, z, boss = false) {
  const g = new THREE.Group();

  const skin = mat(
    boss ? 0x24123f : 0x33234f,
    boss ? .5 : .2
  );

  const torso = new THREE.Mesh(
    new THREE.BoxGeometry(
      boss ? 1.1 : .62,
      boss ? 1.5 : .9,
      boss ? .7 : .38
    ),
    skin
  );

  torso.position.y = boss ? 1.2 : .8;
  g.add(torso);

  const h = new THREE.Mesh(
    new THREE.SphereGeometry(boss ? .48 : .29, 16, 12),
    mat(0x180e28)
  );

  h.position.y = boss ? 2.25 : 1.45;
  g.add(h);

  const eyeMat = mat(0xff225f, 3);

  for (let side of [-1, 1]) {
    const eye = new THREE.Mesh(
      new THREE.SphereGeometry(boss ? .09 : .055, 8, 8),
      eyeMat
    );
    eye.position.set(
      side * .12,
      boss ? 2.3 : 1.48,
      boss ? .4 : .25
    );
    g.add(eye);
  }

  // Purple monster aura
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(boss ? 1 : .48, .035, 8, 24),
    new THREE.MeshBasicMaterial({ color: 0x9b35ff })
  );

  ring.rotation.x = Math.PI / 2;
  ring.position.y = .08;
  g.add(ring);

  g.position.set(x, 0, z);
  scene.add(g);

  const hpBar = createHPBar();
  hpBar.sprite.position.set(0, boss ? 3.1 : 2.05, 0);
  g.add(hpBar.sprite);

  enemies.push({
    g,
    hp: boss ? 30 : 3,
    maxHp: boss ? 30 : 3,
    boss,
    hpBar,
    speed: boss ? .8 : 1.8,
    shot: 0
  });
}

// GATES
function gate(z, label, good) {
  const g = new THREE.Group();

  const m = mat(good ? 0x4bdbb0 : 0xff4e91, 1.5);

  const a = new THREE.Mesh(
    new THREE.BoxGeometry(2.5, 2.8, .15),
    m
  );
  a.position.y = 1.4;
  g.add(a);

  const inner = new THREE.Mesh(
    new THREE.BoxGeometry(2.25, 2.55, .2),
    mat(0x11142b)
  );

  inner.position.set(0, 1.4, .04);
  g.add(inner);

  g.position.set(label === '×2' ? 2.7 : -2.7, 0, z);
  scene.add(g);

  gates.push({ g, label, good, z, used: false });
}

// HUD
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
  allies.push(
    soldier(x, .4 + Math.floor((squad - 1) / 5) * .55)
  );

  updateHUD();
}

// PARTICLE EFFECT
function explosion(position, color = 0xa855ff) {
  for (let i = 0; i < 9; i++) {
    const p = new THREE.Mesh(
      new THREE.SphereGeometry(.07, 6, 6),
      new THREE.MeshBasicMaterial({ color })
    );

    p.position.copy(position);

    const velocity = new THREE.Vector3(
      (Math.random() - .5) * 5,
      Math.random() * 4,
      (Math.random() - .5) * 5
    );

    scene.add(p);
    effects.push({ mesh: p, velocity, life: .6 });
  }
}

function damageMonster(enemy, damage = 1) {
  if (!enemy || !enemy.g.parent) return;

  enemy.hp -= damage;

  enemy.hpBar.draw(
    Math.max(0, enemy.hp / enemy.maxHp),
    enemy.boss
  );

  explosion(
    enemy.g.position.clone().add(new THREE.Vector3(0, 1, 0)),
    enemy.boss ? 0xff347e : 0xb45aff
  );

  if (enemy.hp <= 0) {
    explosion(
      enemy.g.position.clone().add(new THREE.Vector3(0, 1, 0)),
      0x9c4dff
    );

    scene.remove(enemy.g);
    enemies = enemies.filter(e => e !== enemy);

    gems += enemy.boss ? 50 : 5;
    updateHUD();

    if (enemy.boss) {
      document.querySelector('#message').textContent =
        'BOSS DEFEATED! +50 SHADOW COIN';
    }
  }
}

// RESET
function reset() {
  for (const a of allies.slice(1)) scene.remove(a);

  allies = [player];

  for (const e of enemies) scene.remove(e.g);
  enemies = [];

  for (const g of gates) scene.remove(g.g);
  gates = [];

  for (const b of bullets) scene.remove(b.m);
  bullets = [];

  for (const p of effects) scene.remove(p.mesh);
  effects = [];

  squad = 1;
  progress = 0;
  spawn = 0;
  gateAt = 0;
  shotTimer = 0;
  bossSpawned = false;

  targetX = 0;
  player.position.set(0, 0, 2);

  updateHUD();
}

// START
function start() {
  reset();

  running = true;
  paused = false;

  document.querySelector('#overlay').classList.add('hide');
  document.querySelector('#message').textContent =
    'Seret kiri / kanan • Auto attack aktif';
}

document.querySelector('#start').onclick = start;

document.querySelector('#pause').onclick = () => {
  if (!running) return;

  paused = !paused;

  document.querySelector('#pause').textContent =
    paused ? '▶' : 'Ⅱ';

  document.querySelector('#message').textContent =
    paused ? 'PAUSED' : 'Seret kiri / kanan untuk bergerak';
};

// TOUCH CONTROL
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

// SHOOTING
function shoot() {
  if (enemies.length === 0) return;

  const enemy = enemies[0];

  const start = new THREE.Vector3(
    player.position.x,
    .9,
    player.position.z - .2
  );

  const end = enemy.g.position.clone().add(
    new THREE.Vector3(0, 1, 0)
  );

  const direction = end.clone().sub(start);

  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(.11, 10, 10),
    new THREE.MeshBasicMaterial({
      color: 0xc16aff
    })
  );

  mesh.position.copy(start);
  scene.add(mesh);

  bullets.push({
    m: mesh,
    d: direction.normalize(),
    life: 0,
    target: enemy
  });
}

// MAIN GAME LOOP
function loop(t) {
  requestAnimationFrame(loop);

  const dt = Math.min((t - last) / 1000, .04);
  last = t;

  if (running && !paused) {
    progress += dt * 7;

    player.position.x = THREE.MathUtils.lerp(
      player.position.x,
      targetX,
      .12
    );

    player.position.z = 2 + Math.sin(t * .004) * .08;
    aura.rotation.z += dt * 2;

    camera.position.x = THREE.MathUtils.lerp(
      camera.position.x,
      player.position.x * .25,
      .04
    );

    camera.lookAt(player.position.x * .2, .5, -5);

    // SHADOW SQUAD FOLLOW
    for (let a = 1; a < allies.length; a++) {
      const row = Math.floor((a - 1) / 5);
      const col = (a - 1) % 5 - 2;

      allies[a].position.x = THREE.MathUtils.lerp(
        allies[a].position.x,
        player.position.x + col * .65,
        .1
      );

      allies[a].position.z = THREE.MathUtils.lerp(
        allies[a].position.z,
        player.position.z + 1 + row * .65,
        .1
      );
    }

    // AUTO ATTACK
    shotTimer += dt;

    if (shotTimer > .55) {
      shotTimer = 0;
      shoot();
    }

    // BULLET MOVEMENT
    for (const b of bullets) {
      b.m.position.addScaledVector(b.d, dt * 17);
      b.life += dt;

      if (
        b.target &&
        b.target.g.parent &&
        b.m.position.distanceTo(
          b.target.g.position.clone().add(
            new THREE.Vector3(0, 1, 0)
          )
        ) < .65
      ) {
        damageMonster(b.target, 1);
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

    // MONSTER MOVEMENT
    for (const e of enemies) {
      e.g.position.z += dt * e.speed;
      e.g.rotation.y = Math.sin(t * .003) * .12;

      if (e.g.position.z > player.position.z + 1) {
        scene.remove(e.g);
        e.hp = 0;
      }
    }

    enemies = enemies.filter(e => e.hp > 0);

    // MONSTER SPAWNING
    spawn += dt;

    if (spawn > 2.3 && enemies.length < 7) {
      spawn = 0;

      zombie(
        (Math.random() - .5) * 8,
        -23 - Math.random() * 5
      );
    }

    // BOSS EVERY THIRD WAVE
    if (wave % 3 === 0 && !bossSpawned) {
      bossSpawned = true;

      zombie(0, -28, true);

      document.querySelector('#message').textContent =
        'WARNING! DUNGEON BOSS APPROACHING!';
    }

    // GATES
    gateAt += dt;

    if (gateAt > 5.5 && gates.length === 0) {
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
          const amount = Math.min(squad, 8);
          for (let i = 0; i < amount; i++) addAlly();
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

    // PARTICLE ANIMATION
    effects = effects.filter(p => {
      p.life -= dt;

      p.mesh.position.addScaledVector(
        p.velocity,
        dt
      );

      p.velocity.y -= dt * 5;

      if (p.life <= 0) {
        scene.remove(p.mesh);
        return false;
      }

      return true;
    });

    // WAVE CLEAR
    if (progress > 35 && enemies.length === 0) {
      progress = 0;
      wave++;
      level++;
      gems += 20;
      bossSpawned = false;

      updateHUD();

      document.querySelector('#message').textContent =
        'WAVE CLEAR! +20 SHADOW COIN';

      setTimeout(() => {
        if (running && !paused) {
          document.querySelector('#message').textContent =
            'Seret kiri / kanan • Auto attack aktif';
        }
      }, 1200);
    }
  }

  renderer.render(scene, camera);
}

updateHUD();
requestAnimationFrame(loop);

// RESPONSIVE
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();

  renderer.setSize(innerWidth, innerHeight);
});
