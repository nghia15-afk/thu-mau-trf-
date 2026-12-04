-- App Kho & Thu mua: lược đồ cơ sở dữ liệu (Supabase / PostgreSQL)
-- Giả định ban đầu (chỉnh được sau): nhiều kho, 3 vai trò, Quản lý duyệt đơn, lô/hạn dùng tùy chọn.

create type vai_tro as enum ('kho','mua','ql');
create type loai_phieu as enum ('nhap','xuat','dieu_chinh','chuyen');
create type tt_don as enum ('nhap','cho','duyet','nhan_mot_phan','nhan','tuchoi','huy');

create table kho (id bigserial primary key, ma text unique not null, ten text not null, dia_chi text);

create table nguoi_dung (
  id uuid primary key references auth.users on delete cascade,
  ho_ten text not null, email text, vai_tro vai_tro not null default 'kho',
  kho_id bigint references kho, zalo text, nhan_bao_cao_sang boolean default false,
  tao_luc timestamptz default now());

create table nha_cung_cap (
  id bigserial primary key, ten text unique not null, nguoi_lien_he text, dien_thoai text, email text,
  ma_so_thue text, dia_chi text, han_tt_ngay int not null default 30, han_muc_no numeric(16,0) default 0,
  ghi_chu text, ngung boolean default false, tao_luc timestamptz default now());

create table hang_hoa (
  id bigserial primary key, ma text unique not null, ten text not null, dvt text not null,
  nhom text, ncc_chinh_id bigint references nha_cung_cap, gia_mua numeric(14,0) default 0,
  theo_lo boolean default false,             -- bật nếu cần quản lý lô / hạn dùng
  ngung boolean default false, tao_luc timestamptz default now());

-- Định mức theo từng kho
create table dinh_muc (
  hang_id bigint references hang_hoa on delete cascade, kho_id bigint references kho on delete cascade,
  ton_min numeric(14,2) not null default 0, ton_max numeric(14,2) not null default 0,
  giao_ngay int not null default 3, chu_ky text not null default 'Tuần' check (chu_ky in ('Tuần','Tháng')),
  primary key (hang_id, kho_id), check (ton_max = 0 or ton_max > ton_min));

create table bao_gia (
  id bigserial primary key, hang_id bigint references hang_hoa on delete cascade,
  ncc_id bigint references nha_cung_cap on delete cascade, don_gia numeric(14,0) not null,
  ngay date not null default current_date, hieu_luc_den date not null,
  so_chung_tu text, file_anh text, nguon text default 'tay', -- tay | file | ai
  tao_boi uuid references nguoi_dung, tao_luc timestamptz default now());
create index on bao_gia (hang_id, hieu_luc_den);

create table don_mua (
  id bigserial primary key, so text unique not null, ncc_id bigint references nha_cung_cap not null,
  kho_id bigint references kho not null, ngay date default current_date, trang_thai tt_don default 'cho',
  ngoai_de_xuat boolean default false, ly_do text,
  tao_boi uuid references nguoi_dung, duyet_boi uuid references nguoi_dung, duyet_luc timestamptz,
  tao_luc timestamptz default now());
create table don_mua_dong (
  id bigserial primary key, don_id bigint references don_mua on delete cascade,
  hang_id bigint references hang_hoa not null, so_luong numeric(14,2) not null, don_gia numeric(14,0) not null,
  da_nhan numeric(14,2) default 0);

-- Mọi thay đổi tồn kho đi qua phiếu; tồn kho = tổng phiếu
create table phieu_kho (
  id bigserial primary key, loai loai_phieu not null, kho_id bigint references kho not null,
  hang_id bigint references hang_hoa not null, so_luong numeric(14,2) not null, -- dương; xuất trừ trong view
  don_gia numeric(14,0), so_lo text, han_dung date, don_mua_id bigint references don_mua,
  ghi_chu text, ngay date default current_date, tao_boi uuid references nguoi_dung, tao_luc timestamptz default now());
create index on phieu_kho (hang_id, kho_id, ngay);

create table cong_no (
  id bigserial primary key, ncc_id bigint references nha_cung_cap not null, don_mua_id bigint references don_mua,
  chung_tu text, so_tien numeric(16,0) not null, ngay date not null, han date not null,
  file_hoa_don text, tao_luc timestamptz default now());
create table thanh_toan (
  id bigserial primary key, cong_no_id bigint references cong_no on delete cascade,
  so_tien numeric(16,0) not null, ngay date default current_date, hinh_thuc text, ghi_chu text,
  tao_boi uuid references nguoi_dung, tao_luc timestamptz default now());

create table cai_dat (khoa text primary key, gia_tri jsonb not null);
insert into cai_dat values ('bao_cao_sang','{"gio":"07:30","bo_qua_neu_trong":true}'),
  ('he_so_mua','{"1":1.45,"2":0.75,"3":0.9,"4":0.95,"5":0.95,"6":0.9,"7":0.95,"8":1.05,"9":1.3,"10":1,"11":1,"12":1.25}'),
  ('du_phong_ngay','2');

-- ===== Views tính toán =====
create view ton_kho as
select h.id hang_id, k.id kho_id,
  coalesce(sum(case p.loai when 'xuat' then -p.so_luong else p.so_luong end),0) ton,
  coalesce(sum(p.so_luong) filter (where p.loai='xuat' and p.ngay > current_date-30),0) xuat_30,
  max(p.ngay) filter (where p.loai='xuat') xuat_cuoi
from hang_hoa h cross join kho k left join phieu_kho p on p.hang_id=h.id and p.kho_id=k.id
group by h.id, k.id;

create view dang_ve as
select d.hang_id, m.kho_id, sum(d.so_luong-d.da_nhan) sl
from don_mua_dong d join don_mua m on m.id=d.don_id
where m.trang_thai in ('cho','duyet','nhan_mot_phan') group by 1,2;

create view bao_gia_tot as
select distinct on (hang_id) hang_id, ncc_id, don_gia, hieu_luc_den from bao_gia
where hieu_luc_den >= current_date order by hang_id, don_gia;

create view de_xuat_mua as
select t.hang_id, t.kho_id, t.ton, coalesce(v.sl,0) dang_ve, dm.ton_min, dm.ton_max, dm.giao_ngay,
  t.xuat_30/30.0 dung_ngay,
  ceil(t.xuat_30/30.0*dm.giao_ngay + dm.ton_min) diem_dat,
  case when t.ton+coalesce(v.sl,0) <= ceil(t.xuat_30/30.0*dm.giao_ngay + dm.ton_min)
       then greatest(0, dm.ton_max - t.ton - coalesce(v.sl,0)) else 0 end sl_de_xuat,
  (t.ton < dm.ton_min or (t.xuat_30>0 and t.ton/(t.xuat_30/30.0) < dm.giao_ngay)) khan,
  b.ncc_id ncc_re_nhat, b.don_gia gia_re_nhat
from ton_kho t join dinh_muc dm on dm.hang_id=t.hang_id and dm.kho_id=t.kho_id
left join dang_ve v on v.hang_id=t.hang_id and v.kho_id=t.kho_id
left join bao_gia_tot b on b.hang_id=t.hang_id;

create view cong_no_con as
select c.*, c.so_tien - coalesce((select sum(so_tien) from thanh_toan t where t.cong_no_id=c.id),0) con_no,
  (c.han < current_date) qua_han_ngay
from cong_no c;

-- Lượng xuất theo tháng (12 tháng gần nhất) cho dự báo
create view xuat_thang as
select hang_id, kho_id, to_char(date_trunc('month', ngay),'YYYY-MM') thang, sum(so_luong) sl
from phieu_kho where loai='xuat' and ngay >= date_trunc('month', current_date) - interval '11 months'
group by 1,2,3;

-- 6 lần mua gần nhất của mỗi mặt hàng (phát hiện giá tăng bất thường)
create view gia_mua_gan as
select hang_id, don_gia, ngay from (
  select d.hang_id, d.don_gia, m.ngay, row_number() over (partition by d.hang_id order by m.ngay desc, d.id desc) rn
  from don_mua_dong d join don_mua m on m.id=d.don_id where m.trang_thai in ('duyet','nhan_mot_phan','nhan')) x
where rn <= 6;

-- Views chạy với quyền người gọi (để RLS áp dụng)
alter view ton_kho set (security_invoker = on); alter view dang_ve set (security_invoker = on);
alter view bao_gia_tot set (security_invoker = on); alter view de_xuat_mua set (security_invoker = on);
alter view cong_no_con set (security_invoker = on); alter view xuat_thang set (security_invoker = on);
alter view gia_mua_gan set (security_invoker = on);

-- Kho mặc định
insert into kho (ma, ten) values ('KHO-1','Kho chính');

-- ===== Phân quyền (Row Level Security) =====
create function vai_tro_toi() returns vai_tro language sql stable security definer as
$$ select vai_tro from nguoi_dung where id = auth.uid() $$;

do $$ declare t text; begin
  foreach t in array array['kho','nguoi_dung','nha_cung_cap','hang_hoa','dinh_muc','bao_gia','don_mua','don_mua_dong','phieu_kho','cong_no','thanh_toan','cai_dat'] loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy doc on %I for select to authenticated using (true)', t);
  end loop; end $$;
-- Kho: ghi phiếu kho, nhận hàng
create policy ghi on phieu_kho for insert to authenticated with check (vai_tro_toi() in ('kho','ql') or (vai_tro_toi() = 'mua' and loai = 'dieu_chinh'));
-- Thu mua + Quản lý: hàng, định mức, NCC, báo giá, đơn mua, công nợ
create policy ghi on hang_hoa for all to authenticated using (vai_tro_toi() in ('mua','ql')) with check (vai_tro_toi() in ('mua','ql'));
create policy ghi on dinh_muc for all to authenticated using (vai_tro_toi() in ('mua','ql')) with check (vai_tro_toi() in ('mua','ql'));
create policy ghi on nha_cung_cap for all to authenticated using (vai_tro_toi() in ('mua','ql')) with check (vai_tro_toi() in ('mua','ql'));
create policy ghi on bao_gia for all to authenticated using (vai_tro_toi() in ('mua','ql')) with check (vai_tro_toi() in ('mua','ql'));
create policy tao on don_mua for insert to authenticated with check (vai_tro_toi() in ('mua','ql'));
create policy sua on don_mua for update to authenticated using (vai_tro_toi() in ('mua','ql','kho'));
create policy ghi on don_mua_dong for all to authenticated using (vai_tro_toi() in ('mua','ql','kho')) with check (vai_tro_toi() in ('mua','ql','kho'));
create policy ghi on cong_no for all to authenticated using (vai_tro_toi() in ('mua','ql')) with check (vai_tro_toi() in ('mua','ql'));
-- Kho nhận hàng thì công nợ theo đơn được ghi tự động
create policy nhan_hang on cong_no for insert to authenticated with check (vai_tro_toi() = 'kho' and don_mua_id is not null);
create policy ghi on thanh_toan for all to authenticated using (vai_tro_toi() in ('mua','ql')) with check (vai_tro_toi() in ('mua','ql'));
create policy ghi on cai_dat for all to authenticated using (vai_tro_toi()='ql') with check (vai_tro_toi()='ql');
create policy ghi on nguoi_dung for all to authenticated using (vai_tro_toi()='ql') with check (vai_tro_toi()='ql');
create policy ghi on kho for all to authenticated using (vai_tro_toi()='ql') with check (vai_tro_toi()='ql');

-- Chỉ Quản lý được duyệt / từ chối đơn
create function chan_duyet() returns trigger language plpgsql as $$
begin
  if new.trang_thai in ('duyet','tuchoi') and old.trang_thai = 'cho' and vai_tro_toi() <> 'ql' then
    raise exception 'Chỉ Quản lý được duyệt hoặc từ chối đơn mua';
  end if;
  if new.trang_thai = 'duyet' and old.trang_thai = 'cho' then new.duyet_boi := auth.uid(); new.duyet_luc := now(); end if;
  return new; end $$;
create trigger chan_duyet before update on don_mua for each row execute function chan_duyet();
