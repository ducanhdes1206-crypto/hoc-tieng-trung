// Hàm nhỏ để dựng giao diện.

/** Tạo phần tử: h('a', { class: 'x', href: '#' }, 'chữ', phầnTửCon) */
export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [name, value] of Object.entries(attrs)) {
    if (value === null || value === undefined || value === false) continue;
    if (name.startsWith('on')) el.addEventListener(name.slice(2), value);
    else if (value === true) el.setAttribute(name, '');
    else el.setAttribute(name, value);
  }
  el.append(...children.flat().filter((c) => c !== null && c !== undefined && c !== false));
  return el;
}

const HAN_RUN = /(\p{Script=Han}+)/u;

/** Câu tiếng Việt có lẫn chữ Hán: bọc phần chữ Hán để hiện đúng phông và đọc đúng tiếng. */
export function mixed(text) {
  return text.split(HAN_RUN).filter(Boolean)
    .map((part) => (HAN_RUN.test(part) ? h('span', { lang: 'zh-CN' }, part) : part));
}

/** Chữ Hán trong ô tập viết, mỗi chữ một ô. */
export function hanziCells(text) {
  return h('span', { class: 'cells', lang: 'zh-CN', role: 'img', 'aria-label': text },
    [...text].map((char) => h('span', { class: 'cell', 'aria-hidden': 'true' }, char)));
}

const ICONS = {
  today: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M9 15l2 2 4-4',
  path: 'M6 4v10a3 3 0 0 0 3 3h6a3 3 0 0 1 3 3M6 4l-2 2M6 4l2 2M12 8h8M12 12h6',
  review: 'M4 8h12v12H4zM8 8V4h12v12h-4',
  test: 'M6 3h12v18H6zM9 8h6M9 12h6M9 16h3',
  results: 'M4 20h16M7 20v-6M12 20V9M17 20V4',
  settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4',
  lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
  cross: 'M6 6l12 12M18 6L6 18',
  sound: 'M4 9h4l5-4v14l-5-4H4zM16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11',
  tone1: 'M4 9h16',
  tone2: 'M5 18L19 6',
  tone3: 'M4 7l8 11 8-11',
  tone4: 'M5 6l14 12',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  retry: 'M19 12a7 7 0 1 1-2-4.9M19 4v4h-4',
  current: 'M8 5l10 7-10 7z',
  arrow: 'M5 12h14M13 6l6 6-6 6',
  back: 'M19 12H5M11 6l-6 6 6 6',
  down: 'M6 9l6 6 6-6',
};

export function icon(name) {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', 'icon');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(NS, 'path');
  path.setAttribute('d', ICONS[name]);
  svg.append(path);
  return svg;
}
