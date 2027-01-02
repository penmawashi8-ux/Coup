import { NextResponse } from 'next/server';
import { getRoom } from '@/lib/store';
import { fbRev, firebaseOn, isFirebaseRoom } from '@/lib/firebase-rooms';

// ?rev= に手元の盤面の番号を付けてもらい、進んでいなければ中身なし（204）で返す。
// 1.5秒ごとに聞きに来るので、毎回盤面を丸ごと読むと通信量がすぐふくらむ。
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const have = Number(new URL(req.url).searchParams.get('rev'));
  try {
    if (have > 0 && firebaseOn() && isFirebaseRoom(id) && await fbRev(id) === have) {
      return new NextResponse(null, { status: 204 });
    }
    const state = await getRoom(id);
    if (!state) return NextResponse.json({ error: '部屋が見つかりません。' }, { status: 404 });
    return NextResponse.json(state);
  } catch (e) {
    console.error('[room] read failed:', e);
    return NextResponse.json({ error: 'いま通信が混み合っています。少し待ってください。' }, { status: 503 });
  }
}
