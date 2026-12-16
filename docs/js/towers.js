// Reads the tower files. Each tower has its own file, such as towers/magic/druid.json:
// the folder is its type and the file name is its id. A page cannot look inside a folder,
// so towers/index.json lists the files; dev.py keeps that list up to date.

const PATHS = ["Top", "Middle", "Bottom"];
const asType = (folder) => folder[0].toUpperCase() + folder.slice(1);

/**
 * The upgrades of a tower as separate entries. Druid's third upgrade on the middle path is druid-030.
 * Some towers also have a paragon, which comes after all three paths: druid-paragon.
 */
function upgradesOf(tower) {
  const entry = (id, path, tier, code, upgrade) => ({
    id: `${tower.id}-${id}`,
    towerId: tower.id,
    tower: tower.name,
    category: tower.category,
    placement: tower.placement,
    year: tower.year,
    path,
    tier,
    code,
    ...upgrade, // name, cost, range and pops
  });
  const upgrades = tower.upgrades.flatMap((path, p) => path.map((upgrade, i) => {
    const code = PATHS.map((_, other) => (other === p ? i + 1 : 0));
    return entry(code.join(""), PATHS[p], i + 1, code.join("-"), upgrade);
  }));
  if (tower.paragon) upgrades.push(entry("paragon", "Paragon", 6, "Paragon", tower.paragon));
  return upgrades;
}

/** { gameVersion, epoch, towers, upgrades }. The game is about the upgrades. */
export async function loadTowers(getJson) {
  const index = await getJson("towers/index.json");
  const towers = await Promise.all(index.towers.map(async (path) => {
    const [folder, id] = path.split("/");
    return { id, category: asType(folder), ...(await getJson(`towers/${path}.json`)) };
  }));
  return { ...index, towers, upgrades: towers.flatMap(upgradesOf) };
}
