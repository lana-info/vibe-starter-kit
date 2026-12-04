import json
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import app  # noqa: E402


class StorageTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.path = Path(tmp.name) / "todos.json"

    def test_missing_file_is_empty_list(self):
        self.assertEqual(app.load_todos(self.path), [])

    def test_save_then_load_keeps_russian_text(self):
        app.save_todos(self.path, ["Купить молоко", "Позвонить"])
        self.assertEqual(app.load_todos(self.path), ["Купить молоко", "Позвонить"])
        self.assertIn("молоко", self.path.read_text(encoding="utf-8"))

    def test_save_overwrites_and_leaves_no_temp_files(self):
        app.save_todos(self.path, ["a", "b"])
        app.save_todos(self.path, ["c"])
        self.assertEqual(app.load_todos(self.path), ["c"])
        self.assertEqual([p.name for p in self.path.parent.iterdir()], ["todos.json"])

    def test_creates_missing_folder(self):
        path = self.path.parent / "new" / "todos.json"
        app.save_todos(path, ["a"])
        self.assertEqual(app.load_todos(path), ["a"])

    def test_damaged_file_raises(self):
        for text in ["{oops", json.dumps({"a": 1}), json.dumps([1, 2])]:
            self.path.write_text(text, encoding="utf-8")
            with self.assertRaises(ValueError):
                app.load_todos(self.path)

    def test_backup_keeps_damaged_file(self):
        self.path.write_text("{oops", encoding="utf-8")
        first = app.backup_damaged(self.path)
        self.path.write_text("{again", encoding="utf-8")
        second = app.backup_damaged(self.path)
        self.assertEqual(first.read_text(encoding="utf-8"), "{oops")
        self.assertEqual(second.read_text(encoding="utf-8"), "{again")

    def test_data_file_next_to_script(self):
        self.assertEqual(app.data_file(), Path(app.__file__).resolve().parent / "todos.json")

    def test_data_file_for_built_program(self):
        exe = self.path.parent / "MoiDela.exe"
        with mock.patch.object(sys, "frozen", True, create=True), mock.patch.object(sys, "executable", str(exe)):
            with mock.patch.object(sys, "platform", "win32"):
                self.assertEqual(app.data_file(), exe.resolve().parent / "todos.json")
            with mock.patch.object(sys, "platform", "darwin"):
                self.assertEqual(app.data_file().parts[-3:], ("Application Support", "MoiDela", "todos.json"))


if __name__ == "__main__":
    unittest.main()
