// Đánh giá sau bài kiểm tra, và danh sách các lần đã làm.

import { h, icon, mixed } from './dom.js';
import { SPEAKING_CHECKS } from './exam.js';
import { listenButton } from './listen.js';
import { PROMPTS } from './questions.js';
import { appointmentDate, examName, formatDate, groupStages } from './schedule.js';
import { scenery, skyColor } from './scenery.js';

const verdictName = (record) => (record.passed ? 'Đạt' : 'Chưa đạt');
const sum = (record, field) => record.parts.reduce((total, p) => total + p[field], 0);
const mainScore = (record) => (record.maxScore ? `${record.score}/${record.maxScore} điểm` : `đúng ${sum(record, 'correct')}/${sum(record, 'total')} câu`);

function partText(part) {
  if (!part.total) return 'Bỏ qua, máy không phát tiếng';
  return `${part.correct}/${part.total}${part.need === null ? '' : `, cần ${part.need}`}`;
}

/** So với lần làm trước của cùng bài kiểm tra. Phần bị bỏ qua ở một trong hai lần thì không so. */
function comparison(record, before) {
  if (!before) return 'Đây là lần đầu bạn làm bài này.';
  const signed = (n) => (n > 0 ? `tăng ${n}` : n < 0 ? `giảm ${-n}` : 'như cũ');
  if (record.maxScore && record.parts.every((p, i) => Boolean(p.total) === Boolean(before.parts[i].total))) {
    return `So với lần trước: ${signed(record.score - before.score)}${record.score === before.score ? '' : ' điểm'}.`;
  }
  const changes = record.parts.filter((p, i) => p.total && before.parts[i].total)
    .map((p) => `${p.name.toLowerCase()} ${signed(p.correct - before.parts.find((b) => b.id === p.id).correct)}`);
  return changes.length ? `So với lần trước: ${changes.join(', ')}.` : 'Lần này làm phần khác nên chưa so được với lần trước.';
}

/** Các bài học của chặng ngay sau bài kiểm tra. */
function nextLessons(ctx, record) {
  const stages = groupStages(ctx.plan);
  const at = stages.findIndex((s) => s.some((i) => i.key === record.key));
  const stage = stages[at].at(-1).key === record.key ? stages[at + 1] : null;
  const lessons = stage?.filter((i) => i.data.type === 'lesson') ?? [];
  return lessons.length ? `Đã mở chặng tiếp theo: bài ${lessons[0].id}–${lessons.at(-1).id}, học lần lượt từng bài.` : null;
}

function nextStep(ctx, record) {
  const date = record.next ? h('p', {}, h('b', {}, record.next.review ? 'Ngày của buổi ôn: ' : 'Ngày của buổi sau: '), formatDate(ctx.exams.at(-1) === record ? appointmentDate(ctx.plan, record.next) : record.next.date)) : null;
  const following = record.next && ctx.plan.find((i) => i.key === record.next.key);
  const followingName = following && (following.kind === 'test' ? `làm Kiểm tra ${following.id}` : `học bài ${following.id}`);
  if (record.extra) {
    return h('p', {}, 'Bạn đã đạt bài này từ trước nên lộ trình không đổi.', record.wrongWords.length ? ' Hãy ôn lại các từ sai bên dưới.' : '');
  }
  if (record.passed) {
    return [h('p', {}, h('b', {}, 'Việc tiếp theo: '), following ? `Buổi sau ${followingName}.` : 'Bạn đã học xong cả khóa. Chúc mừng bạn!'),
      following ? h('p', {}, nextLessons(ctx, record)) : null, date];
  }
  const item = ctx.plan.find((i) => i.key === record.key);
  const waiting = item?.review && !item.review.done && ctx.exams.findLast((r) => r.key === record.key) === record;
  return [
    h('p', {}, h('b', {}, 'Việc tiếp theo: '), 'Học một buổi ôn chỉ gồm các từ, các câu đã sai và bài cần ôn nhất. Sau đó làm lại với câu hỏi khác. Lịch đã được xếp lại cho bạn.'),
    date,
    waiting ? h('div', {}, h('a', { class: 'button', href: '#/hoc' }, ctx.session?.review ? 'Ôn tiếp' : 'Vào buổi ôn', icon('arrow'))) : null];
}

/** Câu trả lời theo cách hiện của từng loại câu hỏi. */
function answerText(ask, value) {
  if (value === null) return 'chưa trả lời';
  if (typeof value === 'number') return `thanh ${value}`;
  if (typeof value === 'string') return mixed(value);
  if (ask === 'pinyin') return value.pinyin;
  return ask === 'hanzi' || ask === 'listen' ? mixed(value.zh) : mixed(value.vi);
}

function wrongItem(wrong) {
  const target = wrong.word ?? wrong.sentence;
  return h('li', {},
    h('p', { class: 'small' }, wrong.ask === 'arrange' ? 'Xếp câu theo nghĩa tiếng Việt' : PROMPTS[wrong.ask]),
    h('div', { class: 'full-text' },
      h('span', { class: 'sentence', lang: 'zh-CN' }, target.zh), listenButton(target.zh),
      h('span', { class: 'pinyin' }, target.pinyin), h('span', {}, mixed(target.vi))),
    h('p', { class: 'answer is-wrong' }, icon('cross'), h('span', {}, 'Bạn trả lời: ', h('b', {}, answerText(wrong.ask, wrong.picked)))),
    h('p', { class: 'answer is-right' }, icon('check'), h('span', {}, 'Đáp án đúng: ', h('b', {}, answerText(wrong.ask, wrong.answer)))));
}

/** Câu sai xếp theo bài, mỗi bài kèm phần giải thích ngữ pháp một lần. */
function wrongByLesson(ctx, record) {
  const lessons = [...new Set(record.wrong.map((w) => w.lesson))].sort((a, b) => a - b);
  return lessons.map((id, i) => {
    const lesson = ctx.course.lessons.find((l) => l.id === id);
    const items = record.wrong.filter((w) => w.lesson === id);
    return h('details', { class: 'wrong-lesson', open: i === 0 },
      h('summary', {}, h('span', {}, h('b', {}, `Bài ${id}: `), mixed(lesson.title)), h('span', { class: 'wrong-count' }, `${items.length} câu`), icon('down')),
      h('ul', { class: 'wrong-items' }, items.map(wrongItem)),
      h('div', { class: 'grammar' },
        h('p', { class: 'grammar-title' }, mixed(lesson.grammar)),
        h('p', {}, mixed(lesson.explain))),
      h('a', { class: 'back', href: `#/bai/${id}` }, `Xem lại bài ${id}`, icon('arrow')));
  });
}

function lessonRow({ lesson, correct, total }, record) {
  const isWeakest = lesson === record.weakest;
  const isOld = lesson < record.range[0];
  return h('tr', { class: isWeakest ? 'is-weakest' : null },
    h('th', { scope: 'row' }, `Bài ${lesson}`, isOld ? h('span', { class: 'small' }, 'bài cũ') : null, isWeakest ? h('span', { class: 'weak-tag' }, 'Cần ôn nhất') : null),
    h('td', {}, `${correct}/${total}`),
    h('td', { class: 'bar-cell' }, h('progress', { max: total, value: correct, 'aria-hidden': 'true' })));
}

export function examResultView(ctx, id) {
  const index = Number(id) - 1;
  const record = ctx.exams[index];
  const back = h('a', { class: 'back', href: '#/kiem-tra' }, icon('back'), 'Về Kiểm tra');
  const item = record && ctx.plan.find((i) => i.key === record.key);
  if (!item) return [back, h('h1', { tabindex: '-1' }, 'Không tìm thấy lần làm này')];
  const before = ctx.exams.slice(0, index).findLast((r) => r.key === record.key);
  const scene = item.id % 7;
  return [
    h('header', { class: 'banner result-banner', style: `background-color:${skyColor(scene)}` }, scenery(scene),
      h('div', { class: 'banner-text' },
        h('p', { class: 'eyebrow' }, `${examName(item)}, ${formatDate(record.date)}`),
        h('h1', { tabindex: '-1' }, `${verdictName(record)}: ${mainScore(record)}`),
        h('p', {}, comparison(record, before))),
      h('div', { class: record.passed ? 'score' : 'score score-again', 'aria-hidden': 'true' }, icon(record.passed ? 'check' : 'retry'))),
    h('div', { class: 'next-step' },
      record.timeUp ? h('p', {}, 'Hết giờ nên trang đã tự nộp bài. Câu chưa kịp làm tính là chưa đúng.') : null,
      nextStep(ctx, record)),
    h('section', {}, h('h2', {}, record.maxScore ? `Điểm từng phần, cần ${record.passScore}/${record.maxScore} điểm để đạt` : 'Điểm từng phần'),
      h('ul', { class: 'meters' }, record.parts.map((p) => h('li', {}, h('span', {}, p.name),
        h('b', { class: p.need === null ? null : p.correct >= p.need ? 'part is-right' : 'part is-wrong' },
          p.need === null ? null : icon(p.correct >= p.need ? 'check' : 'cross'), partText(p)),
        p.total ? h('progress', { max: p.total, value: p.correct, 'aria-label': p.name }) : null)))),
    h('section', {}, h('h2', {}, 'Điểm theo từng bài'),
      h('table', { class: 'by-lesson' },
        h('thead', { class: 'visually-hidden' }, h('tr', {}, h('th', {}, 'Bài'), h('th', {}, 'Số câu đúng'), h('th', {}, 'Biểu đồ'))),
        h('tbody', {}, record.byLesson.map((l) => lessonRow(l, record))))),
    h('section', {}, h('h2', {}, record.wrong.length ? `Xem lại ${record.wrong.length} câu chưa đúng` : 'Bạn làm đúng tất cả các câu'),
      record.wrong.length ? wrongByLesson(ctx, record) : null,
      record.wrongWords.length ? h('a', { class: 'button after-list', href: `#/on-sai/k${id}` }, 'Ôn ngay các từ sai', icon('arrow')) : null),
    record.speaking ? h('section', {}, h('h2', {}, 'Bài nói, chỉ để tham khảo'),
      h('p', {}, record.speaking.task),
      h('ul', { class: 'speaking-marks' }, SPEAKING_CHECKS.map((label, i) => h('li', {},
        icon(record.speaking.checks[i] ? 'check' : 'retry'), `${label}: ${record.speaking.checks[i] ? 'được rồi' : 'cần luyện thêm'}`)))) : null,
    back,
  ];
}

/** Điểm từng lần làm của một bài kiểm tra, hoặc của tất cả nếu `key` là null. Lần mới nhất ở trên. */
export function attemptList(exams, key, heading, plan = null) {
  const rows = exams.map((record, i) => ({ record, i })).filter(({ record }) => key === null || record.key === key);
  if (!rows.length) return null;
  const name = (record, at) => (plan ? examName(plan.find((p) => p.key === record.key)) : `Lần ${at + 1}`);
  return h('section', { class: 'attempts' }, heading ? h('h2', {}, heading) : null,
    h('ol', { class: 'history' }, rows.map(({ record, i }, at) => h('li', {},
      h('a', { href: `#/ket-qua-kiem-tra/${i + 1}` },
        h('span', { class: record.passed ? 'mark is-right' : 'mark is-wrong' }, icon(record.passed ? 'check' : 'retry')),
        h('span', {}, h('strong', {}, `${name(record, at)}: ${verdictName(record)}`), h('span', { class: 'small' }, `${mainScore(record)}, ${formatDate(record.date)}`)),
        icon('arrow')))).reverse()));
}
