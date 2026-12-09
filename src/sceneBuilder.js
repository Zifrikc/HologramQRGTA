// 3D GTA Ocean View x Los Santos Holiday Diorama Builder
// Builds the complete interactive hologram stage, rigged Tommy & CJ, procedural neon Christmas palms,
// spinning Gamer/Monster loot crate, holographic blue box-lid rim, snow particles, and 3D fireworks.

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export class GTADioramaStage {
  constructor({ onProgress } = {}) {
    this.onProgress = onProgress || (() => {});
    this.root = new THREE.Group();
    this.mixers = [];
    this.actions = { tommy: {}, cj: {} };
    this.currentAnim = { tommy: null, cj: null };
    this.characters = { tommy: null, cj: null };
    this.headBones = { tommy: null, cj: null };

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
    this.buildLightingAndHologramBase();
    this.buildFestiveNeonPalms();
    this.buildGamerLootPickup();
    this.buildNeonSnow();

    const [stageGltf, tommyGltf, cjGltf] = await Promise.all([
      loader.loadAsync('./models/ocean_view_stage.glb'),
      loader.loadAsync('./models/tommy_animated.glb'),
      loader.loadAsync('./models/cj_animated.glb')
    ]);

    await this.setupAsync(stageGltf, tommyGltf, cjGltf);
    this.onProgress(100);
    return this.root;
  }

  createSoftGlowTexture() {
    if (this._glowTex) return this._glowTex;
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.35, 'rgba(255,255,255,0.75)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
    this._glowTex = new THREE.CanvasTexture(canvas);
    return this._glowTex;
  }

  async setupAsync(stageGltf, tommyGltf, cjGltf) {
    this.setupOceanView(stageGltf);
    this.setupCharacter('tommy', tommyGltf, { x: -0.52, z: 0.28, rotY: 0.36 });
    this.setupCharacter('cj', cjGltf, { x: 0.44, z: 0.28, rotY: -0.36 });
  }

  buildLightingAndHologramBase() {
    // GTA V Golden-Pink Sunset + Vice City Electric Blue/Cyan Lighting
    const hemi = new THREE.HemisphereLight(0xffaae5, 0x0e2a47, 1.45);
    this.root.add(hemi);

    const sun = new THREE.DirectionalLight(0xffbe76, 2.25);
    sun.position.set(6, 11, 8);
    this.root.add(sun);

    const oceanNeon = new THREE.PointLight(0x00f0ff, 4.5, 14);
    oceanNeon.position.set(0, 3.2, -2.2);
    this.root.add(oceanNeon);

    const vicePink = new THREE.PointLight(0xff007f, 3.4, 12);
    vicePink.position.set(-3.2, 2.2, 2.5);
    this.root.add(vicePink);

    this.fireLight = new THREE.PointLight(0xff6b00, 2.8, 7);
    this.fireLight.position.set(2.1, 0.8, 0.4);
    this.root.add(this.fireLight);

    // Electric-Blue Hologram Box Lid Platform (5:3 ratio matching the 50x30 cm blue-taped gift box)
    const baseW = 10.6;
    const baseD = 6.4;
    const baseGeo = new THREE.BoxGeometry(baseW, 0.14, baseD);
    const baseMat = new THREE.MeshStandardMaterial({
      color: 0x07172e,
      roughness: 0.32,
      metalness: 0.72
    });
    const baseMesh = new THREE.Mesh(baseGeo, baseMat);
    baseMesh.position.y = -0.08;
    this.root.add(baseMesh);

    // Glowing electric-blue border tape accent
    const rimGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(baseW + 0.08, 0.16, baseD + 0.08));
    const rimMat = new THREE.LineBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.95 });
    const rimLines = new THREE.LineSegments(rimGeo, rimMat);
    rimLines.position.y = -0.07;
    this.root.add(rimLines);

    // Classic GTA Vice City glowing pink/cyan Mission Cylinder Marker under characters
    const cylGeo = new THREE.CylinderGeometry(1.18, 1.18, 0.48, 36, 1, true);
    const cylMat = new THREE.MeshBasicMaterial({
      color: 0xff0099,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    this.missionRing = new THREE.Mesh(cylGeo, cylMat);
    this.missionRing.position.set(-0.02, 0.24, 0.28);
    this.root.add(this.missionRing);

    const ringDiscGeo = new THREE.RingGeometry(0.98, 1.18, 40);
    const ringDiscMat = new THREE.MeshBasicMaterial({
      color: 0x00f5ff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.75
    });
    const ringDisc = new THREE.Mesh(ringDiscGeo, ringDiscMat);
    ringDisc.rotation.x = -Math.PI / 2;
    ringDisc.position.set(-0.02, 0.015, 0.28);
    this.root.add(ringDisc);
  }

  buildFestiveNeonPalms() {
    // Procedural tropical GTA palm trees wrapped in glowing Christmas lights flanking Ocean View & box corners
    const palmConfigs = [
      { x: -1.95, z: 0.38, scale: 0.96, lean: 0.14 },
      { x: 2.15, z: 0.38, scale: 0.96, lean: -0.14 },
      { x: -4.25, z: 2.05, scale: 1.05, lean: 0.16 },
      { x: 4.25, z: 2.05, scale: 1.05, lean: -0.16 }
    ];

    const bulbColors = [0x00f5ff, 0xff007f, 0x39ff14, 0xffd700];
    bulbColors.forEach((hex) => {
      this.bulbMaterials.push(
        new THREE.MeshBasicMaterial({ color: hex })
      );
    });

    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4a2e1b, roughness: 0.85 });
    const leafMat = new THREE.MeshStandardMaterial({
      color: 0x0fa968,
      emissive: 0x043822,
      roughness: 0.55,
      side: THREE.DoubleSide
    });

    palmConfigs.forEach((cfg, pIdx) => {
      const palm = new THREE.Group();
      const segs = 7;
      let curX = 0;
      let curY = 0;
      for (let i = 0; i < segs; i++) {
        const rBot = 0.13 * (1 - i * 0.08);
        const rTop = 0.11 * (1 - i * 0.08);
        const segGeo = new THREE.CylinderGeometry(rTop, rBot, 0.36, 8);
        const seg = new THREE.Mesh(segGeo, trunkMat);
        curX += cfg.lean * 0.055 * (i + 1) * 0.3;
        seg.position.set(curX, curY + 0.18, 0);
        seg.rotation.z = -cfg.lean * (i * 0.06);
        palm.add(seg);

        // Spiral Christmas bulb on trunk
        const bulbGeo = new THREE.SphereGeometry(0.048, 8, 8);
        const bMat = this.bulbMaterials[(i + pIdx) % this.bulbMaterials.length];
        const bulb = new THREE.Mesh(bulbGeo, bMat);
        const ang = i * 1.35;
        bulb.position.set(
          curX + Math.cos(ang) * (rBot + 0.03),
          curY + 0.18,
          Math.sin(ang) * (rBot + 0.03)
        );
        palm.add(bulb);

        curY += 0.34;
      }

      // Palm crown fronds
      const crown = new THREE.Group();
      crown.position.set(curX, curY, 0);
      const frondCount = 7;
      for (let f = 0; f < frondCount; f++) {
        const angle = (f / frondCount) * Math.PI * 2 + pIdx * 0.5;
        const frondGroup = new THREE.Group();
        frondGroup.rotation.y = angle;

        const frondGeo = new THREE.ConeGeometry(0.24, 1.25, 4);
        frondGeo.scale(1, 1, 0.18);
        const frond = new THREE.Mesh(frondGeo, leafMat);
        frond.rotation.z = -1.08;
        frond.position.set(0.55, -0.05, 0);
        frondGroup.add(frond);
        crown.add(frondGroup);
      }
      palm.add(crown);
      palm.position.set(cfg.x, 0, cfg.z);
      palm.scale.setScalar(cfg.scale);
      this.root.add(palm);
    });
  }

  buildGamerLootPickup() {
    // Floating GTA Collectible Pickup (Monster Energy green + Gamer precision cyan gift cube)
    this.lootGroup = new THREE.Group();
    this.lootGroup.position.set(-0.04, 0.36, 0.85);
    this.lootGroup.visible = false;

    const boxGeo = new THREE.BoxGeometry(0.24, 0.24, 0.24);
    const boxMat = new THREE.MeshStandardMaterial({
      color: 0x111827,
      emissive: 0x39ff14,
      emissiveIntensity: 0.65,
      roughness: 0.25,
      metalness: 0.8
    });
    const giftCube = new THREE.Mesh(boxGeo, boxMat);
    this.lootGroup.add(giftCube);

    // Ribbon cross
    const rib1 = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.26, 0.055),
      new THREE.MeshBasicMaterial({ color: 0x00f5ff })
    );
    const rib2 = new THREE.Mesh(
      new THREE.BoxGeometry(0.055, 0.26, 0.26),
      new THREE.MeshBasicMaterial({ color: 0xff0080 })
    );
    this.lootGroup.add(rib1, rib2);

    // Aura ring around pickup
    const aura = new THREE.Mesh(
      new THREE.TorusGeometry(0.23, 0.015, 8, 28),
      new THREE.MeshBasicMaterial({ color: 0x39ff14 })
    );
    aura.rotation.x = Math.PI / 2;
    this.lootGroup.add(aura);

    this.root.add(this.lootGroup);
  }

  buildNeonSnow() {
    const count = 160;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const palette = [
      new THREE.Color(0xffffff),
      new THREE.Color(0x00f5ff),
      new THREE.Color(0xff77e9),
      new THREE.Color(0x9effa9)
    ];

    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 9.6;
      positions[i * 3 + 1] = Math.random() * 4.8 + 0.2;
      // Keep snow within [-3.2, +1.8] so particles never clip right into the camera lens at z~3.6
      positions[i * 3 + 2] = -3.2 + Math.random() * 5.0;
      const c = palette[i % palette.length];
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.PointsMaterial({
      size: 0.11,
      map: this.createSoftGlowTexture(),
      vertexColors: true,
      transparent: true,
      opacity: 0.88,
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
      if (obj.isMesh && obj.material) {
        const mName = (obj.material.name || '').toLowerCase();
        if (mName.includes('signboard')) {
          obj.material.emissive = new THREE.Color(0x00f5d4);
          obj.material.emissiveIntensity = 1.7;
          this.signMeshes.push(obj);
        } else if (mName.includes('fire')) {
          obj.material.emissive = new THREE.Color(0xff5400);
          obj.material.emissiveIntensity = 2.2;
        }
      }
    });

    this.root.add(stage);
  }

  setupCharacter(id, gltf, { x, z, rotY }) {
    const model = gltf.scene;
    this.root.add(model);

    model.traverse((o) => {
      if (o.isMesh) {
        o.frustumCulled = false;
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

    // Normalize using true animated Mixamo bone bounds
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

    const targetHeight = 0.86;
    const b1 = measureBones();
    model.scale.multiplyScalar(targetHeight / Math.max(b1.height, 0.0001));
    model.updateMatrixWorld(true);

    const b2 = measureBones();
    model.position.set(x, model.position.y - b2.minY + 0.04, z);
    model.rotation.y = rotY;
    model.updateMatrixWorld(true);

    this.characters[id] = model;
    this.playAnimation(id, 'Idle');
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
      outVec.y += 0.14;
      return outVec;
    }
    const char = this.characters[charId];
    if (char) {
      char.getWorldPosition(outVec);
      outVec.y += 0.96;
    }
    return outVec;
  }

  launchFireworks(burstCount = 3) {
    const colors = [0x00f5ff, 0xff0080, 0x39ff14, 0xffd700, 0xff6b00];
    for (let b = 0; b < burstCount; b++) {
      const particleCount = 46;
      const positions = new Float32Array(particleCount * 3);
      const velocities = [];
      const origin = new THREE.Vector3(
        (Math.random() - 0.5) * 5.2,
        2.3 + Math.random() * 1.4,
        -1.2 + (Math.random() - 0.5) * 1.6
      );

      for (let i = 0; i < particleCount; i++) {
        positions[i * 3] = origin.x;
        positions[i * 3 + 1] = origin.y;
        positions[i * 3 + 2] = origin.z;

        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const speed = 0.8 + Math.random() * 1.6;
        velocities.push(
          new THREE.Vector3(
            speed * Math.sin(phi) * Math.cos(theta),
            speed * Math.cos(phi) + 0.4,
            speed * Math.sin(phi) * Math.sin(theta)
          )
        );
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const mat = new THREE.PointsMaterial({
        size: 0.22,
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

    // Pulse Ocean View neon sign & fire flicker
    const pulse = 1.45 + Math.sin(this.elapsed * 3.6) * 0.35;
    this.signMeshes.forEach((m) => {
      if (m.material) m.material.emissiveIntensity = pulse;
    });

    if (this.fireLight) {
      this.fireLight.intensity = 2.4 + Math.sin(this.elapsed * 17.0) * 0.6 + Math.cos(this.elapsed * 29.0) * 0.4;
    }

    // Rotate GTA mission marker & floating loot pickup
    if (this.missionRing) {
      this.missionRing.rotation.y += dt * 0.9;
      this.missionRing.material.opacity = 0.19 + Math.sin(this.elapsed * 3.0) * 0.07;
    }

    if (this.lootGroup && this.lootGroup.visible) {
      this.lootGroup.rotation.y += dt * 2.1;
      this.lootGroup.position.y = 0.36 + Math.sin(this.elapsed * 3.4) * 0.06;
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
        let y = posAttr.getY(i) - dt * 0.48;
        let x = posAttr.getX(i) + Math.sin(this.elapsed * 1.4 + i) * dt * 0.12;
        if (y < 0.05) y = 4.9;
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
        v.y -= dt * 1.8; // gravity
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
