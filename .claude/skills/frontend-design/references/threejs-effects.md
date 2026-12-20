# Three.js Effects: Particles, Interactions, Fades and Transitions

Load this file only when the page uses WebGL. Three.js adds ~150 KB gzipped and GPU cost, so every effect here must earn its place.

## Setup (no bundler)

```html
<script type="importmap">
{ "imports": {
  "three": "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js",
  "three/addons/": "https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/"
} }
</script>
<script type="module" src="js/scene.js"></script>
```

```js
// js/scene.js
import * as THREE from 'three';

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer  = matchMedia('(hover: hover) and (pointer: fine)').matches;
const lowPower = navigator.hardwareConcurrency <= 4 || innerWidth < 768;

const canvas = document.querySelector('#gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !lowPower, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, lowPower ? 1.25 : 2));
renderer.setSize(innerWidth, innerHeight, false);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.1, 100);
camera.position.set(0, 0, 6);

addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
});

// One loop, driven by GSAP's ticker so it shares the frame with Lenis and ScrollTrigger
const clock = new THREE.Clock();
const updaters = new Set();          // effects register themselves here
let visible = true;
document.addEventListener('visibilitychange', () => { visible = !document.hidden; });
gsap.ticker.add(() => {
  if (!visible) return;
  const dt = Math.min(clock.getDelta(), 1 / 30), t = clock.elapsedTime;
  updaters.forEach((fn) => fn(t, dt));
  renderer.render(scene, camera);
});
```

```css
#gl { position: fixed; inset: 0; width: 100%; height: 100%; z-index: 1; pointer-events: none; }
```

`pointer-events: none` keeps the page clickable; interactions read the window's pointer, not the canvas's.

---

## Combining with a scroll-scrubbed video (video-to-website)

Running a 2D frame canvas and a separate WebGL canvas doubles compositing work. Preferred: draw the video frames **inside** Three.js as a texture on a full-screen plane, so one renderer does everything and particles can sit in front of or behind the footage.

```js
const frameTex = new THREE.Texture();
frameTex.colorSpace = THREE.SRGBColorSpace;
const bg = new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2),
  new THREE.ShaderMaterial({
    uniforms: { uTex: { value: frameTex }, uImgAspect: { value: 16 / 9 }, uScreenAspect: { value: innerWidth / innerHeight }, uFade: { value: 1 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: `
      uniform sampler2D uTex; uniform float uImgAspect, uScreenAspect, uFade; varying vec2 vUv;
      void main(){
        vec2 uv = vUv - 0.5;                       // cover-fit
        if (uScreenAspect > uImgAspect) uv.y *= uImgAspect / uScreenAspect;
        else uv.x *= uScreenAspect / uImgAspect;
        gl_FragColor = texture2D(uTex, uv + 0.5) * vec4(vec3(1.0), uFade);
        #include <colorspace_fragment>
      }`,
    depthTest: false, depthWrite: false, transparent: true,
  })
);
bg.renderOrder = -1; bg.frustumCulled = false;
scene.add(bg);

export function showFrame(img) {           // call from the ScrollTrigger frame binding
  frameTex.image = img; frameTex.needsUpdate = true;
}
```

Keep the 2D-canvas approach if the page has no other WebGL. Don't run both.

---

## Particle Ideas

| Idea | What it looks like | Good for |
|---|---|---|
| **Ambient dust in light** | Slow drifting specks, depth-of-field blur, brighter near the projector beam | Full-scene footage (lecture hall) — adds "air" without changing the shot |
| **Logo particle morph** | Thousands of points form a logo, scatter into a cloud on scroll, re-form into the next shape (e.g. a terminal `>_`, a stat number) | Hero → about transition |
| **Cursor-reactive field** | Grid or cloud of points that pushes away from the cursor and springs back | Hero background, CTA section |
| **Starburst rays** | Short line particles radiating from a centre, length driven by scroll speed | Brand moments with a radial logo |
| **Code rain / token stream** | Glyphs (`{ } < > ;`) drifting upward and fading | Developer / AI-themed sections (keep subtle; it gets cliché fast) |
| **Connection network** | Points with lines drawn to near neighbours, reacting to the cursor | "Community" sections; cap neighbours or it's O(n²) |
| **Confetti / spark burst** | One-shot burst from a button on click | Sign-up success, never on load |

Budget: desktop ≤ 20k points for shader-animated `THREE.Points`, ≤ 2k for anything updated on the CPU each frame. Mobile: divide by 4. Reduced motion: render a single static frame of the particles or hide them.

### Pattern: GPU-animated points that react to the cursor

All motion runs in the vertex shader, so the CPU only updates two uniforms per frame.

```js
function createParticleField({ count = lowPower ? 4000 : 14000, color = '#D97757', spread = 8 } = {}) {
  const pos = new Float32Array(count * 3), seed = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    pos[i * 3]     = (Math.random() - 0.5) * spread * 1.6;
    pos[i * 3 + 1] = (Math.random() - 0.5) * spread;
    pos[i * 3 + 2] = (Math.random() - 0.5) * spread * 0.6;
    seed[i] = Math.random();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));

  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 }, uMouse: { value: new THREE.Vector3(99, 99, 0) },
      uColor: { value: new THREE.Color(color) }, uSize: { value: 22 * renderer.getPixelRatio() },
      uOpacity: { value: 0 }, uScroll: { value: 0 },
    },
    vertexShader: `
      uniform float uTime, uSize, uScroll; uniform vec3 uMouse;
      attribute float aSeed; varying float vAlpha;
      void main(){
        vec3 p = position;
        p.y += sin(uTime * 0.3 + aSeed * 6.283) * 0.15;      // drift
        p.x += cos(uTime * 0.2 + aSeed * 12.0) * 0.1;
        p.y += uScroll * (0.5 + aSeed);                       // parallax with scroll
        vec3 d = p - uMouse; float dist = length(d.xy);
        p.xy += normalize(d.xy + 1e-4) * smoothstep(1.4, 0.0, dist) * 0.6; // push away
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = uSize * (0.4 + aSeed) / -mv.z;
        gl_Position = projectionMatrix * mv;
        vAlpha = 0.25 + 0.75 * aSeed;
      }`,
    fragmentShader: `
      uniform vec3 uColor; uniform float uOpacity; varying float vAlpha;
      void main(){
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.0, d) * vAlpha * uOpacity;   // soft round point
        gl_FragColor = vec4(uColor, a);
      }`,
  });
  const points = new THREE.Points(geo, mat);
  scene.add(points);

  // Cursor in world space at z = 0
  const ndc = new THREE.Vector2(), ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), hit = new THREE.Vector3();
  if (finePointer && !reduceMotion) addEventListener('pointermove', (e) => {
    ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    if (ray.ray.intersectPlane(plane, hit)) mat.uniforms.uMouse.value.lerp(hit, 0.35);
  });

  updaters.add((t) => { mat.uniforms.uTime.value = reduceMotion ? 0 : t; });
  return { points, material: mat };
}
```

### Pattern: logo / shape morph

Sample target positions from an image (e.g. the logo PNG) and morph with a uniform.

```js
async function samplePoints(src, count, scale = 4) {
  const img = await new Promise((r) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => r(i); i.src = src; });
  const c = document.createElement('canvas'), s = 256; c.width = c.height = s;
  const g = c.getContext('2d'); g.drawImage(img, 0, 0, s, s);
  const data = g.getImageData(0, 0, s, s).data, hits = [];
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) if (data[(y * s + x) * 4 + 3] > 128) hits.push([x, y]);
  const out = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const [x, y] = hits[(Math.random() * hits.length) | 0];
    out.set([(x / s - 0.5) * scale, -(y / s - 0.5) * scale, (Math.random() - 0.5) * 0.2], i * 3);
  }
  return out;
}
// Add as attribute 'aTarget'; in the vertex shader: vec3 p = mix(position, aTarget, uMorph);
// Drive uMorph with ScrollTrigger scrub (0 → 1) or gsap.to(..., { value: 1, duration: 1.6, ease: 'expo.inOut' })
```

The image needs a transparent background (PNG) and must be served from the same origin or with CORS.

---

## Interactions

| Interaction | How | Notes |
|---|---|---|
| **Mouse parallax camera** | Damp `camera.position.x/y` toward `pointer * 0.3`, then `camera.lookAt(0,0,0)` | Subtle (≤0.3 units) or it causes motion sickness |
| **Scroll-driven camera** | ScrollTrigger `scrub` animates camera position/rotation along a path | Pair with Lenis; never move the camera and scrub a video at the same time |
| **Hover pick (raycasting)** | `Raycaster` against meshes on `pointermove`; scale/glow the hit object; set `cursor: pointer` on body | Throttle to one raycast per frame |
| **Click to focus** | On click, tween camera to frame the object, show its HTML label | Provide an HTML button equivalent for keyboard users |
| **Drag to rotate** | `OrbitControls` with `enableZoom: false`, `enablePan: false`, damping on | Zoom on wheel hijacks page scroll; keep it off |
| **Device tilt** | `deviceorientation` → camera offset | iOS needs a tap to grant permission |

```js
// Mouse parallax with frame-rate-independent damping
const target = new THREE.Vector2();
if (finePointer && !reduceMotion) addEventListener('pointermove', (e) => {
  target.set((e.clientX / innerWidth - 0.5) * 0.6, -(e.clientY / innerHeight - 0.5) * 0.4);
});
updaters.add((t, dt) => {
  const k = 1 - Math.exp(-4 * dt);
  camera.position.x += (target.x - camera.position.x) * k;
  camera.position.y += (target.y - camera.position.y) * k;
  camera.lookAt(0, 0, 0);
});
```

---

## Fades and Transitions

### Fades
- Fade WebGL objects through a shader uniform (`uOpacity`) or `material.opacity` with `transparent: true`; never through CSS opacity on the `<canvas>` if only one object should fade.
- Fade the whole canvas (CSS `opacity` on `#gl`) only for page-level changes.
- Fade timing comes from `motion-timing.md`: in 600–900ms `expo.out`, out at ~70% of that with `power3.in`.

```js
gsap.to(field.material.uniforms.uOpacity, { value: 1, duration: 1.2, ease: 'expo.out', delay: 0.3 });
```

### Section transitions (between scenes, or between video and a 3D section)

| Transition | Technique |
|---|---|
| **Noise dissolve** | Fragment shader: `if (noise(uv * 4.0) < uProgress) discard;` with a thin coloured edge band |
| **Circle / clip wipe** | CSS `clip-path: circle()` on the canvas wrapper (already in video-to-website) |
| **Displacement blend** | Mix two textures, offset UVs by a noise texture scaled by `sin(progress * π)` |
| **Zoom-through** | Camera dolly forward into an object while fading to the next scene's colour (matches a fly-through video) |
| **Particle explode → re-form** | Morph uniform 0 → scatter → 1 to the next shape |
| **Colour-zone crossfade** | Tween `scene.background` / CSS `--bg` together so WebGL and HTML change colour in sync |

```glsl
// Noise dissolve fragment shader (fragment of a ShaderMaterial)
uniform sampler2D uTexA, uTexB; uniform float uProgress; uniform vec3 uEdge; varying vec2 vUv;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
void main(){
  float n = noise(vUv * 6.0);
  float edge = smoothstep(uProgress - 0.04, uProgress, n);
  vec4 a = texture2D(uTexA, vUv), b = texture2D(uTexB, vUv);
  vec4 col = mix(b, a, edge);
  col.rgb += uEdge * (1.0 - smoothstep(0.0, 0.04, abs(n - uProgress)));   // glowing seam
  gl_FragColor = col;
}
```

---

## Post-processing

Use sparingly: each pass is a full-screen render.
- **Film grain / noise** (cheap, adds photographic realism) — good.
- **Vignette** (cheap) — good.
- **Bloom** — only on small bright elements (particles), low strength. Avoid on photographic footage: it looks artificial.
- **Chromatic aberration, glitch** — only for deliberate moments, never constant.

---

## Checklist
- [ ] One renderer, one loop (GSAP ticker), paused when the tab is hidden
- [ ] Pixel ratio capped at 2 (1.25 on low-power)
- [ ] Particle counts scaled down on mobile
- [ ] Reduced motion: no drift, no parallax, no cursor reaction
- [ ] `pointer-events: none` on the canvas; HTML stays usable
- [ ] Every 3D interaction has an HTML/keyboard equivalent
- [ ] Dispose geometries, materials and textures when a scene is removed
- [ ] DevTools Performance with 4x CPU throttle: frame time under ~16 ms while scrolling
