import { NextResponse } from "next/server";

const API_BASE =
  process.env.PLANNER_API_BASE_URL ||
  "https://darkseagreen-meerkat-296232.hostingersite.com/api/v1";

export async function POST(request: Request) {
  try {
    const { email, password } = await request.json();

    const res = await fetch(`${API_BASE}/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ email, password }),
    });

    const data = await res.json();

    if (!res.ok) {
      return NextResponse.json(
        { message: data.message || "Invalid credentials." },
        { status: res.status },
      );
    }

    // Set httpOnly cookie so middleware can read it
    const response = NextResponse.json({
      user: data.user,
      token: data.token, // returned so client can store for auto-restore
    });

    response.cookies.set("tvantage_token", data.token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7, // 7 days
    });

    return response;
  } catch {
    return NextResponse.json({ message: "Server error." }, { status: 500 });
  }
}
