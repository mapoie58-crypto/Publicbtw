import { NextResponse } from "next/server";
import { sign } from "../../../../lib/server";
export async function GET(req) {
  const home = (e) => NextResponse.redirect(process.env.SITE_URL + (e ? "/?erreur=" + e : "/"));
  const p = req.nextUrl.searchParams;
  if (!p.get("state") || p.get("state") !== req.cookies.get("state")?.value) return home("connexion");
  const t = await fetch("https://discord.com/api/oauth2/token", { method: "POST", body: new URLSearchParams({
    client_id: process.env.DISCORD_CLIENT_ID, client_secret: process.env.DISCORD_CLIENT_SECRET,
    grant_type: "authorization_code", code: p.get("code") || "", redirect_uri: process.env.SITE_URL + "/api/auth/callback" }) });
  if (!t.ok) return home("connexion");
  const { access_token } = await t.json();
  const m = await fetch(`https://discord.com/api/users/@me/guilds/${process.env.DISCORD_GUILD_ID}/member`,
    { headers: { Authorization: "Bearer " + access_token } });
  if (!m.ok) return home("serveur");
  const member = await m.json();
  const res = home();
  res.cookies.set("session", await sign({ id: member.user.id, staff: member.roles.includes(process.env.DISCORD_STAFF_ROLE_ID) }),
    { httpOnly: true, secure: true, sameSite: "lax", maxAge: 7200, path: "/" });
  res.cookies.delete("state");
  return res;
}
