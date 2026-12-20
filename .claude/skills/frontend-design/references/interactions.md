# Interaction Patterns

Vanilla JS + CSS. All patterns assume the motion tokens from `motion-timing.md` are in `:root`. If the page uses GSAP and Lenis, load them first:

```html
<script src="https://cdn.jsdelivr.net/npm/lenis@1/dist/lenis.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/gsap@3/dist/gsap.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/gsap@3/dist/ScrollTrigger.min.js"></script>
```

Shared helpers used below:

```js
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer  = matchMedia('(hover: hover) and (pointer: fine)').matches;
```

---

## 1. Smooth Scrolling (Lenis)

```js
let lenis = null;
if (!reduceMotion) {
  lenis = new Lenis({
    duration: 1.2,
    easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    smoothWheel: true,
  });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
}

// Single scroll-to helper used by nav links and back-to-top
function scrollToTarget(target, offset = 0) {
  if (lenis) lenis.scrollTo(target, { offset, duration: 1.4 });
  else {
    const y = typeof target === 'number' ? target
      : document.querySelector(target).getBoundingClientRect().top + scrollY + offset;
    scrollTo({ top: y, behavior: reduceMotion ? 'auto' : 'smooth' });
  }
}

document.querySelectorAll('a[href^="#"]').forEach((a) => {
  a.addEventListener('click', (e) => {
    const id = a.getAttribute('href');
    if (id.length < 2) return;
    e.preventDefault();
    scrollToTarget(id, -80); // header height
  });
});
```

Required CSS when Lenis is on:

```css
html.lenis, html.lenis body { height: auto; }
.lenis.lenis-smooth { scroll-behavior: auto !important; }
.lenis.lenis-stopped { overflow: hidden; }
```

---

## 2. Sticky Nav (hides on scroll down, returns on scroll up, turns solid after hero)

```html
<header class="site-header" data-state="top">
  <a class="logo" href="#top">Brand</a>
  <nav aria-label="Main"> <a href="#about">About</a> <a href="#events">Events</a> </nav>
</header>
```

```css
.site-header {
  position: fixed; inset: 0 0 auto 0; z-index: 50;
  display: flex; justify-content: space-between; align-items: center;
  padding: 1.25rem 5vw;
  transition:
    transform var(--dur-base) var(--ease-out-quart),
    background-color var(--dur-base) ease,
    padding var(--dur-base) var(--ease-out-quart);
}
.site-header[data-state="solid"] {
  background: color-mix(in srgb, var(--bg-light) 88%, transparent);
  backdrop-filter: blur(10px);
  padding-block: 0.75rem;
}
.site-header[data-hidden="true"] { transform: translateY(-100%); }
.site-header:focus-within { transform: none; } /* never hide while keyboard is inside */
```

```js
(() => {
  const header = document.querySelector('.site-header');
  const hero = document.querySelector('.hero-standalone, .hero');
  let lastY = 0;
  const onScroll = (y) => {
    const heroEnd = hero ? hero.offsetHeight * 0.8 : 100;
    header.dataset.state = y > heroEnd ? 'solid' : 'top';
    const goingDown = y > lastY + 4, goingUp = y < lastY - 4;
    if (goingDown && y > heroEnd) header.dataset.hidden = 'true';
    if (goingUp || y < heroEnd) header.dataset.hidden = 'false';
    lastY = y;
  };
  if (lenis) lenis.on('scroll', ({ scroll }) => onScroll(scroll));
  else addEventListener('scroll', () => onScroll(scrollY), { passive: true });
})();
```

---

## 3. Scroll Reveal

### CSS + IntersectionObserver (no GSAP needed)

```html
<div class="reveal" data-reveal="up">
  <span style="--i:0">Label</span>
  <h2 style="--i:1">Heading</h2>
  <p style="--i:2">Body</p>
</div>
```

```css
.reveal > * {
  opacity: 0;
  transition:
    opacity var(--dur-slow) var(--ease-out-quart),
    transform var(--dur-slow) var(--ease-out-quart),
    clip-path var(--dur-slower) var(--ease-out-expo);
  transition-delay: calc(var(--i, 0) * var(--stagger));
}
[data-reveal="up"]    > * { transform: translateY(40px); }
[data-reveal="left"]  > * { transform: translateX(-60px); }
[data-reveal="right"] > * { transform: translateX(60px); }
[data-reveal="scale"] > * { transform: scale(0.92); }
[data-reveal="clip"]  > * { clip-path: inset(100% 0 0 0); opacity: 1; }
.reveal.is-in > * { opacity: 1; transform: none; clip-path: inset(0 0 0 0); }

@media (prefers-reduced-motion: reduce) {
  .reveal > * { transform: none !important; clip-path: none !important; }
}
```

```js
const io = new IntersectionObserver((entries) => {
  entries.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
  });
}, { rootMargin: '0px 0px -12% 0px', threshold: 0.15 });
document.querySelectorAll('.reveal').forEach((el) => io.observe(el));
```

Progressive enhancement: if JS fails, content must still show. Add `class="js"` to `<html>` from a tiny inline script and scope the hidden state: `.js .reveal > * { opacity: 0; }`.

### Split-word heading reveal (GSAP)

```js
document.querySelectorAll('[data-split]').forEach((h) => {
  h.setAttribute('aria-label', h.textContent);
  h.innerHTML = h.textContent.split(' ')
    .map((w) => `<span class="w" aria-hidden="true"><span>${w}</span></span>`).join(' ');
  gsap.from(h.querySelectorAll('.w > span'), {
    yPercent: 110, duration: 1, ease: 'expo.out', stagger: 0.06,
    scrollTrigger: { trigger: h, start: 'top 85%' },
  });
});
```

```css
[data-split] .w { display: inline-block; overflow: hidden; vertical-align: top; }
[data-split] .w > span { display: inline-block; }
```

---

## 4. Magnetic Button

The button drifts toward the cursor when it's near, and its label moves a bit further (depth). Springs back on leave.

```html
<a class="btn-magnetic" href="#join" data-magnetic data-strength="0.35">
  <span class="btn-label">Join the club</span>
</a>
```

```css
.btn-magnetic {
  display: inline-grid; place-items: center;
  padding: 1.1rem 2.2rem; border-radius: 999px;
  will-change: transform;
}
.btn-magnetic .btn-label { display: inline-block; will-change: transform; pointer-events: none; }
```

```js
if (finePointer && !reduceMotion) {
  document.querySelectorAll('[data-magnetic]').forEach((el) => {
    const strength = parseFloat(el.dataset.strength) || 0.35;
    const label = el.querySelector('.btn-label');
    const xTo = gsap.quickTo(el, 'x', { duration: 0.6, ease: 'power3' });
    const yTo = gsap.quickTo(el, 'y', { duration: 0.6, ease: 'power3' });
    const lxTo = label && gsap.quickTo(label, 'x', { duration: 0.6, ease: 'power3' });
    const lyTo = label && gsap.quickTo(label, 'y', { duration: 0.6, ease: 'power3' });

    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2);
      const dy = e.clientY - (r.top + r.height / 2);
      xTo(dx * strength); yTo(dy * strength);
      if (label) { lxTo(dx * strength * 0.5); lyTo(dy * strength * 0.5); }
    });
    el.addEventListener('pointerleave', () => {
      gsap.to([el, label].filter(Boolean), { x: 0, y: 0, duration: 0.9, ease: 'elastic.out(1, 0.45)' });
    });
  });
}
```

Tip: give the button a larger invisible hit area (`::before` with `inset: -20px`) so the pull starts before the cursor touches it.

---

## 5. Tilt (3D Perspective) Element

Use on media, logos, photos or feature visuals. On scroll-driven pages, never on text cards.

```html
<div class="tilt" data-tilt data-max="10">
  <img src="team.webp" alt="Club members at a build night" />
  <div class="tilt-glare" aria-hidden="true"></div>
</div>
```

```css
.tilt {
  position: relative; transform-style: preserve-3d;
  transform: perspective(900px) rotateX(var(--rx, 0deg)) rotateY(var(--ry, 0deg));
  transition: transform var(--dur-slow) var(--ease-out-quart);
  border-radius: 20px; overflow: hidden;
}
.tilt.is-active { transition: transform 80ms linear; }
.tilt > img { display: block; width: 100%; transform: translateZ(30px) scale(1.04); }
.tilt-glare {
  position: absolute; inset: 0; pointer-events: none; mix-blend-mode: soft-light;
  background: radial-gradient(circle at var(--gx, 50%) var(--gy, 50%), rgba(255,255,255,.45), transparent 55%);
  opacity: 0; transition: opacity var(--dur-base) ease;
}
.tilt.is-active .tilt-glare { opacity: 1; }
```

```js
if (finePointer && !reduceMotion) {
  document.querySelectorAll('[data-tilt]').forEach((el) => {
    const max = parseFloat(el.dataset.max) || 10;
    let raf = 0;
    el.addEventListener('pointerenter', () => el.classList.add('is-active'));
    el.addEventListener('pointermove', (e) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width;   // 0..1
        const py = (e.clientY - r.top) / r.height;
        el.style.setProperty('--ry', `${(px - 0.5) * 2 * max}deg`);
        el.style.setProperty('--rx', `${(0.5 - py) * 2 * max}deg`);
        el.style.setProperty('--gx', `${px * 100}%`);
        el.style.setProperty('--gy', `${py * 100}%`);
      });
    });
    el.addEventListener('pointerleave', () => {
      el.classList.remove('is-active');
      el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg');
    });
  });
}
```

Optional on phones: drive the tilt from `deviceorientation`. iOS needs a user tap to grant `DeviceOrientationEvent.requestPermission()`, so make it opt-in.

---

## 6. Hover and Press Feedback

Every clickable thing gets three states: hover (fine pointers), active (all devices), focus-visible (keyboard).

```css
/* Buttons */
.btn {
  transition:
    transform var(--dur-fast) var(--ease-snappy),
    background-color var(--dur-fast) ease,
    color var(--dur-fast) ease;
}
@media (hover: hover) and (pointer: fine) {
  .btn:hover { transform: translateY(-2px); }
}
.btn:active { transform: scale(0.97); transition-duration: var(--dur-instant); }

/* Fill-sweep button: background slides in from the left */
.btn-sweep { position: relative; overflow: hidden; isolation: isolate; }
.btn-sweep::before {
  content: ''; position: absolute; inset: 0; z-index: -1;
  background: var(--accent); transform: scaleX(0); transform-origin: right;
  transition: transform var(--dur-base) var(--ease-out-quart);
}
@media (hover: hover) { .btn-sweep:hover::before { transform: scaleX(1); transform-origin: left; } }

/* Links: underline draws in, leaves to the right */
.link { background: linear-gradient(currentColor, currentColor) 0 100% / 0 1px no-repeat;
        transition: background-size var(--dur-base) var(--ease-out-quart); }
@media (hover: hover) { .link:hover { background-size: 100% 1px; } }

/* Keyboard focus, always */
:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 4px;
  border-radius: 6px;
}

/* Image zoom on hover */
.media-zoom { overflow: hidden; }
.media-zoom img { transition: transform var(--dur-slower) var(--ease-out-expo); }
@media (hover: hover) { .media-zoom:hover img { transform: scale(1.06); } }
```

---

## 7. Back-to-Top Button with Scroll Progress Ring

Appears after the first screen, the ring fills with page progress, uses Lenis when present.

```html
<button class="to-top" aria-label="Back to top" hidden>
  <svg viewBox="0 0 48 48" aria-hidden="true">
    <circle class="track" cx="24" cy="24" r="21" />
    <circle class="ring"  cx="24" cy="24" r="21" pathLength="100" />
    <path d="M24 32V16M17 23l7-7 7 7" />
  </svg>
</button>
```

```css
.to-top {
  position: fixed; right: 1.5rem; bottom: 1.5rem; z-index: 60;
  width: 52px; height: 52px; border: 0; border-radius: 50%; cursor: pointer;
  background: var(--bg-dark); color: var(--text-on-dark);
  opacity: 0; transform: translateY(16px) scale(0.9);
  transition: opacity var(--dur-base) ease, transform var(--dur-base) var(--ease-out-quart);
}
.to-top[hidden] { display: grid; visibility: hidden; }
.to-top.is-visible { visibility: visible; opacity: 1; transform: none; }
.to-top svg { width: 100%; height: 100%; fill: none; stroke: currentColor; stroke-width: 2.5; stroke-linecap: round; stroke-linejoin: round; }
.to-top .track { stroke: rgba(255,255,255,.15); }
.to-top .ring { stroke: var(--accent); stroke-dasharray: 100; stroke-dashoffset: calc(100 - var(--p, 0)); transform: rotate(-90deg); transform-origin: center; }
@media (hover: hover) { .to-top:hover { transform: translateY(-3px); } }
```

```js
(() => {
  const btn = document.querySelector('.to-top');
  const update = (y) => {
    const max = document.documentElement.scrollHeight - innerHeight;
    btn.style.setProperty('--p', max > 0 ? (y / max) * 100 : 0);
    const show = y > innerHeight * 0.9;
    btn.hidden = false;
    btn.classList.toggle('is-visible', show);
    btn.tabIndex = show ? 0 : -1;
  };
  if (lenis) lenis.on('scroll', ({ scroll }) => update(scroll));
  else addEventListener('scroll', () => update(scrollY), { passive: true });
  btn.addEventListener('click', () => {
    scrollToTarget(0);
    document.querySelector('#top, h1')?.focus?.({ preventScroll: true });
  });
})();
```

---

## 8. Custom Cursor (optional)

A small dot that follows exactly plus a ring that lags behind and grows over links. Only for fine pointers, and the native cursor stays visible on form fields.

```html
<div class="cursor-dot" aria-hidden="true"></div>
<div class="cursor-ring" aria-hidden="true"></div>
```

```css
.cursor-dot, .cursor-ring { position: fixed; top: 0; left: 0; pointer-events: none; z-index: 100; border-radius: 50%; translate: -50% -50%; }
.cursor-dot  { width: 6px; height: 6px; background: var(--accent); }
.cursor-ring { width: 36px; height: 36px; border: 1.5px solid var(--accent); transition: width var(--dur-base) var(--ease-out-quart), height var(--dur-base) var(--ease-out-quart), opacity var(--dur-fast); }
.cursor-ring.is-hover { width: 64px; height: 64px; }
@media not all and (hover: hover) and (pointer: fine) { .cursor-dot, .cursor-ring { display: none; } }
```

```js
if (finePointer && !reduceMotion) {
  const dot = document.querySelector('.cursor-dot'), ring = document.querySelector('.cursor-ring');
  const dx = gsap.quickSetter(dot, 'x', 'px'), dy = gsap.quickSetter(dot, 'y', 'px');
  const rx = gsap.quickTo(ring, 'x', { duration: 0.45, ease: 'power3' });
  const ry = gsap.quickTo(ring, 'y', { duration: 0.45, ease: 'power3' });
  addEventListener('pointermove', (e) => { dx(e.clientX); dy(e.clientY); rx(e.clientX); ry(e.clientY); });
  document.querySelectorAll('a, button, [data-magnetic], [data-tilt]').forEach((el) => {
    el.addEventListener('pointerenter', () => ring.classList.add('is-hover'));
    el.addEventListener('pointerleave', () => ring.classList.remove('is-hover'));
  });
}
```

---

## 9. Page Load Sequence

One orchestrated entrance beats many small ones:

```js
const intro = gsap.timeline({ defaults: { ease: 'expo.out', duration: 1.1 } });
intro
  .from('.site-header', { yPercent: -100, opacity: 0 })
  .from('.hero .section-label', { y: 20, opacity: 0 }, '-=0.8')
  .from('.hero [data-split] .w > span', { yPercent: 110, stagger: 0.06 }, '-=0.9')
  .from('.hero-tagline', { y: 20, opacity: 0 }, '-=0.7')
  .from('.hero .btn-magnetic', { scale: 0.8, opacity: 0, ease: 'back.out(1.6)' }, '-=0.6');
if (reduceMotion) intro.progress(1);
```
