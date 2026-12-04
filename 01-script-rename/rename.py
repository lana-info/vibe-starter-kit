"""Переименовывает фото и видео в папке по дате изменения файла.

Пример: IMG_0001.JPG -> 2026-12-04_photo-01.jpg
Работает без интернета и без сторонних библиотек.
"""
import argparse
import re
import sys
from datetime import datetime
from pathlib import Path

DEFAULT_TEMPLATE = "{date}_photo-{num}"
MEDIA = {".jpg", ".jpeg", ".png", ".gif", ".webp", ".heic", ".mp4", ".mov"}
FIELDS = {"{date}": r"\d{4}-\d{2}-\d{2}", "{num}": r"(?P<num>\d+)", "{name}": r".+"}
FIELD = re.compile(r"(\{[^{}]*\})")


def check_template(template):
    parts = FIELD.split(template)
    unknown = [p for p in parts[1::2] if p not in FIELDS]
    if unknown:
        raise ValueError(f"неизвестная вставка {unknown[0]}. Можно: {', '.join(FIELDS)}")
    if parts.count("{num}") != 1:
        raise ValueError("в шаблоне должна быть ровно одна вставка {num}, иначе имена совпадут")
    if any(c in '/\\<>:"|?*{}' for p in parts[::2] for c in p):
        raise ValueError('в шаблоне нельзя использовать символы / \\ < > : " | ? * { }')


def already_renamed(template):
    """Шаблон имени -> регулярное выражение, узнающее уже переименованные файлы."""
    return re.compile("".join(FIELDS.get(p, re.escape(p)) for p in FIELD.split(template)))


def plan_renames(folder, template=DEFAULT_TEMPLATE, all_files=False):
    """Возвращает список пар (старый путь, новый путь). Ничего не меняет.

    Новое имя всегда свободно, поэтому ни один файл не будет затёрт.
    Уже переименованные файлы пропускаются, повторный запуск безопасен.
    """
    check_template(template)
    entries = list(Path(folder).iterdir())
    # Сравниваем без учёта регистра: так устроены диски Windows и macOS.
    taken = {p.name.casefold() for p in entries}
    done = already_renamed(template)
    files = [
        p for p in entries
        if p.is_file() and not p.is_symlink() and not p.name.startswith(".")
        and (all_files or p.suffix.lower() in MEDIA)
        and not done.fullmatch(p.stem)
    ]
    files.sort(key=lambda p: (p.stat().st_mtime, p.name))

    plan, last_number = [], {}
    for path in files:
        date = datetime.fromtimestamp(path.stat().st_mtime).strftime("%Y-%m-%d")
        number = last_number.get(date, 0)
        while True:
            number += 1
            stem = template.replace("{date}", date).replace("{num}", f"{number:02d}")
            new_name = stem.replace("{name}", path.stem) + path.suffix.lower()
            if new_name.casefold() not in taken:
                break
        last_number[date] = number
        taken.add(new_name.casefold())
        plan.append((path, path.with_name(new_name)))
    return plan


def main(argv=None):
    parser = argparse.ArgumentParser(description="Переименовать фото в папке по дате изменения.")
    parser.add_argument("folder", help="папка с файлами")
    parser.add_argument("--dry-run", action="store_true", help="только показать, что будет сделано")
    parser.add_argument("--template", default=DEFAULT_TEMPLATE,
                        help="шаблон имени без расширения: {date}, {num}, {name} (по умолчанию %(default)s)")
    parser.add_argument("--all", action="store_true", help="все файлы, а не только фото и видео")
    args = parser.parse_args(argv)

    folder = Path(args.folder)
    if not folder.is_dir():
        print(f"Ошибка: нет такой папки: {folder}", file=sys.stderr)
        return 2
    try:
        plan = plan_renames(folder, args.template, args.all)
        for old, new in plan:
            if not args.dry_run:
                if new.exists():
                    raise OSError(f"файл {new.name} уже появился, остановка")
                old.rename(new)
            print(f"{old.name} -> {new.name}")
    except (ValueError, OSError) as error:
        print(f"Ошибка: {error}", file=sys.stderr)
        return 2

    if not plan:
        print("Переименовывать нечего.")
    elif args.dry_run:
        print(f"Пробный запуск: будет переименовано файлов: {len(plan)}. Ничего не изменено.")
    else:
        print(f"Готово. Переименовано файлов: {len(plan)}.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
