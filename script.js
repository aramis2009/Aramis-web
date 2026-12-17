// Rebuild the portrait as a color halftone made of small dots.
const dotPortraitPixels = new WeakMap();

function makeDotPortrait(img) {
  const width = 720;
  const height = 720;
  const cell = 3;
  let pixels = dotPortraitPixels.get(img);
  if (!pixels) {
    const source = document.createElement("canvas");
    source.width = width;
    source.height = height;
    const sourceContext = source.getContext("2d", { willReadFrequently: true });
    const cropSize = Math.min(img.naturalWidth, img.naturalHeight);
    const cropX = (img.naturalWidth - cropSize) / 2;
    const cropY = (img.naturalHeight - cropSize) * 0.82;
    sourceContext.drawImage(img, cropX, cropY, cropSize, cropSize, 0, 0, width, height);
    pixels = sourceContext.getImageData(0, 0, width, height).data;
    dotPortraitPixels.set(img, pixels);
  }
  const art = document.createElement("canvas");
  art.width = width;
  art.height = height;
  const context = art.getContext("2d");
  const palette = ["--c0", "--c1", "--c2", "--c3", "--c4"].map((name) =>
    getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  );
  const paletteChannels = palette.map((color) => [
    parseInt(color.slice(1, 3), 16),
    parseInt(color.slice(3, 5), 16),
    parseInt(color.slice(5, 7), 16),
  ]);

  for (let y = cell / 2; y < height; y += cell) {
    for (let x = cell / 2; x < width; x += cell) {
      const offset = (Math.floor(y) * width + Math.floor(x)) * 4;
      const red = pixels[offset];
      const green = pixels[offset + 1];
      const blue = pixels[offset + 2];
      const brightness = (red * 0.299 + green * 0.587 + blue * 0.114) / 255;
      const nx = x / width;
      const ny = y / height;
      const faceHighlight = nx > 0.34 && nx < 0.64 && ny > 0.46 && ny < 0.93 &&
        brightness > 0.28 && red > green * 0.98 && red > blue * 1.02;
      const clothingShadow = nx > 0.12 && nx < 0.66 && ny > 0.5 && brightness < 0.32;
      let level = Math.min(4, Math.floor(brightness * 5));
      if (clothingShadow) level = Math.max(1, level);
      if (faceHighlight) level = Math.min(3, Math.max(2, level));
      const radius = 0.38 + (1 - brightness) * 1.62;
      context.globalAlpha = 0.55 + (1 - brightness) * 0.45;
      let color = palette[level];
      if (faceHighlight) {
        const nextLevel = Math.min(4, level + 1);
        const faceColor = paletteChannels[level].map((channel, index) =>
          Math.round(channel + (paletteChannels[nextLevel][index] - channel) * 0.3)
        );
        color = `rgb(${faceColor.join(", ")})`;
      }
      context.fillStyle = color;
      context.beginPath();
      context.arc(x, y, radius, 0, Math.PI * 2);
      context.fill();
    }
  }
  context.globalAlpha = 1;

  img.src = art.toDataURL("image/png");
}

document.querySelectorAll("[data-dot-art]").forEach((img) => {
  if (img.complete && img.naturalWidth) makeDotPortrait(img);
  else img.addEventListener("load", () => makeDotPortrait(img), { once: true });
});

// Tema claro / oscuro
const root = document.documentElement;
const toggle = document.getElementById("themeToggle");

function currentTheme() {
  return root.dataset.theme === "light" ? "light" : "dark";
}

toggle.addEventListener("click", () => {
  const next = currentTheme() === "dark" ? "light" : "dark";
  root.dataset.theme = next;
  document.querySelectorAll("[data-dot-art]").forEach((img) => {
    if (img.complete && img.naturalWidth) makeDotPortrait(img);
  });
  try { localStorage.setItem("theme", next); } catch (e) {}
});

// Only letters and digits: a scrambled word keeps its length and shape, and digits stay digits,
// so the decode looks like text settling into place instead of broken glyphs
const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const DIGITS = "0123456789";
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

// Strings assembled at runtime; everything static is written straight into the HTML
const TEXT = {
  copied: "Copied ✓",
  less: "less",
  more: "more",
  now: "now",
  contributions: (n) => `${n} contribution${n === 1 ? "" : "s"}`,
  ariaYear: (n) => `${n} GitHub contributions in the last year`,
};

// Copiar el email al hacer clic (mailto no funciona sin app de correo)
const toast = document.getElementById("toast");
let toastTimer;
function showToast(text) {
  toast.textContent = text;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2200);
}
document.addEventListener("click", async (e) => {
  const a = e.target.closest("[data-copy]");
  if (!a) return;
  e.preventDefault();
  const value = a.dataset.copy;
  try {
    await navigator.clipboard.writeText(value);
    showToast(`${TEXT.copied} ${value}`);
  } catch {
    // Sin acceso al portapapeles: se abre la app de correo con mailto
    location.href = a.href;
  }
});

// Glitch automático: cada elemento [data-glitch] salta a su texto
// alternativo (data-alt) con separación de colores y vuelve al real.
// Same palette as the mountain: route red, purples and golds
const GLITCH_COLORS = ["#ff9a3c", "#a855f7", "#c084fc", "#f5c542", "#ffd45c"];

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const rnd = (min, max) => Math.random() * (max - min) + min;

function jitter(el, colors = GLITCH_COLORS) {
  const s = el.style;
  const c1 = pick(colors);
  let c2 = pick(colors);
  while (c2 === c1) c2 = pick(colors);
  s.setProperty("--g1", c1);
  s.setProperty("--g2", c2);
  s.setProperty("--dx1", rnd(-6, 6).toFixed(1) + "px");
  s.setProperty("--dx2", rnd(-6, 6).toFixed(1) + "px");
  s.setProperty("--dy1", rnd(-2, 2).toFixed(1) + "px");
  s.setProperty("--dy2", rnd(-2, 2).toFixed(1) + "px");
  // Franjas horizontales aleatorias de cada capa
  const a = rnd(0, 70), b = rnd(0, 70);
  s.setProperty("--clip1", `inset(${a}% 0 ${Math.max(0, 100 - a - rnd(15, 55))}% 0)`);
  s.setProperty("--clip2", `inset(${b}% 0 ${Math.max(0, 100 - b - rnd(15, 55))}% 0)`);
  s.setProperty("--skew", rnd(-8, 8).toFixed(1) + "deg");
}

// Links: glitch corto en dorado y morado al pasar el mouse o con el teclado
const LINK_COLORS = ["#f5c542", "#ffb000", "#a855f7", "#c084fc"];

function addLinkGlitch(a) {
  if (reduce) return;
  a.classList.add("link-glitch");
  a.dataset.text = a.textContent.trim();
  let running = false;
  const run = () => {
    a.querySelectorAll(".w").forEach(reveal);
    if (running) return;
    running = true;
    a.classList.add("glitching");
    let i = 0;
    const id = setInterval(() => {
      jitter(a, LINK_COLORS);
      if (++i >= 9) {
        clearInterval(id);
        a.classList.remove("glitching");
        running = false;
      }
    }, 50);
  };
  a.addEventListener("mouseenter", run);
  a.addEventListener("focus", run);
  return run;
}

function setupGlitch(el) {
  const real = el.textContent;
  const alt = el.dataset.alt;
  let running = false;

  const set = (t) => { el.textContent = t; el.dataset.text = t; };

  // real temblando → parpadeo → alt → parpadeo → real
  const seq = [
    real, real, real,
    alt, real, alt,
    alt, alt, alt, alt, alt, alt, alt, alt,
    real, alt, real,
    real, real,
  ];

  function run() {
    if (reduce || running) return;
    running = true;
    el.classList.add("glitching");
    let i = 0;
    const id = setInterval(() => {
      set(seq[i]);
      jitter(el);
      if (++i >= seq.length) {
        clearInterval(id);
        set(real);
        el.classList.remove("glitching");
        running = false;
      }
    }, 60);
  }

  return run;
}

if (!reduce) {
  document.querySelectorAll("[data-glitch]").forEach((el, n) => {
    const run = setupGlitch(el);
    const first = 500 + n * 900; // desfasados para que no coincidan
    setTimeout(run, first);
    const loop = () => setTimeout(() => { run(); loop(); }, rnd(4500, 8000));
    setTimeout(loop, first);
    el.parentElement.addEventListener("mouseenter", run);
  });

  document.querySelectorAll(".block a:not(.repo)").forEach(addLinkGlitch);
  // A project card glitches only its name: copying the whole card's text made it overflow
  document.querySelectorAll(".repo").forEach((card) => {
    const run = addLinkGlitch(card.querySelector(".repo-name"));
    if (!run) return;
    card.addEventListener("mouseenter", run);
    card.addEventListener("focus", run);
  });
  document.querySelectorAll(".clip-action").forEach(addLinkGlitch);
  // The glitch copy sits at left:0 of its element, so it goes on the label span: on the
  // whole link it would be drawn over the icon. The link triggers it.
  document.querySelectorAll(".social a").forEach((link) => {
    const run = addLinkGlitch(link.querySelector(".social-label"));
    if (!run) return;
    link.addEventListener("mouseenter", run);
    link.addEventListener("focus", run);
  });
}

// Videos de los juegos: cerrados por defecto; al abrirlos arrancan solos y al cerrarlos se pausan
document.querySelectorAll("details.clip").forEach((d) => {
  const v = d.querySelector("video");
  d.addEventListener("toggle", () => {
    if (d.open) {
      v.play().catch(() => {});
      d.scrollIntoView({ block: "nearest", behavior: reduce ? "auto" : "smooth" });
    } else {
      v.pause();
    }
  });
});

// Texto "encriptado": todo aparece revuelto y cada palabra se arregla
// (una sola vez) cuando entra en pantalla al hacer scroll. El texto original queda para lectores de pantalla.
const words = [];

function randomOne(ch) {
  const set = /\p{N}/u.test(ch) ? DIGITS : LETTERS;
  return set[Math.floor(Math.random() * set.length)];
}

function encrypt(container) {
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (n.textContent.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT),
  });
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);

  nodes.forEach((node) => {
    const wrap = document.createElement("span");
    const sr = document.createElement("span");
    sr.className = "sr-only";
    sr.textContent = node.textContent;
    const visual = document.createElement("span");
    visual.setAttribute("aria-hidden", "true");

    node.textContent.split(/(\s+)/).forEach((token) => {
      if (!token) return;
      if (/^\s+$/.test(token)) return visual.append(token);
      const w = document.createElement("span");
      w.className = "w";
      w.dataset.o = token;
      w.textContent = token;
      visual.append(w);
      words.push(w);
    });

    wrap.append(sr, visual);
    node.replaceWith(wrap);
  });
}

// Each letter flickers in place: it starts from its own real character, swaps to random
// ones for a few frames at its own moment, and settles back. No left-to-right wipe.
// soft: fewer letters flicker and for fewer frames, used in the point panel where the whole
// text appears at once and a full flicker looked like a bug
function reveal(w, soft = false) {
  if (w.dataset.done) return;
  w.dataset.done = "1";
  const original = [...w.dataset.o];
  const FRAMES = soft ? 10 : 14;
  const start = original.map(() => Math.floor(Math.random() * (soft ? 6 : 8)));
  const span = original.map(() => (soft ? (Math.random() < 0.4 ? 2 : 0) : 3 + Math.floor(Math.random() * 3)));
  let frame = 0;
  const id = setInterval(() => {
    w.textContent = original
      .map((ch, i) => (/[\p{L}\p{N}]/u.test(ch) && frame >= start[i] && frame < start[i] + span[i] ? randomOne(ch) : ch))
      .join("");
    if (++frame >= FRAMES) {
      clearInterval(id);
      w.textContent = w.dataset.o;
      w.classList.add("done");
    }
  }, 35);
}

if (!reduce) {
  document.querySelectorAll(".block").forEach(encrypt);

  // Revelar con el teclado (tab entre links)
  document.addEventListener("focusin", (e) => {
    e.target.querySelectorAll?.(".w").forEach(reveal);
  });

  // Se arregla por líneas al entrar en pantalla mientras haces scroll
  const io = new IntersectionObserver((entries) => {
    entries.filter((e) => e.isIntersecting).forEach((e, i) => {
      io.unobserve(e.target);
      setTimeout(() => reveal(e.target), 200 + i * 20);
    });
  });
  words.forEach((w) => io.observe(w));

  // Al llegar al final de la página se arregla lo que quede
  const atBottom = () => {
    if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) {
      words.forEach(reveal);
      removeEventListener("scroll", atBottom);
    }
  };
  addEventListener("scroll", atBottom, { passive: true });
  atBottom();
}

// ---------- Views (start / mountain), with a big glitch between them ----------
// The name stays on top and everything below changes. The current view lives in
// root.dataset.view and is mirrored in the URL (#map), so the back button and shared
// links work.

// Varias franjas horizontales a la vez, como un clip-path (un solo polígono en zigzag)
function bands(strength) {
  const n = 2 + Math.floor(strength * 6);
  const ys = Array.from({ length: n }, () => {
    const y = rnd(0, 96);
    return [y, Math.min(100, y + rnd(2, 6 + strength * 16))];
  }).sort((a, b) => a[0] - b[0]);
  const pts = ys.flatMap(([a, b]) => [`0% ${a}%`, `100% ${a}%`, `100% ${b}%`, `0% ${b}%`]);
  return `polygon(${pts.join(", ")})`;
}

// Dos copias de la página (una morada, otra dorada) encima de la real
function createGlitchRig() {
  const page = document.querySelector(".page");
  const wrap = document.createElement("div");
  wrap.className = "bigglitch";
  wrap.setAttribute("aria-hidden", "true");
  wrap.inert = true;
  const layers = ["purple", "gold"].map((tint) => {
    const layer = document.createElement("div");
    layer.className = `bg-layer bg-${tint}`;
    const copy = page.cloneNode(true);
    copy.querySelectorAll("[id]").forEach((n) => n.removeAttribute("id"));
    copy.style.transform = `translateY(${-scrollY}px)`;
    layer.append(copy);
    wrap.append(layer);
    return { layer, copy };
  });
  const noise = document.createElement("div");
  noise.className = "bg-noise";
  wrap.append(noise);
  document.body.append(wrap);

  return {
    resetScroll() {
      layers.forEach(({ copy }) => (copy.style.transform = "translateY(0)"));
    },
    flash(on) {
      wrap.style.background = on ? "rgba(168, 85, 247, .4)" : "";
    },
    step(strength) {
      layers.forEach(({ layer }, i) => {
        const dir = i ? 1 : -1;
        layer.style.transform = `translateX(${(dir * (6 + strength * 90) * rnd(0.35, 1)).toFixed(1)}px)`;
        layer.style.clipPath = bands(strength);
      });
      // La página real también se desgarra y tiembla
      page.style.transform =
        `translate(${(rnd(-1, 1) * strength * 16).toFixed(1)}px, ${(rnd(-1, 1) * strength * 4).toFixed(1)}px) ` +
        `skewX(${(rnd(-1, 1) * strength * 7).toFixed(1)}deg)`;
      page.style.clipPath = strength > 0.55 && Math.random() < 0.75 ? bands(strength) : "";
      wrap.style.setProperty("--scan", (strength * 0.9).toFixed(2));
      noise.replaceChildren(
        ...Array.from({ length: Math.floor(strength * 9) }, () => {
          const b = document.createElement("i");
          b.style.cssText =
            `left:${rnd(0, 90)}%;top:${rnd(0, 98)}%;width:${rnd(6, 45)}%;height:${rnd(0.4, 5)}%;` +
            `background:${pick(["#a855f7", "#f5c542", "#ededed"])};opacity:${rnd(0.35, 0.9)}`;
          return b;
        })
      );
    },
    destroy() {
      wrap.remove();
      page.style.transform = "";
      page.style.clipPath = "";
    },
  };
}

// La intensidad sube hasta el medio (ahí se cambia la vista) y baja de nuevo
function bigGlitch(onMid) {
  return new Promise((resolve) => {
    if (document.hidden) { onMid(); resolve(); return; }
    const rig = createGlitchRig();
    const TOTAL = 1100, MID = 480, STEP = 55;
    const start = performance.now();
    let swapped = false;
    const tick = () => {
      const t = performance.now() - start;
      if (!swapped && t >= MID) {
        swapped = true;
        rig.resetScroll();
        onMid();
        rig.flash(true);
        setTimeout(() => rig.flash(false), 60);
      }
      if (t >= TOTAL) { rig.destroy(); resolve(); return; }
      const k = t < MID ? t / MID : 1 - (t - MID) / (TOTAL - MID);
      rig.step(Math.pow(Math.max(0, Math.min(1, k)), 0.85));
      setTimeout(tick, STEP);
    };
    tick();
  });
}

const HASH_OF = { start: "", mountain: "#map", home: "#about" };
// The landing page is the bare start view; #map opens the mountain. Old #journey links
// (the former list page) open the mountain too, and old #about links land on the start view
const viewFromHash = () => (["#map", "#journey"].includes(location.hash) ? "mountain" : "start");
let switching = false;

function setView(name) {
  root.dataset.view = name;
  window.scrollTo(0, 0);
  const h = document.querySelector(`.view[data-view="${name}"] h2`);
  if (h) { h.setAttribute("tabindex", "-1"); h.focus({ preventScroll: true }); }
}

// La vista nueva llega revuelta y se decodifica, como continuación del glitch
function redecode(name) {
  const ws = [...document.querySelectorAll(`.view[data-view="${name}"] .w`)];
  ws.forEach((w) => {
    delete w.dataset.done;
    w.classList.remove("done");
    w.textContent = w.dataset.o;
  });
  ws.forEach((w, i) => setTimeout(() => reveal(w), 250 + i * 6));
}

function goTo(name, { push = true } = {}) {
  if (name === root.dataset.view || switching) return;
  switching = true;
  if (push) history.pushState(null, "", HASH_OF[name] || location.pathname + location.search);
  const swap = () => { setView(name); redecode(name); };
  const done = () => {
    switching = false;
    // Si pulsaron "atrás" en pleno glitch, ponerse al día
    if (viewFromHash() !== root.dataset.view) goTo(viewFromHash(), { push: false });
  };
  if (reduce) { swap(); done(); return; }
  bigGlitch(swap).then(done);
}

root.dataset.view = viewFromHash();
document.querySelectorAll("a[data-nav]:not(.mini-mtn)").forEach(addLinkGlitch);
document.addEventListener("click", (e) => {
  const a = e.target.closest("a[data-nav]");
  if (!a) return;
  e.preventDefault();
  goTo(a.dataset.nav);
});
addEventListener("popstate", () => goTo(viewFromHash(), { push: false }));

// ---------- Hackathon intro ----------
// A five-second clip redrawn as ASCII over the landing, which then takes over through the
// same big glitch that joins the views.
(function winIntro() {
  const intro = document.getElementById("winIntro");
  if (!intro) return;
  if (root.dataset.intro !== "on") { intro.remove(); return; }
  // The clip ships as one sheet of gray frames, not as a video: phones are free to show a
  // <video> in their own player or refuse to play it, and either one loses the ASCII
  const sheet = new Image();
  // Phones get their own sheet, already cropped to a portrait around the team: they only ever
  // show a narrow slice of the frame, so a shared sheet would spend most of its pixels on the
  // part they crop away and leave the slice itself too coarse
  const PHONE = matchMedia("(max-width: 640px)").matches;
  const SHEET = PHONE
    ? { cols: 12, count: 108, w: 288, h: 360, fps: 20, src: "assets/hackathon/win-frames-phone.jpg?v=3" }
    : { cols: 9, count: 108, w: 480, h: 270, fps: 20, src: "assets/hackathon/win-frames-desktop.jpg" };
  const DURATION = SHEET.count / SHEET.fps;
  // Never attached to the page: removing the intro would pause it and cut off its fade-out
  const audio = new Audio();
  const soundBtn = intro.querySelector(".win-sound");
  const canvas = intro.querySelector("canvas");
  const ctx = canvas.getContext("2d");
  // One pixel per character: the browser's downscale does the averaging
  const sample = document.createElement("canvas");
  const sampleCtx = sample.getContext("2d", { willReadFrequently: true });
  const RAMP = " .:-=+*#%@";
  const FPS = 20;
  // The sheet's gray favors blue over red: the orange wood wall has almost no blue, so it
  // falls back and leaves the people and the check
  // On phones the check paper is the brightest thing in frame and clipped to pure white, which
  // hid its printing; a higher white point keeps the paper just short of the top of the ramp
  const BLACK = 0.1, WHITE = PHONE ? 1.02 : 0.98;
  // Strokes thinner than a character average out to the paper around them. Pushing each cell
  // away from its neighbours brings them back, so the amount on the check can be read.
  const SHARPEN = PHONE ? 3.2 : 2.4;
  // Phones would crop a full-height frame down to a sliver, so there the clip is a centered
  // band no narrower than this ratio, which is what the prize check needs to fit
  const MIN_RATIO = 0.8;
  // The glitch's purple and gold, by brightness, as [up to, color]. Gold is kept for the
  // brightest tones so that it lands on the prize check
  const TONES = [[0.62, "--purple"], [1, "--gold"]];
  const PHONE_TOP = 56, PHONE_CAPTION = 130;
  // Where the team stands in each shot, as [until second, fraction of the width]; narrow
  // screens only see part of the frame and follow it
  const FOCUS = [[1.6, 0.45], [2.8, 0.35], [Infinity, 0.46]];
  // The sheet downloads while the gate waits. If it is still missing this long after the
  // press, the visitor goes straight in
  const LOAD_LIMIT = 4000;
  // The big glitch swaps the page 480ms in, so it starts that much before the clip ends
  const GLITCH_LEAD = 0.5;
  let size = 0, cellW = 0, cols = 0, rows = 0, top = 0, began = 0;
  // What draw() reads from; desktop swaps in a decoded copy
  let frames = sheet, steady = null;
  let frame = 0, last = 0, entered = false, playing = false, over = false, timer = 0;

  function resize() {
    const { width, height } = canvas.getBoundingClientRect();
    if (!width || !height) return;
    // Phones are 3x and the characters are small: capped at 2x they look soft
    // Wide monitors are capped too: every pixel of the clip is written by hand on desktop
    const dpr = PHONE ? Math.min(devicePixelRatio || 1, 3)
      : Math.min(devicePixelRatio || 1, 2, Math.max(1, 3200 / width));
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // The sign is mostly curves, so it gets finer characters than the clip
    // On desktop the clip gets about as many columns as the sheet has pixels, which is all the
    // detail there is; 1x screens need bigger characters or they turn into smudges
    size = width <= 640 ? 4 : !playing ? 6 : Math.max(dpr < 1.5 ? 7 : 5, width / 290);
    // Resizing a canvas resets its context, so the font is set again here
    ctx.font = `${size}px ${getComputedStyle(document.body).fontFamily}`;
    ctx.textBaseline = "top";
    ctx.fillStyle = getComputedStyle(root).getPropertyValue("--fg").trim();
    cellW = ctx.measureText("@").width;
    const stamped = playing && !PHONE;
    if (stamped) {
      // Whole device pixels per cell, so every character lands equally sharp
      size = Math.round(size * dpr) / dpr;
      cellW = Math.round(size * 0.6 * dpr) / dpr;
    }
    const phone = width <= 640;
    // Phones keep the clip high, right under the buttons, with room for the caption below it
    const band = !playing ? height
      : phone ? Math.min(height - PHONE_TOP - PHONE_CAPTION, width / MIN_RATIO)
      : Math.min(height, width / MIN_RATIO);
    top = !playing ? 0 : phone ? PHONE_TOP : (height - band) / 2;
    intro.style.setProperty("--band-end", `${top + band}px`);
    cols = sample.width = Math.ceil(width / cellW);
    rows = sample.height = Math.ceil(band / size);
    if (!playing) shapeInfinity(width, height);
    if (stamped) makeStamps(dpr);
  }

  // ---- Desktop clip: characters stamped from ready-made pixels ----
  // Drawing this many small characters as text takes longer than a screen refresh and the
  // clip stutters, so each character is drawn once per color and then copied
  let stamps = null;
  function makeStamps(dpr) {
    const w = Math.round(cellW * dpr), h = Math.round(size * dpr);
    const atlas = document.createElement("canvas");
    atlas.width = w;
    atlas.height = h * RAMP.length * TONES.length;
    const pen = atlas.getContext("2d", { willReadFrequently: true });
    const face = getComputedStyle(document.body).fontFamily;
    pen.font = `600 100px ${face}`;
    // As large as the cell allows without cutting the sides off
    pen.font = `600 ${Math.min(h, (w / pen.measureText("@").width) * 100)}px ${face}`;
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    const css = getComputedStyle(root);
    TONES.forEach(([, token], t) => {
      pen.fillStyle = css.getPropertyValue(token).trim();
      [...RAMP].forEach((ch, n) => {
        const y = (t * RAMP.length + n) * h;
        // Clipped to its own cell, or a tall character would leak into the next stamp
        pen.save();
        pen.beginPath();
        pen.rect(0, y, w, h);
        pen.clip();
        pen.fillText(ch, w / 2, y + h / 2);
        pen.restore();
      });
    });
    const image = ctx.createImageData(cols * w, rows * h);
    stamps = {
      w, h, image,
      from: new Uint32Array(pen.getImageData(0, 0, w, atlas.height).data.buffer),
      to: new Uint32Array(image.data.buffer),
      shown: new Uint8Array(cols * rows),
      y: Math.round(top * dpr),
    };
  }

  function stamp(i, which) {
    const { w, h, from, to, shown } = stamps;
    if (shown[i] === which) return;
    shown[i] = which;
    const stride = cols * w;
    let a = which * w * h, b = Math.floor(i / cols) * h * stride + (i % cols) * w;
    for (let y = 0; y < h; y++, b += stride - w) {
      for (let x = 0; x < w; x++) to[b++] = from[a++];
    }
  }

  // ---- Gate: an infinity sign in the same characters as the clip ----
  const TUBE = 0.13;
  // Steps of the blend from purple to gold; one fillText per step and row, so few of them
  const BLEND = 7;
  let dist = null, along = null, reach = 0;

  // Distance from every cell to the curve, and how far along it the nearest point is. Only a
  // resize changes them, so each frame just shades
  function shapeInfinity(width, height) {
    reach = Math.min(width * 0.36, height * 0.5, 190);
    const N = 160;
    const px = new Float32Array(N), py = new Float32Array(N);
    for (let k = 0; k < N; k++) {
      const t = (k / N) * 2 * Math.PI, d = 1 + Math.sin(t) ** 2;
      px[k] = width / 2 + (reach * Math.cos(t)) / d;
      py[k] = height / 2 + (reach * 1.25 * Math.sin(t) * Math.cos(t)) / d;
    }
    dist = new Float32Array(cols * rows);
    along = new Float32Array(cols * rows);
    for (let i = 0; i < dist.length; i++) {
      const x = ((i % cols) + 0.5) * cellW, y = (Math.floor(i / cols) + 0.5) * size;
      let best = Infinity, at = 0, over = Infinity, overAt = 0;
      for (let k = 0; k < N; k++) {
        const d = (px[k] - x) ** 2 + (py[k] - y) ** 2;
        if (d < best) { best = d; at = k; }
        if (k > N / 8 && k < (N * 3) / 8 && d < over) { over = d; overAt = k; }
      }
      // One strand passes over the other: around it, its distance wins even where the other is
      // nearer, which leaves a thin dark gap and reads as a woven ribbon. Only the strand
      // underneath gives way, or the ribbon would also be cut where the upper one ends
      if (at > (N * 5) / 8 && at < (N * 7) / 8 && Math.sqrt(over) < reach * TUBE * 1.4) { best = over; at = overAt; }
      dist[i] = Math.sqrt(best);
      along[i] = at / N;
    }
  }

  // The name sits small and dim behind the sign, one word seen through each loop. It is set in
  // the page's terminal face because letters built out of cells are unreadable at this size
  function drawName(tube) {
    const px = Math.round(reach * 0.17), step = px * 0.5;
    const midX = (cols * cellW) / 2, midY = canvas.getBoundingClientRect().height / 2;
    ctx.save();
    ctx.font = `${px}px VT323, monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.globalAlpha = 0.55;
    // Letter by letter: canvas letter spacing is missing in older Safari
    [["ARAMIS", -0.56], ["BERTON", 0.56]].forEach(([word, at]) => {
      [...word].forEach((ch, n) => ctx.fillText(ch, midX + at * reach + (n - 2.5) * step, midY));
    });
    ctx.restore();
    // Whatever the sign passes over is erased, so the sign stays in front
    for (let i = 0; i < dist.length; i++) {
      if (dist[i] < tube * 1.3) ctx.clearRect((i % cols) * cellW, Math.floor(i / cols) * size, cellW, size);
    }
  }

  // A purple ribbon with a single slow gold light along it: enough to look alive and pressable, and nothing else
  function drawGate(time) {
    if (!dist) return;
    // The ribbon slowly swells and relaxes, as if breathing: a quiet sign that it can be pressed
    const tube = reach * TUBE * (1 + 0.08 * Math.sin(time * 1.8));
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawName(tube);
    const css = getComputedStyle(root);
    const rgb = ["--purple", "--gold"].map((token) =>
      [1, 3, 5].map((at) => parseInt(css.getPropertyValue(token).trim().slice(at, at + 2), 16)));
    const inks = Array.from({ length: BLEND }, (_, n) =>
      `rgb(${rgb[0].map((c, at) => Math.round(c + ((rgb[1][at] - c) * n) / (BLEND - 1))).join(" ")})`);
    ctx.save();
    for (let y = 0; y < rows; y++) {
      const lines = inks.map(() => "");
      for (let x = 0; x < cols; x++) {
        const i = y * cols + x, d = dist[i];
        let ch = " ", ink = 0;
        if (d < tube) {
          const glow = ((1 + Math.cos(2 * Math.PI * (along[i] - time * 0.2))) / 2) ** 2;
          ch = RAMP[Math.round(Math.sqrt(1 - (d / tube) ** 2) * (0.6 + 0.4 * glow) * (RAMP.length - 1))];
          ink = Math.round(glow * (BLEND - 1));
        }
        for (let n = 0; n < BLEND; n++) lines[n] += n === ink ? ch : " ";
      }
      lines.forEach((line, n) => {
        if (!line.trim()) return;
        ctx.fillStyle = inks[n];
        ctx.fillText(line, 0, y * size);
      });
    }
    ctx.restore();
  }

  function draw(time) {
    if (!cols) return;
    // Same crop as object-fit: cover, measured in page pixels because characters are not square
    const vw = SHEET.w, vh = SHEET.h;
    const ratio = (cols * cellW) / (rows * size);
    const sw = Math.min(vw, vh * ratio), sh = Math.min(vh, vw / ratio);
    const n = Math.min(SHEET.count - 1, Math.floor(time * SHEET.fps));
    const focus = FOCUS.find(([until]) => time < until)[1];
    const sx = Math.min(vw - sw, Math.max(0, vw * focus - sw / 2));
    sampleCtx.drawImage(frames, (n % SHEET.cols) * vw + sx, Math.floor(n / SHEET.cols) * vh + (vh - sh) / 2, sw, sh, 0, 0, cols, rows);
    const { data } = sampleCtx.getImageData(0, 0, cols, rows);
    // Dense characters are dark on the light theme, so the ramp flips to avoid a negative image
    const invert = currentTheme() === "light";
    const lum = new Float32Array(cols * rows);
    for (let i = 0; i < lum.length; i++) {
      lum[i] = data[i * 4] / 255;
    }
    if (!PHONE) {
      // Video noise makes still areas flicker between two characters; small changes are eased
      // in, while real movement and cuts pass untouched
      if (steady?.length === lum.length) {
        for (let i = 0; i < lum.length; i++) {
          if (Math.abs(lum[i] - steady[i]) < 0.05) lum[i] = steady[i] + (lum[i] - steady[i]) * 0.3;
        }
      }
      steady = lum;
    }
    if (!stamps) ctx.clearRect(0, 0, canvas.width, canvas.height);
    const css = getComputedStyle(root);
    const inks = TONES.map(([, token]) => css.getPropertyValue(token).trim());
    for (let y = 0; y < rows; y++) {
      const up = y ? -cols : 0, down = y < rows - 1 ? cols : 0;
      // The band dissolves into the page instead of ending in a hard line
      const edge = top > size ? Math.min(1, (Math.min(y, rows - 1 - y) + 1) / 12) : 1;
      const lines = TONES.map(() => "");
      for (let x = 0; x < cols; x++) {
        const i = y * cols + x;
        const around = (lum[i + up] + lum[i + down] + lum[x ? i - 1 : i] + lum[x < cols - 1 ? i + 1 : i]) / 4;
        const sharp = lum[i] + (lum[i] - around) * SHARPEN;
        const light = Math.min(1, Math.max(0, (sharp - BLACK) / (WHITE - BLACK)));
        // Small characters cover less of their cell, so the midtones, mostly faces, are lifted
        const lifted = PHONE ? light : light ** 0.65;
        const level = Math.round((invert ? 1 - lifted : lifted) * edge * (RAMP.length - 1));
        const tone = TONES.findIndex(([until]) => light <= until);
        if (stamps) { stamp(i, tone * RAMP.length + level); continue; }
        const ch = RAMP[level];
        for (let t = 0; t < lines.length; t++) lines[t] += t === tone ? ch : " ";
      }
      // One pass per color: a full line of text is far cheaper to draw than loose characters
      lines.forEach((line, t) => {
        if (!line.trim()) return;
        ctx.fillStyle = inks[t];
        ctx.fillText(line, 0, top + y * size);
      });
    }
    if (stamps) ctx.putImageData(stamps.image, 0, stamps.y);
  }

  function loop(now) {
    frame = requestAnimationFrame(loop);
    if (!playing) {
      if (now - last >= 1000 / FPS) { last = now; drawGate(now / 1000); }
      return;
    }
    const time = Math.max(0, (now - began) / 1000);
    if (now - last >= 1000 / FPS) { last = now; draw(time); }
    if (time >= DURATION - GLITCH_LEAD) leave();
  }

  function remove() {
    cancelAnimationFrame(frame);
    intro.remove();
    delete root.dataset.intro;
  }

  // iOS ignores volume set from a script; there the music simply stops at the end of the fade
  function fadeSound() {
    const from = performance.now();
    const step = setInterval(() => {
      const left = 1 - (performance.now() - from) / 400;
      if (left > 0) { audio.volume = left; return; }
      clearInterval(step);
      audio.pause();
    }, 40);
  }

  // At the natural end the file's own fade-out carries the music over the glitch; only a
  // skip has to cut it short
  function leave({ glitch = true, skipped = false } = {}) {
    if (over) return;
    over = true;
    try { sessionStorage.setItem("introSeen", "1"); } catch (e) {}
    if (skipped || !glitch) fadeSound();
    clearTimeout(timer);
    removeEventListener("keydown", onKey);
    removeEventListener("resize", resize);
    if (!glitch) { remove(); return; }
    // Same lock and catch-up as goTo(): the back button may be pressed during the glitch
    switching = true;
    bigGlitch(() => { remove(); redecode(root.dataset.view); }).then(() => {
      switching = false;
      if (viewFromHash() !== root.dataset.view) goTo(viewFromHash(), { push: false });
    });
  }

  // Browsers only allow sound after a click or a key. The gate asks for one, so the clip and
  // the song always start together; play() has to stay inside that event.
  async function enter() {
    if (entered || over) return;
    entered = true;
    timer = setTimeout(() => leave({ glitch: false }), LOAD_LIMIT);
    audio.play().catch(() => {});
    try {
      await sheet.decode();
      // Browsers may drop a decoded image and decode it again mid-clip, which shows as a
      // freeze on a sheet this large; a bitmap stays decoded
      if (!PHONE) frames = await createImageBitmap(sheet);
    } catch {
      leave({ glitch: false });
      return;
    }
    if (over) return;
    clearTimeout(timer);
    // The song may have been playing while the sheet finished loading
    if (audio.currentTime > 0.15) audio.currentTime = 0;
    began = performance.now();
    playing = true;
    intro.classList.add("playing");
    resize();
  }

  // Modifiers are left alone so that shortcuts such as reload or copy do not start the clip,
  // and so are the keys that reach and press the buttons
  function onKey(e) {
    if (e.metaKey || e.ctrlKey || e.altKey || e.key === "Shift" || e.key === "Tab") return;
    if (["Enter", " "].includes(e.key) && intro.contains(document.activeElement)) return;
    e.preventDefault();
    if (e.key === "Escape") leave({ skipped: true });
    else enter();
  }

  addEventListener("keydown", onKey);
  intro.addEventListener("click", enter);
  intro.querySelector(".win-skip").addEventListener("click", (e) => {
    e.stopPropagation();
    leave({ skipped: true });
  });
  soundBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    audio.muted = !audio.muted;
    soundBtn.textContent = audio.muted ? "♪ Sound on" : "♪ Sound off";
  });
  sheet.addEventListener("error", () => leave({ glitch: false }));
  // A missing song leaves the intro silent instead of offering a button that does nothing
  audio.addEventListener("error", () => soundBtn.remove());
  // Both download while the gate waits, so the clip starts the moment it is pressed
  audio.preload = "auto";
  // Phones squeeze the sheet hard and need the clean average; on desktop it only softens
  if (PHONE) sampleCtx.imageSmoothingQuality = "high";
  sheet.src = SHEET.src;
  resize();
  addEventListener("resize", resize);
  // Cell widths measured before the web font arrives would leave the columns misaligned
  document.fonts.ready.then(() => { if (!over) resize(); });
  frame = requestAnimationFrame(loop);
  audio.src = "assets/hackathon/intro.m4a";
})();

// ---------- Mountain cover ----------
// An ASCII Everest drawn from a seeded skyline; every point on the route opens one
// entry of the journey, oldest at the base and the current role partway up, short of the summit.
(function mountain() {
  const fig = document.getElementById("mtn");
  const panel = document.getElementById("mtnPanel");
  if (!fig || !panel) return;
  const art = fig.querySelector(".mtn-art");
  const list = fig.querySelector(".mtn-pts");
  const body = document.getElementById("mtnBody");
  const pathEl = document.getElementById("mtnPath");
  const closeBtn = document.getElementById("mtnClose");
  // Two framings of the same terrain: the whole range on wide screens, and a taller
  // close-up of the main peak on phones so the characters stay readable.
  const VIEWS = {
    // Full-bleed: 200 columns keep the glyph size of the old 140 over a 2000px-wide cover
    // ROWS and DROP both add to the row offset: together they leave a few rows of sky above the summit, which was cut flat at row 0 before
    wide: { COLS: 200, ROWS: 67, X0: -1.5, W: 6, RISE: 68, DROP: 11.4, K: 1.38, SNOW: 0.46, HORIZON: 0.66 },
  };
  // Phones use the same terrain as desktop; CSS crops it around the route and the summit
  // (see .mtn-stage), so the mountain keeps its shape instead of becoming a close-up
  VIEWS.narrow = VIEWS.wide;
  let COLS, ROWS, renderArt = () => {}, buttons = [];

  // The GitHub graph is drawn as a plaque in the mountain's foot on wide screens: same grid,
  // same characters, no CSS box. contributions() hands its data over through this hook.
  let contrib = null;
  const inFoot = matchMedia("(min-width: 1100px)");
  // Transparent link laid over the plaque: the art itself is plain characters
  const footLink = document.createElement("a");
  footLink.className = "foot-link";
  footLink.target = "_blank";
  footLink.rel = "noopener";
  footLink.hidden = true;
  // Invisible copy of the name over its place in the plaque's top edge: only its glitch
  // layers show, so the link flickers gold and purple on hover like the other links
  const footName = document.createElement("span");
  footName.className = "foot-name";
  footLink.append(footName);
  fig.append(footLink);
  const runNameGlitch = addLinkGlitch(footName);
  if (runNameGlitch) {
    footLink.addEventListener("mouseenter", runNameGlitch);
    footLink.addEventListener("focus", runNameGlitch);
  }
  window.__setContrib = (data) => { contrib = data; renderArt(); };
  inFoot.addEventListener("change", () => renderArt());

  // The journey entries from base camp up to where the climb stands today.
  // `at` is a hand-placed [column, row] on the art grid: the climb stops on the second peak,
  // far below the summit, to show how much is still ahead (the seeded terrain never moves).
  // `via` bends the trail between a point and the next one without adding a marker.
  // `phone` replaces both on narrow screens: the columns are much tighter there, so the
  // climb starts at the bottom, in front of the mountain, and zigzags up to the same peak.
  const POINTS = [
    { id: "fortnite", year: "2018", at: [8, 49], phone: [70, 62] },
    { id: "games", year: "2023", at: [13, 44], phone: [46, 58], via: [[17, 42]] },
    { id: "water", year: "2024", at: [20, 39], phone: [22, 53], via: [[23, 40]] },
    { id: "imp", year: "2025", at: [27, 42], phone: [40, 48] },
    { id: "crm", year: "2026", at: [34, 37], phone: [64, 44] },
    { id: "alfi", year: "2026", repeat: true, at: [40, 36], phone: [46, 39] },
    { id: "j3", year: "2026", repeat: true, at: [45, 33], phone: [26, 35] },
    { id: "j1", year: "2026", repeat: true, at: [50, 29], phone: [40, 29], via: [[51, 26]] },
    { id: "dropout", year: null, at: [53, 23], phone: [53, 23] },
  ];
  POINTS.forEach((p) => (p.li = document.querySelector(`li[data-point="${p.id}"]`)));

  // Seeded so the mountain looks the same on every visit
  let seed = 7;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const table = Array.from({ length: 256 }, rand);
  // Fixed shuffle of 0..255. It used to be Array.sort(() => rand() - 0.5), but a random
  // comparator gives a different order in every JS engine (even between V8 versions), so
  // Safari drew another mountain than Chrome. A literal table makes the terrain identical
  // everywhere; these values are what Chrome produced for the old code.
  const perm = [
    156, 126, 48, 55, 79, 76, 75, 73, 95, 40, 0, 6, 20, 67, 41, 1, 127, 84, 103, 19, 2, 36, 107, 78, 24, 5, 27, 94, 46, 189, 142, 113,
    16, 223, 196, 222, 49, 195, 112, 114, 108, 137, 96, 194, 63, 61, 17, 47, 39, 3, 77, 199, 50, 193, 34, 42, 209, 10, 60, 132, 211, 213, 23, 143,
    200, 197, 180, 188, 30, 81, 172, 33, 15, 111, 66, 116, 192, 215, 219, 9, 221, 210, 69, 181, 65, 21, 218, 203, 22, 207, 206, 153, 59, 101, 53, 51,
    147, 217, 125, 198, 4, 149, 208, 97, 177, 89, 205, 102, 106, 68, 32, 220, 170, 128, 202, 52, 7, 187, 216, 100, 71, 212, 160, 83, 152, 214, 13, 139,
    204, 120, 161, 166, 64, 151, 201, 183, 169, 18, 105, 157, 29, 91, 104, 235, 38, 133, 144, 176, 253, 245, 70, 158, 251, 54, 134, 138, 168, 86, 186, 224,
    99, 12, 225, 72, 146, 115, 26, 255, 244, 58, 35, 43, 242, 92, 28, 249, 175, 8, 229, 226, 117, 135, 184, 241, 227, 11, 236, 162, 87, 93, 163, 190,
    252, 232, 74, 136, 231, 56, 85, 247, 230, 130, 167, 131, 123, 240, 164, 248, 228, 185, 14, 25, 37, 179, 44, 234, 45, 238, 62, 57, 98, 165, 246, 90,
    80, 237, 141, 171, 118, 182, 243, 178, 82, 109, 250, 122, 173, 174, 254, 239, 121, 191, 110, 119, 129, 124, 233, 140, 150, 145, 148, 155, 88, 31, 159, 154,
  ];
  const smooth = (t) => t * t * (3 - 2 * t);
  const lattice = (i, j) => table[(perm[i & 255] + j) & 255];
  const noise = (x, y) => {
    const i = Math.floor(x), j = Math.floor(y), fx = smooth(x - i), fy = smooth(y - j);
    const a = lattice(i, j), b = lattice(i + 1, j), c = lattice(i, j + 1), d = lattice(i + 1, j + 1);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  };
  // Ridged noise has sharp crests, which is what eroded rock looks like
  const ridged = (x, y) => {
    let sum = 0, amp = 0.5, f = 1;
    for (let o = 0; o < 5; o++) {
      const n = 1 - Math.abs(2 * noise(x * f + o * 13.7, y * f + o * 7.3) - 1);
      sum += n * n * amp;
      amp *= 0.5;
      f *= 2.1;
    }
    return sum;
  };

  // The terrain is a real heightfield: flat-faced pyramids (so faces catch the light
  // like Everest's) roughened with ridged noise.
  // [x, depth, height, radius, faces, rotation, falloff (optional; above 1 is concave)]
  const PEAKS = [
    [1.72, 1.25, 1.0, 0.98, 4, 1.05],
    [1.0, 0.9, 0.58, 0.62, 3, 0.0],
    [2.5, 1.05, 0.68, 0.66, 4, 1.1],
    [0.28, 1.5, 0.5, 0.6, 3, 0.9],
    [3.0, 1.6, 0.44, 0.55, 3, 0.1],
    [0.5, 0.3, 0.2, 0.42, 3, 0.4],
    [2.3, 0.26, 0.2, 0.45, 3, 1.3],
    [1.45, 0.42, 0.14, 0.4, 3, 2.0],
  ];
  // The full-bleed desktop framing is one colossal mountain, not a range: the main peak
  // rises from a vast massif whose flanks run off both edges. The massif falls off
  // concavely, like a real mountain: steep near the top and gentle toward the valleys.
  const WIDE_PEAKS = [
    [1.72, 1.25, 1.0, 0.98, 4, 1.05],
    [1.72, 1.2, 0.62, 5.4, 4, 1.05, 1.6],
    // A shoulder on the left flank that ends in a clear point above the trailhead
    [0.15, 1.15, 0.47, 1.1, 3, 0.3],
  ];
  let peaks = PEAKS;
  const height = (x, y) => {
    // Two octaves of warp so ridgelines wander instead of running ruler-straight
    const wx = x + (noise(x * 1.7 + 40, y * 1.7) - 0.5) * 0.3 + (noise(x * 4.3 + 11, y * 4.3 + 60) - 0.5) * 0.1;
    const wy = y + (noise(x * 1.7, y * 1.7 + 90) - 0.5) * 0.3 + (noise(x * 4.3 + 70, y * 4.3 + 23) - 0.5) * 0.1;
    let h = 0;
    for (const [cx, cy, ph, r, faces, rot, fall = 1.12] of peaks) {
      const dx = wx - cx, dy = wy - cy;
      let d = 0;
      for (let k = 0; k < faces; k++) {
        const a = rot + (k * 2 * Math.PI) / faces;
        d = Math.max(d, (dx * Math.cos(a) + dy * Math.sin(a)) / (r * (0.8 + 0.4 * table[(k * 37 + faces * 11) & 255])));
      }
      h = Math.max(h, ph * Math.pow(Math.max(0, 1 - d), fall));
    }
    // Broad ridged swells carve spurs and hollows into the flanks, so the outline is
    // irregular like eroded terrain rather than a clean geometric cone
    h *= 0.8 + 0.45 * ridged(x * 0.9 + 31, y * 0.9 + 17);
    return h + ridged(x * 2.4, y * 2.4) * (0.12 + 0.24 * h);
  };

  // Everything that depends on the framing: projection, shading, route and markers
  function build(view) {
    ({ COLS, ROWS } = view);
    peaks = view === VIEWS.wide ? WIDE_PEAKS : PEAKS;
    // Side view: walk each column from the camera into the distance and keep what is
    // not hidden behind nearer terrain.
    const { X0, W, RISE, DROP } = view;
    // K stretches the whole projection vertically so the peak towers over the route
    // The walk starts in front of the scene (negative depth) so the bottom rows show real
    // foreground slopes instead of a flat cut through the terrain.
    const NEAR = -1, D = 2, STEPS = 480, TILT = 2.2 * view.K;
    const hit = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
    for (let cx = 0; cx < COLS; cx++) {
      const x = X0 + ((cx + 0.5) / COLS) * W;
      let minRow = ROWS, py = NEAR;
      for (let s = 0; s <= STEPS; s++) {
        const y = NEAR + (s / STEPS) * (D - NEAR);
        const h = height(x, y);
        const r = Math.round(ROWS + DROP - h * RISE - y * TILT);
        if (r < minRow) {
          // One step can uncover several rows on a steep face. Each row gets its own
          // point along the slope; reusing one sample painted vertical streaks.
          for (let k = Math.max(0, r); k < minRow; k++) {
            const yi = py + (y - py) * ((minRow - k) / (minRow - r));
            hit[k][cx] = { x, y: yi, h: height(x, yi) };
          }
          minRow = r;
        }
        py = y;
      }
    }

    // Low sun from the left: brightness per cell from the surface normal, a cast shadow,
    // snow above the snow line (bare rock where it is too steep) and haze with distance.
    const SUN = (() => { const v = [-0.72, -0.32, 0.5], m = Math.hypot(...v); return v.map((c) => c / m); })();
    const shade = (p) => {
      const e = 0.012;
      const hx = (height(p.x + e, p.y) - height(p.x - e, p.y)) / (2 * e);
      const hy = (height(p.x, p.y + e) - height(p.x, p.y - e)) / (2 * e);
      const m = Math.hypot(hx, hy, 1);
      let lit = Math.max(0, (-hx * SUN[0] - hy * SUN[1] + SUN[2]) / m);
      if (lit > 0) {
        for (let t = 0.03; t < 0.9; t += 0.03) {
          if (height(p.x + SUN[0] * t, p.y + SUN[1] * t) > p.h + SUN[2] * t + 0.01) { lit *= 0.25; break; }
        }
      }
      const snow = p.h > view.SNOW + 0.2 * noise(p.x * 3.1, p.y * 3.1) && 1 / m > 0.3 + 0.16 * noise(p.x * 9, p.y * 9);
      // Rock is not one flat tone: strata bands by altitude plus gullies
      const rock = 0.1 + 0.34 * ridged(p.x * 6, p.y * 6) + 0.24 * ridged(p.x * 15 + 3, p.y * 15 + 8) + 0.05 * noise(p.h * 34 + noise(p.x * 3, p.y * 3) * 3, 1.5);
      const fog = Math.max(0, Math.min(1, (p.y - 0.5) / 1.7)) * 0.5;
      // Skylight keeps some relief inside the shadows instead of one flat tone
      const ambient = 0.05 + 0.22 * (1 / m) * (0.5 + noise(p.x * 11, p.y * 11));
      const b = (snow ? 1 : rock) * (ambient + 0.9 * lit) * (1 - fog) + 0.16 * fog;
      return { b, snow, hx, steep: 1 / m < 0.62 };
    };

    const solid = (r, c) => r >= 0 && r < ROWS && c >= 0 && c < COLS && hit[r][c] !== null;
    const cells = hit.map((row, r) =>
      row.map((p, c) => {
        if (!p) return null;
        const s = shade(p);
        const cls = s.snow
          ? s.b > 0.5 ? (p.h > 0.95 ? "glow" : "sn") : "ss"
          : p.y > 1.45 ? "far" : s.b > 0.2 ? (p.h < 0.22 ? "rl rl-lo" : "rl") : "rs";
        // Outline against the sky, and a few strokes along the fall line on steep rock
        let ch = null;
        const skyL = !solid(r, c - 1), skyR = !solid(r, c + 1);
        if (skyL && skyR) ch = "^";
        else if (skyL) ch = "/";
        else if (skyR) ch = "\\";
        else if (!s.snow && s.steep && lattice(c * 7, r * 13) < 0.16) ch = s.hx > 0 ? "/" : "\\";
        return { b: s.b, cls, ch };
      })
    );

    const top = Array.from({ length: COLS }, (_, c) => {
      let r = 0;
      while (r < ROWS && !cells[r][c]) r++;
      return r;
    });
    const summitRow = Math.min(...top);
    const summitCols = top.map((r, c) => (r === summitRow ? c : -1)).filter((c) => c >= 0);
    const summitX = summitCols[summitCols.length >> 1];

    const phone = narrow.matches;
    POINTS.forEach((p) => ([p.x, p.y] = phone ? p.phone : p.at));
    const trail = POINTS.flatMap((p) => (phone ? [p.phone] : [p.at, ...(p.via || [])])).map(([x, y]) => ({ x, y }));
    const last = trail.length - 1;
    const route = new Set();
    for (let i = 0; i < last; i++) {
      const p0 = trail[Math.max(0, i - 1)];
      const p1 = trail[i];
      const p2 = trail[i + 1];
      const p3 = trail[Math.min(last, i + 2)];
      const steps = Math.max(Math.abs(p2.x - p1.x), Math.abs(p2.y - p1.y)) * 2;
      for (let k = 0; k <= steps; k++) {
        const t = k / steps, t2 = t * t, t3 = t2 * t;
        const curve = (a, b, c, d) => 0.5 * (
          2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3
        );
        const x = Math.round(curve(p0.x, p1.x, p2.x, p3.x));
        const y = Math.round(curve(p0.y, p1.y, p2.y, p3.y));
        route.add(y * COLS + x);
      }
    }
    // Spindrift blowing off the summit
    const sky = new Map();
    for (let k = 2; k < 26; k++) {
      const r = summitRow + Math.round(k * 0.07 + (lattice(k, 3) - 0.5) * 1.6);
      const c = summitX + k;
      if (r >= 0 && c < COLS && !solid(r, c) && lattice(k, 9) < 0.85 * (1 - k / 26)) {
        sky.set(r * COLS + c, { ch: "~-.'"[Math.floor(lattice(k, 5) * 4)], cls: "plume" });
      }
    }
    // The dusk sky, drawn with the same characters as the terrain: horizontal strokes packed
    // along the horizon and thinning into scattered dots higher up, tinted from yellow and
    // orange at the horizon through lavender to deep violet. Below the horizon a few dashes
    // stand for the sea. The render only uses it where the mountain has no cell.
    const dusk = new Map();
    {
      const H = Math.round(ROWS * view.HORIZON);
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const n = lattice(c * 7 + 3, r), n2 = lattice(c, r * 5 + 1);
          if (r > H) {
            if (n < 0.1 + 0.2 * Math.min(1, (r - H) / 6)) dusk.set(r * COLS + c, { ch: n2 < 0.5 ? "-" : "~", cls: "sk-sea" });
            continue;
          }
          const d = (H - r) / H; // 0 at the horizon, 1 at the top
          const p = (1 - d) ** 1.1 + 0.08;
          if (n > p) continue;
          const ch = d < 0.04 ? "=" : d < 0.14 ? (n2 < 0.7 ? "-" : "=") : d < 0.4 ? (n2 < 0.6 ? "-" : ".") : n2 < 0.6 ? "." : "'";
          const cls = d < 0.05 ? "sk6" : d < 0.12 ? "sk5" : d < 0.22 ? "sk4" : d < 0.38 ? "sk3" : d < 0.58 ? "sk2" : d < 0.78 ? "sk1" : "sk0";
          dusk.set(r * COLS + c, { ch, cls });
        }
      }
    }
    // Brightness becomes character density, as in an image-to-ASCII filter. On a dark page
    // dense characters read as bright; on a light page it is the other way around.
    const RAMP = " .:-=+*#%@";
    // ASCII only, like the terrain: block glyphs come from a fallback font whose width
    // would push the rest of the row and misalign the route markers
    const GRAPH = [".", ":", "+", "#", "@"];
    function footOverlay() {
      const out = new Map();
      footLink.hidden = true;
      if (!contrib || view !== VIEWS.wide || !inFoot.matches) return out;
      // Low in the foot band, in its right half (the mask fade is pushed down on desktop
      // so the plaque stays readable down to its bottom edge)
      const c0 = Math.round(COLS * 0.68), r0 = Math.round(ROWS * 0.85);
      const weeks = contrib.rows[0].length;
      const put = (x, y, ch, cls) => {
        if (c0 + x >= 0 && c0 + x < COLS) out.set((r0 + y) * COLS + c0 + x, { ch, cls: cls + " cgb" });
      };
      const text = (x, y, str, cls) => [...str].forEach((ch, i) => put(x + i, y, ch, cls));
      // A plaque carved into the rock: the terrain is cleared behind it and an ASCII frame
      // (the mountain's own vocabulary, not a CSS box) sets it apart. One blank column
      // pads each side of the 53 weeks.
      const L = -2, R = weeks + 1, T = -1, B = 7;
      for (let y = T; y <= B; y++) {
        for (let x = L; x <= R; x++) {
          const edgeX = x === L || x === R, edgeY = y === T || y === B;
          put(x, y, edgeX && edgeY ? "+" : edgeY ? "-" : edgeX ? "|" : " ", "cgf");
        }
      }
      // Every day is drawn, quiet ones as faint dots, so the matrix reads as a graph
      contrib.rows.forEach((row, y) => row.forEach((d, x) => d && put(x, y, GRAPH[d.level], "cg" + d.level)));
      // Name on the top edge (the whole plaque links to the profile), total beside it, and
      // the legend on the bottom edge
      text(0, T, ` @${contrib.user} `, "cgt");
      const total = ` ${TEXT.contributions(contrib.total)} `;
      text(weeks - total.length, T, total, "cgm");
      const legend = [" ", ...TEXT.less, " ", ...GRAPH.flatMap((g) => [g, " "]), ...TEXT.more, " "];
      legend.forEach((ch, i) => {
        const gi = GRAPH.indexOf(ch);
        put(weeks - legend.length + i, B, ch, gi >= 0 && i > TEXT.less.length + 1 ? "cg" + gi : "cgm");
      });
      footName.textContent = `@${contrib.user}`;
      footName.dataset.text = footName.textContent;
      footName.style.left = ((1 - L) / (R - L + 1)) * 100 + "%";
      footLink.href = `https://github.com/${contrib.user}`;
      footLink.setAttribute("aria-label", `GitHub @${contrib.user}`);
      Object.assign(footLink.style, {
        left: ((c0 + L) / COLS) * 100 + "%",
        top: ((r0 + T) / ROWS) * 100 + "%",
        width: ((R - L + 1) / COLS) * 100 + "%",
        height: ((B - T + 1) / ROWS) * 100 + "%",
      });
      footLink.hidden = false;
      return out;
    }
    function render() {
      const dark = root.dataset.theme !== "light";
      const foot = footOverlay();
      const rows = [];
      for (let r = 0; r < ROWS; r++) {
        let out = "", cur = null, buf = "";
        for (let c = 0; c < COLS; c++) {
          let ch = " ", cls = "";
          const cell = cells[r][c];
          if (route.has(r * COLS + c)) { ch = "•"; cls = "rt"; }
          else if (foot.has(r * COLS + c)) ({ ch, cls } = foot.get(r * COLS + c));
          else if (cell) {
            const level = Math.max(1, Math.min(9, Math.round(Math.pow(cell.b, 0.75) * 9)));
            ch = cell.ch || RAMP[dark ? level : 10 - level];
            cls = cell.cls;
          } else if (sky.has(r * COLS + c)) ({ ch, cls } = sky.get(r * COLS + c));
          else if (dusk.has(r * COLS + c)) ({ ch, cls } = dusk.get(r * COLS + c));
          if (cls !== cur) {
            if (buf) out += cur ? `<span class="${cur}">${buf}</span>` : buf;
            cur = cls;
            buf = "";
          }
          buf += ch === "<" ? "&lt;" : ch === "&" ? "&amp;" : ch;
        }
        rows.push(out + (buf ? (cur ? `<span class="${cur}">${buf}</span>` : buf) : ""));
      }
      art.innerHTML = rows.join("\n");
    }
    render();
    renderArt = render;

    // Markers laid over the art, positioned in percent of the character grid
    list.replaceChildren();
    buttons = POINTS.map((p, i) => {
      if (!p.li) return null;
      const li = document.createElement("li");
      li.style.cssText = `left:${(((p.x + 0.5) / COLS) * 100).toFixed(2)}%;top:${(((p.y + 0.5) / ROWS) * 100).toFixed(2)}%;--i:${i}`;
      const b = document.createElement("button");
      b.type = "button";
      b.className = "mtn-pt" + (i === POINTS.length - 1 ? " mtn-pt--top" : "");
      b.innerHTML = '<span class="pt-dot" aria-hidden="true">◉</span><span class="pt-year"></span><span class="pt-name"></span>';
      b.addEventListener("click", () => openPoint(i, b));
      li.append(b);
      list.append(li);
      return b;
    });
    syncLabels();
    fit();
  }

  // The glyph width depends on the font that actually loaded, so measure it and size the
  // art to fill the container exactly (markers are placed in percent of the grid).
  function fit() {
    const w = art.parentElement.clientWidth;
    if (!w) return;
    // Glyph advances can round differently per size, so converge in a few passes
    let size = (w / (COLS * 0.6)) || 12;
    for (let k = 0; k < 4; k++) {
      art.style.fontSize = size.toFixed(3) + "px";
      const natural = art.getBoundingClientRect().width;
      if (Math.abs(natural - w) < 0.5) break;
      size *= w / natural;
    }
    footLink.style.fontSize = art.style.fontSize;
  }

  // Labels are read from the journey entries, which own the titles
  function syncLabels() {
    POINTS.forEach((p, i) => {
      const b = buttons[i];
      if (!b) return;
      // encrypt() wraps text in a visual (scrambled) copy plus an .sr-only original
      const h4 = p.li.querySelector("h4");
      const title = (h4?.querySelector(".sr-only") || h4)?.textContent.trim() || "";
      // A year shown by the point just below is not repeated, and the year still running is
      // not labelled yet (it shows up by itself once it is over); screen readers still get both
      const running = p.year === String(new Date().getFullYear());
      b.querySelector(".pt-year").textContent = p.repeat || running ? "" : (p.year ?? TEXT.now);
      b.querySelector(".pt-name").textContent = title;
      b.setAttribute("aria-label", `${p.year ?? TEXT.now} — ${title}`);
    });
  }

  const narrow = matchMedia("(max-width: 640px)");
  build(narrow.matches ? VIEWS.narrow : VIEWS.wide);
  narrow.addEventListener("change", (e) => build(e.matches ? VIEWS.narrow : VIEWS.wide));
  new MutationObserver(() => renderArt()).observe(root, { attributes: true, attributeFilter: ["data-theme"] });
  new ResizeObserver(fit).observe(fig);
  document.fonts?.ready.then(fit);

  // Panel: the real journey nodes are moved in (so their video handlers keep working)
  // and moved back on close.
  let current = -1, opener = null;

  function show(i) {
    const p = POINTS[i];
    current = i;
    body.replaceChildren(...p.li.childNodes);
    pathEl.textContent = `~/climb/${p.year ?? TEXT.now}`;
    panel.hidden = false;
    fig.classList.add("dim");
    root.classList.add("mtn-open");
    const ws = [...body.querySelectorAll(".w")];
    ws.forEach((w) => {
      delete w.dataset.done;
      w.classList.remove("done");
      w.textContent = w.dataset.o;
    });
    ws.forEach((w, k) => setTimeout(() => reveal(w, true), 120 + k * 12));
    closeBtn.focus({ preventScroll: true });
  }

  function openPoint(i, btn) {
    if (switching || current !== -1) return;
    opener = btn;
    if (reduce) return show(i);
    switching = true;
    bigGlitch(() => show(i)).then(() => { switching = false; });
  }

  function close() {
    if (current === -1) return;
    body.querySelectorAll("video").forEach((v) => v.pause());
    POINTS[current].li.replaceChildren(...body.childNodes);
    current = -1;
    panel.hidden = true;
    fig.classList.remove("dim");
    root.classList.remove("mtn-open");
    opener?.focus({ preventScroll: true });
  }

  closeBtn.addEventListener("click", close);
  panel.addEventListener("click", (e) => { if (e.target === panel) close(); });
  addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
})();

// Contribuciones de GitHub dibujadas con caracteres
(async function contributions() {
  const fig = document.getElementById("contrib");
  const grid = document.getElementById("contribGrid");
  const meta = document.getElementById("contribMeta");
  const legend = document.getElementById("contribLegend");
  const user = fig.dataset.user;
  const GLYPHS = ["·", "░", "▒", "▓", "█"];

  try {
    const res = await fetch(`https://github-contributions-api.jogruber.de/v4/${user}?y=last`);
    if (!res.ok) throw new Error(res.status);
    const data = await res.json();
    const days = data.contributions;

    // Columnas = semanas, filas = días (domingo arriba), como en GitHub
    const offset = new Date(days[0].date + "T00:00:00").getDay();
    const weeks = Math.ceil((days.length + offset) / 7);
    const rows = Array.from({ length: 7 }, () => Array(weeks).fill(null));
    days.forEach((d, i) => {
      const k = i + offset;
      rows[k % 7][Math.floor(k / 7)] = d;
    });

    rows.forEach((row, y) => {
      row.forEach((d, x) => {
        const s = document.createElement("span");
        if (!d) {
          s.textContent = " ";
        } else {
          s.textContent = GLYPHS[d.level];
          s.className = "l" + d.level;
          s.dataset.count = d.count;
          s.dataset.date = d.date;
        }
        s.style.setProperty("--x", x);
        s.style.setProperty("--y", y);
        grid.append(s);
      });
      grid.append("\n");
    });

    const total = data.total.lastYear ?? days.reduce((n, d) => n + d.count, 0);

    const fmtDate = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" });
    meta.innerHTML =
      `<a href="https://github.com/${user}" target="_blank" rel="noopener">@${user}</a>` +
      `<span>${TEXT.contributions(total)}</span>`;
    meta.querySelectorAll("a").forEach(addLinkGlitch);
    legend.innerHTML =
      TEXT.less + GLYPHS.map((g, i) => `<span class="l${i}">${g}</span>`).join("") + TEXT.more;
    fig.setAttribute("aria-label", TEXT.ariaYear(total));
    grid.querySelectorAll("span[data-date]").forEach((s) => {
      s.dataset.tip = `${TEXT.contributions(+s.dataset.count)} · ${fmtDate.format(new Date(s.dataset.date + "T00:00:00"))}`;
    });

    // Our own bubble for the hovered day, since the browser's title bubble cannot be styled.
    // It lives on <body> so no transformed ancestor shifts its fixed position
    const tip = document.createElement("div");
    tip.className = "contrib-tip";
    tip.hidden = true;
    tip.setAttribute("aria-hidden", "true");
    document.body.append(tip);
    const hideTip = () => (tip.hidden = true);
    grid.addEventListener("pointerover", (e) => {
      const day = e.target.closest("span[data-tip]");
      if (!day) return;
      tip.textContent = day.dataset.tip;
      tip.hidden = false;
      const box = day.getBoundingClientRect();
      // Centered over the day, but kept inside the screen near its edges
      const half = tip.offsetWidth / 2;
      tip.style.left = `${Math.min(innerWidth - half - 8, Math.max(half + 8, box.left + box.width / 2))}px`;
      tip.style.top = `${box.top - 8}px`;
    });
    grid.addEventListener("pointerleave", hideTip);
    addEventListener("scroll", hideTip, { passive: true });
    fig.hidden = false;

    if (reduce) return;
    new IntersectionObserver((entries, io) => {
      if (entries[0].isIntersecting) {
        fig.classList.add("in");
        io.disconnect();
        setTimeout(glitchLoop, 2500);
      }
    }).observe(fig);

    // Glitch cada pocos segundos, en dorado y morado como los links
    const cells = [...grid.querySelectorAll("span[class]")];
    grid.dataset.text = grid.textContent;
    const GRAPH_COLORS = LINK_COLORS;

    function glitchGraph() {
      if (document.hidden) return;
      grid.classList.add("glitching");
      const swapped = [];
      let i = 0;
      const id = setInterval(() => {
        jitter(grid, GRAPH_COLORS);
        grid.style.setProperty("--shift", rnd(-4, 4).toFixed(1) + "px");
        // Algunos caracteres cambian de forma por un instante
        swapped.forEach(([s, g]) => (s.textContent = g));
        swapped.length = 0;
        for (let n = 0; n < 18; n++) {
          const s = pick(cells);
          swapped.push([s, s.textContent]);
          s.textContent = pick(GLYPHS.slice(1));
        }
        if (++i >= 10) {
          clearInterval(id);
          swapped.forEach(([s, g]) => (s.textContent = g));
          grid.classList.remove("glitching");
        }
      }, 55);
    }

    function glitchLoop() {
      glitchGraph();
      setTimeout(glitchLoop, rnd(18000, 22000));
    }
  } catch {
    // Si la API falla, la sección queda sin gráfico
  }
})();



// The corner character: a tiny pixel-art panther, drawn from a text map so it is easy to tweak.
// P body, h highlight along the back and ears, Y eyes, N nose, p paws, g ground. A black cat
// would vanish on the black page, hence the violet body and lighter back.
(() => {
  const svg = document.querySelector(".mini-sprite");
  if (!svg) return;
  const COLORS = { P: "#3a2c5e", h: "#7a5bd0", Y: "#f5c542", N: "#e0457b", p: "#5b3bb0", g: "#3d3358" };
  const W = 22;
  const BODY = [
    ".............h..h.....",
    "............hPhhPh....",
    "..hhhhhhhhhhPPPPPPh...",
    ".PPPPPPPPPPPPPYPPYPP..",
    "PPPPPPPPPPPPPPPPPPNN..",
    "P.PPPPPPPPPPPPPPPPP...",
    "P.PPPPPPPPPPPPPPP.....",
    "P..PP.PP......PP.PP...",
    "P..PP.PP......PP.PP...",
    "P..PP.PP......PP.PP...",
    ".Pppp.ppp....ppp.ppp..",
  ].map((r) => r.padEnd(W, "."));
  const GROUND = ["g".repeat(W)];
  const draw = (rows, y0, g) => rows.forEach((row, y) => [...row].forEach((ch, x) => {
    if (COLORS[ch]) g.insertAdjacentHTML("beforeend", `<rect x="${x}" y="${y0 + y}" width="1" height="1" fill="${COLORS[ch]}"/>`);
  }));
  const body = document.createElementNS("http://www.w3.org/2000/svg", "g");
  body.setAttribute("class", "mm-body");
  svg.append(body);
  draw(BODY, 0, body);
  draw(GROUND, BODY.length, svg);
})();

// Music line: shows what plays on Spotify now, or the last track. A failed request keeps
// the line hidden, so the page looks the same wherever the function does not run.
(async function nowPlaying() {
  const el = document.getElementById("nowPlaying");
  if (!el) return;
  try {
    const r = await fetch("/api/spotify");
    if (!r.ok) return;
    const t = await r.json();
    if (!t.title) return;
    el.querySelector(".np-state").textContent = t.playing ? "now playing" : "last played";
    el.querySelector(".np-track").textContent = `${t.title} · ${t.artist}`;
    if (t.url) el.href = t.url;
    el.hidden = false;

    // The glitch goes on the track span, after its text is set, because the copy is made
    // from that text; the link triggers it like the social links do
    const run = addLinkGlitch(el.querySelector(".np-track"));
    if (run) {
      el.addEventListener("mouseenter", run);
      el.addEventListener("focus", run);
    }
  } catch {}
})();
