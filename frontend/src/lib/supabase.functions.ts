import { createServerFn } from "@tanstack/react-start";

const acceptInput = (input: unknown) => input;

export const queryCodeta = createServerFn({ method: "POST" })
  .validator(acceptInput)
  .handler(async ({ data }) => {
    const { queryCodeta: execute } = await import("@/lib/supabase.operations.server");
    return execute({ data: data as never });
  });

export const rpcCodeta = createServerFn({ method: "POST" })
  .validator(acceptInput)
  .handler(async ({ data }) => {
    const { rpcCodeta: execute } = await import("@/lib/supabase.operations.server");
    return execute({ data: data as never });
  });

export const uploadPatrolEvidence = createServerFn({ method: "POST" })
  .validator(acceptInput)
  .handler(async ({ data }) => {
    const { uploadPatrolEvidence: execute } = await import("@/lib/supabase.operations.server");
    return execute({ data: data as never });
  });

export const signedPatrolEvidence = createServerFn({ method: "POST" })
  .validator(acceptInput)
  .handler(async ({ data }) => {
    const { signedPatrolEvidence: execute } = await import("@/lib/supabase.operations.server");
    return execute({ data: data as never });
  });

export const deletePatrolEvidence = createServerFn({ method: "POST" })
  .validator(acceptInput)
  .handler(async ({ data }) => {
    const { deletePatrolEvidence: execute } = await import("@/lib/supabase.operations.server");
    return execute({ data: data as never });
  });
