import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const resolveVehicleQr = createServerFn({ method: "POST" })
  .validator((input: unknown) =>
    z.object({ plate: z.string().min(3).max(24), token: z.string().uuid() }).parse(input),
  )
  .handler(async ({ data }) => {
    const { resolveSticker } = await import("@/lib/scan.server");
    return resolveSticker(data);
  });
