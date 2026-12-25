// Phong cảnh nền cho từng chặng, vẽ bằng SVG, khung 800 x 260.
// Cảnh chính nằm bên phải để chữ bên trái luôn dễ đọc. Khóa học nào cũng dùng được.

const Y = '#f7bd1c';
const W = '#fff6e0';

const at = (x, y, s, body) => `<g transform="translate(${x} ${y}) scale(${s})">${body}</g>`;
const rect = (x, y, w, h, fill, rx = 0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}"/>`;
const shape = (d, fill) => `<path d="${d}" fill="${fill}"/>`;
const line = (d, stroke, width = 3) => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
const dot = (x, y, r, fill) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const times = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');

const cloud = (x, y, s, fill) => `<g class="drift">${at(x, y, s, rect(0, 12, 110, 12, fill, 6) + rect(22, 0, 60, 14, fill, 7) + rect(48, 22, 90, 12, fill, 6))}</g>`;
const sun = (x, y, r) => dot(x, y, r + 16, 'rgb(247 189 28 / .22)') + dot(x, y, r, Y);
const moon = (x, y, r, sky) => dot(x, y, r, Y) + dot(x + r * 0.45, y - r * 0.25, r * 0.85, sky);
const stars = (points) => points.map(([x, y]) => dot(x, y, 2, W)).join('');

// Mọi vật có gốc tọa độ ở chân, cao lên theo chiều âm.
const roof = (w, y, h, fill) => shape(`M${-w / 2 - 12} ${y}Q${-w / 2 + 4} ${y - 4} ${-w / 4} ${y - h}H${w / 4}Q${w / 2 - 4} ${y - 4} ${w / 2 + 12} ${y}Q0 ${y - 7} ${-w / 2 - 12} ${y}Z`, fill);
const pagoda = (x, y, s, wall, top) => at(x, y, s, times(4, (i) => {
  const w = 96 - i * 17;
  const base = -i * 40;
  return rect(-w / 2 + 6, base - 28, w - 12, 28, wall) + times(3, (n) => rect(-w / 4 + n * (w / 4) - 4, base - 22, 8, 16, Y, 4)) + roof(w, base - 24, 18, top);
}) + line('M0 -160V-186', Y, 4) + dot(0, -176, 5, Y));
const house = (x, y, s, wall, top) => at(x, y, s, rect(-36, -36, 72, 36, wall) + rect(-8, -24, 16, 24, top) + rect(-28, -26, 12, 12, Y, 1) + rect(16, -26, 12, 12, Y, 1) + roof(84, -32, 24, top));
const pine = (x, y, s, fill) => at(x, y, s, rect(-3, -14, 6, 14, '#4a2a1a') + shape('M0 -78L20 -44H10L26 -12H-26L-10 -44H-20Z', fill));
const bamboo = (x, y, s, fill, leaf) => at(x, y, s, times(5, (i) => rect(-4, -34 * (i + 1), 8, 32, fill, 3))
  + shape('M4 -66q22 -14 36 -4q-18 10 -36 4zM-4 -100q-22 -14 -36 -4q18 10 36 4zM4 -134q22 -14 36 -4q-18 10 -36 4zM-2 -168q-14 -16 -30 -10q12 12 30 10z', leaf));
const lantern = (x, y, s) => `<g transform="translate(${x} ${y})"><g class="sway">${at(0, 0, s, line('M0 -24V-14', Y, 2) + rect(-9, -15, 18, 5, Y, 2)
  + shape('M-12 -11H12Q24 4 12 19H-12Q-24 4 -12 -11Z', '#e5262d') + line('M0 -10V18M-9 -10Q-15 4 -9 18M9 -10Q15 4 9 18', '#ff8f5a', 1.5) + rect(-9, 18, 18, 5, Y, 2) + line('M0 24V36', Y, 3))}</g></g>`;
const stall = (x, y, s, a, b) => at(x, y, s, line('M-42 0V-62M42 0V-62', '#5b3420', 5) + rect(-46, -28, 92, 28, '#a9643a', 2)
  + times(6, (i) => shape(`M${-54 + i * 18} -62h18v14a9 9 0 0 1 -18 0z`, i % 2 ? W : a)) + shape('M-54 -62L-44 -80H44L54 -62Z', b)
  + times(5, (i) => dot(-34 + i * 17, -32, 8, i % 2 ? Y : '#e5262d')));
const burst = (x, y, r, fill) => times(10, (i) => {
  const a = (i * Math.PI) / 5;
  const p = (d) => `${(x + Math.cos(a) * d).toFixed(1)} ${(y + Math.sin(a) * d).toFixed(1)}`;
  return line(`M${p(r * 0.35)}L${p(r * 0.8)}`, fill, 3) + dot(...p(r).split(' '), 2.5, fill);
});

/** Tường thành chạy qua các điểm, có lỗ châu mai đều nhau. */
const greatWall = (points) => shape(`M${points.map((p) => p.join(' ')).join('L')}L${[...points].reverse().map(([x, y]) => `${x} ${y + 36}`).join('L')}Z`, '#d8b98a')
  + points.slice(1).map(([x2, y2], i) => {
    const [x1, y1] = points[i];
    const n = Math.round((x2 - x1) / 20);
    return times(n, (k) => rect(x1 + ((x2 - x1) * k) / n, y1 + ((y2 - y1) * (k + 0.3)) / n - 9, 11, 13, '#d8b98a'));
  }).join('');

const hills = ({ far, mid, near }, props = '') => shape('M0 214Q120 160 240 204T470 168T660 140T800 180V260H0Z', far)
  + shape('M0 236Q160 196 330 230T620 200T800 216V260H0Z', mid) + props + shape('M0 252Q200 230 400 246T800 236V260H0Z', near);

const SCENERY = [
  { // Bình minh bên chùa tháp
    sky: '#c4161c', far: '#a81118', mid: '#8a0c13', near: '#650810',
    draw: (c) => sun(520, 104, 42) + cloud(330, 78, 0.8, '#d63a3b') + cloud(560, 62, 0.6, '#d63a3b')
      + hills(c, pagoda(664, 226, 1.06, '#f3d9b0', '#4a0a0e') + pine(566, 226, 0.9, '#5a0b11') + pine(744, 232, 1.1, '#5a0b11') + pine(606, 230, 0.6, '#5a0b11')),
  },
  { // Xóm nhà buổi chiều
    sky: '#b5441a', far: '#97340f', mid: '#7b280a', near: '#5a1b06',
    draw: (c) => sun(700, 100, 28) + cloud(400, 74, 0.8, '#c9602f') + hills(c, house(520, 226, 0.95, '#f3d9b0', '#4d1507') + house(616, 220, 1.3, W, '#8f1115') + house(724, 226, 1.05, '#f3d9b0', '#4d1507') + pine(566, 232, 0.6, '#3f5a2c') + pine(676, 230, 0.75, '#3f5a2c') + pine(780, 234, 0.9, '#3f5a2c')),
  },
  { // Rừng trúc
    sky: '#1d6a52', far: '#165743', mid: '#104635', near: '#0a3327',
    draw: (c) => sun(600, 104, 28) + cloud(350, 74, 0.8, '#2f8066') + hills(c, house(628, 226, 1.1, '#f3d9b0', '#8f1115')) + [[500, 1.0], [536, 1.2], [700, 1.25], [734, 1.05], [772, 1.35]].map(([x, s]) => bamboo(x, 250, s, '#79b56a', '#a5d07f')).join(''),
  },
  { // Đêm hội đèn
    sky: '#2c2b63', far: '#24234f', mid: '#1b1a3e', near: '#12112c',
    draw: (c) => moon(490, 100, 30, c.sky) + stars([[320, 40], [380, 90], [440, 30], [590, 30], [640, 80], [720, 30], [770, 70], [420, 130]])
      + hills(c, pagoda(716, 224, 0.8, '#e9c999', '#8f1115') + house(600, 224, 0.95, '#e9c999', '#8f1115')) + line('M540 58Q660 104 800 48', Y, 2) + lantern(585, 100, 1) + lantern(650, 108, 1.15) + lantern(718, 104, 1),
  },
  { // Chợ phiên
    sky: '#8c1f4b', far: '#74163c', mid: '#5c0f2e', near: '#420920',
    draw: (c) => sun(430, 116, 26) + cloud(560, 62, 0.9, '#a53a64') + hills(c, stall(522, 234, 1, '#f7bd1c', '#c98a0a') + stall(636, 234, 1.2, '#e5262d', '#9a1218') + stall(752, 234, 1, '#3c9a86', '#23695a')) + line('M470 108Q640 150 800 96', Y, 2) + lantern(560, 144, 0.7) + lantern(640, 150, 0.7) + lantern(722, 142, 0.7),
  },
  { // Tàu qua núi
    sky: '#14607a', far: '#104e64', mid: '#0c3e50', near: '#082c3a',
    draw: (c) => sun(660, 92, 24) + cloud(370, 72, 0.9, '#2b7a94') + shape('M440 190L540 78L620 170L690 110L790 200Z', '#0f5068') + shape('M540 78L518 103L536 98L548 108L564 105Z', W)
      + hills(c, rect(400, 204, 400, 8, '#c9b28a') + times(7, (i) => rect(420 + i * 58, 210, 10, 40, '#c9b28a'))
        + times(3, (i) => rect(440 + i * 98, 162, 92, 38, '#d8232a', 8) + rect(440 + i * 98, 186, 92, 5, Y) + times(3, (n) => rect(450 + i * 98 + n * 26, 169, 18, 13, '#cdeaf2', 2)) + dot(462 + i * 98, 201, 6, '#2a1414') + dot(510 + i * 98, 201, 6, '#2a1414'))
        + shape('M734 162h20q24 8 28 38h-48z', '#d8232a') + shape('M752 168h8q10 5 13 14h-21z', '#cdeaf2')),
  },
  { // Trường Thành và pháo hoa
    sky: '#9c0f22', far: '#820b1b', mid: '#680714', near: '#4a040d',
    draw: (c) => burst(500, 108, 40, Y) + burst(612, 92, 32, W) + burst(716, 96, 38, '#ff9f6b') + hills(c)
      + greatWall([[400, 226], [460, 206], [520, 196], [600, 204], [660, 200], [716, 184], [800, 150]])
      + [[520, 206, 1], [716, 196, 1.2]].map(([x, y, s]) => at(x, y, s, rect(-26, -44, 52, 62, '#e8cda0') + times(4, (i) => rect(-28 + i * 15, -54, 10, 12, '#e8cda0')) + rect(-8, -30, 16, 22, '#6b3a22', 8))).join(''),
  },
];

const pick = (index) => SCENERY[((index % SCENERY.length) + SCENERY.length) % SCENERY.length];

export const sceneryCount = SCENERY.length;
export const skyColor = (index) => pick(index).sky;

export function sceneryMarkup(index) {
  const scene = pick(index);
  return `<svg viewBox="0 0 800 260" preserveAspectRatio="xMaxYMax slice" aria-hidden="true" focusable="false">${scene.draw(scene)}</svg>`;
}

export function scenery(index) {
  const el = document.createElement('span');
  el.className = 'scenery';
  el.innerHTML = sceneryMarkup(index); // chỉ gồm hình vẽ sẵn trong file này
  return el;
}
