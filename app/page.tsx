'use client';
import { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import CoupHeroImage from '@/components/CoupHeroImage';
import RulesModal from '@/components/RulesModal';
import { saveLocalState } from '@/lib/local-room';
import type { GameState } from '@/lib/types';
import { nameError } from '@/lib/ngName';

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

// /api/room が返しうる項目。Record<string, string> にしていたが、
// state（オブジェクト）を受け取るようになったので実体に合わせる。
interface ApiResponse {
  roomId?: string;
  playerId?: string;
  state?: GameState;
  error?: string;
  lobbyError?: string;
}

async function apiPost(url: string, body: unknown): Promise<{ ok: boolean; data: ApiResponse }> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  let data: ApiResponse = {};
  try { data = await res.json(); } catch { /* non-JSON error body */ }
  return { ok: res.ok, data };
}

function IconSwords() {
  return (
    <svg width="26" height="26" viewBox="0 0 26 26" fill="none" xmlns="http://www.w3.org/2000/svg">
      <line x1="3" y1="3" x2="23" y2="23" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <line x1="23" y1="3" x2="3" y2="23" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <line x1="3" y1="7" x2="7" y2="3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <line x1="19" y1="3" x2="23" y2="7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <circle cx="13" cy="13" r="2.5" fill="currentColor" opacity="0.5" />
    </svg>
  );
}

function IconPlayers() {
  return (
    <svg width="26" height="26" viewBox="0 0 26 26" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="9" cy="9" r="4" stroke="currentColor" strokeWidth="1.8" />
      <path d="M2,22 C2,17.6 5.1,14 9,14 C12.9,14 16,17.6 16,22" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="18" cy="9" r="3" stroke="currentColor" strokeWidth="1.5" opacity="0.7" />
      <path d="M15,22 C15.5,18.8 16.6,16.5 18,15.5 C19.4,14.5 21,14.8 22,16 C23,17.2 24,19.2 24,22" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity="0.7" />
    </svg>
  );
}

function IconDoor() {
  return (
    <svg width="26" height="26" viewBox="0 0 26 26" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="6" y="3" width="14" height="20" rx="1.5" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="17" cy="13" r="1.5" fill="currentColor" />
      <path d="M13,13 L20,13 M17,10 L20,13 L17,16" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function IconBook() {
  return (
    <svg width="26" height="26" viewBox="0 0 26 26" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M4 5.5 C7 4.5 10 4.5 13 5.5 L13 21.5 C10 20.5 7 20.5 4 21.5 Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M22 5.5 C19 4.5 16 4.5 13 5.5 L13 21.5 C16 20.5 19 20.5 22 21.5 Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
    </svg>
  );
}

function MenuButton({ onClick, icon, label, sub }: {
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
  sub: string;
}) {
  return (
    <button
      onClick={onClick}
      className="w-full relative group flex items-center gap-4 px-5 py-4 transition-colors"
      style={{
        background: '#fffaf0',
        border: '1px solid rgba(198, 112, 47, 0.55)',
      }}
    >
      {/* Corner marks */}
      <span className="absolute top-[-1px] left-[-1px] w-3 h-3 border-t-2 border-l-2 border-[#4a3524] pointer-events-none" />
      <span className="absolute top-[-1px] right-[-1px] w-3 h-3 border-t-2 border-r-2 border-[#4a3524] pointer-events-none" />
      <span className="absolute bottom-[-1px] left-[-1px] w-3 h-3 border-b-2 border-l-2 border-[#4a3524] pointer-events-none" />
      <span className="absolute bottom-[-1px] right-[-1px] w-3 h-3 border-b-2 border-r-2 border-[#4a3524] pointer-events-none" />
      {/* Hover overlay */}
      <span className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none"
        style={{ background: 'rgba(198, 112, 47, 0.08)' }} />

      <span className="text-[#5c4733] shrink-0 relative z-10">{icon}</span>
      <span className="flex-1 text-left relative z-10">
        <span className="block font-bold text-base text-[#5c4733] tracking-wide">{label}</span>
        <span className="block text-xs mt-0.5 text-balance" style={{ color: '#5c4733' }}>{sub}</span>
      </span>
      <span className="text-[#5c4733] text-xs relative z-10">◆</span>
    </button>
  );
}

function HomeInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [mode, setMode] = useState<'menu' | 'cpu' | 'online_create'>('menu');
  const [showRules, setShowRules] = useState(false);
  const [roomPassword, setRoomPassword] = useState('');
  const [name, setName] = useState('');
  const [totalPlayers, setTotalPlayers] = useState(2);
  const [skipTimeoutSec, setSkipTimeoutSec] = useState(60);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    // Redirect legacy ?join= share links straight to the lobby page
    const join = searchParams.get('join');
    if (join) router.push(`/lobby`);
  }, [searchParams, router]);

  // 下ネタの名前は、同じ部屋の人の画面にそのまま出てしまうので入力の時点で止める
  const nameNg = nameError(name);

  function resolvedName() {
    return name.trim() || randomName();
  }

  async function startCPUGame() {
    if (nameNg) { setError(nameNg); return; }
    setLoading(true);
    setError('');
    const cpuCount = totalPlayers - 1;
    const { ok, data } = await apiPost('/api/room', {
      playerName: resolvedName(),
      cpuCount,
      mode: 'cpu',
    });
    setLoading(false);
    if (!ok) { setError(data.error ?? 'エラーが発生しました'); return; }
    // 作った部屋の状態をこのタブに控えてから移動する。
    // blob が止まっていてサーバー側から部屋を引けない場合でも、
    // これがあればゲームを始められる。
    if (data.roomId && data.state) saveLocalState(data.roomId, data.state);
    router.push(`/r/${data.roomId}?pid=${data.playerId}`);
  }

  async function createOnlineRoom() {
    if (nameNg) { setError(nameNg); return; }
    setLoading(true);
    setError('');
    const { ok, data } = await apiPost('/api/room', {
      playerName: resolvedName(),
      mode: 'online',
      password: roomPassword.trim() || undefined,
      skipTimeoutSec: skipTimeoutSec > 0 ? skipTimeoutSec : undefined,
    });
    setLoading(false);
    if (!ok) { setError(data.error ?? 'エラーが発生しました'); return; }
    if (data.lobbyError) {
      // Show error for diagnostics, but still allow entering the room
      setError(`[診断] ロビー登録失敗: ${data.lobbyError}`);
      // Navigate anyway after a short delay so error is visible
      setTimeout(() => router.push(`/r/${data.roomId}?pid=${data.playerId}&online=1`), 4000);
      return;
    }
    router.push(`/r/${data.roomId}?pid=${data.playerId}&online=1`);
  }

  const PLAYER_OPTIONS = [2, 3, 4, 5, 6];

  const inputCls = "w-full px-3 py-2.5 rounded text-[#5c4733] text-sm border focus:outline-none focus:border-[#4a3524] transition-colors";
  const inputStyle = { background: 'rgba(255, 243, 214, 0.5)', borderColor: 'rgba(198, 112, 47, 0.4)', color: '#4a3524' };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center relative overflow-hidden"
      style={{ backgroundColor: '#fff3d6', backgroundImage: 'radial-gradient(#f1ddae 2.5px, transparent 2.6px)', backgroundSize: '18px 18px' }}>

      {/* Spotlight beam */}
      <div className="absolute inset-0 pointer-events-none" style={{
        background: 'rgba(198, 101, 47, 0.15)',
      }} />

      <div className="relative z-10 w-full max-w-sm px-5 flex flex-col items-center"
        style={{ paddingTop: mode === 'menu' ? '2rem' : '1.5rem', paddingBottom: '2rem' }}>

        {/* ── MENU ── */}
        {mode === 'menu' && (<>
          {/* Hero card */}
          <div style={{ transform: 'rotate(-6deg)', marginBottom: '1.5rem' }}>
            <CoupHeroImage />
          </div>

          {/* Title */}
          <h1
            data-embed-hide
            className="font-black tracking-[0.25em] leading-none"
            style={{
              fontSize: '3.4rem',
              color: '#5c4733',
              textShadow: '0 0 32px rgba(198, 128, 47, 0.7), 0 0 70px rgba(198, 112, 47, 0.35)',
            }}
          >
            謀略
          </h1>

          {/* Subtitle */}
          <div className="flex items-center w-full gap-3 mt-3 mb-8" data-embed-hide>
            <div className="flex-1 h-px" style={{ background: 'rgba(74, 53, 36, 0.3)' }} />
            <p className="text-xs tracking-widest whitespace-nowrap" style={{ color: '#5c4733' }}>
              ブラフと心理戦のカードゲーム
            </p>
            <div className="flex-1 h-px" style={{ background: 'rgba(74, 53, 36, 0.3)' }} />
          </div>

          {/* Buttons */}
          <div className="w-full space-y-3">
            <MenuButton
              onClick={() => { setMode('cpu'); setTotalPlayers(2); }}
              icon={<IconSwords />}
              label="CPU対戦"
              sub="AIと心理戦を繰り広げる"
            />
            <MenuButton
              onClick={() => setMode('online_create')}
              icon={<IconPlayers />}
              label="オンライン対戦（ルーム作成）"
              sub="オンラインで他のプレイヤーと対戦"
            />
            <MenuButton
              onClick={() => router.push('/lobby')}
              icon={<IconDoor />}
              label="ルームに参加"
              sub="参加待ちのルームを探す"
            />
            <MenuButton
              onClick={() => setShowRules(true)}
              icon={<IconBook />}
              label="あそびかた"
              sub="流れ・キャラクター・アクションの一覧"
            />
          </div>

          {/* Description */}
          <div className="mt-5 w-full p-4 rounded text-sm"
            style={{ background: '#fffaf0', border: '2.5px solid #4a3524', boxShadow: '3px 3px 0 #4a3524' }}>
            <h3 className="font-semibold mb-1.5 text-[#5c4733] text-xs tracking-wider uppercase">ゲームについて</h3>
            <p className="leading-relaxed" style={{ color: '#5c4733', fontSize: '0.78rem' }}>
              謀略は2〜6人のブラフゲームです。キャラクターカードを使い、相手の影響力をすべて除去した最後の1人が勝者。嘘をついても、読み合っても、すべてはあなたの選択次第。
            </p>
          </div>

          {/* Back to boardgamecat.com */}
          <a
            href="https://boardgamecat.com"
            target="_top"
            className="mt-4 w-full py-3 rounded text-xs text-center block"
            style={{ color: '#4a3524', border: '2.5px solid #4a3524', boxShadow: '3px 3px 0 #4a3524', background: '#fffaf0' }}
          >
            ← ボドゲ広場へもどる
          </a>
        </>)}

        {/* ── CPU MODE ── */}
        {mode === 'cpu' && (
          <div className="w-full space-y-5 rounded p-6"
            style={{ background: '#fffaf0', border: '1px solid rgba(198, 112, 47, 0.35)' }}>
            <button onClick={() => setMode('menu')} className="text-xs" style={{ color: '#5c4733' }}>← 戻る</button>
            <h2 className="font-bold text-lg" style={{ color: '#5c4733' }}>CPU対戦</h2>

            <div>
              <label className="block mb-1.5 text-xs" style={{ color: '#5c4733' }}>あなたの名前（空欄でランダム）</label>
              <input
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder={randomName()}
                className={inputCls}
                style={inputStyle}
              />
            </div>

            <div>
              <label className="block mb-2 text-xs" style={{ color: '#5c4733' }}>プレイヤー総数（CPU含む）</label>
              <div className="grid grid-cols-5 gap-2">
                {PLAYER_OPTIONS.map(n => (
                  <button
                    key={n}
                    onClick={() => setTotalPlayers(n)}
                    className="py-2.5 rounded text-sm font-bold transition-colors"
                    style={totalPlayers === n
                      ? { background: '#c6802f', color: '#000' }
                      : { background: '#fffaf0', color: '#5c4733', border: '2.5px solid #4a3524', boxShadow: '3px 3px 0 #4a3524' }}
                  >
                    {n}
                  </button>
                ))}
              </div>
              <p className="text-xs mt-2" style={{ color: '#5c4733' }}>あなた1人 + CPU {totalPlayers - 1}体</p>
            </div>

            {error && <p className="text-sm" style={{ color: '#c62f2f' }}>{error}</p>}
            <button
              onClick={startCPUGame}
              disabled={loading}
              className="w-full font-bold py-3 rounded transition-colors disabled:opacity-50"
              style={{ background: 'rgba(198, 112, 47, 0.8)', color: '#4a3524', border: '1px solid rgba(198, 156, 47, 0.4)' }}
            >
              {loading ? '準備中...' : 'ゲーム開始'}
            </button>
          </div>
        )}

        {/* ── ONLINE CREATE ── */}
        {mode === 'online_create' && (
          <div className="w-full space-y-5 rounded p-6"
            style={{ background: '#fffaf0', border: '1px solid rgba(198, 112, 47, 0.35)' }}>
            <button onClick={() => setMode('menu')} className="text-xs" style={{ color: '#5c4733' }}>← 戻る</button>
            <h2 className="font-bold text-lg" style={{ color: '#5c4733' }}>オンラインルーム作成</h2>
            <div className="p-3 rounded text-sm" style={{ background: '#fffaf0', border: '1px solid rgba(47, 82, 198, 0.4)', color: '#5c4733' }}>
              ルームを作ってコードを友達に共有。開始時に人数が足りなければCPUが自動補充されます。
            </div>
            <div>
              <label className="block mb-1.5 text-xs" style={{ color: '#5c4733' }}>あなたの名前（空欄でランダム）</label>
              <input
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder={randomName()}
                className={inputCls}
                style={inputStyle}
              />
            </div>
            <div>
              <label className="block mb-1.5 text-xs" style={{ color: '#5c4733' }}>パスワード（省略可）</label>
              <input
                value={roomPassword}
                onChange={e => setRoomPassword(e.target.value)}
                type="password"
                placeholder="設定しない場合は空欄"
                className={inputCls}
                style={inputStyle}
              />
              <p className="text-xs mt-1" style={{ color: '#5c4733' }}>
                設定するとロビーで「鍵」が表示されます
              </p>
            </div>
            <div>
              <label className="block mb-2 text-xs" style={{ color: '#5c4733' }}>放置スキップ時間</label>
              <div className="grid grid-cols-4 gap-2">
                {([15, 30, 60, 0] as const).map(sec => (
                  <button
                    key={sec}
                    onClick={() => setSkipTimeoutSec(sec)}
                    className="py-2.5 rounded text-sm font-bold transition-colors"
                    style={skipTimeoutSec === sec
                      ? { background: '#c6802f', color: '#000' }
                      : { background: '#fffaf0', color: '#5c4733', border: '2.5px solid #4a3524', boxShadow: '3px 3px 0 #4a3524' }}
                  >
                    {sec === 0 ? '∞' : `${sec}秒`}
                  </button>
                ))}
              </div>
              <p className="text-xs mt-1" style={{ color: '#5c4733' }}>
                {skipTimeoutSec > 0 ? `無操作が${skipTimeoutSec}秒続くと自動でターンをスキップ` : 'スキップなし（手動のみ）'}
              </p>
            </div>
            {error && <p className="text-sm" style={{ color: '#c62f2f' }}>{error}</p>}
            <button
              onClick={createOnlineRoom}
              disabled={loading}
              className="w-full font-bold py-3 rounded transition-colors disabled:opacity-50"
              style={{ background: 'rgba(47, 86, 198, 0.7)', color: '#4a3524', border: '1px solid rgba(47, 115, 198, 0.35)' }}
            >
              {loading ? '準備中...' : 'ルーム作成'}
            </button>
          </div>
        )}

      </div>

      {/* あそびかた。対局画面と同じものを使う */}
      <RulesModal open={showRules} onClose={() => setShowRules(false)} />
    </div>
  );
}

export default function Home() {
  return (
    <Suspense>
      <HomeInner />
    </Suspense>
  );
}
