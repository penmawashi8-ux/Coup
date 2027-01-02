// オンラインの部屋の置き場所（Firebase Realtime Database）。
//
// Vercel Blob は書き込みが月2,000回までで、1局に50〜150回使うオンライン対戦では
// 20局ほどで止まってしまう。Firebase には書き込みの回数の上限がない。
//
// サーバーから REST で読み書きする。画面は今までどおり /api に聞きに来るだけなので、
// Firebase の「同時につながる数」は使わない。
//
//   coup/rooms/<部屋>  … { rev: 何回目の書き込みか, t: 最後に進んだ時刻, s: 盤面のJSON }
//   coup/lobby/<部屋>  … 待っている部屋の一覧（1部屋に1つなので、更新が重なっても消えない）
//   coup/made/<部屋>   … 作った時刻だけ。古い部屋を探して消すため
//
// 盤面を文字列で持つのは、Firebase が空の配列と null を消してしまうため。

import type { GameState, LobbyEntry } from './types';

const LIVE_URL = 'https://boardgamecat-6d448-default-rtdb.asia-southeast1.firebasedatabase.app';
// 手元で動かすときは、ROOM_DB_URL があるときだけ使う（本番の部屋に混ぜない）
const DB = process.env.ROOM_DB_URL ?? (process.env.VERCEL_ENV === 'production' ? LIVE_URL : '');
const NS = process.env.ROOM_DB_NS ? `ns=${process.env.ROOM_DB_NS}` : '';
const TIMEOUT_MS = 4000;
const DAY = 24 * 60 * 60 * 1000;

/** 保存先につながらない・断られた。部屋が無いこと（null）とは区別する */
export class StoreDownError extends Error {}

export const firebaseOn = () => DB !== '';

/** Firebase に置いた部屋は、コードの頭が K。今までの部屋は 0〜9・A〜F で始まる */
export const isFirebaseRoom = (id: string) => /^K[0-9A-F]{5}$/.test(id);

async function call(path: string, query = '', init: RequestInit = {}): Promise<Response> {
  const q = [query, NS].filter(Boolean).join('&');
  const url = `${DB}/coup/${path}.json${q ? `?${q}` : ''}`;
  const get = !init.method || init.method === 'GET';
  // 読むだけなら、もう一度だけやり直しても害がない
  for (let left = get ? 1 : 0; ; left--) {
    try {
      const res = await fetch(url, { cache: 'no-store', ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
      if (res.ok || res.status === 412) return res;
      if (res.status < 500 || left <= 0) throw new StoreDownError(`${res.status} ${path}`);
    } catch (e) {
      if (e instanceof StoreDownError) throw e;
      if (left <= 0) throw new StoreDownError(`${String(e)} ${path}`);
    }
  }
}

const pack = (state: GameState, rev: number) =>
  JSON.stringify({ rev, t: Date.now(), s: JSON.stringify({ ...state, rev }) });

/** 新しい部屋を作る。同じコードの部屋があれば false */
export async function fbCreate(id: string, state: GameState): Promise<boolean> {
  // 先に一覧へ書く。逆だと、途中で切れたときに片づけられない部屋が残る
  await call(`made/${id}`, '', { method: 'PUT', body: String(Date.now()) });
  const res = await call(`rooms/${id}`, '', { method: 'PUT', body: pack(state, 1), headers: { 'if-match': 'null_etag' } });
  return res.ok;
}

export async function fbGet(id: string): Promise<{ state: GameState; etag: string } | null> {
  const res = await call(`rooms/${id}`, '', { headers: { 'X-Firebase-ETag': 'true' } });
  const d = await res.json() as { s?: string } | null;
  if (!d?.s) return null;
  return { state: JSON.parse(d.s) as GameState, etag: res.headers.get('etag') ?? '' };
}

/** 何回目の書き込みかだけを読む。盤面が変わっていないかを、小さい通信で確かめるため */
export async function fbRev(id: string): Promise<number | null> {
  return await (await call(`rooms/${id}/rev`)).json() as number | null;
}

/** 読んだときから誰も書いていなければ書く。先を越されていたら null */
export async function fbReplace(id: string, state: GameState, etag: string): Promise<GameState | null> {
  const rev = (state.rev ?? 0) + 1;
  const res = await call(`rooms/${id}`, '', { method: 'PUT', body: pack(state, rev), headers: { 'if-match': etag } });
  return res.ok ? { ...state, rev } : null;
}

type LobbyRow = { n: string; c: number; p: boolean; t: number };

export async function fbLobbyList(since: number): Promise<LobbyEntry[]> {
  const rows = await (await call('lobby', `orderBy="t"&startAt=${since}`)).json() as Record<string, LobbyRow> | null;
  return Object.entries(rows ?? {}).map(([id, r]) => ({
    id, hostName: r.n, playerCount: r.c, hasPassword: r.p, createdAt: r.t,
  }));
}

export async function fbLobbyPut(e: LobbyEntry): Promise<void> {
  const row: LobbyRow = { n: e.hostName.slice(0, 60), c: e.playerCount, p: e.hasPassword, t: e.createdAt };
  await call(`lobby/${e.id}`, '', { method: 'PUT', body: JSON.stringify(row) });
}

/** 人数だけ直す。もう一覧から消えた部屋を、作り直さない */
export async function fbLobbyCount(id: string, count: number): Promise<void> {
  const res = await call(`lobby/${id}`, '', { headers: { 'X-Firebase-ETag': 'true' } });
  const row = await res.json() as LobbyRow | null;
  if (!row) return;
  await call(`lobby/${id}`, '', {
    method: 'PUT', body: JSON.stringify({ ...row, c: count }), headers: { 'if-match': res.headers.get('etag') ?? '' },
  });
}

export async function fbLobbyRemove(id: string): Promise<void> {
  await call(`lobby/${id}`, '', { method: 'DELETE' });
}

/** 1日以上だれも手を進めていない部屋と、その一覧を消す。部屋を作ったときに少しずつ */
export async function fbRemoveOld(now = Date.now()): Promise<number> {
  const old = now - DAY;
  const res = await call('made', `orderBy="$value"&endAt=${old}&limitToFirst=30`);
  const ids = Object.keys(await res.json() as Record<string, number> | null ?? {});
  const done = await Promise.all(ids.map(async id => {
    // 作ったのは前でも、まだ遊んでいるかもしれない
    const last = await (await call(`rooms/${id}/t`)).json() as number | null;
    if (last && last > old) return 0;
    await call(`rooms/${id}`, '', { method: 'DELETE' });
    await call(`lobby/${id}`, '', { method: 'DELETE' });
    await call(`made/${id}`, '', { method: 'DELETE' });
    return 1;
  }));
  return done.filter(Boolean).length;
}
