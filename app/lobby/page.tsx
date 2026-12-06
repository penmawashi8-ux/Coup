'use client';
import { useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { Suspense } from 'react';
import type { LobbyEntry } from '@/lib/types';
import { usePolling } from '@/lib/use-polling';

const RANDOM_NAMES = [
  'スパイ', '詐欺師', '公爵', '大使', '伯爵', '革命家',
  '策略家', '陰謀家', 'ブラフ王', '影の支配者', '謀略家', '権力者',
  '怪盗', '錬金術師', '道化師', '占い師', '賭博師',
  '傭兵', '外交官', '黒幕', '影武者', '商人',
  '幻術師', '賢者', '情報屋', '密売人', '監察官',
  '金融家', '貴族', '議員', '密偵',
];
function randomName() {
  return RANDOM_NAMES[Math.floor(Math.random() * RANDOM_NAMES.length)];
}

function LockIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
      <rect x="2.5" y="6" width="9" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.4" />
      <path d="M4.5 6V4.5a2.5 2.5 0 0 1 5 0V6" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      <circle cx="7" cy="9.5" r="1" fill="currentColor" />
    </svg>
  );
}

function GlobeIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
      <circle cx="7" cy="7" r="5.5" stroke="currentColor" strokeWidth="1.4" />
      <ellipse cx="7" cy="7" rx="2.5" ry="5.5" stroke="currentColor" strokeWidth="1.2" />
      <line x1="1.5" y1="7" x2="12.5" y2="7" stroke="currentColor" strokeWidth="1.2" />
    </svg>
  );
}

function LobbyInner() {
  const router = useRouter();
  const [rooms, setRooms] = useState<LobbyEntry[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [name, setName] = useState('');
  const [pendingRoom, setPendingRoom] = useState<LobbyEntry | null>(null);
  const [password, setPassword] = useState('');
  const [codeInput, setCodeInput] = useState('');
  const [error, setError] = useState('');
  const [joining, setJoining] = useState(false);
  const [placeholder] = useState(randomName);

  const fetchRooms = useCallback(async () => {
    try {
      const res = await fetch('/api/lobby', { cache: 'no-store' });
      if (res.ok) setRooms(await res.json());
    } catch { /* silent */ } finally {
      setLoadingList(false);
    }
  }, []);

  // 部屋の一覧は10秒おき。画面が隠れている間は止める。
  // 3秒おきだとタブを開いているだけで1時間1,200回になり、
  // CDNリクエストの無料枠（月100万回）をこれだけで食う。
  // 部屋が並ぶのが数秒遅れても待っている側は困らない。
  usePolling(fetchRooms, 10_000);

  async function doJoin(roomId: string, pw?: string) {
    const playerName = name.trim() || placeholder;
    setJoining(true);
    setError('');
    try {
      const res = await fetch(`/api/room/${roomId}/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerName, password: pw ?? '' }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? 'エラーが発生しました');
        setJoining(false);
        return;
      }
      router.push(`/r/${roomId}?pid=${data.playerId}&online=1`);
    } catch {
      setError('接続エラーが発生しました');
      setJoining(false);
    }
  }

  function handleRoomTap(room: LobbyEntry) {
    setError('');
    if (room.hasPassword) {
      setPendingRoom(room);
      setPassword('');
    } else {
      doJoin(room.id);
    }
  }

  function handleCodeJoin() {
    const code = codeInput.trim().toUpperCase();
    if (!code) { setError('ルームコードを入力してください'); return; }
    doJoin(code);
  }

  const inputCls = 'w-full px-3 py-2.5 rounded text-[#5c4733] text-sm border focus:outline-none focus:border-[rgba(198, 148, 47, 0.7)] transition-colors';
  const inputStyle = { background: 'rgba(255, 243, 214, 0.5)', borderColor: 'rgba(198, 112, 47, 0.4)', color: '#4a3524' };

  return (
    <div className="min-h-screen flex flex-col" style={{ backgroundColor: '#fff3d6', backgroundImage: 'radial-gradient(#f1ddae 2.5px, transparent 2.6px)', backgroundSize: '18px 18px' }}>
      {/* Spotlight */}
      <div className="fixed inset-0 pointer-events-none" style={{
        background: 'radial-gradient(ellipse 80% 40% at 50% -5%, rgba(198, 112, 47, 0.28) 0%, transparent 60%)',
      }} />

      <div className="relative z-10 w-full max-w-sm mx-auto px-5 pt-8 pb-12 flex flex-col gap-5">

        {/* Header */}
        <div className="flex items-center gap-3">
          <button
            onClick={() => router.push('/')}
            className="text-xs px-3 py-1.5 rounded shrink-0"
            style={{ color: '#5c4733', border: '1px solid rgba(198, 112, 47, 0.3)', background: '#fffaf0' }}
          >
            ← 戻る
          </button>
          <h1 className="font-bold text-lg" style={{ color: '#5c4733' }}>参加待ちルーム</h1>
        </div>

        {/* Name */}
        <div>
          <label className="block mb-1.5 text-xs" style={{ color: '#5c4733' }}>
            あなたの名前（空欄でランダム）
          </label>
          <input
            value={name}
            onChange={e => setName(e.target.value)}
            placeholder={placeholder}
            className={inputCls}
            style={inputStyle}
          />
        </div>

        {/* Room list */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold" style={{ color: '#5c4733' }}>
              オープンルーム
            </span>
            <span className="text-xs" style={{ color: '#5c4733' }}>3秒ごとに更新</span>
          </div>

          {loadingList ? (
            <div className="py-10 text-center text-xs" style={{ color: '#5c4733' }}>
              読み込み中...
            </div>
          ) : rooms.length === 0 ? (
            <div
              className="py-10 text-center rounded"
              style={{ background: '#fffaf0', border: '2.5px solid #4a3524', boxShadow: '3px 3px 0 #4a3524' }}
            >
              <p className="text-sm mb-1" style={{ color: '#5c4733' }}>参加待ちのルームがありません</p>
              <p className="text-xs" style={{ color: '#5c4733' }}>ルームを作成して友達を招待しよう</p>
            </div>
          ) : (
            <div className="space-y-2">
              {rooms.map(room => (
                <button
                  key={room.id}
                  onClick={() => handleRoomTap(room)}
                  disabled={joining}
                  className="w-full flex items-center gap-3 px-4 py-3 rounded text-left transition-colors disabled:opacity-50 group"
                  style={{ background: '#fffaf0', border: '1px solid rgba(198, 112, 47, 0.4)' }}
                >
                  {/* Lock / globe icon */}
                  <span
                    className="shrink-0 w-7 h-7 flex items-center justify-center rounded-full"
                    style={{
                      background: room.hasPassword ? 'rgba(198, 101, 47, 0.3)' : 'rgba(47, 86, 198, 0.3)',
                      color: room.hasPassword ? '#c68e2f' : '#2f73c6',
                    }}
                  >
                    {room.hasPassword ? <LockIcon /> : <GlobeIcon />}
                  </span>

                  <div className="flex-1 min-w-0">
                    <div className="font-semibold text-sm truncate" style={{ color: '#5c4733' }}>
                      {room.hostName} のルーム
                    </div>
                    <div className="text-xs mt-0.5" style={{ color: '#5c4733' }}>
                      参加中 {room.playerCount} 人
                      {room.hasPassword && <span className="ml-2" style={{ color: '#5c4733' }}>🔒 パスワード有</span>}
                    </div>
                  </div>

                  <span
                    className="shrink-0 text-xs font-bold px-3 py-1.5 rounded"
                    style={{ background: 'rgba(198, 112, 47, 0.4)', color: '#5c4733', border: '1px solid rgba(198, 112, 47, 0.55)' }}
                  >
                    参加
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Divider */}
        <div className="flex items-center gap-3">
          <div className="flex-1 h-px" style={{ background: 'rgba(198, 101, 47, 0.35)' }} />
          <span className="text-xs" style={{ color: '#5c4733' }}>またはコードで参加</span>
          <div className="flex-1 h-px" style={{ background: 'rgba(198, 101, 47, 0.35)' }} />
        </div>

        {/* Direct code join */}
        <div className="flex gap-2">
          <input
            value={codeInput}
            onChange={e => setCodeInput(e.target.value.toUpperCase())}
            placeholder="ルームコード (例: A1B2C3)"
            className={`${inputCls} font-mono tracking-widest text-center`}
            style={inputStyle}
            onKeyDown={e => e.key === 'Enter' && handleCodeJoin()}
          />
          <button
            onClick={handleCodeJoin}
            disabled={joining}
            className="px-4 rounded font-bold text-sm shrink-0 disabled:opacity-50"
            style={{ background: 'rgba(47, 198, 103, 0.7)', color: '#4a3524', border: '1px solid rgba(47, 198, 102, 0.35)' }}
          >
            →
          </button>
        </div>

        {error && <p className="text-sm text-center" style={{ color: '#c62f2f' }}>{error}</p>}
      </div>

      {/* Password modal */}
      {pendingRoom && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center"
          style={{ background: 'rgba(255, 243, 214, 0.72)' }}
          onClick={() => { setPendingRoom(null); setError(''); }}
        >
          <div
            className="rounded-t-2xl sm:rounded-2xl w-full sm:max-w-sm p-6 space-y-4"
            style={{ background: '#f8eccf', border: '1px solid rgba(198, 112, 47, 0.4)' }}
            onClick={e => e.stopPropagation()}
          >
            <div>
              <h2 className="font-bold text-base mb-1" style={{ color: '#5c4733' }}>🔒 パスワードを入力</h2>
              <p className="text-xs" style={{ color: '#5c4733' }}>
                {pendingRoom.hostName} のルームはパスワードで保護されています
              </p>
            </div>
            <input
              value={password}
              onChange={e => setPassword(e.target.value)}
              type="password"
              placeholder="パスワード"
              autoFocus
              className={inputCls}
              style={inputStyle}
              onKeyDown={e => e.key === 'Enter' && doJoin(pendingRoom.id, password)}
            />
            {error && <p className="text-sm" style={{ color: '#c62f2f' }}>{error}</p>}
            <div className="flex gap-2 pt-1">
              <button
                onClick={() => { setPendingRoom(null); setError(''); }}
                className="flex-1 py-2.5 rounded text-sm"
                style={{ background: '#fffaf0', border: '2.5px solid #4a3524', boxShadow: '3px 3px 0 #4a3524', color: '#5c4733' }}
              >
                キャンセル
              </button>
              <button
                onClick={() => doJoin(pendingRoom.id, password)}
                disabled={joining || !password}
                className="flex-1 py-2.5 rounded font-bold text-sm disabled:opacity-50"
                style={{ background: 'rgba(198, 112, 47, 0.75)', color: '#4a3524', border: '1px solid rgba(198, 156, 47, 0.3)' }}
              >
                {joining ? '参加中...' : '参加する'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function LobbyPage() {
  return (
    <Suspense>
      <LobbyInner />
    </Suspense>
  );
}
