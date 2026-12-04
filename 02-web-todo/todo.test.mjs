import test from 'node:test';
import assert from 'node:assert/strict';
import { addTodo, toggleTodo, removeTodo, filterTodos, countTodos, parseTodos, MAX_LENGTH } from './logic.mjs';

const two = () => addTodo(addTodo([], 'Молоко'), 'Хлеб');

test('добавляет дело', () => {
  assert.deepEqual(addTodo([], '  Молоко  '), [{ id: 1, text: 'Молоко', done: false }]);
});
test('не добавляет пустое дело', () => {
  assert.deepEqual(addTodo([], '   '), []);
});
test('обрезает слишком длинный текст', () => {
  assert.equal(addTodo([], 'а'.repeat(MAX_LENGTH + 50))[0].text.length, MAX_LENGTH);
});
test('не меняет исходный список и даёт новые номера', () => {
  const first = addTodo([], 'Раз');
  const second = addTodo(first, 'Два');
  assert.equal(first.length, 1);
  assert.deepEqual(second.map((t) => t.id), [1, 2]);
});
test('отмечает и снимает отметку', () => {
  const marked = toggleTodo(two(), 1);
  assert.deepEqual(marked.map((t) => t.done), [true, false]);
  assert.equal(toggleTodo(marked, 1)[0].done, false);
});
test('удаляет только нужное дело', () => {
  assert.deepEqual(removeTodo(two(), 1).map((t) => t.text), ['Хлеб']);
});
test('фильтрует: все, активные, готовые', () => {
  const list = toggleTodo(two(), 1);
  assert.equal(filterTodos(list, 'all').length, 2);
  assert.deepEqual(filterTodos(list, 'active').map((t) => t.id), [2]);
  assert.deepEqual(filterTodos(list, 'done').map((t) => t.id), [1]);
});
test('считает дела', () => {
  assert.deepEqual(countTodos(toggleTodo(two(), 2)), { total: 2, active: 1, done: 1 });
  assert.deepEqual(countTodos([]), { total: 0, active: 0, done: 0 });
});
test('читает сохранённый список', () => {
  assert.deepEqual(parseTodos(JSON.stringify(two())), two());
  assert.deepEqual(parseTodos(null), []);
});
test('отвергает испорченные данные', () => {
  assert.equal(parseTodos('{oops'), null);
  assert.equal(parseTodos('{"a":1}'), null);
  assert.equal(parseTodos('[{"id":"x","text":1}]'), null);
});
