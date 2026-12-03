import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { getPrisma } from "@omnitrix/database";
import type { PlatformRole } from "@omnitrix/shared-types";
import { authenticateUser } from "@/server/auth/users";

class InvalidCredentials extends CredentialsSignin {
  override code = "invalid_credentials";
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  session: { strategy: "jwt", maxAge: 60 * 60 * 24 * 7 },
  pages: { signIn: "/login" },
  logger: {
    // Failed logins are expected user errors, not server errors.
    error(error) {
      if (error instanceof CredentialsSignin) return;
      console.error(error);
    },
  },
  providers: [
    Credentials({
      credentials: { email: {}, password: {} },
      async authorize(credentials) {
        const user = await authenticateUser(getPrisma(), credentials);
        if (!user) throw new InvalidCredentials();
        return { id: user.id, email: user.email, name: user.username, role: user.role };
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.sub = user.id;
        token.role = user.role;
      }
      return token;
    },
    session({ session, token }) {
      if (token.sub) session.user.id = token.sub;
      session.user.role = token.role ?? "USER";
      return session;
    },
  },
});

declare module "next-auth" {
  interface User {
    role?: PlatformRole;
  }
  interface Session {
    user: { id: string; role: PlatformRole; name?: string | null; email?: string | null };
  }
}

declare module "@auth/core/jwt" {
  interface JWT {
    role?: PlatformRole;
  }
}
