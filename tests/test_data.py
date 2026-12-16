"""Checks on the tower files in docs/towers."""
import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
import dev  # noqa: E402

TOWERS = ROOT / "docs" / "towers"
POPS = ["Black", "White", "Lead", "Frozen", "Camo"]


class TowerData(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = dev.load_towers(TOWERS)
        cls.towers, cls.upgrades = data["towers"], data["upgrades"]
        cls.by_id = {u["id"]: u for u in cls.upgrades}

    def test_no_tower_is_in_twice(self):
        self.assertEqual(len({t["id"] for t in self.towers}), len(self.towers))
        self.assertEqual(len({t["name"] for t in self.towers}), len(self.towers))

    def test_every_type_has_its_own_folder_with_towers(self):
        folders = {f.name for f in TOWERS.iterdir() if f.is_dir()}
        self.assertEqual(folders, {"primary", "military", "magic", "support"})
        self.assertEqual({t["category"] for t in self.towers}, {"Primary", "Military", "Magic", "Support"})

    def test_the_index_lists_exactly_the_files_in_the_folders(self):
        index = json.loads((TOWERS / "index.json").read_text(encoding="utf-8"))
        files = [f.relative_to(TOWERS).with_suffix("").as_posix() for f in TOWERS.glob("*/*.json")]
        self.assertEqual(sorted(index["towers"]), sorted(files))

    def test_every_tower_has_three_paths_of_five_upgrades(self):
        for t in self.towers:
            with self.subTest(t["id"]):
                self.assertEqual([len(path) for path in t["upgrades"]], [5, 5, 5])
                names = [u["name"] for path in t["upgrades"] for u in path]
                self.assertEqual(len(set(names)), 15)
                self.assertTrue(all(name == name.strip() and name for name in names))

    def test_costs_are_impoppable_prices_of_one_upgrade(self):
        # The game rounds every price to a multiple of 5.
        for u in self.upgrades:
            with self.subTest(u["id"]):
                self.assertIsInstance(u["cost"], int)
                self.assertGreater(u["cost"], 0)
                self.assertEqual(u["cost"] % 5, 0)
        self.assertEqual(self.by_id["spike-factory-005"]["cost"], 36000)  # 30000 on Medium

    def test_every_tower_has_its_own_impoppable_price(self):
        self.assertEqual({t["name"]: t["cost"] for t in self.towers}, {
            "Dart Monkey": 240, "Boomerang Monkey": 380, "Bomb Shooter": 450, "Tack Shooter": 310,
            "Ice Monkey": 480, "Glue Gunner": 270, "Desperado": 360, "Sniper Monkey": 420, "Monkey Sub": 390,
            "Monkey Buccaneer": 480, "Monkey Ace": 960, "Heli Pilot": 1800, "Mortar Monkey": 720,
            "Dartling Gunner": 1020, "Wizard Monkey": 300, "Super Monkey": 3000, "Ninja Monkey": 480,
            "Alchemist": 660, "Druid": 480, "Mermonkey": 360, "Skywarden": 245, "Banana Farm": 1500,
            "Spike Factory": 1200, "Monkey Village": 1440, "Engineer Monkey": 420, "Beast Handler": 300,
            "Bloonscrapper": 1020,
        })

    def test_each_upgrade_has_its_own_range_and_pops(self):
        def about(upgrade):
            return self.by_id[upgrade]["range"], self.by_id[upgrade]["pops"]

        self.assertEqual(about("spike-factory-100"), (34, ["Black", "White", "Camo"]))
        self.assertEqual(about("spike-factory-200"), (34, ["Black", "White", "Lead", "Frozen", "Camo"]))
        self.assertEqual(about("spike-factory-005"), (42, ["Black", "White", "Camo"]))
        self.assertEqual(about("dart-monkey-002"), (48, ["Black", "White", "Camo"]))
        self.assertEqual(about("ice-monkey-001"), (27, ["Black"]))
        self.assertEqual(about("ice-monkey-002"), (27, ["Black", "Frozen"]))
        self.assertEqual(about("sniper-monkey-010"), (None, ["Black", "White", "Camo"]))
        self.assertEqual(about("monkey-village-030"), (40, []))

    def test_fourteen_towers_have_a_paragon(self):
        paragons = {u["id"]: u for u in self.upgrades if u["id"].endswith("-paragon")}
        self.assertEqual({i.removesuffix("-paragon") for i in paragons}, {
            "bomb-shooter", "boomerang-monkey", "dart-monkey", "ice-monkey", "tack-shooter",
            "monkey-ace", "monkey-buccaneer", "monkey-sub", "sniper-monkey",
            "druid", "ninja-monkey", "wizard-monkey", "engineer-monkey", "spike-factory",
        })
        apex = paragons["dart-monkey-paragon"]
        self.assertEqual((apex["name"], apex["cost"], apex["range"]), ("Apex Plasma Master", 180000, 85))  # 150000 on Medium
        self.assertIsNone(paragons["monkey-ace-paragon"]["range"])
        # Paragons pop everything, but two of them cannot see Camo by themselves.
        self.assertEqual({i for i, u in paragons.items() if u["pops"] != POPS}, {"bomb-shooter-paragon", "tack-shooter-paragon"})
        self.assertEqual(paragons["tack-shooter-paragon"]["pops"], ["Black", "White", "Lead", "Frozen"])

    def test_values_are_allowed(self):
        for t in self.towers:
            with self.subTest(t["id"]):
                self.assertEqual(set(t) - {"paragon"}, {"id", "name", "category", "placement", "year", "cost", "upgrades"})
                self.assertGreaterEqual(t["year"], 2018)
                self.assertTrue(t["placement"])
                self.assertEqual(t["placement"], [p for p in ["Land", "Water"] if p in t["placement"]])
                for u in [u for path in t["upgrades"] for u in path] + ([t["paragon"]] if "paragon" in t else []):
                    self.assertEqual(set(u), {"name", "cost", "range", "pops"})
                    self.assertEqual(u["pops"], [p for p in POPS if p in u["pops"]])
                    self.assertTrue(u["range"] is None or u["range"] > 0)


if __name__ == "__main__":
    unittest.main()
