// ES-модуль для тестов и других модулей. Сами функции лежат в logic.js.
import './logic.js';

export const { MAX_LENGTH, addTodo, toggleTodo, removeTodo, filterTodos, countTodos, parseTodos } =
  globalThis.TodoLogic;
