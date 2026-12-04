import test, { beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import http from 'node:http';
import { createServer } from './server.mjs';

let dir, dataFile, server, base;
const good = { name: 'Анна', email: 'anna@example.com', message: 'Хочу на курс' };

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'form-'));
  dataFile = join(dir, 'applications.json');
  server = createServer({ dataFile });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  base = `http://127.0.0.1:${server.address().port}`;
});
afterEach(async () => {
  server.closeAllConnections();
  await new Promise((done) => server.close(done));
  await rm(dir, { recursive: true, force: true });
});

const send = (fields) =>
  fetch(`${base}/api/applications`, { method: 'POST', body: new URLSearchParams(fields), redirect: 'manual' });
const saved = async () => JSON.parse(await readFile(dataFile, 'utf8').catch(() => '[]'));

test('главная страница и стили открываются', async () => {
  const page = await fetch(`${base}/`);
  assert.equal(page.status, 200);
  const html = await page.text();
  assert.match(html, /<form/);
  assert.doesNotMatch(html, /\{\{/);
  assert.equal((await fetch(`${base}/styles.css`)).status, 200);
});

test('успешная заявка сохраняется', async () => {
  const res = await send(good);
  assert.equal(res.status, 303);
  assert.equal(res.headers.get('location'), '/thanks');
  const list = await saved();
  assert.equal(list.length, 1);
  assert.equal(list[0].name, 'Анна');
  assert.equal((await fetch(`${base}/thanks`)).status, 200);
});

test('двойная отправка не создаёт две записи', async () => {
  await send(good);
  await send(good);
  assert.equal((await saved()).length, 1);
});

test('пустые поля отклоняются', async () => {
  const res = await send({ name: ' ', email: '', message: '' });
  assert.equal(res.status, 400);
  const html = await res.text();
  for (const text of ['Укажите имя', 'Укажите email', 'Напишите сообщение']) assert.ok(html.includes(text), text);
  assert.deepEqual(await saved(), []);
});

test('слишком длинное сообщение отклоняется', async () => {
  const res = await send({ ...good, message: 'я'.repeat(1001) });
  assert.equal(res.status, 400);
  assert.match(await res.text(), /не длиннее 1000/);
  assert.deepEqual(await saved(), []);
});

test('самое длинное разрешённое сообщение проходит по размеру', async () => {
  assert.equal((await send({ name: 'я'.repeat(100), email: good.email, message: 'я'.repeat(1000) })).status, 303);
});

test('неверный email отклоняется', async () => {
  for (const email of ['anna', 'anna@', 'a b@example.com', 'anna@example']) {
    const res = await send({ ...good, email });
    assert.equal(res.status, 400, email);
  }
  assert.deepEqual(await saved(), []);
});

test('введённое экранируется на странице с ошибкой', async () => {
  const res = await send({ name: '"><script>x</script>', email: 'bad', message: '</textarea><b>$&' });
  const html = await res.text();
  assert.doesNotMatch(html, /<script>|<b>/);
  assert.match(html, /&lt;script&gt;/);
  assert.match(html, /&lt;\/textarea&gt;&lt;b&gt;\$&amp;/);
});

test('тело больше 10 КБ отклоняется', async () => {
  const res = await send({ ...good, message: 'a'.repeat(11 * 1024) });
  assert.equal(res.status, 413);
  assert.deepEqual(await saved(), []);
});

test('неизвестный адрес даёт 404', async () => {
  for (const path of ['/nope', '/data/applications.json', '/..%2fserver.mjs', '/server.mjs']) {
    assert.equal((await fetch(base + path)).status, 404, path);
  }
});

test('список заявок доступен локально', async () => {
  await send(good);
  const res = await fetch(`${base}/api/applications`);
  assert.equal(res.status, 200);
  assert.equal((await res.json())[0].email, good.email);
});

test('список заявок закрыт при чужом имени сайта', async () => {
  const status = await new Promise((done) => {
    http.get(`${base}/api/applications`, { headers: { host: 'evil.example' } }, (res) => {
      res.resume();
      done(res.statusCode);
    });
  });
  assert.equal(status, 403);
});

test('испорченный файл данных не затирается', async () => {
  await writeFile(dataFile, '{oops');
  assert.equal((await send(good)).status, 500);
  assert.equal(await readFile(dataFile, 'utf8'), '{oops');
});
