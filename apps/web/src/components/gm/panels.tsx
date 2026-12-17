"use client";

import { useActionState, useState, useTransition, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import * as A from "@/server/gm/actions";

type Opt = { id: string; name: string };
const field = "w-full rounded-md border border-line bg-panel-raised px-3 py-2 text-sm text-ink placeholder:text-muted focus:border-cyan focus:outline-none";

function Status({ state }: { state: A.GmState }) {
  if (state.error) return <p className="mt-2 text-sm text-danger" role="alert">{state.error}</p>;
  if (state.ok) return <p className="mt-2 text-sm text-plasma" role="status">{state.ok}</p>;
  return null;
}

/** A small button that runs a server action and shows its result inline. */
export function ActionButton({ run, children, variant = "secondary", confirmText }: { run: () => Promise<A.GmState>; children: ReactNode; variant?: "primary" | "secondary" | "ghost"; confirmText?: string }) {
  const [pending, start] = useTransition();
  const [state, setState] = useState<A.GmState>({});
  return (
    <span className="inline-flex flex-col">
      <Button size="sm" variant={variant} disabled={pending} onClick={() => { if (!confirmText || confirm(confirmText)) start(async () => setState(await run())); }}>{children}</Button>
      {state.error && <span className="mt-1 text-xs text-danger" role="alert">{state.error}</span>}
    </span>
  );
}

function useForm(action: (p: A.GmState, f: FormData) => Promise<A.GmState>) {
  return useActionState(action, {});
}

export function NarrationForm({ campaignId, npcs }: { campaignId: string; npcs: Opt[] }) {
  const [state, action, pending] = useForm(A.narrateAction.bind(null, campaignId));
  return (
    <form action={action} className="mt-3 space-y-2">
      <Label htmlFor="narration" className="sr-only">Narration</Label>
      <textarea id="narration" name="text" rows={3} maxLength={1000} required placeholder="The Rust Bucket pulls into a dusty town at sunset…" className={field} />
      <div className="flex flex-wrap items-center gap-2">
        <select name="npcId" aria-label="Speaker" className={cn(field, "w-auto")}>
          <option value="">Narrator</option>
          {npcs.map((n) => <option key={n.id} value={n.id}>{n.name} speaks</option>)}
        </select>
        <Button type="submit" disabled={pending}>Post to story</Button>
      </div>
      <Status state={state} />
    </form>
  );
}

export function NpcForm({ campaignId }: { campaignId: string }) {
  const [state, action, pending] = useForm(A.createNpcAction.bind(null, campaignId));
  return (
    <form action={action} className="mt-3 space-y-2">
      <Input name="name" required minLength={2} maxLength={40} placeholder="Name, e.g. Azmuth" aria-label="NPC name" />
      <textarea name="description" rows={2} maxLength={500} placeholder="Who are they? (players see this once revealed)" aria-label="NPC description" className={field} />
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <select name="disposition" aria-label="Disposition" className={cn(field, "w-auto")} defaultValue="NEUTRAL">
          <option value="ALLY">Ally</option><option value="NEUTRAL">Neutral</option><option value="HOSTILE">Hostile</option>
        </select>
        <label className="flex items-center gap-2"><input type="checkbox" name="hidden" defaultChecked /> Hidden from players</label>
        <Button type="submit" size="sm" disabled={pending}>Add NPC</Button>
      </div>
      <Status state={state} />
    </form>
  );
}

export function QuestForm({ campaignId, quests, items }: { campaignId: string; quests: Opt[]; items: Opt[] }) {
  const [state, action, pending] = useForm(A.createQuestAction.bind(null, campaignId));
  return (
    <form action={action} className="mt-3 space-y-2">
      <Input name="title" required minLength={3} maxLength={80} placeholder="Quest title" aria-label="Quest title" />
      <textarea name="description" rows={2} maxLength={1000} placeholder="What's going on?" aria-label="Quest description" className={field} />
      <textarea name="objectives" rows={3} required placeholder={"One objective per line\nFind the crashed pod\nGet back to the Rust Bucket"} aria-label="Objectives" className={field} />
      {quests.length > 0 && (
        <fieldset className="text-sm">
          <legend className="text-xs uppercase tracking-wider text-muted">Requires completing</legend>
          <div className="mt-1 flex flex-wrap gap-3">{quests.map((q) => <label key={q.id} className="flex items-center gap-2"><input type="checkbox" name="prerequisiteIds" value={q.id} /> {q.name}</label>)}</div>
        </fieldset>
      )}
      <div className="grid grid-cols-[1fr_1fr_80px] gap-2">
        <Input name="rewardXp" type="number" min={0} max={10000} placeholder="Reward XP" aria-label="Reward XP" />
        <select name="rewardItem" aria-label="Reward item" className={field}><option value="">No item</option>{items.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}</select>
        <Input name="rewardQty" type="number" min={1} max={99} defaultValue={1} aria-label="Reward quantity" />
      </div>
      <Button type="submit" size="sm" disabled={pending}>Create quest (as draft)</Button>
      <Status state={state} />
    </form>
  );
}

export function RewardForm({ campaignId, party, items }: { campaignId: string; party: Opt[]; items: Opt[] }) {
  const [state, action, pending] = useForm(A.awardAction.bind(null, campaignId));
  if (party.length === 0) return <p className="mt-2 text-sm text-muted">No characters at the table yet.</p>;
  return (
    <form action={action} className="mt-3 space-y-2">
      <fieldset className="flex flex-wrap gap-3 text-sm">
        <legend className="sr-only">Characters</legend>
        {party.map((p) => <label key={p.id} className="flex items-center gap-2"><input type="checkbox" name="characterIds" value={p.id} defaultChecked /> {p.name}</label>)}
      </fieldset>
      <div className="grid grid-cols-[1fr_1fr_80px] gap-2">
        <Input name="xp" type="number" min={0} max={10000} placeholder="XP" aria-label="XP" />
        <select name="itemId" aria-label="Item" className={field}><option value="">No item</option>{items.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}</select>
        <Input name="quantity" type="number" min={1} max={99} defaultValue={1} aria-label="Quantity" />
      </div>
      <Button type="submit" size="sm" disabled={pending}>Award</Button>
      <Status state={state} />
    </form>
  );
}

export function EncounterForm({ campaignId, enemies }: { campaignId: string; enemies: { id: string; name: string; hp: number }[] }) {
  const [state, action, pending] = useForm(A.createEncounterAction.bind(null, campaignId));
  return (
    <form action={action} className="mt-3 space-y-2">
      <Input name="name" required minLength={3} maxLength={60} placeholder="Encounter name, e.g. Drone ambush" aria-label="Encounter name" />
      <div className="grid gap-2 sm:grid-cols-2">
        {enemies.map((e) => (
          <label key={e.id} className="flex items-center justify-between gap-2 rounded-md bg-panel-raised px-3 py-2 text-sm">
            <span>{e.name} <span className="text-xs text-muted">{e.hp} HP</span></span>
            <Input name={`count:${e.id}`} type="number" min={0} max={6} defaultValue={0} className="h-8 w-16" aria-label={`${e.name} count`} />
          </label>
        ))}
      </div>
      <Button type="submit" size="sm" disabled={pending}>Save encounter</Button>
      <Status state={state} />
    </form>
  );
}
