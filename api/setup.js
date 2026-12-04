import { admin, createAccount } from "../lib/sb.js";

// Chỉ dùng được một lần: tạo tài khoản Quản lý đầu tiên khi chưa có người dùng nào
export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).end();
  const { count } = await admin().from("nguoi_dung").select("id", { count: "exact", head: true });
  if (count) return res.status(403).json({ error: "App đã được thiết lập. Hãy đăng nhập." });
  try {
    const { email, password, ho_ten } = req.body || {};
    await createAccount({ email, password, ho_ten, vai_tro: "ql", nhan_bao_cao_sang: true });
    res.json({ ok: true });
  } catch (e) { res.status(400).json({ error: e.message }) }
}
