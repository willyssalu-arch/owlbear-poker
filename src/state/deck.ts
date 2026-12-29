/** 牌的编号：花色字母 + 点数，如 "SA"、"H10"；小王 "BJ"，大王 "RJ" */
export type CardId = string;

export const SUITS = ["S", "H", "D", "C"] as const;
export const RANKS = [
  "A",
  "2",
  "3",
  "4",
  "5",
  "6",
  "7",
  "8",
  "9",
  "10",
  "J",
  "Q",
  "K",
] as const;
export const SMALL_JOKER: CardId = "BJ";
export const BIG_JOKER: CardId = "RJ";
export const DECK_SIZE = 54;

/** 保留最近多少次写入的操作 id */
const MAX_OPS = 20;

const SUIT_SYMBOLS: Record<string, string> = {
  S: "♠",
  H: "♥",
  D: "♦",
  C: "♣",
};

export interface PlayerInfo {
  name: string;
  color: string;
  role: "GM" | "PLAYER";
}

export interface GameState {
  /** 未抽出的牌堆，索引 0 为牌堆顶 */
  deck: CardId[];
  /** 玩家 id -> 已抽到的牌，按抽到的先后排列 */
  hands: Record<string, CardId[]>;
  /** 持牌玩家的名字、颜色快照，玩家离线后仍用它显示栏目 */
  players: Record<string, PlayerInfo>;
  /** 最近若干次写入的操作 id，用来判断自己的写入是否被别人覆盖 */
  ops: string[];
}

/** 玩家 id -> 被选中的牌 */
export type CardSelection = Record<string, CardId[]>;

/** 可以直接展示给用户的错误 */
export class GameError extends Error {}

/** 返回 [0, max) 内均匀分布的随机整数 */
function randomInt(max: number) {
  const limit = Math.floor(0x100000000 / max) * max;
  const buffer = new Uint32Array(1);
  do {
    crypto.getRandomValues(buffer);
  } while (buffer[0] >= limit);
  return buffer[0] % max;
}

export function createFullDeck(): CardId[] {
  const cards: CardId[] = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      cards.push(`${suit}${rank}`);
    }
  }
  cards.push(SMALL_JOKER, BIG_JOKER);
  return cards;
}

/** Fisher–Yates 洗牌，返回新数组 */
export function shuffle<T>(items: readonly T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function createInitialState(): GameState {
  return { deck: shuffle(createFullDeck()), hands: {}, players: {}, ops: [] };
}

/** 从牌堆顶抽 count 张牌到指定玩家名下 */
export function drawCards(
  state: GameState,
  playerId: string,
  info: PlayerInfo,
  count: number,
): GameState {
  if (!Number.isInteger(count) || count < 1) {
    throw new GameError("抽牌数量必须是大于 0 的整数");
  }
  if (state.deck.length === 0) {
    throw new GameError("牌堆已经没有牌了");
  }
  if (count > state.deck.length) {
    throw new GameError(
      `牌堆只剩 ${state.deck.length} 张，不够抽 ${count} 张`,
    );
  }
  return {
    ...state,
    deck: state.deck.slice(count),
    hands: {
      ...state.hands,
      [playerId]: [...(state.hands[playerId] ?? []), ...state.deck.slice(0, count)],
    },
    players: { ...state.players, [playerId]: info },
  };
}

/** 只洗未抽出的牌堆 */
export function shuffleDeck(state: GameState): GameState {
  return { ...state, deck: shuffle(state.deck) };
}

/** 收回所有人的牌，54 张重新洗 */
export function shuffleAll(state: GameState): GameState {
  return { ...createInitialState(), ops: state.ops };
}

/** 把选中的牌从玩家名下放回牌堆的随机位置 */
export function returnCards(
  state: GameState,
  selection: CardSelection,
): GameState {
  const deck = [...state.deck];
  const hands = { ...state.hands };
  const players = { ...state.players };
  let returned = 0;

  for (const [playerId, cards] of Object.entries(selection)) {
    const hand = hands[playerId];
    if (!hand) {
      continue;
    }
    // 只处理仍在该玩家名下的牌
    const picked = new Set(cards.filter((card) => hand.includes(card)));
    if (picked.size === 0) {
      continue;
    }
    for (const card of picked) {
      deck.splice(randomInt(deck.length + 1), 0, card);
    }
    returned += picked.size;

    const rest = hand.filter((card) => !picked.has(card));
    if (rest.length > 0) {
      hands[playerId] = rest;
    } else {
      delete hands[playerId];
      delete players[playerId];
    }
  }

  if (returned === 0) {
    throw new GameError("所选的牌已不在玩家名下");
  }
  return { ...state, deck, hands, players };
}

/** 在状态里记下本次写入的操作 id */
export function withOp(state: GameState, opId: string): GameState {
  return { ...state, ops: [...state.ops, opId].slice(-MAX_OPS) };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function isPlayerInfo(value: unknown): value is PlayerInfo {
  return (
    isRecord(value) &&
    typeof value.name === "string" &&
    typeof value.color === "string" &&
    (value.role === "GM" || value.role === "PLAYER")
  );
}

/** 校验从 metadata 读出的数据；不是一副完整且不重复的 54 张牌时返回 null */
export function parseGameState(value: unknown): GameState | null {
  if (!isRecord(value) || !isStringArray(value.deck) || !isRecord(value.hands)) {
    return null;
  }

  const hands: Record<string, CardId[]> = {};
  const all: CardId[] = [...value.deck];
  for (const [playerId, cards] of Object.entries(value.hands)) {
    if (!isStringArray(cards)) {
      return null;
    }
    hands[playerId] = cards;
    all.push(...cards);
  }

  const valid = new Set(createFullDeck());
  if (
    all.length !== DECK_SIZE ||
    new Set(all).size !== DECK_SIZE ||
    !all.every((card) => valid.has(card))
  ) {
    return null;
  }

  const players: Record<string, PlayerInfo> = {};
  if (isRecord(value.players)) {
    for (const [playerId, info] of Object.entries(value.players)) {
      if (isPlayerInfo(info)) {
        players[playerId] = info;
      }
    }
  }

  return {
    deck: value.deck,
    hands,
    players,
    ops: isStringArray(value.ops) ? value.ops : [],
  };
}

export interface CardFace {
  /** 左上角显示的点数；大小王为 "JOKER" */
  rank: string;
  /** 花色符号；大小王为空 */
  suit: string;
  red: boolean;
  joker: boolean;
  /** 完整中文名称，如 "黑桃A"、"大王" */
  label: string;
}

const SUIT_NAMES: Record<string, string> = {
  S: "黑桃",
  H: "红桃",
  D: "方块",
  C: "梅花",
};

export function describeCard(card: CardId): CardFace {
  if (card === BIG_JOKER) {
    return { rank: "JOKER", suit: "", red: true, joker: true, label: "大王" };
  }
  if (card === SMALL_JOKER) {
    return { rank: "JOKER", suit: "", red: false, joker: true, label: "小王" };
  }
  const suit = card[0];
  const rank = card.slice(1);
  return {
    rank,
    suit: SUIT_SYMBOLS[suit] ?? "",
    red: suit === "H" || suit === "D",
    joker: false,
    label: `${SUIT_NAMES[suit] ?? ""}${rank}`,
  };
}
