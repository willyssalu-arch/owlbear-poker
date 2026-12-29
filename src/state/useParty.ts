import { useEffect, useMemo, useState } from "react";
import OBR, { type Player } from "@owlbear-rodeo/sdk";
import type { PlayerInfo } from "./deck";

export interface Member extends PlayerInfo {
  id: string;
}

function toMember(player: Player): Member {
  return {
    id: player.id,
    name: player.name,
    color: player.color,
    role: player.role,
  };
}

/** 当前玩家自己，以及房间里的其他在线成员 */
export function useParty() {
  const [self, setSelf] = useState<Member | null>(null);
  const [players, setPlayers] = useState<Player[]>([]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      OBR.player.getId(),
      OBR.player.getName(),
      OBR.player.getColor(),
      OBR.player.getRole(),
    ]).then(([id, name, color, role]) => {
      if (!cancelled) {
        setSelf({ id, name, color, role });
      }
    });
    const unsubscribe = OBR.player.onChange((player) => {
      setSelf(toMember(player));
    });
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    OBR.party.getPlayers().then(setPlayers);
  }, []);
  useEffect(() => OBR.party.onChange(setPlayers), []);

  // 同一个人开多个窗口时只保留一栏，并排除自己
  const others = useMemo(() => {
    const seen = new Set<string>(self ? [self.id] : []);
    const result: Member[] = [];
    for (const player of players) {
      if (!seen.has(player.id)) {
        seen.add(player.id);
        result.push(toMember(player));
      }
    }
    return result;
  }, [players, self]);

  return { self, others };
}
