import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { demoAdminId, isDemo, UserError } from "./config";
import { database } from "./db";
import { cookieOptions, getBrowser, limitRequest, privateCookie, sameValue, signValue, verifyValue } from "./session";

async function authClient() {
  const jar = await cookies();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("Supabase authentication is not configured.");
  return createServerClient(url, key, { cookies: {
    getAll: () => jar.getAll(),
    setAll: entries => {
      try { for (const { name, value, options } of entries) jar.set(name, value, options); }
      catch { /* the admin proxy persists refreshed credentials before rendering */ }
    },
  } });
}

async function active(id: string) {
  const [row] = await database().query<{ active: boolean }>("select active from foxeco.admin_users where user_id=$1", [id]);
  return row?.active === true;
}

export async function getAdmin() {
  if (isDemo()) {
    const raw = verifyValue("demo-admin", (await cookies()).get(privateCookie)?.value);
    return raw && Number(raw) > Date.now() && await active(demoAdminId) ? demoAdminId : null;
  }
  const { data } = await (await authClient()).auth.getUser();
  const user = data.user;
  return user && await active(user.id) ? user.id : null;
}

export async function requireAdmin() {
  const admin = await getAdmin();
  if (!admin) throw new UserError("Phiên BTC đã hết hạn hoặc tài khoản chưa được cấp quyền.");
  return admin;
}

export async function adminSignIn(email: string, password: string) {
  await limitRequest("admin-login", await getBrowser(), 8, 25);
  const message = "Email, mật khẩu hoặc quyền truy cập BTC chưa hợp lệ.";
  if (isDemo()) {
    if (email === "btc@example.test" && process.env.FOX_DEMO_ADMIN_PASSWORD &&
        sameValue(password, process.env.FOX_DEMO_ADMIN_PASSWORD) && await active(demoAdminId)) {
      const seconds = 60 * 60 * 8;
      (await cookies()).set(privateCookie, signValue("demo-admin", String(Date.now() + seconds * 1000)), cookieOptions(seconds));
      return;
    }
    throw new UserError(message);
  }
  const client = await authClient();
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error || !data.user) throw new UserError(message);
  if (!await active(data.user.id)) {
    await client.auth.signOut({ scope: "local" });
    throw new UserError(message);
  }
}

export async function adminSignOut() {
  if (isDemo()) (await cookies()).delete(privateCookie);
  else await (await authClient()).auth.signOut({ scope: "local" });
}
