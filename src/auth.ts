import NextAuth from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import type { Role } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import authConfig from './auth.config';

const credsSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export const { handlers, signIn, signOut, auth } = NextAuth({
  ...authConfig,
  session: { strategy: 'jwt' },
  providers: [
    Credentials({
      credentials: { email: {}, password: {} },
      async authorize(raw) {
        const parsed = credsSchema.safeParse(raw);
        if (!parsed.success) return null;
        const user = await prisma.user.findFirst({
          where: { email: parsed.data.email.toLowerCase(), active: true },
        });
        if (!user) return null;
        const ok = await bcrypt.compare(parsed.data.password, user.passwordHash);
        if (!ok) return null;
        return { id: user.id, email: user.email, name: user.name, role: user.role };
      },
    }),
  ],
  callbacks: {
    ...authConfig.callbacks,
    async jwt({ token, user }) {
      if (user) {
        (token as { id?: string }).id = user.id;
        (token as { role?: Role }).role = user.role;
      }
      return token;
    },
    async session({ session, token }) {
      if (token && session.user) {
        const t = token as { id?: string; role?: Role; sub?: string };
        session.user.id = (t.id ?? t.sub ?? '') as string;
        session.user.role = (t.role ?? 'MANAGER') as Role;
      }
      return session;
    },
  },
});
