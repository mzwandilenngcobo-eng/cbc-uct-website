(() => {
  'use strict';

  const root = document.documentElement;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const animate = !reduceMotion && !!window.gsap && !!window.ScrollTrigger;

  /* ---------- Hero film ---------- */
  const video = $('#hero-video'), filmToggle = $('.film-toggle');
  // The film always starts by itself (also with the phone's reduce-motion or
  // battery-saver setting on); the visitor can pause it with the button.
  let wantsFilm = true; // false once the visitor pauses it
  video.muted = true;   // some phones only autoplay when the muted property is set
  const play = () => video.play().catch(() => { /* refused: retried on the first touch below */ });
  // iPhone Low Power Mode and data saver block autoplay; start on the first touch or scroll instead
  const kick = (e) => {
    if (e.target.closest && e.target.closest('.film-toggle')) return;
    if (wantsFilm && video.paused) play();
  };
  ['pointerdown', 'touchend', 'keydown', 'scroll'].forEach((t) =>
    addEventListener(t, kick, { passive: true, once: true, capture: true }));
  play();
  const showState = () => {
    filmToggle.dataset.playing = String(!video.paused);
    filmToggle.setAttribute('aria-label', video.paused ? 'Play video' : 'Pause video');
  };
  video.addEventListener('play', showState);
  video.addEventListener('pause', showState);
  video.addEventListener('playing', showState);
  showState(); // the autoplay attribute may have started it before this script ran
  filmToggle.addEventListener('click', () => {
    wantsFilm = video.paused;
    if (wantsFilm) play(); else video.pause();
  });
  // Text colour follows the film: the lecture theatre is dark, the logo shots are bright
  const THEATRE = [1.45, 10.15]; // seconds
  const hero = $('.hero-standalone');
  const setTone = (t) => {
    const tone = t >= THEATRE[0] && t < THEATRE[1] ? 'light-text' : 'dark-text';
    if (hero.dataset.tone === tone) return;
    hero.dataset.tone = tone;
    $('.site-header').dataset.tone = tone;
  };
  if (video.requestVideoFrameCallback) {
    const onFrame = (_, f) => { setTone(f.mediaTime); video.requestVideoFrameCallback(onFrame); };
    video.requestVideoFrameCallback(onFrame);
  } else video.addEventListener('timeupdate', () => setTone(video.currentTime));

  // Only play while the hero is on screen
  new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) video.pause();
    else if (wantsFilm) play();
  }, { threshold: 0.05 }).observe(video);

  /* ---------- Lenis ---------- */
  let lenis = null;
  if (animate) {
    gsap.registerPlugin(ScrollTrigger);
    if (window.Lenis) {
      lenis = new Lenis({ duration: 1.2, easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)), smoothWheel: true });
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add((time) => lenis.raf(time * 1000));
      gsap.ticker.lagSmoothing(0);
    }
  }
  const onScroll = (fn) => {
    if (lenis) lenis.on('scroll', ({ scroll }) => fn(scroll));
    else addEventListener('scroll', () => fn(scrollY), { passive: true });
    fn(scrollY);
  };
  function scrollToTarget(id) {
    const y = id === '#top' ? 0 : $(id).getBoundingClientRect().top + scrollY - (id === '#main' ? 0 : 56);
    if (lenis) lenis.scrollTo(y, { duration: 1.4 });
    else scrollTo({ top: y, behavior: reduceMotion ? 'auto' : 'smooth' });
  }
  $$('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
    const id = a.getAttribute('href');
    e.preventDefault();
    setMenu(false);
    scrollToTarget(id);
    if (id === '#main') $('#main').focus({ preventScroll: true });
  }));

  /* ---------- Mobile menu ---------- */
  const header = $('.site-header'), toggle = $('.nav-toggle');
  function setMenu(open) {
    header.dataset.menu = open ? 'open' : 'closed';
    toggle.setAttribute('aria-expanded', String(open));
  }
  toggle.addEventListener('click', () => setMenu(toggle.getAttribute('aria-expanded') !== 'true'));
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && header.dataset.menu === 'open') { setMenu(false); toggle.focus(); }
  });
  document.addEventListener('pointerdown', (e) => { if (!header.contains(e.target)) setMenu(false); });

  /* ---------- Sticky header ---------- */
  let lastY = scrollY;
  onScroll((y) => {
    const heroEnd = innerHeight * 0.8;
    header.dataset.state = y > heroEnd ? 'solid' : 'top';
    if (y < heroEnd || y < lastY - 4) header.dataset.hidden = 'false';
    else if (y > lastY + 4) { header.dataset.hidden = 'true'; setMenu(false); }
    lastY = y;
  });

  /* ---------- Back to top ---------- */
  const toTop = $('.to-top');
  toTop.hidden = false;
  let maxScroll = 1; // cached: reading scrollHeight on every tick forces layout
  const measure = () => { maxScroll = Math.max(1, root.scrollHeight - innerHeight); };
  new ResizeObserver(measure).observe(document.body);
  addEventListener('resize', measure);
  measure();
  onScroll((y) => {
    toTop.style.setProperty('--p', (Math.min(1, y / maxScroll) * 100).toFixed(1));
    toTop.classList.toggle('is-visible', y > innerHeight * 0.9);
  });
  toTop.addEventListener('click', () => {
    scrollToTarget('#top');
    $('#hero-title').focus({ preventScroll: true });
  });

  /* ---------- FAQ accordion ---------- */
  $$('.faq-q').forEach((button) => {
    const answer = document.getElementById(button.getAttribute('aria-controls'));
    const set = (open) => {
      button.setAttribute('aria-expanded', String(open));
      answer.classList.toggle('is-closed', !open);
    };
    set(false);
    button.addEventListener('click', () => set(button.getAttribute('aria-expanded') !== 'true'));
  });
  requestAnimationFrame(() => $('.faq-list').classList.add('faq-ready'));

  if (!animate) return; // the page is complete without anything below

  /* ---------- Magnetic buttons and tilt (mouse only) ---------- */
  if (finePointer) {
    $$('[data-magnetic]').forEach((el) => {
      const label = $('.btn-label', el);
      const to = (t, p) => gsap.quickTo(t, p, { duration: 0.6, ease: 'power3' });
      let q = null;
      el.addEventListener('pointermove', (e) => {
        q = q || { x: to(el, 'x'), y: to(el, 'y'), lx: to(label, 'x'), ly: to(label, 'y') };
        const r = el.getBoundingClientRect();
        // Subtract the current offset so the pull is measured from the resting place.
        const dx = e.clientX - (r.left + r.width / 2) + gsap.getProperty(el, 'x');
        const dy = e.clientY - (r.top + r.height / 2) + gsap.getProperty(el, 'y');
        q.x(dx * 0.3); q.y(dy * 0.3); q.lx(dx * 0.14); q.ly(dy * 0.14);
      });
      el.addEventListener('pointerleave', () => {
        q = null;
        gsap.to([el, label], { x: 0, y: 0, duration: 0.9, ease: 'elastic.out(1, 0.45)', overwrite: true });
      });
    });
    $$('[data-tilt]').forEach((el) => {
      const max = parseFloat(el.dataset.max) || 9;
      el.addEventListener('pointerenter', () => el.classList.add('is-active'));
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        el.style.setProperty('--ry', `${((e.clientX - r.left) / r.width - 0.5) * 2 * max}deg`);
        el.style.setProperty('--rx', `${(0.5 - (e.clientY - r.top) / r.height) * 2 * max}deg`);
      });
      el.addEventListener('pointerleave', () => {
        el.classList.remove('is-active');
        el.style.setProperty('--rx', '0deg');
        el.style.setProperty('--ry', '0deg');
      });
    });
  }

  /* ---------- Section entrances, each one different ---------- */
  const items = (s) => $$('.section-label, .section-heading, .section-body, .section-note, .cta-row, .ticks, .join-qr, .about-photo, .point, .activity, .faq-item', s);
  const ENTRANCES = {
    'fade-up': (tl, s) => tl.from(items(s), { y: 50, opacity: 0, stagger: 0.12, duration: 0.9 }),
    'slide-left': (tl, s) => tl.from(items(s), { x: -90, opacity: 0, stagger: 0.12, duration: 0.9 }),
    'slide-right': (tl, s) => tl.from(items(s), { x: 90, opacity: 0, stagger: 0.12, duration: 0.9 }),
    'scale-up': (tl, s) => tl.from(items(s), { scale: 0.84, opacity: 0, transformOrigin: '0% 50%', stagger: 0.1, duration: 1, ease: 'power2.out' }),
    'rotate-in': (tl, s) => tl.from(items(s), { y: 50, rotation: 4, transformOrigin: '0% 100%', opacity: 0, stagger: 0.1, duration: 0.9 }),
    'clip-reveal': (tl, s) => tl.from(items(s), { clipPath: 'inset(0% 100% -20% 0%)', stagger: 0.13, duration: 1.1, ease: 'power4.inOut' }),
    'words': (tl, s) => tl.from($$('.w > span', s), { yPercent: 115, stagger: 0.08, duration: 1, ease: 'expo.out' }),
    'tiles': (tl, s) => tl.from($('.section-label', s), { opacity: 0, y: 20, duration: 0.6 })
      .from($$('.person', s), { y: 90, opacity: 0, rotation: (i) => (i ? 4 : -4), stagger: 0.14, duration: 1, ease: 'expo.out' }, 0.1),
    'stagger-up': (tl, s) => {
      tl.from($$('.stat', s), { y: 70, opacity: 0, stagger: 0.15, duration: 0.8 });
      $$('.stat-number', s).forEach((el, i) => {
        const end = Number(el.dataset.value), n = { v: 0 };
        tl.to(n, { v: end, duration: 1.7, ease: 'power2.out', onUpdate: () => { el.textContent = Math.round(n.v); } }, i * 0.15);
      });
    },
  };
  $$('.scroll-section').forEach((s) => {
    const tl = gsap.timeline({ defaults: { ease: 'power3.out' }, scrollTrigger: { trigger: s, start: 'top 74%', once: true } });
    ENTRANCES[s.dataset.animation](tl, s);
    // Tabbing into a section that has not entered yet shows it at once
    s.addEventListener('focusin', () => tl.progress(1), { once: true });
  });
})();
