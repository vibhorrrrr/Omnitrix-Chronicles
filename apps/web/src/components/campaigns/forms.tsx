"use client";

import { useActionState, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  chooseCharacterAction, createCampaignAction, deleteCampaignAction, inviteAction, removeMemberAction, respondAction, revokeAction, type CampaignActionState,
} from "@/server/campaigns/actions";

function Status({ state }: { state: CampaignActionState }) {
  if (state.error) return <p className="mt-2 text-sm text-danger" role="alert">{state.error}</p>;
  if (state.ok) return <p className="mt-2 text-sm text-plasma" role="status">{state.ok}</p>;
  return null;
}

/** Runs a server action from a button and shows its result. */
function useRun() {
  const [pending, start] = useTransition();
  const [state, setState] = useState<CampaignActionState>({});
  return { pending, state, run: (fn: () => Promise<CampaignActionState>) => start(async () => setState((await fn()) ?? {})) };
}

export function CreateCampaignForm() {
  const [state, action, pending] = useActionState(createCampaignAction, {});
  return (
    <form action={action} className="mt-4 space-y-3">
      <div className="space-y-1.5">
        <Label htmlFor="name">Name</Label>
        <Input id="name" name="name" required minLength={3} maxLength={60} placeholder="Summer of the Omnitrix" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="description">Description (optional)</Label>
        <textarea id="description" name="description" maxLength={500} rows={3}
          className="w-full rounded-md border border-line bg-panel-raised px-3 py-2 text-sm text-ink placeholder:text-muted focus:border-cyan focus:outline-none" />
      </div>
      <Button type="submit" disabled={pending}>{pending ? "Creating…" : "Create campaign"}</Button>
      <Status state={state} />
    </form>
  );
}

export function InviteResponse({ inviteId }: { inviteId: string }) {
  const { pending, state, run } = useRun();
  return (
    <div>
      <div className="flex gap-2">
        <Button size="sm" disabled={pending} onClick={() => run(() => respondAction(inviteId, true))}>Accept</Button>
        <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => respondAction(inviteId, false))}>Decline</Button>
      </div>
      <Status state={state} />
    </div>
  );
}

export function InviteForm({ campaignId }: { campaignId: string }) {
  const [state, action, pending] = useActionState(inviteAction.bind(null, campaignId), {});
  return (
    <form action={action} className="mt-3">
      <Label htmlFor="username" className="sr-only">Username</Label>
      <div className="flex gap-2">
        <Input id="username" name="username" required placeholder="Username" autoComplete="off" />
        <Button type="submit" size="md" disabled={pending}>Invite</Button>
      </div>
      <Status state={state} />
    </form>
  );
}

export function RevokeInvite({ campaignId, inviteId }: { campaignId: string; inviteId: string }) {
  const { pending, run } = useRun();
  return <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => revokeAction(campaignId, inviteId))}>Revoke</Button>;
}

export function MemberActions({ campaignId, userId, canRemove, self }: { campaignId: string; userId: string; canRemove: boolean; self: boolean }) {
  const { pending, state, run } = useRun();
  if (!canRemove) return null;
  return (
    <span className="text-right">
      <Button size="sm" variant="ghost" disabled={pending}
        onClick={() => { if (confirm(self ? "Leave this campaign?" : "Remove this player?")) run(() => removeMemberAction(campaignId, userId)); }}>
        {self ? "Leave" : "Remove"}
      </Button>
      <Status state={state} />
    </span>
  );
}

export function CharacterPicker({ campaignId, current, characters }: { campaignId: string; current: string | null; characters: { id: string; name: string; level: number }[] }) {
  const { pending, state, run } = useRun();
  if (characters.length === 0) return <CardDescription className="mt-2">Create a character first to bring one to the table.</CardDescription>;
  return (
    <div className="mt-3">
      <Label htmlFor="character" className="sr-only">Character</Label>
      <select id="character" defaultValue={current ?? ""} disabled={pending}
        onChange={(e) => run(() => chooseCharacterAction(campaignId, e.target.value || null))}
        className="h-10 w-full rounded-md border border-line bg-panel-raised px-3 text-sm text-ink focus:border-cyan focus:outline-none">
        <option value="">No character</option>
        {characters.map((c) => <option key={c.id} value={c.id}>{c.name} (level {c.level})</option>)}
      </select>
      <Status state={state} />
    </div>
  );
}

export function DangerZone({ campaignId }: { campaignId: string }) {
  const { pending, state, run } = useRun();
  return (
    <Card className="border-danger/40">
      <CardTitle>Delete campaign</CardTitle>
      <CardDescription>Removes the campaign, its members and its chat history for everyone.</CardDescription>
      <Button className="mt-3" size="sm" variant="secondary" disabled={pending}
        onClick={() => { if (confirm("Delete this campaign for everyone? This cannot be undone.")) run(() => deleteCampaignAction(campaignId)); }}>
        Delete campaign
      </Button>
      <Status state={state} />
    </Card>
  );
}
