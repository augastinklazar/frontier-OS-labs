import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  CAMP_IMAGE_ASPECT,
  CampAtmosphereState,
  CampStationId,
  CAMP_STATIONS,
} from '../utils/campClock';

const CAMP_IMAGE_URL = '/src/assets/images/frontier_camp_vista_1797348645807.jpg';

interface CampSceneCanvasProps {
  atmosphere: CampAtmosphereState;
  hoveredStation: CampStationId | null;
  activeStation: CampStationId | null;
  cpuLoad: number;
  audioEnergy: number;
  ecoFpsCap: 30 | 60;
  onParallaxUpdate?: (offsetX: number, offsetY: number, zoom: number, focusX: number, focusY: number) => void;
}

const CAMP_VERTEX_SHADER = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const CAMP_FRAGMENT_SHADER = `
  precision highp float;

  uniform sampler2D uMap;
  uniform vec2 uResolution;
  uniform float uImageAspect;
  uniform float uTime;

  // Parallax & Focus Zoom
  uniform vec2 uParallax;
  uniform float uZoom;
  uniform vec2 uFocusUv;

  // 5-Phase Real-Time Clock Atmosphere Uniforms
  uniform vec3 uGradeColor;
  uniform vec3 uSkyTint;
  uniform float uExposure;
  uniform float uSaturation;
  uniform float uGodRayIntensity;
  uniform float uMistIntensity;
  uniform float uDuskCrimson;
  uniform float uMoonlight;
  uniform float uStarVisibility;
  uniform float uCampfireIntensity;
  uniform vec4 uLanterns; // x=table, y=tent, z=pavilion, w=corner

  // Live Reactive & Hover Uniforms
  uniform float uAudioEnergy;
  uniform float uCpuLoad;
  uniform vec2 uHoverUv;
  uniform float uHoverGlow;
  uniform float uDrawerVignette;

  varying vec2 vUv;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float amp = 0.5;
    for (int i = 0; i < 3; i++) {
      v += amp * vnoise(p);
      p = p * 2.04 + vec2(11.3, 7.1);
      amp *= 0.5;
    }
    return v;
  }

  vec2 coverUv(vec2 screenUv, float viewAspect, float imgAspect) {
    vec2 uv = screenUv;
    if (viewAspect > imgAspect) {
      float scaleY = imgAspect / viewAspect;
      uv.y = (uv.y - 0.5) * scaleY + 0.5;
    } else {
      float scaleX = viewAspect / imgAspect;
      uv.x = (uv.x - 0.5) * scaleX + 0.5;
    }
    return uv;
  }

  float radialLight(vec2 uv, vec2 pos, float radius, float aspect) {
    vec2 d = uv - pos;
    d.x *= aspect;
    float dist = length(d);
    return exp(-(dist * dist) / max(0.0004, radius * radius));
  }

  void main() {
    float viewAspect = uResolution.x / max(1.0, uResolution.y);

    // 1. Base cover UV + smooth station focus zoom
    vec2 baseUv = coverUv(vUv, viewAspect, uImageAspect);
    vec2 zoomedUv = (baseUv - uFocusUv) / max(1.0, uZoom) + uFocusUv;

    // 2. Layered 2.5D depth parallax (sky slow, midground medium, foreground table fastest)
    float depthBand = mix(1.28, 0.34, smoothstep(0.12, 0.78, zoomedUv.y));
    vec2 sampleUv = clamp(zoomedUv + uParallax * depthBand, 0.003, 0.997);

    vec3 tex = texture2D(uMap, sampleUv).rgb;
    float lum = dot(tex, vec3(0.299, 0.587, 0.114));

    // Identify sunlit sky opening & distant horizon gap for atmospheric sky replacement & starfield
    float skyBlueness = clamp((tex.b - tex.r * 0.65) * 2.4, 0.0, 1.0);
    float skyMask = smoothstep(0.42, 0.68, sampleUv.y) * smoothstep(0.46, 0.80, lum) * mix(0.65, 1.0, skyBlueness);
    float upperCanopyEdge = smoothstep(0.42, 0.85, sampleUv.y) * smoothstep(0.18, 0.52, lum) * (1.0 - skyMask);

    // 3. Base 5-phase color grading & saturation
    vec3 lumaVec = vec3(lum);
    vec3 graded = mix(lumaVec, tex, uSaturation);
    graded *= uGradeColor * uExposure;

    // Sky phase tinting (cerulean day / crimson dusk / deep indigo evening / ink-black midnight)
    vec3 nightSkyTarget = uSkyTint * (0.55 + 0.45 * (1.0 - sampleUv.y));
    float skyReplaceStrength = clamp(uDuskCrimson * 0.72 + uMoonlight * 0.86 + (1.0 - uExposure) * 0.65, 0.0, 0.92);
    graded = mix(graded, mix(graded * uSkyTint * 1.35, nightSkyTarget, 0.72), skyMask * skyReplaceStrength);

    // Day cerulean sky lift & sunlit cloud shimmer
    float dayFactor = smoothstep(0.88, 1.10, uExposure) * (1.0 - uDuskCrimson) * (1.0 - uMoonlight);
    if (dayFactor > 0.01) {
      float cloudDrift = fbm(vec2(sampleUv.x * 3.8 + uTime * 0.014, sampleUv.y * 2.6));
      graded += vec3(0.06, 0.14, 0.24) * skyMask * dayFactor * (0.55 + 0.45 * cloudDrift);
    }

    // 4. Dawn Volumetric Diagonal God-Rays piercing the live-oak canopy (silky & atmospheric)
    if (uGodRayIntensity > 0.01) {
      vec2 rayCoord = sampleUv - vec2(0.44, 0.96);
      float beamAngle = rayCoord.x * 0.86 + rayCoord.y * 0.51;
      float rays1 = sin(beamAngle * 24.0 + uTime * 0.18) * 0.5 + 0.5;
      float rays2 = sin(beamAngle * 41.0 - uTime * 0.11 + 1.4) * 0.5 + 0.5;
      float rayNoise = fbm(vec2(beamAngle * 6.5, sampleUv.y * 2.5 - uTime * 0.04));
      float rayEnvelope = smoothstep(0.10, 0.88, sampleUv.y) * (1.0 - smoothstep(0.0, 0.28, abs(sampleUv.x - 0.50) - 0.18));
      float shafts = pow(rays1 * 0.6 + rays2 * 0.4, 2.3) * (0.55 + 0.45 * rayNoise) * rayEnvelope;
      vec3 dawnBeamCol = mix(vec3(0.98, 0.82, 0.48), vec3(0.90, 0.54, 0.26), uDuskCrimson);
      graded += dawnBeamCol * shafts * uGodRayIntensity * 0.23;
    }

    // 5. Golden-green morning / evening ground mist across the clearing
    if (uMistIntensity > 0.01) {
      float windSpeed = 0.018 + uCpuLoad * 0.025;
      float mistNoise = fbm(vec2(sampleUv.x * 3.2 - uTime * windSpeed, sampleUv.y * 4.2));
      float mistBand = smoothstep(0.60, 0.26, sampleUv.y) * smoothstep(0.04, 0.24, sampleUv.y);
      vec3 mistCol = mix(vec3(0.72, 0.80, 0.58), vec3(0.18, 0.24, 0.36), uMoonlight);
      mistCol = mix(mistCol, vec3(0.76, 0.36, 0.18), uDuskCrimson * 0.65);
      graded = mix(graded, mistCol, mistBand * mistNoise * uMistIntensity * 0.26);
    }

    // 6. Dusk Crimson (#B81D24) & Burnt Amber (#A86E32) moody horizon wash
    if (uDuskCrimson > 0.01) {
      float horizonGlow = smoothstep(0.28, 0.68, sampleUv.y) * smoothstep(0.98, 0.50, sampleUv.y);
      vec3 crimsonAmber = mix(vec3(0.658, 0.431, 0.196), vec3(0.722, 0.114, 0.141), smoothstep(0.45, 0.78, sampleUv.y));
      graded += crimsonAmber * horizonGlow * (0.14 + 0.34 * skyMask) * uDuskCrimson;
    }

    // 7. Midnight Starry Ink-Black Sky (#11100E) + Cool Moonlight Rim-Light
    if (uStarVisibility > 0.01) {
      vec2 starGrid = sampleUv * vec2(170.0, 96.0);
      vec2 cell = floor(starGrid);
      vec2 local = fract(starGrid) - 0.5;
      float rnd = hash21(cell);
      if (rnd > 0.965) {
        float dist = length(local);
        float twinkle = 0.55 + 0.45 * sin(uTime * (2.2 + rnd * 4.5) + rnd * 62.0);
        float star = smoothstep(0.22, 0.02, dist) * twinkle;
        graded += vec3(0.90, 0.93, 1.0) * star * skyMask * uStarVisibility * 0.95;
      }
    }

    if (uMoonlight > 0.01) {
      // Cool silver-blue moonlight rim on canopy & tent tops
      float moonRim = upperCanopyEdge * 0.52 + smoothstep(0.26, 0.52, sampleUv.y) * smoothstep(0.44, 0.78, lum) * 0.28;
      graded += vec3(0.38, 0.52, 0.74) * moonRim * uMoonlight * 0.24;
    }

    // 8. Sequential Kerosene Lanterns + Campfire: Albedo-Preserving Warm Bounce + Subtle 35mm Halation
    float audioPulse = 1.0 + uAudioEnergy * 0.22;
    float flicker1 = (0.93 + 0.07 * sin(uTime * 7.3) * cos(uTime * 11.7)) * audioPulse;
    float flicker2 = (0.94 + 0.06 * sin(uTime * 6.1 + 1.8) * cos(uTime * 9.4)) * audioPulse;
    float fireFlicker = (0.88 + 0.12 * sin(uTime * 9.2) * cos(uTime * 14.3) + 0.06 * sin(uTime * 21.0)) * audioPulse;

    // Warm surface bounce illuminates painted textures naturally; halation adds subtle 35mm red-amber aura
    vec3 bounceAmber = vec3(1.18, 0.72, 0.30);
    vec3 halationCol = vec3(0.84, 0.28, 0.10);
    vec3 flameBloomCol = vec3(1.0, 0.76, 0.38);
    vec3 fireBounceCol = vec3(1.22, 0.56, 0.20);

    // 8a. Center Table Kerosene Lantern (ignites 1st)
    if (uLanterns.x > 0.01) {
      vec2 pTable = vec2(0.472, 0.315);
      float pool = radialLight(sampleUv, pTable, 0.21, uImageAspect);
      float halation = radialLight(sampleUv, pTable, 0.072, uImageAspect);
      float wick = radialLight(sampleUv, pTable, 0.021, uImageAspect);
      vec3 light = tex * bounceAmber * pool * 0.54 + halationCol * halation * 0.14 + flameBloomCol * wick * 0.24;
      graded += light * uLanterns.x * flicker1;
    }

    // 8b. Arthur's Tent Lantern (ignites 2nd)
    if (uLanterns.y > 0.01) {
      vec2 pTent = vec2(0.232, 0.365);
      float pool = radialLight(sampleUv, pTent, 0.19, uImageAspect);
      float halation = radialLight(sampleUv, pTent, 0.065, uImageAspect);
      float wick = radialLight(sampleUv, pTent, 0.022, uImageAspect);
      vec3 light = tex * bounceAmber * pool * 0.46 + halationCol * halation * 0.11 + flameBloomCol * wick * 0.16;
      graded += light * uLanterns.y * flicker2;
    }

    // 8c. High-Canopy Supply Pavilion Lantern (ignites 3rd)
    if (uLanterns.z > 0.01) {
      vec2 pPav = vec2(0.79, 0.43);
      float pool = radialLight(sampleUv, pPav, 0.21, uImageAspect);
      float halation = radialLight(sampleUv, pPav, 0.068, uImageAspect);
      float wick = radialLight(sampleUv, pPav, 0.022, uImageAspect);
      vec3 light = tex * bounceAmber * pool * 0.46 + halationCol * halation * 0.11 + flameBloomCol * wick * 0.15;
      graded += light * uLanterns.z * flicker1;
    }

    // 8d. Foreground Bottom-Right Corner Lantern (ignites with table)
    if (uLanterns.w > 0.01) {
      vec2 pCorner = vec2(0.975, 0.19);
      float pool = radialLight(sampleUv, pCorner, 0.20, uImageAspect);
      float halation = radialLight(sampleUv, pCorner, 0.075, uImageAspect);
      float wick = radialLight(sampleUv, pCorner, 0.026, uImageAspect);
      vec3 light = tex * bounceAmber * pool * 0.50 + halationCol * halation * 0.14 + flameBloomCol * wick * 0.22;
      graded += light * uLanterns.w * flicker2;
    }

    // 8e. Stone-Ringed Campfire Pit Warm Pool & Ember Halation
    if (uCampfireIntensity > 0.01) {
      vec2 pFire = vec2(0.665, 0.225);
      float firePool = radialLight(sampleUv, pFire, 0.25, uImageAspect);
      float fireHalation = radialLight(sampleUv, pFire, 0.09, uImageAspect);
      float fireCore = radialLight(sampleUv, pFire, 0.032, uImageAspect);
      vec3 light = tex * fireBounceCol * firePool * 0.62 + halationCol * fireHalation * 0.16 + flameBloomCol * fireCore * 0.22;
      graded += light * uCampfireIntensity * fireFlicker;
    }

    // 9. Interactive Station Hover Warm Rim-Light (texture-preserving subtle lift + halation)
    if (uHoverGlow > 0.005) {
      float hoverHalo = radialLight(sampleUv, uHoverUv, 0.14, uImageAspect);
      float hoverRim = radialLight(sampleUv, uHoverUv, 0.065, uImageAspect);
      graded += (tex * vec3(0.32, 0.22, 0.11) * hoverHalo + halationCol * hoverRim * 0.09) * uHoverGlow;
    }

    // 10. Subtle filmic vignette (deepens slightly when a station parchment drawer is open)
    vec2 centered = vUv - 0.5;
    float vigDist = dot(centered, centered);
    float vigStrength = mix(0.36, 0.66, uDrawerVignette);
    float vignette = 1.0 - smoothstep(0.18, 0.68, vigDist) * vigStrength;
    graded *= vignette;

    // Lightweight 1.8% animated film grain
    float grain = (hash21(vUv * uResolution + fract(uTime * 17.0)) - 0.5) * 0.02;
    graded += grain;

    // Gentle filmic shoulder compression: preserves midtone fidelity while preventing harsh white glare
    vec3 clampedPos = max(graded, vec3(0.0));
    graded = (clampedPos * (1.0 + clampedPos * 0.14)) / (vec3(1.0) + clampedPos * 0.34);
    graded = clamp(graded, 0.0, 1.0);

    gl_FragColor = vec4(graded, 1.0);
  }
`;

const PARTICLE_VERTEX_SHADER = `
  attribute float aPhase;
  attribute float aSize;
  attribute float aKind; // 0 = rising campfire ember, 1 = sunlit dust mote / firefly

  uniform float uTime;
  uniform float uEmberIntensity;
  uniform float uFireflyBlend;
  uniform float uCpuLoad;
  uniform float uPixelRatio;

  varying float vAlpha;
  varying float vKind;
  varying float vTwinkle;

  void main() {
    vKind = aKind;
    vec3 pos = position;

    if (aKind < 0.5) {
      // Rising campfire embers from stone pit (right-center foreground)
      float speed = 0.09 + fract(aPhase * 3.17) * 0.08 + uCpuLoad * 0.07;
      float life = fract(aPhase + uTime * speed);
      float driftX = sin(uTime * (1.8 + aPhase * 3.0) + aPhase * 12.0) * (0.04 + life * 0.14);
      pos.x += driftX + uCpuLoad * life * 0.09;
      pos.y += life * 0.82;
      float fadeIn = smoothstep(0.0, 0.12, life);
      float fadeOut = 1.0 - smoothstep(0.55, 1.0, life);
      vAlpha = fadeIn * fadeOut * uEmberIntensity;
      vTwinkle = 0.72 + 0.28 * sin(uTime * 11.0 + aPhase * 40.0);
      gl_PointSize = aSize * uPixelRatio * (1.0 - life * 0.45);
    } else {
      // Drifting sunlit pollen motes (Dawn/Day) -> Glowing fireflies (Evening/Midnight)
      float t = uTime * (0.28 + fract(aPhase * 5.3) * 0.25);
      pos.x += sin(t + aPhase * 19.0) * 0.08;
      pos.y += cos(t * 0.8 + aPhase * 11.0) * 0.06;
      float pulse = 0.45 + 0.55 * sin(uTime * (1.8 + fract(aPhase * 7.1) * 2.2) + aPhase * 31.0);
      vAlpha = mix(0.32, 0.82, uFireflyBlend) * pulse;
      vTwinkle = pulse;
      gl_PointSize = aSize * uPixelRatio * mix(0.85, 1.25, uFireflyBlend);
    }

    gl_Position = vec4(pos.xy, 0.0, 1.0);
  }
`;

const PARTICLE_FRAGMENT_SHADER = `
  precision highp float;
  uniform float uFireflyBlend;
  varying float vAlpha;
  varying float vKind;
  varying float vTwinkle;

  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = length(c);
    if (d > 0.5) discard;
    float glow = smoothstep(0.5, 0.05, d);

    vec3 emberCol = mix(vec3(1.0, 0.42, 0.12), vec3(1.0, 0.86, 0.46), glow * vTwinkle);
    vec3 moteCol = mix(vec3(1.0, 0.94, 0.74), vec3(0.88, 0.96, 0.45), uFireflyBlend);
    vec3 col = vKind < 0.5 ? emberCol : moteCol;

    gl_FragColor = vec4(col, glow * vAlpha);
  }
`;

/**
 * Full-bleed 2.5D Painterly Camp Vista powered by Three.js + custom GLSL atmosphere,
 * volumetric Dawn god-rays, sequential Dusk kerosene lanterns, Midnight stars/moonlight,
 * and GPU-instanced campfire embers & fireflies (< 15 MB VRAM on Intel Iris Xe).
 */
export function CampSceneCanvas({
  atmosphere,
  hoveredStation,
  activeStation,
  cpuLoad,
  audioEnergy,
  ecoFpsCap,
  onParallaxUpdate,
}: CampSceneCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglReady, setWebglReady] = useState(false);

  // Store mutable React props in refs so WebGLRenderer mounts exactly once
  const stateRef = useRef({
    atmosphere,
    hoveredStation,
    activeStation,
    cpuLoad,
    audioEnergy,
    ecoFpsCap,
    onParallaxUpdate,
  });
  stateRef.current = {
    atmosphere,
    hoveredStation,
    activeStation,
    cpuLoad,
    audioEnergy,
    ecoFpsCap,
    onParallaxUpdate,
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // Software WebGL probe (per threejs skill)
    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      return;
    }

    const pixelRatio = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    // Load painterly camp vista texture
    const loader = new THREE.TextureLoader();
    const campTexture = loader.load(CAMP_IMAGE_URL, () => {
      setWebglReady(true);
    });
    campTexture.colorSpace = THREE.SRGBColorSpace;
    campTexture.minFilter = THREE.LinearMipmapLinearFilter;
    campTexture.magFilter = THREE.LinearFilter;
    campTexture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

    const quadGeo = new THREE.PlaneGeometry(2, 2);
    const quadMat = new THREE.ShaderMaterial({
      vertexShader: CAMP_VERTEX_SHADER,
      fragmentShader: CAMP_FRAGMENT_SHADER,
      depthWrite: false,
      depthTest: false,
      uniforms: {
        uMap: { value: campTexture },
        uResolution: { value: new THREE.Vector2(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight) },
        uImageAspect: { value: CAMP_IMAGE_ASPECT },
        uTime: { value: 0 },
        uParallax: { value: new THREE.Vector2(0, 0) },
        uZoom: { value: 1.0 },
        uFocusUv: { value: new THREE.Vector2(0.5, 0.5) },
        uGradeColor: { value: new THREE.Vector3(1, 1, 1) },
        uSkyTint: { value: new THREE.Vector3(0.6, 0.8, 1.0) },
        uExposure: { value: 1.0 },
        uSaturation: { value: 1.0 },
        uGodRayIntensity: { value: 0.5 },
        uMistIntensity: { value: 0.4 },
        uDuskCrimson: { value: 0.0 },
        uMoonlight: { value: 0.0 },
        uStarVisibility: { value: 0.0 },
        uCampfireIntensity: { value: 0.2 },
        uLanterns: { value: new THREE.Vector4(0, 0, 0, 0) },
        uAudioEnergy: { value: 0 },
        uCpuLoad: { value: 0.2 },
        uHoverUv: { value: new THREE.Vector2(0.5, 0.5) },
        uHoverGlow: { value: 0 },
        uDrawerVignette: { value: 0 },
      },
    });
    const quadMesh = new THREE.Mesh(quadGeo, quadMat);
    scene.add(quadMesh);

    // Lightweight GPU particle system: 44 embers + 52 sunlit motes/fireflies
    const emberCount = 44;
    const moteCount = 52;
    const totalParticles = emberCount + moteCount;
    const positions = new Float32Array(totalParticles * 3);
    const phases = new Float32Array(totalParticles);
    const sizes = new Float32Array(totalParticles);
    const kinds = new Float32Array(totalParticles);

    for (let i = 0; i < totalParticles; i++) {
      phases[i] = Math.random();
      if (i < emberCount) {
        // Spawn around the stone-ringed campfire pit (NDC x ~ +0.32, y ~ -0.56)
        positions[i * 3] = 0.26 + (Math.random() - 0.5) * 0.16;
        positions[i * 3 + 1] = -0.62 + (Math.random() - 0.5) * 0.08;
        positions[i * 3 + 2] = 0;
        sizes[i] = 4.0 + Math.random() * 5.0;
        kinds[i] = 0;
      } else {
        // Distributed across sunlit canopy & meadow clearing
        positions[i * 3] = (Math.random() - 0.5) * 1.85;
        positions[i * 3 + 1] = -0.45 + Math.random() * 1.15;
        positions[i * 3 + 2] = 0;
        sizes[i] = 3.5 + Math.random() * 4.5;
        kinds[i] = 1;
      }
    }

    const particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    particleGeo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    particleGeo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    particleGeo.setAttribute('aKind', new THREE.BufferAttribute(kinds, 1));

    const particleMat = new THREE.ShaderMaterial({
      vertexShader: PARTICLE_VERTEX_SHADER,
      fragmentShader: PARTICLE_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uEmberIntensity: { value: 0.2 },
        uFireflyBlend: { value: 0.1 },
        uCpuLoad: { value: 0.2 },
        uPixelRatio: { value: pixelRatio },
      },
    });
    const particles = new THREE.Points(particleGeo, particleMat);
    particles.frustumCulled = false;
    scene.add(particles);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Damped mouse & camera focus state (zero allocations inside loop)
    let targetMouseX = 0;
    let targetMouseY = 0;
    let curParallaxX = 0;
    let curParallaxY = 0;
    let curZoom = 1.0;
    let curFocusX = 0.5;
    let curFocusY = 0.5;
    let curHoverGlow = 0;
    let curHoverX = 0.5;
    let curHoverY = 0.5;
    let curDrawerVignette = 0;
    let lastClock = performance.now();
    let elapsed = 0;
    let frameId = 0;
    let disposed = false;

    const onPointerMove = (e: PointerEvent) => {
      const w = Math.max(1, window.innerWidth);
      const h = Math.max(1, window.innerHeight);
      targetMouseX = (e.clientX / w - 0.5) * 2;
      targetMouseY = (e.clientY / h - 0.5) * 2;
    };

    const onResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      renderer.setSize(w, h);
      quadMat.uniforms.uResolution.value.set(w, h);
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglReady(false);
    };
    const onContextRestored = () => {
      setWebglReady(true);
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('resize', onResize);
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const findStationUv = (id: CampStationId | null): { x: number; y: number } | null => {
      if (!id) return null;
      const s = CAMP_STATIONS.find((st) => st.id === id);
      if (!s) return null;
      return { x: s.imgX, y: 1 - s.imgY };
    };

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (gl && typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) return;
          const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (status === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 90);
      }
    }

    let lastRenderTime = 0;

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const { atmosphere: atm, hoveredStation: hovId, activeStation: actId, cpuLoad: cpu, audioEnergy: aud, ecoFpsCap: cap, onParallaxUpdate: notify } =
        stateRef.current;

      // Eco 30fps cap pacing on GPU
      if (!isSoftwareGl && cap === 30 && now - lastRenderTime < 31) {
        frameId = requestAnimationFrame(tick);
        return;
      }
      lastRenderTime = now;

      const dt = Math.min(0.08, Math.max(0.001, (now - lastClock) / 1000));
      lastClock = now;
      elapsed += dt;

      // Camera focus targets: active station zooms 1.05x, hovered station nudges focus slightly
      const activeUv = findStationUv(actId);
      const hoverUv = findStationUv(hovId);

      const targetZoom = actId ? 1.055 : hovId ? 1.016 : 1.0;
      const targetFocusX = activeUv ? activeUv.x : hoverUv ? 0.5 + (hoverUv.x - 0.5) * 0.45 : 0.5;
      const targetFocusY = activeUv ? activeUv.y : hoverUv ? 0.5 + (hoverUv.y - 0.5) * 0.45 : 0.5;

      const targetPx = actId ? 0 : targetMouseX * 0.011;
      const targetPy = actId ? 0 : -targetMouseY * 0.008;

      curParallaxX = THREE.MathUtils.damp(curParallaxX, targetPx, 4.5, dt);
      curParallaxY = THREE.MathUtils.damp(curParallaxY, targetPy, 4.5, dt);
      curZoom = THREE.MathUtils.damp(curZoom, targetZoom, 5.2, dt);
      curFocusX = THREE.MathUtils.damp(curFocusX, targetFocusX, 5.2, dt);
      curFocusY = THREE.MathUtils.damp(curFocusY, targetFocusY, 5.2, dt);
      curDrawerVignette = THREE.MathUtils.damp(curDrawerVignette, actId ? 1 : 0, 5.5, dt);

      if (hoverUv) {
        curHoverX = THREE.MathUtils.damp(curHoverX, hoverUv.x, 9.0, dt);
        curHoverY = THREE.MathUtils.damp(curHoverY, hoverUv.y, 9.0, dt);
      }
      curHoverGlow = THREE.MathUtils.damp(curHoverGlow, hoverUv && !actId ? 1 : 0, 8.0, dt);

      // Update uniforms cleanly (zero allocations)
      const u = quadMat.uniforms;
      u.uTime.value = elapsed;
      u.uParallax.value.set(curParallaxX, curParallaxY);
      u.uZoom.value = curZoom;
      u.uFocusUv.value.set(curFocusX, curFocusY);
      u.uGradeColor.value.set(atm.gradeColor[0], atm.gradeColor[1], atm.gradeColor[2]);
      u.uSkyTint.value.set(atm.skyTint[0], atm.skyTint[1], atm.skyTint[2]);
      u.uExposure.value = atm.exposure;
      u.uSaturation.value = atm.saturation;
      u.uGodRayIntensity.value = atm.godRayIntensity;
      u.uMistIntensity.value = atm.mistIntensity;
      u.uDuskCrimson.value = atm.duskCrimson;
      u.uMoonlight.value = atm.moonlight;
      u.uStarVisibility.value = atm.starVisibility;
      u.uCampfireIntensity.value = atm.campfireIntensity;
      u.uLanterns.value.set(atm.lanterns.table, atm.lanterns.tent, atm.lanterns.pavilion, atm.lanterns.corner);
      u.uAudioEnergy.value = aud;
      u.uCpuLoad.value = cpu / 100;
      u.uHoverUv.value.set(curHoverX, curHoverY);
      u.uHoverGlow.value = curHoverGlow;
      u.uDrawerVignette.value = curDrawerVignette;

      particleMat.uniforms.uTime.value = elapsed;
      particleMat.uniforms.uEmberIntensity.value = Math.min(1.0, atm.emberIntensity + (cpu > 65 ? 0.25 : 0));
      particleMat.uniforms.uFireflyBlend.value = atm.fireflyBlend;
      particleMat.uniforms.uCpuLoad.value = cpu / 100;

      renderer.render(scene, camera);

      if (notify) {
        notify(curParallaxX, curParallaxY, curZoom, curFocusX, curFocusY);
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      quadGeo.dispose();
      quadMat.dispose();
      particleGeo.dispose();
      particleMat.dispose();
      campTexture.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      className="fixed inset-0 z-0 overflow-hidden bg-[#11100E]"
      data-testid="camp-scene-canvas"
      data-phase={atmosphere.phase}
      data-webgl={webglReady ? 'ready' : 'fallback'}
    >
      {/* Graceful fallback / instant first-paint painterly backdrop */}
      <img
        src={CAMP_IMAGE_URL}
        alt="FrontierOS Clemens Point and Horseshoe Overlook camp clearing vista"
        referrerPolicy="no-referrer"
        className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-500 ${
          webglReady ? 'opacity-0 pointer-events-none' : 'opacity-100'
        }`}
      />
      {/* Isolated WebGL mount container */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />
    </div>
  );
}
