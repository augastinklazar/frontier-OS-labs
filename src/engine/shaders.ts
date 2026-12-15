import * as THREE from 'three';
import { FOREGROUND_ANCHORS } from './ridgeTextures';

const GLSL_NOISE_CHUNK = /* glsl */ `
float hash21(vec2 p) {
  p = fract(p * vec2(234.34, 435.345));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}

float valueNoise(vec2 p) {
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
  float a = 0.5;
  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 4; i++) {
    v += a * valueNoise(p);
    p = rot * p * 2.03 + vec2(17.1, 31.7);
    a *= 0.5;
  }
  return v;
}
`;

/**
 * 1. Dynamic Sky Dome Shader:
 * - Physically-inspired 4-stop time-of-day gradient
 * - Sun / Moon Mie glow
 * - Twinkling starfield & diagonal Milky Way band at night
 * - Layered drifting painterly clouds & storm overcast
 * - Distant heat-lightning flashes at high CPU load (> 65%)
 */
export function createSkyShaderMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    depthWrite: false,
    depthTest: false,
    uniforms: {
      uTime: { value: 0 },
      uCloudOffset: { value: 0 },
      uAspect: { value: 16 / 9 },
      uSkyZenith: { value: new THREE.Color('#21131C') },
      uSkyMid: { value: new THREE.Color('#6E1B24') },
      uSkyHorizon: { value: new THREE.Color('#B81D24') },
      uSkyLower: { value: new THREE.Color('#A86E32') },
      uSunColor: { value: new THREE.Color('#F29C4B') },
      uSunPos: { value: new THREE.Vector2(0.72, 0.36) },
      uSunIntensity: { value: 0.85 },
      uStarOpacity: { value: 0.15 },
      uMilkyWayOpacity: { value: 0.05 },
      uCloudTint: { value: new THREE.Color('#D4563B') },
      uCloudShadow: { value: new THREE.Color('#3A161E') },
      uCloudCoverage: { value: 0.4 },
      uStormIntensity: { value: 0.0 },
      uLightningFlash: { value: 0.0 },
      uLightningPos: { value: new THREE.Vector2(0.32, 0.52) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv;

      uniform float uTime;
      uniform float uCloudOffset;
      uniform float uAspect;
      uniform vec3 uSkyZenith;
      uniform vec3 uSkyMid;
      uniform vec3 uSkyHorizon;
      uniform vec3 uSkyLower;
      uniform vec3 uSunColor;
      uniform vec2 uSunPos;
      uniform float uSunIntensity;
      uniform float uStarOpacity;
      uniform float uMilkyWayOpacity;
      uniform vec3 uCloudTint;
      uniform vec3 uCloudShadow;
      uniform float uCloudCoverage;
      uniform float uStormIntensity;
      uniform float uLightningFlash;
      uniform vec2 uLightningPos;

      ${GLSL_NOISE_CHUNK}

      float starLayer(vec2 uv, float scale, float threshold, float time) {
        vec2 gv = fract(uv * scale) - 0.5;
        vec2 id = floor(uv * scale);
        float rnd = hash21(id);
        if (rnd < threshold) return 0.0;

        vec2 offset = (vec2(hash21(id + 13.7), hash21(id + 71.3)) - 0.5) * 0.65;
        float dist = length(gv - offset);
        float size = mix(0.025, 0.08, fract(rnd * 97.3));
        float core = smoothstep(size, 0.0, dist);
        float twinkle = 0.58 + 0.42 * sin(time * (1.2 + fract(rnd * 41.0) * 2.8) + rnd * 62.8);
        return core * twinkle * smoothstep(threshold, 1.0, rnd);
      }

      void main() {
        float y = clamp(vUv.y, 0.0, 1.0);

        // 4-stop physically-inspired atmospheric sky gradient
        vec3 col = mix(uSkyLower, uSkyHorizon, smoothstep(0.14, 0.36, y));
        col = mix(col, uSkyMid, smoothstep(0.32, 0.62, y));
        col = mix(col, uSkyZenith, smoothstep(0.56, 0.98, y));

        // Aspect-corrected vector to sun/moon
        vec2 aspectUv = vec2(vUv.x * uAspect, vUv.y);
        vec2 aspectSun = vec2(uSunPos.x * uAspect, uSunPos.y);
        float sunDist = length(aspectUv - aspectSun);

        // Atmospheric Mie scatter + refined solar/lunar disc
        float wideScatter = exp(-sunDist * 3.1) * 0.30 * uSunIntensity;
        float innerHalo = exp(-sunDist * 11.5) * 0.42 * uSunIntensity;
        float disc = smoothstep(0.028, 0.013, sunDist) * uSunIntensity;
        col += uSunColor * (wideScatter + innerHalo + disc * 0.78);

        // Horizon atmospheric band warmth
        float horizonBand = exp(-abs(y - 0.32) * 7.5);
        col += uSkyHorizon * horizonBand * 0.16;

        // Campfire Night twinkling starfield & diagonal Milky Way band
        if (uStarOpacity > 0.005 && y > 0.22) {
          float skyMask = smoothstep(0.24, 0.56, y);

          // Diagonal Milky Way galactic band
          if (uMilkyWayOpacity > 0.005) {
            vec2 mwUv = vec2((vUv.x - 0.5) * uAspect, vUv.y - 0.65);
            float angle = -0.42;
            vec2 rotMw = vec2(
              mwUv.x * cos(angle) - mwUv.y * sin(angle),
              mwUv.x * sin(angle) + mwUv.y * cos(angle)
            );
            float band = exp(-pow(rotMw.y * 4.2, 2.0));
            float dust = fbm(rotMw * vec2(2.6, 5.4) + vec2(3.1, 1.4));
            float darkRift = smoothstep(0.40, 0.68, fbm(rotMw * vec2(4.4, 8.2) + 8.5));
            float mwGlow = band * dust * (1.0 - darkRift * 0.55) * uMilkyWayOpacity * skyMask;
            vec3 mwColor = mix(vec3(0.45, 0.54, 0.74), vec3(0.82, 0.73, 0.60), dust);
            col += mwColor * mwGlow * 0.48;
          }

          vec2 starUv = vec2(vUv.x * uAspect, vUv.y);
          float s1 = starLayer(starUv, 48.0, 0.958, uTime);
          float s2 = starLayer(starUv + 4.3, 102.0, 0.974, uTime * 1.15);
          float stars = (s1 * 1.25 + s2 * 0.85) * uStarOpacity * skyMask;
          col += vec3(0.94, 0.95, 1.0) * stars;
        }

        // Painterly frontier clouds: sweeping high wisps + sculpted western cumulus banks
        if (y > 0.24) {
          float cloudFade = smoothstep(0.26, 0.45, y) * smoothstep(1.02, 0.78, y);
          float persp = 1.0 / (max(0.22, y - 0.14));
          vec2 cUv1 = vec2(vUv.x * uAspect * 1.65 + uCloudOffset * 0.055, persp * 0.72 + y * 1.4);
          vec2 cUv2 = vec2(vUv.x * uAspect * 3.1 + uCloudOffset * 0.095 + 7.4, persp * 1.15 + 2.1);

          float n1 = fbm(cUv1);
          float n2 = fbm(cUv2);
          float density = n1 * 0.66 + n2 * 0.34;

          float thresh = mix(0.50, 0.28, uCloudCoverage);
          float cloudAlpha = smoothstep(thresh, thresh + 0.28, density) * cloudFade;
          cloudAlpha = clamp(cloudAlpha * mix(0.58, 0.94, uStormIntensity), 0.0, 0.92);

          // Sunlit golden/crimson cloud tops & horizon-lit bellies vs deep brooding storm bases
          float sunSide = smoothstep(0.26, 0.74, n2) * (1.0 - uStormIntensity * 0.48);
          float horizonLight = smoothstep(0.76, 0.30, y);
          vec3 cloudCol = mix(uCloudShadow, uCloudTint, clamp(sunSide * 0.72 + horizonLight * 0.48, 0.0, 1.0));

          // Distant heat-lightning / sheet-lightning illumination inside storm clouds
          if (uLightningFlash > 0.005) {
            float lDist = length(aspectUv - vec2(uLightningPos.x * uAspect, uLightningPos.y));
            float lGlow = exp(-lDist * 2.6) * uLightningFlash;
            cloudCol += vec3(0.80, 0.86, 1.0) * lGlow * (0.50 + n1 * 1.2);
            col += vec3(0.55, 0.66, 0.88) * lGlow * 0.28;
          }

          col = mix(col, cloudCol, cloudAlpha);
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/**
 * 2. Painterly 2.5D Silhouette Ridge Shader:
 * - Samples RGBA procedural texture (R=painterly shade, G=rim/fire mask, B=wind sway, A=alpha)
 * - Swaying grass & pine tips in wind
 * - Atmospheric aerial perspective mist blend
 * - Warm campfire & lantern point-light rim glow (#C89F5D / #A86E32) on nearby silhouettes
 */
export function createRidgeShaderMaterial(
  texture: THREE.Texture,
  options: {
    mistAmount: number;
    fireReceptivity: number;
    swayStrength: number;
    lightningRim: number;
  },
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uMap: { value: texture },
      uTime: { value: 0 },
      uWindSpeed: { value: 0.35 },
      uAspect: { value: 16 / 9 },
      uRidgeColor: { value: new THREE.Color('#241414') },
      uRimSunColor: { value: new THREE.Color('#D97E3B') },
      uMistColor: { value: new THREE.Color('#994C33') },
      uMistAmount: { value: options.mistAmount },
      uFireReceptivity: { value: options.fireReceptivity },
      uSwayStrength: { value: options.swayStrength },
      uLightningRim: { value: options.lightningRim },
      uCampfirePos: { value: new THREE.Vector2(FOREGROUND_ANCHORS.campfireU, FOREGROUND_ANCHORS.campfireV) },
      uLanternPos: { value: new THREE.Vector2(FOREGROUND_ANCHORS.lanternU, FOREGROUND_ANCHORS.lanternV) },
      uFireFlicker: { value: 1.0 },
      uLanternPulse: { value: 1.0 },
      uCampfireGlowStrength: { value: 0.85 },
      uLightningFlash: { value: 0.0 },
      uLightningPos: { value: new THREE.Vector2(0.32, 0.52) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv;

      uniform sampler2D uMap;
      uniform float uTime;
      uniform float uWindSpeed;
      uniform float uAspect;
      uniform vec3 uRidgeColor;
      uniform vec3 uRimSunColor;
      uniform vec3 uMistColor;
      uniform float uMistAmount;
      uniform float uFireReceptivity;
      uniform float uSwayStrength;
      uniform float uLightningRim;
      uniform vec2 uCampfirePos;
      uniform vec2 uLanternPos;
      uniform float uFireFlicker;
      uniform float uLanternPulse;
      uniform float uCampfireGlowStrength;
      uniform float uLightningFlash;
      uniform vec2 uLightningPos;

      void main() {
        vec4 rawProbe = texture2D(uMap, vUv);
        float swayWeight = rawProbe.b * uSwayStrength;

        // Subtle organic wind bend on prairie grass & pine needle tips
        vec2 sampleUv = vUv;
        if (swayWeight > 0.002) {
          float gust = sin(uTime * (1.8 + uWindSpeed * 2.2) + vUv.x * 26.0)
                     + 0.45 * sin(uTime * (3.7 + uWindSpeed * 3.1) + vUv.x * 54.0);
          sampleUv.x -= gust * 0.0024 * swayWeight * (0.45 + uWindSpeed);
        }

        vec4 tex = texture2D(uMap, sampleUv);
        if (tex.a < 0.02) discard;

        float shade = tex.r;
        float rimMask = tex.g;

        // Painterly facet tonal variation (avoids flat cardboard silhouettes)
        vec3 baseCol = mix(uRidgeColor * 0.72, uRidgeColor * 1.28, shade);

        // Subtle sunlit / moonlight upper ridge rim
        float skyRim = smoothstep(0.45, 0.98, rimMask) * (0.12 + shade * 0.24);
        baseCol = mix(baseCol, uRimSunColor, skyRim * (1.0 - uFireReceptivity * 0.55));

        // Atmospheric depth haze (stronger toward valley floor and distant ridges)
        float valleyHaze = smoothstep(0.65, 0.02, vUv.y) * uMistAmount;
        baseCol = mix(baseCol, uMistColor, clamp(valleyHaze, 0.0, 0.82));

        // Warm campfire & hanging lantern rim-light on foreground & mid-near silhouettes
        if (uFireReceptivity > 0.01) {
          vec2 aspectUv = vec2(vUv.x * uAspect, vUv.y);
          float dFire = length(aspectUv - vec2(uCampfirePos.x * uAspect, uCampfirePos.y));
          float dLantern = length(aspectUv - vec2(uLanternPos.x * uAspect, uLanternPos.y));

          float fireAtten = exp(-dFire * 3.4) * uFireFlicker;
          float lanternAtten = exp(-dLantern * 5.2) * uLanternPulse * 0.75;

          vec3 warmGold = vec3(0.784, 0.624, 0.365);   // #C89F5D
          vec3 burntAmber = vec3(0.659, 0.431, 0.196); // #A86E32
          vec3 fireTint = mix(burntAmber, warmGold, smoothstep(0.45, 0.05, dFire));

          float maskBoost = 0.22 + rimMask * 1.15;
          baseCol += fireTint * (fireAtten + lanternAtten) * maskBoost * uFireReceptivity * uCampfireGlowStrength * 0.85;
        }

        // Distant sheet-lightning edge flash on far peaks during high CPU storm
        if (uLightningFlash > 0.01 && uLightningRim > 0.01) {
          float lDist = abs(vUv.x - uLightningPos.x);
          float lMask = exp(-lDist * 3.2) * rimMask * uLightningFlash * uLightningRim;
          baseCol += vec3(0.74, 0.82, 0.98) * lMask * 0.55;
        }

        gl_FragColor = vec4(baseCol, tex.a);
      }
    `,
  });
}

/**
 * 3. Volumetric Valley Mist Shader:
 * Drifting GLSL FBM fog banks layered between the 2.5D parallax silhouettes.
 */
export function createMistShaderMaterial(
  bandCenterY: number,
  bandHeight: number,
  opacityScale: number,
  seedOffset: number,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uDrift: { value: 0 },
      uAspect: { value: 16 / 9 },
      uMistColor: { value: new THREE.Color('#B4B7CC') },
      uMistDensity: { value: 0.55 },
      uBandCenterY: { value: bandCenterY },
      uBandHeight: { value: bandHeight },
      uOpacityScale: { value: opacityScale },
      uSeedOffset: { value: seedOffset },
      uCampfirePos: { value: new THREE.Vector2(FOREGROUND_ANCHORS.campfireU, FOREGROUND_ANCHORS.campfireV) },
      uCampfireGlowStrength: { value: 0.8 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv;

      uniform float uDrift;
      uniform float uAspect;
      uniform vec3 uMistColor;
      uniform float uMistDensity;
      uniform float uBandCenterY;
      uniform float uBandHeight;
      uniform float uOpacityScale;
      uniform float uSeedOffset;
      uniform vec2 uCampfirePos;
      uniform float uCampfireGlowStrength;

      ${GLSL_NOISE_CHUNK}

      void main() {
        float distY = abs(vUv.y - uBandCenterY) / max(0.05, uBandHeight);
        if (distY > 1.35) discard;

        float verticalEnvelope = exp(-distY * distY * 2.4);
        vec2 uv1 = vec2(vUv.x * uAspect * 1.35 + uDrift + uSeedOffset, vUv.y * 3.8 + uSeedOffset * 0.4);
        vec2 uv2 = vec2(vUv.x * uAspect * 2.7 + uDrift * 1.6 - uSeedOffset, vUv.y * 6.5);

        float mist = fbm(uv1) * 0.65 + valueNoise(uv2) * 0.35;
        float wisps = smoothstep(0.24, 0.84, mist);

        float alpha = wisps * verticalEnvelope * uMistDensity * uOpacityScale;
        if (alpha < 0.005) discard;

        // Subtle warm amber light scatter in mist near the lower-right campfire
        vec2 aspectUv = vec2(vUv.x * uAspect, vUv.y);
        float fireDist = length(aspectUv - vec2(uCampfirePos.x * uAspect, uCampfirePos.y));
        float warmScatter = exp(-fireDist * 3.0) * uCampfireGlowStrength * 0.35;
        vec3 col = mix(uMistColor, vec3(0.784, 0.624, 0.365), clamp(warmScatter, 0.0, 0.65));

        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

/**
 * 4. Foreground Campfire Flame & Hanging Lantern Glow Shader:
 * Renders organic flickering volumetric flames, glowing ember coals,
 * warm campfire halo, and audio-reactive hanging iron lantern glow in one lightweight pass.
 */
export function createFireLanternMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uAspect: { value: 16 / 9 },
      uWindSpeed: { value: 0.35 },
      uCampfirePos: { value: new THREE.Vector2(FOREGROUND_ANCHORS.campfireU, FOREGROUND_ANCHORS.campfireV) },
      uLanternPos: { value: new THREE.Vector2(FOREGROUND_ANCHORS.lanternU, FOREGROUND_ANCHORS.lanternV) },
      uFireFlicker: { value: 1.0 },
      uLanternPulse: { value: 1.0 },
      uCampfireGlowStrength: { value: 0.85 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv;

      uniform float uTime;
      uniform float uAspect;
      uniform float uWindSpeed;
      uniform vec2 uCampfirePos;
      uniform vec2 uLanternPos;
      uniform float uFireFlicker;
      uniform float uLanternPulse;
      uniform float uCampfireGlowStrength;

      ${GLSL_NOISE_CHUNK}

      void main() {
        vec2 aspectUv = vec2(vUv.x * uAspect, vUv.y);
        vec2 fireCenter = vec2(uCampfirePos.x * uAspect, uCampfirePos.y);
        vec2 lanternCenter = vec2(uLanternPos.x * uAspect, uLanternPos.y);

        vec2 fDelta = aspectUv - fireCenter;
        float fDist = length(fDelta);

        vec3 accum = vec3(0.0);

        // --- A. Campfire volumetric warm aura & coal bed ---
        float wideAura = exp(-fDist * 4.2) * 0.42 * uFireFlicker;
        float midAura = exp(-fDist * 11.5) * 0.65 * uFireFlicker;
        vec3 amber = vec3(0.659, 0.431, 0.196); // #A86E32
        vec3 gold = vec3(0.784, 0.624, 0.365);  // #C89F5D
        accum += mix(amber, gold, exp(-fDist * 8.0)) * (wideAura + midAura) * (0.45 + 0.55 * uCampfireGlowStrength);

        // Procedural dancing flame tongues right above the crossed logs
        vec2 flameCoord = fDelta * vec2(17.5, 11.5);
        flameCoord.y += 0.25;
        if (flameCoord.y > -0.35 && flameCoord.y < 1.9 && abs(flameCoord.x) < 1.35) {
          float bend = sin(uTime * 4.5 + flameCoord.y * 3.0) * 0.12 + uWindSpeed * 0.22 * max(0.0, flameCoord.y);
          vec2 warped = vec2(flameCoord.x - bend, flameCoord.y);
          float n = fbm(vec2(warped.x * 2.4, warped.y * 2.2 - uTime * 3.8));
          float shape = 1.0 - length(vec2(warped.x * (1.25 + warped.y * 0.72), (warped.y - 0.35) * 0.85));
          float flame = smoothstep(0.18, 0.76, shape + (n - 0.42) * 0.78) * smoothstep(-0.32, 0.15, warped.y);

          vec3 flameColor = mix(vec3(0.78, 0.16, 0.08), vec3(0.95, 0.58, 0.18), smoothstep(0.0, 0.55, flame));
          flameColor = mix(flameColor, vec3(1.0, 0.92, 0.72), smoothstep(0.58, 0.94, flame));
          accum += flameColor * flame * 1.15 * uFireFlicker;
        }

        // --- B. Hanging wrought-iron lantern glow (audio-reactive pulse) ---
        vec2 lDelta = aspectUv - lanternCenter;
        float lDist = length(lDelta);
        float lanternCore = exp(-lDist * 68.0) * 1.35 * uLanternPulse;
        float lanternGlass = exp(-lDist * 24.0) * 0.72 * uLanternPulse;
        float lanternHalo = exp(-lDist * 6.5) * 0.34 * uLanternPulse * (0.4 + 0.6 * uCampfireGlowStrength);

        accum += vec3(1.0, 0.90, 0.68) * lanternCore;
        accum += gold * lanternGlass;
        accum += amber * lanternHalo;

        float brightness = max(accum.r, max(accum.g, accum.b));
        if (brightness < 0.002) discard;

        gl_FragColor = vec4(accum, clamp(brightness, 0.0, 1.0));
      }
    `,
  });
}

/**
 * 5. GPU-Instanced Rising Embers & Drifting Dust Motes (Single Draw Call Each):
 * Zero CPU per-frame loop updates — 100% animated in vertex shader.
 */
export function createEmberInstancedMesh(maxCount = 150): {
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
  geometry: THREE.InstancedBufferGeometry;
} {
  const baseQuad = new THREE.PlaneGeometry(1, 1);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.index = baseQuad.index;
  geometry.attributes.position = baseQuad.attributes.position;
  geometry.attributes.uv = baseQuad.attributes.uv;
  baseQuad.dispose();

  const seeds = new Float32Array(maxCount * 4);
  let state = 1337;
  const rand = () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };

  for (let i = 0; i < maxCount; i++) {
    seeds[i * 4 + 0] = rand(); // phase 0..1
    seeds[i * 4 + 1] = 0.55 + rand() * 0.95; // rise speed multiplier
    seeds[i * 4 + 2] = (rand() - 0.5) * 2.0; // lateral spread / curl
    seeds[i * 4 + 3] = 0.5 + rand() * 1.1; // size variation
  }

  geometry.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 4));
  geometry.instanceCount = maxCount;

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uWindSpeed: { value: 0.35 },
      uTurbulence: { value: 0.35 },
      uAudioPulse: { value: 0.0 },
      uOrigin: { value: new THREE.Vector3(0.43, -0.66, 0.0) }, // World coords updated dynamically
      uViewScale: { value: new THREE.Vector2(1.0, 1.0) },
      uGlowStrength: { value: 0.85 },
    },
    vertexShader: /* glsl */ `
      attribute vec4 aSeed;
      varying vec2 vUv;
      varying float vLife;
      varying float vHeat;

      uniform float uTime;
      uniform float uWindSpeed;
      uniform float uTurbulence;
      uniform float uAudioPulse;
      uniform vec3 uOrigin;
      uniform vec2 uViewScale;

      void main() {
        vUv = uv;
        float speed = (0.14 + uWindSpeed * 0.14) * aSeed.y;
        float life = fract(aSeed.x + uTime * speed);
        vLife = life;
        vHeat = 1.0 - life;

        // Rising trajectory with wind drift & turbulent curl
        float rise = life * (0.72 + uTurbulence * 0.42) * uViewScale.y;
        float curlPhase = uTime * (1.8 + uTurbulence * 2.6) + aSeed.x * 24.0;
        float driftX = (
          aSeed.z * 0.045
          + sin(curlPhase + life * 7.5) * (0.04 + uTurbulence * 0.09) * life
          + uWindSpeed * life * life * 0.28
        ) * uViewScale.x;

        // Subtle upward kick on low-frequency audio pulse
        float audioLift = uAudioPulse * 0.035 * (1.0 - life) * uViewScale.y;

        float size = (0.0085 + 0.009 * aSeed.w) * (1.0 - life * 0.65) * uViewScale.y;
        // Elongate slightly along velocity direction
        vec3 localPos = vec3(position.x * size, position.y * size * (1.2 + uWindSpeed * 0.6), 0.0);

        vec3 worldCenter = uOrigin + vec3(driftX, rise + audioLift, 0.0);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(worldCenter + localPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv;
      varying float vLife;
      varying float vHeat;

      uniform float uGlowStrength;

      void main() {
        float d = length(vUv - 0.5) * 2.0;
        if (d > 1.0) discard;

        float soft = pow(1.0 - d, 2.2);
        float fadeIn = smoothstep(0.0, 0.08, vLife);
        float fadeOut = smoothstep(1.0, 0.45, vLife);

        // Hot cream-gold core -> burnt amber -> deep crimson cooling ember
        vec3 col = mix(vec3(0.72, 0.11, 0.08), vec3(0.95, 0.55, 0.16), smoothstep(0.15, 0.65, vHeat));
        col = mix(col, vec3(1.0, 0.94, 0.78), smoothstep(0.72, 1.0, vHeat) * soft);

        float alpha = soft * fadeIn * fadeOut * (0.48 + 0.52 * uGlowStrength);
        gl_FragColor = vec4(col * 1.25, alpha);
      }
    `,
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  return { mesh, material, geometry };
}

/**
 * GPU-Instanced Drifting Prairie Dust Motes (subtle atmospheric particles across the frame).
 */
export function createDustMotesMesh(maxCount = 85): {
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
  geometry: THREE.InstancedBufferGeometry;
} {
  const baseQuad = new THREE.PlaneGeometry(1, 1);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.index = baseQuad.index;
  geometry.attributes.position = baseQuad.attributes.position;
  geometry.attributes.uv = baseQuad.attributes.uv;
  baseQuad.dispose();

  const seeds = new Float32Array(maxCount * 4);
  let state = 9001;
  const rand = () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };

  for (let i = 0; i < maxCount; i++) {
    seeds[i * 4 + 0] = rand(); // base X 0..1
    seeds[i * 4 + 1] = 0.06 + rand() * 0.38; // base Y nestled in valley/campfire air
    seeds[i * 4 + 2] = rand() * 6.283; // phase
    seeds[i * 4 + 3] = 0.5 + rand() * 1.0; // scale & speed
  }

  geometry.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 4));
  geometry.instanceCount = maxCount;

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uWindSpeed: { value: 0.35 },
      uViewSize: { value: new THREE.Vector2(3.55, 2.0) },
      uMoteColor: { value: new THREE.Color('#E6C48B') },
      uOpacity: { value: 0.32 },
    },
    vertexShader: /* glsl */ `
      attribute vec4 aSeed;
      varying vec2 vUv;
      varying float vTwinkle;

      uniform float uTime;
      uniform float uWindSpeed;
      uniform vec2 uViewSize;

      void main() {
        vUv = uv;
        float driftX = fract(aSeed.x + uTime * (0.012 + uWindSpeed * 0.025) * aSeed.w);
        float bobY = aSeed.y + sin(uTime * (0.45 + aSeed.w * 0.3) + aSeed.z) * 0.035;

        vTwinkle = 0.35 + 0.65 * (0.5 + 0.5 * sin(uTime * 1.1 + aSeed.z * 2.0));

        float size = (0.0045 + 0.0045 * aSeed.w) * uViewSize.y;
        vec3 center = vec3(
          (driftX - 0.5) * uViewSize.x,
          (bobY - 0.5) * uViewSize.y,
          0.0
        );
        vec3 localPos = vec3(position.x * size, position.y * size, 0.0);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(center + localPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv;
      varying float vTwinkle;

      uniform vec3 uMoteColor;
      uniform float uOpacity;

      void main() {
        float d = length(vUv - 0.5) * 2.0;
        if (d > 1.0) discard;
        float alpha = pow(1.0 - d, 2.5) * vTwinkle * uOpacity;
        gl_FragColor = vec4(uMoteColor, alpha);
      }
    `,
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  return { mesh, material, geometry };
}

/**
 * 6. Lightweight Screen-Space Vignette + 2.5% Animated Film Grain Overlay:
 * Zero extra render targets / zero multi-pass bloom overhead.
 */
export function createPostOverlayMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    uniforms: {
      uTime: { value: 0 },
      uGrainEnabled: { value: 1.0 },
      uResolution: { value: new THREE.Vector2(1440, 900) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv;

      uniform float uTime;
      uniform float uGrainEnabled;
      uniform vec2 uResolution;

      float grainHash(vec2 p) {
        vec3 p3 = fract(vec3(p.xyx) * 0.1031);
        p3 += dot(p3, p3.yzx + 33.33);
        return fract((p3.x + p3.y) * p3.z);
      }

      void main() {
        // Soft cinematic anamorphic vignette
        vec2 centered = (vUv - 0.5) * vec2(1.12, 1.06);
        float dist = length(centered);
        float vignette = smoothstep(0.46, 1.05, dist) * 0.44;

        // Subtle 2.5% animated fine film grain
        float grainAlpha = 0.0;
        vec3 grainCol = vec3(0.06, 0.05, 0.045);

        if (uGrainEnabled > 0.5) {
          float frameTick = floor(uTime * 24.0);
          vec2 pix = floor(vUv * uResolution);
          float n = grainHash(pix + vec2(frameTick * 17.3, frameTick * 31.7));
          // 2.5% subtle grain intensity around midtone
          grainCol = mix(vec3(0.04, 0.035, 0.03), vec3(0.92, 0.88, 0.80), step(0.5, n));
          grainAlpha = abs(n - 0.5) * 0.05; // peak ~2.5%
        }

        // Combine vignette darkening with subtle grain
        vec3 outCol = mix(vec3(0.04, 0.035, 0.03), grainCol, grainAlpha / max(0.001, vignette + grainAlpha));
        float outAlpha = clamp(vignette + grainAlpha, 0.0, 0.55);

        gl_FragColor = vec4(outCol, outAlpha);
      }
    `,
  });
}
