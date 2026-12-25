import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// ================= إعداد المشهد والإضاءة الحديثة =================
const canvas = document.getElementById('gameCanvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xcce7ff);
scene.fog = new THREE.FogExp2(0xe6d8c0, 0.0026);

const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.5, 550);

// إضاءة ثلاثية الأبعاد واقعية
const hemiLight = new THREE.HemisphereLight(0xfff7ed, 0x9c825c, 1.1);
scene.add(hemiLight);
const sunLight = new THREE.DirectionalLight(0xfff1d6, 1.35);
sunLight.position.set(120, 180, 100);
scene.add(sunLight);

// الأرضية الصحراوية والطرق
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(1600, 1600),
  new THREE.MeshStandardMaterial({ color: 0xdec499, roughness: 0.95 })
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

const roadMat = new THREE.MeshStandardMaterial({ color: 0x272c35, roughness: 0.88 });
[-240, -80, 80, 240].forEach(pos => {
  const rV = new THREE.Mesh(new THREE.PlaneGeometry(20, 860), roadMat);
  rV.rotation.x = -Math.PI / 2; rV.position.set(pos, 0.05, 0); scene.add(rV);
  const rH = new THREE.Mesh(new THREE.PlaneGeometry(860, 20), roadMat);
  rH.rotation.x = -Math.PI / 2; rH.position.set(0, 0.06, pos); scene.add(rH);
});

// ================= محمّل المجسمات الحقيقية (.glb) =================
const loader = new GLTFLoader();
const assetStatus = document.getElementById('assetStatus');
const playerGroup = new THREE.Group();
scene.add(playerGroup);

// سيارة احتياطية مؤقتة في حال لم يتم رفع ملف player_car.glb بعد
function createFallbackCar() {
  const fallback = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(2.1, 0.65, 4.6),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.5, roughness: 0.3 })
  );
  body.position.y = 0.65;
  const top = new THREE.Mesh(
    new THREE.BoxGeometry(1.75, 0.6, 2.1),
    new THREE.MeshStandardMaterial({ color: 0x0c4a6e, metalness: 0.8, roughness: 0.2 })
  );
  top.position.set(0, 1.25, -0.15);
  fallback.add(body, top);
  return fallback;
}

const fallbackCar = createFallbackCar();
playerGroup.add(fallbackCar);

// محاولة تحميل السيارة الحقيقية من assets/models/player_car.glb
loader.load(
  './assets/models/player_car.glb',
  (gltf) => {
    playerGroup.remove(fallbackCar);
    const carModel = gltf.scene;
    carModel.scale.set(1.2, 1.2, 1.2);
    playerGroup.add(carModel);
    assetStatus.textContent = '✅ تم تحميل player_car.glb بنجاح';
    assetStatus.style.color = '#4ade80';
  },
  undefined,
  () => {
    assetStatus.textContent = '⚠️ ضع ملف player_car.glb داخل assets/models/';
  }
);

// محاولة تحميل مبنى حقيقي (building.glb) وتكراره
loader.load('./assets/models/building.glb', (gltf) => {
  const proto = gltf.scene;
  const coords = [[-160, -160], [0, -160], [160, -160], [-160, 0], [160, 0], [-160, 160], [160, 160]];
  coords.forEach(([x, z]) => {
    const clone = proto.clone();
    clone.position.set(x, 0, z);
    clone.scale.set(1.8, 1.8, 1.8);
    scene.add(clone);
  });
}, undefined, () => {});

// ================= التحكم وحلقة اللعبة =================
const input = { left: false, right: false, gas: false, brake: false };
let speed = 0, angle = 0, camMode = 0, started = false;

function bindBtn(id, key) {
  const el = document.getElementById(id);
  const on = e => { e.preventDefault(); input[key] = true; el.classList.add('active'); };
  const off = e => { e.preventDefault(); input[key] = false; el.classList.remove('active'); };
  el.addEventListener('touchstart', on, { passive: false });
  el.addEventListener('touchend', off, { passive: false });
  el.addEventListener('mousedown', on); el.addEventListener('mouseup', off); el.addEventListener('mouseleave', off);
}
bindBtn('btnLeft', 'left'); bindBtn('btnRight', 'right'); bindBtn('btnGas', 'gas'); bindBtn('btnBrake', 'brake');
document.getElementById('btnCam').addEventListener('click', () => camMode = (camMode + 1) % 3);

window.addEventListener('keydown', e => {
  if (e.key === 'ArrowUp' || e.key === 'w') input.gas = true;
  if (e.key === 'ArrowDown' || e.key === 's') input.brake = true;
  if (e.key === 'ArrowLeft' || e.key === 'a') input.left = true;
  if (e.key === 'ArrowRight' || e.key === 'd') input.right = true;
});
window.addEventListener('keyup', e => {
  if (e.key === 'ArrowUp' || e.key === 'w') input.gas = false;
  if (e.key === 'ArrowDown' || e.key === 's') input.brake = false;
  if (e.key === 'ArrowLeft' || e.key === 'a') input.left = false;
  if (e.key === 'ArrowRight' || e.key === 'd') input.right = false;
});

document.getElementById('playBtn').addEventListener('click', () => {
  document.getElementById('startOverlay').style.display = 'none';
  started = true;
});

playerGroup.position.set(-80, 0, 40);

function animate() {
  requestAnimationFrame(animate);
  if (!started) {
    camera.position.set(playerGroup.position.x + Math.sin(Date.now() * 0.0005) * 11, 5, playerGroup.position.z + Math.cos(Date.now() * 0.0005) * 11);
    camera.lookAt(playerGroup.position.x, 1, playerGroup.position.z);
    renderer.render(scene, camera);
    return;
  }

  if (input.gas) speed += 0.032;
  if (input.brake) speed -= 0.04;
  speed *= 0.974;
  speed = Math.max(-0.45, Math.min(1.25, speed));

  if (Math.abs(speed) > 0.02) {
    const steer = (input.left ? 1 : 0) - (input.right ? 1 : 0);
    angle += steer * 0.036 * (speed >= 0 ? 1 : -1);
  }

  playerGroup.position.x += Math.sin(angle) * speed;
  playerGroup.position.z += Math.cos(angle) * speed;
  playerGroup.rotation.y = angle;

  const camDist = camMode === 0 ? 12 : camMode === 1 ? 4.8 : 20;
  const camH = camMode === 0 ? 5.6 : camMode === 1 ? 2.6 : 12;
  camera.position.lerp(new THREE.Vector3(playerGroup.position.x - Math.sin(angle) * camDist, camH, playerGroup.position.z - Math.cos(angle) * camDist), 0.14);
  camera.lookAt(playerGroup.position.x, 1.3, playerGroup.position.z);

  document.getElementById('speedTxt').textContent = Math.abs(Math.round(speed * 115));
  renderer.render(scene, camera);
}
animate();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
