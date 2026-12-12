import json
import sqlite3
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MIGRATION = (ROOT / "src-tauri/migrations/001_collection.sql").read_text(encoding="utf-8")
MOVE_GROUP = (ROOT / "src/database/move-group.sql").read_text(encoding="utf-8")
COLLECTION_QUERY = (ROOT / "src/database/collection.ts").read_text(encoding="utf-8").split(
    'db.select<{ collection: string }[]>(`', 1
)[1].split("`", 1)[0].strip()


def collection():
    return {
        "schemaVersion": 1,
        "puzzles": [{"id": "p", "name": "3x3", "puzzleType": "3x3x3"}],
        "methods": [
            {"id": "m", "name": "CFOP", "puzzleId": "p"},
            {"id": "other", "name": "Roux", "puzzleId": "p"},
        ],
        "groups": [
            {"id": "child", "methodId": "m", "parentId": "parent", "name": "G perms", "position": 0},
            {"id": "parent", "methodId": "m", "parentId": None, "name": "PLL", "position": 0},
            {"id": "dest", "methodId": "other", "parentId": None, "name": "CMLL", "position": 0},
        ],
        "cases": [{
            "id": "c", "groupId": "child", "name": "G Perm", "description": "",
            "notes": "Practice slowly", "status": "learned", "setup": "U", "tags": ["PLL"],
            "favorite": True, "preferredVariantId": "v2",
            "createdAt": "2026-01-01T00:00:00.000Z", "updatedAt": "2026-01-02T00:00:00.000Z",
            "variants": [{"id": "v1", "notation": "R U"}, {"id": "v2", "notation": "R' U'"}],
        }],
    }


class DatabaseTest(unittest.TestCase):
    def setUp(self):
        # Autocommit mirrors one Tauri plugin execute call per statement.
        self.db = sqlite3.connect(":memory:", isolation_level=None)
        self.addCleanup(self.db.close)
        self.db.execute("PRAGMA foreign_keys = ON")
        self.db.executescript(MIGRATION)

    def write(self, view, record):
        self.db.execute(f"INSERT INTO {view} (data) VALUES (?)", [json.dumps(record)])

    def test_empty_collection_loads_as_arrays(self):
        exported = json.loads(self.db.execute(COLLECTION_QUERY).fetchone()[0])
        self.assertEqual(exported, {
            "schemaVersion": 1, "puzzles": [], "methods": [], "groups": [], "cases": [],
        })

    def test_round_trip_includes_nested_variants_tags_and_boolean(self):
        backup = collection()
        self.write("collection_import", backup)
        exported = json.loads(self.db.execute(COLLECTION_QUERY).fetchone()[0])
        self.assertEqual(exported, backup)

    def test_rejects_cycles_on_move_and_import(self):
        incoming = collection()
        incoming["groups"][1]["parentId"] = "child"
        with self.assertRaisesRegex(sqlite3.IntegrityError, "ancestor"):
            self.write("collection_import", incoming)
        self.assertEqual(self.db.execute("SELECT COUNT(*) FROM puzzles").fetchone()[0], 0)
        self.write("collection_import", collection())
        with self.assertRaisesRegex(sqlite3.IntegrityError, "descendant"):
            self.db.execute("UPDATE algorithm_groups SET parent_id='child' WHERE id='parent'")
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("UPDATE algorithm_groups SET parent_id='dest' WHERE id='parent'")

    def test_moves_subtree_across_methods_with_cases(self):
        self.write("collection_import", collection())
        self.db.execute(MOVE_GROUP, {"1": "parent", "2": "other", "3": "dest", "4": "Moved PLL"})
        groups = self.db.execute("SELECT id, method_id, parent_id FROM algorithm_groups ORDER BY id").fetchall()
        self.assertEqual(groups, [("child", "other", "parent"), ("dest", "other", None), ("parent", "other", "dest")])
        self.assertEqual(self.db.execute("SELECT group_id FROM algorithm_cases").fetchone()[0], "child")

    def test_failed_edit_preserves_preferred_variant_and_metadata(self):
        incoming = collection()
        self.write("collection_import", incoming)
        item = incoming["cases"][0]
        self.write("case_write", {**item, "preferredVariantId": "v1", "status": "mastered"})
        with self.assertRaises(sqlite3.IntegrityError):
            self.write("case_write", {**item, "preferredVariantId": "missing", "variants": []})
        saved = self.db.execute("SELECT preferred_variant_id,status FROM algorithm_cases").fetchone()
        self.assertEqual(saved, ("v1", "mastered"))
        self.assertEqual(self.db.execute("SELECT COUNT(*) FROM algorithm_variants").fetchone()[0], 2)

    def test_failed_import_never_overwrites_or_partially_writes(self):
        self.write("collection_import", collection())
        incoming = collection()
        incoming["puzzles"].insert(0, {"id": "new", "name": "New", "puzzleType": None})
        incoming["puzzles"][1]["name"] = "Replacement"
        with self.assertRaises(sqlite3.IntegrityError):
            self.write("collection_import", incoming)
        self.assertEqual(self.db.execute("SELECT name FROM puzzles").fetchall(), [("3x3",)])

    def test_group_deletion_has_no_recursive_trigger_depth_limit(self):
        incoming = collection()
        previous = "child"
        for index in range(1100):
            group_id = f"nested-{index}"
            incoming["groups"].append({
                "id": group_id, "methodId": "m", "parentId": previous, "name": group_id, "position": 0,
            })
            previous = group_id
        self.write("collection_import", incoming)
        self.db.execute("DELETE FROM group_removal WHERE id='parent'")
        self.assertEqual(self.db.execute("SELECT id FROM algorithm_groups").fetchall(), [("dest",)])
        self.assertEqual(self.db.execute("SELECT COUNT(*) FROM algorithm_variants").fetchone()[0], 0)

    def test_puzzle_deletion_cascades_through_preferred_variants(self):
        self.write("collection_import", collection())
        self.db.execute("DELETE FROM puzzles WHERE id='p'")
        for table in ("methods", "algorithm_groups", "algorithm_cases", "algorithm_variants"):
            self.assertEqual(self.db.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0], 0)
