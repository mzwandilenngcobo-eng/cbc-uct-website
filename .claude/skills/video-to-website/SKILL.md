---
name: video-to-website
description: Turn a video into a premium scroll-driven animated website with GSAP, canvas frame rendering, and layered animation choreography.
---

# Video to Premium Scroll-Driven Website

Turn a video file into a scroll-driven animated website with **animation variety and choreography** — multiple animation types working together, not one repeated effect.

**Always use together with the `frontend-design` skill.** Its `references/` folder holds the motion tokens, interaction patterns (magnetic button, tilt, sticky nav, back-to-top, hover feedback, custom cursor) and the optional Three.js layer. Read `frontend-design/references/motion-timing.md` and `frontend-design/references/interactions.md` before Step 5.

## Input

The user provides: a video file path (MP4, MOV, etc.) and optionally:
- A theme/brand name
- Desired text sections and where they appear
- Color scheme preferences
- Any specific design direction
- Real content: copy, stats, links, images, logos

If the user doesn't specify these, ask briefly or use sensible creative defaults. Never invent statistics, names, quotes or dates; use clearly marked placeholders and list them at the end.

## Premium Checklist (Non-Negotiable)

1. **Lenis smooth scroll** — native scroll feels "web page," Lenis feels "experience" (off under reduced motion)
2. **4+ animation types** — never repeat the same entrance animation consecutively
3. **Staggered reveals** — label → heading → body → CTA, never all at once
4. **No glassmorphism cards** — text on clean backgrounds, hierarchy via font size/weight/color
5. **Direction variety** — sections enter from different directions (left, right, up, scale, clip)
6. **Dark overlay for stats** — 0.88-0.92 opacity, counters animate up, only time center text is OK
7. **Horizontal text marquee** — at least one oversized text element sliding on scroll (12vw+)
8. **Counter animations** — all numbers count up from 0, never appear statically
9. **Massive typography** — hero 12rem+, section headings 4rem+, marquee 10vw+ (use `clamp()` so mobile doesn't overflow)
10. **CTA persists** — `data-persist="true"` keeps final section visible, never disappears
11. **Hero prominence + generous scroll** — hero gets 20%+ scroll range, 800vh+ total for 6 sections
12. **Side-aligned text ONLY** — all text in outer 40% zones (`align-left`/`align-right`), never center. Exception: stats with full dark overlay
13. **Circle-wipe hero reveal** — hero is standalone 100vh section, canvas reveals via `clip-path: circle()` as hero scrolls away
14. **Frame speed 1.8-2.2** — product animation completes by ~55% scroll. Below 1.8 feels sluggish
15. **Sticky nav** — hides on scroll down, returns on scroll up, turns solid after the hero (`interactions.md` §2)
16. **Magnetic primary CTA** — hero and final CTA buttons are magnetic on fine pointers (`interactions.md` §4)
17. **Back-to-top button** — with scroll-progress ring, appears after the first screen, uses `lenis.scrollTo` (`interactions.md` §7)
18. **Hover + press + focus states** on every link and button (`interactions.md` §6)
19. **Reduced motion** — with `prefers-reduced-motion: reduce` the site shows a static poster frame, no Lenis, no scrubbing, no particles; all text still readable
20. **Touch-safe** — no hover-only content; magnetic, tilt and cursor effects are disabled on touch

## Workflow

### Step 0: Check Tools

```bash
ffmpeg -version && ffprobe -version
```

If missing, install (`brew install ffmpeg`, `winget install Gyan.FFmpeg`, or `sudo apt install ffmpeg`). Don't hardcode machine-specific paths.

### Step 1: Analyze the Video

```bash
ffprobe -v error -select_streams v:0 -show_entries stream=width,height,duration,r_frame_rate,nb_frames -of csv=p=0 "<VIDEO_PATH>"
```

Determine resolution, duration, frame rate, total frames. Decide:
- **Target frame count**: 150-300 frames for good scroll experience
  - Short video (<10s): extract at original fps, cap at ~300
  - Medium (10-30s): extract at 10-15fps
  - Long (30s+): extract at 5-10fps
- **Output resolution**: Match aspect ratio, cap width at 1920px

Then look at stills from the start, middle and end (`ffmpeg -ss <t> -i <VIDEO> -frames:v 1 still_<t>.jpg`) and classify the video:

| Type | Looks like | Render mode | Text readability |
|---|---|---|---|
| **Product on plain background** | Object centred on a solid/clean backdrop | Padded cover, `IMAGE_SCALE` 0.82-0.90, sampled bg fill | Plain background behind side text |
| **Full-frame scene** | Room, landscape, fly-through, footage edge to edge | Full cover, `IMAGE_SCALE` 1.0, no padding | Directional gradient scrim on the text side (no box) |

Also note:
- **Loops / bookends**: if the first and last frames match (e.g. logo → scene → logo), use ONE pass of the video, not a looped file. The scroll then naturally ends on the same image the hero starts on.
- **Clean frames**: list timestamps where the frame is calm (plain logo, wide shots). Place hero, stats and CTA there.
- **Hard cuts or jumps** in the video: note their timestamps and put a section transition (dark overlay, clip wipe) on top of them so the jump is hidden.

### Step 2: Extract Frames

```bash
mkdir -p frames frames-mobile
ffmpeg -i "<VIDEO_PATH>" -vf "fps=<CALCULATED_FPS>,scale=<WIDTH>:-1" -c:v libwebp -quality 80 "frames/frame_%04d.webp"
ffmpeg -i "<VIDEO_PATH>" -vf "fps=<CALCULATED_FPS/2>,scale=960:-1" -c:v libwebp -quality 72 "frames-mobile/frame_%04d.webp"
ffmpeg -ss 0 -i "<VIDEO_PATH>" -frames:v 1 -vf "scale=<WIDTH>:-1" -c:v libwebp -quality 85 poster.webp
```

After extraction, count frames: `ls frames/ | wc -l`, and check total size: `du -sh frames frames-mobile`. Targets: desktop set under ~25 MB, mobile set under ~8 MB. If over, lower quality or frame count before anything else.

The JS picks `frames-mobile/` when `innerWidth < 768` or `navigator.connection?.saveData` is true.

### Step 3: Scaffold

```
project-root/
  index.html
  css/style.css
  js/app.js
  js/scene.js          (only if using the Three.js layer)
  frames/frame_0001.webp ...
  frames-mobile/frame_0001.webp ...
  poster.webp
```

No bundler. Vanilla HTML/CSS/JS + CDN libraries.

### Step 4: Build index.html

Required structure (in this order):

```html
<!-- 0. Skip link: <a class="skip-link" href="#main">Skip to content</a> -->
<!-- 1. Loader: #loader > .loader-brand, #loader-bar, #loader-percent (role="status", aria-live="polite") -->
<!-- 2. Sticky header: .site-header > logo + <nav aria-label="Main"> links -->
<!-- 3. Hero: .hero-standalone (100vh, solid bg, word-split heading) -->
<!--    Contains: .section-label, .hero-heading (words in spans), .hero-tagline, magnetic CTA -->
<!--    Scroll indicator with arrow -->
<!-- 4. Canvas: .canvas-wrap > canvas#canvas (fixed, full viewport, aria-hidden="true") -->
<!--    Reduced-motion fallback: <img class="poster" src="poster.webp" alt=""> inside .canvas-wrap -->
<!-- 5. Optional: canvas#gl for the Three.js layer (see "Optional Three.js Layer") -->
<!-- 6. Dark overlay: #dark-overlay (fixed, full viewport, pointer-events:none) -->
<!-- 7. Marquee(s): .marquee-wrap > .marquee-text (fixed, 12vw font, aria-hidden="true") -->
<!-- 8. Scroll container: <main id="main"> #scroll-container (800vh+) -->
<!--    Content sections with data-enter, data-leave, data-animation -->
<!--    Stats section with .stat-number[data-value][data-decimals] -->
<!--    CTA section with data-persist="true" -->
<!-- 9. Back-to-top button (.to-top) -->
<!-- 10. Footer (outside the scroll container, normal flow): links, socials, credits -->
```

Content section example:
```html
<section class="scroll-section section-content align-left"
         data-enter="22" data-leave="38" data-animation="slide-left">
  <div class="section-inner">
    <span class="section-label">002 / Feature</span>
    <h2 class="section-heading">Feature Headline</h2>
    <p class="section-body">Description text here.</p>
  </div>
</section>
```

Stats section example:
```html
<section class="scroll-section section-stats"
         data-enter="54" data-leave="72" data-animation="stagger-up">
  <div class="stats-grid">
    <div class="stat">
      <span class="stat-number" data-value="24" data-decimals="0">24</span>
      <span class="stat-suffix">hrs</span>
      <span class="stat-label">Cold retention</span>
    </div>
  </div>
</section>
```

Put the final value in the HTML (`>24<`), not `0`: if JS fails or motion is reduced, the real number shows. The counter animates *from* 0.

CDN scripts (end of body, this order):
```html
<script src="https://cdn.jsdelivr.net/npm/lenis@1/dist/lenis.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/gsap@3/dist/gsap.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/gsap@3/dist/ScrollTrigger.min.js"></script>
<script src="js/app.js"></script>
<!-- optional, after app.js: importmap + <script type="module" src="js/scene.js"></script> -->
```

### Step 5: Build css/style.css

Use the **frontend-design skill** for creative, distinctive styling. Paste the motion tokens from `frontend-design/references/motion-timing.md` into `:root` first. Key technical patterns:

```css
:root {
  --bg-light: #f5f3f0;
  --bg-dark: #111111;
  --text-on-light: #1a1a1a;
  --text-on-dark: #f0ede8;
  --font-display: '[DISPLAY FONT]', sans-serif;
  --font-body: '[BODY FONT]', sans-serif;
}

/* Side-aligned text zones — product occupies center */
.align-left { padding-left: 5vw; padding-right: 55vw; }
.align-right { padding-left: 55vw; padding-right: 5vw; }
.align-left .section-inner,
.align-right .section-inner { max-width: 40vw; }

/* Full-frame scene videos: scrim on the text side instead of a box */
.scrim-left  { background: linear-gradient(90deg, rgba(10,10,10,.7) 0%, rgba(10,10,10,.35) 35%, transparent 60%); }
.scrim-right { background: linear-gradient(270deg, rgba(10,10,10,.7) 0%, rgba(10,10,10,.35) 35%, transparent 60%); }

/* Reduced motion: static poster, no canvas */
.poster { display: none; position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
@media (prefers-reduced-motion: reduce) {
  .poster { display: block; }
  #canvas, #gl, .marquee-wrap { display: none; }
}

.skip-link { position: absolute; left: 1rem; top: -3rem; z-index: 200; }
.skip-link:focus { top: 1rem; }
```

- **Hero-first layout**: Hero is standalone 100vh with solid bg. Canvas starts hidden, reveals via circle-wipe as hero scrolls away.
- **Scroll sections**: `position: absolute` within scroll container, positioned at midpoint of enter/leave range, `transform: translateY(-50%)`.
- **Mobile (<768px)**: Collapse side alignment to centered text with dark backdrop overlays. Reduce scroll height to ~550vh.
- **Text contrast**: Never use `#999` for important text on light backgrounds. Use `#666` minimum for body, `var(--text-on-light)` for headings. Over video, check contrast on the brightest frame the text sits over.

### Step 6: Build js/app.js

Order inside app.js: reduced-motion/pointer flags → Lenis → loader → canvas renderer → frame binding → hero transition → sections → counters → marquee → dark overlay → sticky nav → magnetic buttons → back-to-top → cursor (optional).

#### 6a. Lenis Smooth Scroll (MANDATORY unless reduced motion)

```js
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer  = matchMedia('(hover: hover) and (pointer: fine)').matches;

let lenis = null;
if (!reduceMotion) {
  lenis = new Lenis({
    duration: 1.2,
    easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    smoothWheel: true
  });
  lenis.on("scroll", ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
}
```

All scroll-to calls (nav links, back-to-top, scroll indicator) go through the `scrollToTarget()` helper from `interactions.md` §1.

#### 6b. Frame Preloader

Two-phase loading: load first 10 frames immediately (fast first paint), then load remaining frames in background. Show progress bar during load. Hide loader only after all frames are ready. Under reduced motion, skip frame loading entirely and show `poster.webp`. Set `img.decoding = 'async'` and call `img.decode()` before counting a frame as ready.

#### 6c. Canvas Renderer — Cover Mode

```js
const IMAGE_SCALE = 0.85; // product videos: 0.82-0.90 | full-frame scene videos: 1.0
function drawFrame(index) {
  const img = frames[index];
  if (!img) return;
  const cw = canvas.width, ch = canvas.height;
  const iw = img.naturalWidth, ih = img.naturalHeight;
  const scale = Math.max(cw / iw, ch / ih) * IMAGE_SCALE;
  const dw = iw * scale, dh = ih * scale;
  const dx = (cw - dw) / 2, dy = (ch - dh) / 2;
  ctx.fillStyle = bgColor; // sampled from frame corners
  ctx.fillRect(0, 0, cw, ch);
  ctx.drawImage(img, dx, dy, dw, dh);
}
```

- Auto-sample background color from frame edge pixels with `sampleBgColor()` every ~20 frames (product mode only; not needed at `IMAGE_SCALE` 1.0)
- Fill canvas with sampled color BEFORE drawing (fills the thin padded border seamlessly)
- Apply devicePixelRatio scaling for crisp rendering, capped at 2
- Optional: edge feathering gradients for smoother blend (camera project uses this)
- If using the Three.js layer, draw frames as a texture there instead (see `threejs-effects.md`) and don't create the 2D canvas

#### 6d. Frame-to-Scroll Binding

```js
const FRAME_SPEED = 2.0; // 1.8-2.2, higher = product animation finishes earlier
ScrollTrigger.create({
  trigger: scrollContainer,
  start: "top top",
  end: "bottom bottom",
  scrub: true,
  onUpdate: (self) => {
    const accelerated = Math.min(self.progress * FRAME_SPEED, 1);
    const index = Math.min(Math.floor(accelerated * FRAME_COUNT), FRAME_COUNT - 1);
    if (index !== currentFrame) {
      currentFrame = index;
      requestAnimationFrame(() => drawFrame(currentFrame));
    }
  }
});
```

For a fly-through/scene video, FRAME_SPEED 1.0–1.4 is usually better: the footage itself is the story and should last the whole scroll. The 1.8–2.2 rule is for product reveals.

#### 6e. Section Animation System

Each section reads `data-animation` and gets a different entrance. Sections with `data-persist="true"` stay visible once animated in. Position sections absolutely at the midpoint of their enter/leave range with `translateY(-50%)`. Eases follow `motion-timing.md` (entrances ease-out, exits ease-in at ~70% duration).

```js
function setupSectionAnimation(section) {
  const type = section.dataset.animation;
  const persist = section.dataset.persist === "true";
  const enter = parseFloat(section.dataset.enter) / 100;
  const leave = parseFloat(section.dataset.leave) / 100;
  const children = section.querySelectorAll(
    ".section-label, .section-heading, .section-body, .section-note, .cta-button, .stat"
  );

  const tl = gsap.timeline({ paused: true });

  switch (type) {
    case "fade-up":
      tl.from(children, { y: 50, opacity: 0, stagger: 0.12, duration: 0.9, ease: "power3.out" });
      break;
    case "slide-left":
      tl.from(children, { x: -80, opacity: 0, stagger: 0.14, duration: 0.9, ease: "power3.out" });
      break;
    case "slide-right":
      tl.from(children, { x: 80, opacity: 0, stagger: 0.14, duration: 0.9, ease: "power3.out" });
      break;
    case "scale-up":
      tl.from(children, { scale: 0.85, opacity: 0, stagger: 0.12, duration: 1.0, ease: "power2.out" });
      break;
    case "rotate-in":
      tl.from(children, { y: 40, rotation: 3, opacity: 0, stagger: 0.1, duration: 0.9, ease: "power3.out" });
      break;
    case "stagger-up":
      tl.from(children, { y: 60, opacity: 0, stagger: 0.15, duration: 0.8, ease: "power3.out" });
      break;
    case "clip-reveal":
      tl.from(children, { clipPath: "inset(100% 0 0 0)", opacity: 0, stagger: 0.15, duration: 1.2, ease: "power4.inOut" });
      break;
  }

  if (reduceMotion) tl.duration(0.15);
  // Play/reverse based on scroll position via ScrollTrigger onUpdate
  // If persist is true, never reverse when scrolling past the leave point
  // Exits: tl.timeScale(1.4).reverse() so leaving is faster than entering
}
```

#### 6f. Counter Animations

```js
document.querySelectorAll(".stat-number").forEach(el => {
  if (reduceMotion) return; // final value is already in the HTML
  const decimals = parseInt(el.dataset.decimals || "0");
  gsap.from(el, {
    textContent: 0,
    duration: 2,
    ease: "power1.out",
    snap: { textContent: decimals === 0 ? 1 : 0.01 },
    scrollTrigger: { trigger: el.closest(".scroll-section"), start: "top 70%", toggleActions: "play none none reverse" }
  });
});
```

#### 6g. Horizontal Text Marquee

```js
document.querySelectorAll(".marquee-wrap").forEach(el => {
  const speed = parseFloat(el.dataset.scrollSpeed) || -25;
  gsap.to(el.querySelector(".marquee-text"), {
    xPercent: speed,
    ease: "none",
    scrollTrigger: { trigger: scrollContainer, start: "top top", end: "bottom bottom", scrub: true }
  });
  // Fade marquee in/out based on scroll range using opacity transitions
});
```

#### 6h. Dark Overlay

```js
function initDarkOverlay(enter, leave) {
  const overlay = document.getElementById("dark-overlay");
  const fadeRange = 0.04;
  ScrollTrigger.create({
    trigger: scrollContainer,
    start: "top top",
    end: "bottom bottom",
    scrub: true,
    onUpdate: (self) => {
      const p = self.progress;
      let opacity = 0;
      if (p >= enter - fadeRange && p <= enter) opacity = (p - (enter - fadeRange)) / fadeRange;
      else if (p > enter && p < leave) opacity = 0.9;
      else if (p >= leave && p <= leave + fadeRange) opacity = 0.9 * (1 - (p - leave) / fadeRange);
      overlay.style.opacity = opacity;
    }
  });
}
```

#### 6i. Circle-Wipe Hero Reveal

```js
function initHeroTransition() {
  ScrollTrigger.create({
    trigger: scrollContainer,
    start: "top top",
    end: "bottom bottom",
    scrub: true,
    onUpdate: (self) => {
      const p = self.progress;
      // Hero fades out as scroll begins
      heroSection.style.opacity = Math.max(0, 1 - p * 15);
      // Canvas reveals via expanding circle clip-path
      const wipeProgress = Math.min(1, Math.max(0, (p - 0.01) / 0.06));
      const radius = wipeProgress * 75; // 0% to 75% of viewport
      canvasWrap.style.clipPath = `circle(${radius}% at 50% 50%)`;
    }
  });
}
```

#### 6j. Interactions (from `frontend-design/references/interactions.md`)

Copy these patterns in, unchanged except for styling:
- §2 Sticky nav
- §4 Magnetic buttons on `.cta-button` and the hero CTA
- §6 Hover/press/focus states
- §7 Back-to-top with progress ring
- §8 Custom cursor (optional; only if it fits the design direction)
- §5 Tilt only on media (team photos, partner logos), never on text sections

### Optional Three.js Layer

Add only if the design calls for it (particles, logo morph, 3D object). Follow `frontend-design/references/threejs-effects.md`:
- Render the video frames as a texture in the same renderer; no second canvas
- Ambient particles over full-frame footage: ≤ 8k points desktop, ≤ 2k mobile, off under reduced motion
- Particles fade in after the hero wipe and fade out behind the stats overlay
- Drive all WebGL motion from the same GSAP ticker and ScrollTrigger progress

### Step 7: Test

1. Serve locally: `npx serve .` (or `python -m http.server 8000`)
2. Scroll through fully — verify each section has a DIFFERENT animation type
3. Confirm: smooth scroll, frame playback, staggered reveals, marquee slides, counters count up, dark overlay fades, CTA persists at end
4. Confirm: nav hides/shows, back-to-top appears and returns to the top smoothly, magnetic CTA works with a mouse and does nothing on touch
5. Keyboard only: Tab through everything; focus is always visible; skip link works
6. Turn on OS reduced motion and reload: poster shows, no scrubbing, every section readable, real numbers visible
7. Mobile emulation (375px) and a real phone if possible: mobile frames load, no horizontal overflow, text readable over the video
8. DevTools Performance with 4x CPU throttle: no long frames while scrolling. Fix order: fewer particles → fewer/smaller frames → simpler effects
9. Lighthouse: check total page weight and LCP; the hero must render before frames finish loading

## Animation Types Quick Reference

| Type | Initial State | Animate To | Duration |
|------|--------------|-----------|----------|
| `fade-up` | y:50, opacity:0 | y:0, opacity:1 | 0.9s |
| `slide-left` | x:-80, opacity:0 | x:0, opacity:1 | 0.9s |
| `slide-right` | x:80, opacity:0 | x:0, opacity:1 | 0.9s |
| `scale-up` | scale:0.85, opacity:0 | scale:1, opacity:1 | 1.0s |
| `rotate-in` | y:40, rotation:3, opacity:0 | y:0, rotation:0, opacity:1 | 0.9s |
| `stagger-up` | y:60, opacity:0 | y:0, opacity:1 | 0.8s |
| `clip-reveal` | clipPath:inset(100% 0 0 0) | clipPath:inset(0% 0 0 0) | 1.2s |

All types use stagger (0.1-0.15s) and ease `power3.out` (except scale-up: `power2.out`, clip-reveal: `power4.inOut`).

## Anti-Patterns

- **Cycling feature cards in a pinned section** — each card gets too little scroll time. Give each feature its own scroll-triggered section (8-10% range) with its own animation type
- **Pure cover mode** (`Math.max` at 1.0) on a product video — product clips into header. Use `IMAGE_SCALE` 0.82-0.90 (full-frame scene videos are the exception: use 1.0)
- **Pure contain mode** (`Math.min`) — leaves visible border that doesn't match page bg
- **FRAME_SPEED < 1.8** on a product video — animation feels sluggish, use 1.8-2.2
- **Hero < 20% scroll range** — first impression needs breathing room
- **Same animation for consecutive sections** — never repeat the same entrance type back-to-back
- **Wide centered grids over canvas** — redesign as vertical lists in the 40% side zone
- **Scroll height < 800vh** for 6 sections — everything feels rushed
- **`window.scrollTo` or CSS `scroll-behavior: smooth` alongside Lenis** — two scroll systems fight; use `lenis.scrollTo`
- **Two canvases (2D frames + WebGL)** — doubles GPU work; render frames inside Three.js instead
- **Using a pre-looped (2x) video file** — doubles frames and weight; use one pass
- **Hover-only information** — invisible on phones
- **Invented stats or testimonials** — placeholders only, flagged to the user

## Clip-Path Variations

- Circle reveal: `circle(0% at 50% 50%)` → `circle(75% at 50% 50%)`
- Wipe from left: `inset(0 100% 0 0)` → `inset(0 0% 0 0)`
- Wipe from bottom: `inset(100% 0 0 0)` → `inset(0% 0 0 0)`
- Custom polygon: `polygon(50% 0%, 50% 0%, 50% 100%, 50% 100%)` → `polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)`

## Troubleshooting

- **Frames not loading**: Must serve via HTTP, not `file://`
- **Choppy scrolling**: Increase `scrub` value, reduce frame count
- **White flashes**: Ensure all frames loaded before hiding loader
- **Blurry canvas**: Apply `devicePixelRatio` scaling to canvas dimensions
- **Lenis conflicts**: Ensure `lenis.on("scroll", ScrollTrigger.update)` is connected
- **Counters not animating**: Verify `data-value` attribute exists and snap settings match decimal places
- **Memory issues on mobile**: Reduce frames to <150, resize to 1280px wide (or use the `frames-mobile` set)
- **Nav or back-to-top jumps instead of gliding**: something is calling `window.scrollTo`; route it through `lenis.scrollTo`
- **Magnetic/tilt stuck after leaving**: the `pointerleave` reset is missing or the element has `pointer-events: none`
- **Text unreadable over footage**: add the side scrim, or move the section's enter/leave range to a calmer part of the video
