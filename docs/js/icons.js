// Towers and bloons, drawn for this project in the style of BTD6: angular shapes, flat
// shading and thin dark outlines. Everything is drawn on a 100 x 100 canvas.

const svg = (body, ink = "#34110a") =>
  `<svg viewBox="0 0 100 100" aria-hidden="true" stroke="${ink}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">${body}</svg>`;

/** A shape with an outline. */
const p = (d, fill) => `<path d="${d}" fill="${fill}"/>`;
/** A patch of light or shadow: no outline. */
const s = (d, fill) => `<path d="${d}" fill="${fill}" stroke="none"/>`;
/** A bare line. */
const line = (d, colour, width = 2.4) => `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${width}"/>`;
/** A pole: a line with an outline around it. */
const pole = (d, colour, width, ink = "#34110a") => line(d, ink, width + 4.4) + line(d, colour, width);
const at = (x, y, turn, body, size = 1) => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${size})">${body}</g>`;

// ---------- Monkeys ----------

const BROWN = { fur: "#a8440f", dark: "#7d2c08", light: "#c9601d", skin: "#ee8a3a", shade: "#d0671f", brow: "#4a1906", eye: "#5b240b" };
const ICE = { fur: "#b9e6fb", dark: "#78bce4", light: "#ffffff", skin: "#eefaff", shade: "#b5dff5", brow: "#2f74a3", eye: "#1a65a6" };
const SEA = { fur: "#1fa79b", dark: "#107369", light: "#4fd0bd", skin: "#a8ecd2", shade: "#72cdb2", brow: "#0a4d4a", eye: "#0b5563" };

const TUFT = (c) => p("M45 13l-7-7 9 2 3-7 6 6 9-4-3 10z", c.fur) + s("M47 11l-3-3 5 2 2-5 3 4z", c.light);

function body(c, suit) {
  const [main, dark] = suit ? [suit.main, suit.dark] : [c.fur, c.dark];
  return p("M35 72l-10 11-5 20h62l-5-20-10-12z", main) + s("M34 74l-8 10-5 19h10l4-17z", dark) +
    (suit ? "" : s("M45 79l-4 24h26l-4-24-9-3z", c.skin) + s("M41 103l1-9 24 1 1 8z", c.shade));
}

/** Head and shoulders, turned a little to the right. `hat` replaces the tuft of hair. */
function monkey({ c = BROWN, suit, hat, front = "", behind = "", eyes = true, brows = true, mouth = true, ink }) {
  return svg(`${behind}${body(c, suit)}
    ${p("M84 36l7-1 5 7-2 12-8 5z", c.dark)}${s("M88 41l4 1-1 8-4 3z", c.shade)}
    ${p("M26 42L14 40 7 48l2 12 10 7 10-5z", c.fur)}${s("M22 48l-7-1-4 6 3 8 9-2z", c.skin)}${s("M14 61l9-2-1-6-9 3z", c.shade)}
    ${p("M21 45l3-16 12-13 17-6 17 3 13 12 4 17-3 15-11 12-15 7-16-2-13-11z", c.fur)}
    ${s("M22 46l8 16 13 11 4-3-11-11-4-16z", c.dark)}${s("M26 30l11-12 16-6 14 3-13 2-14 5-9 12z", c.light)}${line("M25.500 32l3-5 8-8", "#fff", 1.700)}
    ${s("M34 42l9-8 10 1 8 6 5-6 9-2 8 9-1 14-9 11-15 6-14-2-9-10z", c.skin)}${s("M35 61l9 10 14 2 15-6 9-11-12 7-14 3-13-2z", c.shade)}
    ${eyes ? s("M35 49q0-11 11-11t11 11-10 12-12-12z", "#fff") + s("M64 47q0-10 9-10t9 10-8 11-10-11z", "#fff") +
      s("M48 45.500q3.500-2 7 0v8q-3.500 3-7 0z", c.eye) + s("M73 44q3-2 6 0v7.500q-3 3-6 0z", c.eye) +
      s("M49 46.500h2.500v3H49zM74 45h2.200v2.800H74z", "#fff") : ""}
    ${brows && eyes ? s("M36 33l14 2.500-.5 5.500-14-2.500z", c.brow) + s("M64 37.500l12-6 2.500 5-12 6z", c.brow) : ""}
    ${mouth ? line("M56 67l7-2.500 3 2", c.brow, 2) : ""}
    ${hat ?? TUFT(c)}${front}`, ink);
}

/** A monkey sitting in something: smaller, with the vehicle in front. */
const riding = (options, vehicle, behind = "") => {
  const inner = monkey(options).replace(/^<svg[^>]*>/, "").replace(/<\/svg>$/, "");
  return svg(`${behind}<g transform="translate(11 3) scale(.78)">${inner}</g>${vehicle}`);
};

const fist = (x, y, c = BROWN, glove) =>
  p(`M${x} ${y}l8-5 10 2 4 7-4 8-11 2-8-6z`, glove ?? c.skin) + line(`M${x + 8} ${y + 1}l1 6M${x + 13} ${y}l1 7`, glove ? "#34110a" : c.shade, 1.600);

// ---------- Gear ----------

const dart = (x, y, turn, size = 1) => at(x, y, turn,
  p("M-13-3l-9-8-4 3 4 8-4 8 4 3 9-8z", "#ffb81c") + p("M-15-4L2-7l9 4v6L2 7l-17-3z", "#4b505c") + s("M-13-3L2-5.500l7 3-22 2z", "#7a8190") + p("M10-3.500L27 0 10 3.500z", "#dfe5ec"), size);

const goggles = (frame, glass, shine) =>
  line("M23 47l62-3", "#34110a", 8) + line("M24 47l60-3", frame, 4) +
  p("M33 49q0-13 13-13t13 13-12 14-14-14z", frame) + p("M62 46q0-12 11-12t11 12-10 13-12-13z", frame) +
  p("M37.500 49q0-8.500 8.500-8.500t8.500 8.500-8 9-9-9z", glass) + p("M65.500 46q0-8 7.500-8t7.500 8-7 9-8-9z", glass) +
  s("M40 48l6-6 4 1-8 8zM68 45l5-6 3 1-7 8z", shine);

const helmet = (main, dark, light) =>
  p("M17 44l3-18 14-14 19-6 20 4 13 13 4 17-12-5-21-2-22 4z", main) + s("M18 43l3-16 8-9-3 14-2 9z", dark) + s("M32 16l21-8 14 3-14 2-17 7z", light) +
  p("M16 45l19-9 22-3 22 3 12 6-1 4-13-5-20-2-20 3-19 8z", dark);

const camo = s("M36 20l9-4 6 5-5 7-9-1zM60 13l10 3 2 7-9 1-5-5zM74 25l8 3 2 7-8-2zM24 31l6-3 3 5-7 4z", "#3d5c1e");
const spark = (x, y, r, fill) => {
  const points = Array.from({ length: 16 }, (_, i) => {
    const [a, d] = [(i * Math.PI) / 8, i % 2 ? r * 0.5 : r];
    return `${(x + d * Math.cos(a)).toFixed(1)},${(y + d * Math.sin(a)).toFixed(1)}`;
  });
  return `<polygon points="${points.join(" ")}" fill="${fill}" stroke-width="1.600"/>`;
};

// ---------- Towers ----------

const TOWERS = {
  "dart-monkey": () => monkey({ front: dart(74, 80, -32, 1.05) + fist(62, 84) }),

  "boomerang-monkey": () => monkey({
    hat: TUFT(BROWN) + p("M20 41l3-12 14-9 18-4 17 2 12 8 4 10-16-6-18-1-20 5z", "#d9472b") + s("M22 39l2-9 13-8 18-4 12 1-13 2-17 5-10 8z", "#f3714a") + p("M22 34L8 26l1 10-7 5 19 2z", "#b5311a"),
    front: p("M51 93l18-21 9-3 21 9-2 9-19-6-18 19z", "#d99a45") + s("M54 92l17-19 7-2 19 8-19-4-7 2-14 17z", "#f4c67a") + p("M51 93l6-7 9 7-6 7zM90 74l9 4-2 9-9-3z", "#e2402f") + fist(66, 77),
  }),

  "bomb-shooter": () => svg(
    p("M16 98l10-22h44l10 22z", "#8d5a2b") + s("M28 78h40l2 5H26z", "#b9803f") +
    p("M20 50l44-30 22 34-42 28z", "#2f4070") + s("M22 50l42-28 6 9-44 27z", "#5570b0") + s("M36 74l42-28 7 8-41 27z", "#1e2a4d") +
    p("M12 60l5-15 14-7 14 6 5 14-5 15-14 6-14-5z", "#2a3963") + s("M16 57l4-10 11-6 9 3-12 4-7 11z", "#5f7bc0") +
    p("M57 20l9-7 27 41-9 7z", "#3f5590") + s("M60 20l6-5 8 12-6 5z", "#7d98d8") + `<ellipse cx="79" cy="33" rx="9" ry="16" transform="rotate(-33 79 33)" fill="#10172c"/>` +
    line("M13 48Q2 38 10 27", "#34110a", 4.500) + line("M13 48Q2 38 10 27", "#d9b98a", 2) + spark(11, 21, 11, "#ff9d1c") + spark(11, 21, 6, "#ffe36a") +
    `<circle cx="46" cy="82" r="14" fill="#6b4220"/><circle cx="46" cy="82" r="9" fill="#a56d35"/><circle cx="46" cy="82" r="3.500" fill="#ffc93c"/>`),

  "tack-shooter": () => {
    const nozzle = (i) => {
      const a = (i * Math.PI) / 4 + 0.2;
      const [x, y] = [50 + 35 * Math.cos(a), 58 + 21 * Math.sin(a)];
      const turn = (Math.atan2(21 * Math.sin(a), 35 * Math.cos(a)) * 180) / Math.PI;
      return at(x.toFixed(1), y.toFixed(1), turn.toFixed(0), p("M-9-7L5-6v12l-14 1z", "#aab3c2") + s("M-8-6L4-5v3l-12 0z", "#e6ebf2") + p("M4-7h5V7H4z", "#78829a"));
    };
    return svg([5, 6, 4, 7].map(nozzle).join("") +
      p("M18 48v19l12 14 20 5 20-5 12-14V48z", "#c22d66") + s("M18 50v17l12 14 4 1V56z", "#8f1c48") + s("M70 80l12-13V50l-9 8z", "#e2578b") +
      p("M18 48l11-14 21-6 21 6 11 14-11 13-21 6-21-6z", "#f0689a") + s("M21 47l10-11 19-5 12 3-14 2-15 5-6 9z", "#ffb0cb") +
      p("M33 47l7-7 10-2 10 2 7 7-7 7-10 2-10-2z", "#5e1030") + s("M37 48l6 5 7 1 7-1 6-5-6-3-7-1-7 1z", "#a32457") +
      [0, 1, 2, 3].map(nozzle).join(""));
  },

  "ice-monkey": () => monkey({
    c: ICE, ink: "#1c4668",
    hat: p("M28 25L22 8l14 7 5-14 10 10L64 1l3 12 15-5-4 16-11-8-14-3-15 4z", "#ffffff") + s("M28 23l-3-11 11 6 3-5 4 5-9 2z", "#9ad6f4"),
    front: p("M66 98l4-22 9-12 8 12 3 22z", "#7fd3fb") + s("M70 97l3-20 6-9 0 28z", "#d8f5ff") + p("M84 98l3-14 6-6 5 9 1 11z", "#a4e2ff") + fist(60, 86, ICE),
  }),

  "glue-gunner": () => monkey({
    suit: { main: "#e8a21a", dark: "#b06f08" }, eyes: false,
    hat: p("M18 46l2-19 14-15 20-6 20 5 13 13 3 18-8 2-5-11-12-8-15-1-16 6-7 10-1 9z", "#ffd02b") + s("M33 15l21-7 14 3-15 2-18 8-9 14 1-8z", "#fff09a") + goggles("#7b8496", "#63d7ff", "#e4faff"),
    front: p("M48 88l6-10 30-4 4 8-2 12-30 4z", "#5c6679") + s("M54 80l29-4 2 4-32 5z", "#8d99b0") + p("M60 76l2-13 14-3 5 13z", "#ffe23c") + s("M63 74l2-9 5-1-1 9z", "#fff8b0") + p("M86 78l10-1v11l-10 1z", "#3d4556") + p("M94 80l5 1-1 8 1 9-5-4-1-8z", "#ffe23c") + fist(54, 88),
  }),

  desperado: () => monkey({
    suit: { main: "#8c2f23", dark: "#5f1b14" }, mouth: false,
    hat: p("M2 34l18-5 14 2 22-2 24-3 17 1-9 10-20 6-24 3-23-1-13-5z", "#5b3622") + s("M4 35l17-4 13 2 22-2 24-3-22 8-24 3z", "#845336") +
      p("M27 34l3-21 9-9 10 5 10-7 12 5 6 23-22 5-18 1z", "#6f4329") + s("M31 32l3-17 6-7 4 3-5 8-3 14z", "#95613f") + p("M27 34l1-7 20 1 27-6 2 8-22 5-18 1z", "#e0b040"),
    front: p("M33 62l12 3 14 1 15-3 9-6-4 18-17 15-18-5z", "#d43a27") + s("M35 64l12 3 4 20-8-3z", "#a02616") + line("M52 73v.1M63 71v.1M72 67v.1M58 81v.1M67 78v.1", "#ffe9c4", 3.600) +
      at(80, 84, -16, p("M-14-5h26v7h-14l-3 4h-6v11h-9l1-15z", "#59627a") + s("M-12-4h23v2h-23z", "#a7b1c8") + p("M-7-7h11V3H-7z", "#7c87a1")) + fist(62, 88),
  }),

  "sniper-monkey": () => monkey({
    suit: { main: "#5f8230", dark: "#3f5a1c" },
    hat: helmet("#6d9436", "#456322", "#9cc55a") + camo,
    front: at(64, 84, -21, p("M-34 2l14-7 8 2v9l-14 9-9-3z", "#7a4a22") + p("M-14-5h32v9h-32z", "#454d5e") + s("M-12-4h29v2.500h-29z", "#7f8aa3") + p("M18-3h24v5H18z", "#30374a") + p("M-6-13h22v7H-6z", "#262c3b") + p("M14-14h5v9h-5z", "#5fd0ff")) + fist(58, 86),
  }),

  "monkey-sub": () => riding({
    suit: { main: "#27477c", dark: "#18305a" },
    hat: p("M19 34l4-16 15-10 19-3 19 5 10 12-2 12-21-5-24 1z", "#f4f7fb") + s("M22 32l3-12 14-9-6 12-3 8z", "#b9c6d8") + p("M20 39l1-8 22-5 21 0 20 6 0 8-19-5-24 0z", "#1f3a68") + p("M30 41l14-4 22 0 14 4-14 4-22 0z", "#12223f") + p("M50 24l5-5 5 5-5 6z", "#ffc93c"),
  }, p("M4 78l10-13 22-6h32l20 7 9 12-9 13-20 8H36l-22-7z", "#f0b51f") + s("M8 77l8-9 21-6h31l14 4-13 2H38l-20 5z", "#ffe27a") + s("M14 92l22 7h32l20-8 5-8-25 7H36L10 84z", "#bd7d0c") +
    p("M28 79l5-7 8 0 5 7-5 7h-8z", "#54c8ff") + s("M32 78l3-4 4 0-5 7z", "#dff6ff") + p("M60 79l5-7 8 0 5 7-5 7h-8z", "#54c8ff") + s("M64 78l3-4 4 0-5 7z", "#dff6ff")),

  "monkey-buccaneer": () => riding({
    suit: { main: "#b8372a", dark: "#7c1f17" },
    hat: p("M8 36l10-17 18-9 19-7 20 5 17 12 4 14-18-7-25-2-27 5z", "#22222c") + s("M14 33l7-12 17-8 17-7-13 12-17 7z", "#4d4d60") + line("M10 35l17-6 27-5 25 2 16 7", "#ffc93c", 3) + p("M50 15l5-4 6 3 0 6-3 2-5 0-3-2z", "#fff") + s("M53 15h2v2.500h-2zM57 15h2v2.500h-2z", "#22222c"),
  }, p("M2 66l20 5 28 2 28-2 20-5-8 24-14 10H24L10 90z", "#a8632a") + s("M4 68l18 5 28 2 28-2 18-5-2 6-17 4-27 2-27-2-17-4z", "#d58d48") + s("M10 88l14 12h52l14-12-15 5H25z", "#743d15") + line("M14 84l24 4h24l24-4", "#743d15", 2) +
    p("M43 78l7-3 7 3 2 8-4 6H45l-4-6z", "#3a4152") + p("M46 81l4-2 4 2 1 5-3 3h-4l-3-3z", "#12151f")),

  "monkey-ace": () => svg(at(50, 50, 38,
    p("M-8-10l-40 10v12l40-3zM8-10L48 0v12L8 9z", "#d93a26") + s("M8-9l39 10v4L8 1z", "#ff7a5c") + s("M-46 2l38-10v5l-38 9z", "#a52616") + p("M-6 28l-18 9v8l20-5zM6 28l18 9v8L4 40z", "#d93a26") +
    p("M0-46l8 8 4 22-2 34-5 26h-10l-5-26-2-34 4-22z", "#e8452f") + s("M0-44l-7 7-4 21 2 34 5 25h3z", "#b02a18") + s("M4-38l4 6 2 16-3 1z", "#ff9a80") +
    p("M-6-16l3-9h6l3 9-2 14h-8z", "#5fd0ff") + s("M-4-15l2-8h3l-4 16z", "#e0f7ff") + p("M0 24l4 18-4 6-4-6z", "#ffc93c") + p("M-4-46h8l-1 5h-6z", "#ffc93c") + line("M-20-46h40", "#34110a", 6) + line("M-19-46h38", "#b98a4e", 2.600) +
    s("M-30 0l2 4 4 0-3 3 1 4-4-2-4 2 1-4-3-3 4 0zM30 0l2 4 4 0-3 3 1 4-4-2-4 2 1-4-3-3 4 0z", "#ffe27a"), 1.02)),

  "heli-pilot": () => riding({
    suit: { main: "#4b6b2a", dark: "#304819" },
    hat: helmet("#d9402c", "#92200f", "#ff8468") + p("M36 23l17-5 19 1 8 7-2 6-22-2-20 3z", "#233048") + s("M39 24l14-4 8 0-12 7-9 2z", "#6f8fc4") + p("M13 44l9-4 7 7 0 14-8 5-8-6z", "#39414f") + s("M15 47l6-3 1 14-6-2z", "#75819a") + line("M22 64l14 7 12-1", "#34110a", 3),
  }, p("M6 84l8-16 20-7h34l18 8 10 14-8 13-20 6H30l-18-6z", "#5d9c38") + s("M10 82l6-11 19-7h33l12 5-14 1H38l-20 6z", "#97d162") + s("M12 95l18 6h38l20-6 5-9-27 7H32L9 87z", "#38671e") +
    p("M30 80l6-9h30l9 9-6 8H36z", "#5fd0ff") + s("M35 79l4-6h12l-10 12h-3z", "#dcf6ff") + p("M6 84l-4-4 3-6 8 2z", "#ffc93c"),
  pole("M50 12V3", "#8d97ab", 4) + pole("M4 5h92", "#59637a", 3.500)),

  "mortar-monkey": () => monkey({
    suit: { main: "#6d6a3a", dark: "#474522" },
    hat: helmet("#7d8a3c", "#525c22", "#b3c063") + line("M22 34l16-18M30 37l22-28M44 34l20-25M58 33l17-18M70 34l12-10M24 24l22 12M36 14l30 20M54 8l30 18", "#414a1b", 1.500),
    front: p("M52 102l6-14 30-4 10 18z", "#4d3a24") + p("M62 92l-6-34 24-8 14 34z", "#59653c") + s("M62 90l-5-31 8-3 6 32z", "#86965c") + s("M84 85L74 53l6-2 13 33z", "#39431f") + p("M53 56l6-9 14-5 10 3 1 7-9 7-13 4z", "#78875a") + p("M58 54l5-5 10-3 6 2-1 4-7 4-9 2z", "#141a0c"),
  }),

  "dartling-gunner": () => monkey({
    suit: { main: "#5f8230", dark: "#3f5a1c" },
    hat: helmet("#5f9a3c", "#376322", "#92cf62") + p("M38 21l14-4 18 0 10 6-3 5-20-2-18 4z", "#ffb31c") + s("M41 22l12-3 6 0-13 6z", "#fff0a8"),
    front: pole("M66 73l31-8M67 80l31-8M68 87l31-8", "#9aa5ba", 4) + line("M68 72l28-7M69 79l28-7M70 86l28-7", "#dfe6f0", 1.200) + p("M38 82l22-15 14 2 4 20-14 11-22 1z", "#3f6fb5") + s("M41 82l19-13 11 1-15 8-14 9z", "#7fb0ee") + s("M42 99l21-1 13-10-1-5-14 9-20 2z", "#274a80") + p("M76 66l8-2 5 20-8 4z", "#59637a") + fist(44, 84),
  }),

  "wizard-monkey": () => monkey({
    suit: { main: "#6a35c2", dark: "#43208a" },
    hat: p("M4 37l20-9 28-5 30 3 16 9-17 2-28-1-30 5z", "#5127a3") + s("M6 37l19-8 27-4 28 3-25 2-30 5z", "#8a5be8") + p("M24 33l8-15 4-13 14-6 6 7 12 7 12 17-26 3-16 1z", "#6a35c2") + s("M27 32l8-13 4-12 8-4-5 14-5 14z", "#9d72f2") + p("M24 33l3-7 22-3 26 1 5 7-28 3z", "#ffc93c") + p("M49 24l5-3 5 3-1 7-8 1z", "#ff5fb0"),
    front: spark(82, 78, 17, "#ff5fd0") + spark(82, 78, 11, "#ffc4f2") + `<circle cx="82" cy="78" r="5" fill="#fff" stroke="none"/>` + fist(62, 88),
  }),

  "super-monkey": () => monkey({
    behind: p("M36 66L8 84l-4 20h92l-4-22-24-16z", "#d8321f") + s("M36 68L10 85l-4 18h14z", "#97190c"),
    suit: { main: "#2672d8", dark: "#164a98" },
    hat: p("M18 48l2-20 14-16 20-7 20 4 13 14 4 18-6 9-2-12-7-8-9 1-6 8-8-7-10-1-9 8-2 12-6 8z", "#2672d8") + s("M33 15l21-8 14 3-15 2-18 7-9 16 0-8z", "#7db5ff") + s("M19 47l2-18 5-6 0 20-3 11z", "#164a98") + p("M44 12l11-4 11 3-1 8-10 6-10-5z", "#ffc93c") + s("M49 14l6-2 6 2-1 4-5 3-5-3z", "#d8321f"),
    front: p("M42 84l12-5 13 4-2 11-11 8-11-7z", "#ffc93c") + s("M47 86l7-3 8 3-1 6-7 5-6-4z", "#d8321f"),
  }),

  "ninja-monkey": () => monkey({
    suit: { main: "#c42a1c", dark: "#85150b" }, mouth: false,
    hat: p("M17 48l3-20 14-16 20-7 20 4 13 14 4 19-4 1-4-9-13-4-16 1-17 5-12 12z", "#d8321f") + s("M33 15l21-8 14 3-15 2-18 8-9 14 0-8z", "#ff7d62") + p("M20 38l15-8 19-4 19 0 13 6 1 6-14-4-19 1-19 5-14 7z", "#2b2d3a") + p("M48 26l13-1 1 9-13 2z", "#c8d0dd") + p("M22 38L6 30l2 9-8 5 12 2 9 1z", "#2b2d3a"),
    front: p("M29 60l17 4 13 1 14-3 11-7-3 12-9 8-14 4-15-1-10-8z", "#d8321f") + s("M31 62l15 4 3 11-5 0-8-6z", "#97190c") +
      at(80, 84, 12, p("M0-18l5 12 13 6-13 5-5 13-5-13-13-5 13-6z", "#b5bfce") + s("M0-15l4 10-4 5-3-4zM15 0L5 4 0 0l4-4z", "#eef2f7") + `<circle r="3" fill="#34110a" stroke="none"/>`) + fist(58, 88),
  }),

  alchemist: () => monkey({
    suit: { main: "#e9e4f2", dark: "#a89fbd" }, eyes: false,
    hat: p("M22 30L8 18l17 1-4-15 16 8 6-13 9 11L66-1l2 14 17-5-5 15 14 3-14 8-14-11-14-4-15 4-11 9z", "#f7f4ff") + s("M23 27l-7-6 11 1-3-12 11 8 3-6 4 6-11 4z", "#bdb1d8") + goggles("#c08a35", "#8cf25a", "#efffe0"),
    front: p("M72 60h14v10l11 20-4 11H65l-4-11 11-20z", "#dff6ff") + s("M67 84h24l5 8-3 8H66l-4-8z", "#a43be0") + s("M69 85h10l-6 14h-6l-3-7z", "#d48cff") + p("M69 56h20v6H69z", "#b98a4e") + line("M78 91v.1M85 95v.1M83 78v.1", "#fff", 4) + fist(54, 84),
  }),

  druid: () => monkey({
    suit: { main: "#3f8d2c", dark: "#265c19" },
    hat: p("M17 50l1-22 12-16 18-9 12-5 1 9 14 3 12 14 2 18-8-9-9-7-14-1-12-5-8 9-12 6z", "#f3e3a0") + s("M30 15l18-9 8-3-9 12-12 10-9 14-1-12z", "#fff7d0") + s("M70 13l10 4 6 10 2 12-8-9-8-5z", "#cdb565") + p("M50 11L37 2l16-4 14 4-3 8z", "#58b533") + s("M41 2l12-2 7 2-8 4z", "#9ce36a") + p("M66 12l6-10 12 1-5 10z", "#3f9422"),
    front: p("M30 78l14-5 12 4 12-4 10 5-9 12-14 4-15-4z", "#6cc43c") + s("M33 79l11-4 8 4-9 9z", "#a8ec72") + p("M50 80l5-3 5 3-1 7-7 1z", "#ffb31c") + pole("M88 102L80 58", "#9a6732", 4) + p("M72 58l4-12 8-4 6 9-4 10-8 3z", "#58d0ff") + s("M76 56l2-8 5-3 0 8z", "#e0f8ff"),
  }),

  mermonkey: () => monkey({
    c: SEA, ink: "#052f33",
    behind: p("M22 54L4 34l0 16-3 8 5 8 1 12zM84 48l14-16-1 14 3 8-5 8z", "#ff7fb0"),
    hat: p("M22 33l2-25 13 11L46 0l10 14L70 0l2 17 14-7-1 21-14-9-17-2-17 4z", "#ff9cc2") + s("M26 29l1-16 9 9 8-15-4 16-8 4z", "#ffd3e4") + line("M46 6l4 14M69 6l-3 14M82 15l-5 10", "#c84a82", 1.800) + p("M50 19l6-4 6 4-1 7-9 1z", "#ffe27a"),
    front: p("M32 80l11-5 12 4 12-4 9 5-9 8-12 3-13-3z", "#ffe0a8") + at(20, 22, 0, pole("M86 102L78 62", "#ffc93c", 4, "#052f33") + pole("M65 62q0-8-2-13M78 62l-3-19M91 56q-2-7-5-12M65 62l26-6", "#ffc93c", 3.500, "#052f33"), 0.85) + fist(70, 84, SEA),
  }),

  skywarden: () => monkey({
    behind: p("M30 66L2 58l6-7-8-8 12 0-6-12 14 8 6-14 12 28zM74 66l24-12-6-5 7-9-11 1 4-12-12 8-8-12z", "#dff1fb") + s("M30 64L6 57l7-6-5-6 14 5z", "#9cc4dc"),
    suit: { main: "#2c6fae", dark: "#194777" },
    hat: p("M16 56l2-27 15-17 21-11 20 8 14 14 4 24-7-5-4-12-12-8-15-1-16 6-9 12-1 14z", "#2f86c9") + s("M33 15l21-12 12 6-13 4-18 8-9 14 0-8z", "#8fd0f7") + s("M17 55l2-25 6-8 1 18-3 14z", "#194777") + p("M47 17l8-8 8 7-7 8z", "#ffe27a"),
    front: pole("M60 100q34-8 34-50", "#b98a4e", 5) + line("M60 100L94 50", "#eef6ff", 1.800) + dart(76, 80, -42, 0.9) + fist(64, 84),
  }),

  "banana-farm": () => {
    const palm = (x, y, size) => at(x, y, 0,
      pole("M0 26q-3-12 0-24", "#a06a35", 6) + p("M0 2q-18-16-32-2 10 10 32 8zM0 2q20-16 33-1-12 10-33 7z", "#2f9a2b") + s("M-2 3q-14-9-27-3 12 4 27 6zM2 3q14-8 27-2-12 4-27 4z", "#6fd24a") +
      p("M0 3Q-22-8-18-24-2-16 4 2zM0 3Q22-8 19-23 3-16-4 2z", "#3cae32") + s("M-1 0Q-16-9-15-20-6-12-1 0zM1 0Q16-9 16-19 7-12 1 0z", "#8fe45f") +
      p("M-5 5l-8 10 4 5 8-6 1-9zM3 5l7 10-3 6-8-6-1-10z", "#ffd92e") + s("M-6 7l-5 8 2 2 5-7z", "#fff3a0"), size);
    return svg(palm(32, 32, 0.95) + palm(70, 34, 0.9) + p("M8 62l34-10 50 6-36 12z", "#5a3a1c") + s("M14 62l29-8 42 5-30 9z", "#3b2410") + palm(50, 40, 1.1) +
      p("M8 62l48 8v28L10 88z", "#b87a3d") + s("M9 63l46 8v7L9 70z", "#dda563") + line("M9 75l46 9", "#7c4c1f", 2) + p("M56 70l36-12-2 28-34 12z", "#8e5a29") + line("M57 84l34-12", "#5f3914", 2));
  },

  "spike-factory": () => {
    const ball = (x, y, size) => at(x, y, 10, Array.from({ length: 8 }, (_, i) => `<g transform="rotate(${i * 45})">${p("M-5-9L0-20 5-9z", "#c5cedb")}</g>`).join("") + `<circle r="11" fill="#3a4256"/>` + s("M-7-4l6-5 5 1-7 5-3 4z", "#7d8aa8"), size);
    return svg(ball(52, 20, 0.95) + p("M8 84l4-28 16-20 22-6 24 6 15 20 4 28-13 12-30 5-31-5z", "#e9edf3") + s("M10 83l4-26 15-19 8-2-9 20-3 36-5 3z", "#b2bccb") + s("M36 35l14-3 22 5 8 10-18-8z", "#fff") + s("M80 95l11-11-3-25-8 10z", "#c9d2de") +
      p("M30 40l8-7 14-3 15 3 8 7-9 7-15 3-14-3z", "#8a95a8") + p("M36 40l6-4 10-2 10 2 6 4-6 4-11 2-9-2z", "#12151f") +
      p("M34 70l8-11 12-2 11 4 5 11-6 11-12 4-12-4z", "#2b3040") + p("M40 70l5-7 9-1 7 3 3 7-4 7-8 2-8-3z", "#ffb31c") + s("M43 70l4-5 7-1-6 10z", "#fff0a0") + p("M74 66l12-3 5 15-11 5z", "#5c6679") + p("M8 76l8-10 8 3-2 16-10 1z", "#5c6679"));
  },

  "monkey-village": () => svg(
    p("M22 62l28 8v30l-26-6z", "#b8793b") + p("M50 70l29-8-2 32-27 6z", "#8c5526") + line("M31 65v31M40 68v30M60 68v30M70 65v31", "#6b3d17", 1.800) + p("M36 98V80l7-6 7 3v23z", "#3a1c0b") +
    p("M6 66l16-20 28-8 28 8 17 18-19 2-26 10-26-9z", "#e0a93a") + s("M9 65l14-17 27-8-9 16-17 12z", "#ffd97a") + s("M78 48l15 15-17 2-14 6z", "#a87420") + line("M30 48l-8 18M42 44l-5 28M56 44l3 29M68 48l7 18", "#a06c1c", 1.800) +
    p("M30 42l20 5 20-5v-10H30z", "#b8793b") + p("M36 34h8v8l-8-2zM56 34h8v6l-8 2z", "#3a1c0b") + p("M20 36l12-16 18-8 18 8 13 15-13 1-18 6-17-5z", "#edb845") + s("M23 35l10-13 17-8-6 12-13 10z", "#ffe595") + line("M38 22l-5 14M50 16v24M62 22l6 13", "#a06c1c", 1.800) +
    pole("M50 13V1", "#8d5a2b", 3) + p("M51 1l20 4-20 8z", "#e2402f")),

  "engineer-monkey": () => monkey({
    suit: { main: "#3d6fb0", dark: "#25487a" },
    hat: p("M18 40l3-15 14-12 19-6 19 3 13 12 4 14-18-6-22 0z", "#ffc61c") + s("M33 16l21-7 13 2-14 3-18 8-9 10 1-5z", "#fff0a0") + p("M45 9l10-5 10 3 1 22-20 2z", "#ffdc5a") + p("M8 44l12-9 34-7 34 5 8 7-2 4-19-5-22-1-25 5-19 5z", "#e59a0a"),
    front: p("M46 88l20-14 22-3 8 8-3 8-20 4-10 12H48z", "#e2402f") + s("M49 88l18-12 20-3 4 4-22 4-18 12z", "#ff8a6a") + p("M86 73l12-3 1 11-9 3z", "#5c6679") + p("M66 72l5-12 9 1 3 10z", "#59637a") + fist(50, 88) + line("M30 76l8 26M72 74l-2 8", "#ffc61c", 4),
  }),

  "beast-handler": () => monkey({
    suit: { main: "#7a4a22", dark: "#4c2c10" },
    behind: p("M28 30L10 14 8-2l12 10 18 12zM74 24l12-12 6-14 4 16-12 22z", "#fff0cf") + s("M26 27L12 13 10 3l10 8z", "#cfae78"),
    hat: p("M15 58l1-30 17-17 21-8 21 5 14 15 4 26-8-5-4-12-12-9-15-1-17 6-9 13-1 16z", "#c98532") + s("M33 14l21-8 14 3-15 2-18 8-9 14-2-6z", "#f2bd68") + s("M34 24l7-4 3 5-6 4zM55 12l7 1-1 6-7-1zM72 20l6 4-3 5-6-4zM24 38l5-2 1 7-5 2zM83 34l4 4-1 7-4-4zM46 12l4-2 2 5-4 1z", "#5a3210") + p("M38 30l5 10 5-11zM52 27l4 9 5-9zM66 28l3 9 5-6z", "#fff"),
    front: at(26, 30, 0, pole("M88 102L78 54", "#8d5a2b", 5) + p("M66 54l4-14 10-6 10 5 2 12-12 8z", "#e9dcc0") + s("M72 46l5-2 1 5-5 2zM82 43l5-1 1 5-5 1z", "#34110a") + line("M74 56l10-3", "#34110a", 2), 0.78) + p("M32 78l6 11 5-9zM46 81l6 11 5-11zM60 80l6 9 4-11z", "#fff0cf") + fist(68, 84),
  }),

  bloonscrapper: () => monkey({
    front: pole("M36 78l10 14", "#5cff6a", 6) + line("M37 78l8 11", "#d6ffd2", 2) + pole("M84 62l-5 13", "#5cff6a", 6) + line("M84 62l-4 10", "#d6ffd2", 2) +
      p("M40 88l16-10 20-4 6 8-8 14-26 4z", "#2f7fcb") + s("M43 88l14-8 18-4 2 3-30 13z", "#7fc0f5") + `<circle cx="47" cy="94" r="9" fill="#39414f"/><circle cx="47" cy="94" r="4" fill="#75819a"/>` +
      p("M62 82l34-12 3 30-30 4z", "#2f86d6") + s("M64 83l31-11 0 4-30 11z", "#8accff") + p("M69 86l22-8 2 19-20 4z", "#123a68") + s("M72 100l20-3-9-9z", "#1d5590") + s("M92 72l3-1 1 8-4 2zM63 96l6 3 0 5-5-1z", "#f0824a") + fist(56, 78),
  }),
};

export const towerIcon = (id) => (TOWERS[id] ?? (() => monkey({})))();

// ---------- Bloons ----------

function bloon(fill, edge, marks = "") {
  return svg(p("M45 84h10l5 10H40z", fill) + p("M50 4c21 0 34 16 34 37 0 23-18 42-34 45-16-3-34-22-34-45C16 20 29 4 50 4z", fill) + marks +
    s("M84 41c0 23-18 42-34 45-10-2-20-10-27-20 26 11 50-6 54-46 5 6 7 13 7 21z", "rgb(0 0 0 / .2)") +
    `<ellipse cx="36" cy="25" rx="7" ry="11" transform="rotate(32 36 25)" fill="#fff" fill-opacity=".9" stroke="none"/><circle cx="26" cy="41" r="3" fill="#fff" fill-opacity=".8" stroke="none"/>`, edge);
}

const BLOONS = {
  Red: () => bloon("#f0321e", "#7c0f05"),
  Blue: () => bloon("#27a3f2", "#0a4a7c"),
  Green: () => bloon("#7bc81e", "#34620a"),
  Yellow: () => bloon("#ffd91c", "#8a6500"),
  Pink: () => bloon("#ff5c97", "#8c1644"),
  Black: () => bloon("#2b2b33", "#000"),
  White: () => bloon("#fafafa", "#6b7480"),
  Lead: () => bloon("#8b95a3", "#333b46", s("M17 34q33 14 66 0v8q-33 14-66 0zM22 60q28 13 56 0l-4 8q-24 9-48 0z", "#5f6977") + line("M32 43v.1M50 47v.1M68 43v.1", "#dbe2ea", 4)),
  Frozen: () => bloon("#9be2ff", "#1f6f9e", line("M50 24v42M32 34l36 22M68 34L32 56", "#fff", 5)),
  Camo: () => bloon("#86b03c", "#2c4210", s("M45 8l16-2 9 8-4 12-14 2-9-8zM18 40l12-5 8 7-3 13-12 2zM54 44l15-5 10 7-4 14-14 3-9-8zM36 66l9-3 6 7-5 10z", "#4a6a22")),
};

export const bloonIcon = (type) => BLOONS[type]();
