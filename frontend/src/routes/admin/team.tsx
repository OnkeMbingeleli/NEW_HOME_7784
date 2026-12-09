import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { useCodetaDb } from "@/lib/supabase.adapter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth-context";
import { createFieldAccount } from "@/lib/auth.functions";
import { useServerFn } from "@tanstack/react-start";

export const Route = createFileRoute("/admin/team")({
  component: TeamPage,
});

type AppRole =
  | "master_key"
  | "super_admin"
  | "management"
  | "marshal"
  | "patroller"
  | "route_office"
  | "scanner";
const ROLES: AppRole[] = [
  "master_key",
  "super_admin",
  "management",
  "marshal",
  "patroller",
  "route_office",
  "scanner",
];
const MAX_SUPER_ADMINS = 2;

type Profile = {
  id: string;
  full_name: string | null;
  surname: string | null;
  email: string | null;
};
type RoleRow = { user_id: string; role: AppRole };
type Assignment = { id: string; user_id: string; route_id: string; rank_id: string | null };
type Driver = {
  id: string;
  branch_id: string;
  driver_code: string;
  full_name: string;
  phone: string | null;
  active: boolean;
  id_archived_at: string | null;
};

function TeamPage() {
  const codetaDb = useCodetaDb();
  const createAccount = useServerFn(createFieldAccount);
  const { user, isAdmin, isMasterKey, loading } = useAuth();
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [roles, setRoles] = useState<RoleRow[]>([]);
  const [routes, setRoutes] = useState<{ id: string; name: string }[]>([]);
  const [ranks, setRanks] = useState<{ id: string; name: string; branch_id: string }[]>([]);
  const [branches, setBranches] = useState<{ id: string; name: string }[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [driverBranchId, setDriverBranchId] = useState("");
  const [driverCode, setDriverCode] = useState("");
  const [driverName, setDriverName] = useState("");
  const [driverPhone, setDriverPhone] = useState("");
  const [driverIdNumber, setDriverIdNumber] = useState("");
  const [driverReactivationIds, setDriverReactivationIds] = useState<Record<string, string>>({});
  const [accountName, setAccountName] = useState("");
  const [accountSurname, setAccountSurname] = useState("");
  const [accountEmail, setAccountEmail] = useState("");
  const [accountPassword, setAccountPassword] = useState("");
  const [accountRole, setAccountRole] = useState<
    "marshal" | "patroller" | "route_office" | "scanner"
  >("marshal");
  const [accountBusy, setAccountBusy] = useState(false);

  const refresh = useCallback(async () => {
    const [
      { data: p },
      { data: r },
      { data: rt },
      { data: rk },
      { data: b },
      { data: a },
      { data: d, error: driverError },
    ] = await Promise.all([
      codetaDb.from("profiles").select("id,full_name,surname,email"),
      codetaDb.from("user_roles").select("user_id,role"),
      codetaDb.from("routes").select("id,name").order("name"),
      codetaDb.from("ranks").select("id,name,branch_id").order("code"),
      codetaDb.from("branches").select("id,name"),
      codetaDb.from("marshal_assignments").select("id,user_id,route_id,rank_id"),
      codetaDb
        .from("drivers")
        .select("id,branch_id,driver_code,full_name,phone,active,id_archived_at")
        .order("full_name"),
    ]);
    setProfiles((p ?? []) as Profile[]);
    setRoles((r ?? []) as RoleRow[]);
    setRoutes(rt ?? []);
    setRanks(rk ?? []);
    setBranches(b ?? []);
    setAssignments((a ?? []) as Assignment[]);
    if (driverError) toast.error(`Could not load the driver roster: ${driverError.message}`);
    else setDrivers((d ?? []) as Driver[]);
    setDriverBranchId((current) => current || b?.[0]?.id || "");
  }, [codetaDb]);
  useEffect(() => {
    void refresh();
  }, [refresh]);

  const superAdminCount = new Set(
    roles.filter((r) => r.role === "super_admin" || r.role === "master_key").map((r) => r.user_id),
  ).size;
  const atCap = superAdminCount >= MAX_SUPER_ADMINS;

  async function setRole(userId: string, role: AppRole, has: boolean) {
    if (role === "master_key" && !isMasterKey) {
      return toast.error("Only a Master Key holder can grant or revoke Master Key.");
    }
    if (
      !has &&
      ["super_admin", "master_key"].includes(role) &&
      atCap &&
      !roles.some((r) => r.user_id === userId && ["super_admin", "master_key"].includes(r.role))
    ) {
      return toast.error(`Maximum of ${MAX_SUPER_ADMINS} super admins reached.`);
    }
    if (has && role === "super_admin" && userId === user?.id) {
      return toast.error("You can't remove your own super_admin role. Ask another super admin.");
    }
    if (has) {
      const { error } = await codetaDb
        .from("user_roles")
        .delete()
        .eq("user_id", userId)
        .eq("role", role);
      if (error) return toast.error(error.message);
    } else {
      const { error } = await codetaDb.from("user_roles").insert({ user_id: userId, role });
      if (error) return toast.error(error.message);
    }
    refresh();
  }

  async function assignMarshal(userId: string, routeId: string, rankId: string | null) {
    const branch_id =
      (rankId ? ranks.find((r) => r.id === rankId)?.branch_id : branches[0]?.id) ?? branches[0]?.id;
    if (!branch_id) return toast.error("No branch");
    const { error } = await codetaDb.from("marshal_assignments").insert({
      user_id: userId,
      route_id: routeId,
      rank_id: rankId,
      branch_id,
    });
    if (error) return toast.error(error.message);
    toast.success("Assignment added");
    refresh();
  }

  async function removeAssignment(id: string) {
    const { error } = await codetaDb.from("marshal_assignments").delete().eq("id", id);
    if (error) return toast.error(error.message);
    refresh();
  }

  async function addDriver(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!driverBranchId) return toast.error("Choose a branch.");
    const { error } = await codetaDb.rpc("create_driver", {
      branch_id: driverBranchId,
      driver_code: driverCode,
      full_name: driverName,
      id_number: driverIdNumber,
      phone: driverPhone || null,
    });
    if (error) return toast.error(error.message);
    setDriverCode("");
    setDriverName("");
    setDriverPhone("");
    setDriverIdNumber("");
    toast.success("Driver added to the roster.");
    await refresh();
  }

  async function addFieldAccount(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (accountBusy) return;
    setAccountBusy(true);
    try {
      await createAccount({
        data: {
          email: accountEmail,
          full_name: accountName,
          surname: accountSurname,
          password: accountPassword,
          role: accountRole,
        },
      });
      setAccountName("");
      setAccountSurname("");
      setAccountEmail("");
      setAccountPassword("");
      toast.success(`${accountRole.replace("_", " ")} account created.`);
      await refresh();
    } catch (reason) {
      toast.error(reason instanceof Error ? reason.message : "The account could not be created.");
    } finally {
      setAccountBusy(false);
    }
  }

  async function setDriverActive(driver: Driver, active: boolean) {
    const { error } = await codetaDb.rpc("set_driver_active", {
      driver_id: driver.id,
      active,
      ...(active && driver.id_archived_at
        ? { id_number: driverReactivationIds[driver.id] ?? "" }
        : {}),
    });
    if (error) return toast.error(error.message);
    toast.success(active ? "Driver activated." : "Driver deactivated.");
    await refresh();
  }

  if (loading) return <p className="text-sm text-muted-foreground">Loading…</p>;

  if (!isAdmin) {
    return (
      <p className="text-sm text-muted-foreground">
        You need super-admin access to manage roles. Ask the system owner.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Team & roles</h1>
        <p className="text-sm text-muted-foreground">
          Promote users, and assign marshals to routes/ranks. Your user id:{" "}
          <span className="font-mono">{user?.id}</span>
        </p>
      </div>

      <section className="rounded-xl border border-border bg-card p-4">
        <h2 className="font-semibold">Create field account</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Add an individual login for marshals, patrollers, route-office staff, or scanners.
          Passwords must be at least 12 characters.
        </p>
        <form onSubmit={addFieldAccount} className="mt-3 grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="account-name">First / full name</Label>
            <Input
              id="account-name"
              value={accountName}
              onChange={(e) => setAccountName(e.target.value)}
              required
              maxLength={120}
            />
          </div>
          <div>
            <Label htmlFor="account-surname">Surname (optional)</Label>
            <Input
              id="account-surname"
              value={accountSurname}
              onChange={(e) => setAccountSurname(e.target.value)}
              maxLength={120}
            />
          </div>
          <div>
            <Label htmlFor="account-email">Email address</Label>
            <Input
              id="account-email"
              type="email"
              autoComplete="email"
              value={accountEmail}
              onChange={(e) => setAccountEmail(e.target.value)}
              required
              maxLength={255}
            />
          </div>
          <div>
            <Label htmlFor="account-role">Workspace</Label>
            <Select
              value={accountRole}
              onValueChange={(value) => setAccountRole(value as typeof accountRole)}
            >
              <SelectTrigger id="account-role">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="marshal">Marshal</SelectItem>
                <SelectItem value="patroller">Patroller</SelectItem>
                <SelectItem value="route_office">Route office</SelectItem>
                <SelectItem value="scanner">Scanner</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="account-password">Temporary password</Label>
            <Input
              id="account-password"
              type="password"
              autoComplete="new-password"
              value={accountPassword}
              onChange={(e) => setAccountPassword(e.target.value)}
              required
              minLength={12}
              maxLength={256}
            />
          </div>
          <Button type="submit" className="sm:col-span-2" disabled={accountBusy}>
            {accountBusy ? "Creating account…" : "Create account"}
          </Button>
        </form>
      </section>

      <section className="rounded-xl border border-border bg-card p-4">
        <h2 className="font-semibold">Driver roster</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Register drivers before marshals can open shifts. Use a branch-issued driver code, not a
          national ID number.
        </p>
        <form onSubmit={addDriver} className="mt-3 grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="driver-branch">Branch</Label>
            <Select value={driverBranchId} onValueChange={setDriverBranchId}>
              <SelectTrigger id="driver-branch">
                <SelectValue placeholder="Choose branch" />
              </SelectTrigger>
              <SelectContent>
                {branches.map((branch) => (
                  <SelectItem key={branch.id} value={branch.id}>
                    {branch.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label htmlFor="driver-code">Driver code</Label>
            <Input
              id="driver-code"
              value={driverCode}
              onChange={(event) => setDriverCode(event.target.value)}
              maxLength={32}
              required
              placeholder="e.g. KWT-1042"
            />
          </div>
          <div>
            <Label htmlFor="driver-name">Full name</Label>
            <Input
              id="driver-name"
              value={driverName}
              onChange={(event) => setDriverName(event.target.value)}
              maxLength={160}
              required
              autoComplete="name"
            />
          </div>
          <div>
            <Label htmlFor="driver-id-number">Driver card / ID number</Label>
            <Input
              id="driver-id-number"
              value={driverIdNumber}
              onChange={(event) => setDriverIdNumber(event.target.value.toUpperCase())}
              minLength={4}
              maxLength={50}
              pattern="[A-Za-z0-9-]{4,50}"
              required
              autoComplete="off"
            />
          </div>
          <div>
            <Label htmlFor="driver-phone">Phone (optional)</Label>
            <Input
              id="driver-phone"
              value={driverPhone}
              onChange={(event) => setDriverPhone(event.target.value)}
              maxLength={50}
              autoComplete="tel"
            />
          </div>
          <Button type="submit" className="sm:col-span-2" disabled={!branches.length}>
            Add driver
          </Button>
        </form>
        <div className="mt-4 divide-y divide-border">
          {drivers.map((driver) => (
            <div key={driver.id} className="flex items-center justify-between gap-3 py-2">
              <div>
                <p className="text-sm font-medium">{driver.full_name}</p>
                <p className="text-xs text-muted-foreground">
                  {driver.driver_code}
                  {driver.phone ? ` · ${driver.phone}` : ""}
                  {" · "}
                  {branches.find((branch) => branch.id === driver.branch_id)?.name ?? "Branch"}
                </p>
                {driver.id_archived_at && !driver.active && (
                  <Input
                    className="mt-2 h-8 max-w-64 text-xs"
                    aria-label={`Replacement ID number for ${driver.full_name}`}
                    placeholder="Scan new card to reactivate"
                    value={driverReactivationIds[driver.id] ?? ""}
                    onChange={(event) =>
                      setDriverReactivationIds((current) => ({
                        ...current,
                        [driver.id]: event.target.value.toUpperCase(),
                      }))
                    }
                    minLength={4}
                    maxLength={50}
                    pattern="[A-Za-z0-9-]{4,50}"
                  />
                )}
              </div>
              <Button
                size="sm"
                variant={driver.active ? "secondary" : "outline"}
                onClick={() => setDriverActive(driver, !driver.active)}
                disabled={
                  !driver.active &&
                  !!driver.id_archived_at &&
                  !/^[A-Z0-9-]{4,50}$/.test(driverReactivationIds[driver.id] ?? "")
                }
              >
                {driver.active ? "Deactivate" : "Activate"}
              </Button>
            </div>
          ))}
          {drivers.length === 0 && (
            <p className="pt-3 text-sm text-muted-foreground">No drivers registered yet.</p>
          )}
        </div>
      </section>

      <div className="rounded-xl border border-border bg-card p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-muted-foreground">
            Use the documented setup command for first-time accounts. Master Key holders count
            towards the two-person full-control limit.
          </p>
          <span
            className={`text-xs font-medium px-2 py-1 rounded-md border ${atCap ? "border-destructive/50 text-destructive" : "border-border text-muted-foreground"}`}
          >
            Full-control admins: {superAdminCount} / {MAX_SUPER_ADMINS}
          </span>
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-muted-foreground">
              <th className="py-2">User</th>
              <th>Roles</th>
              <th>Marshal assignments</th>
            </tr>
          </thead>
          <tbody>
            {profiles.map((p) => {
              const userRoles = roles.filter((r) => r.user_id === p.id).map((r) => r.role);
              const myAssignments = assignments.filter((a) => a.user_id === p.id);
              return (
                <tr key={p.id} className="border-t border-border align-top">
                  <td className="py-2 pr-2">
                    <p className="font-medium">
                      {p.full_name} {p.surname}
                    </p>
                    <p className="text-xs text-muted-foreground">{p.email}</p>
                  </td>
                  <td className="py-2 pr-2">
                    <div className="flex flex-wrap gap-1">
                      {ROLES.map((role) => {
                        const has = userRoles.includes(role);
                        const blocked =
                          (["super_admin", "master_key"].includes(role) &&
                            !has &&
                            atCap &&
                            !userRoles.some((r) => ["super_admin", "master_key"].includes(r))) ||
                          (role === "master_key" && !isMasterKey);
                        return (
                          <button
                            key={role}
                            type="button"
                            onClick={() => setRole(p.id, role, has)}
                            disabled={blocked}
                            title={
                              blocked
                                ? role === "master_key"
                                  ? "Only a Master Key holder can change this"
                                  : `Maximum of ${MAX_SUPER_ADMINS} super admins reached`
                                : undefined
                            }
                            className={`text-xs px-2 py-1 rounded-md border disabled:cursor-not-allowed disabled:opacity-40 ${has ? "bg-primary text-primary-foreground border-primary" : "border-border hover:bg-secondary"}`}
                          >
                            {role}
                          </button>
                        );
                      })}
                    </div>
                  </td>
                  <td className="py-2">
                    <div className="space-y-1">
                      {myAssignments.map((a) => (
                        <div key={a.id} className="text-xs flex items-center gap-2">
                          <span>{routes.find((r) => r.id === a.route_id)?.name ?? "—"}</span>
                          <span className="text-muted-foreground">
                            @ {ranks.find((r) => r.id === a.rank_id)?.name ?? "any"}
                          </span>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-5 px-1 text-xs"
                            onClick={() => removeAssignment(a.id)}
                          >
                            ×
                          </Button>
                        </div>
                      ))}
                      <AssignForm
                        onAdd={(routeId, rankId) => assignMarshal(p.id, routeId, rankId)}
                        routes={routes}
                        ranks={ranks}
                      />
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function AssignForm({
  routes,
  ranks,
  onAdd,
}: {
  routes: { id: string; name: string }[];
  ranks: { id: string; name: string }[];
  onAdd: (routeId: string, rankId: string | null) => void;
}) {
  const [routeId, setRouteId] = useState("");
  const [rankId, setRankId] = useState<string>("");
  return (
    <div className="flex items-center gap-1">
      <Select value={routeId} onValueChange={setRouteId}>
        <SelectTrigger className="h-7 text-xs w-32">
          <SelectValue placeholder="Route" />
        </SelectTrigger>
        <SelectContent>
          {routes.map((r) => (
            <SelectItem key={r.id} value={r.id}>
              {r.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select value={rankId} onValueChange={setRankId}>
        <SelectTrigger className="h-7 text-xs w-28">
          <SelectValue placeholder="Rank" />
        </SelectTrigger>
        <SelectContent>
          {ranks.map((r) => (
            <SelectItem key={r.id} value={r.id}>
              {r.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Button
        size="sm"
        variant="secondary"
        className="h-7 text-xs"
        disabled={!routeId}
        onClick={() => {
          onAdd(routeId, rankId || null);
          setRouteId("");
          setRankId("");
        }}
      >
        +
      </Button>
    </div>
  );
}
