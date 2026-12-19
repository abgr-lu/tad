// src/app/admin/layout.jsx
import { query } from "@/lib/db";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import AdminShell from "./AdminShell";

export default async function AdminLayout({ children }) {
  const cookieStore = await cookies();
  const token = cookieStore.get("session_token")?.value;

  const res = await query(
    "SELECT u.super FROM users u JOIN sessions s ON u.id = s.user_id WHERE s.session_token = $1",
    [token]
  );

  if (!res.rows[0]?.super) {
    redirect("/dashboard");
  }

  return <AdminShell>{children}</AdminShell>;
}