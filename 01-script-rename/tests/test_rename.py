import contextlib
import io
import os
import sys
import tempfile
import unittest
from datetime import datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import rename  # noqa: E402


class RenameTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.folder = Path(tmp.name)

    def make(self, name, day=4, hour=12, text=""):
        path = self.folder / name
        path.write_text(text or name, encoding="utf-8")
        stamp = datetime(2026, 12, day, hour).timestamp()
        os.utime(path, (stamp, stamp))
        return path

    def names(self):
        return sorted(p.name for p in self.folder.iterdir())

    def run_cli(self, *args):
        out, err = io.StringIO(), io.StringIO()
        with contextlib.redirect_stdout(out), contextlib.redirect_stderr(err):
            code = rename.main([str(self.folder), *args])
        return code, out.getvalue() + err.getvalue()

    def test_names_by_date_in_time_order(self):
        self.make("b.jpg", hour=9)
        self.make("a.JPG", hour=10)
        self.run_cli()
        self.assertEqual(self.names(), ["2026-12-04_photo-01.jpg", "2026-12-04_photo-02.jpg"])
        self.assertEqual((self.folder / "2026-12-04_photo-01.jpg").read_text(), "b.jpg")

    def test_numbering_restarts_for_each_date(self):
        self.make("a.jpg", day=3)
        self.make("b.jpg", day=4)
        self.run_cli()
        self.assertEqual(self.names(), ["2026-12-03_photo-01.jpg", "2026-12-04_photo-01.jpg"])

    def test_dry_run_changes_nothing_but_shows_plan(self):
        self.make("a.jpg")
        code, out = self.run_cli("--dry-run")
        self.assertEqual(code, 0)
        self.assertEqual(self.names(), ["a.jpg"])
        self.assertIn("a.jpg -> 2026-12-04_photo-01.jpg", out)

    def test_second_run_changes_nothing(self):
        self.make("a.jpg")
        self.make("b.jpg")
        self.run_cli()
        before = self.names()
        self.assertEqual(rename.plan_renames(self.folder), [])
        self.run_cli()
        self.assertEqual(self.names(), before)

    def test_new_file_gets_free_number_and_nothing_is_overwritten(self):
        self.make("2026-12-04_photo-01.jpg", hour=15, text="old")
        self.make("new.jpg", hour=8, text="new")
        self.run_cli()
        self.assertEqual((self.folder / "2026-12-04_photo-01.jpg").read_text(), "old")
        self.assertEqual((self.folder / "2026-12-04_photo-02.jpg").read_text(), "new")

    def test_other_files_are_not_touched_without_all(self):
        self.make("notes.txt")
        self.make(".hidden.jpg")
        (self.folder / "sub.jpg").mkdir()
        self.run_cli()
        self.assertEqual(self.names(), [".hidden.jpg", "notes.txt", "sub.jpg"])
        self.run_cli("--all")
        self.assertIn("2026-12-04_photo-01.txt", self.names())

    def test_custom_template(self):
        self.make("cat.png")
        self.run_cli("--template", "{date}-{name}-{num}")
        self.assertEqual(self.names(), ["2026-12-04-cat-01.png"])

    def test_bad_template_is_rejected(self):
        self.make("a.jpg")
        for template in ["photo", "../{num}", "{num}-{size}", "a:{num}"]:
            code, out = self.run_cli("--template", template)
            self.assertEqual(code, 2, template)
            self.assertIn("Ошибка", out)
        self.assertEqual(self.names(), ["a.jpg"])

    def test_missing_folder(self):
        with contextlib.redirect_stderr(io.StringIO()):
            self.assertEqual(rename.main([str(self.folder / "нет")]), 2)


if __name__ == "__main__":
    unittest.main()
