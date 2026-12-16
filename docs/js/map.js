// The map behind the page: towers beside the track, bloons that follow it, and the
// bloons that fly up after a win. The picture itself is img/map.svg.

import { bloonIcon, towerIcon } from "./icons.js";

const COLOURS = ["Red", "Blue", "Green", "Yellow", "Pink"];
const LAP_SECONDS = 70;
const ON_TRACK = 14;
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const things = document.getElementById("map-things");

function addBloon(className, parent) {
  const bloon = document.createElement("div");
  bloon.className = className;
  bloon.innerHTML = bloonIcon(COLOURS[Math.floor(Math.random() * COLOURS.length)]);
  bloon.addEventListener("animationend", () => bloon.remove());
  parent.append(bloon);
  return bloon;
}

/** Sends a bloon along the track, already `progress` (0 to 1) of the way. */
function sendBloon(progress) {
  if (calm.matches || document.hidden) return;
  const bloon = addBloon("track-bloon", things);
  bloon.style.animationDuration = `${LAP_SECONDS}s`;
  bloon.style.animationDelay = `${-progress * LAP_SECONDS}s`;
}

/** Lets one bloon float up the window. */
export function releaseBloon() {
  if (calm.matches || document.hidden) return;
  const bloon = addBloon("win-bloon", document.body);
  bloon.style.left = `${Math.random() * 96}%`;
  bloon.style.animationDuration = `${3.5 + Math.random() * 2.5}s`;
}

/** The picture is 1600 x 900 and always fills the window, so everything on it scales along. */
function fitMap() {
  things.style.scale = Math.max(innerWidth / 1600, innerHeight / 900);
}

export function drawMap() {
  for (const spot of things.querySelectorAll("[data-tower]")) spot.innerHTML = towerIcon(spot.dataset.tower);
  fitMap();
  addEventListener("resize", fitMap);
  for (let i = 1; i < ON_TRACK; i++) sendBloon(i / ON_TRACK);
  setInterval(() => sendBloon(0), (LAP_SECONDS * 1000) / ON_TRACK);
}
