import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { getPrisma } from "@omnitrix/database";
import type { PlatformRole } from "@omnitrix/shared-types";
import { clearLoginFailures, clientIp, isLoginThrottled, loginKeys, recordLoginFailure } from "@/server/auth/rate-limit";
import { authenticateUser } from "@/server/auth/users";

class InvalidCredentials extends CredentialsSignin {
  override code = "invalid_credentials";
}

class TooManyAttempts extends CredentialsSignin {
  override code = "rate_limited";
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
      async authorize(credentials, request) {
        const prisma = getPrisma();
        const keys = loginKeys(credentials?.email, clientIp(request?.headers));
        // Checked before the password hash, so throttled guesses cost almost nothing.
        if (await isLoginThrottled(prisma, keys)) throw new TooManyAttempts();
        const user = await authenticateUser(prisma, credentials);
        if (!user) {
          await recordLoginFailure(prisma, keys);
          throw new InvalidCredentials();
        }
        await clearLoginFailures(prisma, keys);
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
