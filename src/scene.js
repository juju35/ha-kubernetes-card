// ---------------------------------------------------------------------------
// The header's scene: at the helm of a container ship, a monitor beside the wheel; a container burns when a pod fails
// ---------------------------------------------------------------------------
import { BACKDROP, GRADIENTS, GROUND_TILE, OBJECTS, WALL_TILE } from "./scene-art.js";

// Drawn by day in a 520 × 90 box, whose right half holds the scene and whose 10 px ground is at its bottom. What never
// moves (scene-art.js) ships as images set in the style sheet: the wall and the ground repeat over any width, the
// objects are anchored to the right edge. What moves or tells the state is drawn over them in a light inline SVG, without
// ids: several cards share a page safely. Every animation lasts a divisor of 6 s, so that a 6 s recording loops.
export const SCENE_W = 520;

// A colour by night: the wall (`back`) and the skies go deep blue, the objects are only dimmed, their whites a bit more.
export const nightColour = (hex, back) => {
  const rgb = [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));
  const light = (rgb[0] + rgb[1] + rgb[2]) / 3;
  const sky = rgb[2] - rgb[0] > 22 && light > 172;
  const [keep, to, mix] = back || sky ? [0.3, [22, 36, 70], 0.42] : [light > 205 ? 0.62 : 0.7, [26, 36, 62], 0.13];
  return `#${rgb.map((v, i) => Math.round(v * keep * (1 - mix) + to[i] * mix).toString(16).padStart(2, "0")).join("")}`;
};
const tone = (svg, night, back = false) => (night ? svg.replace(/#[0-9a-f]{6}\b/gi, (hex) => nightColour(hex, back)) : svg);

// The text and line settings every drawing shares.
const PEN = 'stroke-linecap="round" stroke-linejoin="round" font-family="Roboto,Arial,sans-serif" font-weight="700" text-anchor="middle"';
const image = (width, height, body) => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><g ${PEN}>${body}</g></svg>`;
  return `url("data:image/svg+xml,${svg.replace(/"/g, "'").replace(/[%#<>]/g, encodeURIComponent)}")`;
};
const tile = ({ width, back, front }, height, night) => `${image(width, height, tone(back, night, true) + tone(front, night))} right 0 top 0 / ${width}px ${height}px repeat-x`;

const sheets = new Map();
// The style rules of the images, set apart from the header: they are long and change only with the state and the night.
export const sceneStyle = (state, night) => {
  const key = `${state} ${night}`;
  if (!sheets.has(key)) {
    const objects = `<defs>${GRADIENTS}</defs>${OBJECTS.map((part) => part[state] ?? part).join("")}`;
    sheets.set(
      key,
      `  .banner { background: ${tile(WALL_TILE, 80, night)}; }
  .scene-art { background: ${image(SCENE_W, 80, tone(BACKDROP, night, true) + tone(objects, night))} 0 0 / ${SCENE_W}px 80px no-repeat; }
  .strip { background: ${tile(GROUND_TILE, 10, night)}; }`,
    );
  }
  return sheets.get(key);
};

const line = (d, stroke, w, extra = "") => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${w}"${extra}/>`;
const label = (x, y, size, fill, text) => `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}">${text}</text>`;
const block = (x, y, w, h, fill, rx = 0.4) => `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w}" height="${h}" rx="${rx}" fill="${fill}"/>`;

const SUN = `<g class="sun"><path d="${Array.from({ length: 12 }, (_, i) => {
  const [c, s] = [Math.cos((i * Math.PI) / 6), Math.sin((i * Math.PI) / 6)];
  const far = i % 2 ? 10.9 : 9.5;
  return `M${(340 + 7.7 * c).toFixed(1)} ${(12 + 7.7 * s).toFixed(1)}L${(340 + far * c).toFixed(1)} ${(12 + far * s).toFixed(1)}`;
}).join("")}" fill="none" stroke="#ffd45c" stroke-width="1.1"/></g><circle cx="340" cy="12" r="5.5" fill="#ffd25e"/>`;
const NIGHT_SKY = `<circle cx="340" cy="12" r="5" fill="#f1ecd2"/><circle cx="338.4" cy="10.8" r="1.2" fill="#cfc8a6"/><circle cx="341.6" cy="13.6" r="1.4" fill="#cfc8a6"/>${[[264, 8], [272, 18], [328, 5], [354, 6], [360, 17], [272, 30], [424, 5]].map(([x, y], i) => `<circle class="star s${i % 2}" cx="${x}" cy="${y}" r=".6" fill="#ffffff"/>`).join("")}`;
const FLAMES = `<g class="flames">${[0, 1, 2, 3].map((i) => `<path class="f${i % 2}" d="M${409 + 4 * i} 38.5q-2-3 .5-6q2.5 3 .5 6z" fill="${i % 2 ? "#ff7a22" : "#ffb52e"}"/>`).join("")}</g>`;

// The processor and the memory of three nodes at most, eight steps each; nothing on the screen without them.
const gauges = (nodes) =>
  nodes
    .map(({ cpu, ram }, i) => {
      const x = 439 + 23.5 * i;
      const hot = ram > 85;
      const bar = (at, v, fill) => block(at, 29, 6.8, 24, "#22303c", 1.4) + Array.from({ length: Math.max(1, Math.round((v / 100) * 8)) }, (_, k) => block(at + 0.6, 51 - 2.9 * k, 5.6, 2.1, fill)).join("");
      return `${label((x + 9).toFixed(1), 60.4, 7, hot ? "#ffb020" : "#c4d3e0", i + 1)}${bar(x + 1, cpu, "#42a5f5")}${bar(x + 10.5, ram, hot ? "#ffb020" : "#b98be0")}`;
    })
    .join("");

// `state`: "bad" (something fails) or "ok"; `count`: how many things fail; `nodes`: the load of the nodes on the monitor,
// { cpu, ram } in percent.
export const sceneSvg = (state, night, { count = 0, nodes = [] } = {}) => {
  const smoke = night ? "#c3ccd6" : "#6d7a87";
  const grid = line([0, 1, 2, 3].map((i) => `M436 ${27 + 7 * i}h70`).join(""), "#253340", 0.5);
  const idle = nodes.length ? "" : line("M438 45h14l4-9 6 17 5-12 3 4h34", "#4cd964", 1.4, ' class="pulse"');
  const fire = `<g class="smoke">${line("M413 34q-4-3.5 0-7t0-7q1-3-1-5", smoke, 2.6, ' opacity=".5"')}${line("M420 34q-4-3.5 0-7t0-7q1-3-1-5", smoke, 2, ' opacity=".35"')}</g>${FLAMES}`;
  const badge = `<circle cx="429" cy="17" r="8" fill="${state === "bad" ? "#e53935" : "#43a047"}" stroke="#ffffff" stroke-width="1.6"/>${state === "bad" ? label(429, count > 9 ? 19.8 : 20.6, count > 9 ? 8 : 10.5, "#ffffff", count > 99 ? "99" : count) : line("M425 17l3 3 5-6", "#ffffff", 2.2)}`;
  const body = `${night ? NIGHT_SKY : SUN}<g class="screen">${grid}${gauges(nodes)}${idle}</g>${state === "bad" ? fire : ""}${badge}`;
  return `<svg class="scene" viewBox="0 0 ${SCENE_W} 80" aria-hidden="true" focusable="false"><g ${PEN}>${body}</g></svg>`;
};
