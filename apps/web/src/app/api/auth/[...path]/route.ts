import type { NextRequest } from 'next/server';
const apiUrl = process.env.NEXT_PUBLIC_API_URL;
async function proxy(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
): Promise<Response> {
  if (!apiUrl)
    return Response.json({ title: 'Server configuration error', status: 500 }, { status: 500 });
  const { path } = await context.params;
  const target = new URL(`/api/auth/${path.join('/')}${request.nextUrl.search}`, apiUrl);
  const headers = new Headers(request.headers);
  headers.delete('host');
  const init: RequestInit = { method: request.method, headers, redirect: 'manual' };
  if (!['GET', 'HEAD'].includes(request.method)) init.body = await request.arrayBuffer();
  return fetch(target, init);
}
export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
export const PATCH = proxy;
export const DELETE = proxy;
