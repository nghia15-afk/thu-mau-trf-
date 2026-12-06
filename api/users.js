import { admin, caller, createAccount } from "../lib/sb.js";

// Quản lý tạo tài khoản cho nhân viên, hoặc đặt lại mật khẩu cho nhân viên quên mật khẩu
export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).end();
  const me = await caller(req);
  if (!me) return res.status(401).json({ code: "session_expired", error: "Chưa đăng nhập" });
  if (me.vai_tro !== "ql") return res.status(403).json({ error: "Chỉ Quản lý được làm việc này" });
  const b = req.body || {};
  if (b.action === "reset") {
    if (!b.id || String(b.password || "").length < 8) return res.status(400).json({ error: "Mật khẩu mới cần ít nhất 8 ký tự" });
    const { error } = await admin().auth.admin.updateUserById(String(b.id), { password: String(b.password) });
    if (error) return res.status(400).json({ error: error.message });
    return res.json({ ok: true });
  }
  try { const id = await createAccount(b); res.json({ id }) }
  catch (e) { res.status(400).json({ error: e.message }) }
}
