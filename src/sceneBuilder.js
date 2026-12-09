// 3D GTA Ocean View x Los Santos Holiday Diorama Builder (v2 — Realism, True Scale, Shadows & PBR Props)
// True 1:1 human-to-car-to-hotel scale (0.50 units), dynamic PCFSoft shadows, feathered alpha-cutout
// Ocean Drive palm trees, sculpted 3D Logitech G304 RGB mouse + Monster Energy can loot showcase,
// GTA VI sunset sky dome, and multi-burst bokeh fireworks.

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export class GTADioramaStage {
  constructor({ onProgress } = {}) {
    this.onProgress = onProgress || (() => {});
    this.root = new THREE.Group();
    this.skyDome = null;
    this.mixers = [];
    this.actions = { tommy: {}, cj: {} };
    this.currentAnim = { tommy: null, cj: null };
    this.characters = { tommy: null, cj: null };
    this.headBones = { tommy: null, cj: null };

    // Dynamic character walk interpolation (so CJ physically walks down the sidewalk!)
    this.charWalk = {
      active: false,
      charId: 'cj',
      fromX: 1.05,
      fromZ: -0.14,
      toX: 0.16,
      toZ: -0.16,
      startRotY: -Math.PI * 0.48,
      endRotY: -0.38,
      progress: 0,
      duration: 2.35
    };

    this.fireLight = null;
    this.signMeshes = [];
    this.lootGroup = null;
    this.missionRing = null;
    this.bulbMaterials = [];
    this.snowSystem = null;
    this.fireworks = [];
    this.elapsed = 0;
  }

  async load() {
    const manager = new THREE.LoadingManager();
    manager.onProgress = (_url, loaded, total) => {
      if (total > 0) this.onProgress(Math.min(99, Math.round((loaded / total) * 100)));
    };

    const loader = new GLTFLoader(manager);
    this.buildSunsetSkyDome();
    this.buildLightingAndHologramBase();
    this.buildRealisticOceanDrivePalms();
    this.buildGamerLootShowcase();
    this.buildNeonSnow();

    const [stageGltf, tommyGltf, cjGltf] = await Promise.all([
      loader.loadAsync('./models/ocean_view_stage.glb'),
      loader.loadAsync('./models/tommy_animated.glb'),
      loader.loadAsync('./models/cj_animated.glb')
    ]);

    this.setupOceanView(stageGltf);
    // Sidewalk Y = 0.09, Cars height = 0.39, Hotel doors height = 0.69 -> True human height = 0.50!
    this.setupCharacter('tommy', tommyGltf, { x: -0.34, yBase: 0.092, z: -0.16, rotY: 0.42, height: 0.50 });
    this.setupCharacter('cj', cjGltf, { x: 0.16, yBase: 0.092, z: -0.16, rotY: -0.38, height: 0.50 });

    this.onProgress(100);
    return this.root;
  }

  setSkyVisible(visible) {
    if (this.skyDome) this.skyDome.visible = visible;
  }

  buildSunsetSkyDome() {
    // GTA VI / Vice City sunset gradient sky dome (visible in Free 3D, hidden in transparent AR camera mode)
    const canvas = document.createElement('canvas');
    canvas.width = 32;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0.0, '#050816');
    grad.addColorStop(0.32, '#141238');
    grad.addColorStop(0.46, '#4c1c5c');
    grad.addColorStop(0.54, '#b82973');
    grad.addColorStop(0.60, '#ff6b4a');
    grad.addColorStop(0.66, '#ffae52');
    grad.addColorStop(0.75, '#121830');
    grad.addColorStop(1.0, '#050814');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 32, 512);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const skyGeo = new THREE.SphereGeometry(65, 24, 20);
    const skyMat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, depthWrite: false });
    this.skyDome = new THREE.Mesh(skyGeo, skyMat);
    this.root.add(this.skyDome);
  }

  createSoftGlowTexture() {
    if (this._glowTex) return this._glowTex;
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.35, 'rgba(255,255,255,0.72)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
    this._glowTex = new THREE.CanvasTexture(canvas);
    return this._glowTex;
  }

  createPalmFrondTexture() {
    if (this._palmTex) return this._palmTex;
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, 256, 512);

    // Central rachis (spine)
    const spineGrad = ctx.createLinearGradient(0, 512, 0, 10);
    spineGrad.addColorStop(0, '#2d6a32');
    spineGrad.addColorStop(1, '#58b347');
    ctx.strokeStyle = spineGrad;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(128, 508);
    ctx.lineTo(128, 14);
    ctx.stroke();

    // 30 pairs of feathered tropical leaflets
    const pairs = 30;
    for (let i = 0; i < pairs; i++) {
      const t = i / (pairs - 1); // 0 at base, 1 at tip
      const y = 495 - t * 470;
      const profile = Math.sin(Math.pow(t, 0.72) * Math.PI * 0.96);
      const span = 18 + profile * 102;
      const droop = 12 + profile * 34;

      for (const side of [-1, 1]) {
        const g = ctx.createLinearGradient(128, y, 128 + side * span, y + droop);
        g.addColorStop(0, '#1e5e2f');
        g.addColorStop(0.55, '#2b8a3e');
        g.addColorStop(1, '#52b755');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(128, y);
        ctx.quadraticCurveTo(128 + side * span * 0.55, y - 8, 128 + side * span, y + droop);
        ctx.quadraticCurveTo(128 + side * span * 0.48, y + 6, 128, y + 7);
        ctx.closePath();
        ctx.fill();
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    this._palmTex = tex;
    return tex;
  }

  createMonsterCanTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');

    // Matte black aluminum body
    ctx.fillStyle = '#0a0d12';
    ctx.fillRect(0, 0, 256, 256);

    // Top and bottom silver/green accent bands
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(0, 0, 256, 16);
    ctx.fillRect(0, 240, 256, 16);
    ctx.fillStyle = '#39ff14';
    ctx.fillRect(0, 16, 256, 4);

    // Glowing neon green triple claw slashes (Grove St / Energy aesthetic)
    ctx.shadowColor = '#39ff14';
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#39ff14';
    const xs = [104, 128, 152];
    xs.forEach((x, idx) => {
      ctx.beginPath();
      ctx.moveTo(x - 8, 52 + idx * 3);
      ctx.lineTo(x + 9, 48 + idx * 3);
      ctx.lineTo(x + 3, 125);
      ctx.lineTo(x + 7, 198);
      ctx.lineTo(x - 3, 130);
      ctx.closePath();
      ctx.fill();
    });

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  buildLightingAndHologramBase() {
    // Rich Vice City Golden-Hour + Neon Night Contrast
    const hemi = new THREE.HemisphereLight(0xffb8e6, 0x102542, 1.15);
    this.root.add(hemi);

    const sun = new THREE.DirectionalLight(0xffc078, 2.35);
    sun.position.set(4.5, 7.8, 5.5);
    sun.castShadow = true;
    sun.shadow.mapSize.width = 1024;
    sun.shadow.mapSize.height = 1024;
    sun.shadow.camera.near = 0.5;
    sun.shadow.camera.far = 24;
    sun.shadow.camera.left = -5.5;
    sun.shadow.camera.right = 5.5;
    sun.shadow.camera.top = 5.5;
    sun.shadow.camera.bottom = -5.5;
    sun.shadow.bias = -0.0008;
    this.root.add(sun);

    // Ocean View Cyan Sign Wash
    const oceanNeon = new THREE.PointLight(0x00f5ff, 3.6, 8);
    oceanNeon.position.set(0, 2.1, -0.75);
    this.root.add(oceanNeon);

    // Warm Rim Light on Characters
    const vicePink = new THREE.PointLight(0xff2a85, 2.5, 7);
    vicePink.position.set(-2.2, 1.4, 1.6);
    this.root.add(vicePink);

    this.fireLight = new THREE.PointLight(0xff6b00, 2.6, 4.8);
    this.fireLight.position.set(0.62, 0.48, 0.68);
    this.root.add(this.fireLight);

    // Sleek Holographic Gift-Box Base Plate matching 50x30 cm blue-taped box lid
    const baseW = 9.2;
    const baseD = 5.6;
    const baseGeo = new THREE.BoxGeometry(baseW, 0.12, baseD);
    const baseMat = new THREE.MeshStandardMaterial({
      color: 0x061224,
      roughness: 0.28,
      metalness: 0.78
    });
    const baseMesh = new THREE.Mesh(baseGeo, baseMat);
    baseMesh.position.y = -0.06;
    baseMesh.receiveShadow = true;
    this.root.add(baseMesh);

    const rimGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(baseW + 0.06, 0.14, baseD + 0.06));
    const rimMat = new THREE.LineBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.9 });
    const rimLines = new THREE.LineSegments(rimGeo, rimMat);
    rimLines.position.y = -0.05;
    this.root.add(rimLines);

    // Subtle, proportional GTA Vice City Mission Marker (no longer washing out the whole street!)
    const cylGeo = new THREE.CylinderGeometry(0.56, 0.56, 0.22, 36, 1, true);
    const cylMat = new THREE.MeshBasicMaterial({
      color: 0xff0088,
      transparent: true,
      opacity: 0.15,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    this.missionRing = new THREE.Mesh(cylGeo, cylMat);
    this.missionRing.position.set(-0.09, 0.20, -0.10);
    this.root.add(this.missionRing);

    const ringDisc = new THREE.Mesh(
      new THREE.RingGeometry(0.50, 0.57, 40),
      new THREE.MeshBasicMaterial({
        color: 0x00f5ff,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.7
      })
    );
    ringDisc.rotation.x = -Math.PI / 2;
    ringDisc.position.set(-0.09, 0.098, -0.10);
    this.root.add(ringDisc);
  }

  buildRealisticOceanDrivePalms() {
    const frondTex = this.createPalmFrondTexture();
    const frondMat = new THREE.MeshStandardMaterial({
      map: frondTex,
      alphaTest: 0.22,
      side: THREE.DoubleSide,
      roughness: 0.62,
      metalness: 0.05
    });

    const trunkMat = new THREE.MeshStandardMaterial({
      color: 0x5c402c,
      roughness: 0.88
    });
    const coconutMat = new THREE.MeshStandardMaterial({ color: 0x3b2313, roughness: 0.7 });

    const bulbColors = [0xffd166, 0x00f5ff, 0xff2a85, 0x39ff14];
    bulbColors.forEach((hex) => {
      this.bulbMaterials.push(new THREE.MeshBasicMaterial({ color: hex }));
    });

    // Build arched curved ribbon geometry for realistic drooping palm fronds
    const createCurvedFrondGeo = (width = 0.42, length = 1.12) => {
      const geo = new THREE.PlaneGeometry(width, length, 2, 8);
      geo.translate(0, length * 0.5, 0); // pivot at stem base
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const y = pos.getY(i);
        const t = y / length;
        // Arch outward along Y and droop downward along Z, with V-crease on center rib
        const archZ = -Math.pow(t, 2.05) * 0.44 - Math.abs(x) * 0.14;
        const reachY = y * (1 - 0.14 * t * t);
        pos.setXYZ(i, x, reachY, archZ);
      }
      geo.computeVertexNormals();
      return geo;
    };

    const frondGeo = createCurvedFrondGeo();

    // Positioned naturally along Ocean Drive sidewalk edges without blocking hotel entrance
    const palmConfigs = [
      { x: -2.45, z: -0.15, scale: 0.92, lean: 0.15 },
      { x: 2.45, z: -0.15, scale: 0.92, lean: -0.15 },
      { x: -3.75, z: 1.65, scale: 1.0, lean: 0.18 },
      { x: 3.75, z: 1.65, scale: 1.0, lean: -0.18 }
    ];

    palmConfigs.forEach((cfg, pIdx) => {
      const palm = new THREE.Group();
      const segs = 9;
      let curX = 0;
      let curY = 0;

      for (let i = 0; i < segs; i++) {
        const t = i / segs;
        const rBot = 0.082 * (1 - t * 0.42);
        const rTop = 0.074 * (1 - t * 0.42);
        const segH = 0.24;
        const seg = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, segH, 9), trunkMat);
        curX += cfg.lean * 0.035 * (i + 1) * 0.25;
        seg.position.set(curX, curY + segH * 0.5, 0);
        seg.rotation.z = -cfg.lean * (i * 0.042);
        seg.castShadow = true;
        palm.add(seg);

        // Delicate spiral Christmas fairy lights up the trunk
        for (let b = 0; b < 2; b++) {
          const ang = (i * 2 + b) * 1.15;
          const bulb = new THREE.Mesh(
            new THREE.SphereGeometry(0.024, 6, 6),
            this.bulbMaterials[(i + b + pIdx) % this.bulbMaterials.length]
          );
          bulb.position.set(
            curX + Math.cos(ang) * (rBot + 0.015),
            curY + (b === 0 ? 0.08 : 0.18),
            Math.sin(ang) * (rBot + 0.015)
          );
          palm.add(bulb);
        }

        curY += segH - 0.012;
      }

      const crown = new THREE.Group();
      crown.position.set(curX, curY, 0);

      // 3 coconuts under the crown
      for (let c = 0; c < 3; c++) {
        const ca = (c / 3) * Math.PI * 2;
        const coco = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), coconutMat);
        coco.position.set(Math.cos(ca) * 0.055, -0.04, Math.sin(ca) * 0.055);
        crown.add(coco);
      }

      // 13 layered feathered fronds (upper + lower tiers)
      const totalFronds = 13;
      for (let f = 0; f < totalFronds; f++) {
        const tier = f % 2;
        const yaw = (f / totalFronds) * Math.PI * 2 + pIdx * 0.4;
        const holder = new THREE.Group();
        holder.rotation.y = yaw;

        const frondMesh = new THREE.Mesh(frondGeo, frondMat);
        // Tilt outward from vertical crown
        frondMesh.rotation.x = 1.05 + tier * 0.28;
        frondMesh.scale.setScalar(tier === 0 ? 1.0 : 0.86);
        frondMesh.castShadow = true;
        holder.add(frondMesh);
        crown.add(holder);
      }

      palm.add(crown);
      palm.position.set(cfg.x, 0.06, cfg.z);
      palm.scale.setScalar(cfg.scale);
      this.root.add(palm);
    });
  }

  buildGamerLootShowcase() {
    // Realistic 3D GTA Loot Showcase:
    // 1) Wireless Logitech G304-style RGB Gaming Mouse
    // 2) Matte-black & neon-green Monster Energy Can
    // 3) Festive Golden-Ribbon Gift Pack
    this.lootGroup = new THREE.Group();
    this.lootGroup.position.set(-0.09, 0.25, 0.14);
    this.lootGroup.visible = false;

    // Glowing holographic turntable ring
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.20, 0.008, 8, 36),
      new THREE.MeshBasicMaterial({ color: 0x39ff14 })
    );
    ring.rotation.x = Math.PI / 2;
    this.lootGroup.add(ring);

    const innerDisc = new THREE.Mesh(
      new THREE.CircleGeometry(0.19, 32),
      new THREE.MeshBasicMaterial({
        color: 0x00f5ff,
        transparent: true,
        opacity: 0.18,
        side: THREE.DoubleSide
      })
    );
    innerDisc.rotation.x = -Math.PI / 2;
    this.lootGroup.add(innerDisc);

    // --- Item 1: Wireless Logitech G304 Gamer Mouse (left-front) ---
    const mouseGroup = new THREE.Group();
    mouseGroup.position.set(-0.075, 0.045, 0.03);
    mouseGroup.rotation.y = 0.35;

    const shellMat = new THREE.MeshStandardMaterial({
      color: 0x161922,
      roughness: 0.28,
      metalness: 0.45
    });
    const mouseBody = new THREE.Mesh(new THREE.SphereGeometry(0.055, 16, 14), shellMat);
    mouseBody.scale.set(0.76, 0.52, 1.32);
    mouseGroup.add(mouseBody);

    // Scroll wheel + RGB cyan DPI/G-logo glow
    const wheel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.011, 0.011, 0.009, 12),
      new THREE.MeshBasicMaterial({ color: 0x00f5ff })
    );
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(0, 0.025, -0.032);
    mouseGroup.add(wheel);

    const rgbArc = new THREE.Mesh(
      new THREE.TorusGeometry(0.032, 0.0035, 6, 20, Math.PI),
      new THREE.MeshBasicMaterial({ color: 0x00f5ff })
    );
    rgbArc.rotation.x = Math.PI / 2;
    rgbArc.position.set(0, 0.008, 0.032);
    mouseGroup.add(rgbArc);

    const gLogo = new THREE.Mesh(
      new THREE.RingGeometry(0.007, 0.012, 16),
      new THREE.MeshBasicMaterial({ color: 0x00f5ff, side: THREE.DoubleSide })
    );
    gLogo.rotation.x = -Math.PI / 2 + 0.25;
    gLogo.position.set(0, 0.027, 0.022);
    mouseGroup.add(gLogo);
    this.lootGroup.add(mouseGroup);

    // --- Item 2: Monster Energy Can (right-back) ---
    const canGroup = new THREE.Group();
    canGroup.position.set(0.075, 0.08, -0.02);
    canGroup.rotation.z = -0.08;

    const canTex = this.createMonsterCanTexture();
    const canBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.036, 0.135, 20, 1, true),
      new THREE.MeshStandardMaterial({
        map: canTex,
        roughness: 0.24,
        metalness: 0.72
      })
    );
    canGroup.add(canBody);

    const aluminumMat = new THREE.MeshStandardMaterial({
      color: 0xd1d5db,
      roughness: 0.18,
      metalness: 0.92
    });
    const canTop = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.036, 0.012, 20), aluminumMat);
    canTop.position.y = 0.072;
    const canBot = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.032, 0.01, 20), aluminumMat);
    canBot.position.y = -0.071;
    canGroup.add(canTop, canBot);
    this.lootGroup.add(canGroup);

    // --- Item 3: Mini Gold-Ribbon Christmas Candy/Gift Pack ---
    const candyBox = new THREE.Group();
    candyBox.position.set(0.01, 0.038, 0.065);
    candyBox.rotation.y = -0.4;
    const redBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.065, 0.052, 0.065),
      new THREE.MeshStandardMaterial({ color: 0xd90429, roughness: 0.35, metalness: 0.3 })
    );
    const goldRib1 = new THREE.Mesh(
      new THREE.BoxGeometry(0.068, 0.055, 0.014),
      new THREE.MeshStandardMaterial({ color: 0xffd166, roughness: 0.2, metalness: 0.85 })
    );
    const goldRib2 = new THREE.Mesh(
      new THREE.BoxGeometry(0.014, 0.055, 0.068),
      new THREE.MeshStandardMaterial({ color: 0xffd166, roughness: 0.2, metalness: 0.85 })
    );
    candyBox.add(redBox, goldRib1, goldRib2);
    this.lootGroup.add(candyBox);

    this.root.add(this.lootGroup);
  }

  buildNeonSnow() {
    const count = 130;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const palette = [
      new THREE.Color(0xffffff),
      new THREE.Color(0x7df9ff),
      new THREE.Color(0xff99e6),
      new THREE.Color(0xffe082)
    ];

    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 8.4;
      positions[i * 3 + 1] = Math.random() * 4.2 + 0.25;
      // Keep snow behind immediate foreground lens (z < 1.1) so bokeh stays delicate
      positions[i * 3 + 2] = -2.8 + Math.random() * 3.8;
      const c = palette[i % palette.length];
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.PointsMaterial({
      size: 0.065,
      map: this.createSoftGlowTexture(),
      vertexColors: true,
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.snowSystem = new THREE.Points(geo, mat);
    this.root.add(this.snowSystem);
  }

  setupOceanView(stageGltf) {
    const stage = stageGltf.scene;
    stage.rotation.y = Math.PI / 2;
    stage.updateMatrixWorld(true);

    const stBox = new THREE.Box3().setFromObject(stage);
    const stSize = new THREE.Vector3();
    stBox.getSize(stSize);
    const stageScale = 10.4 / Math.max(stSize.x, stSize.z);
    stage.scale.setScalar(stageScale);
    stage.updateMatrixWorld(true);

    const stBox2 = new THREE.Box3().setFromObject(stage);
    const stCenter = new THREE.Vector3();
    stBox2.getCenter(stCenter);
    stage.position.x += -stCenter.x;
    stage.position.y += -stBox2.min.y;
    stage.position.z += -stCenter.z - 0.45;

    stage.traverse((obj) => {
      if (obj.isMesh) {
        const mName = (obj.material?.name || '').toLowerCase();
        // Hide leftover static floating shotgun from original Tommy_Vice_City
        if (mName === 'material.001') {
          obj.visible = false;
          return;
        }
        obj.receiveShadow = true;
        if (mName.includes('hermes') || mName.includes('chassis') || mName.includes('hedge')) {
          obj.castShadow = true;
        }
        if (obj.material) {
          if (mName.includes('signboard')) {
            obj.material.emissive = new THREE.Color(0x00f5d4);
            obj.material.emissiveIntensity = 2.1;
            this.signMeshes.push(obj);
          } else if (mName.includes('fire')) {
            obj.material.emissive = new THREE.Color(0xff5400);
            obj.material.emissiveIntensity = 2.6;
          } else if (mName.includes('road')) {
            // Subtle wet Vice City night-asphalt sheen
            obj.material.roughness = 0.34;
            obj.material.metalness = 0.22;
          }
        }
      }
    });

    this.root.add(stage);
  }

  setupCharacter(id, gltf, { x, yBase = 0.092, z, rotY, height = 0.50 }) {
    const model = gltf.scene;
    this.root.add(model);

    model.traverse((o) => {
      if (o.isMesh) {
        o.frustumCulled = false;
        o.castShadow = true;
        o.receiveShadow = true;
      }
      if (o.isBone && o.name.includes('HeadTop_End')) {
        this.headBones[id] = o;
      } else if (o.isBone && !this.headBones[id] && o.name.includes('Head')) {
        this.headBones[id] = o;
      }
    });

    const mixer = new THREE.AnimationMixer(model);
    this.mixers.push(mixer);
    gltf.animations.forEach((clip) => {
      this.actions[id][clip.name] = mixer.clipAction(clip);
    });

    const idleClip = gltf.animations[0];
    if (idleClip) {
      const act = this.actions[id][idleClip.name];
      act.play();
      mixer.update(0.016);
    }
    this.root.updateMatrixWorld(true);
    model.updateMatrixWorld(true);

    const measureBones = () => {
      let minY = Infinity;
      let maxY = -Infinity;
      const v = new THREE.Vector3();
      model.traverse((o) => {
        if (o.isBone && o.name.includes('mixamorig')) {
          o.getWorldPosition(v);
          if (v.y < minY) minY = v.y;
          if (v.y > maxY) maxY = v.y;
        }
      });
      return { minY, maxY, height: maxY - minY };
    };

    const b1 = measureBones();
    model.scale.multiplyScalar(height / Math.max(b1.height, 0.0001));
    model.updateMatrixWorld(true);

    const b2 = measureBones();
    model.position.set(x, model.position.y - b2.minY + yBase, z);
    model.rotation.y = rotY;
    model.updateMatrixWorld(true);

    this.characters[id] = model;
    this.playAnimation(id, 'Idle');
  }

  // Physically walk CJ along the Ocean View sidewalk toward Tommy during Line 1
  triggerCJWalkEntrance() {
    const cj = this.characters.cj;
    if (!cj) return;
    cj.position.x = 1.05;
    cj.position.z = -0.14;
    cj.rotation.y = -Math.PI * 0.48;
    this.charWalk.active = true;
    this.charWalk.progress = 0;
    this.playAnimation('cj', 'Walking');
  }

  resetCharacterPositions() {
    this.charWalk.active = false;
    if (this.characters.tommy) {
      this.characters.tommy.position.x = -0.34;
      this.characters.tommy.position.z = -0.16;
      this.characters.tommy.rotation.y = 0.42;
    }
    if (this.characters.cj) {
      this.characters.cj.position.x = 0.16;
      this.characters.cj.position.z = -0.16;
      this.characters.cj.rotation.y = -0.38;
    }
  }

  playAnimation(charId, clipName, { loopOnce = false } = {}) {
    const charActions = this.actions[charId];
    if (!charActions || !charActions[clipName]) return;
    const prevName = this.currentAnim[charId];
    if (prevName === clipName && !loopOnce) return;

    if (prevName && charActions[prevName]) {
      charActions[prevName].fadeOut(0.24);
    }

    const nextAction = charActions[clipName];
    nextAction.reset();
    nextAction.setLoop(loopOnce ? THREE.LoopOnce : THREE.LoopRepeat, loopOnce ? 1 : Infinity);
    nextAction.clampWhenFinished = loopOnce;
    nextAction.fadeIn(0.24).play();
    this.currentAnim[charId] = clipName;
  }

  setLootVisible(visible) {
    if (this.lootGroup) {
      this.lootGroup.visible = visible;
    }
  }

  getCharacterHeadWorldPosition(charId, outVec = new THREE.Vector3()) {
    const bone = this.headBones[charId];
    if (bone) {
      bone.getWorldPosition(outVec);
      outVec.y += 0.08;
      return outVec;
    }
    const char = this.characters[charId];
    if (char) {
      char.getWorldPosition(outVec);
      outVec.y += 0.56;
    }
    return outVec;
  }

  launchFireworks(burstCount = 3) {
    const colors = [0x00f5ff, 0xff2a85, 0x39ff14, 0xffd166, 0xff7b00];
    for (let b = 0; b < burstCount; b++) {
      const particleCount = 48;
      const positions = new Float32Array(particleCount * 3);
      const velocities = [];
      const origin = new THREE.Vector3(
        (Math.random() - 0.5) * 4.4,
        1.7 + Math.random() * 1.1,
        -0.8 + (Math.random() - 0.5) * 1.2
      );

      for (let i = 0; i < particleCount; i++) {
        positions[i * 3] = origin.x;
        positions[i * 3 + 1] = origin.y;
        positions[i * 3 + 2] = origin.z;

        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const speed = 0.65 + Math.random() * 1.35;
        velocities.push(
          new THREE.Vector3(
            speed * Math.sin(phi) * Math.cos(theta),
            speed * Math.cos(phi) + 0.35,
            speed * Math.sin(phi) * Math.sin(theta)
          )
        );
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const mat = new THREE.PointsMaterial({
        size: 0.16,
        map: this.createSoftGlowTexture(),
        color: colors[(b + Math.floor(Math.random() * colors.length)) % colors.length],
        transparent: true,
        opacity: 1.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const pts = new THREE.Points(geo, mat);
      this.root.add(pts);
      this.fireworks.push({ pts, velocities, age: 0, maxAge: 1.75 });
    }
  }

  update(dt) {
    this.elapsed += dt;
    this.mixers.forEach((m) => m.update(dt));

    // Update CJ physical sidewalk walk-in
    if (this.charWalk.active && this.characters.cj) {
      this.charWalk.progress += dt / this.charWalk.duration;
      const t = Math.min(1, this.charWalk.progress);
      const smooth = t * t * (3 - 2 * t);
      const cj = this.characters.cj;
      cj.position.x = THREE.MathUtils.lerp(this.charWalk.fromX, this.charWalk.toX, smooth);
      cj.position.z = THREE.MathUtils.lerp(this.charWalk.fromZ, this.charWalk.toZ, smooth);
      // Turn smoothly toward Tommy in the last 30% of the walk
      const turnT = Math.max(0, (t - 0.68) / 0.32);
      cj.rotation.y = THREE.MathUtils.lerp(this.charWalk.startRotY, this.charWalk.endRotY, turnT);
      if (t >= 1) {
        this.charWalk.active = false;
        this.playAnimation('cj', 'Idle');
      }
    }

    // Pulse Ocean View neon sign & fire flicker
    const pulse = 1.9 + Math.sin(this.elapsed * 3.8) * 0.35;
    this.signMeshes.forEach((m) => {
      if (m.material) m.material.emissiveIntensity = pulse;
    });

    if (this.fireLight) {
      this.fireLight.intensity = 2.4 + Math.sin(this.elapsed * 17.0) * 0.55 + Math.cos(this.elapsed * 29.0) * 0.35;
    }

    if (this.missionRing) {
      this.missionRing.rotation.y += dt * 0.9;
      this.missionRing.material.opacity = 0.12 + Math.sin(this.elapsed * 3.0) * 0.04;
    }

    if (this.lootGroup && this.lootGroup.visible) {
      this.lootGroup.rotation.y += dt * 1.45;
      this.lootGroup.position.y = 0.24 + Math.sin(this.elapsed * 3.2) * 0.025;
    }

    // Twinkle palm Christmas lights
    this.bulbMaterials.forEach((mat, idx) => {
      const bright = 0.65 + 0.35 * Math.sin(this.elapsed * 5.0 + idx * 1.6);
      mat.opacity = bright;
      mat.transparent = true;
    });

    // Drift neon snow
    if (this.snowSystem) {
      const posAttr = this.snowSystem.geometry.attributes.position;
      for (let i = 0; i < posAttr.count; i++) {
        let y = posAttr.getY(i) - dt * 0.36;
        let x = posAttr.getX(i) + Math.sin(this.elapsed * 1.4 + i) * dt * 0.08;
        if (y < 0.08) y = 4.3;
        posAttr.setXYZ(i, x, y, posAttr.getZ(i));
      }
      posAttr.needsUpdate = true;
    }

    // Update 3D fireworks bursts
    for (let i = this.fireworks.length - 1; i >= 0; i--) {
      const fw = this.fireworks[i];
      fw.age += dt;
      if (fw.age >= fw.maxAge) {
        this.root.remove(fw.pts);
        fw.pts.geometry.dispose();
        fw.pts.material.dispose();
        this.fireworks.splice(i, 1);
        continue;
      }
      const posAttr = fw.pts.geometry.attributes.position;
      for (let p = 0; p < fw.velocities.length; p++) {
        const v = fw.velocities[p];
        v.y -= dt * 1.5;
        posAttr.setXYZ(
          p,
          posAttr.getX(p) + v.x * dt,
          posAttr.getY(p) + v.y * dt,
          posAttr.getZ(p) + v.z * dt
        );
      }
      posAttr.needsUpdate = true;
      fw.pts.material.opacity = Math.max(0, 1 - fw.age / fw.maxAge);
    }
  }
}
