import type { NextRequest } from 'next/server';
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
): Promise<Response> {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL;
  if (!apiUrl)
    return Response.json({ title: 'Server configuration error', status: 500 }, { status: 500 });
  const { path } = await context.params;
  const headers = new Headers(request.headers);
  headers.delete('host');
  return fetch(new URL(`/${path.join('/')}${request.nextUrl.search}`, apiUrl), {
    headers,
    cache: 'no-store',
  });
}
