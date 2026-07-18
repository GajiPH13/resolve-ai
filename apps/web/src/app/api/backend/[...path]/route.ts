import type { NextRequest } from 'next/server';

async function proxy(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
): Promise<Response> {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL;
  if (!apiUrl)
    return Response.json({ title: 'Server configuration error', status: 500 }, { status: 500 });
  const { path } = await context.params;
  const headers = new Headers(request.headers);
  headers.delete('host');
  const init: RequestInit = {
    method: request.method,
    headers,
    cache: 'no-store',
    redirect: 'manual',
  };
  if (!['GET', 'HEAD'].includes(request.method)) init.body = await request.arrayBuffer();
  return fetch(new URL(`/${path.join('/')}${request.nextUrl.search}`, apiUrl), init);
}
export const GET = proxy;
export const POST = proxy;
export const PATCH = proxy;
export const DELETE = proxy;
