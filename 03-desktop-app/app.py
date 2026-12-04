"""Маленькое окно «Мои дела» на tkinter. Список хранится в todos.json."""
import json
import os
import sys
from pathlib import Path


def data_file():
    """Где лежит todos.json."""
    if not getattr(sys, "frozen", False):  # обычный запуск: рядом со скриптом
        return Path(__file__).resolve().parent / "todos.json"
    if sys.platform == "darwin":  # внутрь .app писать нельзя
        return Path.home() / "Library" / "Application Support" / "MoiDela" / "todos.json"
    return Path(sys.executable).resolve().parent / "todos.json"  # рядом с exe


def load_todos(path):
    """Читает список. Нет файла — пустой список. Испорченный файл — ValueError."""
    try:
        text = Path(path).read_text(encoding="utf-8-sig")  # -sig: файл после «Блокнота»
    except FileNotFoundError:
        return []
    data = json.loads(text)
    if not isinstance(data, list) or not all(isinstance(item, str) for item in data):
        raise ValueError("в файле должен быть список строк")
    return data


def save_todos(path, todos):
    """Сначала пишет во временный файл, потом подменяет: сбой не испортит список."""
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    temp = path.with_name(path.name + ".tmp")
    temp.write_text(json.dumps(list(todos), ensure_ascii=False, indent=2), encoding="utf-8")
    os.replace(temp, path)


def backup_damaged(path):
    """Переименовывает испорченный файл, не затирая прежние копии."""
    path = Path(path)
    number = 1
    while (copy := path.with_name(f"{path.name}.damaged-{number}")).exists():
        number += 1
    path.rename(copy)
    return copy


def main():
    import tkinter as tk
    from tkinter import messagebox

    path = data_file()
    root = tk.Tk()
    root.title("Мои дела")
    root.geometry("520x420")
    root.minsize(360, 280)

    try:
        todos = load_todos(path)
    except ValueError:
        copy = backup_damaged(path)
        messagebox.showwarning("Файл повреждён", f"Старый файл сохранён как {copy.name}. Начат новый список.")
        todos = []
    except OSError as error:
        messagebox.showerror("Не удалось открыть список", str(error))
        root.destroy()
        return
    changed = False

    top = tk.Frame(root, padx=16, pady=16)
    top.pack(fill="x")
    entry = tk.Entry(top)
    entry.pack(side="left", fill="x", expand=True, ipady=6, padx=(0, 8))

    # Нижние кнопки размещаем раньше списка, чтобы они не пропадали при уменьшении окна.
    bottom = tk.Frame(root, padx=16, pady=16)
    bottom.pack(side="bottom", fill="x")
    middle = tk.Frame(root, padx=16)
    middle.pack(fill="both", expand=True)
    listbox = tk.Listbox(middle, selectmode="extended", activestyle="none")
    scroll = tk.Scrollbar(middle, command=listbox.yview)
    listbox.config(yscrollcommand=scroll.set)
    scroll.pack(side="right", fill="y")
    listbox.pack(side="left", fill="both", expand=True)
    for item in todos:
        listbox.insert("end", item)

    status = tk.Label(bottom, anchor="w")

    def mark(is_changed, text):
        nonlocal changed
        changed = is_changed
        status.config(text=text)

    def add(event=None):
        text = entry.get().strip()
        if text:
            listbox.insert("end", text)
            listbox.see("end")
            entry.delete(0, "end")
            mark(True, "Есть несохранённые изменения")
        entry.focus_set()

    def delete(event=None):
        selected = listbox.curselection()
        for index in reversed(selected):
            listbox.delete(index)
        if selected:
            mark(True, "Есть несохранённые изменения")

    def save():
        try:
            save_todos(path, listbox.get(0, "end"))
        except OSError as error:
            messagebox.showerror("Не удалось сохранить", str(error))
            return False
        mark(False, "Сохранено")
        return True

    def close():
        if changed:
            answer = messagebox.askyesnocancel("Мои дела", "Сохранить изменения перед выходом?")
            if answer is None or (answer and not save()):
                return
        root.destroy()

    tk.Button(top, text="Добавить", command=add, padx=12, pady=4).pack(side="right")
    tk.Button(bottom, text="Удалить", command=delete, padx=12, pady=4).pack(side="left")
    tk.Button(bottom, text="Сохранить", command=save, padx=12, pady=4).pack(side="right")
    status.pack(side="left", padx=16)

    entry.bind("<Return>", add)
    listbox.bind("<Delete>", delete)
    root.protocol("WM_DELETE_WINDOW", close)
    entry.focus_set()
    root.mainloop()


if __name__ == "__main__":
    main()
