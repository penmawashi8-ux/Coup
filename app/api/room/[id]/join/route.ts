import { NextResponse } from 'next/server';
import { v4 as uuidv4 } from 'uuid';
import { changeRoom } from '@/lib/store';
import { removeLobbyEntry, updateLobbyPlayerCount } from '@/lib/lobby-store';
import type { GameState, Player } from '@/lib/types';
import { isBadName } from '@/lib/ngName';

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { playerName, password } = await req.json() as { playerName: string; password?: string };

  // 画面側でも止めているが、API を直接叩かれると素通りするのでここでも見る
  if (isBadName(playerName)) {
    return NextResponse.json({ error: 'その名前は使えません。' }, { status: 400 });
  }

  const newPlayerId = uuidv4();
  const newPlayer: Player = {
    id: newPlayerId,
    name: playerName,
    coins: 2,
    hand: [],
    revealed: [],
    isAlive: true,
    isCPU: false,
    connected: true,
  };

  let refused: { error: string; status: number } | null = null;
  let state: GameState | null;
  try {
    state = await changeRoom(id, s => {
      refused = null; // 同時に入った人がいると、読み直してもう一度ここを通る
      if (s.phase !== 'lobby') refused = { error: 'この部屋のゲームは、もう始まっています。', status: 400 };
      else if (s.password && s.password !== (password ?? '')) refused = { error: 'パスワードが違います', status: 403 };
      else if (s.players.filter(p => !p.isCPU).length >= 6) refused = { error: 'この部屋は満員です（6人まで）。', status: 400 };
      if (refused) return null;
      return {
        ...s,
        players: [...s.players.filter(p => !p.isCPU), newPlayer, ...s.players.filter(p => p.isCPU)],
        log: [...s.log, `${playerName} が参加しました。`],
        lastUpdated: Date.now(),
      };
    });
  } catch (e) {
    console.error('[join] failed:', e);
    return NextResponse.json({ error: 'いま通信が混み合っています。少し待ってもう一度押してください。' }, { status: 503 });
  }

  // 始まった部屋や消えた部屋が待合室の一覧に残っていることがある。入れなかったときに、ここで外す。
  if (!state || state.phase !== 'lobby') await removeLobbyEntry(id);
  if (!state) return NextResponse.json({ error: '部屋が見つかりません。コードを確かめてください。' }, { status: 404 });
  const no = refused as { error: string; status: number } | null;
  if (no) return NextResponse.json({ error: no.error }, { status: no.status });

  if (state.isPublic) {
    try { await updateLobbyPlayerCount(id, state.players.filter(p => !p.isCPU).length); } catch { /* non-critical */ }
  }

  return NextResponse.json({ playerId: newPlayerId });
}
