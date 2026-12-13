import { NextResponse } from "next/server";
import { randomBytes } from "crypto";
export async function GET() {
  const state = randomBytes(16).toString("hex");
  const q = new URLSearchParams({ client_id: process.env.DISCORD_CLIENT_ID, response_type: "code", state,
    redirect_uri: process.env.SITE_URL + "/api/auth/callback", scope: "identify guilds.members.read" });
  const res = NextResponse.redirect("https://discord.com/oauth2/authorize?" + q);
  res.cookies.set("state", state, { httpOnly: true, secure: true, sameSite: "lax", maxAge: 600, path: "/" });
  return res;
}
