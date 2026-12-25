// Màn hình làm bài kiểm tra và đề luyện.
// ctx.run = { exam, spec, item, other, start(), save(), finish() }

import { h, icon } from './dom.js';
import { attemptList } from './exam-result.js';
import { SPEAKING_CHECKS, isFilled, isSkipped, neighbour, skipAudio } from './exam.js';
import { voiceHelp } from './listen.js';
import { arrangeCard, choiceCard, nextButton } from './questions.js';
import { STATUS, examName, needsReview } from './schedule.js';
import { examParts } from './scoring.js';
import { scenery, skyColor } from './scenery.js';
import { canHear, speak } from './speech.js';

const CONTENT = {
  pinyin: (t) => [`${t.listenTones} câu nghe, chọn thanh điệu`, `${t.readPinyin} câu chọn pinyin đúng`],
  unit: (t) => [`${t.words - t.oldWords} từ của bài ${t.lessons.join('–')} và ${t.oldWords} từ của bài cũ`,
    `${t.sentences} câu xếp theo nghĩa tiếng Việt`],
  final: (t) => [`${t.listening} câu nghe`, `${t.reading} câu đọc`],
};

export const PASS_RULE = {
  pinyin: (t) => `Đạt khi đúng ít nhất ${t.passEach}/${t.listenTones} câu ở mỗi phần.`,
  unit: (t) => `Đạt khi đúng ít nhất ${t.passWords}/${t.words} từ và ${t.passSentences}/${t.sentences} câu.`,
  final: (t) => `Đạt khi được ít nhất ${t.passScore}/${t.maxScore} điểm.`,
};

const back = () => h('a', { class: 'back', href: '#/kiem-tra' }, icon('back'), 'Về Kiểm tra');

export function officialNote() {
  return h('p', { class: 'note' }, 'Đây là đề luyện do trang tự ghép từ các bài bạn học, không phải đề chính thức. Đề mẫu chính thức tải ở ',
    h('a', { href: 'https://chinesetest.cn/HSK/1', target: '_blank', rel: 'noopener' }, 'chinesetest.cn/HSK/1'), '.');
}

function message(title, text, link) {
  return [back(), h('div', { class: 'plain-head' }, h('h1', { tabindex: '-1' }, title), h('p', { class: 'lead' }, text),
    link ? h('div', {}, h('a', { class: 'button', href: link.href }, link.text, icon('arrow'))) : null)];
}

function startScreen({ run, exams }) {
  const { spec, item, other } = run;
  const facts = [...CONTENT[spec.type](spec),
    spec.speaking ? 'Một bài nói tự đánh giá, không tính vào điểm đạt' : null,
    spec.durationMinutes ? `Có đồng hồ ${spec.durationMinutes} phút, vẫn chạy khi bạn rời trang` : 'Không giới hạn thời gian, nghỉ giữa chừng được'];
  return [back(), h('div', { class: 'plain-head' },
    h('h1', { tabindex: '-1' }, examName(item)),
    h('ul', { class: 'facts' }, facts.filter(Boolean).map((text) => h('li', {}, text))),
    h('p', {}, h('b', {}, PASS_RULE[spec.type](spec)), ' Đáp án chỉ hiện sau khi nộp bài. Mỗi lần làm là một đề khác.'),
    spec.type === 'unit' ? null : voiceHelp(), // Kiểm tra 2–6 không có câu nghe
    other ? h('p', { class: 'warning' }, `Bạn đang làm dở ${examName(other)}. Bắt đầu bài này thì phần làm dở đó sẽ mất. `,
      h('a', { href: `#/lam-bai/${other.key}` }, 'Làm tiếp bài dở')) : null,
    h('div', {}, h('button', { type: 'button', class: 'button', onclick: run.start }, 'Bắt đầu làm bài', icon('arrow')))),
  attemptList(exams, item.key, 'Các lần đã làm'),
  officialNote()];
}

const clock = (ms) => {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};

function runScreen({ run }) {
  const { exam, spec, item, save, finish } = run;
  const container = h('div', { class: 'session' }, h('h1', { tabindex: '-1' }, 'Đang chấm bài'));
  const parts = examParts(spec);
  const scene = item.id % 7;

  const afterQuestions = () => {
    if (spec.speaking && exam.stage !== 'speaking') {
      exam.stage = 'speaking';
      save();
      draw({ moved: true });
    } else {
      finish();
    }
  };
  const outOfTime = () => exam.deadline !== null && exam.stage !== 'speaking' && Date.now() >= exam.deadline;
  const closeByTime = () => { exam.timeUp = true; afterQuestions(); };
  const goTo = (index) => {
    if (index === -1) exam.stage = 'check';
    else {
      exam.stage = 'questions';
      exam.index = index;
    }
    save();
    draw({ moved: true });
  };

  function question() {
    const current = exam.items[exam.index];
    const actions = { exam: true, changed: () => { save(); draw({ moved: false }); } };
    const previous = neighbour(exam, -1);
    return [
      ...(current.type === 'arrange' ? arrangeCard(current, actions) : choiceCard(current, actions)),
      h('div', { class: 'exam-nav' },
        previous === -1 ? null : h('button', { type: 'button', class: 'button button-plain', onclick: () => goTo(previous) }, icon('back'), 'Câu trước'),
        nextButton(isFilled(current) ? 'Câu sau' : 'Để sau', () => goTo(neighbour(exam, 1)))),
      current.audio ? h('button', {
        type: 'button', class: 'text-button', onclick: () => { skipAudio(exam); save(); draw({ moved: true }); },
      }, 'Máy không phát tiếng? Bỏ qua cả phần nghe') : null,
    ];
  }

  function checkScreen() {
    const counted = exam.items.map((q, i) => ({ q, i })).filter(({ q }) => !isSkipped(exam, q));
    const empty = counted.filter(({ q }) => !isFilled(q)).length;
    return [
      h('h2', { class: 'prompt', tabindex: '-1' }, empty ? `Còn ${empty} câu chưa trả lời` : 'Bạn đã trả lời hết'),
      h('p', { class: 'check-lead' }, 'Bấm vào số câu để xem lại. Câu bỏ trống tính là chưa đúng.'),
      h('div', { class: 'question-grid' }, counted.map(({ q, i }, at) => h('button', {
        type: 'button', class: isFilled(q) ? 'is-filled' : null, 'aria-label': `Câu ${at + 1}, ${isFilled(q) ? 'đã trả lời' : 'chưa trả lời'}`, onclick: () => goTo(i),
      }, String(at + 1), h('span', { 'aria-hidden': 'true' }, isFilled(q) ? '✓' : 'trống')))),
      nextButton('Nộp bài', afterQuestions),
    ];
  }

  function speakingScreen() {
    return [
      exam.timeUp ? h('p', { class: 'warning' }, 'Hết giờ phần nghe và đọc. Bài của bạn đã được giữ nguyên để chấm.') : null,
      h('h2', { class: 'prompt', tabindex: '-1' }, 'Bài nói'),
      h('div', { class: 'question question-text' }, h('strong', { class: 'meaning' }, spec.speaking)),
      h('p', { class: 'small' }, 'Hãy nói thành tiếng, nên ghi âm bằng điện thoại để tự nghe lại. Trang không chấm phát âm. Phần này chỉ để tham khảo, không tính vào điểm đạt.'),
      h('fieldset', { class: 'checks' }, h('legend', {}, 'Tự đánh dấu những gì bạn làm được'),
        SPEAKING_CHECKS.map((label, i) => h('label', {}, h('input', {
          type: 'checkbox', checked: exam.speaking[i], onchange: (e) => { exam.speaking[i] = e.target.checked; save(); },
        }), h('span', {}, label)))),
      nextButton('Xem kết quả', finish),
    ];
  }

  const time = exam.deadline === null ? null : h('b', { class: 'clock', role: 'timer' });
  const timeAlert = h('p', { class: 'visually-hidden', role: 'status' });
  const showTime = () => {
    const left = exam.deadline - Date.now();
    time.textContent = `Còn ${clock(left)}`;
    if (left <= 300000 && !timeAlert.textContent) timeAlert.textContent = 'Còn dưới 5 phút';
  };

  function draw({ moved, first = false }) {
    const waiting = exam.items[exam.index];
    if (exam.stage === 'questions' && waiting.audio && !isFilled(waiting) && !canHear()) {
      skipAudio(exam);
      save();
    }
    const counted = exam.items.filter((i) => !isSkipped(exam, i));
    const current = exam.items[exam.index];
    const filled = counted.filter(isFilled).length;
    const partIndex = parts.findIndex((p) => p.id === current.part);
    const where = exam.stage === 'questions' ? `Phần ${partIndex + 1}/${parts.length}: ${parts[partIndex].name}`
      : exam.stage === 'check' ? 'Xem lại trước khi nộp' : 'Bài nói';
    if (time && exam.stage !== 'speaking') showTime();
    container.replaceChildren(...[
      h('header', { class: 'session-head', style: `background-color:${skyColor(scene)}` }, scenery(scene),
        h('div', { class: 'session-title' },
          h('h1', { tabindex: '-1' }, examName(item)),
          h('a', { class: 'leave', href: '#/kiem-tra' }, 'Tạm nghỉ')),
        h('progress', { class: 'exam-progress', max: counted.length, value: filled, 'aria-label': 'Số câu đã trả lời' }),
        h('p', {}, h('b', {}, where),
          exam.stage === 'questions' ? h('span', {}, `Câu ${counted.indexOf(current) + 1}/${counted.length}`) : null,
          exam.stage === 'speaking' ? null : time)),
      timeAlert,
      exam.audioSkipped && exam.stage !== 'speaking' ? h('p', { class: 'note audio-note' }, 'Phần nghe được bỏ qua, không tính sai. Kết quả dựa trên phần còn lại.') : null,
      exam.audioSkipped ? voiceHelp() : null,
      h('div', { class: 'card' }, (exam.stage === 'questions' ? question() : exam.stage === 'check' ? checkScreen() : speakingScreen()).filter(Boolean)),
    ].filter(Boolean));
    if (first) return;
    const target = container.querySelector(moved ? '.card h2' : '[data-focus]');
    if (moved) window.scrollTo(0, 0);
    target?.focus({ preventScroll: moved });
    if (moved && exam.stage === 'questions' && current.audio && !isFilled(current)) speak((current.word ?? current.sentence).zh);
  }

  if (outOfTime()) {
    closeByTime(); // hết giờ trong lúc rời trang
    if (exam.stage !== 'speaking') return [container];
  }
  draw({ moved: false, first: true });
  if (time) {
    const timer = setInterval(() => {
      if (!container.isConnected || exam.stage === 'speaking') clearInterval(timer);
      else if (outOfTime()) {
        clearInterval(timer);
        closeByTime();
      } else showTime();
    }, 1000);
  }
  return [container];
}

export function examView(ctx) {
  const { run } = ctx;
  if (!run) return message('Không tìm thấy bài kiểm tra này', 'Hãy chọn lại trong mục Kiểm tra.');
  if (run.item.status === STATUS.LOCKED) {
    return message(`${examName(run.item)} chưa mở`, 'Hãy học xong các bài trước, bài này sẽ tự mở.');
  }
  if (run.exam) return runScreen(ctx);
  if (needsReview(run.item)) {
    return message(`Ôn trước khi làm lại ${examName(run.item)}`,
      'Buổi ôn chỉ gồm các từ, các câu bạn đã sai và bài cần ôn nhất. Ôn xong là làm lại được, với câu hỏi khác.',
      { href: '#/hoc', text: ctx.session?.review ? 'Ôn tiếp' : 'Vào buổi ôn' });
  }
  return startScreen(ctx);
}
