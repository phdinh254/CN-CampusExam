# Dữ liệu mẫu

Các tệp dùng để nhập thử vào CampusExam qua giao diện quản trị.

## Danh mục KQHT

Hệ thống chưa có chức năng nhập KQHT từ tệp, nên tạo tay trong **Quản trị → Ngân hàng câu hỏi → Danh mục KQHT → Thêm KQHT**. Ký hiệu phải khớp với thứ tự: thứ tự 1 là A, 2 là B, …

| Thứ tự | Ký hiệu | Tên KQHT | Mô tả |
|---|---|---|---|
| 2 | B | Cơ sở dữ liệu | Mô hình quan hệ, SQL, chuẩn hóa, giao tác |
| 3 | C | Lập trình hướng đối tượng | Lớp, đối tượng, đóng gói, kế thừa, đa hình, nguyên lý SOLID và mẫu thiết kế cơ bản |
| 4 | D | Mạng máy tính | Mô hình OSI/TCP-IP, địa chỉ IP, chia mạng con, TCP/UDP và các giao thức ứng dụng |

KQHT thứ 1 (ký hiệu A) dành cho môn có sẵn trong hệ thống. Nếu cơ sở dữ liệu còn trống, hãy tạo một KQHT ký hiệu A bất kỳ trước, vì ký hiệu phải đi theo đúng thứ tự.

## Các tệp

| Tệp | Nhập ở đâu | Nội dung |
|---|---|---|
| `cau-hoi-B-co-so-du-lieu.docx` | Ngân hàng câu hỏi → Danh sách câu hỏi → Nhập từ Word | 30 câu, mã `B1-1` đến `B3-10` |
| `cau-hoi-C-lap-trinh-huong-doi-tuong.docx` | như trên | 30 câu, mã `C1-1` đến `C3-10` |
| `cau-hoi-D-mang-may-tinh.docx` | như trên | 30 câu, mã `D1-1` đến `D3-10` |
| `danh-sach-thi-sinh-mau.xlsx` | Quản lý và báo cáo → Thí sinh → Nhập từ Excel | 30 thí sinh, hai lớp DA23TTA và DA23TTB |

Mỗi tệp câu hỏi có đủ 10 câu cho mỗi mức độ: Dễ, Trung bình, Khó.

## Thứ tự nhập

1. Tạo các KQHT theo bảng trên.
2. Nhập từng tệp câu hỏi. Câu hỏi chỉ nhập được khi đã có KQHT có ký hiệu trùng với chữ cái đầu của mã câu hỏi.
3. Nhập danh sách thí sinh.

## Định dạng

**Câu hỏi (Word):** một bảng 6 cột `STT | Mã câu hỏi | Nội dung câu hỏi | Đáp án đúng | Câu dẫn | Ghi chú`.

- **Mã câu hỏi** có dạng `[Ký hiệu KQHT][Mức độ]-[Số thứ tự]`, ví dụ `C2-7`. Mức độ: `1` Dễ, `2` Trung bình, `3` Khó.
- **Ô nội dung:** đoạn đầu là câu hỏi, sau đó mỗi phương án `A.`, `B.`, `C.`, `D.` nằm trên một đoạn riêng. Nhãn có thể gõ tay hoặc dùng đánh số tự động dạng chữ cái của Word.
- **Đáp án đúng** là một trong `A`, `B`, `C`, `D`.
- **Cột Câu dẫn** để trống.

**Thí sinh (Excel):**

- **Cột bắt buộc:** Mã số thí sinh (hoặc Số báo danh), Họ và tên, Ngày sinh (`dd/MM/yyyy` hoặc ô ngày của Excel).
- **Cột tuỳ chọn** theo tệp danh sách của nhà trường: Thư điện tử, Địa chỉ, Trường, Khoa, Bộ môn, Ngành, Phòng thi, Ca; thêm Giới tính, Lớp, Nơi sinh, CCCD.
- Phòng thi và Ca chỉ lưu vào hồ sơ thí sinh, không tự phân công vào kỳ thi.
- **Định dạng ô:** để dạng văn bản để Excel không làm mất số 0 ở đầu.
- **Tài khoản sau khi nhập:** tên đăng nhập là mã số thí sinh, mật khẩu mặc định là ngày sinh dạng `ddMMyyyy`. Ví dụ thí sinh `110123901` sinh ngày 01/01/2005 có mật khẩu `01012005`.

Toàn bộ họ tên, mã số và số CCCD trong các tệp đều là dữ liệu giả, chỉ dùng để thử.
