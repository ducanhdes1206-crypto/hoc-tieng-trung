// Tạo câu hỏi từ dữ liệu bài học. Không tự thêm từ, câu, pinyin hay nghĩa.
// `rng` là hàm trả về số ngẫu nhiên 0–1, truyền vào để kiểm thử được.

export function shuffle(list, rng) {
  const result = [...list];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

const sound = (word) => word.pinyin.toLowerCase().replace(/\s/g, '');
const meanings = (word) => word.vi.replace(/\([^)]*\)/g, '').split(/[,;/]/)
  .map((part) => part.trim().toLowerCase()).filter(Boolean);

/** Hai từ dễ làm câu hỏi có hai đáp án đúng: cùng âm (他, 她) hoặc trùng nghĩa (二, 两). */
export function confusable(a, b) {
  if (a.zh === b.zh || sound(a) === sound(b)) return true;
  const other = meanings(b);
  return meanings(a).some((m) => other.includes(m));
}

const TONE_ASKS = ['tone', 'firstTone'];

/** Khi chọn pinyin, các lựa chọn nên dài bằng nhau để không đoán được nhờ độ dài. */
function sameLengthFirst(word, pool) {
  const length = [...word.zh].length;
  const same = pool.filter((w) => [...w.zh].length === length);
  const sounds = new Set(same.filter((w) => !confusable(w, word)).map(sound));
  return sounds.size >= 3 ? same : pool;
}

function optionsFor(word, pool, rng) {
  const options = [word];
  for (const candidate of shuffle(pool, rng)) {
    if (options.length === 4) break;
    if (!options.some((o) => confusable(o, candidate))) options.push(candidate);
  }
  return shuffle(options, rng);
}

/**
 * Câu hỏi chọn đáp án. `ask`:
 * - meaning: nhìn chữ Hán chọn nghĩa
 * - hanzi: nhìn nghĩa chọn chữ Hán
 * - listen: nghe chọn chữ Hán
 * - tone: nghe chọn thanh điệu
 * - firstTone: nghe chọn thanh điệu của chữ đầu tiên (từ nhiều chữ)
 * - pinyin: nhìn chữ Hán chọn pinyin
 */
export function choice(ask, word, pool, rng) {
  return {
    type: 'choice',
    ask,
    word,
    audio: ask === 'listen' || TONE_ASKS.includes(ask),
    options: TONE_ASKS.includes(ask) ? [1, 2, 3, 4]
      : optionsFor(word, ask === 'pinyin' ? sameLengthFirst(word, pool) : pool, rng),
    picked: null,
  };
}

const TONE_MARKS = { '\u0304': 1, '\u0301': 2, '\u030c': 3, '\u0300': 4 };

/** Thanh của từ một chữ, hoặc null nếu từ có nhiều chữ hay đọc thanh nhẹ. */
export function toneOf(word) {
  if ([...word.zh].length !== 1) return null;
  const mark = [...word.pinyin.normalize('NFD')].find((c) => TONE_MARKS[c]);
  return mark ? TONE_MARKS[mark] : null;
}

/**
 * Thanh của chữ đầu tiên trong từ nhiều chữ. Trả về null nếu chữ đầu đọc thanh nhẹ, hoặc
 * hai chữ đầu cùng thanh 3 (你好): khi nói, chữ đầu đổi sang thanh 2 nên nghe khác với pinyin.
 */
export function firstToneOf(word) {
  if ([...word.zh].length < 2) return null;
  const [first, ...rest] = word.pinyin.normalize('NFD').matchAll(/[aeiou]\u0308?([\u0304\u0301\u030c\u0300]?)[aeiou]*([\u0304\u0301\u030c\u0300]?)/gi);
  const tone = TONE_MARKS[first?.[1] || first?.[2]] ?? null;
  const second = TONE_MARKS[rest[0]?.[1] || rest[0]?.[2]];
  return tone === 3 && second === 3 ? null : tone;
}

/** Vị trí của đáp án đúng trong `options`. */
export function answerIndex(item) {
  if (item.ask === 'tone') return item.options.indexOf(toneOf(item.word));
  if (item.ask === 'firstTone') return item.options.indexOf(firstToneOf(item.word));
  return item.options.findIndex((o) => o.zh === (item.word ?? item.sentence).zh);
}

/**
 * Câu hỏi chọn nghĩa của cả câu. `ask`: sentence (đọc câu) hoặc listenSentence (nghe câu).
 * Ưu tiên các lựa chọn có nhiều từ chung với câu đúng, để không đoán được nhờ một từ.
 */
export function sentenceChoice(ask, sentence, pool, rng) {
  const shared = (s) => new Set(s.tokens.filter((t) => sentence.tokens.includes(t))).size;
  const others = pool.filter((s) => s.zh !== sentence.zh && s.vi !== sentence.vi);
  const near = shuffle(others, rng).sort((a, b) => shared(b) - shared(a)).slice(0, 6);
  const options = [sentence];
  for (const s of shuffle(near, rng)) {
    if (options.length < 4 && !options.some((o) => o.vi === s.vi)) options.push(s);
  }
  return { type: 'choice', ask, sentence, audio: ask === 'listenSentence', options: shuffle(options, rng), picked: null };
}

export function arrange(sentence, rng) {
  const right = sentence.tokens.join('');
  let tiles = sentence.tokens;
  for (let i = 0; i < 20 && tiles.join('') === right; i += 1) tiles = shuffle(sentence.tokens, rng);
  if (tiles.join('') === right) tiles = [...sentence.tokens].reverse();
  return { type: 'arrange', sentence, tiles, placed: [], correct: null };
}

/** Hỏi toàn bộ từ hai lượt: lượt sau đổi chiều so với lượt trước. */
export function twoWayCheck(words, pool, rng) {
  const first = shuffle(words, rng);
  const second = shuffle(words, rng);
  const startsWithMeaning = new Set(first.filter((_, i) => i % 2 === 0).map((w) => w.zh));
  return [
    ...first.map((w) => choice(startsWithMeaning.has(w.zh) ? 'meaning' : 'hanzi', w, pool, rng)),
    ...second.map((w) => choice(startsWithMeaning.has(w.zh) ? 'hanzi' : 'meaning', w, pool, rng)),
  ];
}

/** Lấy `count` mục: ưu tiên bài này, thiếu thì lấy bài trước, vẫn thiếu thì dùng lại. */
function take(count, own, earlier, rng) {
  const queue = [...shuffle(own, rng), ...shuffle(earlier, rng)];
  return queue.length ? Array.from({ length: count }, (_, i) => queue[i % queue.length]) : [];
}

export const canArrange = (sentence) => sentence.tokens.length > 1;

/** Mười câu tự kiểm tra: 4 chọn nghĩa, 3 nghe chọn chữ, 3 xếp câu (bài phát âm: 3 chọn thanh điệu). */
export function selfTest({ lesson, earlier, isPronunciation, rng }) {
  const oldWords = earlier.flatMap((l) => l.words);
  const pool = [...lesson.words, ...oldWords];
  const words = take(7, lesson.words, oldWords, rng);
  const hasTone = (w) => toneOf(w) !== null;
  return [
    ...words.slice(0, 4).map((w) => choice('meaning', w, pool, rng)),
    ...words.slice(4).map((w) => choice('listen', w, pool, rng)),
    ...(isPronunciation
      ? take(3, lesson.words.filter(hasTone), oldWords.filter(hasTone), rng).map((w) => choice('tone', w, pool, rng))
      : take(3, lesson.sentences.filter(canArrange), earlier.flatMap((l) => l.sentences).filter(canArrange), rng)
        .map((s) => arrange(s, rng))),
  ];
}

/** Từng từ một, cứ 3 từ thì hỏi lại 3 từ đó. */
export function newWords(words, pool, rng, ask = 'meaning') {
  const items = [];
  for (let i = 0; i < words.length; i += 3) {
    const group = words.slice(i, i + 3);
    items.push(...group.map((word) => ({ type: 'card', word })));
    items.push(...shuffle(group, rng).map((w) => ({ ...choice(ask, w, pool, rng), practice: true })));
  }
  return items;
}

/** Giải thích và câu mẫu, rồi xếp lại các câu có từ hai mảnh trở lên. */
export function grammarItems(lesson, rng) {
  return [{ type: 'explain' },
    ...lesson.sentences.filter(canArrange).map((s) => ({ ...arrange(s, rng), practice: true }))];
}
