// Hình minh họa vẽ bằng SVG, khung 160 x 120. Chỉ để trang trí, không chứa nội dung học.
// Khóa học chưa có hình (ví dụ hsk2.json lúc mới thêm) vẫn chạy bình thường, chỉ là không hiện hình.

const R = '#c4161c';
const Y = '#f7bd1c';
const W = '#ffffff';
const K = '#3a2222';
const S = '#f6cda8'; // da
const P = '#f3a59b'; // hồng
const G = '#3c8a66'; // xanh lá
const B = '#8fc3d4'; // xanh trời
const T = '#d9a066'; // gỗ

const circle = (x, y, r, fill) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const rect = (x, y, w, h, fill, rx = 0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}"/>`;
const shape = (d, fill) => `<path d="${d}" fill="${fill}"/>`;
const line = (d, stroke = K, width = 3) => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
const ground = (y = 108) => line(`M14 ${y}H146`, K, 2);

/** Người vẽ nửa thân, (x, y) là tâm khuôn mặt. */
function person(x, y, shirt, { long = false, size = 1, hair = K, mouth = 'smile' } = {}) {
  return `<g transform="translate(${x} ${y}) scale(${size})">${
    long ? rect(-16, -8, 32, 30, hair, 10) : ''
  }${shape('M-24 52V40Q-24 20 0 20T24 40V52Z', shirt)}${rect(-5, 10, 10, 14, S, 5)}${circle(0, 0, 14, S)}${
    shape('M-15 1Q-17 -17 0 -17T15 1Q9 -3 6 -9Q-3 -2 -15 1Z', hair)}${circle(-5, 3, 1.6, K)}${circle(5, 3, 1.6, K)}${
    mouth === 'smile' ? line('M-4 7.5Q0 11 4 7.5', K, 1.6) : line('M-3 9.5Q0 7 3 9.5', K, 1.6)}</g>`;
}
const wave = (x, y, sleeve, flip = 1) => `<g transform="translate(${x} ${y}) scale(${flip} 1)">${
  line('M0 26L10 6', sleeve, 9)}${circle(12, 0, 6, S)}${line('M22 -6Q26 0 23 6M28 -9Q34 0 29 9', K, 2)}</g>`;
const heart = (x, y, s, fill = R) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 9C-14 0 -9 -10 0 -4C9 -10 14 0 0 9Z" fill="${fill}"/>`;
const bubble = (x, y, w, h, fill, tail = 1) => rect(x, y, w, h, fill, 8)
  + shape(tail > 0 ? `M${x + 10} ${y + h - 2}v12l12 -12z` : `M${x + w - 10} ${y + h - 2}v12l-12 -12z`, fill);
const question = (x, y, s = 1, stroke = W) => `<g transform="translate(${x} ${y}) scale(${s})">${
  line('M-6 -6Q-6 -13 0 -13T6 -6Q6 -1 0 1V5', stroke, 4)}${circle(0, 12, 2.6, stroke)}</g>`;
const note = (x, y, fill = R) => circle(x, y, 5, fill) + line(`M${x + 4} ${y}V${y - 20}l10 4`, fill, 3);
const steam = (x, y) => line(`M${x} ${y}q-5 -6 0 -11t0 -11`, P, 3);
const gift = (x, y, w, h, box, ribbon) => rect(x, y, w, h, box, 3) + rect(x - 4, y - 10, w + 8, 13, box, 3)
  + rect(x + w / 2 - 5, y - 10, 10, h + 10, ribbon)
  + line(`M${x + w / 2} ${y - 11}q-18 -16 -18 -4q0 5 18 4q18 1 18 -4q0 -12 -18 4`, ribbon, 4);
const cup = (x, y, fill) => shape(`M${x} ${y}h28v14q0 12 -14 12t-14 -12z`, fill) + line(`M${x + 28} ${y + 4}q10 0 8 8q-2 6 -10 6`, fill, 4);
const apple = (x, y) => shape(`M${x} ${y - 10}C${x - 22} ${y - 20} ${x - 20} ${y + 16} ${x - 5} ${y + 16}Q${x} ${y + 13} ${x + 5} ${y + 16}C${x + 20} ${y + 16} ${x + 22} ${y - 20} ${x} ${y - 10}Z`, R)
  + line(`M${x} ${y - 10}q0 -7 4 -10`, K, 3) + shape(`M${x + 4} ${y - 15}q8 -9 14 -3q-5 7 -14 3z`, G);
const cloud = (x, y, fill) => circle(x, y, 14, fill) + circle(x + 18, y - 8, 18, fill) + circle(x + 38, y, 14, fill) + rect(x, y, 38, 14, fill);
const rays = (x, y, r) => Array.from({ length: 8 }, (_, i) => {
  const a = (i * Math.PI) / 4;
  const at = (d) => `${(x + Math.cos(a) * d).toFixed(1)} ${(y + Math.sin(a) * d).toFixed(1)}`;
  return line(`M${at(r + 6)}L${at(r + 13)}`, Y, 4);
}).join('');
const cat = (x, y) => shape(`M${x - 12} ${y - 8}l2 -12l8 6h6l8 -6l2 12z`, K) + circle(x + 1, y - 6, 12, K)
  + shape(`M${x - 10} ${y + 24}Q${x - 14} ${y} ${x + 2} ${y}T${x + 14} ${y + 24}Z`, K)
  + line(`M${x + 14} ${y + 22}q14 0 10 -16`, K, 4) + circle(x - 4, y - 7, 2, Y) + circle(x + 6, y - 7, 2, Y);
const pencil = (x, y, angle) => `<g transform="translate(${x} ${y}) rotate(${angle})">${
  rect(-5, -34, 10, 48, Y)}${rect(-5, -40, 10, 8, P, 2)}${shape('M-5 14h10l-5 12z', S)}${shape('M-2 21h4l-2 5z', K)}</g>`;

const SCENES = {
  tones: () => [
    ['M12 14H36', 0], ['M12 34L36 14', 1], ['M12 16L22 34L36 14', 2], ['M12 14L36 34', 3],
  ].map(([d, i]) => `<g transform="translate(${28 + (i % 2) * 54} ${8 + Math.floor(i / 2) * 53})">${
    rect(0, 0, 48, 48, i % 3 ? Y : R, 6)}${line(d, i % 3 ? K : W, 6)}</g>`).join(''),
  hello: () => person(56, 52, R) + person(108, 52, Y, { long: true }) + wave(34, 58, R, -1) + wave(130, 58, Y) + ground(104),
  thanks: () => person(44, 54, Y, { long: true }) + person(118, 54, G) + gift(68, 76, 26, 22, R, Y) + heart(81, 34, 1.4) + ground(106),
  goodbye: () => rect(100, 14, 46, 92, T, 3) + rect(106, 20, 34, 80, W) + circle(112, 62, 3, K) + person(58, 54, R) + wave(36, 58, R, -1) + ground(106),
  sorry: () => person(52, 54, G, { mouth: 'sad' }) + shape('M84 104q4 -12 22 -10q30 -4 34 10z', B)
    + `<g transform="rotate(75 116 88)">${cup(102, 76, R)}</g>` + bubble(78, 14, 44, 26, W, 1) + [90, 100, 110].map((x) => circle(x, 27, 2.8, K)).join('') + ground(106),
  abacus: () => rect(22, 16, 116, 88, T, 6) + rect(30, 24, 100, 72, W) + rect(30, 46, 100, 5, T)
    + [44, 62, 80, 98, 116].map((x, i) => line(`M${x} 24V96`, K, 2) + rect(x - 8, 28 + (i % 2) * 8, 16, 9, Y, 4)
      + [0, 1, 2].map((n) => rect(x - 8, 64 + n * 10 - (n < i % 3 ? 11 : 0), 16, 9, R, 4)).join('')).join(''),
  globe: () => line('M80 14A46 46 0 0 1 80 106', T, 5) + line('M80 104V112M58 113H102', T, 5) + circle(80, 58, 38, B)
    + shape('M52 40q14 -16 28 -12q4 10 -8 14q-2 12 -14 10q-8 -4 -6 -12zM84 56q18 -8 28 4q-4 20 -16 24q-14 -10 -12 -28z', G)
    + shape('M100 20v26', K) + line('M104 58V26', K, 3) + shape('M105 26h26l-6 8l6 8h-26z', R) + line('M62 50V20', K, 3) + shape('M61 20h-26l6 8l-6 8h26z', Y),
  badge: () => line('M56 0L74 26M104 0L86 26', R, 7) + rect(30, 26, 100, 80, W, 8) + rect(30, 26, 100, 20, R, 8) + rect(30, 38, 100, 8, R)
    + rect(70, 31, 20, 5, W, 2) + `<g transform="translate(56 68) scale(.62)">${person(0, 0, Y)}</g>` + line('M82 66H118M82 78H118M82 90H104', K, 4),
  who: () => person(80, 56, G) + bubble(108, 12, 38, 38, R, 1) + question(127, 32, 1.1)
    + bubble(16, 26, 32, 32, Y, -1) + question(32, 43, 0.85, K) + ground(108),
  family: () => person(48, 42, G, { size: 1.05 }) + person(110, 42, R, { long: true, size: 1.05 }) + person(66, 74, Y, { size: 0.68 }) + person(94, 76, P, { long: true, size: 0.62 }) + heart(79, 20, 1.3) + ground(108),
  cake: () => rect(30, 62, 100, 40, P, 6) + shape('M30 68q0 -10 10 -10h80q10 0 10 10v8q-10 10 -20 0q-10 10 -20 0q-10 10 -20 0q-10 10 -20 0q-10 10 -20 0z', W)
    + [54, 80, 106].map((x, i) => rect(x - 3, 34, 6, 25, i % 2 ? Y : R, 2) + shape(`M${x} 16q9 10 0 16q-9 -6 0 -16z`, Y)).join('') + rect(18, 100, 124, 7, R, 3),
  school: () => rect(24, 56, 112, 50, W) + rect(24, 52, 112, 8, R) + rect(60, 38, 40, 68, Y) + shape('M54 40L80 20L106 40Z', R) + line('M80 20V4', K, 3) + shape('M81 4h20l-5 6l5 6h-20z', R)
    + circle(80, 52, 7, W) + line('M80 48V52H83', K, 2) + rect(71, 78, 18, 28, R, 2) + [32, 45, 107, 120].map((x) => rect(x, 70, 9, 14, B, 1)).join('') + ground(107),
  desk: () => rect(14, 82, 132, 8, T, 2) + line('M26 90V112M134 90V112', T, 6) + rect(52, 38, 54, 36, K, 4) + rect(56, 42, 46, 28, B) + shape('M46 76h66l6 6H40z', '#8b7c7a')
    + rect(16, 73, 30, 9, R, 2) + rect(19, 64, 26, 9, Y, 2) + `<g transform="translate(118 63) scale(.72)">${cup(0, 0, R)}</g>`,
  under: () => rect(20, 44, 92, 8, T, 2) + line('M30 52V108M102 52V108', T, 6) + cat(62, 84) + rect(54, 36, 30, 8, R, 3) + line('M124 34V108M124 74H146V108', R, 6) + ground(110),
  map: () => shape('M16 34L54 22V98L16 110Z', W) + shape('M54 22L104 34V110L54 98Z', Y) + shape('M104 34L144 22V98L104 110Z', W)
    + line('M28 88Q46 60 68 76T126 52', K, 3).replace('/>', ' stroke-dasharray="1 8"/>') + shape('M88 74C70 48 74 24 90 24S110 48 88 74Z', R) + circle(90, 42, 7, W),
  calendar: () => rect(28, 18, 104, 90, W, 6) + rect(28, 18, 104, 26, R, 6) + rect(28, 36, 104, 8, R) + line('M54 10V26M106 10V26', K, 5)
    + [0, 1, 2].map((r) => [0, 1, 2, 3, 4].map((c) => rect(38 + c * 18, 53 + r * 17, 12, 11, r === 1 && c === 2 ? R : '#ecdcbb', 2)).join('')).join(''),
  clock: () => line('M46 100L36 112M114 100L124 112', K, 6) + circle(46, 22, 14, Y) + circle(114, 22, 14, Y) + circle(80, 62, 46, R) + circle(80, 62, 37, W)
    + line('M80 30V35M80 89V94M48 62H53M107 62H112', K, 4) + line('M80 62V84', K, 4) + line('M80 62L62 71', R, 5) + circle(80, 62, 4, K),
  dayNight: () => shape('M80 6H146V104H80Z', K) + shape('M14 6H80V104H14Z', B) + circle(48, 44, 16, Y) + rays(48, 44, 16) + circle(114, 42, 17, Y) + circle(122, 36, 15, K)
    + circle(94, 24, 2, W) + circle(136, 64, 2, W) + circle(98, 62, 2, W) + shape('M14 104V92Q48 66 80 86T146 80V104Z', G),
  bed: () => rect(98, 10, 40, 40, K, 3) + circle(116, 28, 10, Y) + circle(121, 24, 9, K) + rect(14, 40, 9, 68, T, 3) + rect(137, 66, 9, 42, T, 3) + rect(20, 78, 120, 20, T)
    + rect(24, 64, 34, 16, W, 6) + circle(48, 58, 13, S) + shape('M34 60Q30 42 48 43T61 54Q50 50 34 60Z', K) + line('M44 60q3 3 6 0M54 60q2 2 4 0', K, 1.6)
    + shape('M56 82Q62 60 92 62T138 80V92H56Z', R) + line('M70 36h9l-9 10h9M84 18h11l-11 12h11', K, 3),
  book: () => shape('M12 36Q50 20 80 38V104Q50 88 12 102Z', W) + shape('M148 36Q110 20 80 38V104Q110 88 148 102Z', W) + line('M12 102Q50 88 80 104Q110 88 148 102', R, 6) + line('M80 38V102', R, 3)
    + line('M26 50Q48 42 66 51M26 64Q48 56 66 65M26 78Q48 70 66 79M94 51Q106 45 118 46', K, 3) + pencil(118, 58, 28),
  rice: () => steam(62, 32) + steam(80, 28) + steam(98, 32) + shape('M40 60Q44 36 80 36T120 60Z', W) + shape('M28 58H132Q130 100 98 102H62Q30 100 28 58Z', R) + rect(60, 100, 40, 8, R, 2)
    + line('M44 74H116', Y, 4) + line('M112 54L146 14M122 56L154 22', T, 4),
  tea: () => shape('M24 58Q24 40 54 40T84 58V78Q84 96 54 96T24 78Z', R) + line('M84 66Q98 66 100 48', R, 8) + line('M24 54Q6 54 8 68T26 82', R, 6) + rect(38, 34, 32, 8, Y, 3) + circle(54, 30, 5, Y)
    + steam(102, 40) + apple(126, 82) + ground(100) + line('M38 66Q54 74 70 66', Y, 4),
  shopping: () => line('M50 46Q50 18 68 18T86 46', K, 4) + shape('M32 42H104L110 108H26Z', R) + heart(68, 74, 1.7, Y)
    + shape('M104 44L122 30H146V66L128 80Z', Y) + circle(138, 38, 3.5, W) + line('M118 50L132 62', K, 3) + ground(110),
  shirt: () => line('M80 30V24Q80 14 88 14T94 22', K, 4) + line('M34 44L80 28L126 44', K, 4) + shape('M60 34Q80 48 100 34L138 52L126 76L112 70V108H48V70L34 76L22 52Z', R) + line('M62 35Q80 50 98 35', Y, 5) + line('M80 56V96', Y, 3) + circle(80, 62, 3.5, Y) + circle(80, 78, 3.5, Y) + circle(80, 94, 3.5, Y),
  sing: () => person(66, 52, R, { long: true }) + line('M90 92L82 66', S, 8) + line('M82 72L76 61', K, 6) + circle(75, 59, 6, Y) + note(112, 40) + note(128, 74, K) + note(24, 48, G) + ground(104),
  bus: () => rect(18, 24, 116, 66, R, 14) + rect(18, 62, 116, 7, Y) + rect(28, 34, 24, 20, B, 3) + rect(58, 34, 24, 20, B, 3) + shape('M92 34H112Q124 34 126 54H92Z', B)
    + circle(126, 78, 5, Y) + circle(42, 94, 9, K) + circle(66, 94, 9, K) + circle(110, 94, 9, K) + line('M8 106H152', K, 4),
  cinema: () => circle(56, 38, 11, W) + circle(74, 32, 12, Y) + circle(92, 38, 11, W) + circle(66, 44, 10, Y) + circle(84, 44, 10, W) + shape('M40 46H108L100 108H48Z', W)
    + shape('M40 46H53L58 108H48ZM66 46H82L80 108H68ZM95 46H108L100 108H90Z', R) + `<g transform="rotate(14 128 78)">${rect(108, 62, 42, 26, Y, 3)}${line('M138 64V86', K, 2)}${line('M115 71H130M115 79H126', K, 3)}</g>` + ground(110),
  phone: () => rect(46, 10, 56, 100, K, 9) + rect(51, 18, 46, 80, W, 2) + circle(74, 104, 3, W) + `<g transform="translate(74 48) scale(.8)">${person(0, 0, R, { long: true })}</g>`
    + line('M112 40Q120 58 112 76M124 30Q138 58 124 86', R, 5) + line('M36 40Q28 58 36 76M24 30Q10 58 24 86', R, 5),
  weather: () => circle(56, 40, 20, Y) + rays(56, 40, 20) + cloud(66, 66, W) + line('M70 92L65 104M88 92L83 104M106 92L101 104', '#4d9bb5', 5),
  health: () => person(58, 56, W, { mouth: 'sad' }) + line('M62 65L82 60', R, 4) + circle(83, 60, 3.5, R) + rect(98, 54, 44, 42, R, 5) + line('M110 54V46H130V54', R, 5) + line('M120 64V86M109 75H131', W, 7) + ground(107),
  music: () => person(78, 54, Y) + line('M60 54V50Q60 32 78 32T96 50V54', R, 5) + rect(55, 48, 9, 17, R, 4) + rect(92, 48, 9, 17, R, 4) + note(120, 46) + note(22, 62, K) + heart(132, 78, 1.2) + ground(105),
  bulb: () => rays(80, 46, 32) + circle(80, 46, 30, Y) + shape('M64 68H96L92 84H68Z', Y) + rect(67, 84, 26, 7, K, 2) + rect(69, 93, 22, 6, K, 2) + rect(74, 101, 12, 5, K, 2) + question(80, 50, 1.5, R),
  gift: () => gift(44, 48, 72, 58, R, Y) + heart(26, 42, 1.4, P) + heart(136, 34, 1.6) + ground(108),
  exam: () => rect(34, 10, 78, 98, W, 4) + line('M66 30H98M66 52H98M66 74H88', K, 4) + line('M44 29l5 5l8 -10M44 51l5 5l8 -10', G, 4) + line('M45 69l10 10M55 69l-10 10', R, 4) + pencil(124, 68, 24),
  cards: () => `<g transform="rotate(-14 60 70)">${rect(28, 24, 60, 78, Y, 6)}</g><g transform="rotate(10 100 66)">${rect(70, 20, 60, 78, W, 6)}${line('M80 40H120M80 54H110', P, 4)}</g>`
    + rect(50, 18, 60, 82, R, 6) + rect(60, 34, 40, 40, W, 2) + line('M80 34V74M60 54H100', P, 2) + line('M70 54l7 8l14 -17', K, 5),
  medal: () => shape('M52 4H72L88 46H66ZM108 4H88L72 46H94Z', R) + circle(80, 72, 34, Y) + circle(80, 72, 25, W) + shape('M80 54l5.5 11.5l12.5 1.6l-9.200 8.700l2.300 12.400L80 82.100l-11.100 6.100l2.300 -12.400l-9.200 -8.700l12.500 -1.600z', R),
};

const LESSON_ART = {
  'hsk1.json': [
    'tones', 'hello', 'thanks', 'goodbye', 'sorry', 'abacus', 'globe', 'badge', 'who', 'family', 'cake',
    'school', 'desk', 'under', 'map', 'calendar', 'clock', 'dayNight', 'bed', 'book', 'rice', 'tea',
    'shopping', 'shirt', 'sing', 'bus', 'cinema', 'phone', 'weather', 'health', 'music', 'bulb', 'gift',
    'exam', 'exam',
  ],
};

/** Tên hình của một mục trên lộ trình, hoặc null nếu khóa này chưa có hình. */
export function artFor(courseFile, item) {
  if (item.kind === 'test') return 'exam';
  return LESSON_ART[courseFile]?.[item.id - 1] ?? null;
}

/** Mã SVG của một hình. */
export function artMarkup(name) {
  return `<svg viewBox="0 0 160 120" aria-hidden="true" focusable="false">${SCENES[name]()}</svg>`;
}

/** Phần tử chứa hình, hoặc null nếu không có hình. */
export function art(name) {
  if (!name) return null;
  const el = document.createElement('span');
  el.className = 'art';
  el.innerHTML = artMarkup(name); // chỉ gồm hình vẽ sẵn trong file này
  return el;
}

/** Khuôn mặt nhỏ cạnh câu mẫu, đổi người theo thứ tự câu. */
export function avatar(index) {
  const face = [person(30, 28, R), person(30, 28, Y, { long: true }), person(30, 28, G)][index % 3];
  const el = document.createElement('span');
  el.className = 'avatar';
  el.innerHTML = `<svg viewBox="0 0 60 60" aria-hidden="true" focusable="false">${face}</svg>`;
  return el;
}
