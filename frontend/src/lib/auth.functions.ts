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
