// Đọc file bài học trong thư mục data/. Danh sách file nằm ở data/index.json.

async function getJSON(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`Không đọc được ${path} (mã ${response.status})`);
  return response.json();
}

export function checkCourse(course, file) {
  if (!Array.isArray(course?.lessons) || !Array.isArray(course?.tests)) {
    throw new Error(`File ${file} thiếu danh sách bài học hoặc bài kiểm tra`);
  }
  return course;
}

/** Trả về [{ file, course }] theo thứ tự trong data/index.json. */
export async function loadCourses() {
  const files = await getJSON('data/index.json');
  return Promise.all(
    files.map(async (file) => ({ file, course: checkCourse(await getJSON(`data/${file}`), file) })),
  );
}
