// Diễn biến một buổi học 5 bước. Không đụng tới giao diện.
// Buổi học là một đối tượng JSON, lưu được bất cứ lúc nào nên thoát giữa chừng không mất gì:
// { key, relearn, step, index, steps: [[câu hỏi], ...5], pause, done }

import {
  answerIndex, arrange, canArrange, choice, grammarItems, newWords, selfTest, sentenceChoice, shuffle, twoWayCheck,
} from './quiz.js';
import { commentOn, gradeOf, passesCheck, percent, resultOf, sessionScore } from './scoring.js';

export const STEPS = [
  { name: 'Kiểm tra bài trước', minutes: 15 },
  { name: 'Từ mới', minutes: 20 },
  { name: 'Ngữ pháp', minutes: 15 },
  { name: 'Nghe và nhại theo', minutes: 15 },
  { name: 'Tự kiểm tra', minutes: 10 },
];

/** Buổi ôn sau bài kiểm tra chưa đạt. */
export const REVIEW_STEPS = [
  { name: 'Từ làm sai' },
  { name: 'Câu làm sai' },
  { name: 'Bài cần ôn nhất' },
];

export const stepsOf = (session) => (session.review ? REVIEW_STEPS : STEPS);

const lessonById = (course, id) => course.lessons.find((l) => l.id === id);
const lessonsBefore = (course, id) => course.lessons.filter((l) => l.id < id);
const wordsUpTo = (course, id) => course.lessons.filter((l) => l.id <= id).flatMap((l) => l.words);

/** Bài phát âm là các bài nằm trong phạm vi bài kiểm tra pinyin. */
function isPronunciation(course, id) {
  return course.tests.some((t) => t.type === 'pinyin' && id >= t.lessons[0] && id <= t.lessons[1]);
}

/** Từ cần hỏi lại ở bước 1: từ của bài trước, hoặc từ sai trong bài kiểm tra vừa làm. */
function wordsToCheck(course, plan, key, progress) {
  const previous = plan[plan.findIndex((i) => i.key === key) - 1];
  if (!previous) return [];
  if (previous.kind === 'lesson') return previous.data.words;
  const wrong = progress[previous.key]?.wrongWords ?? [];
  return course.lessons.flatMap((l) => l.words).filter((w) => wrong.includes(w.zh));
}

function lessonSteps(course, id, rng) {
  const lesson = lessonById(course, id);
  return [
    newWords(lesson.words, wordsUpTo(course, id), rng),
    grammarItems(lesson, rng),
    lesson.sentences.map((sentence) => ({ type: 'shadow', sentence, audio: true, picked: null })),
    selfTest({
      lesson, earlier: lessonsBefore(course, id), isPronunciation: isPronunciation(course, id), rng,
    }),
  ];
}

export function createSession({ course, plan, key, progress, rng }) {
  const item = plan.find((i) => i.key === key);
  const check = twoWayCheck(wordsToCheck(course, plan, key, progress), wordsUpTo(course, item.id), rng);
  return {
    key,
    relearn: false,
    step: check.length ? 0 : 1,
    index: 0,
    steps: [check, ...lessonSteps(course, item.id, rng)],
    pause: null,
    done: false,
  };
}

/**
 * Buổi ôn chỉ gồm các từ và câu đã sai trong bài kiểm tra `record`, cùng bài yếu nhất.
 * Không tính điểm, sai thì hỏi lại tới khi đúng.
 */
export function createReview({ course, record, rng }) {
  const pool = wordsUpTo(course, record.upTo);
  const sentences = course.lessons.filter((l) => l.id <= record.upTo).flatMap((l) => l.sentences);
  const unique = (list) => [...new Map(list.filter(Boolean).map((x) => [x.zh, x])).values()];
  const practice = (item) => ({ ...item, practice: true });
  const ask = record.type === 'pinyin' ? 'pinyin' : 'meaning';
  const weakest = lessonById(course, record.weakest);
  return {
    key: record.key,
    review: true,
    step: 0,
    index: 0,
    steps: [
      newWords(unique(record.wrong.map((w) => w.word)), pool, rng, ask),
      unique(record.wrong.map((w) => w.sentence)).map((s) => practice(canArrange(s)
        ? arrange(s, rng) : sentenceChoice('sentence', s, sentences, rng))),
      weakest ? [
        { type: 'explain', lesson: weakest.id },
        ...shuffle(weakest.words, rng).map((w, i) => practice(choice(i % 2 ? 'hanzi' : 'meaning', w, pool, rng))),
        ...grammarItems(weakest, rng).slice(1)] : [],
    ],
    pause: null,
    done: false,
  };
}

export const currentItem = (session) => session.steps[session.step]?.[session.index] ?? null;

export function isAnswered(item) {
  if (item.type === 'arrange') return item.correct !== null;
  return item.type === 'choice' || item.type === 'shadow' ? item.picked !== null : false;
}

export function isCorrect(item) {
  if (item.type === 'arrange') return item.correct === true;
  if (item.type === 'shadow') return item.picked === true;
  return item.picked === answerIndex(item);
}

/** Đếm câu đúng. Không tính câu bị bỏ qua và câu hỏi lại lần hai. */
export function tally(items) {
  const counted = items.filter((i) => isAnswered(i) && !i.skipped && !i.retry);
  return { correct: counted.filter(isCorrect).length, total: counted.length };
}

/** Bỏ qua câu nghe khi máy không có giọng đọc, và chuyển bước khi hết câu. */
export function settle(session, canHear) {
  while (!session.done && !session.pause) {
    const items = session.steps[session.step];
    const item = items[session.index];
    if (item && !(item.audio && !canHear && !isAnswered(item))) return;
    if (item) {
      item.skipped = true;
      session.index += 1;
    } else if (!session.review && session.step === 0 && tally(items).total) {
      const result = tally(items);
      session.pause = { ...result, passed: passesCheck(result) };
    } else if (session.step === stepsOf(session).length - 1) {
      session.done = true;
    } else {
      session.step += 1;
      session.index = 0;
    }
  }
}

export function next(session, canHear) {
  session.index += 1;
  settle(session, canHear);
}

/** Bài phải học lại nếu bước 1 chưa đạt, hoặc null. Sau bài kiểm tra thì chỉ hỏi lại từ sai. */
export function lessonToRelearn(session, plan) {
  if (!session.pause || session.pause.passed) return null;
  const previous = plan[plan.findIndex((i) => i.key === session.key) - 1];
  return previous?.kind === 'lesson' ? previous : null;
}

/** Đi tiếp sau bước 1. Trả về true nếu buổi này chuyển thành buổi học lại bài trước. */
export function resume(session, { course, plan, rng, canHear }) {
  const previous = lessonToRelearn(session, plan);
  if (previous) {
    session.key = previous.key;
    session.relearn = true;
    session.steps = [session.steps[0], ...lessonSteps(course, previous.id, rng)];
  }
  session.pause = null;
  session.step = 1;
  session.index = 0;
  settle(session, canHear);
  return Boolean(previous);
}

/** Làm sai câu luyện tập thì hỏi lại ở cuối nhóm, cho tới khi đúng. Câu hỏi lại không tính điểm. */
export function repeatIfWrong(session, rng) {
  const item = currentItem(session);
  if (!item.practice || isCorrect(item)) return;
  const items = session.steps[session.step];
  let end = session.index + 1;
  while (items[end]?.type === item.type) end += 1;
  const again = item.type === 'arrange' ? arrange(item.sentence, rng)
    : item.sentence ? sentenceChoice(item.ask, item.sentence, item.options, rng)
    : choice(item.ask, item.word, item.options, rng);
  items.splice(end, 0, { ...again, practice: true, retry: true });
}

const distinctWrong = (items, idOf) => new Set(items.filter((i) => isAnswered(i) && !i.skipped && !i.retry && !isCorrect(i)).map(idOf)).size;

/** Kết quả buổi học để hiện ở màn hình đánh giá và lưu lại. */
export function summarize(session) {
  const [check, words, grammar, shadowing, test] = session.steps;
  const all = [...check, ...test];
  const skill = (items, idOf) => ({ ...tally(items), wrong: distinctWrong(items, idOf) });
  const zh = (i) => i.word.zh;
  const skills = {
    vocab: skill(all.filter((i) => i.ask === 'meaning' || i.ask === 'hanzi'), zh),
    listening: skill(test.filter((i) => i.ask === 'listen' || i.ask === 'tone'), zh),
    grammar: skill([...grammar, ...test].filter((i) => i.type === 'arrange'), (i) => i.sentence.zh),
  };
  const parts = {
    previous: percent(tally(check)),
    selfTest: percent(tally(test)),
    shadowing: percent(tally(shadowing)),
  };
  const score = sessionScore(parts);
  const wrongWords = new Map([...check, ...words, ...test]
    .filter((i) => i.type === 'choice' && isAnswered(i) && !i.skipped && !isCorrect(i))
    .map((i) => [i.word.zh, i.word]));
  return {
    key: session.key,
    relearn: session.relearn,
    score,
    grade: gradeOf(score).id,
    result: resultOf(score),
    parts,
    skills,
    comment: commentOn(skills),
    wrongWords: [...wrongWords.values()],
    note: '',
    feeling: null,
  };
}
