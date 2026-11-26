import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useCodetaDb } from "@/lib/mysql.adapter";
import { useAuth } from "@/lib/auth";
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
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import {
  LogOut,
  ShieldAlert,
  Plus,
  ArrowLeftRight,
  MapPinned,
  Siren,
  AlertTriangle,
  CircleAlert,
} from "lucide-react";

export const Route = createFileRoute("/marshal")({
  head: () => ({ meta: [{ title: "Marshal — CODETA" }] }),
  component: MarshalPage,
});

type Rank = { id: string; name: string; code: string; branch_id: string };
type RouteRow = { id: string; name: string; code: string };
type LoadRow = {
  id: string;
  number_plate: string;
  route_id: string;
  rank_id: string;
  direction: "outbound" | "inbound";
  seats_loaded: number;
  overload: boolean;
  recorded_at: string;
};

type RouteAlert = {
  id: string;
  plate: string;
  assignedRouteName: string;
  attemptedRouteName: string;
  createdAt: string;
  vehicleId?: string | null;
  assignedRouteId?: string | null;
  attemptedRouteId?: string | null;
};

type EmergencyEntry = {
  id: string;
  category: string;
  detail: string;
  createdAt: string;
};

const STORAGE_KEY = "codeta:marshal";

function readLastSelection(): { rankId?: string; routeId?: string } {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function MarshalPage() {
  const { user, loading, roles, signOut } = useAuth();
  const codetaDb = useCodetaDb();
  const navigate = useNavigate();
  useEffect(() => {
    if (!loading && !user) navigate({ to: "/login" });
  }, [loading, user, navigate]);

  const canMarshal =
    roles.includes("marshal") || roles.includes("super_admin") || roles.includes("management");

  const [ranks, setRanks] = useState<Rank[]>([]);
  const [routes, setRoutes] = useState<RouteRow[]>([]);
  const [rankId, setRankId] = useState<string>("");
  const [routeId, setRouteId] = useState<string>("");
  const [direction, setDirection] = useState<"outbound" | "inbound">("outbound");
  const [plate, setPlate] = useState("");
  const [overload, setOverload] = useState(false);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [todayLoads, setTodayLoads] = useState<LoadRow[]>([]);
  const [cap, setCap] = useState(10);
  const [wrongRouteAlert, setWrongRouteAlert] = useState<RouteAlert | null>(null);
  const [routeAlerts, setRouteAlerts] = useState<RouteAlert[]>([]);
  const [emergencyType, setEmergencyType] = useState("route_blockage");
  const [emergencyDetail, setEmergencyDetail] = useState("");
  const [emergencyLog, setEmergencyLog] = useState<EmergencyEntry[]>([]);
  const [alertBusy, setAlertBusy] = useState(false);
  const [emergencyBusy, setEmergencyBusy] = useState(false);

  const rank = ranks.find((r) => r.id === rankId);
  const route = routes.find((r) => r.id === routeId);

  const userName = user?.user_metadata?.full_name ?? user?.email ?? "Marshal";
  const welcomeTitle = useMemo(() => `Welcome ${userName || "Marshal"}`, [userName]);

  async function refreshOperationalReports() {
    if (!user) return;
    const [{ data: alerts }, { data: emergencies }] = await Promise.all([
      codetaDb
        .from("route_alerts")
        .select("id,number_plate,vehicle_id,assigned_route_id,attempted_route_id,created_at")
        .eq("marshal_id", user.id)
        .order("created_at", { ascending: false })
        .limit(20),
      codetaDb
        .from("emergency_reports")
        .select("id,category,detail,created_at")
        .eq("reporter_id", user.id)
        .order("created_at", { ascending: false })
        .limit(20),
    ]);

    setRouteAlerts(
      (alerts ?? []).map((alert) => ({
        id: alert.id,
        plate: alert.number_plate,
        assignedRouteName:
          routes.find((r) => r.id === alert.assigned_route_id)?.name ?? "assigned route",
        attemptedRouteName:
          routes.find((r) => r.id === alert.attempted_route_id)?.name ?? "current route",
        createdAt: alert.created_at,
        vehicleId: alert.vehicle_id,
        assignedRouteId: alert.assigned_route_id,
        attemptedRouteId: alert.attempted_route_id,
      })),
    );
    setEmergencyLog(
      (emergencies ?? []).map((entry) => ({
        id: entry.id,
        category: entry.category,
        detail: entry.detail,
        createdAt: entry.created_at,
      })),
    );
  }

  useEffect(() => {
    void refreshOperationalReports();
  }, [user, routes]);

  // Wrong-route check, debounced so we don't query on every keystroke.
  useEffect(() => {
    const value = plate.trim().toUpperCase();
    if (!value || !routeId) {
      setWrongRouteAlert(null);
      return;
    }
    let cancelled = false;
    const t = window.setTimeout(async () => {
      const { data: vehicleRows } = await codetaDb.rpc("get_vehicle_for_operations", {
        p_number_plate: value,
      });
      const vehicle = vehicleRows?.[0] ?? null;
      if (cancelled) return;

      if (!vehicle || !vehicle.primary_route_id || vehicle.primary_route_id === routeId) {
        setWrongRouteAlert(null);
        return;
      }
      setWrongRouteAlert({
        id: `alert-${Date.now()}`,
        plate: value,
        assignedRouteName:
          routes.find((r) => r.id === vehicle.primary_route_id)?.name ?? "assigned route",
        attemptedRouteName: routes.find((r) => r.id === routeId)?.name ?? "current route",
        createdAt: new Date().toISOString(),
        vehicleId: vehicle.id,
        assignedRouteId: vehicle.primary_route_id,
        attemptedRouteId: routeId,
      });
    }, 350);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [plate, routeId, routes]);

  // load picklists + cap
  useEffect(() => {
    (async () => {
      const [{ data: r }, { data: rt }, { data: s }] = await Promise.all([
        codetaDb.from("ranks").select("id,name,code,branch_id").order("code"),
        codetaDb.from("routes").select("id,name,code").order("name"),
        codetaDb.from("app_settings").select("value").eq("key", "daily_load_cap").maybeSingle(),
      ]);
      setRanks(r ?? []);
      setRoutes(rt ?? []);
      if (s?.value != null && Number.isFinite(Number(s.value))) setCap(Number(s.value));
      // restore last selection (safe against corrupt localStorage)
      const last = readLastSelection();
      if (last.rankId) setRankId(last.rankId);
      if (last.routeId) setRouteId(last.routeId);
    })();
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ rankId, routeId }));
    } catch {
      /* storage unavailable (private mode) — selection just won't persist */
    }
  }, [rankId, routeId]);

  async function confirmWrongRouteAlert() {
    if (!wrongRouteAlert || alertBusy) return;
    const branchId = rank?.branch_id ?? null;
    if (!branchId || !routeId || !user) return toast.error("Select your rank and route first.");
    setAlertBusy(true);
    const { error } = await codetaDb.from("route_alerts").insert({
      branch_id: branchId,
      marshal_id: user.id,
      vehicle_id: wrongRouteAlert.vehicleId ?? null,
      number_plate: wrongRouteAlert.plate,
      assigned_route_id: wrongRouteAlert.assignedRouteId ?? null,
      attempted_route_id: routeId,
      description: `${wrongRouteAlert.plate} belongs to ${wrongRouteAlert.assignedRouteName} but attempted to load at ${wrongRouteAlert.attemptedRouteName}.`,
    });
    setAlertBusy(false);
    if (error) return toast.error(error.message);
    await refreshOperationalReports();
    toast.warning(
      `${wrongRouteAlert.plate} attempted to load at ${wrongRouteAlert.attemptedRouteName}. Route office notified.`,
    );
  }

  async function submitEmergency() {
    if (emergencyBusy) return;
    const detail = emergencyDetail.trim();
    if (!detail) return toast.error("Add an emergency description before sending.");
    const branchId = rank?.branch_id ?? null;
    if (!branchId || !user) return toast.error("Select your rank before sending a report.");
    setEmergencyBusy(true);
    const { error } = await codetaDb.from("emergency_reports").insert({
      branch_id: branchId,
      reporter_id: user.id,
      rank_id: rankId || null,
      route_id: routeId || null,
      category: emergencyType,
      detail,
    });
    setEmergencyBusy(false);
    if (error) return toast.error(error.message);
    await refreshOperationalReports();
    setEmergencyDetail("");
    toast.success("Emergency report sent to the route office.");
  }

  // today's loads at this rank/route
  async function refreshToday() {
    if (!rankId || !routeId) {
      setTodayLoads([]);
      return;
    }
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const { data } = await codetaDb
      .from("loads")
      .select("id,number_plate,route_id,rank_id,direction,seats_loaded,overload,recorded_at")
      .eq("rank_id", rankId)
      .eq("route_id", routeId)
      .gte("recorded_at", startOfDay.toISOString())
      .order("recorded_at", { ascending: false })
      .limit(50);
    setTodayLoads((data ?? []) as LoadRow[]);
  }
  useEffect(() => {
    refreshToday();
  }, [rankId, routeId]);

  // realtime
  useEffect(() => {
    if (!rankId || !routeId) return;
    const ch = codetaDb
      .channel(`loads-${rankId}-${routeId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "loads", filter: `rank_id=eq.${rankId}` },
        () => refreshToday(),
      )
      .subscribe();
    return () => {
      codetaDb.removeChannel(ch);
    };
  }, [rankId, routeId]);

  const plateCount = useMemo(() => {
    const p = plate.trim().toUpperCase();
    if (!p) return 0;
    return todayLoads.filter((l) => l.number_plate === p).length;
  }, [plate, todayLoads]);

  async function submitLoad() {
    if (!user || busy) return;
    const p = plate.trim().toUpperCase();
    if (!p) return toast.error("Number plate is required");
    if (!rankId || !routeId) return toast.error("Pick rank and route first");
    if (wrongRouteAlert)
      return toast.error(
        "This vehicle belongs to another route. Alert the route office before loading.",
      );

    setBusy(true);
    try {
      // Friendly pre-check. The database trigger is the real enforcement.
      const startOfDay = new Date();
      startOfDay.setHours(0, 0, 0, 0);
      const { count } = await codetaDb
        .from("loads")
        .select("*", { count: "exact", head: true })
        .eq("number_plate", p)
        .gte("recorded_at", startOfDay.toISOString());
      if ((count ?? 0) >= cap) {
        toast.error(`${p} has reached the daily cap of ${cap} loads. Let others have a turn.`);
        return;
      }

      const { data: vehicleRows, error: vehicleError } = await codetaDb.rpc(
        "get_vehicle_for_operations",
        { p_number_plate: p },
      );
      if (vehicleError) return toast.error(vehicleError.message);
      const veh = vehicleRows?.[0] ?? null;
      if (veh && veh.active === false) {
        toast.error("This vehicle is not active in the system.");
        return;
      }
      const seats = veh?.seats ?? 15;

      const branch_id = rank?.branch_id;
      if (!branch_id) return toast.error("Pick a rank first");

      const { error } = await codetaDb.from("loads").insert({
        vehicle_id: veh?.id ?? null,
        number_plate: p,
        branch_id,
        rank_id: rankId,
        route_id: routeId,
        direction,
        seats_loaded: overload ? seats + 2 : seats,
        overload,
        comment: comment.trim() || null,
        marshal_id: user.id,
      });
      if (error) {
        // The DB trigger rejects loads over the daily cap — show its message.
        return toast.error(error.message);
      }
      toast.success(`${p} — load #${(count ?? 0) + 1} today`);
      setPlate("");
      setOverload(false);
      setComment("");
    } finally {
      setBusy(false);
    }
  }

  const pickupPoint = route?.name ?? "Current stand";

  if (loading) {
    return (
      <div className="min-h-screen grid place-items-center text-muted-foreground">Loading…</div>
    );
  }

  if (user && !canMarshal) {
    return (
      <div className="min-h-screen grid place-items-center p-6 text-center">
        <div>
          <h1 className="text-xl font-bold">Marshal access required</h1>
          <p className="text-sm text-muted-foreground mt-2">
            Ask an admin to grant you the marshal role.
          </p>
          <Button asChild variant="secondary" className="mt-4">
            <Link to="/">Back home</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="px-4 py-3 border-b border-border flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-full bg-primary text-primary-foreground grid place-items-center font-bold">
            C
          </div>
          <span className="font-semibold">CODETA · Marshal</span>
        </Link>
        <Button
          size="sm"
          variant="ghost"
          onClick={async () => {
            await signOut();
            navigate({ to: "/" });
          }}
        >
          <LogOut className="h-4 w-4" />
        </Button>
      </header>

      <main className="max-w-md mx-auto px-4 py-5 space-y-5">
        <div className="rounded-xl border border-border bg-card p-4">
          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Dispatch desk</p>
          <h1 className="mt-1 text-2xl font-bold">{welcomeTitle}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {rank ? `Rank: ${rank.name}` : "Choose your rank and route before logging loads."}
          </p>
        </div>

        <div className="rounded-xl border border-primary/30 bg-primary/5 p-3 text-sm">
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 font-medium text-primary">
              <MapPinned className="h-4 w-4" />
              Pickup point
            </div>
            <span className="rounded-full bg-background px-2 py-1 text-xs font-medium">
              {pickupPoint}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label>Rank / Spot</Label>
            <Select value={rankId} onValueChange={setRankId}>
              <SelectTrigger>
                <SelectValue placeholder="Pick rank" />
              </SelectTrigger>
              <SelectContent>
                {ranks.map((r) => (
                  <SelectItem key={r.id} value={r.id}>
                    {r.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Route</Label>
            <Select value={routeId} onValueChange={setRouteId}>
              <SelectTrigger>
                <SelectValue placeholder="Pick route" />
              </SelectTrigger>
              <SelectContent>
                {routes.map((r) => (
                  <SelectItem key={r.id} value={r.id}>
                    {r.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {wrongRouteAlert && (
          <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm">
            <div className="flex items-start gap-2 text-destructive">
              <CircleAlert className="mt-0.5 h-4 w-4" />
              <div>
                <p className="font-semibold">Wrong route stand detected</p>
                <p>
                  {wrongRouteAlert.plate} belongs to {wrongRouteAlert.assignedRouteName} and tried
                  to load at {wrongRouteAlert.attemptedRouteName}.
                </p>
              </div>
            </div>
            <Button
              className="mt-2 w-full"
              variant="destructive"
              onClick={confirmWrongRouteAlert}
              disabled={alertBusy}
            >
              {alertBusy ? "Sending…" : "Alert route office"}
            </Button>
          </div>
        )}

        {routeAlerts.length > 0 && (
          <div className="rounded-xl border border-border bg-card p-4 space-y-2">
            <div className="flex items-center gap-2 font-semibold text-destructive">
              <AlertTriangle className="h-4 w-4" />
              Route office alerts
            </div>
            {routeAlerts.map((alert) => (
              <div
                key={alert.id}
                className="rounded-lg border border-destructive/30 bg-destructive/5 p-2 text-xs"
              >
                <p className="font-semibold">{alert.plate}</p>
                <p>
                  {alert.assignedRouteName} → {alert.attemptedRouteName}
                </p>
              </div>
            ))}
          </div>
        )}

        <div className="rounded-xl border border-border bg-card p-4 space-y-3">
          <div className="flex items-center justify-between">
            <Label className="text-base">Number plate</Label>
            <button
              type="button"
              onClick={() => setDirection((d) => (d === "outbound" ? "inbound" : "outbound"))}
              className="text-xs px-2 py-1 rounded-md bg-secondary text-secondary-foreground inline-flex items-center gap-1"
            >
              <ArrowLeftRight className="h-3 w-3" />
              {direction === "outbound" ? "Township → Town" : "Town → Township"}
            </button>
          </div>
          <Input
            inputMode="text"
            autoCapitalize="characters"
            autoComplete="off"
            placeholder="e.g. PW722 WP"
            className="text-2xl font-mono tracking-wider h-14"
            value={plate}
            onChange={(e) => setPlate(e.target.value.toUpperCase())}
          />
          {plate && (
            <p className="text-xs text-muted-foreground">
              {plateCount > 0
                ? `${plate.trim()} has ${plateCount} load(s) here today`
                : `First load for ${plate.trim()} at this rank today`}
            </p>
          )}

          <div className="flex items-center justify-between pt-1">
            <div>
              <Label className="text-sm">Overload</Label>
              <p className="text-xs text-muted-foreground">Mark if more than the legal seats.</p>
            </div>
            <Switch checked={overload} onCheckedChange={setOverload} />
          </div>

          <Textarea
            placeholder="Optional comment (driver behaviour, vehicle issue…)"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            className="min-h-16"
          />

          <Button
            onClick={submitLoad}
            disabled={busy || !plate.trim() || !rankId || !routeId}
            className="w-full h-12 text-base"
          >
            <Plus className="h-5 w-5 mr-1" />
            {busy ? "Saving…" : "Submit load"}
          </Button>
        </div>

        <div className="rounded-xl border border-border bg-card p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Emergency / report</h2>
            <Siren className="h-4 w-4 text-destructive" />
          </div>
          <Select value={emergencyType} onValueChange={setEmergencyType}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="route_blockage">Route blockage</SelectItem>
              <SelectItem value="accident">Accident</SelectItem>
              <SelectItem value="driver_issue">Driver issue</SelectItem>
              <SelectItem value="security">Security risk</SelectItem>
            </SelectContent>
          </Select>
          <Textarea
            value={emergencyDetail}
            onChange={(e) => setEmergencyDetail(e.target.value)}
            placeholder="Describe the emergency, the location and the urgency."
            className="min-h-20"
          />
          <Button
            variant="destructive"
            className="w-full"
            onClick={submitEmergency}
            disabled={emergencyBusy}
          >
            {emergencyBusy ? "Sending…" : "Send to route office"}
          </Button>
          {emergencyLog.length > 0 && (
            <div className="space-y-2">
              {emergencyLog.map((entry) => (
                <div
                  key={entry.id}
                  className="rounded-lg border border-border bg-background p-2 text-xs"
                >
                  <p className="font-medium capitalize">{entry.category.replace(/_/g, " ")}</p>
                  <p className="text-muted-foreground">{entry.detail}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        <section>
          <div className="flex items-center justify-between mb-2">
            <h2 className="font-semibold">
              Today at {rank?.name ?? "—"} · {route?.name ?? "—"}
            </h2>
            <span className="text-xs text-muted-foreground">{todayLoads.length} loads</span>
          </div>
          <div className="space-y-2">
            {todayLoads.length === 0 && (
              <p className="text-sm text-muted-foreground">No loads logged here yet today.</p>
            )}
            {todayLoads.map((l) => (
              <div
                key={l.id}
                className="flex items-center justify-between rounded-lg border border-border bg-card px-3 py-2"
              >
                <div>
                  <p className="font-mono font-semibold">{l.number_plate}</p>
                  <p className="text-xs text-muted-foreground">
                    {new Date(l.recorded_at).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                    {" · "}
                    {l.direction === "outbound" ? "→ Town" : "← Town"}
                    {l.overload && (
                      <span className="ml-1 text-destructive inline-flex items-center">
                        <ShieldAlert className="h-3 w-3 mr-0.5" />
                        overload
                      </span>
                    )}
                  </p>
                </div>
                <span className="text-xs text-muted-foreground">{l.seats_loaded} seats</span>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
