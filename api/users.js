import { caller, createAccount } from "../lib/sb.js";

// Quản lý tạo tài khoản cho nhân viên
export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).end();
  const me = await caller(req);
  if (!me) return res.status(401).json({ code: "session_expired", error: "Chưa đăng nhập" });
  if (me.vai_tro !== "ql") return res.status(403).json({ error: "Chỉ Quản lý được tạo tài khoản" });
  try { const id = await createAccount(req.body || {}); res.json({ id }) }
  catch (e) { res.status(400).json({ error: e.message }) }
}
