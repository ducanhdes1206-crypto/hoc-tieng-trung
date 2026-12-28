# Học tiếng Trung HSK 1

Trang web giúp người Việt mới bắt đầu tự học tiếng Trung: 3 buổi mỗi tuần, mỗi buổi một bài.

## Mở trang trên máy tính

Bấm đúp `mo-trang.bat`. Trang mở ở http://localhost:8123/. Giữ cửa sổ đen mở trong lúc học, đóng nó là tắt trang.

Máy cần có Python. Không mở thẳng `index.html`, vì trình duyệt sẽ không cho trang đọc bài học.

## Cách học

1. Mở mục **Hôm nay** và làm việc trang đang hiện.
2. Ngày không có buổi học thì ôn thẻ khoảng 10 phút.
3. Xem điểm và những từ hay sai ở mục **Kết quả**.

Trang không chấm phát âm. Phần nói do bạn tự nghe lại và tự đánh giá.

## Giữ tiến độ

Trang tự lưu sau mỗi câu, và giữ thêm một bản thứ hai để tự lấy lại nếu bản chính mất. Tiến độ chỉ nằm trong trình duyệt của máy đang dùng: xóa dữ liệu trình duyệt hoặc học trong thẻ Riêng tư là mất cả hai bản.

Vào **Cài đặt**, bấm **Sao lưu ra file** khi muốn đổi máy. Trên máy mới, bấm **Khôi phục từ file**.

## Không nghe được tiếng

Máy cần có giọng đọc tiếng Trung (zh-CN). Trang có hướng dẫn cài cho iPhone, Android và Windows. Chưa cài thì vẫn học được, câu nghe được bỏ qua và không tính sai.

## Thêm khóa mới, ví dụ HSK 2

1. Đặt `hsk2.json` cùng cấu trúc với `hsk1.json` vào thư mục `data/`.
2. Sửa `data/index.json` thành `["hsk1.json", "hsk2.json"]`.
3. Mở **Cài đặt** để chọn khóa. Tiến độ của mỗi khóa được lưu riêng.

## Dành cho người sửa code

- HTML, CSS và JavaScript thuần, không có bước build.
- Chạy kiểm thử: `node --test`
- Phần tính toán không đụng tới giao diện: `js/scoring.js` (chấm điểm), `js/schedule.js` (lịch), `js/review.js` (ôn tập).
- Thêm file vào `js/`, `css/` hoặc `icons/` thì ghi tên vào danh sách `FILES` trong `sw.js`, để trang vẫn chạy khi mất mạng.

Đề luyện do trang tự ghép từ bài học, không phải đề chính thức. Đề mẫu chính thức: https://chinesetest.cn/HSK/1
