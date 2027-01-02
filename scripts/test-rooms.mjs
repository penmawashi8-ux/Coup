// オンラインの部屋の試験。Firebaseの試験用サーバーと、別々のサーバー2台につないで動かす。
//   ROOM_DB_URL=http://127.0.0.1:9000 ROOM_DB_NS=… npx next start -p 3201（と 3202）
const S = ['http://127.0.0.1:3201', 'http://127.0.0.1:3202'], DB = 'http://127.0.0.1:9000/coup/', NS = `ns=${process.env.ROOM_DB_NS}`
let bad = 0
const ok = (c, m, x = '') => { if (!c) bad++; console.log(c ? '○' : '×', m, c ? '' : x) }
const api = async (i, path, body) => { const r = await fetch(S[i] + '/api' + path, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {}); return { s: r.status, d: r.status === 204 ? null : await r.json() } }
const db = async (path, init, q = '') => { const r = await fetch(`${DB}${path}.json?${q}${NS}`, init); return { s: r.status, d: await r.json() } }
const put = (v) => ({ method: 'PUT', body: JSON.stringify(v) })
const mk = async (n = '一番', o = {}) => (await api(0, '/room', { playerName: n, mode: 'online', ...o })).d
const key = (s) => JSON.stringify(s)

const r = await mk(), id = r.roomId
ok(/^K[0-9A-F]{5}$/.test(id) && !r.lobbyError, '部屋がFirebaseにできる', key(r))
ok((await api(1, '/lobby')).d.some((x) => x.id === id && x.playerCount === 1), '別のサーバーの待合室に出る')
// 5人が同時に入る → 全員が残る。6人目までで、7人目は断る
const js = await Promise.all([1, 2, 3, 4, 5].map((n) => api(n % 2, `/room/${id}/join`, { playerName: '客' + n })))
let st = (await api(1, `/room/${id}`)).d
ok(js.every((j) => j.s === 200) && st.players.length === 6, '5人が同時に入っても、だれも消えない', js.map((j) => j.s) + ' ' + st.players.length)
ok(js.every((j) => st.players.some((p) => p.id === j.d.playerId)), '全員の番号が部屋にある')
ok((await api(0, `/room/${id}/join`, { playerName: '七' })).s === 400, '7人目は断る')
ok((await api(0, `/room/${id}?rev=${st.rev}`)).s === 204, '進んでいなければ中身なしで返る')
ok((await api(0, `/room/${id}?rev=${st.rev - 1}`)).s === 200, '進んでいれば盤面が返る')
ok((await api(1, `/room/${id}/action`, { type: 'start_game', playerId: js[0].d.playerId })).s === 403, '部屋を作った人しか始められない')
const two = await Promise.all([0, 1].map((i) => api(i, `/room/${id}/action`, { type: 'start_game', playerId: r.playerId })))
ok(two.every((x) => x.s === 200) && key(two[0].d.deck) === key(two[1].d.deck), '開始を2回押しても、配り直しにならない')
ok(!(await api(1, '/lobby')).d.some((x) => x.id === id), '始まると待合室から消える')
ok((await api(1, `/room/${id}/join`, { playerName: '遅' })).s === 400, '始まった部屋には入れない')

// 海外援助に、残り5人が同時に「通す」。昔は片方の返事が消えることがあった
const act = (i, room, b) => api(i, `/room/${room}/action`, b)
st = (await api(0, `/room/${id}`)).d
await act(0, id, { type: 'declare_action', playerId: st.players[st.currentPlayerIndex].id, action: 'foreign_aid' })
const actor = st.players[st.currentPlayerIndex]
await Promise.all(st.players.filter((p) => p.id !== actor.id).map((p, i) => act(i % 2, id, { type: 'react', playerId: p.id, reaction: 'allow' })))
st = (await api(1, `/room/${id}`)).d
ok(st.phase === 'action_select' && st.players.find((p) => p.id === actor.id).coins === 4, '5人が同時に返事しても、全部届いて進む', st.phase)
// 番の人が2回押し
const me = st.players[st.currentPlayerIndex], c0 = me.coins
await Promise.all([0, 1].map((i) => act(i, id, { type: 'declare_action', playerId: me.id, action: 'foreign_aid' })))
st = (await api(1, `/room/${id}`)).d
ok(st.phase === 'waiting_reactions' && st.players.find((p) => p.id === me.id).coins === c0, '2回押しても1回だけ')
await Promise.all(st.players.filter((p) => p.id !== me.id).map((p, i) => act(i % 2, id, { type: 'react', playerId: p.id, reaction: 'allow' })))
// 時間切れが全員から同時に届く → 1人分だけ飛ばす
st = (await api(0, `/room/${id}`)).d; const turn = st.currentPlayerIndex
await Promise.all(st.players.map((p, i) => act(i % 2, id, { type: 'skip_player', playerId: p.id, targetPlayerId: st.players[turn].id, clientState: st })))
const af = (await api(0, `/room/${id}`)).d
ok(af.currentPlayerIndex === (turn + 1) % 6, '時間切れが6人から同時に届いても、飛ばすのは1回', `${turn}→${af.currentPlayerIndex}`)

// 最後まで。毎回ちがうサーバーに送り、途中で必ず1人ずつ番が進むことを見る
async function play(room, seed) {
  let n = 0, rnd = seed, i = 0; const R = (k) => (rnd = (rnd * 1103515245 + 12345) & 0x7fffffff) % k
  for (; n < 900; n++) {
    const s = (await api(i++ % 2, `/room/${room}`)).d; if (s.phase === 'game_over') return { n, s }
    const pa = s.pendingAction, al = s.players.filter((p) => p.isAlive), cur = s.players[s.currentPlayerIndex]; let b = []
    if (s.phase === 'action_select') { const o = al.filter((p) => p.id !== cur.id); const a = cur.coins >= 7 ? 'coup' : ['income', 'foreign_aid', 'tax', 'steal', 'exchange', ...(cur.coins >= 3 ? ['assassinate'] : [])][R(cur.coins >= 3 ? 6 : 5)]; b = [{ type: 'declare_action', playerId: cur.id, action: a, targetId: o[R(o.length)].id }] }
    else if (s.phase === 'waiting_reactions') b = Object.entries(pa.reactions).filter(([, v]) => v === null).map(([p]) => ({ type: 'react', playerId: p, reaction: pa.claimedCharacter && R(5) === 0 ? 'challenge' : 'allow' }))
    else if (s.phase === 'waiting_block_reactions') b = Object.entries(pa.blockReactions).filter(([, v]) => v === null).map(([p]) => ({ type: 'react_block', playerId: p, reaction: R(3) ? 'allow' : 'challenge' }))
    else if (/resolving/.test(s.phase)) { const p = s.players.find((x) => x.id === (pa.challengeTargetIsBlock ? pa.blockerId : pa.actorId)); b = [0, 1].map(() => ({ type: 'resolve_challenge', playerId: p.id, cardId: p.hand[0].id })) }
    else if (s.phase === 'lose_influence') { const p = s.players.find((x) => x.id === pa.currentLoseInfluenceEntry.playerId); b = [{ type: 'lose_influence', playerId: p.id, cardId: p.hand[0].id }] }
    else if (s.phase === 'exchange_select') { const p = s.players.find((x) => x.id === pa.actorId); b = [{ type: 'exchange', playerId: p.id, keptCardIds: pa.exchangeDrawnCards.slice(0, p.hand.length).map((c) => c.id) }] }
    const rs = await Promise.all(b.map((x) => act(i++ % 2, room, x))); const e = rs.find((x) => x.s >= 500); if (e) return { n, err: key(e.d) + s.phase }
  }
  return { n, err: '終わらない' }
}
const games = await Promise.all([7, 11, 23, 42].map(async (seed, k) => { const g = await mk('主' + k); for (let j = 0; j <= k; j++) await api(j % 2, `/room/${g.roomId}/join`, { playerName: '客' + j }); await act(0, g.roomId, { type: 'start_game', playerId: g.playerId, cpuCount: k === 3 ? 1 : 0 }); return play(g.roomId, seed) }))
ok(games.every((g) => g.s?.winner), '2〜6人の4局が最後まで', key(games.map((g) => g.err)))
console.log('  手数', games.map((g) => g.n).join('・'), '記録の大きさ', Math.max(...games.map((g) => key(g.s ?? '').length)), '字')

// パスワード、でたらめなコード、CPU戦
const pw = await mk('鍵', { password: 'abc' })
ok((await api(1, `/room/${pw.roomId}/join`, { playerName: '二' })).s === 403 && (await api(1, `/room/${pw.roomId}/join`, { playerName: '二', password: 'abc' })).s === 200, 'パスワードが効く')
ok((await api(1, '/room/K00000/join', { playerName: '二' })).s === 404 && (await api(1, '/room/K00000')).s === 404, 'ない部屋は404')
const bad2 = await Promise.all(['K0000', 'k00000', '..%2F..%2Fmembers', 'K00000%2Fs'].map((x) => api(0, `/room/${x}`))); ok(bad2.every((x) => x.s === 404), 'へんなコードでも404', bad2.map((x) => x.s))
const cpu = (await api(0, '/room', { playerName: '一人', mode: 'cpu', cpuCount: 2 })).d
ok(!/^K/.test(cpu.roomId) && (await api(1, `/room/${cpu.roomId}/action`, { type: 'declare_action', playerId: cpu.playerId, action: 'income', clientState: cpu.state })).s === 200, 'CPU戦は保存せず、別のサーバーでも進む')

// データベースの決まり
const now = Date.now()
ok((await db('rooms')).s === 401 && (await db('rooms', {}, `orderBy="t"&endAt=${now}&limitToFirst=5&`)).s === 401, '遊んでいる部屋の一覧は取れない')
ok((await db('rooms/K00001', put({ rev: 5, t: now, s: 'x' }))).s === 401 && (await db('rooms/ABC', put({ rev: 1, t: now, s: 'x' }))).s === 401 && (await db('x', put(1))).s === 401, 'おかしな書き込みは断る')
// 古い部屋の掃除（決まりを通さずに、2日前の部屋を置く）。作ったのは2日前でも、いま遊んでいる部屋は残す
const own = { headers: { Authorization: 'Bearer owner' } }, K = 'K0DEAD', L = 'K0BEEF', t2 = now - 2 * 864e5
for (const [k, t] of [[K, t2], [L, now]]) { await db(`rooms/${k}`, { ...put({ rev: 1, t, s: '{}' }), ...own }); await db(`made/${k}`, { ...put(t2), ...own }) }
await db(`lobby/${K}`, { ...put({ n: '古', c: 1, p: false, t: t2 }), ...own })
console.log('  掃除は', process.env.CLEAN_PORT ? '別のサーバーで確認' : '省略')
if (process.env.CLEAN_PORT) { S[0] = 'http://127.0.0.1:' + process.env.CLEAN_PORT; await mk('掃除'); await new Promise((z) => setTimeout(z, 1500)); ok((await db(`rooms/${K}`)).d === null && (await db(`lobby/${K}`)).d === null && (await db(`made/${K}`)).d === null && (await db(`rooms/${L}`)).d && (await api(1, `/room/${id}`)).s === 200, '古い部屋だけ消え、遊んでいる部屋は残る') }
console.log(bad ? `だめ ${bad}件` : '全部OK'); process.exit(bad ? 1 : 0)
