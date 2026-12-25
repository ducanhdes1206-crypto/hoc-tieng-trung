// Màn hình buổi học 5 bước.
// ctx.lessonSession = { session, plan, save(), resume(), finish() }

import { h, mixed } from './dom.js';
import { listenButton, voiceHelp } from './listen.js';
import { arrangeCard, choiceCard, nextButton, shadowCard, wordCard } from './questions.js';
import { scenery, skyColor } from './scenery.js';
import { currentItem, stepsOf, isAnswered, lessonToRelearn, next, repeatIfWrong, settle } from './session.js';
import { examName } from './schedule.js';
import { canHear, speak } from './speech.js';

function explainCard(lesson, actions) {
  return [
    h('section', { class: 'grammar' },
      h('h2', { tabindex: '-1' }, 'Ngữ pháp'),
      h('p', { class: 'grammar-title' }, mixed(lesson.grammar)),
      h('p', {}, mixed(lesson.explain))),
    h('h2', { class: 'prompt' }, 'Câu mẫu'),
    h('ul', { class: 'examples' }, lesson.sentences.map((s) => h('li', {},
      h('span', { class: 'sentence', lang: 'zh-CN' }, s.zh), listenButton(s.zh),
      h('span', { class: 'pinyin' }, s.pinyin), h('span', {}, s.vi)))),
    nextButton('Làm bài tập', actions.next),
  ];
}

/** Màn hình sau bước 1. */
function checkResult(session, plan, onContinue) {
  const { correct, total, passed } = session.pause;
  const again = lessonToRelearn(session, plan);
  const lines = passed
    ? ['Bạn còn nhớ bài trước', 'Giờ mình học từ mới nhé.']
    : again
      ? [`Hôm nay mình học lại bài ${again.id} nhé`, 'Cần nhớ từ 80% trở lên để bài mới đỡ nặng. Học lại một buổi là chuyện bình thường, trang sẽ tự xếp lại lịch cho bạn.']
      : ['Bạn vừa ôn xong các từ còn nhầm', 'Các từ này sẽ còn gặp lại. Giờ mình học bài mới nhé.'];
  return [
    h('div', { class: 'check-result' },
      h('p', { class: 'big-number' }, `${correct}/${total}`, h('span', { class: 'small' }, `đúng ${Math.floor((correct / total) * 100)}%`)),
      h('h2', { class: 'prompt', tabindex: '-1' }, lines[0]),
      h('p', {}, lines[1])),
    nextButton(again && !passed ? `Học lại bài ${again.id}` : 'Học từ mới', onContinue),
  ];
}

function stepBar(session) {
  const isEmpty = (i) => session.steps[i].length === 0;
  return h('ol', { class: 'steps', style: `--steps:${session.steps.length}`, 'aria-label': 'Các bước của buổi học' }, stepsOf(session).map((step, i) => {
    const total = session.steps[i].length;
    const fill = i < session.step || (session.pause && i === 0) ? 1 : i === session.step && total ? session.index / total : 0;
    const state = isEmpty(i) ? 'bỏ qua' : i < session.step ? 'đã xong' : i === session.step ? 'đang làm' : 'chưa tới';
    return h('li', { style: `--fill:${fill * 100}%`, 'aria-current': i === session.step ? 'step' : null },
      h('span', { class: 'visually-hidden' }, `Bước ${i + 1}, ${step.name}, ${state}`));
  }));
}

/** Từ hoặc câu cần tự đọc lên khi vừa chuyển sang. */
function soundOf(item) {
  if (item?.type === 'card') return item.word.zh;
  if (item?.type === 'shadow') return item.sentence.zh;
  return item?.audio && !isAnswered(item) ? (item.word ?? item.sentence).zh : null;
}

export function sessionView(ctx) {
  const { lessonSession } = ctx;
  if (!lessonSession) {
    return [h('div', { class: 'plain-head' }, h('h1', { tabindex: '-1' }, 'Chưa có buổi học nào để mở'),
      h('p', { class: 'lead' }, 'Mục tiếp theo của bạn là bài kiểm tra hoặc đề luyện.'),
      h('div', {}, h('a', { class: 'button', href: '#/kiem-tra' }, 'Mở mục Kiểm tra')))];
  }
  const { session, save, resume, finish } = lessonSession;
  const container = h('div', { class: 'session' }, h('h1', { tabindex: '-1' }, 'Đang tính điểm'));

  const actions = {
    changed() {
      const item = currentItem(session);
      if (isAnswered(item)) repeatIfWrong(session, Math.random);
      save();
      draw({ moved: false });
    },
    next() {
      next(session, canHear());
      save();
      draw({ moved: true });
    },
    skip() {
      currentItem(session).skipped = true;
      actions.next();
    },
  };

  function body(plan, lesson) {
    if (session.pause) return checkResult(session, plan, () => { resume(); draw({ moved: true }); });
    const item = currentItem(session);
    if (item.type === 'card') return wordCard(item, actions, session.review ? 'Nhớ lại từ này' : 'Từ mới');
    if (item.type === 'explain') return explainCard(item.lesson ? plan.find((i) => i.key === `lesson-${item.lesson}`).data : lesson, actions);
    if (item.type === 'arrange') return arrangeCard(item, actions);
    if (item.type === 'shadow') return shadowCard(item, actions);
    return choiceCard(item, actions);
  }

  function draw({ moved, first = false }) {
    settle(session, canHear());
    if (session.done) {
      finish();
      return;
    }
    const { plan } = lessonSession;
    const lessonItem = plan.find((i) => i.key === session.key);
    const step = stepsOf(session)[session.step];
    const name = session.review ? ['Ôn lại trước khi làm lại ', examName(lessonItem)]
      : [`${session.relearn ? 'Học lại bài' : 'Bài'} ${lessonItem.id}: `, mixed(lessonItem.data.title)].flat();
    const items = session.steps[session.step];
    const scene = lessonItem.id % 7;
    container.replaceChildren(...[
      h('header', { class: 'session-head', style: `background-color:${skyColor(scene)}` }, scenery(scene),
        h('div', { class: 'session-title' },
          h('h1', { tabindex: '-1' }, name),
          h('a', { class: 'leave', href: '#/hom-nay' }, 'Tạm nghỉ')),
        stepBar(session),
        h('p', {}, h('b', {}, `Bước ${session.step + 1}/${session.steps.length}: ${step.name}`),
          h('span', {}, session.pause ? '' : `Phần ${session.index + 1}/${items.length}`),
          step.minutes ? h('span', {}, `khoảng ${step.minutes} phút`) : null)),
      voiceHelp(),
      h('div', { class: 'card' }, body(plan, lessonItem.data).filter(Boolean)),
      h('p', { class: 'note' }, 'Nghỉ lúc nào cũng được. Lần sau trang mở lại đúng chỗ này.'),
    ].filter(Boolean));
    document.title = `${container.querySelector('h1').textContent} · Học tiếng Trung`;
    if (first) return;
    const target = container.querySelector(moved ? '.card h2' : '[data-focus]');
    if (moved) window.scrollTo(0, 0);
    target?.focus({ preventScroll: moved });
    const sound = moved && !session.pause && soundOf(currentItem(session));
    if (sound) speak(sound);
  }

  draw({ moved: false, first: true });
  return [container];
}

export const sessionSummary = (session) => `Đang ở bước ${session.step + 1}/${session.steps.length}: ${stepsOf(session)[session.step].name}`;
