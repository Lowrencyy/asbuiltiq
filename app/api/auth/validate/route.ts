import { NextResponse } from "next/server";

const API_BASE =
  process.env.PLANNER_API_BASE_URL ||
  "https://darkseagreen-meerkat-296232.hostingersite.com/api/v1";

export async function POST(request: Request) {
  try {
    const { token } = await request.json();
    if (!token) return NextResponse.json({ ok: false }, { status: 401 });

    // Validate the token against the Laravel /me endpoint
    const res = await fetch(`${API_BASE}/me`, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
    });

    if (!res.ok) return NextResponse.json({ ok: false }, { status: 401 });

    const user = await res.json();

    // Token is valid — set the httpOnly cookie
    const response = NextResponse.json({ ok: true, user });
    response.cookies.set("tvantage_token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    return response;
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
