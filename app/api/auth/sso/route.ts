import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const API_BASE =
  process.env.PLANNER_API_BASE_URL ||
  "https://darkseagreen-meerkat-296232.hostingersite.com/api/v1";

// GET /api/auth/sso?token=SANCTUM_TOKEN&next=/
// Called from the Laravel backend with the user's current Sanctum token.
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const token = searchParams.get("token");
  const next = searchParams.get("next") || "/";

  if (!token) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  try {
    const res = await fetch(`${API_BASE}/me`, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
    });

    if (!res.ok) {
      // Tell the login page to clear the stale token from localStorage
      return NextResponse.redirect(new URL("/login?clear=1", request.url));
    }

    // Token valid — set cookie and redirect into the app
    const response = NextResponse.redirect(new URL(next, request.url));
    response.cookies.set("tvantage_token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    return response;
  } catch {
    return NextResponse.redirect(new URL("/login", request.url));
  }
}
