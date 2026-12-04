// Экран и сохранение. Правила работы со списком — в logic.js.
(() => {
  const { MAX_LENGTH, addTodo, toggleTodo, removeTodo, filterTodos, countTodos, parseTodos } = globalThis.TodoLogic;
  const KEY = 'moi-dela';
  const form = document.querySelector('#form');
  const input = document.querySelector('#input');
  const list = document.querySelector('#list');
  const counter = document.querySelector('#counter');
  const empty = document.querySelector('#empty');
  const warning = document.querySelector('#warning');
  const filters = document.querySelectorAll('[data-filter]');
  let filter = 'all';

  function warn(text) {
    warning.textContent = text;
    warning.hidden = false;
  }

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      const saved = parseTodos(raw);
      if (saved) return saved;
      localStorage.setItem(`${KEY}.damaged`, raw);
      warn('Сохранённый список повреждён. Его копия оставлена в браузере, начат новый.');
    } catch {
      warn('Браузер не даёт сохранять данные: после закрытия список пропадёт.');
    }
    return [];
  }

  let todos = load();

  function update(next) {
    todos = next;
    try {
      localStorage.setItem(KEY, JSON.stringify(todos));
    } catch {
      warn('Не получилось сохранить список в браузере.');
    }
    render();
  }

  function item(todo) {
    const li = document.createElement('li');
    const label = document.createElement('label');
    const box = document.createElement('input');
    const text = document.createElement('span');
    const remove = document.createElement('button');
    box.type = 'checkbox';
    box.checked = todo.done;
    box.addEventListener('change', () => update(toggleTodo(todos, todo.id)));
    text.textContent = todo.text; // textContent: введённое не станет HTML-кодом
    label.append(box, text);
    remove.type = 'button';
    remove.textContent = 'Удалить';
    remove.setAttribute('aria-label', `Удалить: ${todo.text}`);
    remove.addEventListener('click', () => update(removeTodo(todos, todo.id)));
    li.className = todo.done ? 'done' : '';
    li.append(label, remove);
    return li;
  }

  function render() {
    const visible = filterTodos(todos, filter);
    const { total, active, done } = countTodos(todos);
    list.replaceChildren(...visible.map(item));
    counter.textContent = `Всего: ${total} · осталось: ${active} · готово: ${done}`;
    empty.hidden = visible.length > 0;
    filters.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.filter === filter)));
  }

  input.maxLength = MAX_LENGTH;
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!input.value.trim()) return input.focus();
    update(addTodo(todos, input.value));
    input.value = '';
    input.focus();
  });
  filters.forEach((button) => button.addEventListener('click', () => {
    filter = button.dataset.filter;
    render();
  }));
  render();
})();

// Офлайн. Работает только по https или на localhost, при открытии файла пропускается.
if ('serviceWorker' in navigator && window.isSecureContext && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').catch((error) => console.warn('Офлайн не включился:', error));
}
