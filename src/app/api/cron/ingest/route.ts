import { NextRequest, NextResponse } from 'next/server';
import { runIngestionPipeline } from '@/lib/pipeline';

export const maxDuration = 60;

export async function GET(req: NextRequest) {
  const authHeader = req.headers.get('authorization');
  const cronSecret = process.env.CRON_SECRET;

  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const report = await runIngestionPipeline(2);
    return NextResponse.json({ ok: true, report });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Pipeline failed';
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  return GET(req);
}
