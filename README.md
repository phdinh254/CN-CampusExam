<div align="center">

<img src="frontend/public/favicon.svg" width="84" alt="CampusExam logo" />

# CampusExam

**Hệ thống thi trắc nghiệm tập trung tại phòng máy của trường.**

Từ ngân hàng câu hỏi nhập bằng Word, ma trận đề, sinh đề gốc và đề con, đến tổ chức kỳ thi,
theo dõi phòng thi và báo cáo kết quả: tất cả trong một hệ thống, máy chủ giữ đồng hồ chính thức.

![.NET](https://img.shields.io/badge/.NET-10-512BD4?logo=dotnet&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-7-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![SQL Server](https://img.shields.io/badge/SQL%20Server-CC2927?logo=microsoftsqlserver&logoColor=white)

[Chạy nhanh](#chạy-nhanh) · [Cách hoạt động](#cách-hoạt-động) · [Tính năng](#tính-năng) · [Cài đặt](#cài-đặt-chi-tiết) · [Cấu hình](#cấu-hình) · [Kiến trúc](#kiến-trúc) · [Bảo mật](#bảo-mật)

</div>

---

CampusExam là phần mềm thi trắc nghiệm trên máy tính cho hình thức **thi tập trung tại phòng máy**.
Quản trị viên (giáo viên) xây dựng ngân hàng câu hỏi theo **kết quả học tập (KQHT)** và **3 mức độ**,
soạn ma trận đề, sinh đề, tổ chức kỳ thi; thí sinh đăng nhập bằng mã số thí sinh, làm bài trong
phòng thi và xem điểm khi kỳ thi cho phép.

- **Ngân hàng câu hỏi chuẩn hóa.** Mã câu hỏi `[KyHieu][MucDo]-[STT]` (ví dụ `A1-1`, `B3-24`) được
  ràng buộc ngay trong database; câu hỏi nhập từ Word giữ nguyên hình ảnh đúng vị trí.
- **Ma trận đề → đề gốc → đề con.** Sinh đề ưu tiên câu ít được dùng, đề con xáo thứ tự câu và
  phương án, không hai đề con nào trùng thứ tự.
- **Máy chủ là đồng hồ chính thức.** Hết giờ hệ thống tự thu và chấm bài, kể cả khi thí sinh đã
  đóng trình duyệt.
- **Tự lưu từng lựa chọn.** Mất mạng hoặc tải lại trang không mất bài; nộp bài idempotent.
- **Theo dõi phòng thi trực tiếp.** Xem tiến độ từng thí sinh, cộng giờ có ghi nhật ký, thu bài.
- **Báo cáo và xuất Excel.** Thống kê, bảng điểm, chi tiết đúng/sai từng bài cho quản trị viên.

---

## Chạy nhanh

Yêu cầu: **.NET SDK 10**, **Node.js 20+**, **SQL Server** (kèm `sqlcmd`).

```bash
git clone https://github.com/phdinh254/CN-CampusExam.git
cd CN-CampusExam

# 1. Tạo database
sqlcmd -S localhost -E -C -f 65001 -i database/CampusExamDB.sql

# 2. Backend
cd backend
dotnet user-secrets set "ConnectionStrings:CampusExam" "Server=localhost;Database=CampusExam;Integrated Security=True;TrustServerCertificate=True"
dotnet user-secrets set "Auth:SigningKey" "<chuỗi ngẫu nhiên tối thiểu 32 ký tự>"
dotnet run -- bootstrap-admin --ten-dn admin --ho-ten "Quản trị viên"
dotnet run --launch-profile https          # → https://localhost:7000

# 3. Frontend (terminal khác)
cd frontend
npm install
npm run dev                                 # → http://localhost:5173
```

Mở **http://localhost:5173**, đăng nhập bằng tài khoản quản trị vừa tạo.

> `bootstrap-admin` chỉ dùng cho lần khởi tạo đầu tiên: khi hệ thống đã có tài khoản quản trị, lệnh
> sẽ từ chối. Mật khẩu được nhập ẩn hai lần trên console, hoặc lấy từ biến môi trường
> `CAMPUSEXAM_ADMIN_PASSWORD`.

---

## Cách hoạt động

### Quy trình tổ chức một kỳ thi

```mermaid
flowchart LR
  KQ["Kết quả học tập<br/>(A, B, C…)"] --> NH["Ngân hàng câu hỏi<br/>nhập Word / thêm tay"]
  NH --> MT["Ma trận đề<br/>số câu × tỷ lệ mức độ"]
  MT --> DG["Đề gốc<br/>bản sao nội dung + hình"]
  DG --> DC["Đề con 101, 102…<br/>xáo câu + phương án"]
  TS["Thí sinh<br/>nhập Excel"] --> PC
  DC --> PC["Kỳ thi + phân công<br/>gán đề con, số máy"]
  PC --> PT["Phòng thi<br/>làm bài, tự lưu"]
  PT --> CB["Chấm tự động<br/>khi nộp / hết giờ"]
  CB --> BC["Báo cáo<br/>thống kê, xuất Excel"]
```

### Vòng đời kỳ thi

```mermaid
stateDiagram-v2
  [*] --> Nhap: tạo kỳ thi
  Nhap --> DaPhatHanh: phát hành (đã gắn đề, có thí sinh)
  DaPhatHanh --> DangThi: đến giờ bắt đầu (hệ thống tự chuyển)
  DangThi --> DaKetThuc: hết giờ (hệ thống tự chuyển)
  Nhap --> DaHuy: hủy
  DaPhatHanh --> DaHuy: hủy khi chưa ai vào làm bài
  DaKetThuc --> [*]
  DaHuy --> [*]

  Nhap: Nháp (sửa được)
  DaPhatHanh: Đã phát hành
  DangThi: Đang thi
  DaKetThuc: Đã kết thúc
  DaHuy: Đã hủy
```

- **Nháp:** sửa tự do thông tin, đề, giờ thi, thời lượng.
- **Đã phát hành:** không đổi đề, giờ thi, thời lượng; vẫn thêm/bớt được thí sinh chưa vào làm bài.
- **Hủy:** đề gốc được gỡ khỏi kỳ thi để dùng lại cho kỳ thi khác.
- Mỗi đề gốc chỉ dùng cho một kỳ thi; mỗi thí sinh **một lượt** mỗi kỳ thi, thi lại thì tạo kỳ thi mới.

### Thời gian làm bài

Giờ kết thúc là **giờ chung** của kỳ thi, không tính lại theo giờ vào:

```mermaid
sequenceDiagram
  autonumber
  participant A as Thí sinh A
  participant B as Thí sinh B
  participant S as Máy chủ
  Note over S: Bắt đầu 08:00 · 60 phút · cho vào trễ 10 phút
  A->>S: 08:00 vào làm bài (còn 60 phút)
  B->>S: 08:08 vào làm bài (còn 52 phút)
  A->>S: chọn đáp án → lưu ngay
  B->>S: chọn đáp án → lưu ngay
  Note over S: 08:10 đóng cửa vào thi
  S-->>A: 09:00 hết giờ → tự thu + chấm
  S-->>B: 09:00 hết giờ → tự thu + chấm
```

- Thí sinh vào làm bài trong khoảng [giờ bắt đầu, giờ bắt đầu + số phút cho vào trễ].
- Quản trị viên **cộng giờ** cho từng bài đang làm khi có sự cố; hạn nộp riêng = giờ kết thúc
  chung + phút cộng thêm. Mỗi lần cộng giờ ghi nhật ký người thực hiện, số phút và lý do.
- Tác vụ nền quét mỗi 30 giây để thu bài quá hạn và chuyển trạng thái kỳ thi theo giờ; mọi request
  bài làm cũng tự kiểm tra hạn nộp.
- Bài đã nộp hoặc đã thu thì không mở lại.

---

## Tính năng

### Ngân hàng câu hỏi

- **Kết quả học tập (KQHT):** tối đa 26 KQHT, ký hiệu suy ra từ thứ tự (`A` = KQHT 1, `B` = KQHT 2…).
  KQHT ngừng sử dụng không nhận câu hỏi mới; KQHT đã có câu hỏi không xóa được.
- **3 mức độ:** `1` dễ, `2` trung bình, `3` khó.
- **Nhập từ Word (`.docx`)** theo mẫu bảng 6 cột:
  - mỗi ô nội dung được tách thành câu hỏi và 4 phương án A/B/C/D, nhãn gõ tay (`A.`) hoặc đánh số
    tự động của Word đều được; ký hiệu chèn bằng Insert → Symbol (mũi tên Wingdings…) đổi thành ký tự thường;
  - hình ảnh được giữ đúng vị trí trong nội dung hoặc phương án, lưu ra file storage (không nhét
    Base64 vào database);
  - có bước **xem trước**: lỗi chặn (trùng mã, KQHT không tồn tại hoặc đã ngừng, nội dung quá dài)
    phải sửa hết mới xác nhận; hình định dạng trình duyệt không hiển thị được (EMF, WMF, TIFF…) chỉ là
    cảnh báo;
  - không bao giờ ghi đè câu hỏi đang có; tệp tối đa 20 MB, có giới hạn chống zip bomb.
- **Thêm, sửa câu hỏi thủ công**, tùy chọn cố định thứ tự phương án. Câu hỏi đã nằm trong đề thì
  không xóa được, chỉ chuyển sang ngừng sử dụng.

### Ma trận đề và sinh đề

- Mỗi KQHT trong ma trận nhập **số câu** và **tỷ lệ %** dễ/trung bình/khó (tổng 100%). Số câu được quy
  đổi bằng làm tròn bảo toàn tổng, ví dụ 35 câu × 30/50/20 → 11/17/7; sửa tay được sau khi quy đổi.
- Mỗi ô hiện **cần / có sẵn** trong ngân hàng, ô thiếu câu tô đỏ.
- Trạng thái: đang soạn → sử dụng → ngừng sử dụng. Chỉ kích hoạt khi mọi ô đủ câu.
- **Sinh đề gốc** ưu tiên câu ít xuất hiện trong các đề trước nhất, báo số câu trùng với đề cũ.
  Đề gốc lưu bản sao nội dung và hình, nên sửa ngân hàng về sau không ảnh hưởng đề đã sinh.
- **Sinh 1–50 đề con** trong một thao tác: hoán vị thứ tự câu và phương án (trừ câu cố định đáp án),
  không đề con nào trùng thứ tự câu với nhau hoặc với đề gốc. Mã đề con đánh số 101, 102, 103…
- Xem trước đề gốc và từng đề con kèm đáp án đúng.

### Thí sinh và kỳ thi

- **Nhập thí sinh từ Excel (`.xlsx`)**: tất cả hoặc không, mọi lỗi (trùng MSTS, trùng CCCD, sai dữ
  liệu) phải sửa hết mới ghi, trong một transaction.
- Mỗi thí sinh có một tài khoản: **tên đăng nhập = mã số thí sinh**, **mật khẩu mặc định = ngày sinh**
  dạng `ddMMyyyy`. Quản trị viên cấp lại mật khẩu về ngày sinh khi cần.
- **Phân công thi:** chọn thí sinh theo lớp hoặc từng người, ghi số máy kèm phòng (ví dụ `P201-12`);
  đề con được gán **ngẫu nhiên** hoặc **lần lượt cân bằng**. Một kỳ thi là một ca, trải trên nhiều
  phòng máy, không giới hạn số thí sinh.
- **Theo dõi thi:** trạng thái từng thí sinh (chưa vào, đang làm, đã nộp, hệ thống thu), cộng giờ,
  thu bài.

### Phòng thi (cổng thí sinh)

- Thí sinh chỉ thấy kỳ thi đã phát hành mà mình được phân công.
- Đồng hồ đếm ngược theo giờ máy chủ; tự lưu mỗi lựa chọn, đánh dấu câu cần xem lại, báo
  "đã lưu / mất kết nối", khôi phục bài sau khi tải lại trang hoặc mất mạng.
- Kết quả thi và lịch sử thi: thí sinh **chỉ thấy điểm** khi kỳ thi bật hiển thị điểm; không thấy
  chi tiết đúng/sai.

### Kết quả và báo cáo

- Chấm tự động ngay khi nộp bài hoặc khi hệ thống thu bài.
- Thống kê theo kỳ thi, bảng điểm, chi tiết đúng/sai từng câu của từng bài làm (chỉ quản trị viên).
- **Xuất Excel** bảng kết quả.
- Nhật ký hoạt động: đăng nhập, đổi mật khẩu, cộng giờ, thêm/bớt thí sinh sau phát hành…

---

## Cài đặt chi tiết

### 1. Database

Script `database/CampusExamDB.sql` tạo database `CampusExam` cùng toàn bộ bảng, khóa ngoại và
ràng buộc CHECK ở phiên bản mới nhất:

```bash
sqlcmd -S localhost -E -C -f 65001 -i database/CampusExamDB.sql
```

- `-f 65001` để `sqlcmd` đọc script dạng UTF-8 (nội dung tiếng Việt).
- Script dừng nếu database đã có cấu trúc CampusExam, tránh chạy đè lên dữ liệu thật.

**Nâng cấp database đang chạy:** chạy lần lượt các script còn thiếu trong `database/migrations/`
theo thứ tự tên tệp (tiền tố ngày). Mỗi script chạy lại được và hoàn tác toàn bộ nếu có lỗi:

```bash
sqlcmd -S localhost -E -C -f 65001 -i database/migrations/20261118_06_go_cot_cong_bo.sql
```

Ứng dụng **không** tự migrate khi khởi động.

### 2. Backend

```bash
cd backend
dotnet user-secrets set "ConnectionStrings:CampusExam" "<chuỗi kết nối SQL Server>"
dotnet user-secrets set "Auth:SigningKey" "<chuỗi ngẫu nhiên tối thiểu 32 ký tự>"
dotnet run -- bootstrap-admin --ten-dn admin --ho-ten "Quản trị viên"
dotnet run --launch-profile https
```

Backend lắng nghe ở `https://localhost:7000` (và `http://localhost:5000`, tự chuyển sang HTTPS).
Ở môi trường Development, đặc tả OpenAPI có tại `https://localhost:7000/openapi/v1.json`.

Ví dụ chuỗi kết nối dùng tài khoản SQL thay vì Windows Authentication:

```
Server=localhost;Database=CampusExam;User Id=campusexam;Password=<mật khẩu>;TrustServerCertificate=True
```

### 3. Frontend

```bash
cd frontend
cp .env.example .env        # tùy chọn, giá trị mặc định đã chạy được
npm install
npm run dev
```

Khi chạy `npm run dev`, Vite chuyển các request `/api` sang backend (`API_PROXY_TARGET`, mặc định
`https://localhost:7000`) và chấp nhận chứng chỉ dev tự ký của ASP.NET Core.

### 4. Build để triển khai

```bash
# Backend
cd backend
dotnet publish -c Release -o ../publish/api

# Frontend
cd frontend
npm run build               # → frontend/dist
```

Phục vụ `frontend/dist` bằng web server (IIS, nginx…) và chuyển `/api` về backend trên cùng origin.
Vì frontend là SPA, cấu hình web server trả `index.html` cho mọi đường dẫn không phải tệp tĩnh.

---

## Cấu hình

Backend đọc cấu hình theo thứ tự chuẩn của ASP.NET Core: `appsettings.json` →
`appsettings.{Environment}.json` → User Secrets (Development) → biến môi trường
(ví dụ `Auth__SigningKey`, `ConnectionStrings__CampusExam`).

| Khóa | Mặc định | Ý nghĩa |
| --- | --- | --- |
| `ConnectionStrings:CampusExam` | (bắt buộc) | Chuỗi kết nối SQL Server |
| `Auth:SigningKey` | (bắt buộc) | Khóa ký JWT HS256, tối thiểu 32 byte, không commit vào repo |
| `Auth:AccessTokenMinutes` | `15` | Thời hạn access token (phút) |
| `Auth:RefreshTokenHours` | `12` | Thời hạn phiên khi không chọn "ghi nhớ" (giờ) |
| `Auth:RememberMeDays` | `7` | Thời hạn phiên khi chọn "ghi nhớ" (ngày) |
| `Auth:MaxFailedLogins` | `5` | Số lần sai liên tiếp trước khi khóa |
| `Auth:LockoutMinutes` | `15` | Thời gian khóa (phút) |
| `Auth:LoginPermitsPerMinute` | `60` | Số request đăng nhập/đổi mật khẩu mỗi phút cho một IP |
| `Auth:TokenCheckCacheSeconds` | `30` | Cache kiểm tra mã bảo mật của token; `0` để tắt |
| `Auth:AllowedOrigins` | `[]` | Origin được gọi làm mới phiên/đăng xuất (chống CSRF) |
| `Storage:Root` | `App_Data/storage` | Thư mục lưu ảnh câu hỏi và tệp nhập tạm |
| `ReverseProxy:KnownProxies` | `[]` | IP reverse proxy được tin header `X-Forwarded-*` |
| `ReverseProxy:KnownNetworks` | `[]` | Dải mạng (CIDR) của reverse proxy |

Frontend (`frontend/.env`):

| Biến | Mặc định | Ý nghĩa |
| --- | --- | --- |
| `VITE_API_BASE_URL` | `/api` | Đường dẫn API trình duyệt gọi |
| `API_PROXY_TARGET` | `https://localhost:7000` | Địa chỉ backend mà proxy của Vite chuyển tới khi dev |

> **Khi triển khai thật:** trỏ `Storage:Root` tới ổ dữ liệu có sao lưu, khai báo
> `Auth:AllowedOrigins` bằng địa chỉ trang web thật, và nếu chạy sau reverse proxy thì khai báo
> `ReverseProxy:KnownProxies` để rate limit và khóa đăng nhập lấy đúng IP máy thí sinh.

### Chạy sau reverse proxy

Ví dụ nginx phục vụ frontend và chuyển `/api` về backend:

```nginx
server {
    listen 443 ssl;
    server_name thi.truong.edu.vn;
    # ssl_certificate / ssl_certificate_key ...

    root /var/www/campusexam;          # nội dung frontend/dist
    client_max_body_size 25m;          # tệp Word tối đa 20 MB

    location /api/ {
        proxy_pass https://127.0.0.1:7000;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }

    location / {
        try_files $uri /index.html;
    }
}
```

Khi nginx và backend cùng máy, proxy đến từ loopback nên không cần khai báo thêm; nếu khác máy,
thêm IP của nginx vào `ReverseProxy:KnownProxies`.

---

## Vận hành

### Sao lưu

Cần sao lưu **cả hai** phần:

- **Database** `CampusExam` (bản sao lưu SQL Server định kỳ);
- **Thư mục storage** (`Storage:Root`): ảnh câu hỏi và ảnh trong đề gốc chỉ nằm ở đây, database chỉ
  lưu khóa tham chiếu.

```sql
BACKUP DATABASE [CampusExam] TO DISK = N'D:\Backup\CampusExam.bak' WITH INIT, COMPRESSION;
```

### Trước một ca thi

- Kiểm tra kỳ thi đã **phát hành**, đủ thí sinh và đề con.
- Kiểm tra đồng hồ máy chủ chính xác: giờ vào thi, hết giờ và tự thu bài đều theo giờ máy chủ.
- Phòng máy thường dùng chung một IP (NAT): rate limit mặc định 60 request/phút/IP đủ cho đầu giờ
  thi; tăng `Auth:LoginPermitsPerMinute` nếu một phòng có rất nhiều máy đăng nhập cùng lúc.
- Nhắc thí sinh: gặp sự cố thì báo giám thị, không tự tải lại trang liên tục.

---

## Phát triển

```bash
# Backend
cd backend
dotnet run --launch-profile https

# Frontend
cd frontend
npm run dev          # dev server, hot reload, proxy /api
npm run typecheck    # kiểm tra kiểu TypeScript
npm run lint         # Oxlint
npm run build        # build production
```

Quy ước đặt tên: tệp, class và thư mục nghiệp vụ dùng **tiếng Việt không dấu**
(`TrangNganHangCauHoi.tsx`, `EfDichVuLenhKyThi.cs`, `features/ky-thi/`); thư mục kỹ thuật giữ quy
ước chung (`Controllers`, `Infrastructure`, `components`…).

---

## Kiến trúc

```mermaid
flowchart TB
  subgraph FE["Frontend · React 19 + Vite + TypeScript"]
    QT["Cổng quản trị<br/>/quan-tri"]
    TSG["Cổng thí sinh<br/>/thi-sinh"]
    PTH["Phòng thi<br/>/phong-thi"]
  end
  subgraph BE["Backend · ASP.NET Core (.NET 10)"]
    API["Api<br/>Controllers · JWT · rate limit · CLI"]
    APP["Application<br/>lệnh, truy vấn, DTO, interface"]
    DOM["Domain<br/>entity · sinh đề · chính sách mật khẩu"]
    INF["Infrastructure<br/>EF Core · đọc DOCX/XLSX · xuất Excel · storage"]
    BG["Tác vụ nền<br/>thu bài quá hạn (30 giây)"]
  end
  DB[("SQL Server<br/>CampusExam")]
  FS[("File storage<br/>ảnh câu hỏi, tệp nhập tạm")]

  QT -->|"/api"| API
  TSG -->|"/api"| API
  PTH -->|"/api"| API
  API --> APP
  APP --> DOM
  INF --> APP
  BG --> APP
  INF --> DB
  INF --> FS
```

| Tầng | Trách nhiệm |
| --- | --- |
| **frontend** | Ba khu vực theo vai trò: quản trị (`ADMIN`), cổng thí sinh và phòng thi (`THISINH`); mỗi nghiệp vụ một thư mục trong `src/features/` |
| **Api** | Controllers REST dưới `/api`, xác thực JWT + refresh token, rate limit, xử lý lỗi dạng Problem Details, lệnh CLI `bootstrap-admin`, tác vụ thu bài |
| **Application** | Lệnh, truy vấn, mô hình dữ liệu và interface dịch vụ theo từng nghiệp vụ |
| **Domain** | Entity và quy tắc thuần: bộ sinh đề, chính sách mật khẩu |
| **Infrastructure** | EF Core (SQL Server), đọc Word bằng OpenXML, đọc/ghi Excel, lưu tệp cục bộ, băm mật khẩu |
| **database** | Script tạo schema đầy đủ và các migration SQL đánh số theo ngày |

Cấu trúc thư mục:

```
CampusExam/
├── backend/
│   ├── Api/              # Controllers, Authorization, Cli, Common
│   ├── Application/      # theo nghiệp vụ: CauHoi, MaTran, DeThi, KyThi, BaiLam, KetQua…
│   ├── Domain/           # Entities, Rules
│   ├── Infrastructure/   # Persistence, Commands, Queries, Imports, BaoCao, Storage, Security
│   └── Program.cs
├── database/
│   ├── CampusExamDB.sql  # tạo database mới
│   └── migrations/       # nâng cấp database đang chạy
└── frontend/
    └── src/
        ├── app/          # App, định tuyến
        ├── features/     # bao-cao, cong-thi-sinh, de-thi, ky-thi, ma-tran-de,
        │                 # ngan-hang-cau-hoi, phong-thi, quan-tri, thi-sinh, xac-thuc…
        ├── components/   # thành phần dùng chung
        ├── layouts/      # bố cục quản trị, thí sinh, phòng thi
        ├── services/     # gọi API
        └── styles/
```

Tính toàn vẹn dữ liệu được giữ ở cả hai lớp: ứng dụng kiểm tra nghiệp vụ, còn database có khóa
ngoại kép và CHECK để bảo đảm đề con thuộc đúng đề gốc của kỳ thi, câu trả lời thuộc đúng đề con
được giao, mã câu hỏi khớp ký hiệu KQHT và mức độ, kỳ thi đã phát hành phải có đề.

---

## Bảo mật

- **Mật khẩu** được băm bằng `PasswordHasher` của ASP.NET Core, không lưu dạng rõ.
- **Xác thực:** access token JWT ngắn hạn (mặc định 15 phút) và phiên làm mới lưu ở server; đổi
  mật khẩu, khóa tài khoản hoặc cấp lại mật khẩu làm các token cũ mất hiệu lực.
- **Chống dò mật khẩu:** sai 5 lần liên tiếp từ cùng một IP thì khóa cặp tên đăng nhập + IP trong
  15 phút (trả `423`); thêm rate limit theo IP cho đăng nhập và đổi mật khẩu.
- **Chống CSRF** cho làm mới phiên và đăng xuất bằng danh sách `Auth:AllowedOrigins`.
- **Phân quyền theo vai trò** `ADMIN` / `THISINH` ở cả API lẫn định tuyến frontend; thí sinh chỉ truy
  cập được kỳ thi và bài làm của chính mình, không nhận đáp án đúng hay đường dẫn vật lý của tệp.
- **Tệp tải lên:** giới hạn kích thước, kiểm tra nội dung nén của DOCX để chống zip bomb.
- **Nhật ký hoạt động** ghi đăng nhập, đổi mật khẩu (kèm IP) và các thao tác nhạy cảm trong kỳ thi.
- Không commit `Auth:SigningKey` hay chuỗi kết nối: dùng User Secrets khi phát triển và biến môi
  trường khi triển khai.

---

## Phạm vi

- Chỉ hỗ trợ thi **tập trung tại phòng máy của trường**; "Thi trực tuyến" trong cổng thí sinh nghĩa
  là làm bài trên hệ thống, không phải thi từ xa.
- Không có chức năng gán phòng thi: phòng được ghi vào số máy (ví dụ `P201-12`).
- Không có chính sách phúc khảo trong phần mềm.
- Câu hỏi chỉ nhập từ `.docx`; tệp `.doc` cần chuyển sang `.docx` trước.
