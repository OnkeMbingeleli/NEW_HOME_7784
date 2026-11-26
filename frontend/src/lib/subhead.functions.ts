import { createServerFn } from "@tanstack/react-start";

const acceptInput = (input: unknown) => input;
const serverActions = () => import("@/lib/subhead.operations.server");

export const listOfficesPublic = createServerFn({ method: "GET" }).handler(async () => {
  const { listOfficesPublic: execute } = await serverActions();
  return execute();
});

export const subheadLogin = createServerFn({ method: "POST" })
  .validator(acceptInput)
  .handler(async ({ data }) => {
    const { subheadLogin: execute } = await serverActions();
    return execute({ data: data as never });
  });

export const subheadHeartbeat = createServerFn({ method: "POST" })
  .validator(acceptInput)
  .handler(async ({ data }) => {
    const { subheadHeartbeat: execute } = await serverActions();
    return execute({ data: data as never });
  });

export const subheadLogout = createServerFn({ method: "POST" })
  .validator(acceptInput)
  .handler(async ({ data }) => {
    const { subheadLogout: execute } = await serverActions();
    return execute({ data: data as never });
  });

export const getSubheadMapData = createServerFn({ method: "POST" })
  .validator(acceptInput)
  .handler(async ({ data }) => {
    const { getSubheadMapData: execute } = await serverActions();
    return execute({ data: data as never });
  });

export const adminListOffices = createServerFn({ method: "POST" })
  .validator(acceptInput)
  .handler(async ({ data }) => {
    const { adminListOffices: execute } = await serverActions();
    return execute({ data: data as never });
  });

export const adminCreateOffice = createServerFn({ method: "POST" })
  .validator(acceptInput)
  .handler(async ({ data }) => {
    const { adminCreateOffice: execute } = await serverActions();
    return execute({ data: data as never });
  });

export const adminUpdateOffice = createServerFn({ method: "POST" })
  .validator(acceptInput)
  .handler(async ({ data }) => {
    const { adminUpdateOffice: execute } = await serverActions();
    return execute({ data: data as never });
  });

export const adminDeleteOffice = createServerFn({ method: "POST" })
  .validator(acceptInput)
  .handler(async ({ data }) => {
    const { adminDeleteOffice: execute } = await serverActions();
    return execute({ data: data as never });
  });

export const adminKickSession = createServerFn({ method: "POST" })
  .validator(acceptInput)
  .handler(async ({ data }) => {
    const { adminKickSession: execute } = await serverActions();
    return execute({ data: data as never });
  });
