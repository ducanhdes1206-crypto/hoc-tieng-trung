// Đánh giá sau buổi học, và phần luyện lại những từ đã sai.

import { h, hanziCells, icon, mixed } from './dom.js';
import { listenButton } from './listen.js';
import { choiceCard } from './questions.js';
import { choice, shuffle } from './quiz.js';
import { mostMissed } from './review.js';
import { appointmentDate, formatDate } from './schedule.js';
import { scenery, skyColor } from './scenery.js';
import { GRADES } from './scoring.js';
import { isCorrect } from './session.js';

const NO_VOICE = 'Bỏ qua, máy chưa có giọng đọc';
const lessonId = (key) => Number(key.split('-')[1]);
const targetName = (key) => `${key.startsWith('test') ? 'bài kiểm tra' : 'bài'} ${lessonId(key)}`;
export const recordName = (record) => `${record.relearn ? 'Học lại bài' : 'Bài'} ${lessonId(record.key)}`;
export const gradeName = (record) => GRADES.find((g) => g.id === record.grade).name;

function nextStep(record) {
  if (!record.next) return 'Bạn đã học xong tất cả các bài.';
  const goal = `${record.next.key.startsWith('test') ? 'làm' : 'học'} ${targetName(record.next.key)}`;
  return {
    solid: `Buổi sau ${goal}.`,
    good: `Ôn các từ sai vào ngày nghỉ, rồi buổi sau ${goal}.`,
    review: `Ôn thêm 10 phút trước buổi sau, rồi ${goal}.`,
    again: `Buổi sau học lại bài ${lessonId(record.key)} cho chắc. Lịch đã được xếp lại cho bạn.`,
  }[record.grade];
}

function comparison(record, before) {
  if (!before) return 'Đây là buổi đầu tiên của bạn.';
  const change = record.score - before.score;
  if (change === 0) return `Bằng buổi trước (${before.score} điểm).`;
  return `${change > 0 ? '▲ Cao' : '▼ Thấp'} hơn buổi trước ${Math.abs(change)} điểm (${before.score} điểm).`;
}

function meter(label, value, text) {
  return h('li', {}, h('span', {}, label), h('b', {}, text),
    value === null ? null : h('progress', { max: 100, value: Math.round(value), 'aria-label': label }));
}

export function assessmentView(ctx, id) {
  const index = Number(id) - 1;
  const record = ctx.history[index];
  if (!record) return [h('h1', { tabindex: '-1' }, 'Không tìm thấy buổi học này'), h('a', { class: 'back', href: '#/ket-qua' }, icon('back'), 'Về Kết quả')];
  const isLatest = index === ctx.history.length - 1;
  const scene = lessonId(record.key) % 7;
  const skill = (label, { correct, total }, empty) => meter(label, total ? (correct / total) * 100 : null, total ? `${correct}/${total} câu` : empty);
  const part = (label, value, empty) => meter(label, value, value === null ? empty : `${Math.round(value)}%`);
  const feelings = [['easy', 'Dễ'], ['medium', 'Vừa'], ['hard', 'Khó']];
  return [
    h('header', { class: 'banner result-banner', style: `background-color:${skyColor(scene)}` }, scenery(scene),
      h('div', { class: 'banner-text' },
        h('p', { class: 'eyebrow' }, `${recordName(record)}, ${formatDate(record.date)}`),
        h('h1', { tabindex: '-1' }, `${record.score} điểm: ${gradeName(record)}`),
        h('p', {}, comparison(record, ctx.history[index - 1]))),
      h('div', { class: 'score', 'aria-hidden': 'true' }, String(record.score))),
    h('div', { class: 'next-step' },
      h('p', { class: 'comment' }, record.comment),
      h('p', {}, h('b', {}, 'Việc tiếp theo: '), nextStep(record)),
      record.next ? h('p', {}, h('b', {}, 'Ngày của buổi sau: '), formatDate(isLatest ? appointmentDate(ctx.plan, record.next) : record.next.date)) : null),
    h('section', {}, h('h2', {}, 'Điểm từng kỹ năng'),
      h('ul', { class: 'meters' },
        skill('Từ vựng', record.skills.vocab, 'Không có câu nào'),
        skill('Nghe', record.skills.listening, NO_VOICE),
        skill('Ngữ pháp', record.skills.grammar, 'Không có câu nào'))),
    h('section', {}, h('h2', {}, record.wrongWords.length ? `${record.wrongWords.length} từ còn nhầm` : 'Không nhầm từ nào'),
      record.wrongWords.length ? [
        h('ul', { class: 'words' }, record.wrongWords.map((w) => h('li', {},
          hanziCells(w.zh), listenButton(w.zh), h('span', { class: 'pinyin' }, w.pinyin), h('span', {}, mixed(w.vi))))),
        h('a', { class: 'button after-list', href: `#/on-sai/${id}` }, 'Ôn ngay', icon('arrow'))]
        : h('p', { class: 'lead' }, 'Bạn trả lời đúng tất cả các từ trong buổi này.')),
    h('section', {}, h('h2', {}, 'Bạn thấy buổi này thế nào?'),
      h('fieldset', { class: 'feeling' }, h('legend', { class: 'visually-hidden' }, 'Tự đánh giá'),
        h('div', { class: 'choices' }, feelings.map(([value, label]) => h('label', {},
          h('input', { type: 'radio', name: 'feeling', value, checked: record.feeling === value, onchange: () => { record.feeling = value; ctx.save(); } }),
          h('span', {}, label))))),
      h('label', { class: 'note-field' }, 'Ghi chú của bạn',
        h('textarea', { rows: '3', placeholder: 'Ví dụ: hay nhầm thanh 2 và thanh 3', oninput: (e) => { record.note = e.target.value; ctx.save(); } }, record.note))),
    h('details', { class: 'how-scored' }, h('summary', {}, 'Điểm này tính thế nào?'),
      h('ul', { class: 'meters' },
        part('Kiểm tra bài trước, chiếm 30%', record.parts.previous, 'Không có trong buổi này'),
        part('Tự kiểm tra, chiếm 60%', record.parts.selfTest, 'Bỏ qua'),
        part('Nhại theo, chiếm 10%', record.parts.shadowing, 'Bỏ qua')),
      h('p', { class: 'small' }, 'Phần nào bị bỏ qua thì tỷ lệ của nó được chia lại cho các phần còn lại.')),
    h('a', { class: 'back', href: '#/hom-nay' }, icon('back'), 'Về Hôm nay'),
  ];
}

function missedRecord({ course, review }) {
  const missed = new Set(mostMissed(review.cards).map((m) => m.zh));
  const lessons = course.lessons.filter((l) => l.words.some((w) => review.cards[w.zh]));
  return { wrongWords: lessons.flatMap((l) => l.words).filter((w) => missed.has(w.zh)), upTo: lessons.at(-1)?.id };
}

/** Hỏi lại những từ đã sai cho tới khi đúng hết. Không tính điểm. */
export function wrongWordsView(ctx, id) {
  // "k3" là lần kiểm tra thứ 3, "3" là buổi học thứ 3, "hay-sai" là các từ hay sai nhất.
  const exam = id?.startsWith('k');
  const missed = id === 'hay-sai';
  const record = missed ? missedRecord(ctx) : exam ? ctx.exams[Number(id.slice(1)) - 1] : ctx.history[Number(id) - 1];
  const home = missed ? '#/ket-qua' : exam ? `#/ket-qua-kiem-tra/${id.slice(1)}` : `#/danh-gia/${id}`;
  const homeName = missed ? 'Về Kết quả' : 'Về đánh giá';
  const back = h('a', { class: 'back', href: home }, icon('back'), homeName);
  const heading = h('h1', { tabindex: '-1' }, 'Ôn từ còn nhầm');
  if (!record?.wrongWords.length) return [back, heading, h('p', { class: 'lead' }, 'Không có từ nào cần ôn lại.')];
  const pool = ctx.course.lessons.filter((l) => l.id <= (record.upTo ?? lessonId(record.key))).flatMap((l) => l.words);
  const ask = (word) => ({ ...choice(Math.random() < 0.5 ? 'meaning' : 'hanzi', word, pool, Math.random), practice: true });
  const queue = shuffle(record.wrongWords, Math.random).map(ask);
  const status = h('p', { class: 'lead', role: 'status' });
  const card = h('div', { class: 'card' });
  const draw = (moved) => {
    const item = queue[0];
    status.textContent = item ? `Còn ${queue.length} từ. Phần này không tính điểm.` : 'Xong rồi. Bạn đã trả lời đúng hết các từ này.';
    card.replaceChildren(...(item ? choiceCard(item, {
      changed: () => draw(false),
      next: () => {
        queue.shift();
        if (!isCorrect(item)) queue.push(ask(item.word));
        draw(true);
      },
    }).filter(Boolean) : [h('a', { class: 'button', href: home, 'data-focus': true }, homeName, icon('arrow'))]));
    card.querySelector(moved && item ? 'h2' : '[data-focus]')?.focus();
  };
  draw(true);
  return [back, heading, status, card];
}

/** Danh sách các buổi đã học, buổi mới nhất ở trên. */
export function sessionList(history) {
  return h('ol', { class: 'history' }, history.map((record, i) => h('li', {},
    h('a', { href: `#/danh-gia/${i + 1}` },
      h('b', { class: 'history-score' }, String(record.score)),
      h('span', {}, h('strong', {}, recordName(record)), h('span', { class: 'small' }, `${formatDate(record.date)}. ${gradeName(record)}`)),
      icon('arrow')))).reverse());
}
