"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getPrisma } from "@omnitrix/database";
import { requireUser } from "@/server/auth/session";
import { createCharacter, revert, setEquipped, transform, unlockAlien, useItem } from "./characters";

export interface CreateCharacterState {
  error?: string;
  fieldErrors?: Record<string, string[]>;
}

export interface ActionState {
  error?: string;
  ok?: string;
}

/** The client sends JSON in a hidden field; the server re-validates everything. */
export async function createCharacterAction(_prev: CreateCharacterState, formData: FormData): Promise<CreateCharacterState> {
  const user = await requireUser();
  let input: unknown;
  try {
    input = JSON.parse(String(formData.get("payload") ?? "{}"));
  } catch {
    return { error: "Malformed request." };
  }
  const result = await createCharacter(getPrisma(), user.id, input);
  if (!result.ok) return { error: result.message, fieldErrors: result.fieldErrors };
  revalidatePath("/characters");
  redirect(`/characters/${result.value.id}`);
}

async function run(characterId: string, fn: (userId: string) => Promise<{ ok: boolean; message?: string }>, success: string): Promise<ActionState> {
  const user = await requireUser();
  const result = await fn(user.id);
  revalidatePath(`/characters/${characterId}`);
  return result.ok ? { ok: success } : { error: result.message };
}

export async function transformAction(characterId: string, alienId: string): Promise<ActionState> {
  return run(characterId, (uid) => transform(getPrisma(), uid, characterId, alienId), "It's hero time!");
}

export async function revertAction(characterId: string): Promise<ActionState> {
  return run(characterId, (uid) => revert(getPrisma(), uid, characterId), "Back to human form.");
}

export async function unlockAction(characterId: string, alienId: string): Promise<ActionState> {
  return run(characterId, (uid) => unlockAlien(getPrisma(), uid, characterId, alienId), "New DNA unlocked.");
}

export async function useItemAction(characterId: string, inventoryId: string): Promise<ActionState> {
  return run(characterId, (uid) => useItem(getPrisma(), uid, characterId, inventoryId), "Item used.");
}

export async function equipAction(characterId: string, inventoryId: string, equipped: boolean): Promise<ActionState> {
  return run(characterId, (uid) => setEquipped(getPrisma(), uid, characterId, inventoryId, equipped), equipped ? "Equipped." : "Unequipped.");
}

export async function startCombatAction(characterId: string, encounterId: string): Promise<ActionState & { id?: string }> {
  const { startEncounter } = await import("./combat");
  const user = await requireUser();
  const r = await startEncounter(getPrisma(), user.id, characterId, encounterId);
  revalidatePath(`/characters/${characterId}/combat`);
  return r.ok ? { ok: "Fight started.", id: r.value.id } : { error: r.message };
}

export async function combatAction(characterId: string, encounterRowId: string, action: import("@omnitrix/combat").Action): Promise<ActionState> {
  const { takeAction } = await import("./combat");
  const user = await requireUser();
  const r = await takeAction(getPrisma(), user.id, encounterRowId, action);
  revalidatePath(`/characters/${characterId}/combat`);
  revalidatePath(`/characters/${characterId}`);
  return r.ok ? { ok: r.value.status } : { error: r.message };
}
