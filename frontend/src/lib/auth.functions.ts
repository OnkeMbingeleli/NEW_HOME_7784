import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
export type { AppRole, CodetaUser } from "@/lib/auth.server";

export const getCurrentUser = createServerFn({ method: "GET" }).handler(async () => {
  const { currentUser } = await import("@/lib/auth.server");
  return currentUser();
});

export const signIn = createServerFn({ method: "POST" })
  .validator((input: unknown) =>
    z
      .object({ email: z.string().email().max(255), password: z.string().min(1).max(256) })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const { signInWithPassword } = await import("@/lib/auth.server");
    return signInWithPassword(data);
  });

export const signOut = createServerFn({ method: "POST" }).handler(async () => {
  const { signOutCurrent } = await import("@/lib/auth.server");
  return signOutCurrent();
});

export const createFieldAccount = createServerFn({ method: "POST" })
  .validator((input: unknown) =>
    z
      .object({
        email: z.string().email().max(255),
        full_name: z.string().trim().min(1).max(120),
        surname: z.string().trim().max(120).optional(),
        password: z.string().min(12).max(256),
        role: z.enum(["marshal", "patroller", "route_office", "scanner"]),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const { createFieldAccount: create } = await import("@/lib/auth.server");
    return create(data);
  });
