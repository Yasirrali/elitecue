import { getToken } from "next-auth/jwt";
import { NextResponse, type NextRequest } from "next/server";

export async function proxy(request: NextRequest) {
  // Look for the cookie the browser actually has. By default the name is guessed from
  // NEXTAUTH_URL, so a wrong value there sends signed-in people back to the login page.
  const secureCookie = request.cookies.getAll().some(({ name }) => name.startsWith("__Secure-next-auth.session-token"));
  const token = await getToken({
    req: request,
    secureCookie,
    secret: process.env.NEXTAUTH_SECRET ?? process.env.AUTH_SECRET,
  });
  if (token) return NextResponse.next();

  if (request.nextUrl.pathname.startsWith("/api/admin/")) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  const loginUrl = new URL("/login", request.url);
  loginUrl.searchParams.set("next", `${request.nextUrl.pathname}${request.nextUrl.search}`);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: ["/admin/:path*", "/api/admin/:path*"],
};
