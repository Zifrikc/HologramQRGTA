import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { GTAAudioEngine } from './audioEngine.js';
import { GTADioramaStage } from './sceneBuilder.js';

const STORY_SCRIPT = [
  {
    track: 'line1',
    char: 'cj',
    speakerLabel: 'CJ • GROVE STREET',
    text: '¡Mano, qué abuso! Pensé que Los Santos quemaba, pero este calor de Lima en diciembre te derrite hasta los píxeles, bro.',
    tommyAnim: 'Idle',
    cjWalkEntrance: true,
    lootVisible: false,
    camPos: [0.64, 0.72, 1.78],
    camTarget: [0.14, 0.44, -0.18]
  },
  {
    track: 'line2',
    char: 'tommy',
    speakerLabel: 'TOMMY • VICE CITY',
    text: 'Relájate, Carl. Ni con camisa hawaiana en Vice City se suda tanto... Pero antes de que por fin salga GTA Seis, tenemos una entrega VIP que cerrar.',
    tommyAnim: 'Boxing_1',
    tommyFollowUp: { delayMs: 3600, anim: 'Idle' },
    cjAnim: 'Idle',
    lootVisible: false,
    camPos: [-0.56, 0.66, 1.48],
    camTarget: [-0.20, 0.43, -0.18]
  },
  {
    track: 'line3',
    char: 'cj',
    speakerLabel: 'CJ • GROVE STREET',
    text: '¡Fijo! Traje energía verde estilo Grove Street, provisiones dulces y armamento de puntería fina para que Luis reviente partidas toda la noche.',
    tommyAnim: 'Idle',
    cjAnim: 'Boxing_2',
    cjFollowUp: { delayMs: 3400, anim: 'Kick_1' },
    lootVisible: true,
    camPos: [0.06, 0.64, 1.54],
    camTarget: [-0.09, 0.36, -0.06]
  },
  {
    track: 'line4',
    char: 'tommy',
    speakerLabel: 'TOMMY • VICE CITY',
    text: 'Disfruta el botín, jefe. De parte de la familia de Vice City y la banda de San Andreas... ¡Feliz Navidad, Luis!',
    tommyAnim: 'Jump',
    tommyFollowUp: { delayMs: 1900, anim: 'Idle' },
    cjAnim: 'Idle',
    lootVisible: true,
    camPos: [-0.28, 0.70, 1.76],
    camTarget: [-0.09, 0.45, -0.18]
  },
  {
    track: 'line5',
    char: 'cj',
    speakerLabel: 'CJ • GROVE STREET',
    text: '¡Feliz Navidad, Luis! Mission Passed, Respect Plus... ¡Ahora sí, abre la caja antes de que se caliente la Monster!',
    tommyAnim: 'Idle',
    cjAnim: 'Jumping',
    lootVisible: true,
    camPos: [0.22, 0.72, 1.88],
    camTarget: [-0.08, 0.46, -0.18]
  }
];

const ACTION_COMBOS = [
  { label: 'Boxeo', tommy: 'Boxing_1', cj: 'Boxing_2' },
  { label: 'Patada', tommy: 'Kick_1', cj: 'Kick_2' },
  { label: 'Salto', tommy: 'Jumping', cj: 'Jump' },
  { label: 'Carrera', tommy: 'Running', cj: 'Running' },
  { label: 'Descanso', tommy: 'Idle', cj: 'Idle' }
];

class HologramGTAApp {
  constructor() {
    // UI Elements
    this.splashEl = document.getElementById('splash-screen');
    this.loaderFillEl = document.getElementById('loader-fill');
    this.loaderTextEl = document.getElementById('loader-text');
    this.btnStartAR = document.getElementById('btn-start-ar');
    this.btnStart3D = document.getElementById('btn-start-3d');

    this.stage3DEl = document.getElementById('stage-3d');
    this.stageAREl = document.getElementById('stage-ar');
    this.flashEl = document.getElementById('switch-flash');

    this.radioToastEl = document.getElementById('radio-toast');
    this.radioStationEl = document.getElementById('radio-station-name');
    this.radioTrackEl = document.getElementById('radio-track-name');
    this.radioToastTimer = null;

    this.topHudEl = document.getElementById('top-hud');
    this.btnToggleMode = document.getElementById('btn-toggle-mode');
    this.btnPinAR = document.getElementById('btn-pin-ar');
    this.btnToggleMute = document.getElementById('btn-toggle-mute');

    this.minimapEl = document.getElementById('gta-minimap');
    this.mmBlipCJ = document.getElementById('mm-blip-cj');
    this.mmBlipLoot = document.getElementById('mm-blip-loot');

    this.arScanEl = document.getElementById('ar-scan-overlay');
    this.btnScanFallback = document.getElementById('btn-scan-fallback');

    this.bubbleEl = document.getElementById('speech-bubble');
    this.bubbleSpeakerEl = document.getElementById('bubble-speaker');
    this.bubbleTextEl = document.getElementById('bubble-text');

    this.bottomDockEl = document.getElementById('bottom-dock');
    this.subtitleEl = document.getElementById('gta-subtitle');

    this.missionPassedEl = document.getElementById('mission-passed');
    this.btnCloseMP = document.getElementById('btn-close-mp');

    this.btnReplay = document.getElementById('btn-replay');
    this.btnRadio = document.getElementById('btn-radio');
    this.btnAction = document.getElementById('btn-action');
    this.btnFireworks = document.getElementById('btn-fireworks');

    // Core subsystems
    this.audio = new GTAAudioEngine();
    this.diorama = new GTADioramaStage({
      onProgress: (pct) => {
        this.loaderFillEl.style.width = `${Math.max(10, pct)}%`;
        this.loaderTextEl.textContent =
          pct < 100
            ? `Cargando modelos 3D (${pct}%)...`
            : '¡Listo! Selecciona Cámara RA o Modo 3D Libre';
      }
    });

    // Free 3D Renderer & Post-Processing state
    this.freeScene = null;
    this.freeCamera = null;
    this.freeRenderer = null;
    this.composer = null;
    this.bloomPass = null;
    this.orbitControls = null;
    this.desiredCamPos = null;
    this.desiredCamTarget = null;
    this.userDraggingCamera = false;

    // MindAR & Adaptive / Pinned Perspective state
    this.mindarThree = null;
    this.arAnchor = null;
    this.arSmoothedGroup = new THREE.Group();
    this.arPivot = new THREE.Group();
    this.arSmoothedGroup.add(this.arPivot);
    this.arRunning = false;
    this.arTargetVisible = false;
    this.arHasPoseOnce = false;
    this.arPinned = false;
    this.arUserYaw = 0;
    this.arZoomFactor = 1.0;
    this.storyTriggeredOnce = false;

    // Temp vectors for zero-GC matrix decomposition in AR loop
    this._tPos = new THREE.Vector3();
    this._tQuat = new THREE.Quaternion();
    this._tScale = new THREE.Vector3();
    this._normalCam = new THREE.Vector3();

    // Mode & Sequence state
    this.mode = 'splash'; // 'free3d' | 'ar'
    this.activeSpeaker = null;
    this.sequenceRunId = 0;
    this.actionComboIdx = 0;
    this.clock = new THREE.Clock();
    this.projVec = new THREE.Vector3();

    this.bindUI();
    this.bindARTouchGestures();
    this.bootstrap();
  }

  showRadioToast(station, track) {
    this.radioStationEl.textContent = station;
    this.radioTrackEl.textContent = track;
    this.radioToastEl.classList.add('visible');
    clearTimeout(this.radioToastTimer);
    this.radioToastTimer = setTimeout(() => {
      this.radioToastEl.classList.remove('visible');
    }, 3600);
  }

  bindUI() {
    this.btnStartAR.addEventListener('click', async () => {
      await this.audio.unlock();
      await this.enterARMode();
    });

    this.btnStart3D.addEventListener('click', async () => {
      await this.audio.unlock();
      await this.enterFree3DMode({ playIntro: true });
    });

    // Instant "Pin in front of my live camera" shortcut from AR scan reticle
    this.btnScanFallback.addEventListener('click', async () => {
      await this.audio.unlock();
      if (this.mode === 'ar' && this.arRunning) {
        this.setARPinned(true);
      } else {
        await this.enterFree3DMode({ playIntro: !this.storyTriggeredOnce });
      }
    });

    this.btnPinAR.addEventListener('click', () => {
      this.setARPinned(!this.arPinned);
    });

    this.btnToggleMode.addEventListener('click', async () => {
      await this.audio.unlock();
      if (this.mode === 'ar') {
        await this.enterFree3DMode({ playIntro: !this.storyTriggeredOnce });
      } else {
        await this.enterARMode();
      }
    });

    this.btnToggleMute.addEventListener('click', () => {
      const muted = this.audio.toggleMute();
      this.btnToggleMute.textContent = muted ? '🔇 Mudo' : '🔊 Audio';
    });

    this.btnReplay.addEventListener('click', async () => {
      await this.audio.unlock();
      this.missionPassedEl.classList.remove('visible');
      this.btnRadio.classList.remove('active');
      this.runCinematicStory();
    });

    this.btnRadio.addEventListener('click', async () => {
      await this.audio.unlock();
      this.sequenceRunId++;
      this.hideDialogueUI();
      const playing = this.audio.toggleRadioRespect();
      this.btnRadio.classList.toggle('active', playing);
      if (playing) {
        this.showRadioToast('RADIO LOS SANTOS FM', 'GTA San Andreas Official Theme • Respect +');
      }
    });

    this.btnAction.addEventListener('click', async () => {
      await this.audio.unlock();
      const combo = ACTION_COMBOS[this.actionComboIdx % ACTION_COMBOS.length];
      this.actionComboIdx++;
      this.diorama.playAnimation('tommy', combo.tommy);
      this.diorama.playAnimation('cj', combo.cj);
      this.audio.playCharacterSwitchThud(1);
    });

    this.btnFireworks.addEventListener('click', async () => {
      await this.audio.unlock();
      this.diorama.launchFireworks(4);
      this.audio.playFireworkPop();
    });

    this.btnCloseMP.addEventListener('click', () => {
      this.missionPassedEl.classList.remove('visible');
    });

    window.addEventListener('resize', () => this.handleResize());
  }

  // Allow 1-finger horizontal spin and 2-finger pinch zoom while in AR Mode
  bindARTouchGestures() {
    let dragging = false;
    let lastX = 0;
    let pinchDist0 = 0;
    let zoom0 = 1.0;

    this.stageAREl.addEventListener('pointerdown', (e) => {
      dragging = true;
      lastX = e.clientX;
    });
    window.addEventListener('pointermove', (e) => {
      if (!dragging || this.mode !== 'ar') return;
      const dx = e.clientX - lastX;
      lastX = e.clientX;
      this.arUserYaw += dx * 0.007;
    });
    window.addEventListener('pointerup', () => {
      dragging = false;
    });

    this.stageAREl.addEventListener('touchstart', (e) => {
      if (e.touches.length === 2) {
        pinchDist0 = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
        zoom0 = this.arZoomFactor;
      }
    }, { passive: true });

    this.stageAREl.addEventListener('touchmove', (e) => {
      if (e.touches.length === 2 && pinchDist0 > 10) {
        const d = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
        this.arZoomFactor = THREE.MathUtils.clamp(zoom0 * (d / pinchDist0), 0.6, 2.2);
      }
    }, { passive: true });
  }

  setARPinned(pinned) {
    this.arPinned = pinned;
    this.btnPinAR.classList.toggle('pinned', pinned);
    this.btnPinAR.textContent = pinned ? '📌 Vista Fijada' : '📌 Fijar Vista';
    if (pinned) {
      this.arUserYaw = 0;
      this.arSmoothedGroup.visible = true;
      this.arScanEl.classList.remove('visible');
      if (!this.storyTriggeredOnce) {
        this.storyTriggeredOnce = true;
        this.runCinematicStory();
      }
    } else if (!this.arTargetVisible) {
      this.arSmoothedGroup.visible = false;
      this.arScanEl.classList.add('visible');
    }
  }

  async bootstrap() {
    this.initFree3DViewport();
    try {
      await this.diorama.load();
      this.freeScene.add(this.diorama.root);
      this.btnStartAR.disabled = false;
      this.btnStart3D.disabled = false;

      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '3d') {
        await this.enterFree3DMode({ playIntro: true });
      }
      window.__HOLOGRAM_APP = this;
      window.__HOLOGRAM_READY = true;
    } catch (err) {
      console.error('Error loading 3D assets:', err);
      this.loaderTextEl.textContent = `Error cargando escena: ${err.message}`;
      window.__HOLOGRAM_ERROR = err.message;
    }

    this.animate();
  }

  initFree3DViewport() {
    this.freeScene = new THREE.Scene();
    this.freeScene.background = new THREE.Color(0x070d1f);
    this.freeScene.fog = new THREE.FogExp2(0x140f2d, 0.028);

    // 38 deg cinema lens gives realistic architectural compression without wide-angle distortion
    this.freeCamera = new THREE.PerspectiveCamera(
      38,
      window.innerWidth / window.innerHeight,
      0.08,
      180
    );
    this.freeCamera.position.set(0, 0.82, 2.18);

    this.freeRenderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.freeRenderer.setSize(window.innerWidth, window.innerHeight);
    this.freeRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.freeRenderer.shadowMap.enabled = true;
    this.freeRenderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.freeRenderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.freeRenderer.toneMappingExposure = 1.18;
    this.stage3DEl.appendChild(this.freeRenderer.domElement);

    // Selective UnrealBloomPass for neon OCEAN VIEW sign, car lights, flames & fireworks
    this.composer = new EffectComposer(this.freeRenderer);
    const renderPass = new RenderPass(this.freeScene, this.freeCamera);
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.32, // subtle neon halo strength
      0.55, // radius
      0.84  // high threshold so only bright neon/flames/fireworks bloom
    );
    const outputPass = new OutputPass();
    this.composer.addPass(renderPass);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(outputPass);

    this.orbitControls = new OrbitControls(this.freeCamera, this.freeRenderer.domElement);
    this.orbitControls.target.set(-0.08, 0.48, -0.18);
    this.orbitControls.enableDamping = true;
    this.orbitControls.maxPolarAngle = Math.PI * 0.485;
    this.orbitControls.minDistance = 0.85;
    this.orbitControls.maxDistance = 12;

    this.orbitControls.addEventListener('start', () => {
      this.userDraggingCamera = true;
      this.desiredCamPos = null;
    });
    this.orbitControls.addEventListener('end', () => {
      this.userDraggingCamera = false;
    });
  }

  async enterFree3DMode({ playIntro = false } = {}) {
    if (this.arRunning && this.mindarThree) {
      try {
        this.mindarThree.stop();
        this.mindarThree.renderer.setAnimationLoop(null);
      } catch (_) {}
      this.arRunning = false;
    }

    this.mode = 'free3d';
    this.stageAREl.style.display = 'none';
    this.stage3DEl.style.display = 'block';
    this.arScanEl.classList.remove('visible');
    this.btnPinAR.style.display = 'none';

    this.diorama.setSkyVisible(true);
    this.diorama.root.position.set(0, 0, 0);
    this.diorama.root.rotation.set(0, 0, 0);
    this.diorama.root.scale.setScalar(1);
    this.freeScene.add(this.diorama.root);

    this.splashEl.classList.add('hidden');
    this.topHudEl.classList.add('visible');
    this.minimapEl.classList.add('visible');
    this.bottomDockEl.classList.add('visible');
    this.btnToggleMode.textContent = '📷 Cámara RA';
    this.handleResize();

    if (playIntro) {
      this.storyTriggeredOnce = true;
      this.runCinematicStory();
    }
  }

  async enterARMode() {
    this.splashEl.classList.add('hidden');
    this.topHudEl.classList.add('visible');
    this.minimapEl.classList.add('visible');
    this.bottomDockEl.classList.add('visible');

    try {
      if (!this.mindarThree) {
        const { MindARThree } = await import('./vendor/mindar/mindar-image-three.prod.js');
        this.mindarThree = new MindARThree({
          container: this.stageAREl,
          imageTargetSrc: './targets/target.mind',
          uiLoading: 'no',
          uiScanning: 'no',
          uiError: 'no',
          filterMinCF: 0.0008,
          filterBeta: 0.008,
          warmupTolerance: 3,
          missTolerance: 10
        });

        this.mindarThree.renderer.shadowMap.enabled = true;
        this.mindarThree.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.mindarThree.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.mindarThree.renderer.toneMappingExposure = 1.2;

        this.arAnchor = this.mindarThree.addAnchor(0);
        this.mindarThree.scene.add(this.arSmoothedGroup);

        // Base scale: QR card is ~40% of lid -> diorama spans ~1.65x QR width
        this.arBaseScale = 1.65 / 9.2;
        this.arPivot.scale.setScalar(this.arBaseScale);
        this.arPivot.rotation.x = 0.30; // starts in flattering front-facing hero tilt

        this.arAnchor.onTargetFound = () => {
          this.arTargetVisible = true;
          this.arSmoothedGroup.visible = true;
          this.arScanEl.classList.remove('visible');
          if (!this.storyTriggeredOnce) {
            this.storyTriggeredOnce = true;
            this.runCinematicStory();
          }
        };

        this.arAnchor.onTargetLost = () => {
          this.arTargetVisible = false;
          if (this.mode === 'ar' && !this.arPinned) {
            this.arSmoothedGroup.visible = false;
            this.arScanEl.classList.add('visible');
          }
        };
      }

      this.mode = 'ar';
      this.arPinned = false;
      this.arHasPoseOnce = false;
      this.arUserYaw = 0;
      this.arZoomFactor = 1.0;
      this.btnPinAR.style.display = 'inline-block';
      this.btnPinAR.classList.remove('pinned');
      this.btnPinAR.textContent = '📌 Fijar Vista';

      this.stage3DEl.style.display = 'none';
      this.stageAREl.style.display = 'block';
      this.btnToggleMode.textContent = '🕹️ Modo 3D Libre';

      // Hide 3D sky dome so live rear camera video shows behind Ocean View Hotel!
      this.diorama.setSkyVisible(false);
      this.diorama.root.position.set(0, 0, 0);
      this.diorama.root.rotation.set(0, 0, 0);
      this.diorama.root.scale.setScalar(1);
      this.arPivot.add(this.diorama.root);

      this.arTargetVisible = false;
      this.arSmoothedGroup.visible = false;
      this.arScanEl.classList.add('visible');

      await this.mindarThree.start();
      this.arRunning = true;

      this.mindarThree.renderer.setAnimationLoop(() => {
        this.updateARPerspective();
        this.mindarThree.renderer.render(this.mindarThree.scene, this.mindarThree.camera);
      });
    } catch (err) {
      console.warn('AR Camera unavailable, falling back to Free 3D Mode:', err);
      await this.enterFree3DMode({ playIntro: !this.storyTriggeredOnce });
    }
  }

  // Solves the "top-down roof view" when scanning vertical monitors OR looking straight down,
  // while keeping stable tabletop perspective & supporting 1-tap "📌 Fijar Vista" camera lock!
  updateARPerspective() {
    if (!this.mindarThree) return;
    const cam = this.mindarThree.camera;

    if (this.arPinned) {
      // Pin hologram steadily in ideal front hero perspective over live camera feed (zero gyro drift)
      const S = 600;
      const fX = cam.projectionMatrix.elements[0] || 1.35;
      const depth = 1.02 * S * fX;
      this._tPos.set(0, -0.11 * S, -depth);
      this._tQuat.identity();
      this._tScale.setScalar(S);

      this.arSmoothedGroup.visible = true;
      this.arSmoothedGroup.position.lerp(this._tPos, 0.22);
      this.arSmoothedGroup.quaternion.slerp(this._tQuat, 0.22);
      this.arSmoothedGroup.scale.lerp(this._tScale, 0.22);

      this.arPivot.rotation.x = THREE.MathUtils.lerp(this.arPivot.rotation.x, 0.22, 0.18);
      this.arPivot.rotation.y = THREE.MathUtils.lerp(this.arPivot.rotation.y, this.arUserYaw, 0.22);
      this.arPivot.scale.setScalar(this.arBaseScale * this.arZoomFactor);
      return;
    }

    if (!this.arTargetVisible || !this.arAnchor) return;

    this.arAnchor.group.matrix.decompose(this._tPos, this._tQuat, this._tScale);
    if (this._tScale.x < 1e-4) return;

    if (!this.arHasPoseOnce) {
      this.arSmoothedGroup.position.copy(this._tPos);
      this.arSmoothedGroup.quaternion.copy(this._tQuat);
      this.arSmoothedGroup.scale.copy(this._tScale);
      this.arHasPoseOnce = true;
    } else {
      this.arSmoothedGroup.position.lerp(this._tPos, 0.22);
      this.arSmoothedGroup.quaternion.slerp(this._tQuat, 0.18);
      this.arSmoothedGroup.scale.lerp(this._tScale, 0.22);
    }

    // Compute QR plane normal in phone camera space:
    // - Vertical PC monitor or top-down phone scan -> normalCam ≈ (0, 0, +1) -> viewPitch ≈ 0 -> 14° front view!
    // - Diagonal view across flat tabletop box lid -> normalCam.y > 0 -> stands upright on table!
    this._normalCam.set(0, 0, 1).applyQuaternion(this.arSmoothedGroup.quaternion).normalize();
    const viewPitch = Math.atan2(Math.max(0, this._normalCam.y), Math.max(0.08, Math.abs(this._normalCam.z)));
    const desiredRotX = THREE.MathUtils.clamp(0.24 + viewPitch * 0.88, 0.22, Math.PI * 0.46);

    this.arPivot.rotation.x = THREE.MathUtils.lerp(this.arPivot.rotation.x, desiredRotX, 0.15);
    this.arPivot.rotation.y = THREE.MathUtils.lerp(this.arPivot.rotation.y, this.arUserYaw, 0.2);
    this.arPivot.scale.setScalar(this.arBaseScale * this.arZoomFactor);
  }

  triggerSwitchFlash() {
    this.flashEl.classList.add('active');
    setTimeout(() => this.flashEl.classList.remove('active'), 160);
  }

  sleep(ms) {
    return new Promise((res) => setTimeout(res, ms));
  }

  // Authentic 3-step GTA V Character Switch camera drop
  async playGTAVCharacterSwitchIntro(runId) {
    const altitudes = [
      { pos: [0, 7.8, 4.4], target: [0, 0.35, -0.15] },
      { pos: [0, 3.4, 2.85], target: [0, 0.42, -0.18] },
      { pos: [0.64, 0.72, 1.78], target: [0.14, 0.44, -0.18] }
    ];

    this.audio.playRadioTune();
    this.showRadioToast('VICE CITY × LOS SANTOS', 'Sintonizando Entrega VIP: Luis...');

    for (let i = 0; i < altitudes.length; i++) {
      if (this.sequenceRunId !== runId) return;
      this.triggerSwitchFlash();
      this.audio.playCharacterSwitchThud(i);

      if (this.mode === 'free3d') {
        const step = altitudes[i];
        this.freeCamera.position.set(...step.pos);
        this.orbitControls.target.set(...step.target);
        this.orbitControls.update();
      }
      await this.sleep(560);
    }
  }

  showDialogueUI(step) {
    this.activeSpeaker = step.char;
    this.bubbleEl.classList.toggle('speaker-cj', step.char === 'cj');
    this.bubbleSpeakerEl.textContent = step.speakerLabel;
    this.bubbleTextEl.textContent = step.text;
    this.bubbleEl.classList.add('visible');

    const colorHex = step.char === 'cj' ? '#39ff14' : '#00f0ff';
    const nameShort = step.char === 'cj' ? 'CJ' : 'Tommy';
    this.subtitleEl.style.borderLeftColor = colorHex;
    this.subtitleEl.innerHTML = `<b style="color:${colorHex}">${nameShort}:</b> ${step.text}`;
    this.subtitleEl.classList.add('visible');
  }

  hideDialogueUI() {
    this.activeSpeaker = null;
    this.bubbleEl.classList.remove('visible');
    this.subtitleEl.classList.remove('visible');
  }

  async runCinematicStory() {
    const runId = ++this.sequenceRunId;
    this.audio.stopAllTracks();
    this.hideDialogueUI();
    this.missionPassedEl.classList.remove('visible');
    this.diorama.setLootVisible(false);
    this.mmBlipLoot.classList.remove('visible');
    this.diorama.resetCharacterPositions();
    this.diorama.playAnimation('tommy', 'Idle');
    this.diorama.playAnimation('cj', 'Idle');

    await this.playGTAVCharacterSwitchIntro(runId);
    if (this.sequenceRunId !== runId) return;

    this.audio.startAmbientPad();

    for (const step of STORY_SCRIPT) {
      if (this.sequenceRunId !== runId) return;

      const showLoot = Boolean(step.lootVisible);
      this.diorama.setLootVisible(showLoot);
      this.mmBlipLoot.classList.toggle('visible', showLoot);

      this.diorama.playAnimation('tommy', step.tommyAnim);
      if (step.cjWalkEntrance) {
        this.diorama.triggerCJWalkEntrance();
      } else if (step.cjAnim) {
        this.diorama.playAnimation('cj', step.cjAnim);
      }

      if (step.cjFollowUp) {
        setTimeout(() => {
          if (this.sequenceRunId === runId) {
            this.diorama.playAnimation('cj', step.cjFollowUp.anim);
          }
        }, step.cjFollowUp.delayMs);
      }
      if (step.tommyFollowUp) {
        setTimeout(() => {
          if (this.sequenceRunId === runId) {
            this.diorama.playAnimation('tommy', step.tommyFollowUp.anim);
          }
        }, step.tommyFollowUp.delayMs);
      }

      if (this.mode === 'free3d' && !this.userDraggingCamera && step.camPos) {
        this.desiredCamPos = new THREE.Vector3(...step.camPos);
        this.desiredCamTarget = new THREE.Vector3(...step.camTarget);
      }

      this.showDialogueUI(step);
      await this.audio.playTrack(step.track, { volume: 1.0 });
      if (this.sequenceRunId !== runId) return;
      await this.sleep(240);
    }

    // Grand Finale: MISSION PASSED + Official GTA San Andreas Respect Theme + 3D Fireworks
    if (this.sequenceRunId !== runId) return;
    this.audio.stopAmbientPad();
    this.hideDialogueUI();

    this.desiredCamPos = new THREE.Vector3(0, 1.08, 3.25);
    this.desiredCamTarget = new THREE.Vector3(0, 0.82, -0.35);

    this.diorama.playAnimation('tommy', 'Boxing_1');
    this.diorama.playAnimation('cj', 'Jumping');
    this.triggerSwitchFlash();
    this.showRadioToast('MISSION PASSED!', 'GTA San Andreas Theme • ¡Feliz Navidad, Luis!');
    this.missionPassedEl.classList.add('visible');

    this.diorama.launchFireworks(5);
    this.audio.playFireworkPop();
    setTimeout(() => {
      if (this.sequenceRunId === runId) {
        this.diorama.launchFireworks(4);
        this.audio.playFireworkPop();
      }
    }, 2000);
    setTimeout(() => {
      if (this.sequenceRunId === runId) {
        this.diorama.launchFireworks(5);
        this.audio.playFireworkPop();
      }
    }, 4200);

    await this.audio.playTrack('respect', { volume: 0.95 });
    if (this.sequenceRunId !== runId) return;

    this.diorama.playAnimation('tommy', 'Idle');
    this.diorama.playAnimation('cj', 'Idle');

    setTimeout(() => {
      if (this.sequenceRunId === runId) {
        this.missionPassedEl.classList.remove('visible');
      }
    }, 1500);
  }

  updateMinimapBlips() {
    if (!this.mmBlipCJ || !this.diorama.characters.cj) return;
    // Map CJ X from [-0.34 (Tommy=41%) .. +1.05 (entrance=80%)] onto minimap radar percentage
    const cjX = this.diorama.characters.cj.position.x;
    const pct = THREE.MathUtils.clamp(51 + cjX * 26, 35, 84);
    this.mmBlipCJ.style.left = `${pct.toFixed(1)}%`;
  }

  updateSpeechBubblePosition() {
    if (!this.activeSpeaker) return;
    const activeCam =
      this.mode === 'ar' && this.mindarThree ? this.mindarThree.camera : this.freeCamera;
    if (!activeCam) return;

    if (this.mode === 'ar' && !this.arTargetVisible && !this.arPinned) {
      this.bubbleEl.style.left = '50%';
      this.bubbleEl.style.top = '150px';
      return;
    }

    this.diorama.getCharacterHeadWorldPosition(this.activeSpeaker, this.projVec);
    this.projVec.project(activeCam);

    if (this.projVec.z > 1) return;

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const rawX = (this.projVec.x * 0.5 + 0.5) * vw;
    const rawY = (-this.projVec.y * 0.5 + 0.5) * vh - 12;

    const halfW = Math.min(vw * 0.42, 160);
    const clampedX = Math.max(halfW + 12, Math.min(vw - halfW - 12, rawX));
    const clampedY = Math.max(132, Math.min(vh - 155, rawY));

    this.bubbleEl.style.left = `${clampedX}px`;
    this.bubbleEl.style.top = `${clampedY}px`;
  }

  handleResize() {
    if (this.freeCamera && this.freeRenderer) {
      const w = window.innerWidth;
      const h = window.innerHeight;
      this.freeCamera.aspect = w / h;
      this.freeCamera.updateProjectionMatrix();
      this.freeRenderer.setSize(w, h);
      if (this.composer) {
        this.composer.setSize(w, h);
      }
      if (this.bloomPass) {
        this.bloomPass.setSize(w, h);
      }
    }
  }

  animate() {
    requestAnimationFrame(() => this.animate());
    const dt = Math.min(this.clock.getDelta(), 0.1);

    this.diorama.update(dt);
    this.updateMinimapBlips();

    if (this.mode === 'free3d' && this.freeRenderer) {
      if (this.desiredCamPos && !this.userDraggingCamera) {
        this.freeCamera.position.lerp(this.desiredCamPos, Math.min(1, dt * 2.5));
        this.orbitControls.target.lerp(this.desiredCamTarget, Math.min(1, dt * 2.9));
      }
      this.orbitControls.update();
      if (this.composer) {
        this.composer.render();
      } else {
        this.freeRenderer.render(this.freeScene, this.freeCamera);
      }
    }

    this.updateSpeechBubblePosition();
  }
}

new HologramGTAApp();
