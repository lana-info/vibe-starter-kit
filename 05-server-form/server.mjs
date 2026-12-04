// Форма заявки: только встроенные модули Node.js.
import http from 'node:http';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const MAX_BODY = 10 * 1024;
const LIMITS = { name: 100, email: 254, message: 1000 };
const REPEAT_MS = 10_000;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const read = (file) => readFileSync(new URL(file, import.meta.url), 'utf8');

const escapeHtml = (text) =>
  text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function validate(input) {
  const values = {};
  for (const field of Object.keys(LIMITS)) {
    values[field] = (input.get(field) ?? '').replace(/\r\n/g, '\n').trim();
  }
  const errors = [];
  if (!values.name) errors.push('Укажите имя.');
  if (!values.email) errors.push('Укажите email.');
  else if (!EMAIL.test(values.email)) errors.push('Проверьте email: пример name@example.com.');
  if (!values.message) errors.push('Напишите сообщение.');
  const titles = { name: 'Имя', email: 'Email', message: 'Сообщение' };
  for (const [field, max] of Object.entries(LIMITS)) {
    if (values[field].length > max) errors.push(`${titles[field]}: не длиннее ${max} знаков.`);
  }
  return { values, errors };
}

// Подставляет значения вместо {{имя}} в public/index.html.
function page({ values = {}, errors = [], notice = '' } = {}) {
  const parts = {
    name: escapeHtml(values.name ?? ''),
    email: escapeHtml(values.email ?? ''),
    message: escapeHtml(values.message ?? ''),
    notice: errors.length
      ? `<ul class="errors" role="alert">${errors.map((e) => `<li>${escapeHtml(e)}</li>`).join('')}</ul>`
      : notice && `<p class="success" role="status">${escapeHtml(notice)}</p>`,
  };
  return read('public/index.html').replace(/\{\{(\w+)\}\}/g, (_, key) => parts[key] ?? '');
}

function send(res, status, body, type = 'text/html', headers = {}) {
  res.writeHead(status, {
    'content-type': `${type}; charset=utf-8`,
    'x-content-type-options': 'nosniff',
    'content-security-policy': "default-src 'self'; frame-ancestors 'none'",
    'cache-control': 'no-store',
    ...headers,
  });
  res.end(body);
}

// Читает тело запроса. null — больше 10 КБ (лишнее не копится в памяти).
function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size <= MAX_BODY) chunks.push(chunk);
    });
    req.on('end', () => resolve(size > MAX_BODY ? null : Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function loadApplications(file) {
  if (!existsSync(file)) return [];
  const list = JSON.parse(readFileSync(file, 'utf8'));
  if (!Array.isArray(list)) throw new Error(`В файле ${file} ожидается список`);
  return list;
}

// Синхронно: две заявки не смогут записываться одновременно.
function saveApplication(file, values) {
  const list = loadApplications(file);
  const last = list.at(-1);
  const repeated = last && Date.now() - Date.parse(last.createdAt) < REPEAT_MS &&
    Object.keys(LIMITS).every((field) => last[field] === values[field]);
  if (repeated) return;
  list.push({ ...values, createdAt: new Date().toISOString() });
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(`${file}.tmp`, JSON.stringify(list, null, 2));
  renameSync(`${file}.tmp`, file);
}

// Только с этого компьютера и только по локальному имени (защита от чужих сайтов).
function isLocal(req) {
  const address = req.socket.remoteAddress;
  const host = (req.headers.host ?? '').replace(/:\d+$/, '');
  return ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(address) && ['localhost', '127.0.0.1', '[::1]'].includes(host);
}

async function handle(req, res, dataFile) {
  const path = req.url.split('?')[0];
  const route = `${req.method} ${path}`;

  if (route === 'GET /') return send(res, 200, page());
  if (route === 'GET /thanks') return send(res, 200, page({ notice: 'Спасибо! Заявка сохранена.' }));
  if (route === 'GET /styles.css') return send(res, 200, read('public/styles.css'), 'text/css');
  if (route === 'GET /api/applications') {
    if (!isLocal(req)) return send(res, 403, 'Доступно только на этом компьютере', 'text/plain');
    return send(res, 200, JSON.stringify(loadApplications(dataFile)), 'application/json');
  }
  if (route === 'POST /api/applications') {
    const body = await readBody(req);
    if (body === null) {
      return send(res, 413, page({ errors: ['Слишком большой запрос: сократите текст.'] }));
    }
    const { values, errors } = validate(new URLSearchParams(body));
    if (errors.length) return send(res, 400, page({ values, errors }));
    saveApplication(dataFile, values);
    // Переход на другую страницу: обновление не отправит форму повторно.
    return send(res, 303, '', 'text/plain', { location: '/thanks' });
  }
  return send(res, 404, 'Страница не найдена', 'text/plain');
}

export function createServer({ dataFile = fileURLToPath(new URL('data/applications.json', import.meta.url)) } = {}) {
  return http.createServer((req, res) => {
    handle(req, res, dataFile).catch((error) => {
      console.error(error);
      if (!res.headersSent) send(res, 500, 'Ошибка сервера. Подробности в терминале.', 'text/plain');
    });
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.PORT) || 3000;
  const server = createServer();
  server.on('error', (error) => {
    console.error(error.code === 'EADDRINUSE' ? `Порт ${port} занят. Закройте прежний сервер.` : error);
    process.exitCode = 1;
  });
  server.listen(port, '127.0.0.1', () => console.log(`Откройте http://localhost:${port} (остановить: Ctrl+C)`));
}
