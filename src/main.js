import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GTAAudioEngine } from './audioEngine.js';
import { GTADioramaStage } from './sceneBuilder.js';

const STORY_SCRIPT = [
  {
    track: 'line1',
    char: 'cj',
    speakerLabel: 'CJ • GROVE STREET',
    text: '¡Mano, qué abuso! Pensé que Los Santos quemaba, pero este calor de Lima en diciembre te derrite hasta los píxeles, bro.',
    tommyAnim: 'Idle',
    cjAnim: 'Walking',
    cjFollowUp: { delayMs: 2300, anim: 'Idle' },
    lootVisible: false,
    camPos: [0.68, 1.42, 3.65],
    camTarget: [0.05, 0.78, 0.15]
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
    camPos: [-0.72, 1.42, 3.65],
    camTarget: [-0.08, 0.78, 0.15]
  },
  {
    track: 'line3',
    char: 'cj',
    speakerLabel: 'CJ • GROVE STREET',
    text: '¡Fijo! Traje energía verde estilo Grove Street, provisiones dulces y armamento de puntería fina para que Luis reviente partidas toda la noche.',
    tommyAnim: 'Idle',
    cjAnim: 'Boxing_2',
    cjFollowUp: { delayMs: 3500, anim: 'Kick_1' },
    lootVisible: true,
    camPos: [0.0, 1.48, 3.85],
    camTarget: [-0.02, 0.75, 0.2]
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
    camPos: [-0.38, 1.45, 3.72],
    camTarget: [-0.04, 0.75, 0.2]
  },
  {
    track: 'line5',
    char: 'cj',
    speakerLabel: 'CJ • GROVE STREET',
    text: '¡Feliz Navidad, Luis! Mission Passed, Respect Plus... ¡Ahora sí, abre la caja antes de que se caliente la Monster!',
    tommyAnim: 'Idle',
    cjAnim: 'Jumping',
    lootVisible: true,
    camPos: [0.0, 1.68, 4.35],
    camTarget: [0.0, 0.88, 0.1]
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

    this.topHudEl = document.getElementById('top-hud');
    this.btnToggleMode = document.getElementById('btn-toggle-mode');
    this.btnToggleMute = document.getElementById('btn-toggle-mute');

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

    // Free 3D Renderer state
    this.freeScene = null;
    this.freeCamera = null;
    this.freeRenderer = null;
    this.orbitControls = null;
    this.desiredCamPos = null;
    this.desiredCamTarget = null;
    this.userDraggingCamera = false;

    // MindAR state
    this.mindarThree = null;
    this.arPivot = new THREE.Group();
    this.arRunning = false;
    this.arTargetVisible = false;
    this.storyTriggeredOnce = false;

    // Mode & Sequence state
    this.mode = 'splash'; // 'free3d' | 'ar'
    this.activeSpeaker = null;
    this.sequenceRunId = 0;
    this.actionComboIdx = 0;
    this.clock = new THREE.Clock();
    this.projVec = new THREE.Vector3();

    this.bindUI();
    this.bootstrap();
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

    this.btnScanFallback.addEventListener('click', async () => {
      await this.enterFree3DMode({ playIntro: !this.storyTriggeredOnce });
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
      // Cancel active dialogue if user switches to free San Andreas radio
      this.sequenceRunId++;
      this.hideDialogueUI();
      const playing = this.audio.toggleRadioRespect();
      this.btnRadio.classList.toggle('active', playing);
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

  async bootstrap() {
    this.initFree3DViewport();
    try {
      await this.diorama.load();
      this.freeScene.add(this.diorama.root);
      this.btnStartAR.disabled = false;
      this.btnStart3D.disabled = false;

      // Support ?autostart=3d for automated QA & quick preview links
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
    this.freeScene.background = new THREE.Color(0x091326);
    this.freeScene.fog = new THREE.FogExp2(0x0c1933, 0.022);

    this.freeCamera = new THREE.PerspectiveCamera(
      46,
      window.innerWidth / window.innerHeight,
      0.08,
      200
    );
    this.freeCamera.position.set(0, 2.2, 5.4);

    this.freeRenderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.freeRenderer.setSize(window.innerWidth, window.innerHeight);
    this.freeRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.freeRenderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.freeRenderer.toneMappingExposure = 1.22;
    this.stage3DEl.appendChild(this.freeRenderer.domElement);

    this.orbitControls = new OrbitControls(this.freeCamera, this.freeRenderer.domElement);
    this.orbitControls.target.set(0, 0.65, 0.15);
    this.orbitControls.enableDamping = true;
    this.orbitControls.maxPolarAngle = Math.PI * 0.49;
    this.orbitControls.minDistance = 1.5;
    this.orbitControls.maxDistance = 16;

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

    // Re-attach diorama root cleanly to Free 3D Scene at 1:1 world scale
    this.diorama.root.position.set(0, 0, 0);
    this.diorama.root.rotation.set(0, 0, 0);
    this.diorama.root.scale.setScalar(1);
    this.freeScene.add(this.diorama.root);

    this.splashEl.classList.add('hidden');
    this.topHudEl.classList.add('visible');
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
          filterMinCF: 0.001,
          filterBeta: 0.01,
          warmupTolerance: 3,
          missTolerance: 8
        });

        this.mindarThree.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.mindarThree.renderer.toneMappingExposure = 1.22;

        const anchor = this.mindarThree.addAnchor(0);
        // Printed QR card is ~40% of box lid -> diorama spans 1.62x card width to fill 100% of lid
        // Rx(+90 deg) makes the hotel & characters stand upright out of the horizontal box lid!
        this.arPivot.rotation.x = Math.PI / 2;
        this.arPivot.scale.setScalar(1.62 / 10.6);
        anchor.group.add(this.arPivot);

        anchor.onTargetFound = () => {
          this.arTargetVisible = true;
          this.arScanEl.classList.remove('visible');
          if (!this.storyTriggeredOnce) {
            this.storyTriggeredOnce = true;
            this.runCinematicStory();
          }
        };

        anchor.onTargetLost = () => {
          this.arTargetVisible = false;
          if (this.mode === 'ar') {
            this.arScanEl.classList.add('visible');
          }
        };
      }

      this.mode = 'ar';
      this.stage3DEl.style.display = 'none';
      this.stageAREl.style.display = 'block';
      this.btnToggleMode.textContent = '🕹️ Modo 3D Libre';

      this.arPivot.add(this.diorama.root);
      this.arTargetVisible = false;
      this.arScanEl.classList.add('visible');

      await this.mindarThree.start();
      this.arRunning = true;

      this.mindarThree.renderer.setAnimationLoop(() => {
        this.mindarThree.renderer.render(this.mindarThree.scene, this.mindarThree.camera);
      });
    } catch (err) {
      console.warn('AR Camera unavailable, falling back to Free 3D Mode:', err);
      await this.enterFree3DMode({ playIntro: !this.storyTriggeredOnce });
    }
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
      { pos: [0, 11.5, 6.2], target: [0, 0.4, 0] },
      { pos: [0, 5.8, 4.6], target: [0, 0.5, 0.15] },
      { pos: [0, 1.52, 3.85], target: [0, 0.78, 0.15] }
    ];

    this.audio.playRadioTune();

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
      await this.sleep(580);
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
    this.diorama.playAnimation('tommy', 'Idle');
    this.diorama.playAnimation('cj', 'Idle');

    await this.playGTAVCharacterSwitchIntro(runId);
    if (this.sequenceRunId !== runId) return;

    this.audio.startAmbientPad();

    for (const step of STORY_SCRIPT) {
      if (this.sequenceRunId !== runId) return;

      this.diorama.setLootVisible(Boolean(step.lootVisible));
      this.diorama.playAnimation('tommy', step.tommyAnim);
      this.diorama.playAnimation('cj', step.cjAnim);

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
      await this.sleep(260);
    }

    // Grand Finale: MISSION PASSED + Official GTA San Andreas Respect Theme + 3D Fireworks
    if (this.sequenceRunId !== runId) return;
    this.audio.stopAmbientPad();
    this.hideDialogueUI();

    this.desiredCamPos = new THREE.Vector3(0, 1.75, 4.25);
    this.desiredCamTarget = new THREE.Vector3(0, 0.72, 0.15);

    this.diorama.playAnimation('tommy', 'Boxing_1');
    this.diorama.playAnimation('cj', 'Jumping');
    this.triggerSwitchFlash();
    this.missionPassedEl.classList.add('visible');

    // Launch celebratory fireworks bursts across the finale music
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

    // Smoothly auto-hide banner shortly after Respect jingle ends so scene stays interactive
    setTimeout(() => {
      if (this.sequenceRunId === runId) {
        this.missionPassedEl.classList.remove('visible');
      }
    }, 1500);
  }

  updateSpeechBubblePosition() {
    if (!this.activeSpeaker) return;
    const activeCam =
      this.mode === 'ar' && this.mindarThree ? this.mindarThree.camera : this.freeCamera;
    if (!activeCam) return;

    if (this.mode === 'ar' && !this.arTargetVisible) {
      // Pin bubble neatly at top center if user looks away while audio finishes
      this.bubbleEl.style.left = '50%';
      this.bubbleEl.style.top = '150px';
      return;
    }

    this.diorama.getCharacterHeadWorldPosition(this.activeSpeaker, this.projVec);
    this.projVec.project(activeCam);

    if (this.projVec.z > 1) return; // behind camera

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const rawX = (this.projVec.x * 0.5 + 0.5) * vw;
    const rawY = (-this.projVec.y * 0.5 + 0.5) * vh - 14;

    const halfW = Math.min(vw * 0.43, 168);
    const clampedX = Math.max(halfW + 12, Math.min(vw - halfW - 12, rawX));
    const clampedY = Math.max(135, Math.min(vh - 155, rawY));

    this.bubbleEl.style.left = `${clampedX}px`;
    this.bubbleEl.style.top = `${clampedY}px`;
  }

  handleResize() {
    if (this.freeCamera && this.freeRenderer) {
      this.freeCamera.aspect = window.innerWidth / window.innerHeight;
      this.freeCamera.updateProjectionMatrix();
      this.freeRenderer.setSize(window.innerWidth, window.innerHeight);
    }
  }

  animate() {
    requestAnimationFrame(() => this.animate());
    const dt = Math.min(this.clock.getDelta(), 0.1);

    this.diorama.update(dt);

    if (this.mode === 'free3d' && this.freeRenderer) {
      if (this.desiredCamPos && !this.userDraggingCamera) {
        this.freeCamera.position.lerp(this.desiredCamPos, Math.min(1, dt * 2.4));
        this.orbitControls.target.lerp(this.desiredCamTarget, Math.min(1, dt * 2.8));
      }
      this.orbitControls.update();
      this.freeRenderer.render(this.freeScene, this.freeCamera);
    }

    this.updateSpeechBubblePosition();
  }
}

new HologramGTAApp();
