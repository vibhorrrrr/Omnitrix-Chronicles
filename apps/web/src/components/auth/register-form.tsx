"use client";

import { useActionState } from "react";
import { FormAlert } from "@/components/auth/form-alert";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { registerAction, type AuthFormState } from "@/server/auth/actions";

export function RegisterForm() {
  const [state, action, pending] = useActionState<AuthFormState, FormData>(registerAction, {});
  const errs = state.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-4" noValidate>
      <FormAlert message={state.error} />
      <FormField name="email" label="Email" type="email" autoComplete="email" required defaultValue={state.values?.email} errors={errs.email} />
      <FormField
        name="username"
        label="Username"
        autoComplete="username"
        required
        defaultValue={state.values?.username}
        errors={errs.username}
        hint="3–24 characters: letters, numbers, underscores."
      />
      <FormField
        name="password"
        label="Password"
        type="password"
        autoComplete="new-password"
        required
        errors={errs.password}
        hint="At least 8 characters, including a letter and a number."
      />
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "Creating account…" : "Create account"}
      </Button>
    </form>
  );
}
