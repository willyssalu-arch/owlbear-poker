import { useMemo, useState } from "react";
import { PlayerColumn } from "./components/PlayerColumn";
import { DECK_SIZE, type CardId, type CardSelection } from "./state/deck";
import { useGameState } from "./state/useGameState";
import { useParty, type Member } from "./state/useParty";

interface Column {
  member: Member;
  online: boolean;
}

export function App() {
  const { self, others } = useParty();
  const { state, busy, draw, shuffleDeck, shuffleAll, returnCards } =
    useGameState();
  const [countText, setCountText] = useState("1");
  const [selection, setSelection] = useState<CardSelection>({});
  const [confirmingShuffleAll, setConfirmingShuffleAll] = useState(false);

  const isGM = self?.role === "GM";
  const deckCount = state.deck.length;
  const count = Number(countText);
  const countValid = Number.isInteger(count) && count >= 1 && count <= deckCount;

  // 自己排最前，其后是其他在线成员，最后是离线但仍持牌的人
  const columns = useMemo(() => {
    const online = self ? [self, ...others] : others;
    const onlineIds = new Set(online.map((member) => member.id));
    const result: Column[] = online.map((member) => ({ member, online: true }));
    for (const [id, cards] of Object.entries(state.hands)) {
      if (!onlineIds.has(id) && cards.length > 0) {
        const info = state.players[id] ?? {
          name: "未知玩家",
          color: "#888888",
          role: "PLAYER" as const,
        };
        result.push({ member: { id, ...info }, online: false });
      }
    }
    return result;
  }, [self, others, state.hands, state.players]);

  // 只保留仍在对应玩家名下的已选牌
  const activeSelection = useMemo(() => {
    const result: CardSelection = {};
    for (const [id, cards] of Object.entries(selection)) {
      const hand = state.hands[id] ?? [];
      const kept = cards.filter((card) => hand.includes(card));
      if (kept.length > 0) {
        result[id] = kept;
      }
    }
    return result;
  }, [selection, state.hands]);
  const selectedCount = Object.values(activeSelection).reduce(
    (sum, cards) => sum + cards.length,
    0,
  );

  function toggleCard(playerId: string, card: CardId) {
    setSelection((previous) => {
      const cards = previous[playerId] ?? [];
      return {
        ...previous,
        [playerId]: cards.includes(card)
          ? cards.filter((item) => item !== card)
          : [...cards, card],
      };
    });
  }

  async function handleDraw() {
    if (self && countValid) {
      await draw(self, count);
    }
  }

  async function handleShuffleAll() {
    setConfirmingShuffleAll(false);
    if (await shuffleAll()) {
      setSelection({});
    }
  }

  async function handleReturn() {
    if (await returnCards(activeSelection)) {
      setSelection({});
    }
  }

  return (
    <div className="app">
      <header className="top">
        <h1>扑克牌</h1>
        <span className="deck-count">
          牌堆剩余 <strong>{deckCount}</strong> / {DECK_SIZE}
        </span>
      </header>

      <form
        className="panel draw"
        onSubmit={(event) => {
          event.preventDefault();
          handleDraw();
        }}
      >
        <label htmlFor="draw-count">抽牌数量</label>
        <input
          id="draw-count"
          type="number"
          inputMode="numeric"
          min={1}
          max={Math.max(deckCount, 1)}
          step={1}
          value={countText}
          onChange={(event) => setCountText(event.target.value)}
        />
        <button
          type="submit"
          className="primary"
          disabled={!self || busy || !countValid}
        >
          抽牌
        </button>
        {deckCount === 0 && <span className="hint">牌堆已经抽完</span>}
      </form>

      {isGM && (
        <div className="panel gm">
          <div className="gm-actions">
            {confirmingShuffleAll ? (
              <>
                <button
                  type="button"
                  className="danger"
                  disabled={busy}
                  onClick={handleShuffleAll}
                >
                  确认收回所有牌并重洗
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmingShuffleAll(false)}
                >
                  取消
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setConfirmingShuffleAll(true)}
                >
                  全部洗牌
                </button>
                <button
                  type="button"
                  disabled={busy || deckCount < 2}
                  onClick={() => shuffleDeck()}
                >
                  只洗牌堆
                </button>
                <button
                  type="button"
                  disabled={busy || selectedCount === 0}
                  onClick={handleReturn}
                >
                  放回所选（{selectedCount} 张）
                </button>
                {selectedCount > 0 && (
                  <button type="button" onClick={() => setSelection({})}>
                    取消选择
                  </button>
                )}
              </>
            )}
          </div>
          <p className="hint">点选任意玩家栏里的牌，再点“放回所选”可将其放回牌堆。</p>
        </div>
      )}

      <div className="columns">
        {columns.map(({ member, online }) => (
          <PlayerColumn
            key={member.id}
            member={member}
            cards={state.hands[member.id] ?? []}
            isSelf={member.id === self?.id}
            online={online}
            selected={activeSelection[member.id] ?? []}
            onToggle={isGM ? (card) => toggleCard(member.id, card) : undefined}
          />
        ))}
      </div>
    </div>
  );
}
