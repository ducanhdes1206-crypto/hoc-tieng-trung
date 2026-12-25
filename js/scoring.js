// Chấm điểm và xếp loại buổi học. Chỉ gồm hàm thuần, không đụng tới giao diện.

export const PASS_CHECK = 80; // phần trăm cần đạt ở bước kiểm tra bài trước

const WEIGHTS = { previous: 30, selfTest: 60, shadowing: 10 };

export const GRADES = [
  { id: 'solid', min: 90, name: 'Rất chắc' },
  { id: 'good', min: 80, name: 'Đạt' },
  { id: 'review', min: 60, name: 'Cần ôn thêm' },
  { id: 'again', min: 0, name: 'Nên học lại' },
];

/** So trực tiếp số câu, không làm tròn: 79,9% vẫn là chưa tới 80%. */
export function passesCheck({ correct, total }) {
  return correct * 100 >= PASS_CHECK * total;
}

/** Phần trăm đúng, hoặc null nếu phần đó không có câu nào. */
export function percent({ correct, total }) {
  return total ? (correct / total) * 100 : null;
}

/**
 * Điểm buổi học 0–100. Phần nào là null (không có hoặc bị bỏ qua) thì
 * tỷ lệ của nó được chia lại cho các phần còn lại.
 */
export function sessionScore(parts) {
  let sum = 0;
  let weight = 0;
  for (const [name, share] of Object.entries(WEIGHTS)) {
    const value = parts[name];
    if (value === null || value === undefined) continue;
    sum += value * share;
    weight += share;
  }
  return weight ? Math.round(sum / weight) : null;
}

export function gradeOf(score) {
  return GRADES.find((grade) => score >= grade.min);
}

/** Từ 60 điểm thì mở bài mới, dưới 60 thì buổi sau học lại bài này. */
export function resultOf(score) {
  return gradeOf(score).id === 'again' ? 'retry' : 'passed';
}

// Các phần của từng loại bài kiểm tra: số câu và mức đạt lấy từ file dữ liệu.
const EXAM_PARTS = {
  pinyin: (t) => [
    { id: 'tones', name: 'Nghe thanh điệu', of: t.listenTones, need: t.passEach },
    { id: 'pinyin', name: 'Chọn pinyin', of: t.readPinyin, need: t.passEach }],
  unit: (t) => [
    { id: 'words', name: 'Từ vựng', of: t.words, need: t.passWords },
    { id: 'sentences', name: 'Xếp câu', of: t.sentences, need: t.passSentences }],
  final: (t) => [
    { id: 'listening', name: 'Nghe', of: t.listening, need: null },
    { id: 'reading', name: 'Đọc', of: t.reading, need: null }],
};

export const examParts = (spec) => EXAM_PARTS[spec.type](spec);

/**
 * Đạt hay chưa đạt. `tallies`: { words: { correct, total }, ... }.
 * Phần có total = 0 là phần bị bỏ qua vì máy không có giọng đọc: không tính là sai,
 * kết quả dựa trên phần còn lại.
 */
export function examVerdict(spec, tallies) {
  const parts = examParts(spec).map(({ id, name, of, need }) => {
    const { correct, total } = tallies[id];
    return { id, name, correct, total, need: need === null || !total ? null : Math.ceil((need * total) / of) };
  });
  if (spec.maxScore) {
    const correct = parts.reduce((sum, p) => sum + p.correct, 0);
    const total = parts.reduce((sum, p) => sum + p.total, 0);
    return {
      parts,
      score: total ? Math.floor((correct * spec.maxScore) / total) : 0,
      passed: total > 0 && correct * spec.maxScore >= spec.passScore * total,
    };
  }
  const counted = parts.filter((p) => p.total);
  return { parts, score: null, passed: counted.length > 0 && counted.every((p) => p.correct >= p.need) };
}

const SKILL_NAMES = { vocab: 'từ vựng', listening: 'phần nghe', grammar: 'ngữ pháp' };
const GOOD_AT = { vocab: 'nhớ nghĩa tốt', listening: 'nghe tốt', grammar: 'xếp câu tốt' };
const WEAK_AT = {
  vocab: (n) => `còn nhầm nghĩa ${n} từ`,
  listening: (n) => `nghe còn nhầm ${n} từ`,
  grammar: (n) => `còn xếp sai ${n} câu`,
};

/** Cộng điểm từng kỹ năng của nhiều buổi. */
export function sumSkills(records) {
  const skills = {};
  for (const name of Object.keys(GOOD_AT)) {
    const total = (field) => records.reduce((sum, r) => sum + r.skills[name][field], 0);
    skills[name] = { correct: total('correct'), total: total('total') };
  }
  const ranked = Object.entries(skills).filter(([, s]) => s.total).sort(([, a], [, b]) => percent(b) - percent(a));
  const [best, weakest] = [ranked[0], ranked.at(-1)];
  const comment = !best || percent(best[1]) === percent(weakest[1]) ? ''
    : `Tốt nhất là ${SKILL_NAMES[best[0]]}. Nên luyện thêm ${SKILL_NAMES[weakest[0]]}.`;
  return { skills, comment };
}

/** Một câu nhận xét dựa trên kỹ năng thấp nhất. skills: { vocab: { correct, total, wrong } } */
export function commentOn(skills) {
  const ranked = Object.entries(skills).filter(([, s]) => s.total)
    .map(([name, s]) => ({ name, wrong: s.wrong, value: percent(s) }))
    .sort((a, b) => a.value - b.value);
  if (!ranked.length) return '';
  const weakest = ranked[0];
  const best = ranked.at(-1);
  if (weakest.value === 100) return 'Bạn làm đúng hết các câu trong buổi này.';
  const weak = WEAK_AT[weakest.name](weakest.wrong);
  return best !== weakest && best.value >= 80
    ? `Bạn ${GOOD_AT[best.name]} nhưng ${weak}.`
    : `Bạn ${weak}. Đây là phần nên luyện trước.`;
}
