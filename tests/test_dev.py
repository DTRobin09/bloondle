"""Checks on dev.py: the daily pick and the commands that change it."""
import contextlib
import http.client
import io
import json
import shutil
import socket
import sys
import tempfile
import threading
import unittest
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import date, timedelta
from pathlib import Path
from unittest import mock

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
import dev  # noqa: E402

DATA = dev.load_towers(ROOT / "docs" / "towers")
EPOCH = date.fromisoformat(DATA["epoch"])


def key(day):
    return (EPOCH + timedelta(days=day)).isoformat()


class DailyPick(unittest.TestCase):
    def test_each_cycle_uses_every_upgrade_once(self):
        n = len(DATA["upgrades"])
        for cycle in range(5):
            picks = [dev.pick_upgrade(DATA, {}, key(cycle * n + i)) for i in range(n)]
            self.assertEqual(len(set(picks)), n, f"cycle {cycle}")

    def test_never_the_same_upgrade_two_days_running(self):
        small = {**DATA, "upgrades": DATA["upgrades"][:6]}  # few upgrades, so cycles change often
        picks = [dev.pick_upgrade(small, {}, key(d)) for d in range(6 * 400)]
        self.assertFalse([i for i in range(1, len(picks)) if picks[i] == picks[i - 1]])

    def test_order_in_the_files_does_not_matter(self):
        flipped = {**DATA, "upgrades": DATA["upgrades"][::-1]}
        self.assertEqual(dev.pick_upgrade(DATA, {}, key(5)), dev.pick_upgrade(flipped, {}, key(5)))

    def test_override_wins_only_on_its_day(self):
        normal = dev.pick_upgrade(DATA, {}, key(3))
        other = next(u["id"] for u in DATA["upgrades"] if u["id"] != normal)
        self.assertEqual(dev.pick_upgrade(DATA, {key(3): other}, key(3)), other)
        self.assertEqual(dev.pick_upgrade(DATA, {key(4): other}, key(3)), normal)

    def test_override_naming_a_missing_upgrade_is_ignored(self):
        self.assertEqual(
            dev.pick_upgrade(DATA, {key(3): "gone"}, key(3)), dev.pick_upgrade(DATA, {}, key(3))
        )

    def test_matches_the_shared_fixture(self):
        fixture = json.loads((ROOT / "tests" / "picks.json").read_text(encoding="utf-8"))
        picks = fixture["picks"]
        self.assertGreaterEqual(len(picks), 60)
        self.assertEqual({k: dev.pick_upgrade(fixture, {}, k) for k in picks}, picks)


class TowerFolder(unittest.TestCase):
    """Each test gets its own copy of docs/towers, without any changed days."""

    def setUp(self):
        self.dir = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self.dir)
        shutil.copytree(ROOT / "docs" / "towers", self.dir, dirs_exist_ok=True)
        (self.dir / "overrides.json").unlink()


class TowerFiles(TowerFolder):
    def index(self):
        return json.loads((self.dir / "index.json").read_text(encoding="utf-8"))

    def test_the_folder_is_the_type_and_the_file_name_is_the_id(self):
        towers = {t["id"]: t for t in dev.load_towers(self.dir)["towers"]}
        self.assertEqual(towers["druid"]["category"], "Magic")
        self.assertEqual(towers["banana-farm"]["category"], "Support")
        self.assertEqual(towers["druid"]["name"], "Druid")

    def test_an_upgrade_id_is_the_tower_and_its_code(self):
        upgrades = {u["id"]: u for u in dev.load_towers(self.dir)["upgrades"]}
        self.assertEqual(len(upgrades), 15 * len(DATA["towers"]) + 14)  # and 14 paragons
        self.assertEqual(
            [(upgrades[i]["name"], upgrades[i]["tower"]) for i in ("spike-factory-005", "druid-100")],
            [("Perma-Spike", "Spike Factory"), ("Hard Thorns", "Druid")],
        )

    def test_a_new_tower_file_is_added_to_the_index(self):
        shutil.copy(self.dir / "magic" / "druid.json", self.dir / "support" / "new-tower.json")
        dev.update_index(self.dir)
        self.assertIn("support/new-tower", self.index()["towers"])
        self.assertIn("magic/druid", self.index()["towers"])
        self.assertEqual(self.index()["epoch"], DATA["epoch"])

    def test_a_removed_tower_file_leaves_the_index(self):
        (self.dir / "magic" / "druid.json").unlink()
        dev.update_index(self.dir)
        self.assertNotIn("magic/druid", self.index()["towers"])

    def test_an_index_that_is_right_is_left_alone(self):
        before = (self.dir / "index.json").stat().st_mtime_ns
        dev.update_index(self.dir)
        self.assertEqual((self.dir / "index.json").stat().st_mtime_ns, before)

    def test_a_typo_in_a_tower_file_is_reported_by_name(self):
        (self.dir / "magic" / "druid.json").write_text("{oops", encoding="utf-8")
        out = io.StringIO()
        with contextlib.redirect_stdout(out):
            code = dev.main(["today"], tower_dir=self.dir, today=key(3))
        self.assertEqual(code, 1)
        self.assertIn("druid.json", out.getvalue())

    def test_files_saved_by_notepad_or_powershell_are_read(self):
        # Both can put an invisible mark (a BOM) at the start of the file.
        druid = self.dir / "magic" / "druid.json"
        druid.write_text(druid.read_text(encoding="utf-8"), encoding="utf-8-sig")
        self.assertEqual(len(dev.load_towers(self.dir)["towers"]), len(DATA["towers"]))
        (self.dir / "overrides.json").write_text('{"2027-01-01": "druid-100"}', encoding="utf-8-sig")
        self.assertEqual(dev.load_overrides(self.dir), {"2027-01-01": "druid-100"})


class Commands(TowerFolder):
    def setUp(self):
        super().setUp()
        self.today = key(10)

    def run_dev(self, *args):
        out = io.StringIO()
        with contextlib.redirect_stdout(out), contextlib.redirect_stderr(out):
            code = dev.main(list(args), tower_dir=self.dir, today=self.today)
        return code, out.getvalue()

    def overrides(self):
        return json.loads((self.dir / "overrides.json").read_text(encoding="utf-8"))

    def current(self):
        return dev.pick_upgrade(DATA, dev.load_overrides(self.dir), self.today)

    def test_reroll_always_changes_the_upgrade(self):
        for _ in range(60):
            before = self.current()
            code, _out = self.run_dev("reroll")
            self.assertEqual(code, 0)
            self.assertNotEqual(self.current(), before)

    def test_reroll_keeps_the_answer_secret_unless_asked(self):
        names = {u["id"]: u["name"] for u in DATA["upgrades"]}
        _, quiet = self.run_dev("reroll")
        self.assertNotIn(names[self.current()], quiet)
        _, loud = self.run_dev("reroll", "--show")
        self.assertIn(names[self.current()], loud)

    def test_reroll_keeps_other_days(self):
        (self.dir / "overrides.json").write_text(json.dumps({key(9): "druid-100"}), encoding="utf-8")
        self.run_dev("reroll")
        self.assertEqual(self.overrides()[key(9)], "druid-100")

    def test_set_accepts_loose_names(self):
        for typed, expected in [
            ("Perma-Spike", "spike-factory-005"), ("perma spikes", "spike-factory-005"),
            ("permaspike", "spike-factory-005"), ("SPIKE O PULT", "dart-monkey-300"),
            ("moar glaives", "boomerang-monkey-400"), ("pouakai", "beast-handler-005"),
            ("carrier flagship", "monkey-buccaneer-500"), ("spike-factory-005", "spike-factory-005"),
            ("spike factory 0-0-5", "spike-factory-005"), ("druid 030", "druid-030"),
            ("apex plasma master", "dart-monkey-paragon"), ("dart paragon", "dart-monkey-paragon"),
        ]:
            with self.subTest(typed):
                code, out = self.run_dev("set", typed)
                self.assertEqual((code, self.current()), (0, expected), out)

    def test_set_works_without_quotes(self):
        code, _ = self.run_dev("set", "Perma", "Spike")
        self.assertEqual((code, self.current()), (0, "spike-factory-005"))

    def test_an_exact_name_beats_longer_ones(self):
        self.run_dev("set", "juggernaut")  # and not Ultra-Juggernaut
        self.assertEqual(self.current(), "dart-monkey-400")

    def test_a_shared_name_needs_the_tower_too(self):
        code, out = self.run_dev("set", "faster reload")
        self.assertEqual(code, 1)
        self.assertIn("Faster Reload (Bomb Shooter), Faster Reload (Mortar Monkey)", out)
        code, _ = self.run_dev("set", "faster reload mortar")
        self.assertEqual((code, self.current()), (0, "mortar-monkey-010"))

    def test_set_rejects_unknown_names_and_whole_towers(self):
        before = self.current()
        for typed, hint in [("quincy", "No tower"), ("...", "No tower"), ("spike factory", "Perma-Spike")]:
            with self.subTest(typed):
                code, out = self.run_dev("set", typed)
                self.assertEqual(code, 1)
                self.assertIn(hint, out)
                self.assertEqual(self.current(), before)

    def test_reset_restores_the_normal_upgrade(self):
        normal = self.current()
        self.run_dev("reroll")
        self.run_dev("reset")
        self.assertEqual(self.current(), normal)

    def test_today_prints_the_upgrade_and_its_tower(self):
        self.run_dev("set", "perma spike")
        self.assertIn(f"Tower for {self.today}: Perma-Spike (Spike Factory)", self.run_dev("today")[1])

    def test_broken_overrides_file_is_treated_as_empty(self):
        (self.dir / "overrides.json").write_text("{oops", encoding="utf-8")
        self.assertEqual(self.run_dev("reroll")[0], 0)
        self.assertEqual(list(self.overrides()), [self.today])


class Serving(unittest.TestCase):
    def test_many_files_can_be_asked_for_at_once(self):
        # The page loads a file per tower. A server that lets too few wait refuses the rest.
        server = dev.make_server(dev.SITE, 0)
        self.addCleanup(server.server_close)
        for _ in range(60):  # nothing is answered yet, so all of these have to wait
            client = socket.create_connection(server.server_address, timeout=5)
            self.addCleanup(client.close)

    def test_files_share_a_connection(self):
        # A new connection for every file is slower, and now and then one of them fails.
        server = dev.make_server(dev.SITE, 0)
        threading.Thread(target=server.serve_forever, daemon=True).start()
        self.addCleanup(server.server_close)
        self.addCleanup(server.shutdown)
        browser = http.client.HTTPConnection(*server.server_address, timeout=5)
        self.addCleanup(browser.close)
        for path in ("/", "/towers/magic/druid.json", "/missing"):
            browser.request("GET", path)
            response = browser.getresponse()
            response.read()
            self.assertEqual((path, response.will_close), (path, path == "/missing"))

    def test_knows_when_the_game_is_already_running(self):
        server = dev.make_server(dev.SITE, 0)
        threading.Thread(target=server.serve_forever, daemon=True).start()
        port = server.server_address[1]
        self.assertTrue(dev.already_running(port))
        server.shutdown()
        server.server_close()
        self.assertFalse(dev.already_running(port))

    def test_another_program_on_the_port_is_not_the_game(self):
        with socket.socket() as other:
            other.bind(("127.0.0.1", 0))
            other.listen()
            self.assertFalse(dev.already_running(other.getsockname()[1]))

    def start_server(self):
        server = dev.make_server(dev.SITE, 0)
        threading.Thread(target=server.serve_forever, daemon=True).start()
        self.addCleanup(server.server_close)
        self.addCleanup(server.shutdown)
        return f"http://127.0.0.1:{server.server_address[1]}"

    def test_browsers_keep_files_and_only_ask_if_they_changed(self):
        site = self.start_server()
        with urllib.request.urlopen(f"{site}/towers/magic/druid.json") as first:
            self.assertEqual(first.headers["Cache-Control"], "no-cache")  # keep it, but check first
            changed = first.headers["Last-Modified"]
        again = urllib.request.Request(f"{site}/towers/magic/druid.json", headers={"If-Modified-Since": changed})
        with self.assertRaises(urllib.error.HTTPError) as answer:
            urllib.request.urlopen(again)
        self.assertEqual(answer.exception.code, 304)  # nothing to send
        answer.exception.close()

    def test_a_changed_day_is_never_kept(self):
        with urllib.request.urlopen(f"{self.start_server()}/towers/overrides.json?x=1") as response:
            self.assertEqual(response.headers["Cache-Control"], "no-store")

    def test_many_players_can_load_the_game_at_the_same_moment(self):
        site = self.start_server()
        files = [f.relative_to(dev.SITE).as_posix() for f in dev.SITE.rglob("*") if f.is_file()]

        def load(path):
            with urllib.request.urlopen(f"{site}/{path}", timeout=30) as response:
                return len(response.read()) == (dev.SITE / path).stat().st_size

        with ThreadPoolExecutor(80) as players:
            self.assertTrue(all(players.map(load, files * 25)))  # 25 players who each load every file


class Online(unittest.TestCase):
    def run_online(self, command):
        out = io.StringIO()
        # The addresses in these tests are made up, so nothing may really ask for them.
        with contextlib.redirect_stdout(out), mock.patch.object(dev, "say_when_reachable"):
            code = dev.online(0, command)
        return code, out.getvalue()

    def test_finds_the_address_in_the_output_of_cloudflared(self):
        found = [dev.public_address(line) for line in (
            "INF |  https://blue-fast-happy-frog.trycloudflare.com                  |",
            "INF Requesting new quick Tunnel on trycloudflare.com...",
            'ERR failed to request quick Tunnel: Post "https://api.trycloudflare.com/tunnel": timeout',
        )]
        self.assertEqual(found, ["https://blue-fast-happy-frog.trycloudflare.com", None, None])

    def test_shows_the_address_and_says_when_the_tunnel_stops(self):
        script = "import sys; print('INF | https://a-b-c.trycloudflare.com |', file=sys.stderr)"
        code, out = self.run_online([sys.executable, "-c", script])
        self.assertIn("https://a-b-c.trycloudflare.com", out)
        self.assertIn("stopped", out)
        self.assertEqual(code, 1)

    def test_says_when_people_can_open_the_address(self):
        server = dev.make_server(dev.SITE, 0)
        address = f"http://127.0.0.1:{server.server_address[1]}"
        out = io.StringIO()
        with contextlib.redirect_stdout(out):
            waiting = threading.Thread(target=dev.say_when_reachable, args=(address, threading.Event(), 0.05), daemon=True)
            server.server_close()  # at first nothing answers there
            waiting.start()
            waiting.join(0.5)
            self.assertEqual(out.getvalue(), "")
            server = dev.make_server(dev.SITE, server.server_address[1])
            threading.Thread(target=server.serve_forever, daemon=True).start()
            self.addCleanup(server.server_close)
            self.addCleanup(server.shutdown)
            waiting.join(10)
        self.assertIn("works now", out.getvalue())
        self.assertIn(address, out.getvalue())

    def test_stops_waiting_for_the_address_when_the_tunnel_stops(self):
        stopped = threading.Event()
        stopped.set()
        out = io.StringIO()
        with contextlib.redirect_stdout(out):
            dev.say_when_reachable("http://127.0.0.1:9", stopped, 60)
        self.assertEqual(out.getvalue(), "")

    def test_shows_why_the_tunnel_could_not_start(self):
        script = "import sys; print('ERR no internet today', file=sys.stderr)"
        self.assertIn("no internet today", self.run_online([sys.executable, "-c", script])[1])

    def test_the_tunnel_leads_to_the_game(self):
        script = (
            "import sys, urllib.request; "
            "print('ERR got', urllib.request.urlopen(sys.argv[-1]).headers['Server'], file=sys.stderr)"
        )
        self.assertIn("got Bloondle", self.run_online([sys.executable, "-c", script])[1])


if __name__ == "__main__":
    unittest.main()
