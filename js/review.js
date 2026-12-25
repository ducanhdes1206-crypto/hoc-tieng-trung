// Ôn tập giãn cách. Chỉ gồm hàm thuần, không đụng tới giao diện.
// cards = { "你好": { level: 0–5, due: "2027-01-02", wrong: số lần sai, last: ngày ôn gần nhất } }

import { addDays } from './schedule.js';

export const INTERVALS = [1, 2, 4, 7, 14, 30]; // số ngày chờ của từng mức
export const DAILY_LIMIT = 20;
const TOP_LEVEL = INTERVALS.length - 1;

const newCard = (today) => ({ level: 0, due: addDays(today, INTERVALS[0]), wrong: 0, last: null });

/** Thêm từ của các bài đã học. Từ đã có thẻ thì giữ nguyên, từ chưa học thì không đưa vào. */
export function addLearned(cards, course, progress, today) {
  const result = { ...cards };
  for (const lesson of course.lessons) {
    if (!progress[`lesson-${lesson.id}`]) continue;
    for (const { zh } of lesson.words) result[zh] ??= newCard(today);
  }
  return result;
}

/** Đúng thì lên một mức. Sai thì xuống hai mức, không dưới 0, và hẹn lại ngày mai. */
export function gradeCard(card, right, today) {
  if (right) {
    const level = Math.min(TOP_LEVEL, card.level + 1);
    return { ...card, level, due: addDays(today, INTERVALS[level]), last: today };
  }
  return { ...card, level: Math.max(0, card.level - 2), due: addDays(today, 1), wrong: card.wrong + 1, last: today };
}

/** Từ sai trong buổi học hoặc bài kiểm tra: xử lý như ôn sai, nhưng không tính vào số thẻ ôn hôm nay. */
export function markWrong(cards, words, today) {
  const result = { ...cards };
  for (const { zh } of words) {
    if (result[zh]) result[zh] = { ...gradeCard(result[zh], false, today), last: result[zh].last };
  }
  return result;
}

export const reviewedOn = (cards, day) => Object.values(cards).filter((c) => c.last === day).length;

/** Tất cả từ đến hạn: quá hạn lâu nhất trước, cùng hạn thì mức thấp trước. */
export function allDue(cards, today) {
  return Object.entries(cards).filter(([, c]) => c.due <= today)
    .sort(([, a], [, b]) => (a.due < b.due ? -1 : a.due > b.due ? 1 : a.level - b.level))
    .map(([zh]) => zh);
}

/** Từ cần ôn hôm nay, tối đa 20 thẻ kể cả những thẻ đã ôn trong ngày. */
export const dueToday = (cards, today) => allDue(cards, today)
  .slice(0, Math.max(0, DAILY_LIMIT - reviewedOn(cards, today)));

/** Số từ ở từng mức. */
export function countLevels(cards) {
  const counts = INTERVALS.map(() => 0);
  for (const { level } of Object.values(cards)) counts[level] += 1;
  return counts;
}

/** Các từ hay sai nhất: [{ zh, wrong }]. */
export function mostMissed(cards, limit = 10) {
  return Object.entries(cards).filter(([, c]) => c.wrong > 0)
    .sort(([, a], [, b]) => b.wrong - a.wrong || a.level - b.level)
    .slice(0, limit).map(([zh, { wrong }]) => ({ zh, wrong }));
}
