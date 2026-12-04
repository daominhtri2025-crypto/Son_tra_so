# Hướng dẫn chạy và kiểm tra Sơn Trà Số trên máy Windows

Áp dụng cho mã nguồn **tính đến hết PR #6** (Giai đoạn 0 và Giai đoạn 1) cùng PR #7 (hướng dẫn này, công cụ dữ liệu thử) và **bản vá hoàn thiện Đợt 1** (nhánh `claude/va-loi-dot-1`: màu và phông chữ mới, số điện thoại để tự bấm, 8 miền M0–M7, tự cập nhật sau khi duyệt) và **bản vá lần 2** (nhánh `claude/va-loi-dot-2`: bỏ giọng đọc máy, ghi âm / tải tệp âm thanh, cả bài trên một trang, hình minh họa từng bước) và **bản vá lần 3** (nhánh `claude/va-loi-dot-3`: ảnh chụp màn hình trong kho, ảnh căn giữa, trình soạn từng bước trong hộp Thêm / Sửa bài, nút Phê duyệt & Đăng bài) và **trợ lý hỏi đáp** (nhánh `claude/tro-ly-chat`: nút "Hỏi trợ lý Sơn Trà Số", cảnh báo lừa đảo, chuyển Nhờ gọi lại). Thư mục làm việc: `D:\CLAUDE COWORD\Son_tra_so`.

Mọi lệnh dưới đây viết cho **PowerShell** (mở bằng: bấm chuột phải vào thư mục → *Open in Terminal*, hoặc gõ `powershell` vào thanh địa chỉ của File Explorer). Các lệnh và kết quả mong đợi đã được chạy thử thật trên bản mã này (xem mục 9 để biết cái gì đã và chưa kiểm chứng).

**Tóm tắt 10 bước (lần đầu):**

```powershell
cd "D:\CLAUDE COWORD\Son_tra_so"
git fetch origin
git checkout claude/tro-ly-chat               # hoặc nhánh chính nếu đã merge, xem mục 1
git pull
npm install
copy api\.env.example api\.env               # rồi sửa theo mục 2
php api\bin\create_database.php
php api\bin\migrate.php
php api\bin\seed.php
php api\bin\seed_phase1.php
npm run build
```

---

## 0. Cần có sẵn

| Phần mềm | Yêu cầu | Kiểm tra bằng lệnh |
|---|---|---|
| PHP | 8.1 trở lên (đã thử với 8.5.8), bật `pdo_mysql`, `mbstring`, `curl`, `fileinfo`, `dom` | `php -v` và `php -m \| findstr /i "pdo_mysql mbstring curl fileinfo dom"` |
| Node.js + npm | bản hiện hành (đã thử với Node 26, npm đi kèm) | `node -v` và `npm -v` |
| XAMPP | chỉ cần **MySQL (MariaDB)**; không cần Apache | mở *XAMPP Control Panel* |
| Git | bản hiện hành | `git --version` |
| Trình duyệt | Edge hoặc Chrome | |

Nếu `php -m` thiếu `pdo_mysql`: chạy `php --ini` để biết tệp `php.ini` đang dùng, mở tệp đó, bỏ dấu `;` ở đầu dòng `extension=pdo_mysql`, rồi mở lại PowerShell.

> Ứng dụng chạy bằng **PHP dùng dòng lệnh của máy anh** (máy chủ tích hợp `php -S`), không cần đặt vào `htdocs` của XAMPP. XAMPP chỉ để cấp MySQL.

---

## 1. Đồng bộ mã nguồn

```powershell
cd "D:\CLAUDE COWORD\Son_tra_so"
git status
git fetch origin
```

`git status` phải báo `nothing to commit, working tree clean` (các tệp `api\.env`, `dist\`, `node_modules\`, `uploads\`, `release\` được Git bỏ qua nên không tính). Nếu có thay đổi lạ, **dừng lại** và gửi ảnh chụp màn hình cho em, đừng gõ lệnh xóa.

**Trường hợp A: anh đã merge PR #2 → #7 vào nhánh chính** (tên nhánh chính của kho là `claude/son-tra-so-code-analysis-xzgo0g`):

```powershell
git checkout claude/son-tra-so-code-analysis-xzgo0g
git pull origin claude/son-tra-so-code-analysis-xzgo0g
```

**Trường hợp B: chưa merge hết, muốn thử trước.** Nhánh `claude/huong-dan-chay-local` (PR #7) chứa **toàn bộ** thay đổi của PR #2 đến PR #6 cộng hướng dẫn này và công cụ dữ liệu thử:

```powershell
git checkout claude/tro-ly-chat
git pull origin claude/tro-ly-chat
```

(Chỉ muốn thử đúng PR #6, không có hướng dẫn và dữ liệu thử: `git checkout claude/giai-doan-1-hoan-thien`.)

**Kiểm tra đã kéo đúng:**

```powershell
git log --oneline -3
dir api\database\migrations
```

Phải thấy 9 tệp migration `0001_baseline.sql` … `0009_tro_ly_chat.sql`. Ở Trường hợp B phải có thêm `api\bin\seed_demo.php`.

> Lưu ý: nhánh chính từng bị ghi đè lịch sử một lần vào sáng 03/12/2026 (xóa thư mục `docs/`). Nếu `git pull` báo `diverged` hoặc xung đột, **đừng** dùng `git reset --hard` hay `git push --force`; gửi nguyên văn thông báo cho em xử lý.

Cài thư viện giao diện (mỗi lần `package.json` đổi thì chạy lại):

```powershell
npm install
```

---

## 2. Tệp cấu hình môi trường

Kho **không còn** chứa `api/.env` (PR #2 đã gỡ). Tệp cấu hình thật chỉ nằm trên máy anh và bị Git bỏ qua.

> **Cảnh báo:** tệp `api\.env` hiện có trong thư mục của anh có thể là **bản cũ lấy từ lịch sử Git**, trỏ tới tên CSDL của hosting (`qiogdglehosting_…`). Đừng dùng nó để chạy local. Sao lưu rồi thay bằng tệp mẫu:

```powershell
if (Test-Path api\.env) { copy api\.env api\.env.cu }
copy api\.env.example api\.env
notepad api\.env
```

Các dòng cần xem trong `api\.env` (giá trị mặc định của tệp mẫu đã đúng với XAMPP):

| Biến | Giá trị cho máy local | Ghi chú |
|---|---|---|
| `APP_URL` | `http://localhost:8080` | sửa từ `3000` trong tệp mẫu cho khớp cổng ở mục 4 |
| `DB_HOST` | `127.0.0.1` | |
| `DB_PORT` | `3306` | cổng MySQL của XAMPP; **không** dùng 1433 (SQL Server) |
| `DB_NAME` | `sontra_so` | |
| `DB_USER` | `root` | |
| `DB_PASS` | (để trống) | mật khẩu root mặc định của XAMPP là rỗng; nếu anh đã đặt mật khẩu thì điền vào |
| `PWNED_CHECK_ENABLED` | `true` | kiểm tra mật khẩu bị rò rỉ qua internet; mất mạng thì tự bỏ qua (có in dòng `[SonTra] Không kiểm tra được mật khẩu…`, vô hại). Muốn yên lặng: đặt `false` |
| `JOBS_TOKEN` | để trống | chỉ cần nếu muốn thử `POST /api/jobs/run` (mục 6.G) |

Các biến `SMTP_*`, `GOOGLE_CLIENT_ID`, `NEWS_*` để trống: đăng nhập Google, gửi thư khôi phục mật khẩu và đồng bộ tin sẽ không hoạt động, **không ảnh hưởng** các luồng kiểm tra bên dưới.

**Cấu hình giao diện (không bắt buộc):** muốn "Số hỗ trợ" mặc định là số của tổ hỗ trợ thay vì tổng đài (0236) 1022, tạo tệp `.env` ở **thư mục gốc** (không phải `api\.env`):

```powershell
Set-Content .env "VITE_SUPPORT_PHONE=0905123456"
```

rồi chạy lại `npm run build`. (Số do Quản trị đặt trong ứng dụng sẽ được ưu tiên hơn số này.)

**Bật MySQL của XAMPP:** mở *XAMPP Control Panel*, bấm **Start** ở dòng **MySQL** (chữ chuyển nền xanh). Nếu cổng 3306 bị chiếm, XAMPP báo lỗi; khi đó đổi cổng MySQL trong XAMPP rồi sửa `DB_PORT`.

Kiểm tra tổng quát:

```powershell
php api\bin\doctor.php
```

Chưa tạo CSDL thì sẽ báo lỗi ở mục kết nối hoặc migration, bình thường; làm tiếp mục 3 rồi chạy lại.

---

## 3. Tạo CSDL, chạy migration, nạp dữ liệu Đợt 1

```powershell
php api\bin\create_database.php
php api\bin\migrate.php
php api\bin\seed.php
php api\bin\seed_phase1.php
```

Kết quả mong đợi (lần đầu):

```
Đã có CSDL 'sontra_so' (utf8mb4). Tiếp theo: php api/bin/migrate.php
Đã áp dụng 9 migration:
  - 0001_baseline
  - 0002_the_hoc_vien_va_quyen_rieng_tu
  - 0003_bien_tap_ho_tro_lop_hoc
  - 0004_khung_nang_luc_thi_diem
  - 0005_danh_sach_anh_can_chup
  - 0006_ghi_am_tung_buoc
  - 0007_admin_duyet_truc_tiep
  - 0008_bo_anh_kho
  - 0009_tro_ly_chat
Đã thêm 9 bài học mới (tổng 9 trong tệp seed).
Đã thêm 24 bài nháp (chưa được cơ quan chuyên môn duyệt), bổ sung hướng dẫn chụp ảnh cho 0 bước, gán miền cho 9 bài cũ, gói An toàn số tối thiểu có 8 bài.
```

Các lệnh này **chạy lại an toàn** (không nhân đôi, không ghi đè). `php api\bin\migrate.php --status` liệt kê migration nào đã/chưa áp dụng. Sau mỗi lần `git pull` có thêm tệp migration, chạy lại `migrate.php`.

Sau bước này CSDL có (đã đếm trên CSDL thật):

* **33 bài**: 9 bài cũ đã đăng + **24 bài Đợt 1 ở trạng thái NHÁP** (số 9 đến 32), trong đó có **3 bài y tế** (số 30, 31, 32, thẻ "y tế" → Trạm y tế phường duyệt) và 4 bài khóa nòng cốt cho tình nguyện viên (26–29). Người học **chưa thấy** 24 bài nháp cho tới khi qua thẩm định và đăng (xem 6.D).
* **Khung 8 miền M0–M7**, 4 mức 0–3, gói bắt buộc **"An toàn số tối thiểu"** (8 bài M5).
* Mỗi bài có **bản dễ** (`easy`) và **bản đầy đủ** (`full`), ghi chú iPhone; **67 bước bản dễ** có mô tả ảnh Android cần chụp (đếm lại ở "Danh sách ảnh cần chụp", mục 6.C).
* Quy tắc thẩm định: nhóm bài 1–3 → Ban chỉ đạo phường; nhóm 4 → Ngân hàng; nhóm 5 → Công an phường; bài thẻ "y tế" → Trạm y tế phường.

### 3.1. Tài khoản Quản trị đầu tiên

Kho **không có tài khoản mẫu cố định** (không có mật khẩu mặc định). Tạo Quản trị viên (mật khẩu từ 10 ký tự, tự chọn):

```powershell
$env:SONTRA_ADMIN_PASSWORD = "DatMatKhauCuaAnhO-Day-2026"
php api\bin\create_admin.php admin@sontra.local "Quản trị Thử"
Remove-Item Env:SONTRA_ADMIN_PASSWORD
```

Kết quả: `Đã tạo tài khoản Quản trị viên admin@sontra.local.` (chạy lại với cùng email là đặt lại mật khẩu).

### 3.2. Dữ liệu thử (tình nguyện viên, 4 người thẩm định, 3 tổ thí điểm, 15 học viên)

Để khỏi tạo tay, có lệnh nạp dữ liệu thử **chỉ chạy khi `APP_URL` là localhost** và có cờ `--yes`:

```powershell
php api\bin\seed_demo.php --yes
```

Lệnh này cũng nạp 24 bài Đợt 1 ở trạng thái nháp nếu chưa có, và in dòng `BÀI HỌC: 9 bài đang hiện cho người học, 24 bài nháp / chờ thẩm định.` Lệnh in ra **một lần** (hãy chép lại ngay) bảng tài khoản và 3 học viên thử, dạng:

```
TÀI KHOẢN:
  Tình nguyện viên (tổ thí điểm 1)   tnv.thu@sontra.local          Thu-xxxxxxxxxxxx-Aa1
  Người thẩm định: Ban chỉ đạo phường tham-dinh-ward@sontra.local  Thu-xxxxxxxxxxxx-Aa1
  Người thẩm định: Công an phường    tham-dinh-police@sontra.local Thu-xxxxxxxxxxxx-Aa1
  Người thẩm định: Ngân hàng         tham-dinh-bank@sontra.local   Thu-xxxxxxxxxxxx-Aa1
  Người thẩm định: Trạm y tế phường  tham-dinh-health@sontra.local Thu-xxxxxxxxxxxx-Aa1
HỌC VIÊN THỬ: Học viên thử 1-1  0905 000 001  PIN xxxxxx   http://localhost:8080/dang-nhap#t=…
```

Mật khẩu và PIN **sinh ngẫu nhiên mỗi lần**, nên bảng trên chỉ là mẫu. Muốn lưu lại: `php api\bin\seed_demo.php --yes | Out-File -Encoding utf8 tai-khoan-thu.txt` (nhớ xóa tệp sau khi dùng; tệp này không được đưa lên Git). Lệnh tạo: 1 tình nguyện viên giao cho **Tổ thí điểm 1**, 4 người thẩm định (mỗi cơ quan một người), **3 tổ thí điểm** (6, 2 và 7 người, `Tổ thí điểm 1/2/3`), 15 học viên (4 người cao tuổi ở tổ 1, 3 người ưu tiên ở tổ 3) kèm **phiếu trước–sau** để bảng chỉ số có số liệu. Chạy lần hai sẽ báo "Đã có dữ liệu thử" và không tạo thêm. Muốn làm lại từ đầu: xóa CSDL trong phpMyAdmin (`http://localhost/phpmyadmin` khi Apache của XAMPP bật) hoặc dùng tên `DB_NAME` khác rồi làm lại mục 3.

Kiểm tra lại toàn bộ:

```powershell
php api\bin\doctor.php
```

Dòng cuối phải là `Môi trường sẵn sàng.` (gồm: đủ migration, có bài học, có Quản trị viên).

---

## 4. Build giao diện và khởi động máy chủ

```powershell
npm run build
php -d upload_max_filesize=12M -d post_max_size=13M -S 127.0.0.1:8080 -t dist scripts/php-dev-router.php
```

* Lệnh đầu kiểm tra kiểu TypeScript rồi build ra thư mục `dist\`. Kết quả mong đợi: dòng cuối `✓ built in …ms`, tệp `index-….js` khoảng 375 kB (108 kB sau gzip).
* Lệnh thứ hai chạy máy chủ **trong cửa sổ đó**, để nguyên cửa sổ; **Ctrl + C** để dừng. Nó phục vụ cả giao diện (`dist\`) và API (`/api/...`) trên cùng cổng.
* Mở trình duyệt: **http://localhost:8080**
* Hai tùy chọn `-d …` nâng giới hạn tải tệp của PHP (mặc định chỉ 2 MB) để gắn được tệp âm thanh tới 10 MB. Bỏ chúng đi thì tệp lớn hơn 2 MB bị từ chối.

Dùng cổng khác: đổi `8080` trong lệnh và trong `APP_URL`. (`APP_URL` chỉ cần cho `seed_demo.php` và địa chỉ in trên thẻ QR; kiểm tra "Origin" của API cũng chấp nhận địa chỉ đang truy cập.)

**Không dùng `npm run dev`** để thử đầy đủ: máy chủ phát triển Vite (cổng 3000) trong kho **không có proxy tới API**, nên đăng nhập và mọi chức năng cần API sẽ lỗi. Luôn dùng `npm run build` + `php -S` như trên. Sau mỗi lần `git pull` hoặc sửa mã giao diện: chạy lại `npm run build` (không cần tắt máy chủ PHP) rồi tải lại trang bằng **Ctrl + F5**.

**Mỗi lần mở lại máy:** bật MySQL trong XAMPP, mở PowerShell, `cd "D:\CLAUDE COWORD\Son_tra_so"`, chạy lệnh `php -d upload_max_filesize=12M -d post_max_size=13M -S …` như trên. (Trong Git Bash có sẵn `bash scripts/start-local.sh`: tự chạy `doctor.php` rồi mới khởi động.)

Ảnh tải lên được lưu ở `D:\CLAUDE COWORD\Son_tra_so\uploads\media\` (Git bỏ qua thư mục này).

---

## 5. Chạy bộ kiểm thử tự động

> **Bộ kiểm thử XÓA SẠCH dữ liệu của CSDL nó chạy.** Vì vậy nó **từ chối chạy** nếu tên CSDL không kết thúc bằng `_test`. Luôn chạy trên CSDL riêng `sontra_test`, không phải `sontra_so`.

```powershell
$env:DB_NAME = "sontra_test"
php api\bin\create_database.php
npm run api:test
Remove-Item Env:DB_NAME
```

(Biến môi trường `DB_NAME` được ưu tiên hơn giá trị trong `api\.env`, nên không cần sửa tệp.) Kết quả mong đợi, dòng cuối cùng:

```
TẤT CẢ ĐẠT: 433 đạt, 0 lỗi.
```

Con số "433" sẽ tăng khi có thêm kiểm thử; điều quan trọng là `0 lỗi`. Chạy mất khoảng 1–2 phút (tạo nhiều tài khoản nên chậm một chút là bình thường). Nếu một dòng bắt đầu bằng `✗` thì kiểm thử đó lỗi: gửi nguyên dòng cho em.

Kiểm tra kiểu và build giao diện:

```powershell
npm run typecheck
npm run build
```

Cả hai không được in lỗi. (`npm test` chạy typecheck rồi API test, nhưng bắt buộc có `DB_NAME` kết thúc `_test` như trên.)

---

## 6. Checklist kiểm tra thủ công

Chuẩn bị: máy chủ đang chạy (mục 4), đã nạp dữ liệu thử (mục 3.2), trình duyệt ở **http://localhost:8080**. Đăng nhập bằng nút **Đăng nhập** trên đầu trang; ở cửa sổ đăng nhập, **tab nào cũng được** (Học viên / Tình nguyện viên / Quản trị viên): hệ thống xác định vai trò theo tài khoản. Tab "Học viên" có thêm đăng ký bằng email; người thẩm định và tình nguyện viên dùng tab "Tình nguyện viên".

Mẹo: bấm **F12** → biểu tượng điện thoại (*Toggle device toolbar*) để xem trên màn hình 360 px.

### A. Người dân, không cần đăng nhập

- [ ] **A1. Trang chủ.** Đầu trang có hai nút cỡ chữ **Chữ to** / **Chữ rất to**, tên trang cùng nút **Đăng nhập** (hoặc cụm tài khoản) và menu chữ kèm biểu tượng không viền: **Trang chủ**, **Bài học**, **Học từng bước**, **Tin tức**, **Tôi vừa bị lừa**, **Nhờ gọi lại**. Thanh cố định ở đáy màn hình có **Số hỗ trợ: (0236) 1022 hoặc *1022**, nút **Sao chép số** (không có liên kết gọi) và nút **Hỏi trợ lý Sơn Trà Số**.
- [ ] **A2. "Tôi là ai".** Khung "Bác/anh/chị là ai?" → bấm **Tôi là người cao tuổi**: hiện "Gợi ý cho: người cao tuổi" cùng tối đa 3 bài gợi ý và nút **Học theo từng bước (Chế độ dễ dùng)**. Nút **Chọn lại** đổi nhóm. Sau khi tải lại trang (F5) lựa chọn vẫn còn.
- [ ] **A3. Cỡ chữ.** Đầu trang chỉ có hai nút **Chữ to** (115%, mặc định) và **Chữ rất to** (132%). Bấm **Chữ rất to**: **toàn bộ** chữ trên trang to lên; trang **không cuộn ngang** ở 360 px. Bấm **Chữ to** để về mặc định. Lựa chọn được nhớ sau F5; máy từng lưu mức 100% cũ tự chuyển sang Chữ to. Nhóm "Tôi nhìn kém" tự chuyển Chữ rất to.
- [ ] **A4. Học không đăng nhập.** Chọn một bài (chỉ thấy 9 bài cũ lúc đầu), đọc, trả lời câu trắc nghiệm: có chấm đúng/sai, dòng "Đang học không cần tài khoản…". **F5**: tiến độ còn nguyên. Khung "An toàn số tối thiểu" cho biết phần còn lại **đang chờ thẩm định** (chưa mở).
- [ ] **A5. Chế độ dễ dùng.** Bấm **Học từng bước** (hoặc vào `http://localhost:8080/de`): bài xếp dạng thẻ theo **miền năng lực** (M0, M1…), mỗi thẻ có mô tả ngắn và nhãn **Chưa học / Đang học / Đã học** → chọn bài (ví dụ `/de/bai/0`): **cả bài nằm trên một trang cuộn**: Mục tiêu, Lưu ý an toàn (nếu có), các thẻ **Bước 1, Bước 2…**, Bác tự làm thử, Câu hỏi thực hành, nút **Đã hiểu, hoàn thành bài học**; khung cố định cuối màn hình **Nhờ giúp: bấm (0236) 1022** kèm **Sao chép số** và **Nhờ gọi lại**. Bài chưa có tệp ghi âm thì **không có nút nghe nào** và không còn thông báo về giọng đọc của máy.
- [ ] **A5b. Hình của bước.** Các bước nằm trong **một khối liền**, ngăn nhau bằng đường kẻ mảnh; hình **căn giữa**, không còn nút phóng to. Chỉ hiện **ảnh thật**: một số bước có ảnh chụp màn hình kèm dòng ghi nguồn (ví dụ bài #3 bước 1), các bước còn lại **chỉ có chữ**, không có sơ đồ hay khung trống. Ảnh do biên tập viên tải lên hiện ở đúng bước và được ưu tiên hơn ảnh trong kho. Nguồn, giấy phép và danh sách bước cần chụp: `docs\NGUON_ANH.md`.
- [ ] **A5c. Video.** Bài không có video hiện khung "Video thực hành đang được update". Bài có liên kết YouTube đã gỡ hoặc không tồn tại thì **không dựng khung video** (cần có internet để hỏi YouTube).
- [ ] **A5d. Xóa ảnh.** Quản trị → **Sửa bài** → ở bước có ảnh bấm **Xóa ảnh** (dùng được cho cả ảnh tải nhầm và ảnh trong kho; ảnh kho đã bỏ có nút **Hiện lại**) → **Lưu** → **Phê duyệt & Đăng bài**. Ở tab **Ảnh và ghi âm**, Quản trị cũng có nút **Xóa ảnh**; tình nguyện viên không có.
- [ ] **A5e. Chọn bài theo miền.** Mở `/de`: miền xếp **M0 → M7** (miền chưa có bài thì chưa hiện), trong miền đi từ cơ bản đến nâng cao. Gõ **zalo**, **QR**, **1022** hoặc **mat khau** vào ô tìm; bấm nút miền, nút **Chưa học / Đã học**; bấm tiêu đề miền để thu gọn (tải lại trang vẫn nhớ). Trang thường lọc theo cùng các miền, không còn "Nhóm N".
- [ ] **A6. Trang "Tôi vừa bị lừa" khi mất mạng.** Mở `http://localhost:8080/khan-cap` **khi còn mạng**, tải lại một lần (để Service Worker lưu trang). Bấm **F12 → Network → chọn "Offline"** (hoặc *Application → Service Workers → Offline*), bấm **F5**: trang vẫn mở, có thẻ số **113**, **(0236) 1022 / *1022** (tự bấm trên điện thoại), nút **Nhờ tình nguyện viên gọi lại** và ô "Số tổng đài ngân hàng của tôi" (lưu trên máy). *Chỉ hoạt động với bản đã `npm run build`, không phải `npm run dev`.* Sau khi thử, bỏ chọn Offline.
- [ ] **A7. Nhờ gọi lại.** Bấm **Nhờ gọi lại** (`/nho-goi-lai`) → điền họ tên, số điện thoại (ví dụ `0905 111 222`), nội dung, tick đồng ý → **Gửi yêu cầu** → "Đã nhận yêu cầu". (Xem yêu cầu này ở mục 6.C, bước C7.)
- [ ] **A8. Quyền riêng tư.** `/quyen-rieng-tu`: chính sách bằng lời dễ hiểu; khách chỉ thấy nút Đăng nhập.
- [ ] **A9. Trợ lý hỏi đáp.** Cần đã chạy `php api\bin\migrate.php` và `npm run build`. Ở trang chủ bấm nút **Hỏi trợ lý Sơn Trà Số** trên thanh đáy, bên phải (điện thoại: **Hỏi trợ lý**; ở `/de` nút nằm trong khung **Nhờ giúp**).
  - Bấm câu hỏi nhanh **Cách quét mã QR an toàn**: có vài bước ngắn và nút **Mở bài: …** dẫn đúng bài.
  - Gõ `Tôi bị lừa chuyển tiền, mã OTP 123456`: số bị che thành **[số đã che]**, câu trả lời là **CẢNH BÁO** màu đỏ, có nút **Mở trang "Tôi vừa bị lừa"**, số **(0236) 1022 / *1022** để tự bấm kèm **Sao chép số**.
  - Gõ `Cài VNeID thế nào`: tóm tắt bài đang đăng (mục tiêu, các bước, lưu ý an toàn) và nút mở bài. Nếu bài chưa đăng, trợ lý nói trang chưa có bài và mời **Nhờ người gọi lại**.
  - Thử cách nói đời thường, có dấu hay không dấu: `chữ nhỏ quá`, `quét QR ở chợ`, `đóng tiền điện nước`, `gọi tổng đài`, `bị gọi điện dọa công an` (cảnh báo, có **1022** và **113**), `lộ mã OTP` (khẩn cấp).
  - `xem tin phường` → tin mới nhất, chạm vào để đọc; `lịch công tác tuần này` → nút **Mở Lịch công tác**; `số điện thoại công an phường` → nút **Mở Danh bạ**; `học cái gì trước` → 8 miền M0–M7 kèm số bài đang đăng.
  - Gõ câu ngoài phạm vi, ví dụ `Trồng lan rừng ra hoa` → có câu hỏi gợi ý và **Nhờ người gọi lại** (trang Nhờ gọi lại điền sẵn nội dung câu hỏi).
  - Đồng bộ dữ liệu: ẩn một bài hoặc một tin ở trang quản trị rồi hỏi lại, trợ lý không còn nhắc tới. Bài sửa chỉ đổi câu trả lời sau khi được duyệt và đăng.
  - Quản trị → tab **Hỗ trợ & Lớp học** → khối **Người dân hỏi trợ lý (30 ngày)**: có số lượt theo chủ đề và câu chưa trả lời được.
  - Thêm hoặc sửa cách nói đời thường, chủ đề, lời cảnh báo tại `api\knowledge\chat_topics.php` (không cần build lại). Nội dung trả lời lấy từ dữ liệu website; bài mới được tìm theo tên và nội dung, không cần khai.

- [ ] **A10. Giao diện mới và hiệu ứng.** Cần đã `npm run build`, rồi tải lại bằng **Ctrl+F5**.
  - Trang chủ có lời chào, các thẻ lộ trình theo miền kèm tiến độ; rê chuột thì thẻ nhấc nhẹ.
  - Mở một bài: bấm **Đánh dấu đã làm** ở từng bước (chỉ nhớ trên màn hình đang mở); bấm **Đã hiểu, hoàn thành bài học** thì hiện lời khen và nút **Học bài kế tiếp**.
  - `/khan-cap`: đánh dấu các bước đã làm (không gửi trình báo cho ai); bấm **Sao chép số** thì có thông báo ghi đúng số vừa chép.
  - Đăng nhập: nút hình con mắt xem lại mật khẩu đang gõ. Quản trị: số ở thẻ thống kê đếm lên một lần; **Xóa mềm** và xóa bước đã có nội dung đều hỏi lại.
  - Windows → *Settings → Ease of Access → Display → Show animations* = **Off**, tải lại trang: không còn chuyển động.

- [ ] **A11. Chỉnh theo nhận xét.** Nút **Hỏi trợ lý** nằm trong dải riêng sát đáy, không đè chữ; bài chưa có video chỉ có một dòng ghi chú; đóng hộp thêm/sửa bài khi đã gõ thì hỏi lại; bấm lưu thì nút khóa và ghi "Đang lưu…".
- [ ] **A12. Phê duyệt hàng loạt bài chưa đăng.** Xem trước (không đổi gì): `php api/bin/approve_pending.php --admin=admin@sontra.local`. Phê duyệt và đăng: thêm `--yes` (sao lưu CSDL trước). Phần cơ quan chưa tự xác nhận được ghi **"Admin duyệt, chưa có xác nhận của cơ quan chuyên môn"** trong yêu cầu thẩm định và nhật ký. Bài khóa nòng cốt (#26–#29) chỉ tình nguyện viên, người thẩm định và Quản trị thấy.
- [ ] **A13. Trang chủ.** Thứ tự: 3 ảnh Sơn Trà (tự chuyển mỗi 2,5 giây, chỉ có chấm chỉ báo; dừng khi rê chuột, dừng hẳn khi bấm một chấm, khi Windows tắt hiệu ứng thì ảnh vẫn đổi, chỉ không mờ dần) → 4 lối tắt → **Tiến độ và lộ trình học** đủ M0–M7 (M6 ghi "Chưa có bài") → lối vào **Vào bài học** / **Học từng bước** → 3 **Tin nổi bật** → nhờ gọi lại → chân trang.
- [ ] **A14. Bài học, Tin tức, Lịch công tác, Danh bạ.** `/bai-hoc`: nút mục M0–M7 kèm số bài, 6 bài một trang. `/tin-tuc`: tìm, lọc nguồn, 6 tin một trang, **Đọc bài gốc**. `/de`: 9 bài một trang. `/lich-cong-tac`: 5 mục một trang, nút **Mở tệp lịch** và **Bài gốc**. `/danh-ba`: tìm không dấu ("cong an"), chọn đơn vị, 3 đơn vị một trang, chỉ có **Sao chép số**.
- [ ] **A15. Lấy dữ liệu từ cổng phường.** Quản trị → **Bản tin Sơn Trà** → khung **Dữ liệu từ Cổng phường Sơn Trà** → **Lấy dữ liệu ngay**: hiện kết quả thật từng nguồn. Bỏ tick **Hiện số điện thoại di động** thì Danh bạ chỉ còn tên và chức vụ. Tin không muốn hiện thì bấm ẩn trong danh sách tin.
  - Dòng lệnh: `php api/bin/portal_sync.php`. Muốn máy chủ tự lấy mỗi 6 giờ: đặt `PORTAL_SYNC_ENABLED=true` trong `api/.env` và chạy cron `api/bin/jobs.php`.
  - Ảnh được thu nhỏ và nén WebP khi PHP bật extension `gd`; không bật thì giữ ảnh gốc.

### B. Học viên có thẻ QR hoặc số điện thoại

- [ ] **B1.** `http://localhost:8080/dang-nhap`: nhập số điện thoại của học viên thử (ví dụ `0905 000 001`) và PIN 6 số do `seed_demo.php` in ra → **Vào học**: vào trang chủ, thấy "Mã học viên: ST-HV-…". Nhập sai PIN 5 lần liên tiếp bị khóa 15 phút (thông báo 423).
- [ ] **B2. Liên kết thẻ.** Dán địa chỉ `http://localhost:8080/dang-nhap#t=…` (in kèm học viên thử) vào thanh địa chỉ: chỉ cần nhập PIN. (Quét bằng điện thoại thật: xem mục 9.)
- [ ] **B3. Gộp tiến độ.** Làm một bài khi **chưa đăng nhập**, rồi đăng nhập ở `/dang-nhap`: hiện thông báo "Đã chuyển N bài đã học trên máy này vào tài khoản."
- [ ] **B4. Dữ liệu của tôi.** `/quyen-rieng-tu` (đã đăng nhập): **Xem dữ liệu**, **Tải về máy** (tệp JSON), **Xóa vĩnh viễn** (gõ `XÓA`). Thử xóa trên **học viên thử cuối cùng**; sau đó đăng nhập lại bị từ chối.

### C. Tình nguyện viên (đăng nhập `tnv.thu@sontra.local`)

Thanh tab: **Phiếu trước – sau**, **Cấp thẻ học viên**, **In thẻ hàng loạt**, **Ảnh và ghi âm**, **Phiếu 5 nhiệm vụ (cũ)**, **Nhờ gọi lại**, **Lớp học & in phiếu**.

- [ ] **C1. Cấp thẻ QR + PIN, chọn nhóm yếu thế.** Tab *Cấp thẻ học viên*: nhập họ tên, số điện thoại mới (ví dụ `0905 222 333`), chọn **Tổ thí điểm 1**, **Nhóm đối tượng** (ví dụ *Người cao tuổi*), **Khoảng năm sinh** (ví dụ `1950-1959`), tick **Thuộc nhóm ưu tiên**, tick đã đọc chính sách → **Tạo hồ sơ và cấp thẻ**. Hiện **PIN 6 số** và thẻ có mã QR → **In thẻ** (hộp thoại in; chọn *Save as PDF* nếu chưa có máy in). Đóng khung là **không xem lại được PIN**.
- [ ] **C2. Tra cứu và cấp lại PIN.** Cùng tab: ô "Tra cứu học viên bằng số điện thoại" → **Cấp lại PIN**, **In thêm thẻ**, **Thu hồi thẻ cũ, in thẻ mới**, **Thu hồi mọi thẻ**.
- [ ] **C3. Phiếu trước – sau.** Tab *Phiếu trước – sau* → chọn **Tổ thí điểm 1** → chọn một học viên (hiện "Trước: n · Sau: n") → chọn lần đo, chấm mức 0–3 cho từng miền (để **"Chưa đánh giá"** nếu không quan sát) và 4 câu tự tin 1–5 → **Lưu phiếu** → "Đã lưu phiếu…". Danh sách chỉ có tổ của tình nguyện viên (Tổ 1).
- [ ] **C4. In thẻ QR hàng loạt.** Tab *In thẻ hàng loạt* → chọn tổ → chọn người (mặc định chọn cả tổ) → **Cấp thẻ cho n người** → **In bộ thẻ (A4)** (mở cửa sổ in; cho phép cửa sổ bật lên nếu trình duyệt chặn): mỗi thẻ có QR, tên, mã học viên, PIN. **Lưu ý:** việc này **cấp PIN mới** cho những người được chọn (PIN cũ vô hiệu).
- [ ] **C5. Ảnh Android cần chụp.** Tab *Ảnh và ghi âm* → **Danh sách ảnh cần chụp**: "Đã có ảnh 0/67 bước (bản dễ)"; mỗi việc ghi rõ **Cần chụp: …**. Chọn một việc → **Chụp hoặc chọn ảnh** → chọn một ảnh JPG/PNG bất kỳ trên máy: hiện "Đã gắn ảnh vào bài …"; số đếm tăng; tệp `uploads\media\image-….webp` xuất hiện (đã **nén WebP rộng tối đa 720 px**). **In danh sách (A4)** in các bước còn thiếu. (Trên máy tính nút mở hộp chọn tệp; trên điện thoại mở camera sau.)
- [ ] **C5b. Ghi âm và tải tệp âm thanh.** Tab *Ảnh và ghi âm* → **Theo bài: ghi âm và ảnh** → **Chọn bài**. Ở "Âm thanh cả bài" hoặc "Âm thanh bước N": **Ghi âm** (trình duyệt hỏi quyền micro, chọn *Cho phép*) → **Dừng ghi** → nghe thử → **Dùng bản này**; hoặc **Chọn tệp** MP3, M4A, WAV, OGG (tối đa **10 MB**; ghi trực tiếp tối đa **5 phút**). Tình nguyện viên chỉ điền chỗ còn trống, Quản trị viên mới thay hoặc gỡ được. Gắn vào bài đã đăng thì bài quay về **Nháp**: người học chỉ nghe được sau khi **duyệt và đăng lại** (mục 6.D). Sau đó khách thấy nút **Nghe hướng dẫn giọng đọc** (cả bài) hoặc **Nghe bước N**, kèm **Tạm dừng / Nghe tiếp / Nghe lại** và **Đọc chậm**.
- [ ] **C6. Lớp học và phiếu giấy.** Tab *Lớp học & in phiếu*: **Thêm buổi học** (tổ, tên, địa điểm, thời gian, bài học) → bấm **Lịch lớp Tổ thí điểm 1**, **Phiếu đăng ký trống**, **Phiếu đánh giá trống** (in A4). Ở buổi vừa tạo: **Đăng ký & điểm danh** → nhập một dòng từ phiếu giấy, tick **Có mặt**.
- [ ] **C7. Hàng đợi nhờ gọi lại.** Tab *Nhờ gọi lại*: thấy yêu cầu A7 (người không rõ tổ cũng hiện) → bấm **Tôi nhận**, **Đã gọi**, **Đã giải quyết**.

### D. Biên tập và thẩm định (đăng nhập Quản trị `admin@sontra.local`)

- [ ] **D-đầu trang.** Đầu trang không còn đường kẻ đậm và không còn nút vàng cam "Về Quản trị viên". Trong cụm tài khoản góc phải có **Trang Quản trị** (tài khoản khác: **Trang Tình nguyện**, **Trang Thẩm định**), nút này tô xanh khi đang ở trang đó. Bấm tên **SƠN TRÀ SỐ** để sang trang học, rồi bấm **Trang Quản trị** để quay lại.
- [ ] **D0. Quản lý bài học.** Tab **Quản lý Bài học & Xóa mềm**: bộ lọc trạng thái **Đang hiện (9)**, **Nháp / chờ thẩm định (24)**; bộ lọc **M0–M7** thay cho Nhóm 1–5; mỗi thẻ ghi miền; form thêm/sửa có ô **Miền năng lực** (ô *Nhóm thẩm định* vẫn quyết định cơ quan duyệt).
- [ ] **D0b. Soạn từng bước.** Bấm **Sửa bài** ở bài #9: nội dung là danh sách **Bước 1, Bước 2…** của **Bản dễ** và **Bản đầy đủ**. Thử **Thêm bước**, mũi tên **Lên / Xuống**, nút thùng rác, ô **Khác biệt trên iPhone**, **Tải ảnh / chọn ảnh** (tự nén WebP rộng tối đa 720 px, hiện xem trước; tệp **GIF** được giữ nguyên để còn chuyển động, tối đa 5 MB) → **Lưu**. Phần chữ của bài được dựng lại từ bản đầy đủ. **Thêm bài học mới** dùng cùng trình soạn; chưa có bước nào thì không lưu được.
- [ ] **D0c. Phê duyệt & Đăng bài.** Ở bộ lọc **Nháp / chờ thẩm định**, bấm **Phê duyệt & Đăng bài** trên thẻ bài → đọc hộp xác nhận → **OK**: bài chuyển sang **Đang hiện** ngay, không cần F5. Hệ thống lưu người duyệt, giờ duyệt và bản chụp trong `lesson_versions`. Phần cơ quan chưa tự xác nhận được ghi **"Admin duyệt, chưa có xác nhận của cơ quan chuyên môn"** trên thẻ bài và trong màn thẩm định. Người thẩm định đúng cơ quan có nút **Phê duyệt & Đăng bài** trong chi tiết yêu cầu (bài cần nhiều cơ quan thì chỉ đăng khi đủ).
- [ ] **D1. Xem 24 bài Đợt 1.** Tab **Biên tập & Thẩm định**: danh sách bên trái có bài #0–#32; bài #9–#32 nhãn **Nháp**. Chọn bài #9: thanh trạng thái *Nháp → Đã kiểm tra → Đang thẩm định → Đã duyệt → Đã đăng*; ở dưới có khối soạn **Bản dễ** / **Bản đầy đủ** (số bước), mục tiêu, lưu ý an toàn, ghi chú iPhone, khung **"Cần chụp: …"** dưới bước chưa có ảnh. Bài #30, #31, #32 là 3 bài y tế (ô "Phân loại bài" ghi "Bài y tế → Trạm y tế phường").
- [ ] **D2. Cách 1: người thẩm định tự duyệt trên web.** Với bài #9: bấm **Đã thử với người dân** → **Gửi thẩm định** (báo "Đã chụp phiên bản…"). Mở một **cửa sổ ẩn danh**, đăng nhập `tham-dinh-ward@sontra.local` → màn "Thẩm định chuyên môn" → **Xem** (thấy đúng bản chụp kèm đáp án) → **Duyệt phiên bản này**. Quay lại cửa sổ quản trị, **không cần F5**: trong khoảng 10 giây trạng thái chuyển *Đã duyệt* và nút **Đăng bài** sáng lên (hoặc bấm **Cập nhật trạng thái**) → **Đăng bài**. Cửa sổ khách mở `http://localhost:8080/bai/9`: thấy bài. Người thẩm định **Công an** đăng nhập thì **không** thấy yêu cầu này.
- [ ] **D3. Cách 2: điều phối viên xác nhận thay, kèm minh chứng.** Với bài #15 (nhóm 5, cần Công an): *Đã thử* → *Gửi thẩm định* → ở khung "Thẩm định phiên bản …" bấm **Xác nhận thay** → nhập **Tên cơ quan**, **Người duyệt**, **Ngày duyệt** (không được ở tương lai), **tải một tệp PDF hoặc ảnh** làm minh chứng → **Ghi nhận đã duyệt** → **Đăng bài**. Thiếu minh chứng thì nút Ghi nhận đã duyệt bị khóa.
- [ ] **D4. Theo cơ quan.** Bài #24 (chuyển khoản, nhóm 4) khi gửi chỉ có yêu cầu cho **Ngân hàng** (đăng nhập `tham-dinh-bank@…` để thấy); bài #30 (y tế) chỉ có yêu cầu cho **Trạm y tế phường** (`tham-dinh-health@…`); bài #22 (VNeID, nhóm 2) cho Ban chỉ đạo phường. Chưa đủ duyệt thì **Đăng bài** bị từ chối.
- [ ] **D5. Khóa phiên bản.** Sau khi đăng #9, sửa tiêu đề hoặc nội dung ở tab *Quản lý Bài học*: khách mở `/bai/9` **vẫn thấy bản cũ**; bài quay về *Nháp* và phải duyệt lại mới đổi.
- [ ] **D6. Ảnh trong màn Biên tập.** Ảnh gắn ở C5 hiện trong khối soạn của bài; Quản trị thay được ảnh, tình nguyện viên chỉ điền chỗ trống.
- [ ] **D7. Ghi âm và ảnh cho 9 bài cũ.** Cuối tab *Biên tập & Thẩm định* có khối **Ghi âm và ảnh theo bài** (giống C5b, Quản trị được thay và gỡ). 9 bài cũ (#0–#8) chưa chia bước trong CSDL: muốn gắn ảnh hay âm thanh **từng bước**, chọn bài ở khung soạn rồi bấm **Tạo các bước từ phần chữ của bài**, kiểm tra và lưu. Âm thanh cả bài thì gắn được ngay.

### E. Chỉ số Giai đoạn 1

- [ ] **E1.** Tab **Chỉ số Giai đoạn 1** (với dữ liệu thử): **(a) 93,3%** (14/15), **(b) 86,7%** (13/15), **(c) 46,7%** (7/15, chưa đạt chỉ tiêu ≥ 60%). Tổ thí điểm 2 (2 người) hiện **"< 5"**; vì có một tổ bị ẩn, tổ nhỏ nhất còn lại (Tổ 1, 6 người) cũng bị ẩn để không suy ngược từ tổng; không hiện tên hay số người của tổ bị ẩn.
- [ ] **E2.** Tab *Tổ dân phố & Thẻ học viên*: bỏ tick **Tổ thí điểm Giai đoạn 1** của vài tổ rồi quay lại tab chỉ số (F5): số liệu và danh sách tổ thay đổi theo; chỉ còn dưới 5 người thì cả "Tổng" cũng hiện "< 5". Tick lại như cũ.
- [ ] **E3.** Nút **In báo cáo** mở bản in A4 có "< 5" ở các ô bị ẩn.

### F. Hỗ trợ và lớp học (Quản trị)

- [ ] **F1.** Tab **Hỗ trợ & Lớp học**: đặt "Số hỗ trợ chung" (ví dụ `0905123456`) → **Số hỗ trợ** trên thanh đáy màn hình (F5) đổi sang số đó. Thêm một **ca trực** bao gồm giờ hiện tại → khung đổi sang số trong ca; xóa ca thì trở về số chung.
- [ ] **F2.** Cùng tab: hàng đợi nhờ gọi lại (quản trị thấy mọi tổ) và lịch lớp mọi tổ.

### G. Tác vụ nền

- [ ] **G1.** `php api\bin\jobs.php` in `expiredSessions`, `lessonsDueForReview`… và "Xong lúc …". Mở trang Quản trị cũng tự chạy tác vụ khi lần cuối đã quá 15 phút.
- [ ] **G2. (tuỳ chọn)** Đặt `JOBS_TOKEN=` một chuỗi ngẫu nhiên từ 32 ký tự trong `api\.env`, khởi động lại máy chủ PHP, rồi:
  `Invoke-RestMethod -Method Post -Uri http://localhost:8080/api/jobs/run -Headers @{ "X-Jobs-Token" = "<chuỗi đó>"; "Content-Type" = "application/json" } -Body "{}"`.
  Không đặt token thì đường dẫn này trả 404 (đúng thiết kế).

---

## 7. Dừng và dọn dẹp

* Dừng máy chủ: **Ctrl + C** trong cửa sổ `php -S`. Tắt MySQL: **Stop** trong XAMPP.
* Làm lại CSDL từ đầu: xóa CSDL `sontra_so` (phpMyAdmin → chọn CSDL → *Operations/Drop*), rồi làm lại mục 3.
* Xóa ảnh thử: xóa các tệp trong `uploads\media\` (không ảnh hưởng mã).

---

## 8. Sự cố thường gặp

| Triệu chứng | Nguyên nhân thường gặp | Cách xử lý |
|---|---|---|
| `Không kết nối được MySQL` | MySQL của XAMPP chưa bật, sai `DB_PORT`, `DB_USER`, `DB_PASS` | Bật MySQL; chạy `php api\bin\doctor.php` xem dòng nào `[LỖI]` |
| `Thiếu extension pdo_mysql` | `php.ini` chưa bật | Mục 0 |
| `Mật khẩu … không kiểm tra được với dịch vụ rò rỉ` | máy không có internet | Vô hại; đặt `PWNED_CHECK_ENABLED=false` để yên lặng |
| Trang trắng hoặc giao diện cũ sau `git pull` | chưa build lại, hoặc Service Worker giữ bản cũ | `npm run build`, rồi **Ctrl + F5**; nếu vẫn cũ: F12 → *Application* → *Service Workers* → *Unregister* → F5 |
| Đăng nhập báo lỗi ngay, console có lỗi `/api/...` | đang dùng `npm run dev` (không có API) | Dùng máy chủ PHP như mục 4 |
| Tải tệp âm thanh báo vượt giới hạn máy chủ | máy chủ PHP chạy thiếu hai tùy chọn `-d` | Chạy đúng lệnh ở mục 4 |
| Không ghi âm được | chưa cho phép micro, hoặc mở bằng địa chỉ không phải `localhost` / HTTPS | Cho phép micro cho trang; hoặc dùng **Chọn tệp** |
| `Cổng 8080 đang bận` (`Failed to listen`) | cổng đã dùng | Đổi sang `8081` ở cả lệnh `php -S` và `APP_URL` |
| Bài mới không hiện cho người học | bài còn **Nháp** (đúng thiết kế) | Gửi thẩm định → duyệt → **Đăng bài** (6.D) |
| `403 Nguồn yêu cầu không được phép` | đang truy cập bằng địa chỉ khác (ví dụ IP) với `APP_URL` | Truy cập đúng `http://localhost:8080` hoặc sửa `APP_URL` |
| Bộ kiểm thử báo `DB_NAME phải kết thúc bằng _test` | chưa đặt `$env:DB_NAME` | Mục 5 |
| Nút in không mở gì | trình duyệt chặn cửa sổ bật lên | Cho phép *Pop-ups* cho `localhost` |
| Đăng nhập báo "Tài khoản tạm thời bị khóa" | nhập sai 5 lần | Chờ 15 phút, hoặc chạy lại `create_admin.php` (với Quản trị) hay nhờ tình nguyện viên **Cấp lại PIN** (với học viên) |

---

## 9. Đã kiểm chứng gì, chưa kiểm chứng gì

**Đã chạy thật trên bản mã này (Windows 10, PHP 8.5.8, MariaDB 10.11 của XAMPP chạy riêng cổng 3307, Edge tự động hóa):**

* Toàn bộ lệnh ở mục 3 và 5 (CSDL trống → 5 migration của thời điểm đó → nạp 33 bài → quản trị → dữ liệu thử), kết quả khớp phần mô tả; `npm run build`, `npm run typecheck`, **349 kiểm thử API đạt, 0 lỗi**.
* Trên Edge: đăng nhập quản trị, tình nguyện viên, người thẩm định bằng giao diện; bảng chỉ số ra đúng **93,3% / 86,7% / 46,7%** với dữ liệu thử; người thẩm định tự duyệt bài #9 → đăng → khách mở `/bai/9` thấy bài; Công an không thấy yêu cầu của Ban chỉ đạo; học viên đăng nhập bằng số điện thoại + PIN; tải ảnh PNG lên thành WebP 720 px và gắn vào bước; xác nhận thay có PDF; in lịch lớp, phiếu, bộ thẻ QR, báo cáo chỉ số (xuất PDF kiểm tra bố cục); trang `/khan-cap` mở được khi ngắt mạng; kiểm tra khả năng tiếp cận tự động (axe-core) **0 vi phạm** trên 8 trang ở 100% và 150%, không cuộn ngang ở 360 px.

**Bản vá hoàn thiện Đợt 1** (CSDL mới, Chrome tự động hóa): **354 kiểm thử API đạt**; menu quản trị và tình nguyện viên thấy đủ tab ở 1024 px; nút **Đăng bài** tự bật sau khi người thẩm định duyệt ở cửa sổ khác; axe-core **0 vi phạm** qua 50 lượt quét (khách ở 100/115/132%, các tab quản trị, tình nguyện viên, người thẩm định).

**Bản vá lần 2** (CSDL mới 6 migration, Chrome tự động hóa với micro giả lập): **382 kiểm thử API đạt**; `/de/bai/0` hiện cả bài, không gọi giọng đọc máy; ghi âm trên trình duyệt (M4A, và nhánh dự phòng WAV), tải tệp, duyệt, đăng rồi khách nghe được; tình nguyện viên không thay được âm thanh đã có; tệp giả dạng MP3 và tệp quá 10 MB bị chặn; axe-core **0 vi phạm**, không cuộn ngang ở 360 px qua 21 lượt quét.

**Bản vá lần 3** (CSDL mới 8 migration, Chrome tự động hóa): **402 kiểm thử API đạt**; 9 bài công khai ở 360 px và 1280 px chỉ hiện ảnh thật, căn giữa, ảnh tải được, một khối liền, không có khung video lỗi; sửa bài bằng trình soạn từng bước, tải ảnh, đăng ngay từ danh sách rồi khách thấy đúng; người thẩm định Công an đăng được bài của mình; video YouTube không tồn tại bị ẩn, video còn sống vẫn hiện; axe-core **0 vi phạm**, không cuộn ngang qua 30 lượt quét (kể cả chữ 132%); xóa ảnh kho và ảnh tải lên; trang chọn bài xếp M0 → M7, tìm, lọc, thu gọn. Ảnh trong kho phần lớn là máy Android giao diện tiếng Anh, biểu tượng trên máy người học có thể khác.

**Trợ lý hỏi đáp** (CSDL mới 9 migration, Chrome tự động hóa): **433 kiểm thử API đạt**; 99 kiểm tra giao diện trợ lý đạt ở 360 px và máy tính, chữ 100% và 132%; chạy lại 81 kiểm tra giao diện của phần trước và 42 kiểm tra phần đầu trang đều đạt; axe-core **0 vi phạm**, không cuộn ngang. Trợ lý trả lời theo từ khóa trên máy chủ, **không dùng dịch vụ AI bên ngoài** nên câu hỏi diễn đạt lạ có thể không hiểu. Không lưu tài khoản, địa chỉ mạng hay phiên của người hỏi; chỉ lưu chữ của câu chưa trả lời được (đã che số, mật khẩu, thư điện tử và tên tự xưng kiểu "tôi tên là …"; tên người viết kiểu khác vẫn có thể còn) và xóa sau 90 ngày. Lời hướng dẫn khẩn cấp cần Công an phường rà soát.

**Giao diện theo Stitch và hiệu ứng tương tác** (CSDL mới 9 migration, Chrome tự động hóa): **433 kiểm thử API đạt**; 37 kiểm tra bố cục mới (1440, 1280, 768, 390 px, chữ 100% và 132%) và 36 kiểm tra hiệu ứng đạt, gồm chế độ giảm chuyển động; chạy lại 81, 99 và 42 kiểm tra của các phần trước đều đạt; axe-core **0 vi phạm**, không cuộn ngang. Chưa thử điện thoại thật, Firefox, Safari; chưa thử đồng bộ RSS với nguồn thật.

**Phê duyệt dữ liệu Giai đoạn 1 và chỉnh giao diện theo nhận xét:** trên CSDL local của máy đã phê duyệt 24 bài bằng lệnh ở A12 (đã sao lưu trước), 33 bài đã đăng, người dân thấy 29. **436 kiểm thử API đạt**; 27 kiểm tra mới và các bộ trước (37, 36, 81, 99, 42) đạt; axe-core **0 vi phạm**. 24 bài này **chưa được cơ quan chuyên môn xác nhận**: trước khi đưa lên trang công khai cần Công an phường, ngân hàng, Trạm y tế rà soát, và 24 bài này chưa có ảnh Android.

**Ảnh trang chủ, Lịch công tác, Danh bạ, Tin nổi bật** (migration 0010): **454 kiểm thử API đạt** (dùng cổng giả, không gọi mạng); lấy thật từ sontra.danang.gov.vn được 10 lịch, 20 người, 8 tin; 77 kiểm tra trình duyệt mới và các bộ trước đạt; axe-core **0 vi phạm**, không cuộn ngang. Cổng phường không có tệp robots.txt và không thấy điều khoản dùng lại nội dung, ảnh: **nên xin phường đồng ý bằng văn bản trước khi đưa lên trang công khai**. Cổng đổi bố cục thì việc lấy sẽ báo lỗi và giữ bản cũ.

**Miền M0–M7, slide tự chạy, chia trang** (migration 0011): phân bổ 33 bài là M0: 8, M1: 1, M2: 3, M3: 4, M4: 4, M5: 12, M6: 0, M7: 1 (bài #20 nhận diện giọng và hình giả chuyển từ M5, vẫn thuộc gói "An toàn số tối thiểu"). Chưa có bài nào thuộc M6 (email, lưu trữ, quét giấy tờ, soạn văn bản). Cỡ chữ chỉ còn hai mức **Chữ to** (115%, mặc định) và **Chữ rất to** (132%). Trên CSDL thử: **454 kiểm thử API đạt**; 187 kiểm tra mới (M0–M7, slide, trang chủ, phân trang, cỡ chữ) cùng 379 kiểm tra của các phần trước đều đạt trên Chrome tự động hóa (1440, 1280, 768, 390, 360 px); axe-core 264 lượt quét **0 vi phạm**, không cuộn ngang. Chưa thử điện thoại thật, Firefox, Safari và hosting thật.

**Chưa kiểm chứng, anh lưu ý khi thử:**

1. **XAMPP trên máy anh:** em dùng chương trình MariaDB trong thư mục XAMPP nhưng chạy riêng, chưa qua *XAMPP Control Panel* của anh. Cổng 3306 và mật khẩu `root` trên máy anh có thể khác.
2. **Firefox, Safari chưa thử** (đã thử Edge và Chrome). Cookie đăng nhập đặt cờ `Secure`: trên `http://localhost` các trình duyệt chính coi là an toàn nên thường vẫn hoạt động, nhưng em chưa thử ngoài Edge và Chrome. Nếu đăng nhập không giữ phiên, báo em.
3. **Điện thoại thật chưa thử.** Quét mã QR bằng điện thoại **không vào được `localhost` của máy tính**; để thử bằng điện thoại cần chạy `php -d upload_max_filesize=12M -d post_max_size=13M -S 0.0.0.0:8080 …`, mở bằng địa chỉ mạng LAN của máy, và cookie `Secure` trên `http` thường **không hoạt động** ngoài localhost. Muốn thử đúng nghĩa cần bản có HTTPS (hosting). Ở máy tính, dùng liên kết `…/dang-nhap#t=…` hoặc số điện thoại + PIN.
4. **Ghi âm bằng micro thật chưa thử:** em dùng micro giả lập của Chrome, nên chất lượng tiếng thật và việc ghi âm trên điện thoại, Safari anh cần thử lại. Ghi âm trên trình duyệt chỉ chạy ở `localhost` hoặc HTTPS.
5. **Máy in thật chưa thử:** em chỉ xuất PDF khổ A4 để kiểm tra bố cục. Cỡ thẻ 90 mm × 50 mm, lề và nét cắt nên in thử một trang rồi đo.
6. **Camera điện thoại cho "Chụp hoặc chọn ảnh":** trên máy tính nút mở hộp chọn tệp; việc mở camera sau trên điện thoại em chưa thử.
7. **Đăng nhập Google, thư khôi phục mật khẩu (SMTP), đồng bộ tin** cần cấu hình bên ngoài, em không thử.
8. **Hạn chế đã biết:** phiếu quan sát **chưa có hàng đợi khi mất mạng**; 24 bài Đợt 1 **chưa có ảnh Android** (bước chưa có ảnh chỉ hiện chữ) và **chưa được cơ quan nào duyệt**; chưa có bài y tế nào đã được Trạm y tế xác nhận.
9. **Nội dung chuyên môn** (VNeID, tên mục trong Cài đặt, quy trình báo công an, kênh đặt lịch khám) chỉ là bản nháp để các cơ quan xác minh.
