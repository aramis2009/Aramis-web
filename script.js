// Language: the page is written in English and every translated element carries its Spanish
// copy in data-es. It is swapped in before anything else reads or scrambles the text.
const LANG = (() => { try { return localStorage.getItem("lang") === "es" ? "es" : "en"; } catch { return "en"; } })();
if (LANG === "es") {
  document.documentElement.lang = "es";
  document.querySelectorAll("[data-es]").forEach((el) => (el.innerHTML = el.dataset.es));
  document.querySelectorAll("[data-es-label]").forEach((el) => el.setAttribute("aria-label", el.dataset.esLabel));
}
document.getElementById("langToggle")?.addEventListener("click", () => {
  try { localStorage.setItem("lang", LANG === "es" ? "en" : "es"); } catch {}
  location.reload();
});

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
const TEXT = LANG === "es" ? {
  copied: "Copiado ✓",
  less: "menos",
  more: "más",
  now: "ahora",
  Now: "Ahora",
  stops: "paradas",
  soundOn: "♪ Activar sonido",
  soundOff: "♪ Silenciar",
  playing: "sonando ahora",
  played: "lo último",
  contributions: (n) => `${n} contribucion${n === 1 ? "" : "es"}`,
  ariaYear: (n) => `${n} contribuciones en GitHub el último año`,
} : {
  copied: "Copied ✓",
  less: "less",
  more: "more",
  now: "now",
  Now: "Now",
  stops: "stops",
  soundOn: "♪ Sound on",
  soundOff: "♪ Sound off",
  playing: "now playing",
  played: "last played",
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
  // The noise is drawn in the same characters as the clip: bands of the brightness ramp in the
  // glitch's purple and gold, denser and wider as the glitch peaks
  const noise = document.createElement("canvas");
  noise.className = "bg-noise";
  wrap.append(noise);
  document.body.append(wrap);
  const dpr = Math.min(devicePixelRatio || 1, 2);
  noise.width = innerWidth * dpr;
  noise.height = innerHeight * dpr;
  const pen = noise.getContext("2d");
  pen.scale(dpr, dpr);
  const SIZE = innerWidth <= 640 ? 9 : 12;
  pen.font = `${SIZE}px ${getComputedStyle(document.body).fontFamily}`;
  pen.textBaseline = "top";
  const CELL = pen.measureText("@").width;
  const RAMP = " .:-=+*#%@";
  const ROLL = 90;

  return {
    resetScroll() {
      layers.forEach(({ copy }) => (copy.style.transform = "translateY(0)"));
    },
    flash(on) {
      wrap.style.background = on ? "rgba(168, 85, 247, .4)" : "";
    },
    // Called every frame. Offsets follow the strength smoothly; the cut bands and the ASCII
    // noise are re-rolled only every ROLL ms, so the tear reads as motion instead of flicker
    step(strength, t) {
      const roll = t - (this.rolled ?? -Infinity) >= ROLL;
      if (roll) this.rolled = t;
      layers.forEach(({ layer }, i) => {
        const dir = i ? 1 : -1;
        const wobble = 0.65 + 0.35 * Math.sin(t / 70 + i * 2);
        layer.style.transform = `translateX(${(dir * (4 + strength * 60) * wobble).toFixed(1)}px)`;
        if (roll) layer.style.clipPath = bands(strength);
      });
      page.style.transform = `translateX(${(Math.sin(t / 45) * strength * 6).toFixed(1)}px)`;
      if (roll) page.style.clipPath = strength > 0.6 && Math.random() < 0.6 ? bands(strength) : "";
      wrap.style.setProperty("--scan", (strength * 0.9).toFixed(2));
      noise.style.opacity = Math.min(1, strength * 1.4).toFixed(2);
      if (!roll) return;
      pen.clearRect(0, 0, innerWidth, innerHeight);
      const cols = Math.ceil(innerWidth / CELL);
      for (let n = Math.floor(2 + strength * 14); n > 0; n--) {
        const y = Math.floor(rnd(0, innerHeight / SIZE)) * SIZE;
        const from = Math.floor(rnd(0, cols * 0.7)), len = Math.floor(rnd(8, 12 + strength * cols));
        const lines = Math.ceil(rnd(1, 1 + strength * 4));
        pen.fillStyle = pick(["#a855f7", "#f5c542", "#a855f7", "#ededed"]);
        for (let l = 0; l < lines; l++) {
          let row = "";
          // Denser characters as the glitch peaks, sparser at its edges
          for (let c = 0; c < len; c++) row += RAMP[Math.min(9, Math.floor(rnd(0, 1) * 10 * (0.35 + strength)))];
          pen.fillText(row, from * CELL, y + l * SIZE);
        }
      }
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
    // Driven by animation frames with an eased curve, so it rises and settles smoothly
    const TOTAL = 900, MID = 380;
    const ease = (k) => k * k * (3 - 2 * k);
    const start = performance.now();
    let swapped = false;
    const tick = (now) => {
      const t = now - start;
      if (!swapped && t >= MID) {
        swapped = true;
        rig.resetScroll();
        onMid();
        rig.flash(true);
        setTimeout(() => rig.flash(false), 50);
      }
      if (t >= TOTAL) { rig.destroy(); resolve(); return; }
      const k = t < MID ? t / MID : 1 - (t - MID) / (TOTAL - MID);
      rig.step(ease(Math.max(0, Math.min(1, k))), t);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

const HASH_OF = { start: "", journey: "#journey", home: "#about" };
// The landing page is the bare start view; #journey opens the journey. The old #map links (the
// old mountain) open it too, and old #about links land on the start view
const viewFromHash = () => (["#map", "#journey"].includes(location.hash) ? "journey" : "start");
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
    soundBtn.textContent = audio.muted ? TEXT.soundOn : TEXT.soundOff;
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

// ---------- Journey ----------
// A timeline of the entries kept in #journeyData, over the hackathon clip looping in ASCII.
// The clip is a stand-in until there is a photo to put there: only draw() would change.
(function journey() {
  const list = document.getElementById("timeline");
  if (!list) return;
  const entries = [...document.querySelectorAll("#journeyData li[data-point]")];
  // encrypt() wraps text in a visual (scrambled) copy plus an .sr-only original
  const plain = (el) => (el?.querySelector(".sr-only") || el)?.textContent.trim() || "";

  // ---- Timeline: one row per entry, newest first. A row opens in place, under itself, so
  // nothing covers the clip; the real entry nodes are moved in (their video handlers keep
  // working) and moved back when the row closes ----
  let current = -1;
  const items = entries.map((li, i) => {
    const title = plain(li.querySelector("h4"));
    const item = document.createElement("li");
    item.className = "tl-item" + (li.dataset.year === "Now" ? " tl-item--now" : "");
    item.style.setProperty("--i", i);
    item.innerHTML =
      '<button type="button" class="tl-entry" aria-expanded="false"><span class="tl-year"></span>' +
      '<span class="tl-title"></span><span class="tl-go" aria-hidden="true">+</span></button>' +
      '<div class="tl-detail" hidden></div>';
    const b = item.querySelector("button");
    b.querySelector(".tl-year").textContent = li.dataset.year === "Now" ? TEXT.Now : li.dataset.year;
    b.querySelector(".tl-title").textContent = title;
    b.addEventListener("click", () => toggle(i));
    list.append(item);
    return { item, b, detail: item.querySelector(".tl-detail") };
  });
  const meta = document.getElementById("journeyMeta");
  if (meta) meta.textContent = `${entries.length} ${TEXT.stops} · ${entries.at(-1).dataset.year} → ${TEXT.now}`;

  function shut() {
    if (current === -1) return;
    const { item, b, detail } = items[current];
    detail.querySelectorAll("video").forEach((v) => v.pause());
    entries[current].replaceChildren(...detail.childNodes);
    detail.hidden = true;
    item.classList.remove("open");
    b.setAttribute("aria-expanded", "false");
    current = -1;
  }

  function toggle(i) {
    const was = current;
    shut();
    if (was === i) return;
    const { item, b, detail } = items[i];
    current = i;
    detail.replaceChildren(...entries[i].childNodes);
    detail.hidden = false;
    item.classList.add("open");
    b.setAttribute("aria-expanded", "true");
    const ws = [...detail.querySelectorAll(".w")];
    ws.forEach((w) => {
      delete w.dataset.done;
      w.classList.remove("done");
      w.textContent = w.dataset.o;
    });
    ws.forEach((w, k) => setTimeout(() => reveal(w, true), 60 + k * 8));
  }

  addEventListener("keydown", (e) => { if (e.key === "Escape") shut(); });

  // ---- Backdrop: the clip, quiet, behind the timeline ----
  const canvas = document.getElementById("journeyBg");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const sample = document.createElement("canvas");
  const sampleCtx = sample.getContext("2d", { willReadFrequently: true });
  const { PHONE } = CLIP;
  // The whole recording, not the intro's five-second cut: a loop that short repeats too often
  // to sit behind a page someone reads. Fewer frames per second keep the sheet small.
  const SHEET = { cols: 15, count: 202, w: 400, h: 225, fps: 12, src: "assets/hackathon/loop-frames.jpg?v=2" };
  // Frames [from, to) of the sheet that the loop jumps over
  const SKIP = [160, 168];
  const RAMP = " .:-=+*#%@";
  // Same grading as the intro: the sheet's gray already favors blue, and the brightest tones
  // turn gold while the rest stays purple
  const BLACK = 0.1, WHITE = 0.9;
  // Pushes each cell away from its neighbours so edges survive the downscale to characters
  const SHARPEN = 1.6;
  const TONES = [[0.62, "--purple"], [1, "--gold"]];
  const sheet = new Image();
  let size = 0, cellW = 0, cols = 0, rows = 0, frame = 0, last = 0, ready = false;

  function resize() {
    const { width, height } = canvas.getBoundingClientRect();
    if (!width || !height) return;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // Small characters: the clip only reads as people and screens with this many of them
    size = PHONE ? 5 : 7;
    ctx.font = `${size}px ${getComputedStyle(document.body).fontFamily}`;
    ctx.textBaseline = "top";
    cellW = ctx.measureText("@").width;
    cols = sample.width = Math.ceil(width / cellW);
    rows = sample.height = Math.ceil(height / size);
  }

  function draw(time) {
    if (!ready || !cols) return;
    // Same crop as object-fit: cover, measured in page pixels because characters are not square
    const ratio = (cols * cellW) / (rows * size);
    const sw = Math.min(SHEET.w, SHEET.h * ratio), sh = Math.min(SHEET.h, SHEET.w / ratio);
    // The loop runs up to the handshake on stage and skips what follows it, before the check
    let n = Math.floor(time * SHEET.fps) % (SHEET.count - (SKIP[1] - SKIP[0]));
    if (n >= SKIP[0]) n += SKIP[1] - SKIP[0];
    sampleCtx.drawImage(sheet, (n % SHEET.cols) * SHEET.w + (SHEET.w - sw) / 2, Math.floor(n / SHEET.cols) * SHEET.h + (SHEET.h - sh) / 2, sw, sh, 0, 0, cols, rows);
    const { data } = sampleCtx.getImageData(0, 0, cols, rows);
    // Dense characters are dark on the light theme, so the ramp flips to avoid a negative image
    const invert = currentTheme() === "light";
    const css = getComputedStyle(root);
    const inks = TONES.map(([, token]) => css.getPropertyValue(token).trim());
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (let y = 0; y < rows; y++) {
      const lines = TONES.map(() => "");
      for (let x = 0; x < cols; x++) {
        const at = (yy, xx) => data[(Math.min(rows - 1, Math.max(0, yy)) * cols + Math.min(cols - 1, Math.max(0, xx))) * 4] / 255;
        const lum = at(y, x), around = (at(y - 1, x) + at(y + 1, x) + at(y, x - 1) + at(y, x + 1)) / 4;
        const light = Math.min(1, Math.max(0, (lum + (lum - around) * SHARPEN - BLACK) / (WHITE - BLACK)));
        const ch = RAMP[Math.round((invert ? 1 - light : light) * (RAMP.length - 1))];
        const tone = TONES.findIndex(([until]) => light <= until);
        for (let t = 0; t < lines.length; t++) lines[t] += t === tone ? ch : " ";
      }
      // One pass per color: a full line of text is far cheaper to draw than loose characters
      lines.forEach((line, t) => {
        if (!line.trim()) return;
        ctx.fillStyle = inks[t];
        ctx.fillText(line, 0, y * size);
      });
    }
  }

  const visible = () => root.dataset.view === "journey" && !document.hidden;

  function loop(now) {
    frame = 0;
    if (!visible()) return;
    frame = requestAnimationFrame(loop);
    if (now - last >= 1000 / SHEET.fps) { last = now; draw(now / 1000); }
  }

  function sync() {
    if (!visible()) return;
    // The sheet is fetched the first time the page is opened, or by prefetch() before that
    if (!sheet.src) sheet.src = SHEET.src;
    if (reduce) draw(9);
    else if (!frame) frame = requestAnimationFrame(loop);
  }

  sheet.addEventListener("load", () => {
    sheet.decode().catch(() => {}).then(() => { ready = true; resize(); draw(9); sync(); });
  });
  addEventListener("resize", () => { resize(); if (reduce) draw(9); });
  document.addEventListener("visibilitychange", sync);
  // The view switches in the middle of the big glitch; starting the clip there would add its
  // first, heaviest frame to the glitch's busiest one, so it waits for the glitch to settle
  new MutationObserver(() => setTimeout(() => { resize(); sync(); }, reduce ? 0 : 540))
    .observe(root, { attributes: true, attributeFilter: ["data-view", "data-theme"] });
  document.fonts?.ready.then(resize);
  resize();
  sync();
  // Warm the cache once the landing is idle, so the page opens with the clip already there
  // (the intro has usually downloaded it by then); skipped when the visitor saves data
  if (!navigator.connection?.saveData) {
    setTimeout(() => { if (!sheet.src) sheet.src = SHEET.src; }, 3000);
  }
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
    el.querySelector(".np-state").textContent = t.playing ? TEXT.playing : TEXT.played;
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
