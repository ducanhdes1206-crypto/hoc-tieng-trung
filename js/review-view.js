// Mục Ôn tập và màn hình ôn thẻ từ.
// ctx.review = { cards, due: [chữ Hán], answer(zh, right) → thẻ sau khi chấm }

import { art } from './art.js';
import { h, icon } from './dom.js';
import { choiceCard } from './questions.js';
import { choice } from './quiz.js';
import { DAILY_LIMIT, INTERVALS, allDue, countLevels, reviewedOn } from './review.js';
import { formatDate } from './schedule.js';
import { scenery, skyColor } from './scenery.js';
import { isAnswered, isCorrect } from './session.js';

export function reviewView(ctx) {
  const { cards, due } = ctx.review;
  const counts = countLevels(cards);
  const total = Object.keys(cards).length;
  const done = reviewedOn(cards, ctx.today);
  const waiting = allDue(cards, ctx.today).length - due.length;
  const nextDue = Object.values(cards).map((c) => c.due).filter((d) => d > ctx.today).sort()[0];
  const lead = due.length ? `Khoảng ${Math.max(1, Math.ceil(due.length / 2))} phút. Mỗi ngày tối đa ${DAILY_LIMIT} thẻ.`
    : !total ? `Từ bạn đã học sẽ hiện ở đây khi đến hạn, tối đa ${DAILY_LIMIT} thẻ mỗi ngày.`
      : done >= DAILY_LIMIT && waiting ? `Bạn đã ôn đủ ${DAILY_LIMIT} thẻ của hôm nay. ${waiting} từ còn lại để hôm sau.`
        : nextDue ? `Lần ôn tới: ${formatDate(nextDue)}.` : '';
  const heading = due.length ? `${due.length} từ cần ôn hôm nay` : !total ? 'Ôn tập' : done ? 'Hôm nay ôn xong rồi' : 'Hôm nay chưa có từ đến hạn';
  return [
    h('header', { class: 'banner', style: `background-color:${skyColor(2)}` }, scenery(2),
      h('div', { class: 'banner-text' }, h('h1', { tabindex: '-1' }, heading), h('p', {}, lead),
        due.length ? h('a', { class: 'button', href: '#/on-the' }, done ? 'Ôn tiếp' : 'Bắt đầu ôn', icon('arrow')) : null),
      h('div', { class: 'sticker' }, art('cards'))),
    due.length && waiting ? h('p', { class: 'note' }, `Còn ${waiting} từ nữa đến hạn, để dành cho hôm sau. Bạn không cần ôn dồn.`) : null,
    h('section', {},
      h('h2', {}, 'Nhớ càng lâu, ôn càng thưa'),
      h('ol', { class: 'ladder' }, INTERVALS.map((days, level) => h('li', { style: `--level:${level + 1}` },
        h('span', { class: 'ladder-bar' }, h('strong', {}, String(days)), ' ngày'),
        h('span', { class: 'ladder-level' }, `Mức ${level}`),
        total ? h('span', { class: 'ladder-level' }, h('b', {}, String(counts[level])), ' từ') : null))),
      h('p', { class: 'lead' }, 'Nhớ đúng thì từ lên một mức. Quên thì xuống hai mức và được hỏi lại vào ngày mai.'))];
}

/** Ôn từng thẻ. Trả lời xong thẻ nào lưu thẻ đó, nên dừng lúc nào cũng được. */
export function cardsView(ctx) {
  const { cards, due, answer } = ctx.review;
  const back = h('a', { class: 'back', href: '#/on-tap' }, icon('back'), 'Về Ôn tập');
  const words = new Map(ctx.course.lessons.flatMap((l) => l.words).map((w) => [w.zh, w]));
  const pool = Object.keys(cards).map((zh) => words.get(zh)).filter(Boolean);
  const ask = (word, again) => ({
    ...choice(Math.random() < 0.5 ? 'meaning' : 'hanzi', word, pool, Math.random), practice: true, again, result: null,
  });
  const queue = due.map((zh) => words.get(zh)).filter(Boolean).map((w) => ask(w, false));
  const total = queue.length;
  let right = 0;
  const heading = h('h1', { tabindex: '-1' }, 'Ôn 10 phút');
  if (!total) return [back, heading, h('p', { class: 'lead' }, 'Hôm nay không còn từ nào đến hạn. Nghỉ ngơi nhé.')];

  const status = h('p', { class: 'lead', role: 'status' });
  const bar = h('progress', { max: total, value: 0, 'aria-label': 'Số thẻ đã ôn' });
  const card = h('div', { class: 'card' });

  function finished() {
    status.textContent = `Bạn nhớ ${right}/${total} từ.`;
    return [
      h('div', { class: 'check-result' }, h('h2', { class: 'prompt', tabindex: '-1' }, 'Ôn xong rồi'),
        h('p', {}, right === total ? 'Các từ này đều lên một mức, lâu hơn mới phải ôn lại.' : 'Từ nào quên thì ngày mai trang hỏi lại, bạn không cần ghi nhớ thêm gì.')),
      h('a', { class: 'button next-button', href: '#/hom-nay' }, 'Về Hôm nay', icon('arrow'))];
  }

  function draw(moved) {
    const item = queue[0];
    const left = queue.filter((i) => !i.again && !isAnswered(i)).length;
    bar.setAttribute('value', total - left);
    if (item) {
      status.textContent = item.again ? 'Hỏi lại từ vừa quên. Phần này không đổi mức của từ.' : `Còn ${left} thẻ.`;
    }
    card.replaceChildren(...(item ? [
      ...choiceCard(item, {
        changed() {
          if (!item.again) {
            const isRight = isCorrect(item);
            if (isRight) right += 1;
            item.result = answer(item.word.zh, isRight);
          }
          draw(false);
        },
        next() {
          queue.shift();
          if (!isCorrect(item)) queue.push(ask(item.word, true));
          draw(true);
        },
      }),
      item.result ? h('p', { class: 'small card-level' }, `Từ này ở mức ${item.result.level}, ôn lại vào ${formatDate(item.result.due)}.`) : null,
    ] : finished()).filter(Boolean));
    if (moved) window.scrollTo(0, 0);
    card.querySelector(moved ? 'h2' : '[data-focus]')?.focus({ preventScroll: moved });
  }
  draw(false);
  return [back, heading, status, bar, card];
}
