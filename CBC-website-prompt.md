# Prompt for Claude Code: Claude Builder Club UCT website

Paste everything below the line into Claude Code, opened in the `cbc-website` folder.

---

Build the website for the **Claude Builder Club at UCT**: a scroll-driven, premium site built from the video in this folder.

## Step 0: get the video
If `cbc-hero-1080p.mp4` is not already in this folder, download it:
```bash
curl -L -o cbc-hero-1080p.mp4 "https://d8j0ntlcm91z4.cloudfront.net/user_3NcJHJeWTATR0b8XAmbwlB2BPg6/hf_20261220_144942_33e80895-18ff-4a2d-97b0-57f63782149d.mp4"
```
Check it with ffprobe: it should be 1920×1080, 24 fps, about 12 s. If the download fails, stop and ask me to download it into this folder myself.

## Skills to use
Use the `video-to-website` skill together with the `frontend-design` skill (both in `.claude/skills/`). Follow the video-to-website Premium Checklist and read these before writing any CSS or JS:
- `.claude/skills/frontend-design/references/motion-timing.md`
- `.claude/skills/frontend-design/references/interactions.md`
- `.claude/skills/frontend-design/references/threejs-effects.md` (one light effect only, see "Effects" below)

## Video
- File: `cbc-hero-1080p.mp4` (1920×1080, 24 fps, 12 s, ~289 frames)
- Content: starts on the orange Claude starburst on a cream background → flies into a UCT lecture theatre full of students on laptops → pushes into the projected "Claude Code" slide → ends on the same starburst on cream. The first and last frames match, so the scroll ends where the hero began.
- Classify it as a **full-frame scene** video: `IMAGE_SCALE = 1.0`, cover mode, side gradient scrims behind text.
- `FRAME_SPEED` around 1.2 so the fly-through lasts most of the scroll.
- Known flaws to hide: a small camera jolt at about **5.0 s** and a soft dissolve from the slide to the cream logo at about **10.8–11.2 s**. Place section transitions (dark overlay or clip wipe) over those moments.
- Calm frames for text: 0–1 s (logo), 2–4 s (wide room), 9–10 s (slide), 11.2–12 s (logo).
- Extract a desktop set at 1920px and a mobile set at 960px, plus `poster.webp` from frame 1, as the skill describes.

## Look
- Palette: **cream, orange, light**. Light theme throughout. Use cream (around `#F5F0E8`) as the main background, Claude orange (around `#D97757`) as the single accent, near-black warm text (around `#1F1B16`). Sample the exact cream and orange from the video's first frame so the page and the video match. Dark zones are allowed only for the stats overlay and the footer.
- Typography: a characterful serif or grotesk display face paired with a clean body face (per frontend-design; not Inter, Roboto, Arial or Space Grotesk). Load from Google Fonts or Fontshare with `font-display: swap`.
- Tone: warm, editorial, confident, academic. Not "tech neon", no purple gradients, no glassmorphism.

## Content (use exactly this copy; fix nothing except the typos noted)

**Hero**
- Label: `UCT · Claude Builder Club`
- Heading: **Anyone can build.**
- Tagline: **Different minds, shared possibilities.**
- Primary CTA (magnetic): **Register here** → https://form.jotform.com/263405023892152
- Secondary CTA: **Join the WhatsApp community** → https://chat.whatsapp.com/HUQ3nys40QC1gcX8G6borj
- Small line under CTAs: `Open to all UCT students.`

**About** (label `001 / About`)
> The Claude Builder Club at UCT is an Anthropic-backed campus community programme that brings together students from across disciplines to explore artificial intelligence, develop practical skills and build projects with Claude. Open to students across all fields of study and levels of technical experience, the club offers an opportunity to engage in hands-on workshops, participate in conversations on responsible AI, and gain access to a range of learning experiences, prizes and opportunities to showcase their work throughout the programme.

**Benefits & opportunities** (label `002 / Benefits`): give each its own scroll section with a different entrance animation, alternating left/right:
1. **3 months of Claude Pro** — Unlock advanced capabilities.
2. **$25 in Claude API credits** — Build, experiment and innovate.
3. **Responsible AI, ethics & safeguarding** — Explore the ethical and safety side of AI.
4. **Hands-on workshops & building sessions** — Build real projects and grow your skills.
5. **Club prizes & project showcases** — Compete, showcase and get recognised.

**Stats** (dark overlay section, counters count up; these are the only numbers allowed, do not invent others):
- `350+` Members
- `3` Months of Claude Pro
- `$25` API credits

**Marquee** (oversized, horizontal on scroll): `ANYONE CAN BUILD — DIFFERENT MINDS, SHARED POSSIBILITIES —`

**Ambassadors** (label `003 / Ambassadors`):
- Mzwandile Trevor Ngcobo — Ambassador — LinkedIn: https://www.linkedin.com/in/mzwandile-trevor-ngcobo-67835b333/
- Ofentse Mohloke — Ambassador — LinkedIn: https://www.linkedin.com/in/ofentsemohloke/
- No photos. Show each ambassador as a large typographic tile: an initials monogram (MN, OM) in orange on cream, the name, the role, and a LinkedIn link. Do **not** download or hotlink images from LinkedIn.
- The monogram tiles get the tilt effect (fine pointers only).

**Join / final CTA** (label `004 / Join`, `data-persist="true"`):
- Heading: **Scan to sign up.**
- QR code pointing to https://form.jotform.com/263405023892152, generated locally as an SVG at build time (`npx qrcode -t svg -o assets/qr-signup.svg "https://form.jotform.com/263405023892152"`), coloured in the warm near-black on cream. Show it with a clear "or tap here" link under it, because phone users can't scan their own screen.
- Buttons: Register here (magnetic) + Join WhatsApp
- Line: `Open to all UCT students.`

**Footer** (normal flow, after the scroll container):
- Claude logo + UCT logo
- Links: Register, WhatsApp, LinkedIn page → https://www.linkedin.com/company/claude-builder-club-uct/
- `© 2026 Claude Builder Club UCT`

**Nav** (sticky, per interactions.md §2): logo left; links About, Benefits, Ambassadors, Join; a small "Register" button on the right.

## Logos
Download both into `assets/` if they are not already there:
```bash
mkdir -p assets
curl -L -o assets/claude-logo.png "https://d2ol7oe51mr4n9.cloudfront.net/user_3NcJHJeWTATR0b8XAmbwlB2BPg6/de933d56-d0b8-4902-9bd8-1220845d7bb0.png"
curl -L -o assets/uct-logo.svg "https://uct.ac.za/themes/custom/blip_uct/logo.svg"
```
- `claude-logo.png`: transparent orange starburst, ~456px. Use it in the nav, footer and as the favicon; never display it larger than its pixel size.
- `uct-logo.svg`: UCT's official logo from uct.ac.za. It is the **reversed version (white text)** made for dark backgrounds. Do not recolour or edit it. Place it only on a dark surface: make the **footer a dark band** (warm near-black, around `#1F1B16`) and put both logos there. Do not put the UCT logo on cream.
- If either download fails, build without that logo, leave a commented placeholder, and tell me. Do not generate, redraw or fetch logos from anywhere else.
- Use the logos at their original proportions and colours; no recolouring, stretching or effects on them.

## Effects (keep it light)
- Required interactions: Lenis smooth scroll, sticky nav, scroll reveals, magnetic CTAs, hover/press/focus states, back-to-top with progress ring, tilt on ambassador monogram tiles.
- **One** Three.js effect: faint warm dust particles drifting in the projector light over the lecture-hall frames (≤ 6k points desktop, ≤ 1.5k mobile, off under reduced motion). Render the video frames inside the same Three.js renderer as described in threejs-effects.md, so there is only one canvas. Particles fade in after the hero wipe and fade out behind the stats overlay.
- No custom cursor, no bloom, no glitch effects.

## Must-haves
- Reduced motion: poster image, no scrubbing, no particles, all content readable, real numbers visible.
- Touch: no hover-only content; magnetic and tilt disabled.
- Mobile at 375px: no overflow, mobile frame set, text readable over the video.
- Accessibility: skip link, visible focus, alt text on logos, external links open in a new tab with `rel="noopener"`.
- SEO/social: title "Claude Builder Club UCT", meta description from the tagline, Open Graph image from the poster frame, favicon from the Claude logo.

## Deploy
- Static site, no build step. Add a `vercel.json` that sets long cache headers for `/frames/*`, `/frames-mobile/*` and `/assets/*`.
- Keep the desktop frame set under ~25 MB and mobile under ~8 MB.
- Don't commit the source `.mp4` into the deployed folder; add it to `.vercelignore`.

## When done
Run the skill's Step 7 test list, then give me: what you built, the total page weight, any missing assets (UCT logo), and the exact command to deploy (`npx vercel` then `npx vercel --prod`).
