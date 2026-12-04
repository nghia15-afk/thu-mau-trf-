import { createClient } from "@supabase/supabase-js";

export const admin = () => createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });

// Người dùng đang gọi (từ token đăng nhập), kèm hồ sơ vai trò
export async function caller(req) {
  const token = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const a = admin();
  const { data, error } = await a.auth.getUser(token);
  if (error || !data?.user) return null;
  const { data: p } = await a.from("nguoi_dung").select("*").eq("id", data.user.id).maybeSingle();
  return p || null;
}

export async function createAccount({ email, password, ho_ten, vai_tro, nhan_bao_cao_sang }) {
  if (!email || !password || String(password).length < 8 || !ho_ten) throw new Error("Cần họ tên, email và mật khẩu ít nhất 8 ký tự");
  if (!["kho", "mua", "ql"].includes(vai_tro)) throw new Error("Vai trò không hợp lệ");
  const a = admin();
  const { data, error } = await a.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw new Error(/already/i.test(error.message) ? "Email này đã có tài khoản" : error.message);
  const { data: kho } = await a.from("kho").select("id").order("id").limit(1).maybeSingle();
  const { error: e2 } = await a.from("nguoi_dung").insert({ id: data.user.id, ho_ten: String(ho_ten).slice(0, 120), email, vai_tro, kho_id: kho?.id ?? null, nhan_bao_cao_sang: !!nhan_bao_cao_sang });
  if (e2) { await a.auth.admin.deleteUser(data.user.id); throw new Error(e2.message) }
  return data.user.id;
}
