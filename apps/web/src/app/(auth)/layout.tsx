import type { ReactNode } from "react";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-md py-12 sm:py-20">
      <p aria-hidden className="readout mb-3 flex items-center gap-2 text-muted">
        <span className="led animate-blink text-phosphor" />
        Secure channel · Operator authentication
      </p>
      {children}
    </div>
  );
}
