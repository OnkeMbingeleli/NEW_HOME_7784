import { useCallback, useMemo } from "react";
import {
  deletePatrolEvidence,
  queryCodeta,
  rpcCodeta,
  signedPatrolEvidence,
  uploadPatrolEvidence,
} from "@/lib/supabase.functions";
import { useServerFn } from "@tanstack/react-start";

type QueryError = { message: string };
type QueryResult<T = unknown> = {
  data: T | null;
  error: QueryError | null;
  count: number | null;
};
type Branch = { id: string; name: string; code: string };
type Route = { id: string; name: string; code: string; branch_id: string };
type Rank = Route;
type Profile = {
  id: string;
  email: string;
  full_name: string | null;
  surname: string | null;
  title: string | null;
  status: string;
};
type Vehicle = {
  id: string;
  owner_id: string;
  branch_id: string;
  number_plate: string;
  make: string | null;
  model: string | null;
  seats: number;
  qr_token: string;
  primary_route_id: string | null;
  active: boolean;
};
type Driver = {
  id: string;
  branch_id: string;
  driver_code: string;
  full_name: string;
  phone: string | null;
  active: boolean;
  id_archived_at: string | null;
  created_at: string;
};
type DriverShift = {
  id: string;
  branch_id: string;
  driver_id: string;
  vehicle_id: string;
  marshal_id: string;
  started_at: string;
  ended_at: string | null;
};
type Owner = {
  id: string;
  branch_id: string;
  full_name: string;
  surname: string;
  email: string;
  contact: string;
  status: string;
  owner_code: string | null;
  created_at: string;
};
type Load = {
  id: string;
  driver_shift_id: string | null;
  number_plate: string;
  rank_id: string;
  route_id: string;
  direction: "outbound" | "inbound";
  seats_loaded: number;
  overload: boolean;
  recorded_at: string;
};
type PatrolReport = {
  id: string;
  patroller_id: string;
  branch_id: string;
  rank_id: string | null;
  route_id: string | null;
  number_plate: string | null;
  report_type: string;
  severity: string;
  pass_fail: boolean | null;
  description: string;
  status: string;
  resolution_note: string | null;
  evidence_paths: string[];
  reviewed_by: string | null;
  reviewed_at: string | null;
  recorded_at: string;
};
type Incident = {
  id: string;
  branch_id: string;
  category: string;
  detail: string;
  created_at: string;
  number_plate: string | null;
  description: string;
  vehicle_id: string | null;
  assigned_route_id: string | null;
  attempted_route_id: string | null;
};
type RouteAlert = Incident & { number_plate: string };
type TableRows = {
  branches: Branch;
  routes: Route;
  ranks: Rank;
  profiles: Profile;
  user_roles: { user_id: string; role: string };
  marshal_assignments: {
    id: string;
    user_id: string;
    branch_id: string;
    route_id: string;
    rank_id: string | null;
  };
  owners: Owner;
  vehicles: Vehicle;
  drivers: Driver;
  driver_shifts: DriverShift;
  loads: Load;
  patrol_reports: PatrolReport;
  route_alerts: RouteAlert;
  emergency_reports: Incident;
  vehicle_reports: Incident;
  assistance_requests: Incident;
  app_settings: { key: string; value: unknown };
};
type TableName = keyof TableRows;
const EVIDENCE_CONTENT_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/heic",
  "image/heif",
] as const;
type EvidenceContentType = (typeof EVIDENCE_CONTENT_TYPES)[number];
type Filter = {
  field: string;
  op: "eq" | "gte" | "gt" | "lte" | "lt" | "in";
  value: unknown;
};

class TableQuery<T> implements PromiseLike<QueryResult<T[]>> {
  private operation: "select" | "insert" | "update" | "delete" = "select";
  private columns = "*";
  private filters: Filter[] = [];
  private orderBy: { field: string; ascending: boolean } | undefined;
  private rowValues: Record<string, unknown>[] = [];
  private updateValues: Record<string, unknown> = {};
  private limitValue: number | undefined;
  private wantsCount = false;
  private headOnly = false;
  private returning = false;
  private countValue: number | null = null;
  private executePromise: Promise<QueryResult<T[]>> | null = null;

  constructor(
    private readonly table: string,
    private readonly queryServer: (
      request: unknown,
    ) => Promise<{ data: unknown; count: number | null }>,
  ) {}

  select(columns = "*", options?: { count?: string; head?: boolean }) {
    this.columns = columns;
    this.returning = this.operation !== "select";
    this.wantsCount = options?.count === "exact";
    this.headOnly = options?.head ?? false;
    return this;
  }

  insert(values: Record<string, unknown> | Record<string, unknown>[]) {
    this.operation = "insert";
    this.rowValues = Array.isArray(values) ? values : [values];
    return this;
  }

  update(values: Record<string, unknown>) {
    this.operation = "update";
    this.updateValues = values;
    return this;
  }

  delete() {
    this.operation = "delete";
    return this;
  }

  eq(field: string, value: unknown) {
    this.filters.push({ field, op: "eq", value });
    return this;
  }
  gte(field: string, value: unknown) {
    this.filters.push({ field, op: "gte", value });
    return this;
  }
  gt(field: string, value: unknown) {
    this.filters.push({ field, op: "gt", value });
    return this;
  }
  lte(field: string, value: unknown) {
    this.filters.push({ field, op: "lte", value });
    return this;
  }
  lt(field: string, value: unknown) {
    this.filters.push({ field, op: "lt", value });
    return this;
  }
  in(field: string, value: unknown[]) {
    this.filters.push({ field, op: "in", value });
    return this;
  }
  order(field: string, options?: { ascending?: boolean }) {
    this.orderBy = { field, ascending: options?.ascending ?? true };
    return this;
  }
  limit(value: number) {
    this.limitValue = value;
    return this;
  }
  single() {
    return this.run().then((result) => {
      const rows = result.data ?? [];
      if (rows.length !== 1) {
        return { data: null, error: { message: "Expected exactly one row." }, count: result.count };
      }
      return { data: rows[0], error: result.error, count: result.count };
    });
  }
  maybeSingle() {
    return this.run().then((result) => ({
      data: result.data?.[0] ?? null,
      error: result.error,
      count: result.count,
    }));
  }

  private run() {
    if (!this.executePromise) this.executePromise = this.execute();
    return this.executePromise;
  }

  private async execute(): Promise<QueryResult<T[]>> {
    try {
      const request =
        this.operation === "select"
          ? {
              op: "select" as const,
              table: this.table as never,
              columns: this.columns,
              filters: this.filters,
              order: this.orderBy,
              limit: this.limitValue,
              count: this.wantsCount,
              head: this.headOnly,
            }
          : this.operation === "insert"
            ? {
                op: "insert" as const,
                table: this.table as never,
                rows: this.rowValues,
                returning: this.returning ? this.columns : undefined,
              }
            : this.operation === "update"
              ? {
                  op: "update" as const,
                  table: this.table as never,
                  values: this.updateValues,
                  filters: this.filters,
                  returning: this.returning ? this.columns : undefined,
                }
              : {
                  op: "delete" as const,
                  table: this.table as never,
                  filters: this.filters,
                };
      const result = await this.queryServer(request);
      this.countValue = result.count === null ? null : Number(result.count);
      return {
        data: Array.isArray(result.data) ? (result.data as T[]) : null,
        error: null,
        count: this.countValue,
      };
    } catch (reason) {
      return {
        data: null,
        error: { message: reason instanceof Error ? reason.message : "Database request failed." },
        count: null,
      };
    }
  }

  then<TResult1 = QueryResult<T[]>, TResult2 = never>(
    onfulfilled?: ((value: QueryResult<T[]>) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
  ): Promise<TResult1 | TResult2> {
    return this.run().then(onfulfilled ?? undefined, onrejected ?? undefined);
  }
}

function encodeBase64(bytes: Uint8Array) {
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
  }
  return btoa(binary);
}

function storageBucket(
  bucket: string,
  uploadEvidence: (options: {
    data: {
      path: string;
      data: string;
      contentType: EvidenceContentType;
    };
  }) => Promise<{ path: string }>,
  signEvidence: (options: { data: { paths: string[]; expiresIn: number } }) => Promise<{
    signed: Array<{ path: string; signedUrl: string }>;
  }>,
  deleteEvidence: (options: { data: { paths: string[] } }) => Promise<{ ok: boolean }>,
) {
  if (bucket !== "patrol-evidence") throw new Error("Unsupported CODETA storage bucket.");
  return {
    async upload(path: string, file: File, options?: { contentType?: string }) {
      try {
        const requestedContentType = options?.contentType ?? file.type;
        const contentType = EVIDENCE_CONTENT_TYPES.find(
          (supported) => supported === requestedContentType,
        );
        if (!contentType) {
          return { data: null, error: { message: "Unsupported patrol evidence image type." } };
        }
        const data = encodeBase64(new Uint8Array(await file.arrayBuffer()));
        const result = await uploadEvidence({
          data: { path, data, contentType },
        });
        return { data: result, error: null };
      } catch (reason) {
        return {
          data: null,
          error: { message: reason instanceof Error ? reason.message : "Upload failed." },
        };
      }
    },
    async createSignedUrls(paths: string[], expiresIn = 300) {
      try {
        const result = await signEvidence({ data: { paths, expiresIn } });
        const signed = new Map(result.signed.map((entry) => [entry.path, entry.signedUrl]));
        return {
          data: paths.map((path) => ({ path, signedUrl: signed.get(path) ?? null })),
          error: null,
        };
      } catch (reason) {
        return {
          data: null,
          error: {
            message: reason instanceof Error ? reason.message : "Could not sign evidence URLs.",
          },
        };
      }
    },
    async remove(paths: string[]) {
      try {
        await deleteEvidence({ data: { paths } });
        return { data: paths.map((path) => ({ path })), error: null };
      } catch (reason) {
        return {
          data: null,
          error: {
            message: reason instanceof Error ? reason.message : "Could not delete evidence.",
          },
        };
      }
    },
  };
}

function createRpcClient(
  invoke: (
    name:
      | "get_vehicle_for_operations"
      | "register_owner"
      | "create_driver"
      | "set_driver_active"
      | "start_driver_shift"
      | "end_driver_shift",
    args: Record<string, unknown>,
  ) => Promise<{ data: unknown }>,
) {
  function rpc(
    name: "get_vehicle_for_operations",
    args?: Record<string, unknown>,
  ): Promise<{ data: Vehicle[] | null; error: QueryError | null }>;
  function rpc(
    name: "register_owner",
    args?: Record<string, unknown>,
  ): Promise<{ data: string | null; error: QueryError | null }>;
  function rpc(
    name: "create_driver" | "start_driver_shift" | "end_driver_shift",
    args?: Record<string, unknown>,
  ): Promise<{ data: string | null; error: QueryError | null }>;
  function rpc(
    name: "set_driver_active",
    args?: Record<string, unknown>,
  ): Promise<{ data: boolean | null; error: QueryError | null }>;
  async function rpc(
    name:
      | "get_vehicle_for_operations"
      | "register_owner"
      | "create_driver"
      | "set_driver_active"
      | "start_driver_shift"
      | "end_driver_shift",
    args: Record<string, unknown> = {},
  ): Promise<{ data: Vehicle[] | string | boolean | null; error: QueryError | null }> {
    try {
      const result = await invoke(name, args);
      return { data: result.data as Vehicle[] | string | boolean, error: null };
    } catch (reason) {
      return {
        data: null,
        error: { message: reason instanceof Error ? reason.message : "Database request failed." },
      };
    }
  }
  return rpc;
}

export function useCodetaDb() {
  const queryFunction = useServerFn(queryCodeta);
  const rpcFunction = useServerFn(rpcCodeta);
  const uploadFunction = useServerFn(uploadPatrolEvidence);
  const signFunction = useServerFn(signedPatrolEvidence);
  const deleteFunction = useServerFn(deletePatrolEvidence);
  const queryServer = useCallback(
    (request: unknown) => queryFunction({ data: request as never }),
    [queryFunction],
  );
  const rpc = useMemo(
    () => createRpcClient(async (name, args) => rpcFunction({ data: { name, args } })),
    [rpcFunction],
  );

  return useMemo(
    () => ({
      from<T extends TableName>(table: T) {
        return new TableQuery<TableRows[T]>(table, queryServer);
      },
      rpc,
      storage: {
        from(bucket: string) {
          return storageBucket(bucket, uploadFunction, signFunction, deleteFunction);
        },
      },
      channel(name: string) {
        const callbacks: Array<() => void> = [];
        let timer: number | undefined;
        return {
          on(_event: string, _filter: unknown, callback: () => void) {
            callbacks.push(callback);
            return this;
          },
          subscribe() {
            timer = window.setInterval(
              () => {
                callbacks.forEach((callback) => callback());
              },
              name.startsWith("subhead") ? 15_000 : 10_000,
            );
            return this;
          },
          __timer: () => timer,
        };
      },
      removeChannel(channel: { __timer?: () => number | undefined }) {
        const timer = channel.__timer?.();
        if (timer !== undefined) window.clearInterval(timer);
      },
    }),
    [deleteFunction, queryServer, rpc, signFunction, uploadFunction],
  );
}

export function isCodetaDbError(value: unknown): value is QueryError {
  return (
    typeof value === "object" &&
    value !== null &&
    "message" in value &&
    typeof value.message === "string"
  );
}
