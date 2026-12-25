// Ra đề và chấm bài kiểm tra. Không đụng tới giao diện.
// Bài làm là một đối tượng JSON, lưu được bất cứ lúc nào:
// { key, items, index, stage, deadline, audioSkipped, timeUp, speaking }
// stage: questions (đang làm) → check (xem lại trước khi nộp) → speaking (bài nói) → nộp.

import {
  answerIndex, arrange, canArrange, choice, firstToneOf, sentenceChoice, shuffle, toneOf,
} from './quiz.js';
import { examParts, examVerdict } from './scoring.js';

export const SPEAKING_CHECKS = ['Nói đủ thời gian', 'Không nhìn giấy', 'Đúng thanh điệu', 'Dùng mẫu câu đã học'];

/** Thông số của bài kiểm tra. Đề luyện dùng chung thông số với bài kiểm tra cuối khóa. */
export function examSpec(course, item) {
  if (item.kind === 'test') return item.data;
  const final = course.tests.find((t) => t.type === 'final');
  return { ...final, ...item.data, type: 'final', lessons: final.lessons, speaking: null };
}

/**
 * Lấy `count` mục, chia đều cho các bài. Mục đã hỏi ở lần làm trước (`avoid`) chỉ dùng khi không đủ.
 * Trả về [{ lesson, value }].
 */
function spread(count, lessons, valuesOf, avoid, rng) {
  const groups = shuffle(lessons, rng)
    .map((l) => shuffle(valuesOf(l), rng).map((value) => ({ lesson: l.id, value })));
  const inTurn = (keep) => {
    const lists = groups.map((g) => g.filter(keep));
    const longest = Math.max(0, ...lists.map((l) => l.length));
    return Array.from({ length: longest }, (_, i) => lists.map((l) => l[i])).flat().filter(Boolean);
  };
  const old = (entry) => avoid.has(entry.value.zh);
  const picked = [...inTurn((e) => !old(e)), ...inTurn(old)].slice(0, count);
  return shuffle(picked, rng);
}

const MAKERS = {
  pinyin(spec, { inRange, pool, avoid, rng }) {
    const tone = (w) => toneOf(w) ?? firstToneOf(w);
    const tones = spread(spec.listenTones, inRange, (l) => l.words.filter((w) => tone(w) !== null), avoid, rng);
    const reading = spread(spec.readPinyin, inRange, (l) => l.words, avoid, rng);
    return [
      ...tones.map(({ lesson, value }) => ({ part: 'tones', lesson, ...choice(toneOf(value) === null ? 'firstTone' : 'tone', value, pool, rng) })),
      ...reading.map(({ lesson, value }) => ({ part: 'pinyin', lesson, ...choice('pinyin', value, pool, rng) })),
    ];
  },
  unit(spec, { inRange, before, pool, avoid, rng }) {
    const old = spread(spec.oldWords, before, (l) => l.words, avoid, rng);
    const words = shuffle([...spread(spec.words - old.length, inRange, (l) => l.words, avoid, rng), ...old], rng);
    const sentences = spread(spec.sentences, inRange, (l) => l.sentences.filter(canArrange), avoid, rng);
    return [
      ...words.map(({ lesson, value }, i) => ({ part: 'words', lesson, ...choice(i % 2 ? 'hanzi' : 'meaning', value, pool, rng) })),
      ...sentences.map(({ lesson, value }) => ({ part: 'sentences', lesson, ...arrange(value, rng) })),
    ];
  },
  /** Mỗi phần một nửa hỏi từ, một nửa hỏi cả câu. */
  final(spec, { inRange, pool, avoid, rng }) {
    const half = (n) => Math.ceil(n / 2);
    const [listenWords, readWords] = [half(spec.listening), half(spec.reading)];
    const words = spread(listenWords + readWords, inRange, (l) => l.words, avoid, rng);
    const sentences = spread(spec.listening + spec.reading - words.length, inRange, (l) => l.sentences, avoid, rng);
    const allSentences = inRange.flatMap((l) => l.sentences);
    const listenSentences = spec.listening - listenWords;
    const word = (part, ask) => ({ lesson, value }, i) => ({ part, lesson, ...choice(ask(i), value, pool, rng) });
    const whole = (part, ask) => ({ lesson, value }) => ({ part, lesson, ...sentenceChoice(ask, value, allSentences, rng) });
    return [
      ...words.slice(0, listenWords).map(word('listening', () => 'listen')),
      ...sentences.slice(0, listenSentences).map(whole('listening', 'listenSentence')),
      ...words.slice(listenWords).map(word('reading', (i) => (i % 2 ? 'hanzi' : 'meaning'))),
      ...sentences.slice(listenSentences).map(whole('reading', 'sentence')),
    ];
  },
};

/** `previous` là kết quả lần làm gần nhất, để lần này hỏi câu khác. `now` tính bằng mili giây. */
export function createExam({ course, spec, key, previous = null, now, rng }) {
  const [first, last] = spec.lessons;
  const inRange = course.lessons.filter((l) => l.id >= first && l.id <= last);
  const before = course.lessons.filter((l) => l.id < first);
  return {
    key,
    items: MAKERS[spec.type](spec, {
      inRange, before, pool: [...before, ...inRange].flatMap((l) => l.words), avoid: new Set(previous?.asked ?? []), rng,
    }),
    index: 0,
    stage: 'questions',
    deadline: spec.durationMinutes ? now + spec.durationMinutes * 60000 : null,
    audioSkipped: false,
    timeUp: false,
    speaking: SPEAKING_CHECKS.map(() => false),
  };
}

export const isSkipped = (exam, item) => Boolean(exam.audioSkipped && item.audio);

export function isFilled(item) {
  return item.type === 'arrange' ? item.placed.length === item.tiles.length : item.picked !== null;
}

/** Vị trí câu gần nhất theo hướng `step` (1 hoặc -1) mà không bị bỏ qua, hoặc -1 nếu hết. */
export function neighbour(exam, step, from = exam.index) {
  for (let i = from + step; i >= 0 && i < exam.items.length; i += step) {
    if (!isSkipped(exam, exam.items[i])) return i;
  }
  return -1;
}

/** Bỏ qua cả phần nghe: không tính đúng, không tính sai. */
export function skipAudio(exam) {
  exam.audioSkipped = true;
  if (!isSkipped(exam, exam.items[exam.index])) return;
  const next = neighbour(exam, 1);
  if (next === -1) exam.stage = 'check';
  else exam.index = next;
}

const joined = (item) => item.placed.map((i) => item.tiles[i]).join('');

function isRight(item) {
  if (item.type === 'arrange') return isFilled(item) && joined(item) === item.sentence.tokens.join('');
  return item.picked !== null && item.picked === answerIndex(item);
}

const count = (items) => ({ correct: items.filter(isRight).length, total: items.length });

/** Bài yếu nhất. Bài chỉ có một câu thì chưa đủ để kết luận, nên cộng thêm một đúng một sai khi so. */
function weakestLesson(byLesson, [first, last]) {
  const rate = (l) => (l.correct + 1) / (l.total + 2);
  const wrong = byLesson.filter((l) => l.correct < l.total).sort((a, b) => rate(a) - rate(b));
  return (wrong.find((l) => l.lesson >= first && l.lesson <= last) ?? wrong[0])?.lesson ?? null;
}

/** Chấm bài và gom những gì cần cho màn hình đánh giá. */
export function gradeExam(exam, spec) {
  const items = exam.items.filter((i) => !isSkipped(exam, i));
  const tallies = Object.fromEntries(examParts(spec).map(({ id }) => [id, count(items.filter((i) => i.part === id))]));
  const lessonIds = [...new Set(items.map((i) => i.lesson))].sort((a, b) => a - b);
  const byLesson = lessonIds.map((lesson) => ({ lesson, ...count(items.filter((i) => i.lesson === lesson)) }));
  const wrong = items.filter((i) => !isRight(i)).map((i) => ({
    ask: i.ask ?? 'arrange',
    lesson: i.lesson,
    ...(i.word ? { word: i.word } : { sentence: i.sentence }),
    picked: i.type === 'arrange' ? joined(i) || null : i.options[i.picked] ?? null,
    answer: i.type === 'arrange' ? i.sentence.zh : i.options[answerIndex(i)],
  }));
  return {
    key: exam.key,
    type: spec.type,
    upTo: spec.lessons[1],
    range: spec.lessons,
    ...examVerdict(spec, tallies),
    maxScore: spec.maxScore ?? null,
    passScore: spec.passScore ?? null,
    byLesson,
    weakest: weakestLesson(byLesson, spec.lessons),
    wrong,
    wrongWords: [...new Map(wrong.filter((w) => w.word).map((w) => [w.word.zh, w.word])).values()],
    asked: [...new Set(exam.items.map((i) => (i.word ?? i.sentence).zh))],
    speaking: spec.speaking ? { task: spec.speaking, checks: exam.speaking } : null,
    timeUp: exam.timeUp,
  };
}
