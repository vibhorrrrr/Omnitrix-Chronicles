"use client";

import type { Action, CombatState } from "@omnitrix/combat";
import type { Alien } from "@omnitrix/shared-types";
import { Battle } from "@/components/game/battle";
import { encounterAct } from "@/server/gm/actions";

export function GroupBattle(props: { campaignId: string; encounterId: string; state: CombatState; aliens: Alien[]; items: Record<string, string>; meFighterId: string | null; notice?: string }) {
  const { campaignId, encounterId, ...rest } = props;
  return (
    <Battle {...rest} characterId="" id={encounterId} backHref={`/campaigns/${campaignId}`}
      onAction={(a: Action) => encounterAct(campaignId, encounterId, a)} />
  );
}
