(function() {

let speedFactor = 1;
document.addEventListener('pb:speed', (e) => { speedFactor = e.detail; });


let audioCtx = null;
function getAudio() {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    return audioCtx;
}

function playTone(freq, duration, type, volume) {
    try {
        const ctx = getAudio();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.type = type || 'square';
        osc.frequency.setValueAtTime(freq, ctx.currentTime);
        const vol = volume || 0.15;
        gain.gain.setValueAtTime(vol, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
        osc.start(ctx.currentTime);
        osc.stop(ctx.currentTime + duration);
    } catch(e) {}
}

function playHit() { playTone(180, 0.12, 'square', 0.2); }
function playKick() { playTone(100, 0.18, 'sawtooth', 0.25); }
function playBlock() { playTone(400, 0.08, 'square', 0.12); }
function playKO() {
    playTone(300, 0.1, 'sine', 0.2);
    setTimeout(() => playTone(200, 0.15, 'sine', 0.2), 100);
    setTimeout(() => playTone(120, 0.3, 'sawtooth', 0.25), 250);
}
function playBell() {
    const ctx = getAudio();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = 'sine';
    osc.frequency.setValueAtTime(600, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(300, ctx.currentTime + 0.8);
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1.0);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 1.0);
}


const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0a0a1a);
scene.fog = new THREE.Fog(0x0a0a1a, 15, 30);

const stage = document.getElementById('game-stage');
const camera = new THREE.PerspectiveCamera(50, stage.clientWidth / stage.clientHeight, 0.1, 50);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(stage.clientWidth, stage.clientHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.2;
stage.appendChild(renderer.domElement);

new ResizeObserver(() => {
    camera.aspect = stage.clientWidth / stage.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(stage.clientWidth, stage.clientHeight);
}).observe(stage);


const ambient = new THREE.AmbientLight(0x334466, 0.4);
scene.add(ambient);

const mainLight = new THREE.DirectionalLight(0xffeedd, 1.0);
mainLight.position.set(5, 10, 5);
mainLight.castShadow = true;
mainLight.shadow.mapSize.width = 1024;
mainLight.shadow.mapSize.height = 1024;
mainLight.shadow.camera.near = 0.1;
mainLight.shadow.camera.far = 25;
mainLight.shadow.camera.left = -10;
mainLight.shadow.camera.right = 10;
mainLight.shadow.camera.top = 10;
mainLight.shadow.camera.bottom = -10;
scene.add(mainLight);

const fillLight = new THREE.DirectionalLight(0x4444ff, 0.3);
fillLight.position.set(-5, 5, -5);
scene.add(fillLight);

const rimLight = new THREE.DirectionalLight(0xff8844, 0.3);
rimLight.position.set(0, -2, -8);
scene.add(rimLight);

const arenaLight = new THREE.PointLight(0xff4422, 0.5, 15);
arenaLight.position.set(0, 6, 0);
scene.add(arenaLight);


const floorGeom = new THREE.PlaneGeometry(30, 30);
const floorMat = new THREE.MeshStandardMaterial({
    color: 0x12122a,
    roughness: 0.8,
    metalness: 0.1,
});
const floor = new THREE.Mesh(floorGeom, floorMat);
floor.rotation.x = -Math.PI / 2;
floor.position.y = -0.1;
floor.receiveShadow = true;
scene.add(floor);

const gridHelper = new THREE.GridHelper(30, 30, 0x333366, 0x222244);
gridHelper.position.y = -0.05;
scene.add(gridHelper);


const RING_SIZE = 5.6;
const RING_HALF = RING_SIZE / 2;
const POST_HEIGHT = 2.2;
const POST_RADIUS = 0.07;
const ROPE_LEVELS = [0.5, 1.0, 1.5];
const CORNERS = [
    [-RING_HALF, -RING_HALF],
    [-RING_HALF, RING_HALF],
    [RING_HALF, -RING_HALF],
    [RING_HALF, RING_HALF]
];


const canvasGeom = new THREE.BoxGeometry(RING_SIZE, 0.15, RING_SIZE);
const canvasMat = new THREE.MeshStandardMaterial({
    color: 0x8B6B4A,
    roughness: 0.7,
    metalness: 0.1,
});
const ringCanvas = new THREE.Mesh(canvasGeom, canvasMat);
ringCanvas.position.y = 0.05;
ringCanvas.receiveShadow = true;
ringCanvas.castShadow = true;
scene.add(ringCanvas);


const borderMat = new THREE.MeshStandardMaterial({ color: 0x6a4f35, roughness: 0.8 });
for (let i = 0; i < 4; i++) {
    const border = new THREE.Mesh(new THREE.BoxGeometry(RING_SIZE + 0.3, 0.1, 0.15), borderMat);
    border.position.set(0, 0.1, (i < 2 ? -1 : 1) * (RING_HALF + 0.15));
    if (i >= 2) border.rotation.y = Math.PI / 2;
    if (i === 1 || i === 3) border.position.set((i === 1 ? -1 : 1) * (RING_HALF + 0.15), 0.1, 0);
    scene.add(border);
}


const postMat = new THREE.MeshStandardMaterial({ color: 0xccccdd, roughness: 0.3, metalness: 0.3 });
const cornerPadMat = new THREE.MeshStandardMaterial({ color: 0xcc3333, roughness: 0.5 });
CORNERS.forEach(([x, z]) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(POST_RADIUS, POST_RADIUS * 1.2, POST_HEIGHT, 8), postMat);
    post.position.set(x, POST_HEIGHT / 2, z);
    post.castShadow = true;
    scene.add(post);
    
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.25, 8), cornerPadMat);
    pad.position.set(x, POST_HEIGHT - 0.15, z);
    scene.add(pad);
});


const ropeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 });
ROPE_LEVELS.forEach(h => {
    for (let i = 0; i < 4; i++) {
        const [x1, z1] = CORNERS[i];
        const [x2, z2] = CORNERS[(i + 1) % 4];
        const mid = new THREE.Vector3((x1 + x2) / 2, h, (z1 + z2) / 2);
        const curve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(x1, h, z1),
            new THREE.Vector3(mid.x + (x2 - x1) * 0.02, h + 0.03, mid.z + (z2 - z1) * 0.02),
            new THREE.Vector3(x2, h, z2)
        ]);
        const tube = new THREE.TubeGeometry(curve, 12, 0.035, 4, false);
        const rope = new THREE.Mesh(tube, ropeMat);
        scene.add(rope);
    }
});


const MAX_PARTICLES = 300;
const particlePosArr = new Float32Array(MAX_PARTICLES * 3);
const particleColArr = new Float32Array(MAX_PARTICLES * 3);
const particleData = [];
for (let i = 0; i < MAX_PARTICLES; i++) {
    particleData.push({ life: 0, maxLife: 0, vx: 0, vy: 0, vz: 0, active: false });
}
const particleGeom = new THREE.BufferGeometry();
particleGeom.setAttribute('position', new THREE.BufferAttribute(particlePosArr, 3));
particleGeom.setAttribute('color', new THREE.BufferAttribute(particleColArr, 3));
const particleMat = new THREE.PointsMaterial({
    size: 0.06,
    vertexColors: true,
    transparent: true,
    opacity: 1,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
});
const particleSystem = new THREE.Points(particleGeom, particleMat);
scene.add(particleSystem);

function emitParticles(px, py, pz, color, count) {
    count = Math.min(count || 15, 50);
    let idx = 0;
    const hex = new THREE.Color(color);
    for (let i = 0; i < MAX_PARTICLES && count > 0; i++) {
        if (!particleData[i].active) {
            const p = particleData[i];
            p.active = true;
            p.life = 0;
            p.maxLife = 0.4 + Math.random() * 0.6;
            const speed = 1.5 + Math.random() * 3;
            const theta = Math.random() * Math.PI * 2;
            const phi = Math.random() * Math.PI;
            p.vx = Math.sin(phi) * Math.cos(theta) * speed;
            p.vy = Math.sin(phi) * Math.sin(theta) * speed * 0.5 + 1;
            p.vz = Math.cos(phi) * speed;
            const ci = i * 3;
            particlePosArr[ci] = px + (Math.random() - 0.5) * 0.1;
            particlePosArr[ci + 1] = py + (Math.random() - 0.5) * 0.1;
            particlePosArr[ci + 2] = pz + (Math.random() - 0.5) * 0.1;
            particleColArr[ci] = hex.r;
            particleColArr[ci + 1] = hex.g;
            particleColArr[ci + 2] = hex.b;
            count--;
            idx++;
        }
    }
}

function updateParticles(dt) {
    let needsUpdate = false;
    for (let i = 0; i < MAX_PARTICLES; i++) {
        const p = particleData[i];
        if (!p.active) continue;
        p.life += dt;
        if (p.life >= p.maxLife) {
            p.active = false;
            needsUpdate = true;
            continue;
        }
        const ci = i * 3;
        particlePosArr[ci] += p.vx * dt;
        particlePosArr[ci + 1] += p.vy * dt;
        particlePosArr[ci + 2] += p.vz * dt;
        p.vy -= 5 * dt;
        needsUpdate = true;
    }
    if (needsUpdate) {
        particleGeom.attributes.position.needsUpdate = true;
        particleGeom.attributes.color.needsUpdate = true;
    }
}


function createBoxer(color, facing) {
    const group = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({
        color: color,
        roughness: 0.4,
        metalness: 0.1,
    });
    const skinMat = new THREE.MeshStandardMaterial({
        color: 0xddbb99,
        roughness: 0.5,
    });
    const shortsMat = new THREE.MeshStandardMaterial({
        color: color === 0xcc2222 ? 0x881111 : 0x112288,
        roughness: 0.6,
    });
    const gloveMat = new THREE.MeshStandardMaterial({
        color: 0xcc3333,
        roughness: 0.6,
    });
    const bootMat = new THREE.MeshStandardMaterial({
        color: 0x222222,
        roughness: 0.7,
    });

    
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.28, 0.55, 10), bodyMat);
    torso.position.y = 0.75;
    torso.castShadow = true;
    group.add(torso);

    
    const shorts = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.22, 0.2, 10), shortsMat);
    shorts.position.y = 0.48;
    group.add(shorts);

    
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 10), skinMat);
    head.position.y = 1.08;
    head.castShadow = true;
    group.add(head);

    
    const bandMat = new THREE.MeshStandardMaterial({ color: color, roughness: 0.3 });
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.035, 6, 12), bandMat);
    band.position.y = 1.12;
    band.rotation.x = Math.PI / 2;
    group.add(band);

    
    const leftArmPivot = new THREE.Group();
    leftArmPivot.position.set(-0.35, 0.95, 0);
    group.add(leftArmPivot);
    const rightArmPivot = new THREE.Group();
    rightArmPivot.position.set(0.35, 0.95, 0);
    group.add(rightArmPivot);

    
    const upperArmGeom = new THREE.CylinderGeometry(0.08, 0.07, 0.3, 6);
    const upperArmMat = new THREE.MeshStandardMaterial({ color: color, roughness: 0.4 });
    const leftUpper = new THREE.Mesh(upperArmGeom, upperArmMat);
    leftUpper.rotation.x = Math.PI / 2;
    leftUpper.position.set(0, 0, -0.15);
    leftArmPivot.add(leftUpper);
    const rightUpper = new THREE.Mesh(upperArmGeom, upperArmMat);
    rightUpper.rotation.x = Math.PI / 2;
    rightUpper.position.set(0, 0, -0.15);
    rightArmPivot.add(rightUpper);

    
    const foreGeom = new THREE.CylinderGeometry(0.07, 0.06, 0.25, 6);
    const leftFore = new THREE.Mesh(foreGeom, skinMat);
    leftFore.rotation.x = Math.PI / 2;
    leftFore.position.set(0, 0, -0.4);
    leftArmPivot.add(leftFore);
    const rightFore = new THREE.Mesh(foreGeom, skinMat);
    rightFore.rotation.x = Math.PI / 2;
    rightFore.position.set(0, 0, -0.4);
    rightArmPivot.add(rightFore);

    
    const gloveGeom = new THREE.SphereGeometry(0.085, 6, 6);
    const leftGlove = new THREE.Mesh(gloveGeom, gloveMat);
    leftGlove.position.set(0, 0, -0.55);
    leftArmPivot.add(leftGlove);
    const rightGlove = new THREE.Mesh(gloveGeom, gloveMat);
    rightGlove.position.set(0, 0, -0.55);
    rightArmPivot.add(rightGlove);

    
    const legGeom = new THREE.CylinderGeometry(0.1, 0.08, 0.35, 6);
    const leftLeg = new THREE.Mesh(legGeom, shortsMat);
    leftLeg.position.set(-0.14, 0.3, 0);
    group.add(leftLeg);
    const rightLeg = new THREE.Mesh(legGeom, shortsMat);
    rightLeg.position.set(0.14, 0.3, 0);
    group.add(rightLeg);

    
    const lowLegGeom = new THREE.CylinderGeometry(0.08, 0.06, 0.3, 6);
    const leftLow = new THREE.Mesh(lowLegGeom, skinMat);
    leftLow.position.set(-0.14, 0.08, 0);
    group.add(leftLow);
    const rightLow = new THREE.Mesh(lowLegGeom, skinMat);
    rightLow.position.set(0.14, 0.08, 0);
    group.add(rightLow);

    
    const bootGeom = new THREE.CylinderGeometry(0.08, 0.07, 0.08, 6);
    const leftBoot = new THREE.Mesh(bootGeom, bootMat);
    leftBoot.position.set(-0.14, -0.07, 0.04);
    group.add(leftBoot);
    const rightBoot = new THREE.Mesh(bootGeom, bootMat);
    rightBoot.position.set(0.14, -0.07, 0.04);
    group.add(rightBoot);

    
    const beltMat = new THREE.MeshStandardMaterial({ color: 0x444444, roughness: 0.5 });
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.03, 6, 12), beltMat);
    belt.position.y = 0.58;
    belt.rotation.x = Math.PI / 2;
    group.add(belt);

    
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0xffffff });
    const pupilMat = new THREE.MeshStandardMaterial({ color: 0x222222 });
    const eyePos = 0.065;
    [-1, 1].forEach(side => {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 6), eyeMat);
        eye.position.set(side * eyePos, 1.12, 0.17);
        group.add(eye);
        const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.02, 6, 6), pupilMat);
        pupil.position.set(side * eyePos, 1.12, 0.21);
        group.add(pupil);
    });
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.015, 0.02), new THREE.MeshStandardMaterial({ color: 0x885555 }));
    mouth.position.set(0, 1.04, 0.17);
    group.add(mouth);

    
    const browMat = new THREE.MeshStandardMaterial({ color: color });
    [-1, 1].forEach(side => {
        const brow = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.015, 0.02), browMat);
        brow.position.set(side * eyePos, 1.18, 0.18);
        group.add(brow);
    });

    const state = {
        health: 100,
        maxHealth: 100,
        punching: false,
        punchTimer: 0,
        hasHitPunch: false,
        kicking: false,
        kickTimer: 0,
        hasHitKick: false,
        blocking: false,
        staggerTimer: 0,
        staggerDir: new THREE.Vector3(),
        hitFlash: 0,
        animTime: 0,
        walkBob: 0,
        comboTimer: 0,
        combos: 0,
        hitsLanded: 0,
    };

    const parts = {
        torso, head, leftArmPivot, rightArmPivot, leftLeg, rightLeg,
        leftUpper, rightUpper, leftFore, rightFore, leftGlove, rightGlove,
        leftLow, rightLow, leftBoot, rightBoot,
    };

    if (facing < 0) group.rotation.y = Math.PI;

    return { group, parts, state };
}


const player = createBoxer(0xcc2222, 1);
player.group.position.set(0, 0, -1.8);
scene.add(player.group);

const ai = createBoxer(0x2244cc, -1);
ai.group.position.set(0, 0, 1.8);
scene.add(ai.group);


const cameraTarget = new THREE.Vector3(0, 1, 0);
const cameraOffset = new THREE.Vector3(0, 2.2, 4.2);


let gameState = 'title'; 
let roundTimer = 60;
let roundActive = false;
let shakeAmount = 0;
let gameTime = 0;
let lastTime = 0;
let hitCooldown = 0;
let winner = '';


const keys = {};
document.addEventListener('keydown', e => {
    keys[e.code] = true;
    if (e.code === 'Space') e.preventDefault();
});
document.addEventListener('keyup', e => {
    keys[e.code] = false;
});


const titleScreen = document.getElementById('title-screen');
const hud = document.getElementById('hud');
const gameoverScreen = document.getElementById('gameover-screen');
const playerHealthFill = document.getElementById('player-health-fill');
const aiHealthFill = document.getElementById('ai-health-fill');
const playerHealthText = document.getElementById('player-health-text');
const aiHealthText = document.getElementById('ai-health-text');
const timerValue = document.getElementById('timer-value');
const timerRound = document.getElementById('timer-round');
const resultText = document.getElementById('result-text');
const statsText = document.getElementById('stats-text');
const comboDisplay = document.getElementById('combo-display');
const btnStart = document.getElementById('btn-start');
const btnRestart = document.getElementById('btn-restart');


let aiTimer = 0;
let aiAction = 'idle';
let aiActionTimer = 0;
let aiMoveDir = 0;
let aiAggression = 0.5;

function updateAI(dt) {
    if (ai.state.health <= 0) return;
    if (ai.state.staggerTimer > 0) return;

    aiTimer -= dt;
    aiActionTimer -= dt;

    const dx = player.group.position.x - ai.group.position.x;
    const dz = player.group.position.z - ai.group.position.z;
    const dist = Math.sqrt(dx * dx + dz * dz);

    
    const ringBound = 2.3;
    if (dist > 1.4) {
        const speed = 2.2 * dt;
        const nx = dx / dist;
        const nz = dz / dist;
        ai.group.position.x += nx * speed;
        ai.group.position.z += nz * speed;
        aiMoveDir = nx;
    } else {
        aiMoveDir = 0;
    }

    
    ai.group.position.x = Math.max(-ringBound, Math.min(ringBound, ai.group.position.x));
    ai.group.position.z = Math.max(-ringBound, Math.min(ringBound, ai.group.position.z));

    if (aiActionTimer <= 0) {
        ai.state.blocking = false;
        const r = Math.random();
        if (dist < 2.5) {
            if (r < 0.35) {
                aiAction = 'punch';
                aiActionTimer = 0.3 + Math.random() * 0.2;
                startPunch(ai);
            } else if (r < 0.55) {
                aiAction = 'kick';
                aiActionTimer = 0.4 + Math.random() * 0.2;
                startKick(ai);
            } else if (r < 0.7) {
                aiAction = 'block';
                ai.state.blocking = true;
                aiActionTimer = 0.5 + Math.random() * 0.5;
            } else {
                aiAction = 'idle';
                aiActionTimer = 0.1 + Math.random() * 0.3;
            }
        } else {
            aiAction = 'chase';
            aiActionTimer = 0.3 + Math.random() * 0.5;
        }
    }

    if (aiAction === 'block' && aiActionTimer <= 0) {
        ai.state.blocking = false;
    }
}


function startPunch(character) {
    if (!character.state.punching && !character.state.kicking && character.state.staggerTimer <= 0) {
        character.state.punching = true;
        character.state.punchTimer = 0.25;
        character.state.hasHitPunch = false;
    }
}

function startKick(character) {
    if (!character.state.punching && !character.state.kicking && character.state.staggerTimer <= 0) {
        character.state.kicking = true;
        character.state.kickTimer = 0.35;
        character.state.hasHitKick = false;
    }
}

function checkHit(attacker, defender, isPlayer) {
    if (defender.state.health <= 0) return false;
    if (defender.state.staggerTimer > 0) return false;

    const aPos = new THREE.Vector3();
    attacker.group.getWorldPosition(aPos);
    const dPos = new THREE.Vector3();
    defender.group.getWorldPosition(dPos);

    const dx = aPos.x - dPos.x;
    const dz = aPos.z - dPos.z;
    const dist = Math.sqrt(dx * dx + dz * dz);

    let hitRange = 1.1;
    let damage = 0;
    let isHit = false;

    if (attacker.state.punching && attacker.state.punchTimer > 0.05 && !attacker.state.hasHitPunch) {
        hitRange = 1.5;
        if (dist < hitRange) {
            damage = defender.state.blocking ? 3 : 8 + Math.random() * 4;
            isHit = true;
            attacker.state.hasHitPunch = true;
            playHit();
        }
    } else if (attacker.state.kicking && attacker.state.kickTimer > 0.05 && !attacker.state.hasHitKick) {
        hitRange = 1.7;
        if (dist < hitRange) {
            damage = defender.state.blocking ? 4 : 12 + Math.random() * 5;
            isHit = true;
            attacker.state.hasHitKick = true;
            playKick();
        }
    }

    if (isHit) {
        const actualDamage = Math.round(damage);
        defender.state.health = Math.max(0, defender.state.health - actualDamage);
        defender.state.hitFlash = 0.2;
        defender.state.staggerTimer = 0.3 + (damage > 12 ? 0.3 : 0);
        defender.state.staggerDir.set(
            (defender.group.position.x - attacker.group.position.x) * 0.3,
            0.1,
            (defender.group.position.z - attacker.group.position.z) * 0.3
        );
        if (defender.state.staggerTimer > 0.3) {
            playKO();
            shakeAmount = 0.15;
        } else {
            shakeAmount = 0.08;
        }

        if (defender.state.blocking) {
            playBlock();
        }

        attacker.state.comboTimer = 1.5;
        attacker.state.combos++;
        attacker.state.hitsLanded++;

        const hitPos = new THREE.Vector3(
            (aPos.x + dPos.x) / 2,
            (aPos.y + dPos.y) / 2 + 0.6,
            (aPos.z + dPos.z) / 2
        );
        emitParticles(hitPos.x, hitPos.y, hitPos.z,
            isPlayer ? 0x44ff66 : 0x66aaff,
            12 + Math.floor(damage));

        if (defender.state.health <= 0) {
            defender.state.health = 0;
            return 'ko';
        }
        return true;
    }
    return false;
}

function checkBothHits(dt) {
    const pResult = checkHit(player, ai, true);
    if (pResult === 'ko') return 'ko_player';
    const aResult = checkHit(ai, player, false);
    if (aResult === 'ko') return 'ko_ai';
    return null;
}


function startGame() {
    player.state.health = 100;
    ai.state.health = 100;
    player.state.hitsLanded = 0;
    ai.state.hitsLanded = 0;
    player.state.combos = 0;
    ai.state.combos = 0;
    player.group.position.set(0, 0, -1.8);
    ai.group.position.set(0, 0, 1.8);
    player.state.punching = false;
    player.state.punchTimer = 0;
    player.state.hasHitPunch = false;
    player.state.kicking = false;
    player.state.kickTimer = 0;
    player.state.hasHitKick = false;
    player.state.blocking = false;
    player.state.staggerTimer = 0;
    ai.state.punching = false;
    ai.state.punchTimer = 0;
    ai.state.hasHitPunch = false;
    ai.state.kicking = false;
    ai.state.kickTimer = 0;
    ai.state.hasHitKick = false;
    ai.state.blocking = false;
    ai.state.staggerTimer = 0;
    roundTimer = 60;
    gameTime = 0;
    shakeAmount = 0;
    hitCooldown = 0;
    winner = '';
    ai.state.animTime = 0;
    player.state.animTime = 0;

    titleScreen.classList.remove('active');
    gameoverScreen.classList.remove('active');
    hud.classList.add('active');
    gameState = 'playing';
    roundActive = true;
    playBell();
    updateUI();
}

function endGame(reason) {
    roundActive = false;
    gameState = 'gameover';
    playKO();

    let result;
    if (player.state.health <= 0 && ai.state.health <= 0) {
        result = 'draw';
    } else if (player.state.health <= 0) {
        result = 'lose';
    } else if (ai.state.health <= 0) {
        result = 'win';
    } else if (player.state.health > ai.state.health) {
        result = 'win';
    } else if (ai.state.health > player.state.health) {
        result = 'lose';
    } else {
        result = 'draw';
    }

    winner = result;
    setTimeout(() => showGameOver(result), 600);
}

function showGameOver(result) {
    hud.classList.remove('active');
    gameoverScreen.classList.add('active');

    if (result === 'win') {
        resultText.textContent = 'YOU WIN!';
        resultText.className = 'result win';
    } else if (result === 'lose') {
        resultText.textContent = 'YOU LOSE';
        resultText.className = 'result lose';
    } else {
        resultText.textContent = 'DRAW';
        resultText.className = 'result draw';
    }

    statsText.innerHTML = `
        Player Hits: <span>${player.state.hitsLanded}</span> &mdash;
        AI Hits: <span>${ai.state.hitsLanded}</span><br>
        Player Health: <span>${Math.round(player.state.health)}%</span> &mdash;
        AI Health: <span>${Math.round(ai.state.health)}%</span>
    `;
}

function updateUI() {
    const php = (player.state.health / player.state.maxHealth) * 100;
    const ahp = (ai.state.health / ai.state.maxHealth) * 100;
    playerHealthFill.style.width = Math.max(0, php) + '%';
    aiHealthFill.style.width = Math.max(0, ahp) + '%';
    playerHealthText.textContent = Math.round(php);
    aiHealthText.textContent = Math.round(ahp);
    timerValue.textContent = Math.ceil(roundTimer);
}


function updateCharacter(dt, character, isPlayer) {
    const s = character.state;
    s.animTime += dt;

    
    if (s.hitFlash > 0) {
        s.hitFlash -= dt;
        const flash = Math.sin(s.hitFlash * 40) * 0.5 + 0.5;
        const mat = character.parts.torso.material;
        mat.emissive = new THREE.Color(0xffffff);
        mat.emissiveIntensity = flash * 0.4;
        character.parts.head.material.emissive = new THREE.Color(0xffffff);
        character.parts.head.material.emissiveIntensity = flash * 0.4;
    } else {
        character.parts.torso.material.emissiveIntensity = 0;
        character.parts.head.material.emissiveIntensity = 0;
    }

    
    if (s.staggerTimer > 0) {
        s.staggerTimer -= dt;
        character.group.position.x += s.staggerDir.x * dt * 3;
        character.group.position.z += s.staggerDir.z * dt * 3;
        s.staggerDir.x *= 0.95;
        s.staggerDir.z *= 0.95;
    }

    
    if (s.punching) {
        s.punchTimer -= dt;
        if (s.punchTimer <= 0) {
            s.punching = false;
        }
    }
    if (s.kicking) {
        s.kickTimer -= dt;
        if (s.kickTimer <= 0) {
            s.kicking = false;
        }
    }

    
    if (s.comboTimer > 0) {
        s.comboTimer -= dt;
    } else {
        s.combos = 0;
    }

    
    const punchProgress = s.punching ? Math.min(1, 1 - s.punchTimer * 4) : 0;
    const punchSwing = Math.sin(punchProgress * Math.PI) * 1.2;

    
    if (s.punching) {
        character.parts.rightArmPivot.rotation.x = -punchSwing;
    } else {
        character.parts.rightArmPivot.rotation.x *= 0.85;
        if (Math.abs(character.parts.rightArmPivot.rotation.x) < 0.01) character.parts.rightArmPivot.rotation.x = 0;
    }

    
    if (s.blocking) {
        character.parts.leftArmPivot.rotation.x = -0.6;
        character.parts.rightArmPivot.rotation.x = -0.6;
        character.parts.leftArmPivot.rotation.z = 0.2;
        character.parts.rightArmPivot.rotation.z = -0.2;
    } else if (!s.punching) {
        character.parts.leftArmPivot.rotation.x = -0.2 + Math.sin(s.animTime * 3) * 0.05;
        if (!s.punching) {
            character.parts.rightArmPivot.rotation.z *= 0.9;
            character.parts.leftArmPivot.rotation.z *= 0.9;
        }
    }

    
    if (s.kicking) {
        const kickProgress = Math.min(1, 1 - s.kickTimer * 2.5);
        const kickSwing = Math.sin(kickProgress * Math.PI) * 0.8;
        character.parts.rightLeg.rotation.x = -kickSwing;
        character.parts.leftLeg.rotation.z = 0.1;
    } else {
        character.parts.rightLeg.rotation.x *= 0.9;
    }

    
    if (isPlayer) {
        const moving = keys['KeyA'] || keys['ArrowLeft'] || keys['KeyD'] || keys['ArrowRight'];
        if (moving) {
            s.walkBob += dt * 8;
            character.group.position.y = Math.sin(s.walkBob) * 0.02;
        } else {
            character.group.position.y *= 0.9;
        }
    } else {
        if (Math.abs(aiMoveDir) > 0.1) {
            s.walkBob += dt * 8;
            character.group.position.y = Math.sin(s.walkBob) * 0.02;
        } else {
            character.group.position.y *= 0.9;
        }
    }
}


function update(dt) {
    if (!roundActive) return;

    gameTime += dt;

    
    if (player.state.staggerTimer <= 0 && player.state.health > 0) {
        const moveSpeed = 2.5;
        if (keys['KeyA'] || keys['ArrowLeft']) {
            player.group.position.x -= moveSpeed * dt;
        }
        if (keys['KeyD'] || keys['ArrowRight']) {
            player.group.position.x += moveSpeed * dt;
        }
        
        const ringBound = 2.3;
        player.group.position.x = Math.max(-ringBound, Math.min(ringBound, player.group.position.x));
        player.group.position.z = Math.max(-ringBound, Math.min(ringBound, player.group.position.z));

        if ((keys['KeyW'] || keys['ArrowUp']) && !player.state.punching && !player.state.kicking) {
            startPunch(player);
        }
        if ((keys['KeyS'] || keys['ArrowDown']) && !player.state.punching && !player.state.kicking) {
            startKick(player);
        }
        player.state.blocking = keys['Space'] || false;
    }

    
    if (ai.state.health > 0) {
        updateAI(dt);
    }

    
    if (hitCooldown > 0) hitCooldown -= dt;
    if (hitCooldown <= 0 && (player.state.punching || player.state.kicking || ai.state.punching || ai.state.kicking)) {
        const koResult = checkBothHits(dt);
        if (koResult) {
            if (koResult === 'ko_player') {
                endGame('player_ko');
            } else if (koResult === 'ko_ai') {
                endGame('ai_ko');
            }
            return;
        }
        
        if (player.state.punching || player.state.kicking || ai.state.punching || ai.state.kicking) {
            hitCooldown = 0.05;
        }
    }

    
    updateCharacter(dt, player, true);
    updateCharacter(dt, ai, false);

    
    roundTimer -= dt;
    if (roundTimer <= 0) {
        roundTimer = 0;
        endGame('time');
        return;
    }

    
    shakeAmount *= 0.92;

    
    updateParticles(dt);

    
    const pPos = player.group.position;
    cameraTarget.lerp(new THREE.Vector3(pPos.x, 1.1, pPos.z + 0.5), 0.08);
    const desired = new THREE.Vector3(
        pPos.x + cameraOffset.x + (Math.random() - 0.5) * shakeAmount * 2,
        cameraOffset.y + (Math.random() - 0.5) * shakeAmount,
        pPos.z + cameraOffset.z + (Math.random() - 0.5) * shakeAmount * 2
    );
    camera.position.lerp(desired, 0.06);
    camera.lookAt(cameraTarget);

    
    updateUI();

    
    if (player.state.combos > 1 && player.state.comboTimer > 0) {
        comboDisplay.textContent = player.state.combos + ' HIT COMBO!';
        comboDisplay.style.opacity = 1;
        comboDisplay.style.transform = 'translateX(-50%) scale(' + (1 + Math.sin(gameTime * 10) * 0.05) + ')';
    } else {
        comboDisplay.style.opacity = 0;
    }
}

function animate(time) {
    const dt = Math.min((time - (lastTime || time)) / 1000, 0.05) * speedFactor;
    lastTime = time;

    if (gameState === 'playing') {
        update(dt);
    } else {
        
        updateParticles(dt);
        
        if (gameState === 'title') {
            const radius = 5;
            const angle = time * 0.0003;
            camera.position.x = Math.sin(angle) * radius;
            camera.position.z = Math.cos(angle) * radius + 1;
            camera.position.y = 2.5;
            camera.lookAt(0, 1, 0);
        }
    }

    renderer.render(scene, camera);
    requestAnimationFrame(animate);
}


btnStart.addEventListener('click', startGame);
btnRestart.addEventListener('click', startGame);


document.addEventListener('keydown', function startOnEnter(e) {
    if (e.code === 'Enter' || e.code === 'Space') {
        if (gameState === 'title') {
            startGame();
            document.removeEventListener('keydown', startOnEnter);
        } else if (gameState === 'gameover') {
            startGame();
        }
    }
});


particleGeom.attributes.position.needsUpdate = true;
particleGeom.attributes.color.needsUpdate = true;


requestAnimationFrame(animate);


function ambientParticles() {
    if (gameState === 'title' || gameState === 'playing') {
        emitParticles(
            (Math.random() - 0.5) * 8,
            1 + Math.random() * 2,
            (Math.random() - 0.5) * 8,
            0x4466aa,
            2
        );
    }
    setTimeout(ambientParticles, 200 + Math.random() * 300);
}
setTimeout(ambientParticles, 500);

})();
