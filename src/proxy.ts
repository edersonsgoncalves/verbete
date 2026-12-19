import { NextRequest, NextResponse } from 'next/server';

// Next 16: proxy.ts substitui o antigo middleware.ts.
// Aqui só checamos presença de sessão (o JWT é verificado de verdade
// nas rotas API e na página do admin — isso aqui é a primeira barreira).
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname.startsWith('/admin')) {
    const hasSession = request.cookies.has('authjs.session-token') ||
      request.cookies.has('__Secure-authjs.session-token');
    if (!hasSession) {
      const url = request.nextUrl.clone();
      url.pathname = '/auth';
      url.searchParams.set('callbackUrl', pathname);
      return NextResponse.redirect(url);
    }
  }
  return NextResponse.next();
}

export const config = {
  matcher: ['/admin/:path*'],
};
