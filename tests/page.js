// Plays the real page inside a frame, the way a player would.

import { dateKey, pickUpgrade } from "../docs/js/daily.js";

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const CLASSIC = "bloondle:v1";
const UNLIMITED = "bloondle:unlimited:v1";
const saved = (name) => JSON.parse(localStorage.getItem(name));

async function until(check, what) {
  for (let i = 0; i < 100; i++) {
    if (check()) return;
    await sleep(50);
  }
  throw new Error(`waited too long for ${what}`);
}

/** A page in a frame, with shortcuts for what a player does and sees. */
async function openPage(hash = "") {
  const frame = document.createElement("iframe");
  frame.width = 1200;
  frame.height = 900;
  frame.src = `../docs/index.html?${Math.random()}${hash}`;
  document.body.append(frame);
  const page = {
    frame,
    get window() { return frame.contentWindow; },
    $: (id) => frame.contentDocument.getElementById(id),
    shown: (id) => Boolean(page.$(id)?.checkVisibility()),
    rows: () => frame.contentDocument.querySelectorAll("#board .row:not(.heads)").length,
    type(text) {
      page.$("guess").focus();
      page.$("guess").value = text;
      page.$("guess").dispatchEvent(new page.window.Event("input", { bubbles: true }));
    },
    press(key) {
      page.$("guess").dispatchEvent(new page.window.KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
    },
    submit: () => page.$("guess-form").requestSubmit(),
    guess(name) {
      page.type(name);
      page.submit();
    },
    ready: () => until(() => frame.contentDocument?.body?.dataset.mode, "the page to start"),
  };
  await page.ready();
  return page;
}

export function pageTests(test, equal, data) {
  const upgrade = (id) => data.upgrades.find((u) => u.id === id);
  const nameOf = (id) => `${upgrade(id).name} ${upgrade(id).tower}`; // with the tower, because a few names are shared
  const wrongNames = (answerId) => ["monkey-village-030", "druid-100", "spike-factory-005", "dart-monkey-400", "ice-monkey-002"]
    .filter((id) => id !== answerId).map(nameOf);

  /** Runs a test with empty storage and closes its pages afterwards. */
  const pageTest = (name, run) => test(name, async () => {
    localStorage.clear();
    try {
      await run();
    } finally {
      document.querySelectorAll("iframe").forEach((frame) => frame.remove());
      localStorage.clear();
    }
  });
  const dailyAnswer = async () => {
    const overrides = await (await fetch("../docs/towers/overrides.json")).json();
    return pickUpgrade(data, overrides, dateKey(new Date()));
  };

  pageTest("the menu offers Classic and Unlimited", async () => {
    const page = await openPage();
    equal([page.shown("menu"), page.shown("game")], [true, false]);
    equal([...page.$("menu").querySelectorAll("a")].map((a) => a.getAttribute("href")), ["#classic", "#unlimited"]);
    page.$("menu").querySelector("a[href='#unlimited']").click();
    await until(() => page.shown("guess-form"), "Unlimited to open");
    equal(page.shown("menu"), false);
  });

  pageTest("the Guess button takes the highlighted upgrade", async () => {
    const page = await openPage("#classic");
    page.type("monkey");
    page.press("ArrowDown");
    page.press("ArrowDown");
    const highlighted = page.$("options").querySelector("[aria-selected='true'] .option-name").textContent;
    page.$("guess").blur(); // what a click on the button does first
    page.submit();
    equal(upgrade(saved(CLASSIC).game.guesses[0]).name, highlighted);
  });

  pageTest("a guess shows its name, its tower as right or wrong, and the total paid for it", async () => {
    const page = await openPage("#unlimited");
    const { answerId } = saved(UNLIMITED).round;
    page.guess("perma spikes");
    const [row] = page.$("board").querySelectorAll(".row:not(.heads)");
    const tiles = [...row.children];
    equal(tiles.length, 9);
    equal(tiles[0].querySelector(".caption").textContent, "Perma-Spike");
    equal(tiles[0].classList.contains("hit"), upgrade(answerId).towerId === "spike-factory");
    equal(tiles[0].classList.contains("miss"), upgrade(answerId).towerId !== "spike-factory");
    equal([4, 5, 6].map((i) => tiles[i].querySelector("span:not(.mark)").textContent), ["Bottom", "5", "$43,740"]);
  });

  pageTest("the page talks about towers; upgrades are only what a tower has", async () => {
    const page = await openPage("#unlimited");
    page.guess("perma spike");
    const text = [...page.frame.contentDocument.querySelectorAll("h2, button, .plank, .prompt p, label, .win p, .yesterday")]
      .map((part) => part.textContent).join(" ");
    equal(/upgrade/i.test(`${text} ${page.$("guess").placeholder} ${page.$("status").textContent}`), false);
    equal(/new tower/i.test(page.$("new-round").textContent), true);
  });

  const listed = (page) => [...page.$("options").querySelectorAll(".option-name, .option-tower")].map((line) => line.textContent).join(" | ");
  const heads = (page) => [...page.frame.contentDocument.querySelectorAll("#board .head")].map((head) => head.textContent);

  pageTest("hard mode hides the path, the upgrades and the codes, and is remembered", async () => {
    let page = await openPage("#unlimited");
    page.type("perma spike");
    equal(listed(page), "Perma-Spike | Spike Factory 0-0-5");
    page.submit();
    equal([page.$("hard-mode").getAttribute("aria-checked"), heads(page).length], ["false", 9]);
    page.$("hard-mode").click();
    equal(page.$("hard-mode").getAttribute("aria-checked"), "true");
    equal(heads(page), ["Tower", "Type", "Placement", "Release year", "Total cost", "Range", "Can pop"]); // at once, for old guesses too
    equal(page.$("board").querySelector(".row:not(.heads)").children.length, 7);
    page.type("super mines");
    equal(listed(page), "Super Mines | Spike Factory");
    page = await openPage("#classic");
    equal(page.$("hard-mode").getAttribute("aria-checked"), "true");
    page.$("hard-mode").click();
    page.type("super mines");
    equal(listed(page), "Super Mines | Spike Factory 5-0-0");
  });

  pageTest("hard mode does not show that a guess is a paragon", async () => {
    const page = await openPage("#unlimited");
    page.$("hard-mode").click();
    page.type("apex plasma");
    equal(listed(page), "Apex Plasma Master | Dart Monkey");
    page.submit();
    equal(page.frame.contentDocument.querySelectorAll("#game .paragon").length, 0);
    page.$("hard-mode").click();
    equal(page.frame.contentDocument.querySelectorAll("#game .caption.paragon").length, 1);
  });

  pageTest("in hard mode, another tower with the same clues is clearly not the answer", async () => {
    localStorage.setItem("bloondle:hard:v1", "true");
    localStorage.setItem(UNLIMITED, JSON.stringify({ round: { answerId: "monkey-sub-010", guesses: [] }, guessCounts: {} }));
    const page = await openPage("#unlimited");
    page.guess("twin guns");
    equal(page.$("board").querySelectorAll(".tile:not(.hit)").length, 0);
    equal(page.$("status").textContent, "Twin Guns: all 7 clues right, but it's another tower!");
    equal(page.shown("guess-form"), true);
    page.guess("barbed darts");
    await until(() => page.shown("win"), "the win");
  });

  pageTest("a game counts as hard only if it was hard from start to end", async () => {
    const [first, second] = wrongNames(await dailyAnswer());
    const page = await openPage("#classic");
    page.$("hard-mode").click();
    page.guess(first);
    equal(saved(CLASSIC).game.hard, true);
    page.$("hard-mode").click(); // a look at the other columns
    page.$("hard-mode").click();
    page.guess(second);
    equal(saved(CLASSIC).game.hard, false);
  });

  pageTest("looking at the other columns through Unlimited counts too", async () => {
    const page = await openPage("#classic");
    page.$("hard-mode").click();
    page.guess(wrongNames(await dailyAnswer())[0]);
    page.window.location.hash = "#unlimited";
    await until(() => page.frame.contentDocument.body.dataset.mode === "unlimited", "Unlimited");
    page.$("hard-mode").click();
    page.window.location.hash = "#classic";
    await until(() => page.frame.contentDocument.body.dataset.mode === "classic", "Classic");
    equal(saved(CLASSIC).game.hard, false);
  });

  pageTest("switching hard mode after a win keeps one countdown", async () => {
    const page = await openPage("#unlimited");
    page.guess(nameOf(saved(UNLIMITED).round.answerId));
    await until(() => page.shown("win"), "the win");
    const before = page.$("next-round").textContent;
    page.$("hard-mode").click();
    equal([page.$("next-round").textContent, page.shown("win"), heads(page).length], [before, true, 7]);
  });

  pageTest("the page never mentions Purple bloons", async () => {
    const page = await openPage("#classic");
    page.guess("perma spike");
    equal(/purple/i.test(page.frame.contentDocument.body.textContent), false);
    equal([...page.$("legend-list").children].map((li) => li.textContent), ["Black", "White", "Lead", "Frozen", "Camo"]);
  });

  pageTest("after Escape, Enter shows the list again instead of guessing", async () => {
    const page = await openPage("#classic");
    page.type("monkey");
    page.press("Escape");
    equal(page.shown("options"), false);
    page.submit();
    equal([page.shown("options"), page.rows()], [true, 0]);
  });

  pageTest("a win in one tab reaches the other tab, and is not lost", async () => {
    const answer = await dailyAnswer();
    const [one, two] = [await openPage("#classic"), await openPage("#classic")];
    one.guess(nameOf(answer));
    await until(() => two.shown("win"), "the other tab to show the win");
    two.guess(wrongNames(answer)[0]);
    equal([saved(CLASSIC).stats.wins, saved(CLASSIC).game.guesses], [1, [answer]]);
  });

  pageTest("finishing after midnight still shows the win, then offers the new tower", async () => {
    const answer = await dailyAnswer();
    const page = await openPage("#classic");
    page.$("guess").focus(); // the player is already on the page when midnight passes
    await sleep(300);
    const RealDate = page.window.Date;
    page.window.Date = class extends RealDate {
      constructor(...args) {
        if (args.length) super(...args);
        else super(RealDate.now() + 86_400_000);
      }
      static now() { return RealDate.now() + 86_400_000; }
    };
    page.window.samePage = true;
    page.guess(nameOf(answer));
    await until(() => page.shown("win"), "the win");
    await sleep(2500);
    equal([page.window.samePage, page.shown("win"), page.shown("play-new"), page.shown("share")], [true, true, true, true]);
  });

  pageTest("Unlimited starts a new round after a win and leaves Classic alone", async () => {
    const page = await openPage("#unlimited");
    const { answerId } = saved(UNLIMITED).round;
    page.guess(wrongNames(answerId)[0]);
    page.guess(nameOf(answerId));
    await until(() => page.shown("next-round"), "the Next tower button");
    equal([page.rows(), page.shown("guess-form"), page.shown("share")], [2, false, false]);
    page.$("next-round").click();
    equal([page.rows(), page.shown("guess-form"), page.shown("win")], [0, true, false]);
    const now = saved(UNLIMITED);
    equal([now.guessCounts, now.round.guesses, now.round.answerId === answerId], [{ 2: 1 }, [], false]);
    equal(saved(CLASSIC)?.stats.wins ?? 0, 0);
  });

  pageTest("a few seconds after a win, Unlimited starts a new round by itself", async () => {
    const page = await openPage("#unlimited");
    const { answerId } = saved(UNLIMITED).round;
    page.guess(nameOf(answerId));
    await until(() => page.shown("win"), "the win");
    await sleep(3000);
    equal([page.shown("win"), saved(UNLIMITED).round.answerId], [true, answerId]); // time to enjoy it
    await sleep(8000);
    equal([page.shown("win"), page.shown("guess-form"), page.rows()], [false, true, 0]);
    equal([saved(UNLIMITED).round.answerId === answerId, saved(UNLIMITED).guessCounts], [false, { 1: 1 }]);
  });

  pageTest("the new round waits while the player looks at the stats or at Classic", async () => {
    const page = await openPage("#unlimited");
    const { answerId } = saved(UNLIMITED).round;
    page.guess(nameOf(answerId));
    await until(() => page.shown("win"), "the win");
    page.$("open-stats").click();
    await sleep(12000);
    equal([page.$("stats").open, saved(UNLIMITED).round.answerId], [true, answerId]);
    page.$("stats").close();
    page.window.location.hash = "#classic";
    await sleep(12000);
    equal([page.shown("guess-form"), saved(UNLIMITED).round.answerId], [true, answerId]);
  });

  pageTest("the New tower button resets the round, names the old answer and counts no win", async () => {
    const page = await openPage("#unlimited");
    const { answerId } = saved(UNLIMITED).round;
    page.guess(wrongNames(answerId)[0]);
    page.$("new-round").click();
    equal([page.rows(), page.shown("guess-form"), page.shown("win")], [0, true, false]);
    equal(page.$("status").textContent.includes(upgrade(answerId).name), true);
    const now = saved(UNLIMITED);
    equal([now.guessCounts, now.round.guesses, now.round.answerId === answerId], [{}, [], false]);
    page.guess(nameOf(now.round.answerId));
    await until(() => page.shown("win"), "the win");
    equal(page.shown("new-round"), false); // the win has its own button
    page.window.location.hash = "#classic";
    await sleep(300);
    equal([page.shown("guess-form"), page.shown("new-round")], [true, false]); // Classic has one answer a day
  });

  pageTest("an Unlimited round is still there after a reload", async () => {
    const first = await openPage("#unlimited");
    const { answerId } = saved(UNLIMITED).round;
    first.guess(wrongNames(answerId)[3]);
    const second = await openPage("#unlimited");
    equal([second.rows(), saved(UNLIMITED).round.answerId], [1, answerId]);
  });

  pageTest("leaving during the win animation does not show it in the other mode", async () => {
    const page = await openPage("#unlimited");
    page.guess(nameOf(saved(UNLIMITED).round.answerId));
    page.window.location.hash = "#classic";
    await sleep(3500);
    equal([page.shown("win"), page.shown("guess-form")], [false, true]);
  });

  pageTest("a dialog closes from outside, not from its own edge", async () => {
    const page = await openPage();
    page.$("open-help").click();
    const help = page.$("help");
    await sleep(500);
    const { left, top } = help.getBoundingClientRect();
    const click = (x, y) => help.dispatchEvent(new page.window.MouseEvent("click", { clientX: x, clientY: y, bubbles: true }));
    click(left + 8, top + 60);
    equal(help.open, true);
    click(left - 20, top + 60);
    equal(help.open, false);
  });
}
