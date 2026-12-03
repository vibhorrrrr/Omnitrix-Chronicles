"use client";

import { useActionState } from "react";
import { FormAlert } from "@/components/auth/form-alert";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { loginAction, type AuthFormState } from "@/server/auth/actions";

export function LoginForm() {
  const [state, action, pending] = useActionState<AuthFormState, FormData>(loginAction, {});
  return (
    <form action={action} className="space-y-4" noValidate>
      <FormAlert message={state.error} />
      <FormField name="email" label="Email" type="email" autoComplete="email" required defaultValue={state.values?.email} />
      <FormField name="password" label="Password" type="password" autoComplete="current-password" required />
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "Signing in…" : "Log in"}
      </Button>
    </form>
  );
}
