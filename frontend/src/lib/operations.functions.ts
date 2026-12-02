import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const actionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("settings"),
    dailyCap: z.number().int().min(1).max(100),
    inspections: z.boolean(),
  }),
  z.object({
    action: z.literal("route"),
    branchId: z.string().uuid(),
    name: z.string().trim().min(2).max(160),
    code: z.string().trim().min(1).max(40),
  }),
  z.object({
    action: z.literal("rank"),
    branchId: z.string().uuid(),
    name: z.string().trim().min(2).max(120),
    code: z.string().trim().min(1).max(20),
  }),
]);
export const saveOperations = createServerFn({ method: "POST" })
  .validator((input: unknown) => actionSchema.parse(input))
  .handler(async ({ data }) => {
    const { updateOperations } = await import("@/lib/operations.server");
    return updateOperations(data);
  });
export const monthlyMovement = createServerFn({ method: "GET" })
  .validator((input: unknown) =>
    z
      .object({ month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/), ownerId: z.string().uuid() })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const { ownerMonthlyReport } = await import("@/lib/operations.server");
    return ownerMonthlyReport(data);
  });
