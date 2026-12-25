import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildPlan, formatDate, groupStages, leadChar, localISO, todayTask, weekOf, withStatus } from '../js/schedule.js';
import { KEY, emptyState, loadState, saveState } from '../js/store.js';
import { artFor, artMarkup } from '../js/art.js';
import { sceneryCount, sceneryMarkup, skyColor } from '../js/scenery.js';
import { checkCourse } from '../js/data.js';

const read = (name) => JSON.parse(readFileSync(new URL(`../data/${name}`, import.meta.url), 'utf8'));
const course = read('hsk1.json');
const plan = buildPlan(course);
const passFirst = (n) => Object.fromEntries(plan.slice(0, n).map((i) => [i.key, { result: 'passed' }]));

function memoryStorage(initial = {}) {
  const data = { ...initial };
  return { data, getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = v; } };
}

test('mọi file trong data/index.json đều đúng cấu trúc', () => {
  for (const file of read('index.json')) checkCourse(read(file), file);
  assert.throws(() => checkCourse({ lessons: [] }, 'x.json'));
});

test('lộ trình có 35 bài và 7 bài kiểm tra, đúng thứ tự', () => {
  assert.equal(plan.filter((i) => i.kind === 'lesson').length, 35);
  assert.equal(plan.filter((i) => i.kind === 'test').length, 7);
  assert.deepEqual(plan.slice(4, 7).map((i) => i.key), ['lesson-5', 'test-1', 'lesson-6']);
  assert.equal(plan.at(-1).key, 'test-7');
  assert.deepEqual(groupStages(plan).map((s) => s.length), [6, 6, 6, 6, 6, 6, 6]);
});

test('lúc đầu chỉ mở bài 1', () => {
  const statuses = withStatus(plan, {}).map((i) => i.status);
  assert.equal(statuses[0], 'current');
  assert.ok(statuses.slice(1).every((s) => s === 'locked'));
});

test('học xong một bài thì mở bài kế tiếp, cần học lại thì chưa mở', () => {
  assert.deepEqual(withStatus(plan, passFirst(1)).slice(0, 3).map((i) => i.status), ['passed', 'current', 'locked']);
  const retry = withStatus(plan, { 'lesson-1': { result: 'retry' } });
  assert.deepEqual(retry.slice(0, 2).map((i) => i.status), ['retry', 'locked']);
});

test('việc hôm nay theo từng trường hợp', () => {
  const at = (done, day) => {
    const t = todayTask(withStatus(plan, passFirst(done)), day);
    return [t.type, t.item?.key, t.next?.key];
  };
  assert.deepEqual(at(0, '2026-12-25'), ['waiting', undefined, 'lesson-1']);
  assert.deepEqual(at(0, '2026-12-28'), ['do', 'lesson-1', 'lesson-2']);
  assert.deepEqual(at(1, '2026-12-28'), ['review', undefined, 'lesson-2']);
  assert.deepEqual(at(5, '2027-01-08'), ['do', 'test-1', 'lesson-6']);
  assert.deepEqual(at(1, '2027-01-02'), ['do', 'lesson-2', 'lesson-3']); // lỡ một buổi
  assert.deepEqual(at(42, '2027-05-01'), ['finished', undefined, undefined]);
});

test('một tuần bắt đầu từ thứ Hai và gắn đúng bài', () => {
  for (const day of ['2026-12-28', '2027-01-03']) {
    const week = weekOf(plan, day);
    assert.deepEqual([week[0].iso, week[6].iso], ['2026-12-28', '2027-01-03']);
    assert.deepEqual(week.map((d) => d.item?.key ?? null),
      ['lesson-1', null, 'lesson-2', null, 'lesson-3', null, null]);
  }
});

test('ngày tính theo giờ của máy', () => {
  assert.equal(localISO(new Date(2027, 1, 3, 0, 5)), '2027-02-03');
  assert.equal(localISO(new Date(2027, 1, 3, 23, 55)), '2027-02-03');
  assert.equal(formatDate('2027-02-03'), 'Thứ Tư, 03/02/2027');
});

test('lưu rồi đọc lại đúng như cũ', () => {
  const storage = memoryStorage();
  const state = emptyState();
  state.settings.fontSize = 'large';
  state.progress = { 'hsk1.json': passFirst(2) };
  assert.equal(saveState(storage, state), true);
  assert.deepEqual(loadState(storage), { state, problem: null });
});

test('dữ liệu hỏng thì báo và giữ bản cũ', () => {
  for (const raw of ['{hỏng', 'null', '{"version":99,"progress":{}}']) {
    const storage = memoryStorage({ [KEY]: raw });
    assert.equal(loadState(storage).problem, 'unreadable');
    assert.equal(storage.data[`${KEY}-ban-cu`], raw);
  }
});

test('trình duyệt chặn lưu thì không làm hỏng trang', () => {
  const blocked = { getItem() { throw new Error('chặn'); }, setItem() { throw new Error('chặn'); } };
  assert.equal(loadState(blocked).problem, 'unavailable');
  assert.equal(saveState(blocked, emptyState()), false);
});

test('leadChar: 33 lessons have a character, tests and mocks do not', () => {
  for (const item of plan) {
    const hasWords = item.kind === 'lesson' && item.data.type === 'lesson';
    assert.equal(typeof leadChar(item), hasWords ? 'string' : 'object', item.key);
  }
});

test('mục nào của HSK 1 cũng có hình, khóa chưa có hình thì không lỗi', () => {
  for (const item of plan) {
    const markup = artMarkup(artFor('hsk1.json', item));
    assert.match(markup, /^<svg/);
    assert.doesNotMatch(markup, /undefined|NaN/);
  }
  assert.equal(artFor('hsk2.json', plan[0]), null);
});

test('chặng nào cũng có phong cảnh, kể cả khóa học dài hơn', () => {
  for (let i = -1; i < sceneryCount + 3; i += 1) {
    assert.match(skyColor(i), /^#/);
    assert.doesNotMatch(sceneryMarkup(i), /undefined|NaN/);
  }
});
