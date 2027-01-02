export type Character = '将軍' | '刺客' | '海賊' | '忍者' | '女王';

export type ActionType =
  | 'income'
  | 'foreign_aid'
  | 'coup'
  | 'tax'
  | 'assassinate'
  | 'steal'
  | 'exchange';

export type GamePhase =
  | 'lobby'
  | 'action_select'
  | 'waiting_reactions'
  | 'waiting_block_reactions'
  | 'resolving_challenge'
  | 'resolving_block_challenge'
  | 'lose_influence'
  | 'exchange_select'
  | 'game_over';

export type ReactionType = 'allow' | 'challenge' | 'block';

export interface Card {
  character: Character;
  id: string;
}

export interface Player {
  id: string;
  name: string;
  coins: number;
  hand: Card[];        // face-down (hidden)
  revealed: Card[];    // face-up (lost influence)
  isAlive: boolean;
  isCPU: boolean;
  connected: boolean;
}

export interface PendingAction {
  actorId: string;
  type: ActionType;
  targetId?: string;
  coinCost: number;
  claimedCharacter?: Character;
  // Reactions from other players to the action
  reactions: Record<string, ReactionType | null>;
  // Block info
  blockerId?: string;
  blockerClaimedCharacter?: Character;
  blockReactions: Record<string, 'challenge' | 'allow' | null>;
  // Challenge tracking
  challengerId?: string;
  challengeTargetIsBlock: boolean;
  // After challenge resolved, if action still goes on
  continuationAfterChallenge?: 'resolve_action' | 'open_block' | 'action_fails' | 'challenge_won_block_fails' | 'resolve_block_succeeded';
  // Lose influence tracking
  loseInfluenceQueue: Array<{ playerId: string; reason: string }>;
  currentLoseInfluenceEntry?: { playerId: string; reason: string };
  // Exchange cards drawn from court
  exchangeDrawnCards?: Card[];
}

export interface GameState {
  id: string;
  phase: GamePhase;
  players: Player[];
  deck: Card[];
  currentPlayerIndex: number;
  pendingAction: PendingAction | null;
  log: string[];
  winner: string | null;
  createdAt: number;
  lastUpdated: number;
  hostId: string;
  password?: string;
  isPublic?: boolean;
  skipTimeoutSec?: number;
  /** 何回目の書き込みか。Firebase に置いた部屋だけに付く。届いた盤面の新旧を比べる */
  rev?: number;
  // CPU対戦（人間1人）として作られた部屋。
  // この部屋は誰とも共有されず、クライアントがポーリングもしないので、
  // 保存先のblobはページを再読み込みしたときしか読まれない。
  // store.ts が書き込み回数を間引くのに使う。
  isCPUOnly?: boolean;
}

export interface LobbyEntry {
  id: string;
  hostName: string;
  playerCount: number;
  hasPassword: boolean;
  createdAt: number;
}

export interface GameRoom {
  id: string;
  gameState: GameState;
}

export type CPUDifficulty = 'easy' | 'normal' | 'hard';
