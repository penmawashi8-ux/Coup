import type { GameState, Player, ActionType, ReactionType, Character, Card } from './types';
import {
  getAlivePlayers,
  getCurrentPlayer,
  getPlayer,
  getAvailableActions,
  canBlock,
  getBlockCharacters,
  canBeBlockedBy,
  isCharacterAction,
  mustCoup,
} from './game-engine';

// 手元に残したい順
const CARD_PRIORITY: Character[] = ['刺客', '将軍', '海賊', '忍者', '女王'];

function rand(n: number): number {
  return Math.floor(Math.random() * n);
}

function hasCharacter(player: Player, char: Character): boolean {
  return player.hand.some(c => c.character === char);
}

function influenceCount(player: Player): number {
  return player.hand.length;
}

// 点の一番高い相手を選ぶ。同点ならくじ引き（席順で決めると、いつも同じ人がねらわれる）
function pickHighest(players: Player[], score: (p: Player) => number): Player {
  const best = Math.max(...players.map(score));
  const top = players.filter(p => score(p) === best);
  return top[rand(top.length)];
}

// いちばん手ごわい相手（コインと影響力が多い）をねらう。人間かCPUかは見ない
function pickTarget(state: GameState, actorId: string): Player {
  return pickHighest(
    getAlivePlayers(state).filter(p => p.id !== actorId),
    p => p.coins + p.hand.length * 5
  );
}

export function cpuChooseAction(state: GameState): {
  action: ActionType;
  targetId?: string;
} {
  const actor = getCurrentPlayer(state);
  const available = getAvailableActions(state, actor.id);

  if (mustCoup(actor)) {
    const target = pickTarget(state, actor.id);
    return { action: 'coup', targetId: target.id };
  }

  // Always coup if possible and there's a good target
  if (available.includes('coup') && actor.coins >= 7) {
    const target = pickTarget(state, actor.id);
    if (influenceCount(target) === 1 || actor.coins >= 9) {
      return { action: 'coup', targetId: target.id };
    }
  }

  // Use actual character abilities
  if (hasCharacter(actor, '刺客') && actor.coins >= 3 && available.includes('assassinate')) {
    const target = pickTarget(state, actor.id);
    return { action: 'assassinate', targetId: target.id };
  }

  if (hasCharacter(actor, '将軍') && available.includes('tax')) {
    return { action: 'tax' };
  }

  if (hasCharacter(actor, '海賊') && available.includes('steal')) {
    const targets = getAlivePlayers(state).filter(p => p.id !== actor.id && p.coins >= 1);
    if (targets.length > 0) {
      const target = pickHighest(targets, p => p.coins);
      return { action: 'steal', targetId: target.id };
    }
  }

  if (hasCharacter(actor, '忍者') && available.includes('exchange')) {
    // Exchange if hand has weak cards
    return { action: 'exchange' };
  }

  // Bluff actions based on coins
  if (actor.coins >= 5 && available.includes('assassinate')) {
    const target = pickTarget(state, actor.id);
    return { action: 'assassinate', targetId: target.id };
  }

  // Foreign aid or tax
  if (rand(2) === 0 && available.includes('tax')) return { action: 'tax' };
  if (available.includes('foreign_aid')) return { action: 'foreign_aid' };
  return { action: 'income' };
}

export function cpuChooseReaction(
  state: GameState,
  cpuId: string
): { reaction: ReactionType; blockCharacter?: Character } {
  const cpu = getPlayer(state, cpuId)!;
  const pa = state.pendingAction!;
  const actor = getPlayer(state, pa.actorId)!;

  // Can this CPU block?
  if (canBeBlockedBy(pa.type, cpuId, pa.targetId, pa.actorId)) {
    const blockChars = getBlockCharacters(pa.type);
    const ownedBlockChar = blockChars.find(c => hasCharacter(cpu, c));

    if (ownedBlockChar) {
      // Always block if we have the right card
      return { reaction: 'block', blockCharacter: ownedBlockChar };
    }

    // Bluff block sometimes (especially as target when being assassinated)
    if (pa.type === 'assassinate' && cpuId === pa.targetId) {
      if (rand(3) === 0) {
        return { reaction: 'block', blockCharacter: '女王' };
      }
    }
  }

  // Challenge only when we have strong evidence of a bluff
  // (i.e. we hold / have seen enough copies to know actor likely doesn't have it)
  if (isCharacterAction(pa.type) && pa.claimedCharacter) {
    const visibleCount = state.players.flatMap(p => p.revealed)
      .filter(c => c.character === pa.claimedCharacter).length;
    const inOurHand = cpu.hand.filter(c => c.character === pa.claimedCharacter).length;
    const accounted = visibleCount + inOurHand;

    // 自分が標的かどうかでチャレンジ積極度を変える
    const isTargeted = pa.targetId === cpuId;
    // 残り1枚 かつ 自分が標的 → 捨て身で積極チャレンジ
    const isDesperate = cpu.hand.length <= 1 && isTargeted;

    if (accounted >= 3 && rand(4) !== 0) {
      return { reaction: 'challenge' }; // 確実なブラフ → 75%
    }
    if (accounted >= 2 && rand(4) === 0) {
      return { reaction: 'challenge' }; // ほぼブラフ → 25%
    }
    if (isDesperate && rand(3) === 0) {
      return { reaction: 'challenge' }; // 捨て身 → 33%
    }
    // 自分に不利益のないアクション（他プレイヤーへの行動など）はほぼスルー
    if (isTargeted && rand(10) === 0) {
      return { reaction: 'challenge' }; // 標的時のブラフチャレンジ → 10%
    }
    if (!isTargeted && rand(20) === 0) {
      return { reaction: 'challenge' }; // 非標的時のブラフチャレンジ → 5%
    }
  }

  return { reaction: 'allow' };
}

export function cpuChooseBlockReaction(
  state: GameState,
  cpuId: string
): 'challenge' | 'allow' {
  const cpu = getPlayer(state, cpuId)!;
  const pa = state.pendingAction!;
  const blockerChar = pa.blockerClaimedCharacter;

  if (!blockerChar) return 'allow';

  if (cpuId === pa.actorId) {
    const visibleCount = state.players.flatMap(p => p.revealed)
      .filter(c => c.character === blockerChar).length;
    const inOurHand = cpu.hand.filter(c => c.character === blockerChar).length;
    const accounted = visibleCount + inOurHand;

    const isDesperate = cpu.hand.length <= 1;
    if (accounted >= 3 && rand(4) !== 0) return 'challenge';
    if (accounted >= 2 && rand(4) === 0) return 'challenge';
    if (isDesperate && rand(3) === 0) return 'challenge';
    if (rand(10) === 0) return 'challenge';
  }
  return 'allow';
}

export function cpuChooseLoseInfluence(state: GameState, cpuId: string): string {
  const cpu = getPlayer(state, cpuId)!;
  // 大事でない札から捨てる。大事な順は cpuChooseExchangeCards と同じ
  const sorted = [...cpu.hand].sort((a, b) => {
    return CARD_PRIORITY.indexOf(b.character) - CARD_PRIORITY.indexOf(a.character);
  });
  return sorted[0].id;
}

export function cpuChooseExchangeCards(state: GameState, cpuId: string, allCards: Card[]): string[] {
  const cpu = getPlayer(state, cpuId)!;
  const handSize = cpu.hand.length;
  const sorted = [...allCards].sort((a, b) => {
    return CARD_PRIORITY.indexOf(a.character) - CARD_PRIORITY.indexOf(b.character);
  });
  return sorted.slice(0, handSize).map(c => c.id);
}
