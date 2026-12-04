// Чистые функции списка дел: без экрана и без хранилища.
// Это обычный скрипт, а не модуль, чтобы index.html открывался двойным кликом.
// Для тестов те же функции отдаёт logic.mjs.
(() => {
  const MAX_LENGTH = 200;

  function addTodo(todos, text) {
    const clean = text.trim().slice(0, MAX_LENGTH);
    if (!clean) return todos;
    const id = todos.reduce((max, t) => Math.max(max, t.id), 0) + 1;
    return [...todos, { id, text: clean, done: false }];
  }

  const toggleTodo = (todos, id) => todos.map((t) => (t.id === id ? { ...t, done: !t.done } : t));

  const removeTodo = (todos, id) => todos.filter((t) => t.id !== id);

  function filterTodos(todos, filter) {
    if (filter === 'active') return todos.filter((t) => !t.done);
    if (filter === 'done') return todos.filter((t) => t.done);
    return todos;
  }

  function countTodos(todos) {
    const done = todos.filter((t) => t.done).length;
    return { total: todos.length, active: todos.length - done, done };
  }

  // Разбирает сохранённую строку. null означает «данные испорчены».
  function parseTodos(raw) {
    if (raw === null) return [];
    try {
      const data = JSON.parse(raw);
      const ok = Array.isArray(data) && data.every((t) =>
        t && Number.isInteger(t.id) && typeof t.text === 'string' && typeof t.done === 'boolean');
      return ok ? data : null;
    } catch {
      return null;
    }
  }

  globalThis.TodoLogic = { MAX_LENGTH, addTodo, toggleTodo, removeTodo, filterTodos, countTodos, parseTodos };
})();
