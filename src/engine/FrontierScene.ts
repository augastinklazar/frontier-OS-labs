import * as THREE from 'three';
import {
  AtmosphereState,
  evaluateAtmosphere,
  FrontierPeriod,
  getLocalClockHour,
  RGB,
} from './atmosphere';
import { createRidgeTextureSet, FOREGROUND_ANCHORS, RidgeTextureSet } from './ridgeTextures';
import {
  createDustMotesMesh,
  createEmberInstancedMesh,
  createFireLanternMaterial,
  createMistShaderMaterial,
  createPostOverlayMaterial,
  createRidgeShaderMaterial,
  createSkyShaderMaterial,
} from './shaders';
import { createSpring2D, expDamp, Spring2D, stepSpring2D } from './spring';
import { DEFAULT_WALLPAPER_SETTINGS, WallpaperSettings } from '../lively/livelyBridge';

export interface TelemetrySnapshot {
  fps: number;
  vramMB: number;
  jsHeapMB: number | null;
  period: FrontierPeriod;
  activeHour: number;
  stormIntensity: number;
  isSoftwareGl: boolean;
  isPaused: boolean;
}

export interface FrontierRuntimeInput {
  settings: WallpaperSettings;
  cpuLoad: number; // 0..100
  audioBassEnergy: number; // 0..1
  autoAudioPulse: boolean;
}

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function setThreeColor(target: THREE.Color, rgb: RGB): void {
  target.setRGB(rgb[0], rgb[1], rgb[2]);
}

export class FrontierScene {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.OrthographicCamera;
  private isSoftwareGl: boolean;

  private textures: RidgeTextureSet;
  private skyMat: THREE.ShaderMaterial;
  private ridgeMats: THREE.ShaderMaterial[] = [];
  private mistMats: THREE.ShaderMaterial[] = [];
  private fireMat: THREE.ShaderMaterial;
  private emberSystem: ReturnType<typeof createEmberInstancedMesh>;
  private dustSystem: ReturnType<typeof createDustMotesMesh>;
  private postMat: THREE.ShaderMaterial;

  private skyMesh: THREE.Mesh;
  private layerGroups: THREE.Group[] = [];
  private mistMeshes: THREE.Mesh[] = [];
  private fireMesh: THREE.Mesh;
  private postMesh: THREE.Mesh;
  private sharedPlaneGeometries: THREE.BufferGeometry[] = [];

  private input: FrontierRuntimeInput = {
    settings: { ...DEFAULT_WALLPAPER_SETTINGS },
    cpuLoad: 18,
    audioBassEnergy: 0,
    autoAudioPulse: false,
  };

  private onTelemetry?: (snap: TelemetrySnapshot) => void;
  private onContextLost?: (lost: boolean) => void;

  // Animation & timing state
  private frameId = 0;
  private isTimerFrame = false;
  private isPaused = false;
  private disposed = false;
  private lastTimeMs = 0;
  private lastRenderMs = 0;
  private elapsedSec = 0;
  private cloudOffset = 0;
  private mistDrift = 0;

  // Cursor velocity & spring parallax
  private pointerTargetX = 0;
  private pointerTargetY = 0;
  private pointerVelX = 0;
  private pointerVelY = 0;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private parallaxSpring: Spring2D = createSpring2D(0, 0);

  // Smoothed reactive signals
  private smoothedCpuLoad = 18;
  private smoothedAudioBass = 0;
  private lightningFlash = 0;
  private nextLightningAt = 3.5;

  // Telemetry accumulators
  private fpsFrames = 0;
  private fpsWindowStart = 0;
  private currentFps = 60;
  private lastTelemetryEmit = 0;
  private currentWidth = 1440;
  private currentHeight = 900;

  private boundResize: () => void;
  private boundPointerMove: (e: PointerEvent) => void;
  private boundContextLost: (e: Event) => void;
  private boundContextRestored: () => void;

  constructor(
    container: HTMLElement,
    callbacks?: {
      onTelemetry?: (snap: TelemetrySnapshot) => void;
      onContextLost?: (lost: boolean) => void;
    },
  ) {
    this.container = container;
    this.onTelemetry = callbacks?.onTelemetry;
    this.onContextLost = callbacks?.onContextLost;

    this.isSoftwareGl = detectSoftwareWebGL();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      alpha: false,
      powerPreference: 'high-performance',
      stencil: false,
      depth: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.setClearColor(0x11100e, 1);

    this.currentWidth = Math.max(1, container.clientWidth || window.innerWidth);
    this.currentHeight = Math.max(1, container.clientHeight || window.innerHeight);
    this.applyRendererResolution();

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.setAttribute('data-testid', 'frontier-canvas');
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const aspect = this.currentWidth / this.currentHeight;
    this.camera = new THREE.OrthographicCamera(-aspect, aspect, 1, -1, 0.1, 20);
    this.camera.position.z = 10;

    // 1. Procedural painterly silhouettes (~16.8 MB total VRAM across all 4 layers)
    this.textures = createRidgeTextureSet(this.renderer.capabilities.getMaxAnisotropy());

    // 2. Sky Dome fullscreen quad
    const skyGeo = new THREE.PlaneGeometry(2, 2);
    this.sharedPlaneGeometries.push(skyGeo);
    this.skyMat = createSkyShaderMaterial();
    this.skyMesh = new THREE.Mesh(skyGeo, this.skyMat);
    this.skyMesh.position.z = -5;
    this.skyMesh.renderOrder = 0;
    this.scene.add(this.skyMesh);

    // 3. 4 Parallax Ridge Layers interleaved with 3 Volumetric Valley Mist Ribbons
    const layerConfigs = [
      {
        tex: this.textures.farMountains,
        z: -4.0,
        order: 1,
        mistAmount: 0.56,
        fireReceptivity: 0.0,
        swayStrength: 0.0,
        lightningRim: 0.9,
      },
      {
        tex: this.textures.midMesas,
        z: -3.0,
        order: 3,
        mistAmount: 0.36,
        fireReceptivity: 0.08,
        swayStrength: 0.0,
        lightningRim: 0.45,
      },
      {
        tex: this.textures.nearPines,
        z: -2.0,
        order: 5,
        mistAmount: 0.22,
        fireReceptivity: 0.38,
        swayStrength: 0.48,
        lightningRim: 0.15,
      },
      {
        tex: this.textures.foregroundCamp,
        z: -1.0,
        order: 7,
        mistAmount: 0.05,
        fireReceptivity: 1.0,
        swayStrength: 1.0,
        lightningRim: 0.0,
      },
    ];

    const layerGeo = new THREE.PlaneGeometry(1, 1);
    this.sharedPlaneGeometries.push(layerGeo);

    for (const cfg of layerConfigs) {
      const group = new THREE.Group();
      group.position.z = cfg.z;

      const mat = createRidgeShaderMaterial(cfg.tex, {
        mistAmount: cfg.mistAmount,
        fireReceptivity: cfg.fireReceptivity,
        swayStrength: cfg.swayStrength,
        lightningRim: cfg.lightningRim,
      });
      this.ridgeMats.push(mat);

      const mesh = new THREE.Mesh(layerGeo, mat);
      mesh.renderOrder = cfg.order;
      group.add(mesh);

      this.layerGroups.push(group);
      this.scene.add(group);
    }

    // Interleaved volumetric mist ribbons
    const mistConfigs = [
      { z: -3.5, order: 2, centerY: 0.34, bandH: 0.22, opacity: 0.48, seed: 1.7 },
      { z: -2.5, order: 4, centerY: 0.24, bandH: 0.19, opacity: 0.42, seed: 4.9 },
      { z: -1.5, order: 6, centerY: 0.16, bandH: 0.15, opacity: 0.30, seed: 8.3 },
    ];
    for (const mCfg of mistConfigs) {
      const mat = createMistShaderMaterial(mCfg.centerY, mCfg.bandH, mCfg.opacity, mCfg.seed);
      this.mistMats.push(mat);
      const mesh = new THREE.Mesh(layerGeo, mat);
      mesh.position.z = mCfg.z;
      mesh.renderOrder = mCfg.order;
      this.mistMeshes.push(mesh);
      this.scene.add(mesh);
    }

    // 4. Foreground Campfire Flame & Hanging Lantern Glow (locked to Foreground Group!)
    this.fireMat = createFireLanternMaterial();
    this.fireMesh = new THREE.Mesh(layerGeo, this.fireMat);
    this.fireMesh.position.z = 0.05;
    this.fireMesh.renderOrder = 8;
    this.layerGroups[3].add(this.fireMesh);

    // 5. GPU-Instanced Rising Embers (locked to Foreground Group) & Drifting Dust Motes
    this.emberSystem = createEmberInstancedMesh(150);
    this.emberSystem.mesh.position.z = 0.08;
    this.emberSystem.mesh.renderOrder = 9;
    this.layerGroups[3].add(this.emberSystem.mesh);

    this.dustSystem = createDustMotesMesh(85);
    this.dustSystem.mesh.position.z = -1.2;
    this.dustSystem.mesh.renderOrder = 6.5;
    this.scene.add(this.dustSystem.mesh);

    // 6. Lightweight Screen-Space Vignette + 2.5% Animated Film Grain
    const postGeo = new THREE.PlaneGeometry(2, 2);
    this.sharedPlaneGeometries.push(postGeo);
    this.postMat = createPostOverlayMaterial();
    this.postMesh = new THREE.Mesh(postGeo, this.postMat);
    this.postMesh.frustumCulled = false;
    this.postMesh.renderOrder = 20;
    this.scene.add(this.postMesh);

    // Sync initial geometry sizing & uniforms
    this.layoutScene();
    this.syncUniforms(0.016);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Bind listeners
    this.boundResize = this.handleResize.bind(this);
    this.boundPointerMove = this.handlePointerMove.bind(this);
    this.boundContextLost = (e: Event) => {
      e.preventDefault();
      this.setPaused(true);
      this.onContextLost?.(true);
    };
    this.boundContextRestored = () => {
      this.onContextLost?.(false);
      this.setPaused(false);
    };

    window.addEventListener('resize', this.boundResize);
    window.addEventListener('pointermove', this.boundPointerMove, { passive: true });
    this.renderer.domElement.addEventListener('webglcontextlost', this.boundContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.boundContextRestored);

    // Start loop
    const now = performance.now();
    this.lastTimeMs = now;
    this.lastRenderMs = now;
    this.fpsWindowStart = now;
    this.scheduleNextFrame(true);
  }

  public updateInput(partial: Partial<FrontierRuntimeInput>): void {
    const prevEco = this.input.settings.campfireEcoMode;
    this.input = {
      ...this.input,
      ...partial,
      settings: partial.settings
        ? { ...this.input.settings, ...partial.settings }
        : this.input.settings,
    };

    if (prevEco !== this.input.settings.campfireEcoMode) {
      this.applyRendererResolution();
      this.applyEcoParticleBudget();
    }
  }

  public setPaused(paused: boolean): void {
    if (this.isPaused === paused) return;
    this.isPaused = paused;

    if (paused) {
      this.cancelScheduledFrame();
      this.emitTelemetry(evaluateAtmosphere(this.getActiveHour(), this.smoothedCpuLoad));
    } else if (!this.disposed) {
      const now = performance.now();
      this.lastTimeMs = now;
      this.lastRenderMs = now;
      this.fpsWindowStart = now;
      this.fpsFrames = 0;
      this.scheduleNextFrame(true);
    }
  }

  private applyRendererResolution(): void {
    const eco = this.input.settings.campfireEcoMode;
    const dpr = this.isSoftwareGl
      ? 1
      : eco
        ? 1
        : Math.min(window.devicePixelRatio || 1, 1.5);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(this.currentWidth, this.currentHeight, false);
  }

  private applyEcoParticleBudget(): void {
    const eco = this.input.settings.campfireEcoMode;
    this.emberSystem.geometry.instanceCount = eco ? 55 : 150;
    this.dustSystem.geometry.instanceCount = eco ? 35 : 85;
  }

  private layoutScene(): void {
    const width = this.currentWidth;
    const height = this.currentHeight;
    const aspect = width / Math.max(1, height);

    this.camera.left = -aspect;
    this.camera.right = aspect;
    this.camera.top = 1;
    this.camera.bottom = -1;
    this.camera.updateProjectionMatrix();

    // Overscan planes slightly so parallax drift never exposes edges
    const overscanX = 1.12;
    const overscanY = 1.06;
    const planeW = aspect * 2 * overscanX;
    const planeH = 2 * overscanY;

    this.skyMesh.scale.set(aspect * 1.05, 1.05, 1);
    this.skyMat.uniforms.uAspect.value = aspect;

    for (let i = 0; i < this.layerGroups.length; i++) {
      const ridgeMesh = this.layerGroups[i].children[0] as THREE.Mesh;
      ridgeMesh.scale.set(planeW, planeH, 1);
      this.ridgeMats[i].uniforms.uAspect.value = aspect;
    }

    for (let i = 0; i < this.mistMeshes.length; i++) {
      this.mistMeshes[i].scale.set(planeW, planeH, 1);
      this.mistMats[i].uniforms.uAspect.value = aspect;
    }

    this.fireMesh.scale.set(planeW, planeH, 1);
    this.fireMat.uniforms.uAspect.value = aspect;

    // Align GPU-instanced ember origin precisely with the foreground campfire logs
    const emberOriginX = (FOREGROUND_ANCHORS.campfireU - 0.5) * planeW;
    const emberOriginY = (FOREGROUND_ANCHORS.campfireV - 0.5) * planeH + 0.03 * planeH;
    this.emberSystem.material.uniforms.uOrigin.value.set(emberOriginX, emberOriginY, 0);
    this.emberSystem.material.uniforms.uViewScale.value.set(planeW * 0.5, planeH * 0.5);

    this.dustSystem.material.uniforms.uViewSize.value.set(planeW, planeH);
    this.postMat.uniforms.uResolution.value.set(width, height);
  }

  private handleResize(): void {
    this.currentWidth = Math.max(1, this.container.clientWidth || window.innerWidth);
    this.currentHeight = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.applyRendererResolution();
    this.layoutScene();
  }

  private handlePointerMove(e: PointerEvent): void {
    const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
    const ny = -((e.clientY / Math.max(1, window.innerHeight)) * 2 - 1);

    // Capture cursor velocity impulse alongside subtle normalized position
    const dx = nx - this.lastPointerX;
    const dy = ny - this.lastPointerY;
    this.lastPointerX = nx;
    this.lastPointerY = ny;

    this.pointerVelX = Math.max(-1.2, Math.min(1.2, this.pointerVelX + dx * 2.4));
    this.pointerVelY = Math.max(-1.2, Math.min(1.2, this.pointerVelY + dy * 2.4));
    this.pointerTargetX = Math.max(-1, Math.min(1, nx * 0.65 + this.pointerVelX * 0.35));
    this.pointerTargetY = Math.max(-1, Math.min(1, ny * 0.55 + this.pointerVelY * 0.25));
  }

  private getActiveHour(): number {
    if (this.input.settings.timeOverrideEnabled) {
      return this.input.settings.timeOverrideHour;
    }
    return getLocalClockHour();
  }

  private estimateTotalVramMB(): number {
    const dpr = this.renderer.getPixelRatio();
    // Backbuffer RGBA8 (2 buffers for swapchain) + ridge textures + small instanced buffers
    const fbMB = (this.currentWidth * dpr * this.currentHeight * dpr * 4 * 2) / (1024 * 1024);
    const geometryMB = 0.4;
    return Number((this.textures.estimatedVramMB + fbMB + geometryMB).toFixed(1));
  }

  private syncUniforms(dt: number): AtmosphereState {
    this.elapsedSec += dt;

    // Decay pointer velocity smoothly
    this.pointerVelX = expDamp(this.pointerVelX, 0, 5.5, dt);
    this.pointerVelY = expDamp(this.pointerVelY, 0, 5.5, dt);
    this.pointerTargetX = expDamp(this.pointerTargetX, this.lastPointerX * 0.65, 3.0, dt);
    this.pointerTargetY = expDamp(this.pointerTargetY, this.lastPointerY * 0.55, 3.0, dt);

    // Smooth CPU load & audio pulse
    this.smoothedCpuLoad = expDamp(this.smoothedCpuLoad, this.input.cpuLoad, 4.5, dt);

    let targetAudio = this.input.audioBassEnergy;
    if (this.input.autoAudioPulse) {
      // Rhythmic acoustic frontier bass pulse preview for Studio testing
      const beat = Math.pow(0.5 + 0.5 * Math.sin(this.elapsedSec * 4.4), 3.0);
      const sub = Math.pow(0.5 + 0.5 * Math.sin(this.elapsedSec * 2.2 + 0.9), 2.0);
      targetAudio = Math.max(targetAudio, beat * 0.65 + sub * 0.35);
    }
    this.smoothedAudioBass = expDamp(this.smoothedAudioBass, targetAudio, 12.0, dt);

    const activeHour = this.getActiveHour();
    const atm = evaluateAtmosphere(activeHour, this.smoothedCpuLoad);

    // Accumulate wind-driven cloud & mist drift cleanly without snapping when wind changes
    this.cloudOffset += dt * (0.14 + atm.windSpeed * 0.42);
    this.mistDrift += dt * (0.045 + atm.windSpeed * 0.11);

    // Heat-lightning / storm flash generator when CPU load > 65%
    if (atm.stormIntensity > 0.08) {
      this.nextLightningAt -= dt * (0.65 + atm.stormIntensity * 1.4);
      if (this.nextLightningAt <= 0) {
        this.lightningFlash = 0.65 + atm.stormIntensity * 0.55;
        this.nextLightningAt = 1.6 + Math.random() * (4.2 - atm.stormIntensity * 2.2);
        const lx = 0.18 + Math.random() * 0.64;
        const ly = 0.48 + Math.random() * 0.24;
        this.skyMat.uniforms.uLightningPos.value.set(lx, ly);
        for (const rm of this.ridgeMats) {
          rm.uniforms.uLightningPos.value.set(lx, ly);
        }
      }
    }
    this.lightningFlash = expDamp(this.lightningFlash, 0, 9.5, dt);

    // Organic multi-frequency campfire flicker + audio-reactive lantern pulse
    const flicker =
      0.92 +
      0.08 * Math.sin(this.elapsedSec * 7.3) +
      0.05 * Math.sin(this.elapsedSec * 16.9 + 1.1) +
      0.04 * Math.sin(this.elapsedSec * 29.1) +
      this.smoothedAudioBass * 0.28;

    const lanternPulse =
      0.94 +
      0.05 * Math.sin(this.elapsedSec * 4.2 + 0.5) +
      this.smoothedAudioBass * 0.68;

    // 1. Update Sky Dome Uniforms
    const su = this.skyMat.uniforms;
    su.uTime.value = this.elapsedSec;
    su.uCloudOffset.value = this.cloudOffset;
    setThreeColor(su.uSkyZenith.value, atm.skyZenith);
    setThreeColor(su.uSkyMid.value, atm.skyMid);
    setThreeColor(su.uSkyHorizon.value, atm.skyHorizon);
    setThreeColor(su.uSkyLower.value, atm.skyLower);
    setThreeColor(su.uSunColor.value, atm.sunColor);
    su.uSunPos.value.set(atm.sunPos[0], atm.sunPos[1]);
    su.uSunIntensity.value = atm.sunIntensity;
    su.uStarOpacity.value = atm.starOpacity;
    su.uMilkyWayOpacity.value = atm.milkyWayOpacity;
    setThreeColor(su.uCloudTint.value, atm.cloudTint);
    setThreeColor(su.uCloudShadow.value, atm.cloudShadow);
    su.uCloudCoverage.value = atm.cloudCoverage;
    su.uStormIntensity.value = atm.stormIntensity;
    su.uLightningFlash.value = this.lightningFlash;

    // 2. Update 4 Ridge Layer Uniforms & Damped Spring Parallax
    stepSpring2D(this.parallaxSpring, this.pointerTargetX, this.pointerTargetY, dt, 22, 9.2);
    const parallaxGain = (this.input.settings.parallaxStrength / 100) * (this.currentWidth / Math.max(1, this.currentHeight));
    const depthFactors = [0.014, 0.032, 0.056, 0.088];
    const ridgeColors: RGB[] = [
      atm.ridgeFarColor,
      atm.ridgeMidFarColor,
      atm.ridgeMidNearColor,
      atm.ridgeForeColor,
    ];

    for (let i = 0; i < this.layerGroups.length; i++) {
      const df = depthFactors[i];
      this.layerGroups[i].position.x = -this.parallaxSpring.x * df * parallaxGain;
      this.layerGroups[i].position.y = -this.parallaxSpring.y * df * 0.45 * (this.input.settings.parallaxStrength / 100);

      const ru = this.ridgeMats[i].uniforms;
      ru.uTime.value = this.elapsedSec;
      ru.uWindSpeed.value = atm.windSpeed;
      setThreeColor(ru.uRidgeColor.value, ridgeColors[i]);
      setThreeColor(ru.uRimSunColor.value, atm.rimSunColor);
      setThreeColor(ru.uMistColor.value, atm.mistColor);
      ru.uFireFlicker.value = flicker;
      ru.uLanternPulse.value = lanternPulse;
      ru.uCampfireGlowStrength.value = atm.campfireGlowStrength;
      ru.uLightningFlash.value = this.lightningFlash;
    }

    // 3. Update Volumetric Mist Ribbons
    const mistDepths = [0.022, 0.044, 0.068];
    for (let i = 0; i < this.mistMats.length; i++) {
      const mu = this.mistMats[i].uniforms;
      mu.uDrift.value = this.mistDrift * (0.7 + i * 0.35);
      setThreeColor(mu.uMistColor.value, atm.mistColor);
      mu.uMistDensity.value = atm.mistDensity;
      mu.uCampfireGlowStrength.value = atm.campfireGlowStrength;
      this.mistMeshes[i].position.x = -this.parallaxSpring.x * mistDepths[i] * parallaxGain;
    }

    // 4. Update Campfire Flame & Hanging Lantern Shader
    const fu = this.fireMat.uniforms;
    fu.uTime.value = this.elapsedSec;
    fu.uWindSpeed.value = atm.windSpeed;
    fu.uFireFlicker.value = flicker;
    fu.uLanternPulse.value = lanternPulse;
    fu.uCampfireGlowStrength.value = atm.campfireGlowStrength;

    // 5. Update GPU-Instanced Rising Embers & Dust Motes
    const eu = this.emberSystem.material.uniforms;
    eu.uTime.value = this.elapsedSec;
    eu.uWindSpeed.value = atm.windSpeed;
    eu.uTurbulence.value = atm.emberTurbulence;
    eu.uAudioPulse.value = this.smoothedAudioBass;
    eu.uGlowStrength.value = atm.campfireGlowStrength;

    const du = this.dustSystem.material.uniforms;
    du.uTime.value = this.elapsedSec;
    du.uWindSpeed.value = atm.windSpeed;
    setThreeColor(du.uMoteColor.value, atm.rimSunColor);
    du.uOpacity.value = 0.2 + atm.campfireGlowStrength * 0.22;

    // 6. Update Lightweight Vignette + 2.5% Film Grain Pass
    this.postMat.uniforms.uTime.value = this.elapsedSec;
    this.postMat.uniforms.uGrainEnabled.value = this.input.settings.filmGrain ? 1.0 : 0.0;

    return atm;
  }

  private emitTelemetry(atm: AtmosphereState): void {
    if (!this.onTelemetry) return;
    const perfMem = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
    const jsHeapMB = perfMem ? Number((perfMem.usedJSHeapSize / (1024 * 1024)).toFixed(1)) : null;

    this.onTelemetry({
      fps: this.isPaused ? 0 : this.currentFps,
      vramMB: this.estimateTotalVramMB(),
      jsHeapMB,
      period: atm.period,
      activeHour: atm.hour,
      stormIntensity: atm.stormIntensity,
      isSoftwareGl: this.isSoftwareGl,
      isPaused: this.isPaused,
    });
  }

  /**
   * Software-WebGL pacing helper (WebGL2 fenceSync + 80ms breathe) so headless Chromium
   * and CPU-rendered environments stay completely responsive.
   */
  private afterSoftwareDraw(cb: () => void): void {
    if (this.disposed || this.isPaused) return;
    const gl = this.renderer.getContext();
    if ('fenceSync' in gl && typeof gl.fenceSync === 'function') {
      const gl2 = gl as WebGL2RenderingContext;
      const sync = gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl2.flush();
      const poll = () => {
        if (this.disposed || this.isPaused) {
          if (sync) gl2.deleteSync(sync);
          return;
        }
        const status = sync ? gl2.getSyncParameter(sync, gl2.SYNC_STATUS) : gl2.SIGNALED;
        if (status === gl2.UNSIGNALED) {
          this.isTimerFrame = true;
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl2.deleteSync(sync);
          this.isTimerFrame = true;
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.isTimerFrame = true;
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.isTimerFrame = true;
      this.frameId = window.setTimeout(cb, 80);
    }
  }

  private cancelScheduledFrame(): void {
    if (!this.frameId) return;
    if (this.isTimerFrame) {
      window.clearTimeout(this.frameId);
    } else {
      window.cancelAnimationFrame(this.frameId);
    }
    this.frameId = 0;
  }

  private scheduleNextFrame(immediate = false): void {
    if (this.disposed || this.isPaused) return;
    if (this.isSoftwareGl && !immediate) {
      this.afterSoftwareDraw(this.tick);
    } else {
      this.isTimerFrame = false;
      this.frameId = window.requestAnimationFrame(this.tick);
    }
  }

  private tick = (): void => {
    if (this.disposed || this.isPaused) return;

    const now = performance.now();
    const targetInterval = this.input.settings.fpsCap === 30 ? 1000 / 30 : 1000 / 60;

    // On real GPUs, honor the 30/60 FPS cap cleanly
    if (!this.isSoftwareGl && now - this.lastRenderMs < targetInterval - 1.5) {
      this.scheduleNextFrame(false);
      return;
    }

    const dt = Math.min(0.1, Math.max(0.001, (now - this.lastTimeMs) / 1000));
    this.lastTimeMs = now;
    this.lastRenderMs = now;

    const atm = this.syncUniforms(dt);
    this.renderer.render(this.scene, this.camera);

    // Measure FPS every ~500ms
    this.fpsFrames++;
    const windowElapsed = now - this.fpsWindowStart;
    if (windowElapsed >= 500) {
      this.currentFps = Math.round((this.fpsFrames * 1000) / windowElapsed);
      this.fpsFrames = 0;
      this.fpsWindowStart = now;
    }

    if (now - this.lastTelemetryEmit >= 350) {
      this.lastTelemetryEmit = now;
      this.emitTelemetry(atm);
    }

    this.scheduleNextFrame(false);
  };

  public dispose(): void {
    this.disposed = true;
    this.cancelScheduledFrame();

    window.removeEventListener('resize', this.boundResize);
    window.removeEventListener('pointermove', this.boundPointerMove);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.boundContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.boundContextRestored);

    this.textures.dispose();
    this.skyMat.dispose();
    this.ridgeMats.forEach((m) => m.dispose());
    this.mistMats.forEach((m) => m.dispose());
    this.fireMat.dispose();
    this.emberSystem.geometry.dispose();
    this.emberSystem.material.dispose();
    this.dustSystem.geometry.dispose();
    this.dustSystem.material.dispose();
    this.postMat.dispose();
    this.sharedPlaneGeometries.forEach((g) => g.dispose());

    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
