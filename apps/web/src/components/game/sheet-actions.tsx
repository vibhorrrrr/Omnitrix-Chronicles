"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { equipAction, revertAction, transformAction, unlockAction, useItemAction, type ActionState } from "@/server/game/actions";

function useAction() {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<ActionState>({});
  const run = (fn: () => Promise<ActionState>) => start(async () => setMsg(await fn()));
  return { pending, msg, run };
}

function Note({ msg }: { msg: ActionState }) {
  if (!msg.error && !msg.ok) return null;
  return <p role="status" className={msg.error ? "mt-2 text-xs text-danger" : "mt-2 text-xs text-plasma"}>{msg.error ?? msg.ok}</p>;
}

export function TransformButton({ characterId, alienId, disabled, reason }: { characterId: string; alienId: string; disabled: boolean; reason: string | null }) {
  const { pending, msg, run } = useAction();
  return (
    <div>
      <Button size="sm" disabled={disabled || pending} onClick={() => run(() => transformAction(characterId, alienId))} title={reason ?? undefined}>
        {pending ? "Transforming…" : "Transform"}
      </Button>
      <Note msg={msg} />
    </div>
  );
}

export function RevertButton({ characterId }: { characterId: string }) {
  const { pending, msg, run } = useAction();
  return (
    <div>
      <Button size="sm" variant="secondary" disabled={pending} onClick={() => run(() => revertAction(characterId))}>Return to human form</Button>
      <Note msg={msg} />
    </div>
  );
}

export function UnlockButton({ characterId, alienId }: { characterId: string; alienId: string }) {
  const { pending, msg, run } = useAction();
  return (
    <div>
      <Button size="sm" variant="secondary" disabled={pending} onClick={() => run(() => unlockAction(characterId, alienId))}>Unlock DNA</Button>
      <Note msg={msg} />
    </div>
  );
}

export function ItemButtons({ characterId, inventoryId, kind, equipped }: { characterId: string; inventoryId: string; kind: string; equipped: boolean }) {
  const { pending, msg, run } = useAction();
  return (
    <div className="text-right">
      {kind === "consumable" && <Button size="sm" variant="secondary" disabled={pending} onClick={() => run(() => useItemAction(characterId, inventoryId))}>Use</Button>}
      {kind === "equipment" && (
        <Button size="sm" variant={equipped ? "ghost" : "secondary"} disabled={pending} onClick={() => run(() => equipAction(characterId, inventoryId, !equipped))}>
          {equipped ? "Unequip" : "Equip"}
        </Button>
      )}
      <Note msg={msg} />
    </div>
  );
}
