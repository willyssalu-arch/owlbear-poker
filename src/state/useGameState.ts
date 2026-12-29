import { useCallback, useEffect, useRef, useState } from "react";
import OBR from "@owlbear-rodeo/sdk";
import { getPluginId } from "../obr/pluginId";
import {
  GameError,
  createInitialState,
  drawCards,
  parseGameState,
  returnCards,
  shuffleAll,
  shuffleDeck,
  withOp,
  type CardSelection,
  type GameState,
} from "./deck";
import type { Member } from "./useParty";

const STATE_KEY = getPluginId("state");
/** 写入后等这么久再回读，确认没有被别人同时的写入覆盖 */
const VERIFY_DELAY_MS = 800;
const MAX_ATTEMPTS = 3;

function delay(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms));
}

function createOpId() {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function readState(): Promise<GameState | null> {
  const metadata = await OBR.room.getMetadata();
  return parseGameState(metadata[STATE_KEY]);
}

/** 读写并订阅存放在 room metadata 里的牌局 */
export function useGameState() {
  // 房间里还没有牌局时，先按一副未抽过的牌显示
  const [state, setState] = useState<GameState>(createInitialState);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    readState().then((loaded) => {
      if (!cancelled && loaded) {
        setState(loaded);
      }
    });
    const unsubscribe = OBR.room.onMetadataChange((metadata) => {
      const changed = parseGameState(metadata[STATE_KEY]);
      if (changed) {
        setState(changed);
      }
    });
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  /**
   * 在最新状态上执行一次操作并写回。
   * room metadata 是后写覆盖，所以写入后回读：操作 id 不在其中说明被覆盖，重做一遍。
   */
  const commit = useCallback(
    async (apply: (state: GameState) => GameState): Promise<boolean> => {
      if (busyRef.current) {
        return false;
      }
      busyRef.current = true;
      setBusy(true);
      try {
        const opId = createOpId();
        for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
          const current = (await readState()) ?? createInitialState();
          const next = withOp(apply(current), opId);
          await OBR.room.setMetadata({ [STATE_KEY]: next });
          setState(next);

          await delay(VERIFY_DELAY_MS + Math.random() * 300);
          const latest = await readState();
          if (latest) {
            setState(latest);
            if (latest.ops.includes(opId)) {
              return true;
            }
          }
        }
        throw new GameError("与其他人的操作冲突，请再试一次");
      } catch (error) {
        const message =
          error instanceof GameError
            ? error.message
            : `写入房间数据失败：${error instanceof Error ? error.message : String(error)}`;
        OBR.notification.show(message, "ERROR");
        return false;
      } finally {
        busyRef.current = false;
        setBusy(false);
      }
    },
    [],
  );

  const draw = useCallback(
    (member: Member, count: number) => {
      const { id, name, color, role } = member;
      return commit((current) =>
        drawCards(current, id, { name, color, role }, count),
      );
    },
    [commit],
  );

  const shuffleRemaining = useCallback(() => commit(shuffleDeck), [commit]);

  const shuffleEverything = useCallback(() => commit(shuffleAll), [commit]);

  const returnSelected = useCallback(
    (selection: CardSelection) =>
      commit((current) => returnCards(current, selection)),
    [commit],
  );

  return {
    state,
    busy,
    draw,
    shuffleDeck: shuffleRemaining,
    shuffleAll: shuffleEverything,
    returnCards: returnSelected,
  };
}
