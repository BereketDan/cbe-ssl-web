import type { NextRequest } from 'next/server';
import { postBackendAuth } from '@/lib/auth-gateway';

export async function POST(request: NextRequest, { params }: { params: Promise<{ action: string }> }) {
  return postBackendAuth(request, (await params).action);
}
