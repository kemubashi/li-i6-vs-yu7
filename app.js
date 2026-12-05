// =========================================================
// 1. THREE.JS 3D CAR SHOWROOM (LI i6 & XIAOMI YU7)
// =========================================================
const canvas = document.getElementById("carCanvas");
const container = document.getElementById("canvasContainer");

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b0d12);
scene.fog = new THREE.FogExp2(0x0b0d12, 0.032);

const camera = new THREE.PerspectiveCamera(
  40,
  container.clientWidth / container.clientHeight,
  0.1,
  100
);
camera.position.set(6.4, 3.1, 7.2);

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: "high-performance"
});
renderer.setSize(container.clientWidth, container.clientHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;

const controls = new THREE.OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.maxPolarAngle = Math.PI / 2 - 0.04;
controls.minDistance = 3.2;
controls.maxDistance = 16;
controls.autoRotate = true;
controls.autoRotateSpeed = 0.85;

// Studio Lighting
const ambientLight = new THREE.AmbientLight(0xdbeafe, 0.55);
scene.add(ambientLight);

const keyLight = new THREE.DirectionalLight(0xffffff, 1.8);
keyLight.position.set(6, 10, 6);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
keyLight.shadow.camera.near = 1;
keyLight.shadow.camera.far = 30;
keyLight.shadow.camera.left = -8;
keyLight.shadow.camera.right = 8;
keyLight.shadow.camera.top = 8;
keyLight.shadow.camera.bottom = -8;
scene.add(keyLight);

const rimLightBlue = new THREE.SpotLight(0x3b82f6, 2.2, 25, Math.PI / 4, 0.6);
rimLightBlue.position.set(-7, 5, -5);
scene.add(rimLightBlue);

const rimLightGreen = new THREE.SpotLight(0x10b981, 2.0, 25, Math.PI / 4, 0.6);
rimLightGreen.position.set(7, 5, -5);
scene.add(rimLightGreen);

// Studio Floor & Grid
const floorGeo = new THREE.CircleGeometry(24, 64);
const floorMat = new THREE.MeshStandardMaterial({
  color: 0x0f131c,
  roughness: 0.35,
  metalness: 0.55
});
const floor = new THREE.Mesh(floorGeo, floorMat);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);

const grid = new THREE.GridHelper(28, 36, 0x263147, 0x171d2b);
grid.position.y = 0.01;
scene.add(grid);

// Shared Wheel Builder
function createWheel(radius, width, caliperColor, spokeCount) {
  const wheelGroup = new THREE.Group();

  // Tire
  const tireGeo = new THREE.CylinderGeometry(radius, radius, width, 32);
  tireGeo.rotateZ(Math.PI / 2);
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x16181d,
    roughness: 0.85,
    metalness: 0.1
  });
  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.castShadow = true;
  wheelGroup.add(tire);

  // Rim
  const rimGeo = new THREE.CylinderGeometry(radius * 0.68, radius * 0.68, width + 0.01, 24);
  rimGeo.rotateZ(Math.PI / 2);
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.25,
    metalness: 0.88
  });
  const rim = new THREE.Mesh(rimGeo, rimMat);
  wheelGroup.add(rim);

  // Spokes
  const spokeMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.3,
    metalness: 0.8
  });
  for (let i = 0; i < spokeCount; i++) {
    const angle = (i / spokeCount) * Math.PI * 2;
    const spoke = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.02, radius * 1.25, 0.045),
      spokeMat
    );
    spoke.rotation.x = angle;
    wheelGroup.add(spoke);
  }

  // Brake Caliper
  const caliper = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.6, radius * 0.38, radius * 0.28),
    new THREE.MeshStandardMaterial({
      color: caliperColor,
      roughness: 0.3,
      metalness: 0.6
    })
  );
  caliper.position.set(0, 0.08, radius * 0.32);
  wheelGroup.add(caliper);

  return wheelGroup;
}

// Helper: Extrude side silhouette for realistic aerodynamic profile
function createExtrudedBody(points, width, material) {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    shape.lineTo(points[i][0], points[i][1]);
  }
  shape.closePath();

  const extrudeSettings = {
    depth: width,
    bevelEnabled: true,
    bevelSegments: 4,
    steps: 1,
    bevelSize: 0.07,
    bevelThickness: 0.09
  };
  const geo = new THREE.ExtrudeGeometry(shape, extrudeSettings);
  geo.center();
  // Rotate so X = width, Y = height, Z = length
  geo.rotateY(Math.PI / 2);
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// Store materials for dynamic color / wireframe / lights toggling
const carAssets = {
  i6: { group: new THREE.Group(), paintMat: null, lights: [] },
  yu7: { group: new THREE.Group(), paintMat: null, lights: [] }
};

// Build 理想 i6 (4.95m L x 1.935m W x 1.655m H)
function buildLiI6() {
  const g = carAssets.i6.group;
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: 0xe8eaed,
    metalness: 0.45,
    roughness: 0.22,
    clearcoat: 0.9,
    clearcoatRoughness: 0.12
  });
  carAssets.i6.paintMat = paintMat;

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    metalness: 0.15,
    roughness: 0.08,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.88
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    roughness: 0.5,
    metalness: 0.4
  });

  // Bullet-train / Teardrop aerodynamic body profile (Z = length, Y = height)
  // Scale: 1 unit = 1 meter. Length ~4.95, Width ~1.935, Height ~1.655
  const bodyPoints = [
    [-2.42, 0.24],
    [-2.45, 0.56],
    [-2.15, 0.88],
    [-1.45, 1.18],
    [-0.55, 1.56],
    [0.85, 1.58],
    [1.95, 1.36],
    [2.38, 0.96],
    [2.44, 0.46],
    [2.32, 0.22],
    [1.82, 0.22],
    [1.65, 0.56],
    [1.22, 0.56],
    [1.06, 0.22],
    [-1.08, 0.22],
    [-1.24, 0.56],
    [-1.68, 0.56],
    [-1.85, 0.22]
  ];
  const mainBody = createExtrudedBody(bodyPoints, 1.76, paintMat);
  mainBody.position.y = 0.88;
  g.add(mainBody);

  // Glass Greenhouse (Windshield + Side Windows + Rear Glass)
  const cabinPoints = [
    [-1.42, 1.08],
    [-0.58, 1.51],
    [0.82, 1.52],
    [1.82, 1.32],
    [1.95, 1.06],
    [-1.35, 1.04]
  ];
  const cabin = createExtrudedBody(cabinPoints, 1.52, glassMat);
  cabin.position.y = 1.24;
  cabin.position.z = 0.14;
  g.add(cabin);

  // Lower Aero Side Skirts
  const skirt = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.14, 4.72), trimMat);
  skirt.position.set(0, 0.25, 0);
  g.add(skirt);

  // Signature Star-Ring Front LED Light Bar (贯穿式星环灯)
  const starRingMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xe0f2fe,
    emissiveIntensity: 2.6
  });
  const frontBar = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.042, 0.06), starRingMat);
  frontBar.position.set(0, 1.05, 2.02);
  g.add(frontBar);
  carAssets.i6.lights.push(starRingMat);

  // Front Lower Bumper Headlight Pods
  const podMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xbae6fd,
    emissiveIntensity: 2.0
  });
  const podL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.07, 0.08), podMat);
  podL.position.set(-0.68, 0.62, 2.42);
  const podR = podL.clone();
  podR.position.x = 0.68;
  g.add(podL, podR);
  carAssets.i6.lights.push(podMat);

  // Rear Full-Width LED Taillight
  const rearMat = new THREE.MeshStandardMaterial({
    color: 0xff2a2a,
    emissive: 0xef4444,
    emissiveIntensity: 2.4
  });
  const rearBar = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.045, 0.06), rearMat);
  rearBar.position.set(0, 1.02, -2.44);
  g.add(rearBar);
  carAssets.i6.lights.push(rearMat);

  // Roof LiDAR Pod
  const lidar = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.065, 0.18), trimMat);
  lidar.position.set(0, 1.62, 0.72);
  g.add(lidar);

  // Wheels (3000mm wheelbase -> +-1.50m)
  const wheelPositions = [
    [-0.89, 0.39, 1.48],
    [0.89, 0.39, 1.48],
    [-0.89, 0.39, -1.48],
    [0.89, 0.39, -1.48]
  ];
  wheelPositions.forEach(([x, y, z]) => {
    const w = createWheel(0.39, 0.24, 0x3b82f6, 5);
    w.position.set(x, y, z);
    g.add(w);
  });

  // Base Label Ring
  const ringGeo = new THREE.RingGeometry(2.75, 2.82, 64);
  ringGeo.rotateX(-Math.PI / 2);
  const ring = new THREE.Mesh(
    ringGeo,
    new THREE.MeshBasicMaterial({ color: 0x3b82f6, transparent: true, opacity: 0.45 })
  );
  ring.position.y = 0.02;
  g.add(ring);

  scene.add(g);
}

// Build 小米 YU7 (4.999m L x 1.996m W x 1.600m H)
function buildXiaomiYU7() {
  const g = carAssets.yu7.group;
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: 0x1f5c4b,
    metalness: 0.55,
    roughness: 0.2,
    clearcoat: 0.95,
    clearcoatRoughness: 0.1
  });
  carAssets.yu7.paintMat = paintMat;

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x090d16,
    metalness: 0.18,
    roughness: 0.08,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.9
  });

  const carbonMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    roughness: 0.4,
    metalness: 0.55
  });

  // Low-slung sporty coupe-SUV profile (longer hood, lower roof 1.60m, muscular haunches)
  const bodyPoints = [
    [-2.44, 0.22],
    [-2.48, 0.58],
    [-2.24, 0.98],
    [-1.42, 1.24],
    [-0.38, 1.52],
    [0.62, 1.50],
    [1.35, 1.12],
    [2.38, 0.90],
    [2.48, 0.46],
    [2.36, 0.20],
    [1.86, 0.20],
    [1.68, 0.58],
    [1.20, 0.58],
    [1.04, 0.20],
    [-1.08, 0.20],
    [-1.24, 0.58],
    [-1.72, 0.58],
    [-1.88, 0.20]
  ];
  const mainBody = createExtrudedBody(bodyPoints, 1.84, paintMat);
  mainBody.position.y = 0.83;
  g.add(mainBody);

  // Sporty Fastback Glasshouse
  const cabinPoints = [
    [-1.48, 1.08],
    [-0.42, 1.48],
    [0.58, 1.46],
    [1.26, 1.06],
    [-1.40, 1.04]
  ];
  const cabin = createExtrudedBody(cabinPoints, 1.54, glassMat);
  cabin.position.y = 1.22;
  cabin.position.z = -0.10;
  g.add(cabin);

  // Carbon Front Splitter & Side Skirts
  const skirt = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.12, 4.86), carbonMat);
  skirt.position.set(0, 0.22, 0);
  g.add(skirt);

  // Rear Ducktail / Diffuser Spoiler
  const spoiler = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.05, 0.22), carbonMat);
  spoiler.position.set(0, 1.18, -2.32);
  spoiler.rotation.x = 0.18;
  g.add(spoiler);

  // Signature Waterdrop LED Headlights
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xe0f2fe,
    emissiveIntensity: 2.5
  });
  const headL = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.09, 0.16), headMat);
  headL.position.set(-0.68, 0.78, 2.38);
  headL.rotation.y = -0.22;
  const headR = headL.clone();
  headR.position.x = 0.68;
  headR.rotation.y = 0.22;
  g.add(headL, headR);
  carAssets.yu7.lights.push(headMat);

  // Signature Halo Taillight (土星环贯穿尾灯)
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xff2222,
    emissive: 0xf43f5e,
    emissiveIntensity: 2.5
  });
  const tailMain = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.05, 0.06), tailMat);
  tailMain.position.set(0, 1.02, -2.47);
  g.add(tailMain);
  carAssets.yu7.lights.push(tailMat);

  // Roof LiDAR
  const lidar = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.06, 0.18), carbonMat);
  lidar.position.set(0, 1.56, 0.45);
  g.add(lidar);

  // Sporty 21-inch Wheels with Yellow/Orange Performance Calipers
  const wheelPositions = [
    [-0.93, 0.41, 1.50],
    [0.93, 0.41, 1.50],
    [-0.93, 0.41, -1.50],
    [0.93, 0.41, -1.50]
  ];
  wheelPositions.forEach(([x, y, z]) => {
    const w = createWheel(0.41, 0.26, 0xf97316, 7);
    w.position.set(x, y, z);
    g.add(w);
  });

  // Base Label Ring
  const ringGeo = new THREE.RingGeometry(2.75, 2.82, 64);
  ringGeo.rotateX(-Math.PI / 2);
  const ring = new THREE.Mesh(
    ringGeo,
    new THREE.MeshBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.45 })
  );
  ring.position.y = 0.02;
  g.add(ring);

  scene.add(g);
}

buildLiI6();
buildXiaomiYU7();

// Position mode handler
let currentMode = "both";
function setStageMode(mode) {
  currentMode = mode;
  if (mode === "both") {
    carAssets.i6.group.visible = true;
    carAssets.yu7.group.visible = true;
    carAssets.i6.group.position.set(-1.65, 0, 0);
    carAssets.yu7.group.position.set(1.65, 0, 0);
    camera.position.set(6.8, 3.2, 7.6);
    controls.target.set(0, 0.7, 0);
  } else if (mode === "i6") {
    carAssets.i6.group.visible = true;
    carAssets.yu7.group.visible = false;
    carAssets.i6.group.position.set(0, 0, 0);
    camera.position.set(4.8, 2.1, 5.2);
    controls.target.set(0, 0.7, 0);
  } else {
    carAssets.i6.group.visible = false;
    carAssets.yu7.group.visible = true;
    carAssets.yu7.group.position.set(0, 0, 0);
    camera.position.set(4.8, 2.1, 5.2);
    controls.target.set(0, 0.7, 0);
  }
  controls.update();
}
setStageMode("both");

// Camera Presets
function setCameraPreset(preset) {
  const dist = currentMode === "both" ? 7.8 : 5.4;
  if (preset === "iso") {
    camera.position.set(dist * 0.85, dist * 0.4, dist * 0.95);
  } else if (preset === "side") {
    camera.position.set(dist * 1.15, 1.3, 0);
  } else if (preset === "front") {
    camera.position.set(0, 1.45, dist * 1.1);
  } else if (preset === "top") {
    camera.position.set(0, dist * 1.35, 0.2);
  }
  controls.target.set(0, 0.65, 0);
  controls.update();
}

// Stage UI Listeners
document.querySelectorAll(".mode-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".mode-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    setStageMode(btn.dataset.mode);
  });
});

document.querySelectorAll("[data-cam]").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll("[data-cam]").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    setCameraPreset(btn.dataset.cam);
  });
});

document.getElementById("toggleRotate").addEventListener("click", (e) => {
  controls.autoRotate = !controls.autoRotate;
  e.target.classList.toggle("active", controls.autoRotate);
});

let lightsOn = true;
document.getElementById("toggleLights").addEventListener("click", (e) => {
  lightsOn = !lightsOn;
  e.target.classList.toggle("active", lightsOn);
  [...carAssets.i6.lights, ...carAssets.yu7.lights].forEach((mat) => {
    mat.emissiveIntensity = lightsOn ? 2.5 : 0.0;
  });
});

let wireMode = false;
document.getElementById("toggleWireframe").addEventListener("click", (e) => {
  wireMode = !wireMode;
  e.target.classList.toggle("active", wireMode);
  [carAssets.i6.group, carAssets.yu7.group].forEach((grp) => {
    grp.traverse((obj) => {
      if (obj.isMesh && obj.material && obj.geometry.type !== "RingGeometry") {
        obj.material.wireframe = wireMode;
      }
    });
  });
});

document.querySelectorAll(".swatches").forEach((group) => {
  const carKey = group.dataset.car;
  group.querySelectorAll(".swatch").forEach((sw) => {
    sw.addEventListener("click", () => {
      group.querySelectorAll(".swatch").forEach((s) => s.classList.remove("active"));
      sw.classList.add("active");
      carAssets[carKey].paintMat.color.set(sw.dataset.color);
    });
  });
});

// Resize & Animation Loop
window.addEventListener("resize", () => {
  const w = container.clientWidth;
  const h = container.clientHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
});

function animate() {
  requestAnimationFrame(animate);
  controls.update();
  renderer.render(scene, camera);
}
animate();


// =========================================================
// 2. COMPREHENSIVE PARAMETER DATA & COMPARISON ENGINE
// =========================================================
const TRIMS = {
  i6: [
    {
      id: "i6-rwd",
      name: "2026款 后驱标准版",
      price: 24.98,
      drive: "后置单电机",
      powerKw: 250,
      torqueNm: 425,
      accel: 6.8,
      cltc: 780,
      battery: "96 kWh 5C 磷酸铁锂",
      charge: "800V 5C 超充 (10min +500km)",
      radar: [92, 74, 96, 95, 96, 92] // 续航补能, 动力性能, 空间舒适, 智能座舱, 智驾硬件, 性价比
    },
    {
      id: "i6-awd",
      name: "2026款 四驱标准版",
      price: 26.98,
      drive: "双电机智能四驱",
      powerKw: 400,
      torqueNm: 660,
      accel: 4.8,
      cltc: 710,
      battery: "96 kWh 5C 磷酸铁锂",
      charge: "800V 5C 超充 (10min +500km)",
      radar: [88, 88, 96, 95, 96, 89]
    }
  ],
  yu7: [
    {
      id: "yu7-std",
      name: "2026款 后驱标准版",
      price: 23.35,
      drive: "后置单电机",
      powerKw: 235,
      torqueNm: 400,
      accel: 5.9,
      cltc: 643,
      battery: "800V 碳化硅磷酸铁锂",
      charge: "800V 5.2C 超充 (12min 10-80%)",
      radar: [82, 80, 86, 92, 88, 95]
    },
    {
      id: "yu7-long",
      name: "2025款 后驱长续航版",
      price: 25.35,
      drive: "后置单电机",
      powerKw: 235,
      torqueNm: 400,
      accel: 5.88,
      cltc: 835,
      battery: "96.3 kWh 磷酸铁锂",
      charge: "800V 5.2C 超充 (12min 10-80%)",
      radar: [96, 80, 86, 92, 88, 94]
    },
    {
      id: "yu7-pro",
      name: "2025款 四驱 Pro 版",
      price: 27.99,
      drive: "双电机四驱 (496 马力)",
      powerKw: 365,
      torqueNm: 620,
      accel: 4.27,
      cltc: 770,
      battery: "96.3 kWh",
      charge: "800V 5.2C 超充 (12min 10-80%)",
      radar: [92, 91, 86, 92, 88, 89]
    },
    {
      id: "yu7-max",
      name: "2025款 四驱 Max 版",
      price: 32.99,
      drive: "双电机四驱 (691 马力)",
      powerKw: 508,
      torqueNm: 866,
      accel: 3.23,
      cltc: 760,
      battery: "101.7 kWh 麒麟三元锂",
      charge: "800V 5.2C 超充 (12min 10-80%)",
      radar: [91, 97, 86, 92, 88, 82]
    },
    {
      id: "yu7-gt",
      name: "2026款 四驱 GT 版",
      price: 38.99,
      drive: "第三代超级电机四驱 (1004 马力)",
      powerKw: 738,
      torqueNm: 1120,
      accel: 2.92,
      cltc: 705,
      battery: "高倍率赛道级三元锂",
      charge: "800V 5.2C 超充",
      radar: [86, 100, 84, 92, 88, 76]
    }
  ]
};

const i6Select = document.getElementById("i6TrimSelect");
const yu7Select = document.getElementById("yu7TrimSelect");
const barsContainer = document.getElementById("barsContainer");
const radarContainer = document.getElementById("radarContainer");
const specTableBody = document.getElementById("specTableBody");
const diffOnlyToggle = document.getElementById("diffOnlyToggle");
const tableHeadI6 = document.getElementById("tableHeadI6");
const tableHeadYu7 = document.getElementById("tableHeadYu7");

let activeSpecCat = "all";
let diffOnly = false;

// Populate Trim Selectors
TRIMS.i6.forEach((t) => {
  const opt = document.createElement("option");
  opt.value = t.id;
  opt.textContent = `${t.name} — ${t.price} 万`;
  i6Select.appendChild(opt);
});
TRIMS.yu7.forEach((t, idx) => {
  const opt = document.createElement("option");
  opt.value = t.id;
  opt.textContent = `${t.name} — ${t.price} 万`;
  if (idx === 1) opt.selected = true; // Default to 835km 长续航版 for fair 25万级对比
  yu7Select.appendChild(opt);
});

function getSelectedTrims() {
  const i6 = TRIMS.i6.find((t) => t.id === i6Select.value) || TRIMS.i6[0];
  const yu7 = TRIMS.yu7.find((t) => t.id === yu7Select.value) || TRIMS.yu7[1];
  return { i6, yu7 };
}

function renderComparisonBars() {
  const { i6, yu7 } = getSelectedTrims();
  const metrics = [
    {
      label: "官方指导价 (万元 · 越低越优)",
      v1: i6.price,
      v2: yu7.price,
      unit: "万",
      max: 42,
      invert: true
    },
    {
      label: "CLTC 纯电续航 (km · 越高越优)",
      v1: i6.cltc,
      v2: yu7.cltc,
      unit: "km",
      max: 900
    },
    {
      label: "零百加速 (秒 · 越快越优)",
      v1: i6.accel,
      v2: yu7.accel,
      unit: "s",
      max: 8,
      invert: true
    },
    {
      label: "电机综合功率 (kW)",
      v1: i6.powerKw,
      v2: yu7.powerKw,
      unit: "kW",
      max: 760
    },
    {
      label: "风阻系数 Cd (越低越省电)",
      v1: 0.218,
      v2: 0.245,
      unit: "Cd",
      max: 0.30,
      invert: true
    }
  ];

  barsContainer.innerHTML = metrics
    .map((m) => {
      const p1 = m.invert
        ? Math.max(15, ((m.max - m.v1) / m.max) * 100)
        : Math.min(100, (m.v1 / m.max) * 100);
      const p2 = m.invert
        ? Math.max(15, ((m.max - m.v2) / m.max) * 100)
        : Math.min(100, (m.v2 / m.max) * 100);

      return `
      <div class="bar-item">
        <div class="bar-head">
          <span class="bar-label">${m.label}</span>
          <span class="bar-vals">
            <span class="val-i6">${m.v1}${m.unit}</span>
            <span style="color:var(--text-muted)">/</span>
            <span class="val-yu7">${m.v2}${m.unit}</span>
          </span>
        </div>
        <div class="dual-track">
          <div class="track-left"><div class="fill-i6" style="width:${p1}%"></div></div>
          <div class="track-right"><div class="fill-yu7" style="width:${p2}%"></div></div>
        </div>
      </div>
    `;
    })
    .join("");
}

function renderRadarChart() {
  const { i6, yu7 } = getSelectedTrims();
  const labels = ["续航补能", "动力加速", "空间舒适", "智能座舱", "智驾硬件", "性价比"];
  const cx = 160;
  const cy = 155;
  const r = 105;

  const getPoint = (val, idx) => {
    const angle = (Math.PI * 2 * idx) / 6 - Math.PI / 2;
    const dist = (val / 100) * r;
    return [cx + dist * Math.cos(angle), cy + dist * Math.sin(angle)];
  };

  const rings = [0.25, 0.5, 0.75, 1].map((scale) => {
    const pts = labels
      .map((_, i) => getPoint(100 * scale, i).join(","))
      .join(" ");
    return `<polygon points="${pts}" fill="none" stroke="rgba(255,255,255,0.1)" stroke-width="1" />`;
  });

  const axes = labels.map((lbl, i) => {
    const [x, y] = getPoint(100, i);
    const [lx, ly] = getPoint(122, i);
    return `
      <line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" stroke="rgba(255,255,255,0.1)" stroke-width="1" />
      <text x="${lx}" y="${ly}" fill="#a1a9b8" font-size="11" text-anchor="middle" dominant-baseline="middle">${lbl}</text>
    `;
  });

  const ptsI6 = i6.radar.map((v, i) => getPoint(v, i).join(",")).join(" ");
  const ptsYu7 = yu7.radar.map((v, i) => getPoint(v, i).join(",")).join(" ");

  radarContainer.innerHTML = `
    <svg viewBox="0 0 320 310" width="320" height="310">
      ${rings.join("")}
      ${axes.join("")}
      <polygon points="${ptsI6}" fill="rgba(59,130,246,0.22)" stroke="#3b82f6" stroke-width="2" />
      <polygon points="${ptsYu7}" fill="rgba(16,185,129,0.22)" stroke="#10b981" stroke-width="2" />
    </svg>
  `;
}

function renderSpecTable() {
  const { i6, yu7 } = getSelectedTrims();
  tableHeadI6.textContent = `理想 i6（${i6.name}）`;
  tableHeadYu7.textContent = `小米 YU7（${yu7.name}）`;

  const rows = [
    { cat: "basic", catLabel: "价格与基本面", param: "当前版本指导价", v1: `${i6.price} 万元`, v2: `${yu7.price} 万元`, win: i6.price < yu7.price ? "i6" : i6.price > yu7.price ? "yu7" : null },
    { cat: "basic", catLabel: "价格与基本面", param: "全系售价区间", v1: "24.98 — 26.98 万元", v2: "23.35 — 38.99 万元", win: null },
    { cat: "basic", catLabel: "价格与基本面", param: "车型定位", v1: "中大型五座家用纯电 SUV", v2: "中大型五座运动轿跑 SUV", win: null },

    { cat: "size", catLabel: "尺寸与空间", param: "车身长度", v1: "4950 mm", v2: "4999 mm", win: "yu7" },
    { cat: "size", catLabel: "尺寸与空间", param: "车身宽度", v1: "1935 mm", v2: "1996 mm（近 2 米超宽）", win: "yu7" },
    { cat: "size", catLabel: "尺寸与空间", param: "车身高度", v1: "1655 mm（头部空间更宽裕）", v2: "1600 mm（低趴运动姿态）", win: "i6" },
    { cat: "size", catLabel: "尺寸与空间", param: "轴距", v1: "3000 mm", v2: "3000 mm", win: null },
    { cat: "size", catLabel: "尺寸与空间", param: "风阻系数", v1: "0.218 Cd（极低风阻）", v2: "0.245 Cd", win: "i6" },
    { cat: "size", catLabel: "尺寸与空间", param: "储物亮点", v1: "电动前备箱 + 双层大后备厢 (>700L)", v2: "大容积前备箱 + 掀背式后备厢", win: "i6" },

    { cat: "battery", catLabel: "电池与补能", param: "高压平台", v1: "800V 高压平台", v2: "800V 碳化硅高压平台", win: null },
    { cat: "battery", catLabel: "电池与补能", param: "电池配置", v1: i6.battery, v2: yu7.battery, win: null },
    { cat: "battery", catLabel: "电池与补能", param: "CLTC 纯电续航", v1: `${i6.cltc} km`, v2: `${yu7.cltc} km`, win: i6.cltc > yu7.cltc ? "i6" : i6.cltc < yu7.cltc ? "yu7" : null },
    { cat: "battery", catLabel: "电池与补能", param: "快充补能效率", v1: i6.charge, v2: yu7.charge, win: "i6" },

    { cat: "power", catLabel: "动力与底盘", param: "驱动形式", v1: i6.drive, v2: yu7.drive, win: null },
    { cat: "power", catLabel: "动力与底盘", param: "最大综合功率", v1: `${i6.powerKw} kW`, v2: `${yu7.powerKw} kW`, win: i6.powerKw > yu7.powerKw ? "i6" : "yu7" },
    { cat: "power", catLabel: "动力与底盘", param: "峰值扭矩", v1: `${i6.torqueNm} N·m`, v2: `${yu7.torqueNm} N·m`, win: i6.torqueNm > yu7.torqueNm ? "i6" : "yu7" },
    { cat: "power", catLabel: "动力与底盘", param: "0-100 km/h 加速", v1: `${i6.accel} 秒`, v2: `${yu7.accel} 秒`, win: i6.accel < yu7.accel ? "i6" : "yu7" },
    { cat: "power", catLabel: "动力与底盘", param: "底盘悬挂", v1: "全铝前双叉臂后五连杆 + CDC（可选魔毯空悬）", v2: "前双叉臂后五连杆 + CDC（高配双腔闭式空悬）", win: null },

    { cat: "smart", catLabel: "座舱与智驾", param: "座舱芯片与系统", v1: "高通骁龙 8797 · 理想同学 MindGPT", v2: "高通骁龙 8 Gen3 · Xiaomi HyperOS 澎湃座舱", win: "i6" },
    { cat: "smart", catLabel: "座舱与智驾", param: "车内屏幕组合", v1: "29 寸 6K 前排一体屏 + 21 寸 4K 后排屏", v2: "天际屏全景显示 + 中控大屏 + 后排拓展屏", win: "i6" },
    { cat: "smart", catLabel: "座舱与智驾", param: "舒适豪华配置", v1: "主副驾零重力座椅 + 二排皇后座 + 冷冻车载冰箱", v2: "前排零重力座椅 + 运动包裹座椅 + 生态配件拓展", win: "i6" },
    { cat: "smart", catLabel: "座舱与智驾", param: "智驾传感器与算力", v1: "车顶激光雷达 + 马赫 M100 芯片 (1280 TOPS)", v2: "全系标配激光雷达 + 高算力智驾芯片", win: "i6" },
    { cat: "smart", catLabel: "座舱与智驾", param: "车身安全结构", v1: "堡垒安全车身", v2: "铠甲笼式车身 (90.2% 高强钢铝 + 2200MPa 防滚架)", win: "yu7" }
  ];

  const filtered = rows.filter((r) => {
    const matchCat = activeSpecCat === "all" || r.cat === activeSpecCat;
    const matchDiff = !diffOnly || r.v1 !== r.v2;
    return matchCat && matchDiff;
  });

  let html = "";
  let lastCat = "";
  filtered.forEach((r) => {
    if (r.catLabel !== lastCat) {
      html += `<div class="spec-cat-divider">${r.catLabel}</div>`;
      lastCat = r.catLabel;
    }
    const badge1 = r.win === "i6" ? `<span class="win-badge win-i6">占优</span>` : "";
    const badge2 = r.win === "yu7" ? `<span class="win-badge win-yu7">占优</span>` : "";
    html += `
      <div class="spec-row">
        <div class="cell-param">${r.param}</div>
        <div class="cell-val">${r.v1} ${badge1}</div>
        <div class="cell-val">${r.v2} ${badge2}</div>
      </div>
    `;
  });

  specTableBody.innerHTML = html;
}

function updateAllComparisons() {
  renderComparisonBars();
  renderRadarChart();
  renderSpecTable();
}

i6Select.addEventListener("change", updateAllComparisons);
yu7Select.addEventListener("change", updateAllComparisons);
diffOnlyToggle.addEventListener("change", (e) => {
  diffOnly = e.target.checked;
  renderSpecTable();
});

document.querySelectorAll(".cat-tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    document.querySelectorAll(".cat-tab").forEach((t) => t.classList.remove("active"));
    tab.classList.add("active");
    activeSpecCat = tab.dataset.cat;
    renderSpecTable();
  });
});

// Initialize Comparisons
updateAllComparisons();
