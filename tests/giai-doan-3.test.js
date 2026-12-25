import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createExam, examSpec, gradeExam, isFilled, isSkipped, neighbour, skipAudio } from '../js/exam.js';
import { answerIndex, confusable, firstToneOf } from '../js/quiz.js';
import {
  buildPlan, calendarOf, isExam, needsReview, reschedule, scheduleReview, todayTask, weekOf, withStatus,
} from '../js/schedule.js';
import { examParts, examVerdict } from '../js/scoring.js';
import { createReview, currentItem, isAnswered, next, repeatIfWrong, settle } from '../js/session.js';

const course = JSON.parse(readFileSync(new URL('../data/hsk1.json', import.meta.url), 'utf8'));
const plan = buildPlan(course);
const calendar = calendarOf(course);
const exams = plan.filter(isExam);
const words = new Map(course.lessons.flatMap((l) => l.words).map((w) => [w.zh, w]));
const specOf = (key) => examSpec(course, plan.find((i) => i.key === key));

function seeded(seed) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

const make = (key, seed = 1, previous = null) => createExam({ course, spec: specOf(key), key, previous, now: 0, rng: seeded(seed) });

function fill(item, right) {
  if (item.type === 'choice') {
    item.picked = right ? answerIndex(item) : (answerIndex(item) + 1) % item.options.length;
    return;
  }
  const left = item.tiles.map((_, i) => i);
  item.placed = item.sentence.tokens.map((t) => left.splice(left.findIndex((i) => item.tiles[i] === t), 1)[0]);
  if (!right) item.placed.pop(); // thiếu một mảnh
}

/** Làm bài, sai đúng số câu đã cho ở từng phần. */
function take(key, wrong = {}, seed = 1) {
  const exam = make(key, seed);
  const left = { ...wrong };
  for (const item of exam.items) {
    const right = !(left[item.part] > 0);
    if (!right) left[item.part] -= 1;
    fill(item, right);
  }
  return exam;
}
const grade = (key, wrong, seed) => gradeExam(take(key, wrong, seed), specOf(key));

test('có 9 bài: 7 bài kiểm tra và 2 đề luyện dùng chung mức đạt với bài cuối', () => {
  assert.equal(exams.length, 9);
  const mock = specOf('lesson-34');
  assert.deepEqual([mock.type, mock.durationMinutes, mock.passScore, mock.maxScore, mock.lessons], ['final', 35, 160, 200, [1, 33]]);
});

test('Kiểm tra 2: 16 từ và 3 câu là chưa đạt, 16 từ và 4 câu là đạt', () => {
  assert.equal(grade('test-2', { words: 4, sentences: 2 }).passed, false);
  assert.equal(grade('test-2', { words: 4, sentences: 1 }).passed, true);
  assert.equal(grade('test-2', { words: 5 }).passed, false);
});

test('Kiểm tra 1: mỗi phần cần ít nhất 14/20', () => {
  assert.equal(grade('test-1', { tones: 6, pinyin: 6 }).passed, true);
  assert.equal(grade('test-1', { tones: 7 }).passed, false);
  assert.equal(grade('test-1', { pinyin: 7 }).passed, false);
});

test('thang 200 điểm: đạt từ 160', () => {
  for (const key of ['lesson-34', 'lesson-35', 'test-7']) {
    const pass = grade(key, { listening: 8 });
    assert.deepEqual([pass.score, pass.passed], [160, true]);
    const miss = grade(key, { listening: 4, reading: 5 });
    assert.deepEqual([miss.score, miss.passed], [155, false]);
  }
});

test('bỏ qua phần nghe thì không tính sai, kết quả dựa trên phần còn lại', () => {
  const spec = specOf('test-7');
  const exam = make('test-7');
  skipAudio(exam);
  assert.equal(exam.items[exam.index].part, 'reading');
  exam.items.filter((i) => !i.audio).forEach((i) => fill(i, true));
  const record = gradeExam(exam, spec);
  assert.deepEqual([record.score, record.passed, record.wrong.length], [200, true, 0]);
  assert.equal(examVerdict(specOf('test-1'), { tones: { correct: 0, total: 0 }, pinyin: { correct: 14, total: 20 } }).passed, true);
  assert.equal(examVerdict(specOf('test-1'), { tones: { correct: 0, total: 0 }, pinyin: { correct: 13, total: 20 } }).passed, false);
  assert.equal(examVerdict(specOf('test-1'), { tones: { correct: 0, total: 0 }, pinyin: { correct: 0, total: 0 } }).passed, false);
});

test('đúng số câu mỗi phần, câu hỏi chỉ lấy từ file dữ liệu và trong phạm vi', () => {
  for (const { key } of exams) {
    const spec = specOf(key);
    for (let seed = 1; seed <= 20; seed += 1) {
      const { items } = make(key, seed);
      for (const part of examParts(spec)) assert.equal(items.filter((i) => i.part === part.id).length, part.of, `${key} ${part.id}`);
      for (const item of items) {
        const lesson = course.lessons.find((l) => l.id === item.lesson);
        assert.ok(item.word ? lesson.words.includes(item.word) : lesson.sentences.includes(item.sentence));
        assert.ok(item.lesson <= spec.lessons[1]);
        if (item.type !== 'choice') continue;
        assert.equal(item.options.length, 4);
        assert.ok(answerIndex(item) >= 0, `${key} ${item.ask} ${item.word?.zh}`);
        if (item.sentence) assert.equal(new Set(item.options.map((o) => o.vi)).size, 4);
        else if (typeof item.options[0] === 'object') assert.equal(item.options.filter((o) => confusable(o, item.word)).length, 1);
      }
      for (const { id } of examParts(spec)) {
        const asked = items.filter((i) => i.part === id).map((i) => (i.word ?? i.sentence).zh);
        assert.equal(new Set(asked).size, asked.length, `${key} ${id} hỏi trùng`);
      }
    }
  }
});

test('Kiểm tra 2–6: 15 từ trong phạm vi, 5 từ của bài cũ, bài nào cũng có câu hỏi', () => {
  for (const key of ['test-2', 'test-3', 'test-4', 'test-5', 'test-6']) {
    const spec = specOf(key);
    const asked = make(key).items.filter((i) => i.part === 'words');
    assert.equal(asked.filter((i) => i.lesson >= spec.lessons[0]).length, 15);
    assert.equal(asked.filter((i) => i.lesson < spec.lessons[0]).length, 5);
    assert.equal(new Set(asked.filter((i) => i.lesson >= spec.lessons[0]).map((i) => i.lesson)).size, 5);
  }
});

test('làm lại thì câu hỏi khác lần trước', () => {
  for (const { key } of exams) {
    const first = gradeExam(make(key, 1), specOf(key));
    const again = make(key, 2, first);
    const same = again.items.filter((i) => first.asked.includes((i.word ?? i.sentence).zh)).length;
    if (key === 'test-1') assert.notDeepEqual(again.items.map((i) => i.word.zh), make(key, 1).items.map((i) => i.word.zh)); // 5 bài đầu chỉ có 29 từ
    else assert.equal(same, 0, key);
  }
});

test('thanh của chữ đầu tiên đọc đúng từ pinyin, bỏ qua từ bị biến điệu', () => {
  const tones = { 爸爸: 4, 谢谢: 4, 老师: 3, 我们: 3, 您: null, 你好: null, 对不起: 4, 没关系: 2, 不客气: 2, 女儿: 3, 可以: null, 家人: 1 };
  for (const [zh, tone] of Object.entries(tones)) assert.equal(firstToneOf(words.get(zh)), tone, zh);
});

test('bảng điểm theo bài cộng lại đúng tổng, và chỉ ra bài yếu nhất', () => {
  const exam = take('test-3');
  exam.items.filter((i) => i.lesson === 13).forEach((i) => fill(i, false));
  const record = gradeExam(exam, specOf('test-3'));
  assert.equal(record.weakest, 13);
  assert.equal(record.byLesson.reduce((n, l) => n + l.total, 0), 25);
  assert.equal(record.byLesson.reduce((n, l) => n + l.correct, 0), 25 - record.wrong.length);
  assert.equal(grade('test-3').weakest, null);
});

test('câu bỏ trống tính là chưa đúng', () => {
  const record = gradeExam(make('test-2'), specOf('test-2'));
  assert.deepEqual([record.passed, record.wrong.length, record.wrong[0].picked], [false, 25, null]);
});

test('đi tới đi lui giữa các câu, không dừng ở câu nghe đã bỏ qua', () => {
  const exam = make('test-1');
  assert.equal(neighbour(exam, -1), -1);
  assert.equal(neighbour(exam, 1), 1);
  exam.index = 5;
  skipAudio(exam);
  assert.equal(exam.index, 20);
  assert.equal(neighbour(exam, -1), -1);
  assert.ok(isSkipped(exam, exam.items[0]) && !isFilled(exam.items[20]));
  assert.equal(neighbour(exam, 1, 39), -1);
});

test('đồng hồ 35 phút chỉ có ở đề luyện và bài cuối', () => {
  for (const { key } of exams) assert.equal(make(key).deadline, ['lesson-34', 'lesson-35', 'test-7'].includes(key) ? 35 * 60000 : null);
});

test('buổi ôn chỉ gồm từ và câu sai cùng bài yếu nhất, và học hết được', () => {
  for (const { key } of exams) {
    for (const canHear of [true, false]) {
      const record = JSON.parse(JSON.stringify(gradeExam(make(key), specOf(key)))); // bỏ trống hết
      const session = createReview({ course, record, rng: seeded(3) });
      const weakest = course.lessons.find((l) => l.id === record.weakest);
      const allowed = new Set([...record.wrong.map((w) => (w.word ?? w.sentence).zh), ...weakest.words.map((w) => w.zh), ...weakest.sentences.map((s) => s.zh)]);
      for (const item of session.steps.flat()) {
        if (item.type !== 'explain') assert.ok(allowed.has((item.word ?? item.sentence).zh));
      }
      let first = true;
      for (let i = 0; i < 600 && !session.done; i += 1) {
        settle(session, canHear);
        if (session.done) break;
        assert.equal(session.pause, null);
        const item = currentItem(session);
        if (item.type === 'arrange') item.correct = !first || item.retry === true;
        else if (item.type === 'choice') fill(item, !first || item.retry === true);
        if (isAnswered(item)) { repeatIfWrong(session, seeded(i)); first = false; }
        next(session, canHear);
      }
      assert.ok(session.done, key);
    }
  }
});

test('chưa đạt: buổi kế tiếp để ôn, buổi sau nữa làm lại, các buổi sau lùi theo và tránh Tết', () => {
  const { reviewDate, changes } = scheduleReview(plan, 'test-2', '2027-01-22', calendar);
  assert.deepEqual([reviewDate, changes['test-2']], ['2027-01-25', '2027-01-27']);
  const moved = buildPlan(course, changes);
  for (let i = 1; i < moved.length; i += 1) assert.ok(moved[i - 1].date < moved[i].date);
  assert.ok(moved.every((i) => i.date < '2027-02-04' || i.date > '2027-02-14'));
});

test('chưa đạt thì ôn trước, ôn xong mới làm lại, bài sau chưa mở', () => {
  const passed = Object.fromEntries(plan.slice(0, plan.findIndex((i) => i.key === 'test-1')).map((i) => [i.key, { result: 'passed' }]));
  const { reviewDate, changes } = scheduleReview(plan, 'test-1', '2027-01-08', calendar);
  const at = (done) => withStatus(buildPlan(course, changes), { ...passed, 'test-1': { result: 'retry', review: { date: reviewDate, done } } });
  const before = at(null);
  const item = before.find((i) => i.key === 'test-1');
  assert.ok(needsReview(item));
  assert.equal(before.find((i) => i.key === 'lesson-6').status, 'locked');
  assert.equal(todayTask(before, '2027-01-09').next.isReview, true);
  const today = todayTask(before, reviewDate);
  assert.deepEqual([today.type, today.item.isReview, today.next.key], ['do', true, 'test-1']);
  assert.equal(weekOf(before, reviewDate).find((d) => d.iso === reviewDate).review.key, 'test-1');
  const after = todayTask(at(reviewDate), item.date);
  assert.deepEqual([after.type, after.item.key, after.item.isReview], ['do', 'test-1', undefined]);
});

test('ôn muộn thì buổi làm lại không rơi vào quá khứ', () => {
  const { changes } = scheduleReview(plan, 'test-1', '2027-01-08', calendar);
  const late = reschedule(buildPlan(course, changes), 'test-1', '2027-01-20', calendar);
  assert.equal(late['test-1'], '2027-01-22');
});

test('lưu giữa chừng rồi đọc lại thì bài làm chấm ra kết quả như cũ', () => {
  const exam = take('test-4', { words: 3, sentences: 1 });
  assert.deepEqual(gradeExam(JSON.parse(JSON.stringify(exam)), specOf('test-4')), gradeExam(exam, specOf('test-4')));
});
