# App Kho & Thu mua

Web app cho bộ phận Kho và Thu mua, dùng trên điện thoại và máy tính.
Có: đề nghị mua hàng buổi sáng, định mức tồn kho, nhập/xuất kho, đề xuất mua, đơn mua và duyệt,
nhà cung cấp, báo giá và so sánh giá, công nợ, nhập dữ liệu từ Excel, Trợ lý AI
(hỏi đáp bằng chữ hoặc giọng nói, dự báo nhu cầu, đọc ảnh/PDF báo giá và hóa đơn, phát hiện bất thường).

## Cấu trúc

| Thư mục | Nội dung |
|---|---|
| `public/` | Giao diện (một trang HTML, không cần build) và thư viện trong `vendor/` |
| `api/` | Hàm máy chủ chạy trên Vercel: `config`, `setup`, `users`, `ai`, `morning` |
| `lib/` | Mã dùng chung cho máy chủ (Supabase, Claude, báo cáo sáng) |
| `supabase/schema.sql` | Cơ sở dữ liệu: bảng, phép tính tồn kho và đề xuất, phân quyền |

## Phân quyền

- **Kho**: ghi phiếu nhập/xuất, nhận hàng theo đơn (tự ghi công nợ).
- **Thu mua**: hàng hóa, định mức, nhà cung cấp, báo giá, lập đơn mua, công nợ và thanh toán.
- **Quản lý**: làm được mọi việc, là người duy nhất **duyệt đơn mua**, quản lý người dùng.

Quyền được kiểm tra ngay trong cơ sở dữ liệu (Row Level Security), không chỉ ở giao diện.

## Cài đặt (khoảng 20 phút)

### 1. Supabase (cơ sở dữ liệu và đăng nhập)
1. Tạo tài khoản và một project mới tại supabase.com (chọn vùng Singapore cho nhanh).
2. Vào **SQL Editor**, dán toàn bộ nội dung `supabase/schema.sql`, bấm **Run**.
3. Vào **Authentication → Sign In / Providers**: tắt "Allow new users to sign up" (chỉ Quản lý tạo tài khoản).
4. Vào **Project Settings → API**, ghi lại: Project URL, khóa `anon`, khóa `service_role` (giữ bí mật).

### 2. GitHub
Tạo một repository riêng tư và đưa toàn bộ thư mục này lên.

### 3. Vercel (chạy app)
1. Tạo tài khoản tại vercel.com, chọn **Add New → Project**, chọn repository vừa tạo.
2. Ở **Environment Variables**, thêm:

| Tên | Giá trị |
|---|---|
| `SUPABASE_URL` | Project URL của Supabase |
| `SUPABASE_ANON_KEY` | khóa `anon` |
| `SUPABASE_SERVICE_ROLE_KEY` | khóa `service_role` |
| `ANTHROPIC_API_KEY` | khóa API Claude (tạo tại console.anthropic.com) |
| `CRON_SECRET` | một chuỗi ngẫu nhiên dài bất kỳ |
| `APP_URL` | địa chỉ app sau khi deploy, ví dụ https://kho-thu-mua.vercel.app |
| `RESEND_API_KEY`, `MAIL_FROM` | (tùy chọn) để gửi email báo cáo sáng qua resend.com |

3. Bấm **Deploy**. Mở địa chỉ app: lần đầu sẽ hiện màn hình **Thiết lập lần đầu** để tạo tài khoản Quản lý.

### 4. Bắt đầu dùng
1. Quản lý vào **Người dùng** để tạo tài khoản cho Kho và Thu mua.
2. Thu mua nhập danh mục nhà cung cấp, hàng hóa (kèm tồn đầu kỳ và định mức), báo giá từ file Excel mẫu
   `mau-nhap-du-lieu.xlsx`, hoặc nhập tay từng mục.
3. Kho ghi phiếu xuất hằng ngày. Sau vài tuần, đề xuất mua và dự báo sẽ sát dần với thực tế.

## Báo cáo sáng
Vercel Cron gọi `/api/morning` lúc 07:30 giờ Việt Nam mỗi ngày, gửi email cho những người có bật
"Nhận báo cáo sáng". Gửi qua Zalo cần công ty có Zalo Official Account (làm ở giai đoạn sau).

## Chi phí dự kiến
- Supabase, Vercel, Resend: gói miễn phí đủ cho công ty nhỏ và vừa.
- Claude API: tính theo lượng dùng; hỏi đáp và đọc chứng từ thường vài trăm đồng đến vài nghìn đồng mỗi lần.

## Giả định ban đầu (chỉnh được)
- Một kho ("Kho chính"); thêm kho bằng cách thêm dòng vào bảng `kho`.
- Hệ số mùa vụ và số ngày dự phòng nằm trong bảng `cai_dat`.
- Lô và hạn dùng: cột `theo_lo`, `so_lo`, `han_dung` đã có sẵn trong cơ sở dữ liệu, giao diện sẽ bổ sung khi cần.
