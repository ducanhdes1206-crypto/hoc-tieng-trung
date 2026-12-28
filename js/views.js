// Nội dung từng mục. Mỗi hàm nhận `ctx` và trả về các phần tử để hiện.
// ctx do hàm context() trong app.js tạo ra.

import { art, artFor, avatar } from './art.js';
import { dataSection, studyDaysSection } from './data-settings.js';
import { listenButton, voiceHelp } from './listen.js';
import { reviewedOn } from './review.js';
import { scenery, skyColor } from './scenery.js';
import { sessionSummary } from './session-view.js';
import { h, mixed, hanziCells, icon } from './dom.js';
import { voiceSection } from './voice-settings.js';
import { attemptList } from './exam-result.js';
import { PASS_RULE, officialNote } from './exam-view.js';
import { examSpec } from './exam.js';
import {
  LONG_BREAK, STATUS, examName, formatDate, groupStages, isExam, leadChar, needsReview, todayTask, weekOf,
} from './schedule.js';

const TEST_CONTENT = {
  pinyin: 'Thanh điệu và pinyin',
  unit: 'Từ vựng, xếp câu và nói',
  final: 'Đề luyện tổng hợp nghe và đọc',
};

const STATUS_VIEW = {
  [STATUS.LOCKED]: { label: 'Chưa mở', icon: 'lock' },
  [STATUS.CURRENT]: { label: 'Đang học', icon: 'current' },
  [STATUS.PASSED]: { label: 'Đạt', icon: 'check' },
  [STATUS.RETRY]: { label: 'Cần học lại', icon: 'retry' },
};

const WEEKDAY_SHORT = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

const itemName = (item) => (item.kind === 'test' ? `Kiểm tra ${item.id}` : `Bài ${item.id}`);
const itemLink = (item) => (isExam(item) ? `#/lam-bai/${item.key}` : `#/bai/${item.id}`);
const itemTitle = (item) => (item.isReview ? `ôn lại trước khi làm lại ${examName(item)}` : item.kind === 'test' ? TEST_CONTENT[item.data.type] : item.data.title);
const range = ([first, last]) => `bài ${first}–${last}`;
const shortDate = (iso) => iso.split('-').slice(1).reverse().join('/');

const title = (text) => h('h1', { tabindex: '-1' }, mixed(text));
/** Đầu trang có phong cảnh. `scene` là số thứ tự phong cảnh. */
const pageHead = (text, lead, scene, picture) => h('header', { class: 'banner', style: `background-color:${skyColor(scene)}` },
  scenery(scene),
  h('div', { class: 'banner-text' }, title(text), h('p', {}, lead)),
  picture ? h('div', { class: 'sticker' }, art(picture)) : null);
/** Đoạn đường nối hai trạm. */
function trail(goesRight) {
  const el = h('span', { class: goesRight ? 'trail' : 'trail trail-left', 'aria-hidden': 'true' });
  el.innerHTML = '<svg viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M0 0C0 60 100 40 100 100" vector-effect="non-scaling-stroke"/></svg>';
  return el;
}

function statusTag(status) {
  const view = STATUS_VIEW[status];
  return h('span', { class: `status status-${status}` }, icon(view.icon), view.label);
}

const stageIndex = (ctx, item) => Math.max(0, groupStages(ctx.plan).findIndex((s) => s.some((i) => i.key === item?.key)));

/** Đèn lồng của một mục. Đạt rồi thì đèn sáng. */
function lantern(item) {
  const char = leadChar(item);
  return h('span', { class: `lantern is-${item.status}`, lang: char ? 'zh-CN' : null },
    item.kind === 'test' ? icon('test') : char ?? String(item.id));
}

/** Tranh cuộn treo tường có chữ Hán. */
const scroll = (text) => h('div', { class: 'scroll' }, hanziCells(text));

/** Khung phong cảnh lớn ở đầu mục Hôm nay và đầu mỗi bài học. */
function hero({ ctx, eyebrow, item, heading, lead, action, other }) {
  const first = item?.data.words?.[0]?.zh;
  const chars = first && [...first].length <= 2 ? first : item && leadChar(item);
  const picture = item ? art(artFor(ctx.courseFile, item)) : null;
  const scene = item ? stageIndex(ctx, item) : -1;
  return h('section', { class: 'hero', style: `background-color:${skyColor(scene)}` },
    scenery(scene),
    h('div', { class: 'hero-text' },
      h('p', { class: 'eyebrow' }, eyebrow),
      title(heading),
      lead ? h('p', { class: 'hero-lead' }, lead) : null,
      action ? h('a', { class: 'button', href: action.href }, action.text, icon('arrow')) : null,
      other ? h('a', { class: 'hero-other', href: other.href }, other.text) : null),
    chars || picture ? h('div', { class: 'hero-art' },
      chars ? scroll(chars) : null,
      picture ? h('div', { class: 'sticker' }, picture) : null) : null);
}

/** Ba thẻ cho biết đang ở đâu trong khóa học. */
function stats(ctx) {
  const lessons = ctx.plan.filter((i) => i.kind === 'lesson');
  const words = (items) => items.reduce((sum, i) => sum + i.data.words.length, 0);
  const passed = ctx.plan.filter((i) => i.status === STATUS.PASSED);
  const nextTest = ctx.plan.find((i) => i.kind === 'test' && i.status !== STATUS.PASSED);
  const card = (picture, label, value, total) => h('li', {}, art(picture),
    h('div', {}, h('span', { class: 'stat-label' }, label),
      h('strong', {}, String(value), total ? h('span', {}, ` / ${total}`) : null),
      total ? h('progress', { max: total, value, 'aria-label': label }) : null));
  return h('ul', { class: 'stats' },
    card('book', 'Từ đã học', words(passed.filter((i) => i.kind === 'lesson')), words(lessons)),
    card('medal', 'Buổi đã đạt', passed.length, ctx.plan.length),
    nextTest ? card('exam', `Kiểm tra ${nextTest.id} vào ngày`, shortDate(nextTest.date)) : null);
}

function wordList(words) {
  return h('ul', { class: 'words' }, words.map((w) => h('li', {},
    hanziCells(w.zh), listenButton(w.zh),
    h('span', { class: 'pinyin' }, w.pinyin),
    h('span', {}, mixed(w.vi)))));
}

function weekStrip(ctx, anchor) {
  const days = weekOf(ctx.plan, anchor);
  const isThisWeek = days.some((d) => d.iso === ctx.today);
  return h('section', {},
    h('h2', {}, isThisWeek ? 'Tuần này' : `Tuần ${shortDate(days[0].iso)} – ${shortDate(days[6].iso)}`),
    h('ol', { class: 'week' }, days.map(({ iso, item, review }, i) => h('li', {
      class: [(item || review) && 'has-item', item?.kind === 'test' && 'has-test', iso === ctx.today && 'is-today'].filter(Boolean).join(' '),
      'aria-current': iso === ctx.today ? 'date' : null,
    },
    h('span', { class: 'week-day' }, WEEKDAY_SHORT[i]),
    h('span', { class: 'week-date' }, String(Number(iso.slice(8)))),
    h('span', { class: 'week-item' }, review ? 'Ôn' : !item ? 'Nghỉ' : item.kind === 'test'
      ? [h('span', { 'aria-hidden': 'true' }, `KT ${item.id}`), h('span', { class: 'visually-hidden' }, itemName(item))]
      : itemName(item))))));
}

export function todayView(ctx) {
  const task = todayTask(ctx.plan, ctx.today);
  const eyebrow = `Hôm nay, ${formatDate(ctx.today)}`;
  const focus = task.item ?? task.next;
  const parts = [];
  const open = ctx.plan.find((i) => i.status !== STATUS.PASSED);
  const reviewedToday = open?.review?.done === ctx.today;
  // Việc làm xong gần nhất: buổi học hoặc bài kiểm tra.
  const lastLesson = ctx.history.at(-1);
  const lastExam = ctx.exams.at(-1);
  const examIsLast = lastExam && lastExam.at > (lastLesson?.at ?? 0);
  const last = examIsLast ? lastExam : lastLesson;

  const dueCount = ctx.review.due.length;
  const cardsDone = reviewedOn(ctx.review.cards, ctx.today);
  const started = ctx.plan.some((i) => i.status === STATUS.PASSED || i.status === STATUS.RETRY);
  const comesBack = started && task.type === 'do' && ctx.daysLate >= LONG_BREAK;
  // Ôn 10 phút trước buổi học: khi nghỉ lâu, hoặc buổi trước được 60–79 điểm.
  const warmUp = task.type === 'do' && !task.item.isReview && dueCount > 0 && (comesBack || lastLesson?.grade === 'review');
  const doTask = task.type !== 'do' ? null : task.item.isReview ? { href: '#/hoc', text: 'Bắt đầu ôn' }
    : task.item.kind === 'test' ? { href: itemLink(task.item), text: 'Mở bài kiểm tra' }
      : task.item.data.type === 'mock' ? { href: itemLink(task.item), text: 'Mở đề luyện' }
        : { href: '#/hoc', text: `Học bài ${task.item.id}` };

  if (ctx.exam && ctx.exam.key === open?.key) {
    parts.push(hero({
      ctx, eyebrow, item: open, heading: `Làm tiếp ${examName(open)}`,
      lead: ctx.exam.deadline ? 'Đồng hồ vẫn đang chạy.' : 'Các câu bạn đã trả lời vẫn được giữ.',
      action: { href: itemLink(open), text: 'Vào làm tiếp' },
    }));
  } else if (ctx.session?.review) {
    parts.push(hero({
      ctx, eyebrow, item: open, heading: 'Học tiếp buổi ôn',
      lead: `${sessionSummary(ctx.session)}.`,
      action: { href: '#/hoc', text: 'Vào ôn tiếp' },
    }));
  } else if (ctx.session) {
    const item = ctx.plan.find((i) => i.key === ctx.session.key);
    parts.push(hero({
      ctx, eyebrow, item,
      heading: `${ctx.session.relearn ? 'Học lại' : 'Học tiếp'} bài ${item.id}`,
      lead: `${sessionSummary(ctx.session)}.`,
      action: { href: '#/hoc', text: 'Vào học tiếp' },
    }));
  } else if (reviewedToday && task.type === 'review') {
    parts.push(hero({
      ctx, eyebrow, item: open, heading: 'Hôm nay bạn ôn xong rồi',
      lead: `Nghỉ ngơi nhé. Nếu còn sức, bạn làm lại ${examName(open)} luôn cũng được.`,
      action: { href: itemLink(open), text: 'Mở bài kiểm tra' },
    }));
  } else if (last?.date === ctx.today && task.type === 'review') {
    parts.push(hero({
      ctx, eyebrow, item: ctx.plan.find((i) => i.key === last.key),
      heading: examIsLast ? 'Hôm nay bạn làm bài xong rồi' : 'Hôm nay bạn học xong rồi',
      lead: examIsLast ? `Kết quả: ${last.passed ? 'đạt' : 'chưa đạt'}. Nghỉ ngơi nhé.` : `Buổi vừa rồi được ${last.score} điểm. Nghỉ ngơi nhé.`,
      action: { href: examIsLast ? `#/ket-qua-kiem-tra/${ctx.exams.length}` : `#/danh-gia/${ctx.history.length}`, text: 'Xem đánh giá' },
    }));
  } else if (comesBack && !task.item.isReview) {
    const name = task.item.kind === 'test' ? `bài kiểm tra ${task.item.id}` : `bài ${task.item.id}`;
    parts.push(hero({
      ctx, eyebrow, item: task.item, heading: `Bắt đầu lại từ ${name}`,
      lead: warmUp ? 'Mừng bạn quay lại. Mình ôn 10 phút cho nhớ rồi học tiếp nhé. Lịch đã được xếp lại từ hôm nay.'
        : 'Mừng bạn quay lại. Lịch đã được xếp lại từ hôm nay.',
      action: warmUp ? { href: '#/on-the', text: 'Ôn 10 phút trước' } : doTask,
      other: warmUp ? { href: doTask.href, text: `Bỏ qua ôn, vào ${name} luôn` } : null,
    }));
  } else if (warmUp) {
    parts.push(hero({
      ctx, eyebrow, item: task.item, heading: 'Ôn 10 phút trước đã',
      lead: `Buổi trước còn vài từ chưa chắc. Ôn ${dueCount} từ rồi học ${itemName(task.item).toLowerCase()} sẽ nhẹ hơn.`,
      action: { href: '#/on-the', text: 'Bắt đầu ôn' },
      other: { href: doTask.href, text: `Bỏ qua ôn, vào ${itemName(task.item).toLowerCase()} luôn` },
    }));
  } else if (task.type === 'do' && task.item.isReview) {
    parts.push(hero({
      ctx, eyebrow, item: task.item, heading: 'Học buổi ôn',
      lead: `Ôn các từ, các câu còn nhầm và bài cần ôn nhất, rồi làm lại ${examName(task.item)}.`,
      action: { href: '#/hoc', text: 'Bắt đầu ôn' },
    }));
  } else if (task.type === 'do') {
    const isTest = task.item.kind === 'test';
    parts.push(hero({
      ctx, eyebrow, item: task.item, lead: itemTitle(task.item),
      heading: isTest ? `Làm ${task.item.status === STATUS.RETRY ? 'lại ' : ''}bài kiểm tra ${task.item.id}` : `Học ${task.item.status === STATUS.RETRY ? 'lại ' : ''}bài ${task.item.id}`,
      action: doTask,
    }));
  } else if (task.type === 'waiting') {
    parts.push(hero({
      ctx, eyebrow, item: task.next,
      heading: `Bắt đầu học ngày ${shortDate(task.next.date)}`,
      lead: 'Bạn chưa học từ nào nên hôm nay chưa có gì để ôn. Xem trước bài đầu tiên cho quen nhé.',
      action: { href: itemLink(task.next), text: `Xem trước bài ${task.next.id}` },
    }));
  } else if (task.type === 'review') {
    const lastPassed = ctx.plan.findLast((i) => i.status === STATUS.PASSED && leadChar(i));
    parts.push(hero({
      ctx, eyebrow, item: lastPassed,
      heading: dueCount ? 'Ôn 10 phút' : cardsDone ? 'Hôm nay bạn ôn xong rồi' : 'Hôm nay được nghỉ',
      lead: dueCount ? `Hôm nay không có bài mới. Có ${dueCount} từ đến hạn ôn.`
        : cardsDone ? 'Nghỉ ngơi nhé.' : 'Không có bài mới, cũng chưa có từ nào đến hạn ôn.',
      action: dueCount ? { href: '#/on-the', text: cardsDone ? 'Ôn tiếp' : 'Bắt đầu ôn' } : { href: '#/on-tap', text: 'Xem mục Ôn tập' },
    }));
  } else {
    parts.push(hero({
      ctx, eyebrow, heading: 'Bạn đã học xong cả khóa',
      lead: dueCount ? `Ôn đều để không quên. Hôm nay có ${dueCount} từ đến hạn.` : null,
      action: dueCount ? { href: '#/on-the', text: 'Ôn 10 phút' } : { href: '#/lo-trinh', text: 'Xem lại các bài' },
    }));
  }

  if (task.next) {
    parts.push(h('p', { class: 'next' },
      h('span', {}, 'Buổi tiếp theo'),
      h('strong', {}, formatDate(task.next.date)),
      h('span', {}, task.next.isReview ? `Buổi ôn: ${itemTitle(task.next)}` : `${itemName(task.next)}: ${itemTitle(task.next)}`)));
  }
  const isNew = !started && !ctx.history.length && !ctx.exams.length && !ctx.session && !ctx.exam;
  if (isNew) {
    parts.push(h('p', { class: 'note' }, h('b', {}, 'Bạn đã học rồi mà vẫn thấy bài 1? '),
      'Safari, biểu tượng trên màn hình chính và máy tính lưu tiến độ riêng, không tự chuyển cho nhau. Hãy mở lại đúng nơi bạn đã học, hoặc ',
      h('a', { href: '#/cai-dat' }, 'khôi phục từ file sao lưu'), '.'));
  }
  parts.push(stats(ctx));
  if (focus) parts.push(weekStrip(ctx, task.item ? ctx.today : focus.date));
  if (focus?.data.words?.length) {
    parts.push(h('section', {}, h('h2', {}, `${focus.data.words.length} từ của bài ${focus.id}`), wordList(focus.data.words)));
  }
  return parts;
}

// Con đường uốn lượn: mỗi trạm lệch sang phải hoặc trái một nấc so với trạm trước.
const PATH_X = [0, 1, 2, 1];

function station(ctx, item, index, isLast) {
  const x = PATH_X[index % PATH_X.length];
  const goesRight = PATH_X[(index + 1) % PATH_X.length] > x;
  const content = [
    h('span', { class: 'node' }, art(artFor(ctx.courseFile, item) ?? 'book')),
    h('span', { class: 'label' },
      h('span', { class: 'small' }, `${itemName(item)}, ${formatDate(item.date)}`),
      h('span', { class: 'label-title' }, mixed(itemTitle(item))),
      statusTag(item.status)),
  ];
  return h('li', { class: `station station-${item.kind} is-${item.status}`, style: `--x:${x}` },
    isLast ? null : trail(goesRight),
    item.status === STATUS.LOCKED
      ? h('div', { class: 'station-body' }, content)
      : h('a', { class: 'station-body', href: itemLink(item) }, content));
}

export function roadmapView(ctx) {
  const total = (kind) => ctx.plan.filter((i) => i.kind === kind).length;
  const passed = (items) => items.filter((i) => i.status === STATUS.PASSED).length;
  const active = ctx.plan.find((i) => i.status !== STATUS.PASSED);
  return [
    h('header', { class: 'plain-head' },
      h('div', {}, title('Lộ trình'),
        h('p', { class: 'lead' }, `${total('lesson')} bài và ${total('test')} bài kiểm tra. Đạt bài nào, đèn lồng của bài đó sáng lên.`)),
      h('div', { class: 'progress' },
        h('p', {}, h('strong', {}, String(passed(ctx.plan))), ` / ${ctx.plan.length} buổi đã đạt`),
        h('progress', { max: ctx.plan.length, value: passed(ctx.plan), 'aria-label': 'Tiến độ cả khóa' }))),
    ...groupStages(ctx.plan).map((stage, index) => {
      const lessons = stage.filter((i) => i.kind === 'lesson');
      return h('details', { class: 'stage', open: stage.includes(active) },
        h('summary', { style: `background-color:${skyColor(index)}` },
          scenery(index),
          h('span', { class: 'stage-name' },
            h('h2', {}, `Chặng ${index + 1}`),
            h('span', {}, `${lessons.length ? `${range([lessons[0].id, lessons.at(-1).id])}, ` : ''}đạt ${passed(stage)}/${stage.length}`)),
          h('span', { class: 'lanterns', 'aria-hidden': 'true' }, stage.map(lantern)),
          h('span', { class: 'toggle' }, icon('down'))),
        h('ol', { class: 'path' }, stage.map((item, i) => station(ctx, item, i, i === stage.length - 1))));
    }),
  ];
}

export function lessonView(ctx, id) {
  const item = ctx.plan.find((i) => i.kind === 'lesson' && i.id === Number(id));
  const back = h('a', { class: 'back', href: '#/lo-trinh' }, icon('back'), 'Về lộ trình');
  if (!item) return [back, title('Không tìm thấy bài này')];
  if (item.status === STATUS.LOCKED) {
    return [back, pageHead(`Bài ${item.id} chưa mở`, 'Hãy học xong các bài trước, bài này sẽ tự mở.', stageIndex(ctx, item), artFor(ctx.courseFile, item))];
  }
  const { data } = item;
  const inSession = ctx.session?.key === item.key;
  const canStart = data.type === 'lesson' && !ctx.session && (item.status === STATUS.CURRENT || item.status === STATUS.RETRY);
  const parts = [back, hero({
    ctx, eyebrow: `Bài ${data.id}, ${formatDate(item.date)}`, item, heading: data.title,
    action: inSession ? { href: '#/hoc', text: 'Vào học tiếp' } : canStart ? { href: '#/hoc', text: 'Bắt đầu buổi học' } : null,
  })];
  if (data.type === 'mock') {
    parts.push(h('p', { class: 'after-list' }, h('a', { class: 'button', href: itemLink(item) }, 'Mở đề luyện', icon('arrow'))));
    return parts;
  }
  parts.push(
    h('section', {}, h('h2', {}, `${data.words.length} từ mới`), wordList(data.words)),
    h('section', { class: 'grammar' },
      h('h2', {}, 'Ngữ pháp'),
      h('p', { class: 'grammar-title' }, mixed(data.grammar)),
      h('p', {}, mixed(data.explain))),
    h('section', {}, h('h2', {}, 'Câu mẫu'),
      h('ol', { class: 'sentences' }, data.sentences.map(sentence))),
    voiceHelp(),
  );
  return parts;
}

function sentence(s, index) {
  return h('li', {}, avatar(index),
    h('div', { class: 'bubble' },
      h('span', { class: 'sentence', lang: 'zh-CN' }, s.zh), listenButton(s.zh),
      h('span', { class: 'pinyin' }, s.pinyin),
      h('span', {}, s.vi)));
}

/** Nút chính của một bài kiểm tra, tùy tình trạng. */
function examAction(ctx, item) {
  if (item.status === STATUS.LOCKED) return null;
  const link = (text, href = itemLink(item)) => h('a', { class: 'button', href, 'aria-label': `${text}: ${examName(item)}` }, text, icon('arrow'));
  if (ctx.exam?.key === item.key) return link('Làm tiếp');
  if (needsReview(item)) return link(ctx.session?.review ? 'Ôn tiếp' : 'Vào buổi ôn', '#/hoc');
  return link(ctx.exams.some((r) => r.key === item.key) ? 'Làm lại' : 'Làm bài');
}

export function testsView(ctx) {
  const tests = ctx.plan.filter(isExam);
  const firstLocked = tests.find((i) => i.status === STATUS.LOCKED);
  return [
    pageHead('Kiểm tra', firstLocked
      ? `${examName(firstLocked)} mở khi bạn hoàn thành các bài trước đó.`
      : 'Tất cả bài kiểm tra đã mở.', 3, 'exam'),
    h('ol', { class: 'tests' }, tests.map((item) => {
      const spec = examSpec(ctx.course, item);
      return h('li', { class: `is-${item.status}` },
        h('div', { class: 'test-scene', style: `background-color:${skyColor(stageIndex(ctx, item))}` },
          scenery(stageIndex(ctx, item)), h('span', { class: 'test-number', 'aria-hidden': 'true' }, String(item.id))),
        h('div', { class: 'test-text' },
          h('h2', {}, examName(item), h('span', {}, range(spec.lessons))),
          h('p', {}, TEST_CONTENT[spec.type]),
          h('p', { class: 'small' }, PASS_RULE[spec.type](spec)),
          h('p', { class: 'small' }, formatDate(item.date)),
          statusTag(item.status),
          attemptList(ctx.exams, item.key, null),
          examAction(ctx, item)));
    })),
    officialNote()];
}

function choiceGroup(legend, name, options, value, onChange) {
  return h('fieldset', {}, h('legend', {}, legend),
    h('div', { class: 'choices' }, options.map(([optionValue, label]) => h('label', {},
      h('input', {
        type: 'radio', name, value: optionValue, checked: optionValue === value,
        onchange: () => onChange(optionValue),
      }), h('span', {}, label)))));
}

/** Cách cài lên iPhone và tình trạng lưu trang để dùng khi mất mạng. */
function installSection(ctx) {
  const state = h('p', { class: 'offline-state', role: 'status' }, 'Đang lưu trang vào máy…');
  ctx.offlineReady.then((ready) => {
    state.textContent = ready
      ? '✓ Trang đã lưu trong máy, mất mạng vẫn mở được.'
      : 'Chưa lưu được trang vào máy nên cần có mạng để mở. Hãy tải lại trang khi có mạng.';
  });
  return h('section', { class: 'install' },
    h('h2', {}, ctx.installed ? 'Dùng khi không có mạng' : 'Cài lên màn hình chính iPhone'),
    ctx.installed ? null : [
      h('ol', {},
        h('li', {}, 'Mở trang này bằng Safari.'),
        h('li', {}, 'Bấm nút Chia sẻ (ô vuông có mũi tên lên). Nếu không thấy, bấm nút ba chấm trước.'),
        h('li', {}, 'Chọn “Thêm vào MH chính”, bật “Mở dưới dạng ứng dụng web” nếu có, rồi bấm “Thêm”.'),
        h('li', {}, 'Mở từ biểu tượng một lần khi còn mạng và chờ khoảng nửa phút, để máy lưu bài học và phông chữ.')),
      h('p', { class: 'lead' }, 'Nên cài trước khi bắt đầu học, rồi luôn mở từ biểu tượng. Tiến độ trong Safari không tự chuyển sang biểu tượng.')],
    state);
}

export function settingsView(ctx) {
  const { settings, updateSettings } = ctx;
  const sample = ctx.course.lessons.find((l) => l.sentences.length)?.sentences.at(-1);
  return [
    pageHead('Cài đặt', 'Thay đổi được lưu ngay trên máy này.', 1),
    sample ? h('section', { class: 'sample', 'aria-label': 'Xem thử' },
      hanziCells(sample.zh), h('span', { class: 'pinyin' }, sample.pinyin), h('span', {}, sample.vi)) : null,
    ctx.courses.length > 1 ? choiceGroup('Khóa học', 'course',
      ctx.courses.map((c) => [c.file, c.course.level]), ctx.courseFile,
      (course) => updateSettings({ course })) : null,
    choiceGroup('Cỡ chữ', 'font-size',
      [['small', 'Nhỏ'], ['medium', 'Vừa'], ['large', 'To'], ['xlarge', 'Rất to']], settings.fontSize,
      (fontSize) => updateSettings({ fontSize })),
    choiceGroup('Pinyin', 'pinyin', [['show', 'Hiện'], ['hide', 'Ẩn']],
      settings.showPinyin ? 'show' : 'hide',
      (v) => updateSettings({ showPinyin: v === 'show' })),
    studyDaysSection(ctx),
    voiceSection(settings, updateSettings, sample?.zh),
    voiceHelp(),
    dataSection(ctx),
    installSection(ctx),
  ].filter(Boolean);
}
