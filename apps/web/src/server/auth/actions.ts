"use server";

import { AuthError } from "next-auth";
import { getPrisma } from "@omnitrix/database";
import { signIn } from "@/auth";
import { registerUser } from "./users";

export interface AuthFormState {
  error?: string;
  fieldErrors?: Record<string, string[]>;
  values?: { email?: string; username?: string };
}

function str(formData: FormData, key: string): string {
  const v = formData.get(key);
  return typeof v === "string" ? v : "";
}

async function signInWithCredentials(email: string, password: string): Promise<AuthFormState | never> {
  try {
    // On success this throws a redirect, which must propagate.
    await signIn("credentials", { email, password, redirectTo: "/dashboard" });
    return {};
  } catch (err) {
    if (err instanceof AuthError) {
      const code = (err as AuthError & { code?: string }).code;
      if (code === "rate_limited") return { error: "Too many failed sign-in attempts. Try again in 15 minutes." };
      return { error: "Invalid email or password." };
    }
    throw err;
  }
}

export async function loginAction(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const email = str(formData, "email");
  const result = await signInWithCredentials(email, str(formData, "password"));
  return { ...result, values: { email } };
}

export async function registerAction(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const input = { email: str(formData, "email"), username: str(formData, "username"), password: str(formData, "password") };
  const values = { email: input.email, username: input.username };

  const result = await registerUser(getPrisma(), input);
  if (!result.ok) return { fieldErrors: result.fieldErrors, values };

  const signInResult = await signInWithCredentials(result.user.email, input.password);
  return { ...signInResult, values };
}
