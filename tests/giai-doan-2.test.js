import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildPlan, calendarOf, nextStudyDay, reschedule, withStatus } from '../js/schedule.js';
import { commentOn, gradeOf, passesCheck, resultOf, sessionScore } from '../js/scoring.js';
import { answerIndex, arrange, confusable, selfTest, toneOf, twoWayCheck } from '../js/quiz.js';
import {
  createSession, currentItem, isAnswered, isCorrect, lessonToRelearn, next, repeatIfWrong, resume, settle, summarize, tally,
} from '../js/session.js';
import { pickVoice } from '../js/speech.js';

const course = JSON.parse(readFileSync(new URL('../data/hsk1.json', import.meta.url), 'utf8'));
const plan = buildPlan(course);
const calendar = calendarOf(course);
const lessons = course.lessons.filter((l) => l.type === 'lesson');
const allWords = new Map(lessons.flatMap((l) => l.words).map((w) => [w.zh, w]));

/** Số ngẫu nhiên lặp lại được, để kiểm thử luôn cho cùng kết quả. */
function seeded(seed) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

const start = (id, seed = 1, progress = {}) => createSession({ course, plan, key: `lesson-${id}`, progress, rng: seeded(seed) });

function answer(item, right) {
  if (item.type === 'choice') item.picked = right ? answerIndex(item) : (answerIndex(item) + 1) % item.options.length;
  if (item.type === 'shadow') item.picked = right;
  if (item.type === 'arrange') item.correct = right;
}

/** Học hết buổi. `isRight(item, step)` quyết định trả lời đúng hay sai. */
function study(session, { canHear = true, isRight = () => true } = {}) {
  const rng = seeded(9);
  for (let i = 0; i < 500; i += 1) {
    settle(session, canHear);
    if (session.done) return summarize(session);
    if (session.pause) {
      resume(session, { course, plan, rng, canHear });
    } else {
      const item = currentItem(session);
      answer(item, item.retry || isRight(item, session.step));
      if (isAnswered(item)) repeatIfWrong(session, rng);
      next(session, canHear);
    }
  }
  throw new Error('Buổi học không kết thúc');
}

test('bước 1: 79% thì học lại, 80% thì đi tiếp, không làm tròn lên', () => {
  assert.equal(passesCheck({ correct: 79, total: 100 }), false);
  assert.equal(passesCheck({ correct: 80, total: 100 }), true);
  assert.equal(passesCheck({ correct: 799, total: 1000 }), false);
});

test('điểm buổi học: 30% + 60% + 10%, phần thiếu thì chia lại tỷ lệ', () => {
  assert.equal(sessionScore({ previous: 80, selfTest: 90, shadowing: 100 }), 88);
  assert.equal(sessionScore({ previous: null, selfTest: 70, shadowing: 0 }), 60);
  assert.equal(sessionScore({ previous: 90, selfTest: 60, shadowing: null }), 70);
  assert.equal(sessionScore({ previous: null, selfTest: 75, shadowing: null }), 75);
  assert.equal(sessionScore({ previous: null, selfTest: null, shadowing: null }), null);
});

test('xếp loại đúng ở các mốc điểm', () => {
  const names = [100, 90, 89, 80, 79, 60, 59, 0].map((s) => gradeOf(s).name);
  assert.deepEqual(names, ['Rất chắc', 'Rất chắc', 'Đạt', 'Đạt', 'Cần ôn thêm', 'Cần ôn thêm', 'Nên học lại', 'Nên học lại']);
  assert.deepEqual([resultOf(60), resultOf(59)], ['passed', 'retry']);
});

test('nhận xét dựa trên kỹ năng thấp nhất', () => {
  const none = { correct: 0, total: 0, wrong: 0 };
  const full = { correct: 10, total: 10, wrong: 0 };
  assert.equal(commentOn({ vocab: full, listening: { correct: 1, total: 4, wrong: 3 }, grammar: none }),
    'Bạn nhớ nghĩa tốt nhưng nghe còn nhầm 3 từ.');
  assert.match(commentOn({ vocab: full, listening: none, grammar: full }), /đúng hết/);
  assert.match(commentOn({ vocab: { correct: 1, total: 4, wrong: 3 }, listening: none, grammar: none }), /^Bạn còn nhầm nghĩa 3 từ/);
});

test('dời một buổi từ 03/02/2027 thì rơi vào 15/02/2027, tránh Tết', () => {
  assert.equal(nextStudyDay('2027-02-03', calendar), '2027-02-15');
  const item = plan.find((i) => i.date === '2027-02-03');
  const changes = reschedule(plan, item.key, '2027-02-03', calendar);
  assert.equal(changes[item.key], '2027-02-15');
  const moved = buildPlan(course, changes);
  for (let i = 1; i < moved.length; i += 1) assert.ok(moved[i - 1].date < moved[i].date, moved[i].key);
  for (const { date } of moved) {
    assert.ok(date < '2027-02-04' || date > '2027-02-14');
    assert.ok([1, 3, 5].includes(new Date(`${date}T12:00`).getDay()));
  }
  assert.equal(moved.at(-1).date, '2027-04-14'); // buổi cuối rơi vào ngày dự phòng
});

test('học đúng ngày hoặc học sớm thì lịch giữ nguyên, học muộn thì buổi sau không rơi vào quá khứ', () => {
  assert.deepEqual(reschedule(plan, 'lesson-2', '2026-12-28', calendar), {});
  assert.deepEqual(reschedule(plan, 'lesson-2', '2026-12-25', calendar), {});
  const late = reschedule(plan, 'lesson-3', '2027-01-07', calendar);
  assert.equal(late['lesson-3'], '2027-01-08');
  assert.equal(late['lesson-4'], '2027-01-11');
});

test('mỗi câu chọn có đúng một đáp án, các lựa chọn không trùng âm hay trùng nghĩa', () => {
  assert.ok(confusable(allWords.get('他'), allWords.get('她')));
  assert.ok(confusable(allWords.get('二'), allWords.get('两')));
  for (const { id } of lessons) {
    for (let seed = 1; seed <= 5; seed += 1) {
      for (const item of start(id, seed).steps.flat().filter((i) => i.type === 'choice')) {
        assert.equal(item.options.length, 4, `bài ${id}: ${item.word.zh}`);
        assert.ok(answerIndex(item) >= 0);
        if (item.ask === 'tone') continue;
        assert.equal(item.options.filter((o) => confusable(o, item.word)).length, 1);
        for (const o of item.options) assert.deepEqual(o, allWords.get(o.zh)); // chỉ dùng dữ liệu có sẵn
      }
    }
  }
});

test('không hỏi từ hay câu của bài chưa học', () => {
  for (const { id } of lessons) {
    const known = JSON.stringify(lessons.filter((l) => l.id <= id));
    for (const item of start(id).steps.flat()) {
      for (const thing of [item.word, item.sentence, ...(item.options ?? [])]) {
        if (typeof thing === 'object') assert.ok(known.includes(JSON.stringify(thing)));
      }
    }
  }
});

test('tự kiểm tra luôn đủ 10 câu: 4 nghĩa, 3 nghe, 3 xếp câu hoặc 3 thanh điệu', () => {
  for (const { id } of lessons) {
    const kinds = start(id).steps[4].map((i) => i.ask ?? i.type);
    const last = id <= 5 ? 'tone' : 'arrange';
    assert.deepEqual(kinds, [...Array(4).fill('meaning'), ...Array(3).fill('listen'), ...Array(3).fill(last)], `bài ${id}`);
  }
});

test('đọc đúng thanh từ pinyin', () => {
  assert.deepEqual(['他', '你', '大'].map((zh) => toneOf(allWords.get(zh))), [1, 3, 4]);
  assert.equal(toneOf(allWords.get('爸爸')), null);
  assert.equal(toneOf({ zh: '绿', pinyin: 'lǜ' }), 4);
});

test('xếp câu: các mảnh bị xáo và ghép lại được câu gốc', () => {
  for (const s of lessons.flatMap((l) => l.sentences).filter((x) => x.tokens.length > 1)) {
    const item = arrange(s, seeded(3));
    assert.notEqual(item.tiles.join(''), s.tokens.join(''));
    assert.deepEqual([...item.tiles].sort(), [...s.tokens].sort());
  }
});

test('kiểm tra bài trước hỏi mọi từ theo cả hai chiều', () => {
  const { words } = lessons[1];
  const items = twoWayCheck(words, words, seeded(2));
  for (const w of words) assert.deepEqual(items.filter((i) => i.word === w).map((i) => i.ask).sort(), ['hanzi', 'meaning']);
});

test('bài 1 bỏ qua bước 1 và chia lại tỷ lệ điểm', () => {
  const session = start(1);
  assert.equal(session.step, 1);
  const record = study(session);
  assert.equal(record.parts.previous, null);
  assert.equal(record.score, 100);
});

test('mọi bài đều học hết được, có hay không có giọng đọc', () => {
  for (const { id } of lessons) {
    assert.equal(study(start(id)).score, 100);
    const silent = study(start(id), { canHear: false });
    assert.equal(silent.score, 100, `bài ${id} không có giọng đọc`);
    assert.equal(silent.parts.shadowing, null);
    assert.equal(silent.skills.listening.total, 0);
  }
});

test('bước 1 dưới 80% thì chuyển thành buổi học lại bài trước', () => {
  const session = start(3);
  let wrong = 3; // 12 câu, sai 3 còn 75%
  const isRight = (item, step) => step !== 0 || wrong-- <= 0;
  while (!session.pause) {
    const item = currentItem(session);
    answer(item, isRight(item, 0));
    next(session, true);
  }
  assert.equal(session.pause.passed, false);
  assert.equal(lessonToRelearn(session, plan).key, 'lesson-2');
  const record = study(session);
  assert.deepEqual([record.key, record.relearn, record.parts.previous], ['lesson-2', true, 75]);
});

test('sau bài kiểm tra thì hỏi lại từ sai của bài đó, không quay lại bài trước', () => {
  assert.equal(start(6).step, 1);
  const session = start(6, 1, { 'test-1': { result: 'passed', wrongWords: ['大', '你'] } });
  assert.equal(session.steps[0].length, 4);
  const record = study(session, { isRight: (item, step) => step !== 0 });
  assert.deepEqual([record.key, record.relearn], ['lesson-6', false]);
});

test('sai câu luyện tập thì được hỏi lại, câu hỏi lại không tính điểm', () => {
  const record = study(start(6), { isRight: (item, step) => !(step === 2 && item.type === 'arrange') });
  assert.equal(record.score, 100);
  assert.deepEqual(record.skills.grammar, { correct: 3, total: 6, wrong: 3 });
  const quick = study(start(6), { isRight: (item, step) => step !== 1 });
  assert.equal(quick.wrongWords.length, 10);
});

test('sai hết phần tự kiểm tra thì nên học lại, và bài sau chưa mở', () => {
  const record = study(start(2), { isRight: (item, step) => step !== 4 });
  assert.equal(record.score, 40);
  assert.equal(record.result, 'retry');
  const statuses = withStatus(plan, { 'lesson-1': { result: 'passed' }, 'lesson-2': { result: record.result } });
  assert.deepEqual(statuses.slice(0, 3).map((i) => i.status), ['passed', 'retry', 'locked']);
});

test('lưu giữa chừng rồi đọc lại vẫn học tiếp được đúng chỗ', () => {
  let session = start(4);
  for (let i = 0; i < 400; i += 1) {
    settle(session, true);
    if (session.done) break;
    if (session.pause) resume(session, { course, plan, rng: seeded(4), canHear: true });
    else { answer(currentItem(session), true); next(session, true); }
    session = JSON.parse(JSON.stringify(session));
  }
  assert.equal(summarize(session).score, 100);
});

test('câu nghe bấm bỏ qua thì không tính là sai', () => {
  const items = selfTest({ lesson: lessons[5], earlier: lessons.slice(0, 5), isPronunciation: false, rng: seeded(1) });
  items.forEach((item) => { if (item.audio) item.skipped = true; else answer(item, true); });
  assert.deepEqual(tally(items), { correct: 7, total: 7 });
  assert.ok(items.filter((i) => !i.audio).every(isCorrect));
});

test('chỉ nhận giọng tiếng Trung đại lục', () => {
  const voices = [{ lang: 'vi-VN' }, { lang: 'zh-HK' }, { lang: 'zh-TW' }];
  assert.equal(pickVoice(voices), null);
  for (const lang of ['zh-CN', 'zh_CN', 'cmn-Hans-CN']) assert.equal(pickVoice([...voices, { lang }]).lang, lang);
});
