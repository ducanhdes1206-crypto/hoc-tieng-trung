import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  DAILY_LIMIT, INTERVALS, addLearned, allDue, countLevels, dueToday, gradeCard, markWrong, mostMissed, reviewedOn,
} from '../js/review.js';
import {
  LONG_BREAK, addDays, buildPlan, calendarOf, catchUp, respread, todayTask, withStatus,
} from '../js/schedule.js';
import { sumSkills } from '../js/scoring.js';
import { KEY, emptyState, loadState, makeBackup, readBackup, saveState } from '../js/store.js';

const course = JSON.parse(readFileSync(new URL('../data/hsk1.json', import.meta.url), 'utf8'));
const original = buildPlan(course);
const passFirst = (n) => Object.fromEntries(original.slice(0, n).map((i) => [i.key, { result: 'passed' }]));
const weekday = (iso) => new Date(`${iso}T12:00`).getDay();
const card = (level, due = '2027-01-01') => ({ level, due, wrong: 0, last: null });

test('đúng thì lên một mức và hẹn sau 1, 2, 4, 7, 14, 30 ngày', () => {
  assert.deepEqual(INTERVALS, [1, 2, 4, 7, 14, 30]);
  const today = '2027-01-10';
  const dues = [0, 1, 2, 3, 4, 5].map((level) => {
    const next = gradeCard(card(level), true, today);
    return [next.level, next.due];
  });
  assert.deepEqual(dues, [[1, '2027-01-12'], [2, '2027-01-14'], [3, '2027-01-17'], [4, '2027-01-24'], [5, '2027-02-09'], [5, '2027-02-09']]);
});

test('sai thì xuống hai mức, không dưới 0, hẹn lại ngày mai và đếm số lần sai', () => {
  const levels = [0, 1, 2, 3, 4, 5].map((level) => gradeCard(card(level), false, '2027-02-28').level);
  assert.deepEqual(levels, [0, 0, 0, 1, 2, 3]);
  const next = gradeCard(card(3), false, '2027-02-28');
  assert.deepEqual([next.due, next.wrong, next.last], ['2027-03-01', 1, '2027-02-28']);
});

test('chỉ từ của bài đã học mới có thẻ, thẻ cũ giữ nguyên', () => {
  assert.deepEqual(addLearned({}, course, {}, '2026-12-28'), {});
  const cards = addLearned({}, course, passFirst(1), '2026-12-28');
  assert.deepEqual(Object.keys(cards), course.lessons[0].words.map((w) => w.zh));
  assert.ok(Object.values(cards).every((c) => c.level === 0 && c.due === '2026-12-29'));
  assert.equal(dueToday(cards, '2026-12-28').length, 0);
  assert.equal(dueToday(cards, '2026-12-29').length, 5);
  const later = addLearned({ ...cards, 你: card(4, '2027-02-01') }, course, passFirst(2), '2026-12-30');
  assert.deepEqual(later.你, card(4, '2027-02-01'));
});

test('tối đa 20 thẻ mỗi ngày, tính cả thẻ đã ôn trong ngày', () => {
  const today = '2027-03-01';
  let cards = Object.fromEntries(Array.from({ length: 50 }, (_, i) => [`t${i}`, card(i % 6, addDays(today, -(i % 9)))]));
  assert.equal(dueToday(cards, today).length, DAILY_LIMIT);
  for (const [i, zh] of dueToday(cards, today).entries()) {
    cards = { ...cards, [zh]: gradeCard(cards[zh], i % 3 !== 0, today) };
    assert.equal(dueToday(cards, today).length, DAILY_LIMIT - i - 1);
  }
  assert.equal(reviewedOn(cards, today), 20);
  assert.equal(dueToday(cards, today).length, 0);
  assert.equal(dueToday(cards, addDays(today, 1)).length, 20);
  assert.equal(allDue({ a: card(0, '2027-03-01'), b: card(5, '2027-02-20') }, today)[0], 'b');
});

test('từ sai trong buổi học được hẹn ngày mai, không chiếm lượt 20 thẻ', () => {
  const cards = markWrong({ 你: card(4, '2027-02-20') }, [{ zh: '你' }, { zh: '没有thẻ' }], '2027-02-01');
  assert.deepEqual(cards, { 你: { level: 2, due: '2027-02-02', wrong: 1, last: null } });
});

test('đếm số từ từng mức và từ hay sai nhất', () => {
  const cards = { a: { ...card(0), wrong: 3 }, b: { ...card(2), wrong: 5 }, c: card(2), d: { ...card(1), wrong: 3 } };
  assert.deepEqual(countLevels(cards), [1, 1, 2, 0, 0, 0]);
  assert.deepEqual(mostMissed(cards).map((m) => m.zh), ['b', 'a', 'd']);
  assert.equal(mostMissed(cards, 1).length, 1);
});

test('đổi ngày học: mọi buổi rơi vào 3 ngày đã chọn, đúng thứ tự, tránh Tết', () => {
  const plan = withStatus(original, passFirst(3));
  for (const days of [[2, 4, 6], [0, 1, 2], [5, 6, 0], [1, 3, 5]]) {
    const { changes } = respread(plan, original, '2027-01-02', calendarOf(course, days));
    const dates = plan.slice(3).map((i) => changes[i.key]);
    assert.equal(Object.keys(changes).length, 39);
    for (const [i, date] of dates.entries()) {
      assert.ok(days.includes(weekday(date)), date);
      assert.ok(date < '2027-02-04' || date > '2027-02-14', date);
      assert.ok(date >= '2027-01-02' && (i === 0 || dates[i - 1] < date));
    }
  }
});

test('đổi ngày học rồi đổi lại thì về đúng lịch gốc', () => {
  const plan = withStatus(original, {});
  const away = respread(plan, original, '2026-12-25', calendarOf(course, [2, 4, 6])).changes;
  assert.equal(away['lesson-1'], '2026-12-29');
  const back = respread(withStatus(buildPlan(course, away), {}), original, '2026-12-25', calendarOf(course, [1, 3, 5])).changes;
  assert.deepEqual(back, Object.fromEntries(original.map((i) => [i.key, i.date])));
});

test('đổi ngày học khi đang chờ buổi ôn: ôn trước, làm lại sau', () => {
  const progress = { ...passFirst(5), 'test-1': { result: 'retry', review: { date: '2027-01-11', done: null } } };
  const { changes, reviewDate } = respread(withStatus(original, progress), original, '2027-01-09', calendarOf(course, [2, 4, 6]));
  assert.deepEqual([reviewDate, changes['test-1'], changes['lesson-6']], ['2027-01-09', '2027-01-12', '2027-01-14']);
});

test('nghỉ lâu: bài đang dở chuyển sang hôm nay, các buổi sau xếp tiếp', () => {
  const calendar = calendarOf(course);
  const plan = withStatus(original, passFirst(2)); // đang chờ bài 3, ngày 01/01
  assert.deepEqual(catchUp(plan, '2027-01-01', calendar), { plan, daysLate: 0 });
  const { plan: moved, daysLate } = catchUp(plan, '2027-01-19', calendar);
  assert.equal(daysLate, 18);
  assert.ok(daysLate >= LONG_BREAK);
  assert.deepEqual(moved.slice(2, 5).map((i) => i.date), ['2027-01-19', '2027-01-20', '2027-01-22']);
  const task = todayTask(moved, '2027-01-19');
  assert.deepEqual([task.type, task.item.key, task.next.date], ['do', 'lesson-3', '2027-01-20']);
  for (let i = 3; i < moved.length; i += 1) assert.ok(moved[i - 1].date < moved[i].date);
});

test('nghỉ lâu khi còn buổi ôn, khi chỉ còn bài cuối, và khi đã học xong', () => {
  const calendar = calendarOf(course);
  const progress = { ...passFirst(5), 'test-1': { result: 'retry', review: { date: '2027-01-11', done: null } } };
  const review = catchUp(withStatus(original, progress), '2027-01-25', calendar).plan.find((i) => i.key === 'test-1');
  assert.deepEqual([review.review.date, review.date], ['2027-01-25', '2027-01-27']);
  assert.equal(catchUp(withStatus(original, passFirst(41)), '2027-05-05', calendar).plan.at(-1).date, '2027-05-05');
  assert.equal(catchUp(withStatus(original, passFirst(42)), '2027-05-05', calendar).daysLate, 0);
});

test('cộng kỹ năng của nhiều buổi', () => {
  const record = (v, l, g) => ({ skills: { vocab: { correct: v, total: 10 }, listening: { correct: l, total: l === null ? 0 : 3 }, grammar: { correct: g, total: 4 } } });
  const { skills, comment } = sumSkills([record(9, 1, 3), record(10, 2, 4)]);
  assert.deepEqual(skills.listening, { correct: 3, total: 6 });
  assert.equal(comment, 'Tốt nhất là từ vựng. Nên luyện thêm phần nghe.');
  assert.equal(sumSkills([]).comment, '');
});

test('sao lưu, xóa, khôi phục cho lại đúng dữ liệu cũ', () => {
  const data = {};
  const storage = { getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = v; } };
  const state = emptyState();
  state.settings.studyDays = [2, 4, 6];
  state.progress = { 'hsk1.json': passFirst(2) };
  state.history = { 'hsk1.json': [{ key: 'lesson-1', score: 88, note: 'nhầm thanh 2 "và" 3' }] };
  state.cards = { 'hsk1.json': addLearned({}, course, passFirst(2), '2026-12-30') };
  const file = makeBackup(state, '2026-12-30');
  saveState(storage, emptyState());
  const restored = readBackup(file);
  assert.equal(restored.savedAt, '2026-12-30');
  saveState(storage, restored.state);
  assert.deepEqual(loadState(storage), { state, problem: null });
});

test('file không phải bản sao lưu thì báo rõ và không làm hỏng gì', () => {
  const good = JSON.parse(makeBackup(emptyState(), '2026-12-30'));
  for (const text of ['', 'xin chào', '[]', 'null', '{"lessons":[]}', JSON.stringify({ ...good, savedAt: 'hôm qua' })]) {
    assert.throws(() => readBackup(text), /không phải file sao lưu/);
  }
  for (const state of [null, { ...good.state, version: 9 }, { ...good.state, history: { a: {} } }, { ...good.state, cards: [] }]) {
    assert.throws(() => readBackup(JSON.stringify({ ...good, state })), /bị hỏng/);
  }
});

test('tiến độ lưu từ giai đoạn trước vẫn đọc được', () => {
  const { cards, ...old } = emptyState();
  delete old.settings.studyDays;
  const { state, problem } = loadState({ getItem: () => JSON.stringify(old), setItem() {} });
  assert.equal(problem, null);
  assert.deepEqual([state.cards, state.settings.studyDays], [cards, null]);
});
