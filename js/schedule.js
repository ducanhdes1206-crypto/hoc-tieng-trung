// Lịch học và trạng thái lộ trình. Chỉ gồm hàm thuần, không đụng tới giao diện.

export const STATUS = {
  LOCKED: 'locked',
  CURRENT: 'current',
  PASSED: 'passed',
  RETRY: 'retry',
};

const WEEKDAYS = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];

/** Ngày theo giờ của máy, dạng "2027-02-03". Không dùng toISOString vì đó là giờ UTC. */
export function localISO(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

const toDate = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};
const weekdayOf = (iso) => toDate(iso).getDay();
export function addDays(iso, count) {
  const date = toDate(iso);
  date.setDate(date.getDate() + count);
  return localISO(date);
}

/** "2027-02-03" thành "Thứ Tư, 03/02/2027". */
export function formatDate(iso) {
  const [y, m, d] = iso.split('-');
  const weekday = new Date(Number(y), Number(m) - 1, Number(d)).getDay();
  return `${WEEKDAYS[weekday]}, ${d}/${m}/${y}`;
}

/** Bài kiểm tra và đề luyện: làm theo cách của bài kiểm tra. */
export const isExam = (item) => item.kind === 'test' || item.data.type === 'mock';

export const examName = (item) => (item.kind === 'test' ? `Kiểm tra ${item.id}` : `Bài ${item.id}: đề luyện`);

/** Bài kiểm tra chưa đạt và chưa học buổi ôn thì phải ôn trước rồi mới làm lại. */
export const needsReview = (item) => Boolean(item.review && !item.review.done);

/** Ngày hẹn đã ghi trong một đánh giá, hoặc ngày mới nếu lịch đã đổi mà buổi đó chưa học. */
export function appointmentDate(plan, next) {
  const item = plan.find((i) => i.key === next.key);
  if (!item || item.status === STATUS.PASSED) return next.date;
  if (next.review) return needsReview(item) ? item.review.date : next.date;
  return item.date;
}

/** Bảy ngày của tuần (từ thứ Hai) chứa ngày `iso`, kèm mục học của từng ngày nếu có. */
export function weekOf(plan, iso) {
  const [y, m, d] = iso.split('-').map(Number);
  const offset = (new Date(y, m - 1, d).getDay() + 6) % 7;
  return Array.from({ length: 7 }, (_, i) => {
    const day = localISO(new Date(y, m - 1, d - offset + i));
    return {
      iso: day,
      item: plan.find((p) => p.date === day) ?? null,
      review: plan.find((p) => needsReview(p) && p.review.date === day) ?? null,
    };
  });
}

/** Ghép bài học và bài kiểm tra thành một danh sách theo ngày. `dates` là các ngày đã dời: { "lesson-2": "2027-01-01" }. */
export function buildPlan(course, dates = {}) {
  const lessons = course.lessons.map((data) => ({
    key: `lesson-${data.id}`, kind: 'lesson', id: data.id, date: data.date, data,
  }));
  const tests = course.tests.map((data) => ({
    key: `test-${data.id}`, kind: 'test', id: data.id, date: data.date, data,
  }));
  return [...lessons, ...tests].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
    .map((item) => (dates[item.key] ? { ...item, date: dates[item.key] } : item));
}

/** Các ngày được học: 3 ngày đã chọn (0 là Chủ nhật), chưa chọn thì theo lịch gốc. Luôn tránh đợt nghỉ. */
export function calendarOf(course, chosen = null) {
  const days = chosen ?? new Set(course.lessons.map((l) => weekdayOf(l.date)));
  return { studyDays: [...days], holiday: course.holiday ?? null };
}

/** Ngày học gần nhất sau ngày `iso`. */
export function nextStudyDay(iso, { studyDays, holiday }) {
  let day = iso;
  do day = addDays(day, 1);
  while (!studyDays.includes(weekdayOf(day)) || (holiday && day >= holiday.start && day <= holiday.end));
  return day;
}

/**
 * Xếp lại lịch từ mục `key` trở đi, tính từ hôm nay. Mục này rơi vào buổi học kế tiếp
 * (không sớm hơn ngày đã hẹn), các mục sau chỉ lùi khi bị chồng ngày.
 * Trả về các ngày thay đổi.
 */
export function reschedule(plan, key, today, calendar) {
  const changes = {};
  let previous = today;
  for (const item of plan.slice(plan.findIndex((i) => i.key === key))) {
    const earliest = nextStudyDay(previous, calendar);
    const date = item.date > earliest ? item.date : earliest;
    if (date !== item.date) changes[item.key] = date;
    previous = date;
  }
  return changes;
}

/**
 * Xếp lại mọi buổi chưa đạt khi đổi ngày học. Tính lại từ ngày trong lịch gốc, nên đổi qua đổi lại
 * không làm lịch trôi dần. `freeFrom` là ngày sớm nhất được xếp buổi học.
 * Trả về { changes, reviewDate }; reviewDate là ngày của buổi ôn đang chờ, nếu có.
 */
export function respread(plan, original, freeFrom, calendar) {
  const firstDate = new Map(original.map((i) => [i.key, i.date]));
  const open = plan.findIndex((i) => i.status !== STATUS.PASSED);
  const changes = {};
  let previous = addDays(freeFrom, -1);
  let reviewDate = null;
  if (open === -1) return { changes, reviewDate };
  if (needsReview(plan[open])) {
    reviewDate = nextStudyDay(previous, calendar);
    previous = reviewDate;
  }
  for (const { key } of plan.slice(open)) {
    const dayBefore = addDays(firstDate.get(key), -1);
    changes[key] = nextStudyDay(dayBefore > previous ? dayBefore : previous, calendar);
    previous = changes[key];
  }
  return { changes, reviewDate };
}

export const LONG_BREAK = 7; // trễ từ chừng này ngày thì coi là nghỉ lâu

/**
 * Lỡ buổi thì buổi đó chuyển sang hôm nay, các buổi sau xếp tiếp từ hôm nay.
 * Trả về { plan, daysLate }. Không sửa lịch đã lưu: lịch chỉ được ghi khi học xong một buổi.
 */
export function catchUp(plan, today, calendar) {
  const at = plan.findIndex((i) => i.status !== STATUS.PASSED);
  const item = plan[at];
  const planned = item && (needsReview(item) ? item.review.date : item.date);
  if (!item || planned >= today) return { plan, daysLate: 0 };
  const daysLate = Math.round((toDate(today) - toDate(planned)) / 86400000);
  const current = needsReview(item) ? { ...item, review: { ...item.review, date: today } } : { ...item, date: today };
  const moved = [...plan.slice(0, at), current, ...plan.slice(at + 1)];
  const nextKey = needsReview(item) ? item.key : plan[at + 1]?.key;
  const changes = nextKey ? reschedule(moved, nextKey, today, calendar) : {};
  return { plan: moved.map((i) => (changes[i.key] ? { ...i, date: changes[i.key] } : i)), daysLate };
}

/** Sau bài kiểm tra chưa đạt: buổi kế tiếp để ôn, buổi sau nữa để làm lại. Trả về { reviewDate, changes }. */
export function scheduleReview(plan, key, today, calendar) {
  const reviewDate = nextStudyDay(today, calendar);
  return { reviewDate, changes: reschedule(plan, key, reviewDate, calendar) };
}

/**
 * Gắn trạng thái cho từng mục. `progress` có dạng { "lesson-1": { result: "passed" | "retry" } }.
 * Mục đầu tiên chưa đạt là mục đang mở; những mục sau nó mà chưa học thì chưa mở.
 */
export function withStatus(plan, progress) {
  let openFound = false;
  return plan.map((item) => {
    const result = progress[item.key]?.result;
    if (result === STATUS.PASSED) return { ...item, status: STATUS.PASSED };
    if (result === STATUS.RETRY) {
      openFound = true;
      return { ...item, status: STATUS.RETRY, review: progress[item.key].review ?? null };
    }
    if (openFound) return { ...item, status: STATUS.LOCKED };
    openFound = true;
    return { ...item, status: STATUS.CURRENT };
  });
}

/** Chia lộ trình thành các chặng, mỗi chặng kết thúc bằng một bài kiểm tra. */
export function groupStages(plan) {
  const stages = [];
  let current = [];
  for (const item of plan) {
    current.push(item);
    if (item.kind === 'test') {
      stages.push(current);
      current = [];
    }
  }
  if (current.length) stages.push(current);
  return stages;
}

/**
 * Việc chính của hôm nay.
 * - do: đến lịch, làm `item`
 * - waiting: khóa học chưa bắt đầu, chưa có gì để ôn
 * - review: hôm nay không có lịch, ôn 10 phút
 * - finished: đã xong cả khóa
 * `next` là buổi tiếp theo sau việc hôm nay. Mục có `isReview` là buổi ôn trước khi làm lại bài kiểm tra.
 */
export function todayTask(planWithStatus, today) {
  const remaining = planWithStatus.filter((item) => item.status !== STATUS.PASSED);
  if (!remaining.length) return { type: 'finished', item: null, next: null };
  const [first] = remaining;
  const item = needsReview(first) ? { ...first, date: first.review.date, isReview: true } : first;
  if (item.date <= today) return { type: 'do', item, next: (item.isReview ? first : remaining[1]) ?? null };
  const started = planWithStatus.some((i) => i.status === STATUS.PASSED || i.status === STATUS.RETRY);
  return { type: started ? 'review' : 'waiting', item: null, next: item };
}

/** Chữ đại diện của một bài: từ một chữ đầu tiên, nếu không có thì chữ đầu của từ đầu tiên. */
export function leadChar(item) {
  if (item.kind !== 'lesson') return null;
  const { words } = item.data;
  const word = words.find((w) => [...w.zh].length === 1) ?? words[0];
  return word ? [...word.zh][0] : null;
}
