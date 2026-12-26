import { NextResponse } from 'next/server';
import { v4 as uuidv4 } from 'uuid';
import { getRoom, setRoom } from '@/lib/store';
import { removeLobbyEntry, updateLobbyPlayerCount } from '@/lib/lobby-store';
import type { Player } from '@/lib/types';
import { isBadName } from '@/lib/ngName';

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { playerName, password } = await req.json() as { playerName: string; password?: string };

  // 画面側でも止めているが、API を直接叩かれると素通りするのでここでも見る
  if (isBadName(playerName)) {
    return NextResponse.json({ error: 'その名前は使えません。' }, { status: 400 });
  }

  const state = await getRoom(id);
  // 待合室の一覧は1つの索引を読んで書き戻す方式なので、更新が重なると、始まった部屋や
  // 消えた部屋が一覧に残ることがある。入れなかったときに、ここで一覧から外す。
  if (!state || state.phase !== 'lobby') {
    await removeLobbyEntry(id);
    return state
      ? NextResponse.json({ error: 'この部屋のゲームは、もう始まっています。' }, { status: 400 })
      : NextResponse.json({ error: '部屋が見つかりません。コードを確かめてください。' }, { status: 404 });
  }

  if (state.password && state.password !== (password ?? '')) {
    return NextResponse.json({ error: 'パスワードが違います' }, { status: 403 });
  }

  if (state.players.filter(p => !p.isCPU).length >= 6) {
    return NextResponse.json({ error: 'この部屋は満員です（6人まで）。' }, { status: 400 });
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

  const humanPlayers = state.players.filter(p => !p.isCPU);
  const cpuPlayers = state.players.filter(p => p.isCPU);
  const newHumanCount = humanPlayers.length + 1;

  const updated = {
    ...state,
    players: [...humanPlayers, newPlayer, ...cpuPlayers],
    log: [...state.log, `${playerName} が参加しました。`],
    lastUpdated: Date.now(),
  };

  await setRoom(id, updated);

  if (state.isPublic) {
    try { await updateLobbyPlayerCount(id, newHumanCount); } catch { /* non-critical */ }
  }

  return NextResponse.json({ playerId: newPlayerId });
}
