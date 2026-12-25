import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const text = (path) => readFileSync(new URL(path, root), 'utf8');
const sw = text('sw.js');
const html = text('index.html');
const files = [...sw.match(/const FILES = \[([\s\S]*?)\];/)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);

test('mọi file của trang đều nằm trong danh sách lưu để dùng khi mất mạng', () => {
  for (const folder of ['js', 'css', 'icons']) {
    for (const name of readdirSync(new URL(folder, root))) {
      assert.ok(files.includes(`${folder}/${name}`), `sw.js thiếu ${folder}/${name}`);
    }
  }
  for (const file of files) assert.ok(existsSync(new URL(file, root)), `không có file ${file}`);
});

test('phông chữ lưu sẵn đúng là phông trang đang dùng', () => {
  const css = sw.match(/const FONT_CSS = '([^']+)'/)[1];
  assert.ok(html.replaceAll('&amp;', '&').includes(css));
});

test('biểu tượng đúng kích thước, không có nền trong suốt', () => {
  const manifest = JSON.parse(text('manifest.webmanifest'));
  assert.equal(manifest.display, 'standalone');
  for (const icon of manifest.icons) {
    const png = readFileSync(new URL(icon.src, root));
    assert.equal(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`, icon.sizes);
    assert.equal(png[25], 2, 'PNG phải là RGB, không có kênh trong suốt');
  }
  assert.match(html, /rel="apple-touch-icon" sizes="180x180" href="icons\/icon-180\.png"/);
});

test('đường dẫn tương đối để chạy được trong thư mục con của GitHub Pages', () => {
  assert.doesNotMatch(html, /(?:src|href)="\/(?!\/)/);
  const manifest = JSON.parse(text('manifest.webmanifest'));
  assert.deepEqual([manifest.start_url, manifest.scope], ['./', './']);
});
