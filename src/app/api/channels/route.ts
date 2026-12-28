import { NextRequest, NextResponse } from 'next/server';
import { addChannel, deleteChannel, getAllChannels } from '@/lib/db';

export async function GET() {
  try {
    const channels = await getAllChannels();
    return NextResponse.json({ ok: true, channels });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to load channels';
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const channelId = String(body.channelId || '').trim();
    const name = String(body.name || '').trim();

    if (!channelId || !name) {
      return NextResponse.json(
        { ok: false, error: 'Both channelId (e.g., UCsBjURrPoezykLs9EqgamOA) and name are required.' },
        { status: 400 }
      );
    }

    const channel = await addChannel(channelId, name);
    return NextResponse.json({ ok: true, channel });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to add channel';
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const channelId = searchParams.get('channelId');

    if (!channelId) {
      return NextResponse.json({ ok: false, error: 'channelId query param required' }, { status: 400 });
    }

    await deleteChannel(channelId);
    return NextResponse.json({ ok: true });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to delete channel';
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
