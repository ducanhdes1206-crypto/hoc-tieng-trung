// Mục Kết quả: biểu đồ điểm, điểm từng kỹ năng, từ hay sai.

import { art } from './art.js';
import { gradeName, recordName, sessionList } from './assessment.js';
import { h, hanziCells, icon, mixed } from './dom.js';
import { attemptList } from './exam-result.js';
import { listenButton } from './listen.js';
import { mostMissed } from './review.js';
import { formatDate } from './schedule.js';
import { scenery, skyColor } from './scenery.js';
import { sumSkills } from './scoring.js';

const RECENT = 5;
const BANDS = [
  ['90–100', 'Rất chắc', 'Học bài mới buổi sau'],
  ['80–89', 'Đạt', 'Học bài mới, ôn từ sai vào ngày nghỉ'],
  ['60–79', 'Cần ôn thêm', 'Vẫn học bài mới, ôn thêm 10 phút'],
  ['Dưới 60', 'Nên học lại', 'Buổi sau học lại bài này'],
];

/**
 * Điểm qua các buổi. Mỗi cột là một đường dẫn tới đánh giá của buổi đó.
 * Danh sách các buổi ngay bên dưới là bản chữ của biểu đồ.
 */
function scoreChart(history) {
  const n = history.length;
  const line = h('div', { class: 'chart-line', 'aria-hidden': 'true' });
  const points = history.map((r, i) => `${((i + 0.5) / n) * 100},${100 - r.score}`).join(' ');
  line.innerHTML = `<svg viewBox="0 0 100 100" preserveAspectRatio="none"><polyline points="${points}" vector-effect="non-scaling-stroke"/></svg>`;
  const scroller = h('div', { class: 'chart-scroll' },
    h('div', { class: 'chart-plot', style: `--n:${n}` },
      h('div', { class: 'chart-grid', 'aria-hidden': 'true' }, [100, 80, 60, 0].map((v) => h('span', { style: `--v:${v}` }))),
      line,
      history.map((record, i) => h('a', {
        class: ['chart-point', i === n - 1 && 'is-last', n > 2 && i === 0 && 'at-start', n > 2 && i === n - 1 && 'at-end'].filter(Boolean).join(' '),
        href: `#/danh-gia/${i + 1}`,
        style: `--v:${record.score}`,
        'aria-label': `${recordName(record)}, ${formatDate(record.date)}: ${record.score} điểm, ${gradeName(record)}`,
      },
      h('span', { class: 'chart-dot' }, h('b', {}, String(record.score))),
      h('span', { class: 'chart-tip' }, `${recordName(record)}: ${record.score} điểm`, h('span', {}, `${gradeName(record)}, ${formatDate(record.date)}`)),
      h('span', { class: 'chart-x' }, `Bài ${record.key.split('-')[1]}`, record.relearn ? h('span', {}, 'học lại') : null)))));
  requestAnimationFrame(() => { scroller.scrollLeft = scroller.scrollWidth; }); // thấy buổi mới nhất trước
  return h('section', {}, h('h2', {}, 'Điểm qua các buổi'),
    h('div', { class: 'chart' },
      h('div', { class: 'chart-axis', 'aria-hidden': 'true' }, [100, 80, 60, 0].map((v) => h('span', { style: `--v:${v}` }, String(v)))),
      scroller),
    h('p', { class: 'small' }, 'Từ 80 điểm là đạt. Dưới 60 điểm thì nên học lại. Bấm vào một điểm để xem đánh giá của buổi đó.'));
}

function skillMeters(history) {
  const recent = history.slice(-RECENT);
  const { skills, comment } = sumSkills(recent);
  const row = (label, { correct, total }) => h('li', {}, h('span', {}, label),
    h('b', {}, total ? `${Math.round((correct / total) * 100)}% (${correct}/${total} câu)` : 'Chưa có câu nào'),
    total ? h('progress', { max: total, value: correct, 'aria-label': label }) : null);
  return h('section', {}, h('h2', {}, recent.length > 1 ? `Kỹ năng trong ${recent.length} buổi gần nhất` : 'Kỹ năng trong buổi vừa rồi'),
    comment ? h('p', { class: 'chart-comment' }, comment) : null,
    h('ul', { class: 'meters' }, row('Từ vựng', skills.vocab), row('Nghe', skills.listening), row('Ngữ pháp', skills.grammar)));
}

function missedWords(ctx) {
  const words = new Map(ctx.course.lessons.flatMap((l) => l.words).map((w) => [w.zh, w]));
  const missed = mostMissed(ctx.review.cards).filter((m) => words.has(m.zh));
  if (!missed.length) return null;
  return h('section', {}, h('h2', {}, 'Từ hay sai nhất'),
    h('ul', { class: 'words' }, missed.map(({ zh, wrong }) => {
      const word = words.get(zh);
      return h('li', {}, hanziCells(zh), listenButton(zh), h('span', { class: 'pinyin' }, word.pinyin),
        h('span', {}, mixed(word.vi)), h('span', { class: 'small' }, `Sai ${wrong} lần`));
    })),
    h('a', { class: 'button after-list', href: '#/on-sai/hay-sai' }, 'Ôn ngay', icon('arrow')));
}

export function resultsView(ctx) {
  const { history, exams, plan } = ctx;
  return [
    h('header', { class: 'banner', style: `background-color:${skyColor(6)}` }, scenery(6),
      h('div', { class: 'banner-text' }, h('h1', { tabindex: '-1' }, 'Kết quả'),
        h('p', {}, history.length ? `Bạn đã học xong ${history.length} buổi.`
          : 'Chưa có kết quả. Học xong bài đầu tiên, bạn sẽ thấy điểm của mình ở đây.')),
      h('div', { class: 'sticker' }, art('medal'))),
    ...(history.length ? [scoreChart(history), skillMeters(history)] : []),
    missedWords(ctx),
    history.length ? h('section', {}, h('h2', {}, 'Các buổi đã học'), sessionList(history)) : null,
    attemptList(exams, null, 'Các bài kiểm tra đã làm', plan),
    h('section', {},
      h('h2', {}, 'Điểm mỗi buổi nghĩa là gì'),
      h('ol', { class: 'bands' }, BANDS.map(([score, name, next], i) => h('li', {},
        h('span', { class: 'stars', 'aria-hidden': 'true' }, '★'.repeat(4 - i), h('span', {}, '★'.repeat(i))),
        h('strong', {}, score), h('b', {}, name), h('span', { class: 'small' }, next)))))];
}
