// Cách hiện từng loại câu trong buổi học.
// actions = { changed(): vẽ lại sau khi trả lời, next(): sang câu sau, skip(): bỏ qua câu nghe }
// actions.exam = true: đang làm bài kiểm tra, đổi được câu trả lời và không hiện đáp án.

import { h, hanziCells, icon, mixed } from './dom.js';
import { listenButton } from './listen.js';
import { answerIndex } from './quiz.js';
import { isAnswered, isCorrect } from './session.js';

const TONE_HINTS = { 1: 'cao và ngang', 2: 'đi lên', 3: 'thấp', 4: 'rơi mạnh' };

export const PROMPTS = {
  meaning: 'Từ này nghĩa là gì?',
  hanzi: 'Chữ nào có nghĩa này?',
  listen: 'Bạn nghe thấy từ nào?',
  tone: 'Bạn nghe thấy thanh mấy?',
  firstTone: 'Chữ đầu tiên đọc thanh mấy?',
  pinyin: 'Từ này đọc là gì?',
  sentence: 'Câu này nghĩa là gì?',
  listenSentence: 'Câu bạn nghe nghĩa là gì?',
};

export const nextButton = (text, onclick) => h('button', { type: 'button', class: 'button next-button', 'data-focus': true, onclick }, text, icon('arrow'));

const prompt = (text) => h('h2', { class: 'prompt', tabindex: '-1' }, text);

function verdict(item, answer) {
  const right = isCorrect(item);
  return h('div', { class: right ? 'verdict is-right' : 'verdict is-wrong', role: 'status' },
    h('p', { class: 'verdict-title' }, icon(right ? 'check' : 'cross'),
      right ? 'Đúng rồi' : item.practice ? 'Chưa đúng, lát nữa hỏi lại nhé' : 'Chưa đúng'),
    answer);
}

function fullText({ zh, pinyin, vi }) {
  return h('div', { class: 'full-text' },
    h('span', { class: 'sentence', lang: 'zh-CN' }, zh), listenButton(zh),
    h('span', { class: 'pinyin' }, pinyin), h('span', {}, mixed(vi)));
}

const skipButton = (actions) => h('button', { type: 'button', class: 'text-button', onclick: actions.skip }, 'Không nghe được, bỏ qua câu này');

function optionLabel(item, option) {
  if (item.ask === 'tone' || item.ask === 'firstTone') {
    return [h('span', { class: 'tone-mark' }, icon(`tone${option}`)), h('span', {}, `Thanh ${option}`, h('span', { class: 'small' }, TONE_HINTS[option]))];
  }
  if (item.ask === 'pinyin') return h('span', {}, option.pinyin);
  return item.ask === 'hanzi' || item.ask === 'listen'
    ? h('span', { lang: 'zh-CN' }, option.zh) : h('span', {}, mixed(option.vi));
}

export function choiceCard(item, actions) {
  const { exam } = actions;
  const target = item.word ?? item.sentence;
  const answered = isAnswered(item) && !exam;
  const right = answerIndex(item);
  const question = item.audio ? listenButton(target.zh, { big: true })
    : item.ask === 'hanzi' ? h('strong', { class: 'meaning' }, mixed(target.vi))
      : item.sentence ? h('span', { class: 'sentence', lang: 'zh-CN' }, target.zh) : hanziCells(target.zh);
  const option = (value, i) => {
    const mark = exam ? (i === item.picked ? 'is-picked' : null) : !answered ? null : i === right ? 'is-right' : i === item.picked ? 'is-wrong' : 'is-other';
    return h('button', {
      type: 'button', class: ['option', mark].filter(Boolean).join(' '), disabled: answered,
      'aria-pressed': exam ? String(i === item.picked) : null,
      onclick: () => { item.picked = i; actions.changed(); },
    }, optionLabel(item, value),
    mark === 'is-right' ? h('span', { class: 'option-mark' }, icon('check'), 'Đáp án đúng') : null,
    mark === 'is-wrong' ? h('span', { class: 'option-mark' }, icon('cross'), 'Bạn chọn') : null,
    mark === 'is-picked' ? h('span', { class: 'option-mark' }, 'Bạn chọn') : null);
  };
  return [
    prompt(PROMPTS[item.ask]),
    h('div', { class: 'question' }, question),
    h('div', { class: `options options-${item.ask}` }, item.options.map(option)),
    answered ? verdict(item, fullText(target)) : null,
    answered ? nextButton('Tiếp', actions.next) : item.audio && !exam ? skipButton(actions) : null,
  ];
}

export function arrangeCard(item, actions) {
  const answered = isAnswered(item);
  const { sentence, tiles, placed } = item;
  const tile = (index, onclick, label) => h('button', {
    type: 'button', class: 'tile', lang: 'zh-CN', disabled: answered, onclick, 'aria-label': `${label} ${tiles[index]}`,
  }, tiles[index]);
  const waiting = tiles.map((_, i) => i).filter((i) => !placed.includes(i));
  const waitingTiles = waiting.map((i) => tile(i, () => { placed.push(i); actions.changed(); }, 'Đặt'));
  waitingTiles[0]?.setAttribute('data-focus', '');
  const check = () => {
    item.correct = placed.map((i) => tiles[i]).join('') === sentence.tokens.join('');
    actions.changed();
  };
  return [
    prompt('Xếp các mảnh thành câu có nghĩa này'),
    h('div', { class: 'question question-text' }, h('strong', { class: 'meaning' }, sentence.vi),
      // Tiếng Trung cho đổi chỗ chủ ngữ và thời gian (我今天, 今天我), nên cần nói rõ câu bắt đầu bằng gì.
      sentence.tokens.length > 3 ? h('span', { class: 'small' }, mixed(`Câu bắt đầu bằng ${sentence.tokens[0]}`)) : null),
    h('div', { class: 'slots', role: 'group', 'aria-label': 'Câu của bạn' },
      placed.length ? placed.map((i, at) => tile(i, () => { placed.splice(at, 1); actions.changed(); }, 'Bỏ ra'))
        : h('span', { class: 'small' }, 'Bấm các mảnh bên dưới theo thứ tự')),
    answered ? null : h('div', { class: 'tiles', role: 'group', 'aria-label': 'Các mảnh còn lại' }, waitingTiles),
    answered ? verdict(item, fullText(sentence)) : null,
    answered ? nextButton('Tiếp', actions.next)
      : waiting.length || actions.exam ? null : h('button', { type: 'button', class: 'button next-button', 'data-focus': true, onclick: check }, 'Kiểm tra'),
  ];
}

export function wordCard({ word }, actions, title = 'Từ mới') {
  return [
    prompt(title),
    h('div', { class: 'new-word' },
      hanziCells(word.zh),
      listenButton(word.zh, { big: true }),
      h('span', { class: 'pinyin' }, word.pinyin),
      h('strong', { class: 'meaning' }, mixed(word.vi))),
    nextButton('Tiếp', actions.next),
  ];
}

export function shadowCard(item, actions) {
  const pick = (value) => () => { item.picked = value; actions.next(); };
  return [
    prompt('Nghe rồi nhại theo thành tiếng'),
    h('div', { class: 'new-word' },
      h('span', { class: 'sentence', lang: 'zh-CN' }, item.sentence.zh),
      listenButton(item.sentence.zh, { big: true }),
      h('span', { class: 'pinyin' }, item.sentence.pinyin),
      h('span', {}, item.sentence.vi)),
    h('p', { class: 'small' }, 'Trang không chấm phát âm. Hãy nghe lại nhiều lần, so với giọng mình rồi tự đánh giá.'),
    h('div', { class: 'options' },
      h('button', { type: 'button', class: 'option', onclick: pick(true) }, icon('check'), 'Theo kịp'),
      h('button', { type: 'button', class: 'option', onclick: pick(false) }, icon('retry'), 'Chưa theo kịp')),
    skipButton(actions),
  ];
}
