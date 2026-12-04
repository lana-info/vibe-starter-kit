# Мои дела (программа с окном)

## Запуск

Нужен Python 3.8 или новее с python.org. Откройте терминал в этой папке:

- Windows: `py app.py`
- macOS: `python3 app.py`

Если на macOS пишет `No module named '_tkinter'`, установите Python с python.org.

Список записывается в `todos.json` рядом с `app.py` по кнопке «Сохранить». При закрытии с несохранёнными изменениями программа спросит.

## Сборка готовой программы

Интернет нужен один раз, чтобы скачать бесплатный PyInstaller. Сама программа работает без сети. Собирать надо на той системе, для которой нужна программа.

### Windows (exe)

```
py -m venv .venv
.venv\Scripts\python -m pip install pyinstaller
.venv\Scripts\python -m PyInstaller --onefile --windowed --name MoiDela app.py
```

Результат: `dist\MoiDela.exe`. Список будет лежать рядом с exe, поэтому не кладите его в `Program Files`. Антивирус или SmartScreen могут предупреждать о неподписанной программе.

### macOS (.app)

```
python3 -m venv .venv
.venv/bin/python -m pip install pyinstaller
.venv/bin/python -m PyInstaller --windowed --name MoiDela app.py
```

Результат: `dist/MoiDela.app`. Список будет лежать в `~/Library/Application Support/MoiDela/todos.json`. На другом Mac система может не открыть неподписанную программу: разрешите её в «Системные настройки → Конфиденциальность и безопасность».

## Что менять

В `app.py`: название окна (`root.title`), размер (`root.geometry`), надписи на кнопках.

## Проверка

`py -m unittest discover -s tests -v` (macOS: `python3 ...`)
