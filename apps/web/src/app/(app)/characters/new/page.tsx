import type { Metadata } from "next";
import { CreateCharacterForm } from "@/components/game/create-form";

export const metadata: Metadata = { title: "New character" };

export default function NewCharacterPage() {
  return (
    <div className="space-y-6">
      <header>
        <p className="font-display text-xs uppercase tracking-[0.35em] text-plasma">Character creation</p>
        <h1 className="mt-2 font-display text-3xl font-bold">Create your hero</h1>
      </header>
      <CreateCharacterForm />
    </div>
  );
}
