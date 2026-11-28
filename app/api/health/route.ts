import { authBackend } from '@/lib/auth-backend';

export async function GET() {
  const upstream = await authBackend('/health');
  return Response.json(
    { status: upstream.ok ? 'ok' : 'unavailable' },
    { status: upstream.ok ? 200 : 503, headers: { 'Cache-Control': 'no-store' } },
  );
}
