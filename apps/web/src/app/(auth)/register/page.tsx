import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { RegisterForm } from "@/components/auth/register-form";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = { title: "Create account" };

export default async function RegisterPage() {
  if (await auth()) redirect("/dashboard");
  return (
    <Card>
      <CardTitle>Create account</CardTitle>
      <CardDescription>One account for every campaign you play or run.</CardDescription>
      <div className="mt-6">
        <RegisterForm />
      </div>
      <p className="mt-6 text-center text-sm text-muted">
        Already registered?{" "}
        <Link href="/login" className="text-cyan hover:underline">
          Log in
        </Link>
      </p>
    </Card>
  );
}
