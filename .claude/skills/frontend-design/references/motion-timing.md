# Motion Timing: Making Movement Feel Real

Real objects have mass. They don't start or stop instantly, heavy things move slower than light things, and they slightly overshoot when pushed. Good web motion copies three things:

1. **Easing**: speed changes over time (accelerate, decelerate). Linear motion looks robotic.
2. **Duration scaled to distance and size**: small things move fast, big things move slower.
3. **Staggered timing**: items in a group arrive one after another, not all at once.

## Rules of Thumb

| Situation | Easing | Duration |
|---|---|---|
| Element **entering** the screen | ease-out (fast start, gentle landing) | 400–900ms |
| Element **leaving** the screen | ease-in (gentle start, fast exit) | ~70% of the entrance |
| Element moving **on screen** from A to B | ease-in-out | 300–600ms |
| Hover / press feedback | ease-out | 120–200ms |
| Color / opacity only changes | ease or ease-out | 150–250ms |
| Big hero / page transitions | expo ease-out | 900–1400ms |
| Things that should feel physical (buttons snapping back, magnetic, cards settling) | spring | 600–1100ms |

- Never use `linear` except for continuous loops (marquee, rotation) or scroll-scrubbed values.
- Stagger groups by 60–120ms per item. More than ~8 items: cap the total stagger at ~600ms.
- Mobile: shorten durations by about 20–30%. Small screens = shorter distances.
- Under `prefers-reduced-motion: reduce`, durations go to 0–150ms and movement becomes a fade.

## CSS Tokens (paste into `:root`)

```css
:root {
  /* Easing curves */
  --ease-out-quart: cubic-bezier(0.25, 1, 0.5, 1);     /* default entrance */
  --ease-out-expo:  cubic-bezier(0.16, 1, 0.3, 1);     /* hero, big reveals */
  --ease-in-quart:  cubic-bezier(0.5, 0, 0.75, 0);     /* exits */
  --ease-in-out:    cubic-bezier(0.65, 0, 0.35, 1);    /* on-screen moves */
  --ease-snappy:    cubic-bezier(0.2, 0.9, 0.1, 1);    /* hover, press */

  /* Springs (physically computed: damping ratio / natural frequency).
     Need linear() easing: Chrome 113+, Firefox 112+, Safari 17.2+.
     Older browsers fall back to the cubic-bezier declared first. */
  --spring-soft-duration: 820ms;   /* damping 0.7, freq 12 rad/s, ~4.6% overshoot */
  --spring-soft: linear(0, 0.027, 0.096, 0.191, 0.3, 0.413, 0.523, 0.625, 0.717, 0.796, 0.863, 0.917, 0.959, 0.992, 1.015, 1.031, 1.04, 1.045, 1.046, 1.044, 1.041, 1.036, 1.031, 1.026, 1.021, 1.016, 1.012, 1.009, 1.006, 1.003, 1.002, 1, 0.999, 0.998, 0.998, 0.998, 0.998, 0.998, 0.998, 0.998, 1);
  --spring-bouncy-duration: 1100ms; /* damping 0.45, freq 14 rad/s, ~20% overshoot */
  --spring-bouncy: linear(0, 0.065, 0.226, 0.435, 0.653, 0.85, 1.007, 1.118, 1.182, 1.205, 1.196, 1.165, 1.123, 1.079, 1.037, 1.003, 0.979, 0.964, 0.958, 0.959, 0.965, 0.973, 0.982, 0.991, 0.998, 1.004, 1.007, 1.008, 1.009, 1.007, 1.006, 1.004, 1.002, 1.001, 0.999, 0.999, 0.998, 0.998, 0.999, 1);

  /* Durations */
  --dur-instant: 100ms;
  --dur-fast:    180ms;  /* hover, press, color */
  --dur-base:    320ms;  /* small UI moves */
  --dur-slow:    600ms;  /* section entrances */
  --dur-slower:  900ms;  /* hero entrances */
  --dur-epic:   1300ms;  /* page-level transitions */

  /* Stagger step */
  --stagger: 90ms;
}

@media (max-width: 768px) {
  :root { --dur-slow: 450ms; --dur-slower: 650ms; --dur-epic: 950ms; }
}

@media (prefers-reduced-motion: reduce) {
  :root {
    --dur-fast: 0ms; --dur-base: 120ms; --dur-slow: 150ms;
    --dur-slower: 150ms; --dur-epic: 150ms; --stagger: 0ms;
  }
  *, *::before, *::after { scroll-behavior: auto !important; }
}
```

### Usage

```css
.btn {
  transition:
    transform var(--dur-fast) var(--ease-snappy),
    background-color var(--dur-fast) ease;
}
.btn:hover  { transform: translateY(-2px); }
.btn:active { transform: translateY(0) scale(0.97); transition-duration: var(--dur-instant); }

/* Spring with fallback: second declaration wins where linear() is supported */
.card-settle {
  transition: transform 600ms var(--ease-out-quart);
  transition: transform var(--spring-soft-duration) var(--spring-soft);
}

/* Staggered children via a custom property set in HTML: style="--i:3" */
.reveal > * {
  transition-delay: calc(var(--i, 0) * var(--stagger));
}
```

## GSAP Equivalents

Keep CSS and GSAP feeling the same by mapping tokens:

| CSS token | GSAP ease |
|---|---|
| `--ease-out-quart` | `"power3.out"` |
| `--ease-out-expo` | `"expo.out"` |
| `--ease-in-quart` | `"power3.in"` |
| `--ease-in-out` | `"power2.inOut"` |
| `--spring-soft` | `"elastic.out(1, 0.75)"` (closest built-in) or `"back.out(1.4)"` |
| `--spring-bouncy` | `"elastic.out(1, 0.45)"` |

Read reduced motion once in JS and scale everything:

```js
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
gsap.defaults({ ease: 'power3.out', duration: reduceMotion ? 0.15 : 0.8 });
if (reduceMotion) gsap.globalTimeline.timeScale(4);
```

## Physics for JS-Driven Motion (cursor followers, magnetic, tilt)

Don't snap to the target each frame. Close a fraction of the gap per frame (critically damped lerp) and make it frame-rate independent:

```js
// smoothing: higher = snappier. 8–12 for cursors, 5–8 for heavy objects.
function damp(current, target, smoothing, dt) {
  return current + (target - current) * (1 - Math.exp(-smoothing * dt));
}
```

Use `gsap.quickTo(el, 'x', { duration: 0.5, ease: 'power3' })` as a ready-made alternative.
