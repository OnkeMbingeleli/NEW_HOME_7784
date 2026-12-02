import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const queueSelection = z.object({ route_id: z.string().uuid(), rank_id: z.string().uuid() });

export const getDispatchQueue = createServerFn({ method: "POST" })
  .validator((input: unknown) => queueSelection.parse(input))
  .handler(async ({ data }) => {
    const { readDispatchQueue } = await import("@/lib/transport.server");
    return readDispatchQueue(data);
  });

export const registerDispatchQueue = createServerFn({ method: "POST" })
  .validator((input: unknown) =>
    queueSelection
      .extend({
        number_plate: z.string().trim().min(3).max(24),
        vehicle_token: z.string().uuid(),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const { registerVehicleInQueue } = await import("@/lib/transport.server");
    return registerVehicleInQueue(data);
  });

export const setDispatchQueuePresence = createServerFn({ method: "POST" })
  .validator((input: unknown) =>
    z.object({ entry_id: z.string().uuid(), away: z.boolean() }).parse(input),
  )
  .handler(async ({ data }) => {
    const { updateQueuePresence } = await import("@/lib/transport.server");
    return updateQueuePresence(data);
  });

export const recordLongDistancePass = createServerFn({ method: "POST" })
  .validator((input: unknown) =>
    z
      .object({
        paper_number: z.string().trim().min(1).max(64),
        number_plate: z.string().trim().min(3).max(24),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const { createLongDistancePass } = await import("@/lib/transport.server");
    return createLongDistancePass(data);
  });

export const listLongDistancePasses = createServerFn({ method: "GET" }).handler(async () => {
  const { readLongDistancePasses } = await import("@/lib/transport.server");
  return readLongDistancePasses();
});

export const checkLongDistancePass = createServerFn({ method: "POST" })
  .validator((input: unknown) =>
    z
      .union([
        z.object({ number_plate: z.string().trim().min(3).max(24) }),
        z.object({ pass_id: z.string().uuid() }),
      ])
      .parse(input),
  )
  .handler(async ({ data }) => {
    const { inspectLongDistancePass } = await import("@/lib/transport.server");
    return inspectLongDistancePass(data);
  });
