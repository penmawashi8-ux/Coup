'use client';

/**
 * あそびかた。
 *
 * もともとホーム画面と対局画面で同じ早見表を別々に持っていて、
 * 片方だけ直すともう片方と食い違う作りだった。1か所にまとめる。
 *
 * 表だけだと、初めて遊ぶ人は「自分の番に何をするのか」が分からない。
 * 先に全体の流れを置いてから、行動の一覧を見せる。
 */
export default function RulesModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null;
  return (
  <div
    className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
    style={{ background: 'rgba(255, 243, 214, 0.75)' }}
    onClick={() => onClose()}
  >
    <div
      className="rounded-t-2xl sm:rounded-2xl w-full sm:max-w-lg max-h-[90vh] flex flex-col"
      style={{ background: '#f8eccf', border: '1px solid rgba(198, 112, 47, 0.4)' }}
      onClick={e => e.stopPropagation()}
    >
      {/* Header — outside scroll area so always visible */}
      <div className="shrink-0 px-4 py-3 flex items-center justify-between" style={{ borderBottom: '1px solid rgba(198, 112, 47, 0.3)' }}>
        <h2 className="font-bold text-base tracking-wide" style={{ color: '#5c4733' }}>あそびかた</h2>
        <button
          onClick={() => onClose()}
          className="text-sm font-semibold px-3 py-1.5 rounded-full transition-colors"
          style={{ background: '#fffaf0', border: '1px solid rgba(198, 112, 47, 0.35)', color: '#5c4733' }}
        >
          × 閉じる
        </button>
      </div>
      {/* Scrollable content */}
      <div className="overflow-y-auto flex-1 p-4 space-y-5 text-sm">

        {/* まず全体の流れ。表だけだと、初めての人が何をする番なのか分からない */}
        <section>
          <div className="rounded p-3 text-xs space-y-2" style={{ background: '#ffd277', border: '2.5px solid #4a3524', boxShadow: '3px 3px 0 #4a3524', color: '#4a3524' }}>
            <p className="font-bold text-sm">ひとことで言うと</p>
            <p className="leading-relaxed">
              手元の伏せカード2枚が自分の「影響力」です。2枚とも表にされた人は脱落し、最後に残った1人が勝ちます。
            </p>
            <p className="leading-relaxed">
              このゲームの肝は、<span className="font-bold">持っていないキャラクターのふりをしてもいい</span>ことです。
              刺客を持っていなくても「暗殺する」と宣言できます。誰にも疑われなければ、そのまま通ります。
            </p>
          </div>
        </section>

        <section>
          <h3 className="text-xs font-bold uppercase tracking-widest mb-2" style={{ color: '#5c4733' }}>自分の番にすること</h3>
          <div className="rounded p-3 space-y-2 text-xs" style={{ background: '#fffaf0', border: '2.5px solid #4a3524', boxShadow: '3px 3px 0 #4a3524', color: '#5c4733' }}>
            <p>1. 下の表から行動を1つ選びます。キャラクターの行動は、そのカードを持っていなくても宣言できます。</p>
            <p>2. ほかの人は、うそだと疑う（チャレンジ）か、条件に合うキャラクターでブロックするか、何もしないかを選びます。</p>
            <p>3. 誰も止めなければ、その行動が通ります。</p>
            <p className="font-semibold">コインが10枚以上あるときは、クーデターしか選べません。</p>
          </div>
        </section>

        {/* General Actions */}
        <section>
          <h3 className="text-xs font-bold uppercase tracking-widest mb-2" style={{ color: '#5c4733' }}>一般アクション（常に使用可）</h3>
          <div className="space-y-1">
            {[
              { name: '収入', cost: '', effect: '財務省から 1コイン取る', block: '×', challenge: '×' },
              { name: '外国援助', cost: '', effect: '財務省から 2コイン取る', block: '将軍', challenge: '×' },
              { name: 'クーデター', cost: '7◆', effect: '対象の影響力1つを強制除去（必ず成功）', block: '×', challenge: '×' },
            ].map(a => (
              <div key={a.name} className="rounded px-3 py-2 flex gap-3 items-start" style={{ background: '#fffaf0', border: '2.5px solid #4a3524', boxShadow: '3px 3px 0 #4a3524' }}>
                <div className="min-w-[80px]">
                  <span className="font-semibold text-sm" style={{ color: '#5c4733' }}>{a.name}</span>
                  {a.cost && <span className="text-xs ml-1" style={{ color: '#5c4733' }}>{a.cost}</span>}
                </div>
                <div className="flex-1 text-xs" style={{ color: '#5c4733' }}>{a.effect}</div>
                <div className="text-right text-xs space-y-0.5 shrink-0">
                  <div style={{ color: a.block === '×' ? 'rgba(193, 178, 153, 0.7)' : '#2f76c6' }}>B: {a.block}</div>
                  <div style={{ color: a.challenge === '×' ? 'rgba(193, 178, 153, 0.7)' : '#c62f2f' }}>⚔ {a.challenge}</div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Character Actions */}
        <section>
          <h3 className="text-xs font-bold uppercase tracking-widest mb-2" style={{ color: '#5c4733' }}>キャラクターアクション（チャレンジされる可能性あり）</h3>
          <div className="space-y-1">
            {[
              { char: '将軍', bg: 'rgba(132, 47, 198, 0.4)', border: 'rgba(126, 47, 198, 0.4)', symbol: '★', action: '徴収', cost: '', effect: '財務省から 3コイン取る', block: '—' },
              { char: '刺客', bg: 'rgba(235, 222, 194, 0.5)', border: 'rgba(172, 155, 132, 0.4)', symbol: '☠', action: '暗殺', cost: '3◆', effect: '対象の影響力1つを除去', block: '女王（対象のみ）' },
              { char: '海賊', bg: 'rgba(47, 86, 198, 0.4)', border: 'rgba(47, 104, 198, 0.4)', symbol: '⚓', action: '強奪', cost: '', effect: '対象から 2コイン盗む（1枚以下なら全部）', block: '忍者 / 海賊（対象のみ）' },
              { char: '忍者', bg: 'rgba(198, 101, 47, 0.35)', border: 'rgba(198, 142, 47, 0.45)', symbol: '✦', action: '探索', cost: '', effect: '山札から2枚引いて、手札と好きに交換し余った2枚を戻す', block: '—' },
            ].map(a => (
              <div key={a.char} className="rounded px-3 py-2" style={{ background: a.bg, border: `1px solid ${a.border}` }}>
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-base">{a.symbol}</span>
                  <span className="font-bold text-sm text-[#5c4733]">{a.char}</span>
                  <span className="font-semibold text-xs" style={{ color: '#5c4733' }}>→ {a.action}</span>
                  {a.cost && <span className="text-xs" style={{ color: '#5c4733' }}>{a.cost}</span>}
                </div>
                <p className="text-xs ml-6" style={{ color: '#5c4733' }}>{a.effect}</p>
                {a.block !== '—' && <p className="text-xs ml-6 mt-0.5" style={{ color: '#5c4733' }}>ブロック: {a.block}</p>}
              </div>
            ))}
          </div>
        </section>

        {/* Counteractions */}
        <section>
          <h3 className="text-xs font-bold uppercase tracking-widest mb-2" style={{ color: '#5c4733' }}>ブロック（カウンターアクション）</h3>
          <div className="rounded overflow-hidden" style={{ border: '2.5px solid #4a3524', boxShadow: '3px 3px 0 #4a3524' }}>
            {[
              { blocker: '将軍 ★', blocks: '外国援助', who: '誰でも', color: '#7a2fc6' },
              { blocker: '女王 ♛', blocks: '暗殺', who: '対象プレイヤーのみ', color: '#c62f2f' },
              { blocker: '忍者 ✦', blocks: '強奪', who: '対象プレイヤーのみ', color: '#5c4733' },
              { blocker: '海賊 ⚓', blocks: '強奪', who: '対象プレイヤーのみ', color: '#5c4733' },
            ].map((b, i) => (
              <div key={b.blocker + b.blocks} className="px-3 py-2 flex items-center gap-2" style={{ background: '#fffaf0', borderTop: i > 0 ? '1px solid rgba(198, 101, 47, 0.2)' : undefined }}>
                <span className="font-semibold min-w-[120px] text-xs" style={{ color: b.color }}>{b.blocker}</span>
                <span className="text-xs" style={{ color: '#5c4733' }}>が</span>
                <span className="font-semibold text-xs" style={{ color: '#5c4733' }}>{b.blocks}</span>
                <span className="text-xs ml-auto" style={{ color: '#5c4733' }}>{b.who}</span>
              </div>
            ))}
          </div>
        </section>

        {/* Challenge rules */}
        <section>
          <h3 className="text-xs font-bold uppercase tracking-widest mb-2" style={{ color: '#5c4733' }}>チャレンジのルール</h3>
          <div className="rounded p-3 space-y-2 text-xs" style={{ background: '#fffaf0', border: '2.5px solid #4a3524', boxShadow: '3px 3px 0 #4a3524', color: '#5c4733' }}>
            <div className="flex gap-2"><span className="shrink-0" style={{ color: '#5c4733' }}>✓ 成功</span><span>チャレンジされた側がカードを見せた場合 → チャレンジした側が影響力を1つ失う。見せたカードはデッキに戻し新しいカードを引く</span></div>
            <div className="flex gap-2"><span className="shrink-0" style={{ color: '#c62f2f' }}>✗ 失敗</span><span>カードを持っていなかった場合 → チャレンジされた側が影響力を1つ失い、アクション失敗（有料アクションはコイン返還）</span></div>
            <div className="flex gap-2 pt-1" style={{ borderTop: '1px solid rgba(198, 101, 47, 0.3)' }}><span className="shrink-0" style={{ color: '#5c4733' }}>注意</span><span>暗殺にチャレンジして負けた場合、チャレンジ失敗の1つ＋暗殺の1つで計2影響力を失う可能性あり</span></div>
          </div>
        </section>

        {/* Influence */}
        <section>
          <h3 className="text-xs font-bold uppercase tracking-widest mb-2" style={{ color: '#5c4733' }}>影響力・勝利条件</h3>
          <div className="rounded p-3 space-y-1 text-xs" style={{ background: '#fffaf0', border: '2.5px solid #4a3524', boxShadow: '3px 3px 0 #4a3524', color: '#5c4733' }}>
            <p>各プレイヤーは2枚の伏せカード（影響力）を持つ</p>
            <p>影響力を失うたびにカードを1枚公開する</p>
            <p>2枚とも公開されたプレイヤーは脱落</p>
            <p className="font-semibold" style={{ color: '#5c4733' }}>最後に残った1人が勝利</p>
          </div>
        </section>

        <button
          onClick={() => onClose()}
          className="w-full mt-2 font-semibold py-4 rounded text-base"
          style={{ background: '#fffaf0', border: '1px solid rgba(198, 112, 47, 0.35)', color: '#5c4733' }}
        >
          閉じる
        </button>

      </div>
    </div>
  </div>
  );
}
