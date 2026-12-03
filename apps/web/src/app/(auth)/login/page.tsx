import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { LoginForm } from "@/components/auth/login-form";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage() {
  if (await auth()) redirect("/dashboard");
  return (
    <Card>
      <CardTitle>Log in</CardTitle>
      <CardDescription>Welcome back. Your party is waiting.</CardDescription>
      <div className="mt-6">
        <LoginForm />
      </div>
      <p className="mt-6 text-center text-sm text-muted">
        New here?{" "}
        <Link href="/register" className="text-cyan hover:underline">
          Create an account
        </Link>
      </p>
    </Card>
  );
}
