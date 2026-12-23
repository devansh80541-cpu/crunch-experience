import * as THREE from 'three';

/**
 * Fullscreen concentric flavor-rings GLSL background shader.
 * When switching flavors, blends previous flavor palette -> new palette
 * radially outward behind a feathered front!
 */
export function createRingsBackground(initialFlavor) {
  const uniforms = {
    uTime: { value: 0 },
    uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
    uProgress: { value: 1 },
    uOpacity: { value: 1 },
    uFromColor: { value: new THREE.Color(initialFlavor.color) },
    uFromDeep: { value: new THREE.Color(initialFlavor.colorDeep) },
    uFromGlow: { value: new THREE.Color(initialFlavor.colorGlow) },
    uToColor: { value: new THREE.Color(initialFlavor.color) },
    uToDeep: { value: new THREE.Color(initialFlavor.colorDeep) },
    uToGlow: { value: new THREE.Color(initialFlavor.colorGlow) },
    uStoryBlend: { value: 0 },
  };

  const material = new THREE.ShaderMaterial({
    depthWrite: false,
    depthTest: false,
    transparent: true,
    uniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec2 uResolution;
      uniform float uProgress;
      uniform float uOpacity;
      uniform float uStoryBlend;
      uniform vec3 uFromColor;
      uniform vec3 uFromDeep;
      uniform vec3 uFromGlow;
      uniform vec3 uToColor;
      uniform vec3 uToDeep;
      uniform vec3 uToGlow;
      varying vec2 vUv;

      vec3 palette(vec2 p, vec3 baseC, vec3 deepC, vec3 glowC) {
        float dist = length(p);
        // Gentle breathing rings outward
        float rings = sin((dist * 17.5) - uTime * 0.35);
        float band = smoothstep(-0.18, 0.18, rings);

        vec3 col = mix(deepC, baseC, mix(0.28, 0.92, band));
        // Darker outer vignette
        float vig = smoothstep(0.18, 1.25, dist);
        col = mix(col, deepC * 0.62, vig * 0.72);
        // Warm soft center spotlight halo
        float halo = exp(-dist * dist * 5.2);
        col = mix(col, glowC, halo * 0.32);

        // During pinned Inside story, soften rings into studio gradient
        vec3 storyGrad = mix(deepC * 0.72, baseC * 0.9, smoothstep(0.95, 0.05, dist));
        col = mix(col, storyGrad, uStoryBlend * 0.78);
        return col;
      }

      void main() {
        vec2 aspect = vec2(uResolution.x / max(uResolution.y, 1.0), 1.0);
        // Offset slightly toward active bag in story mode
        vec2 center = mix(vec2(0.5, 0.48), vec2(0.62, 0.48), uStoryBlend);
        vec2 p = (vUv - center) * aspect;
        float dist = length(p);

        vec3 oldCol = palette(p, uFromColor, uFromDeep, uFromGlow);
        vec3 newCol = palette(p, uToColor, uToDeep, uToGlow);

        // Feathered outward radial wipe front
        float front = uProgress * 1.65;
        float mask = smoothstep(front + 0.16, front - 0.18, dist);
        vec3 col = mix(oldCol, newCol, mask);

        // Subtle tactile film grain to prevent gradient banding
        float grain = fract(sin(dot(vUv * 512.0, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
        col += grain * 0.015;

        gl_FragColor = vec4(col, uOpacity);
      }
    `,
  });

  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;

  return { mesh, uniforms };
}
