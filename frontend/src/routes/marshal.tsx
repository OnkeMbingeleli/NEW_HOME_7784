import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useCodetaDb } from "@/lib/supabase.adapter";
import { useAuth } from "@/lib/auth-context";
import { CodetaBrand } from "@/components/CodetaBrand";
import { VehicleScanner } from "@/components/VehicleScanner";
import { LongDistancePaperScanner } from "@/components/LongDistancePaperScanner";
import { startOfSastDay } from "@/lib/time";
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
  getDispatchQueue,
  registerDispatchQueue,
  setDispatchQueuePresence,
} from "@/lib/transport.functions";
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
  driver_shift_id: string | null;
  number_plate: string;
  route_id: string;
  rank_id: string;
  direction: "outbound" | "inbound";
  seats_loaded: number;
  overload: boolean;
  recorded_at: string;
  driver_name?: string | null;
};
type Driver = {
  id: string;
  branch_id: string;
  driver_code: string;
  full_name: string;
  active: boolean;
};
type VehicleOption = { id: string; branch_id: string; number_plate: string; active: boolean };
type DriverShift = {
  id: string;
  branch_id: string;
  driver_id: string;
  vehicle_id: string;
  started_at: string;
  ended_at: string | null;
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
type QueueEntry = {
  id: string;
  position: number;
  number_plate: string;
  status: "waiting" | "away";
  overtaken_count: number;
  registered_at: string;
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
  const loadQueue = useServerFn(getDispatchQueue);
  const registerQueue = useServerFn(registerDispatchQueue);
  const updateQueue = useServerFn(setDispatchQueuePresence);
  const navigate = useNavigate();
  useEffect(() => {
    if (!loading && !user) navigate({ to: "/login" });
  }, [loading, user, navigate]);

  const canMarshal =
    roles.includes("marshal") || roles.includes("super_admin") || roles.includes("management");

  const [ranks, setRanks] = useState<Rank[]>([]);
  const [routes, setRoutes] = useState<RouteRow[]>([]);
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [vehicles, setVehicles] = useState<VehicleOption[]>([]);
  const [driverShifts, setDriverShifts] = useState<DriverShift[]>([]);
  const [rankId, setRankId] = useState<string>("");
  const [routeId, setRouteId] = useState<string>("");
  const [driverId, setDriverId] = useState("");
  const [driverCardNumber, setDriverCardNumber] = useState("");
  const [vehicleId, setVehicleId] = useState("");
  const [vehicleStickerToken, setVehicleStickerToken] = useState("");
  const [selectedShiftId, setSelectedShiftId] = useState("");
  const [shiftBusy, setShiftBusy] = useState(false);
  const [direction, setDirection] = useState<"outbound" | "inbound">("outbound");
  const [plate, setPlate] = useState("");
  const [overload, setOverload] = useState(false);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [todayLoads, setTodayLoads] = useState<LoadRow[]>([]);
  const [queueEntries, setQueueEntries] = useState<QueueEntry[]>([]);
  const [queueBusy, setQueueBusy] = useState(false);
  const [cap, setCap] = useState(8);
  const [wrongRouteAlert, setWrongRouteAlert] = useState<RouteAlert | null>(null);
  const [routeAlerts, setRouteAlerts] = useState<RouteAlert[]>([]);
  const [emergencyType, setEmergencyType] = useState("route_blockage");
  const [emergencyDetail, setEmergencyDetail] = useState("");
  const [emergencyLog, setEmergencyLog] = useState<EmergencyEntry[]>([]);
  const [alertBusy, setAlertBusy] = useState(false);
  const [emergencyBusy, setEmergencyBusy] = useState(false);

  const rank = ranks.find((r) => r.id === rankId);
  const route = routes.find((r) => r.id === routeId);
  const branchId = rank?.branch_id ?? ranks[0]?.branch_id;
  const selectedShift = driverShifts.find((shift) => shift.id === selectedShiftId);
  const shiftVehicle = vehicles.find((vehicle) => vehicle.id === selectedShift?.vehicle_id);
  const shiftDriver = drivers.find((driver) => driver.id === selectedShift?.driver_id);
  const firstWaitingVehicle = queueEntries.find(
    (entry) => entry.status === "waiting",
  )?.number_plate;
  const isQueueTurn = firstWaitingVehicle === plate.trim().toUpperCase();

  const userName = user?.user_metadata?.full_name ?? user?.email ?? "Marshal";
  const welcomeTitle = useMemo(() => `Welcome ${userName || "Marshal"}`, [userName]);

  function acceptVehicleSticker(scannedPlate: string, token?: string) {
    setPlate(scannedPlate);
    setVehicleStickerToken(token ?? "");
    setVehicleId(vehicles.find((vehicle) => vehicle.number_plate === scannedPlate)?.id ?? "");
  }

  const refreshDriverShifts = useCallback(
    async (forBranchId: string, context?: string) => {
      const { data, error } = await codetaDb
        .from("driver_shifts")
        .select("id,branch_id,driver_id,vehicle_id,started_at,ended_at")
        .eq("branch_id", forBranchId)
        .eq("ended_at", null)
        .order("started_at", { ascending: false });
      if (error) {
        toast.error(`${context ?? "Could not load active driver shifts"}: ${error.message}`);
        return null;
      }
      const shifts = (data ?? []) as DriverShift[];
      setDriverShifts(shifts);
      setSelectedShiftId((current) =>
        shifts.some((shift) => shift.id === current)
          ? current
          : shifts.length === 1
            ? shifts[0].id
            : "",
      );
      return shifts;
    },
    [codetaDb],
  );

  const refreshOperationalReports = useCallback(async () => {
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
  }, [codetaDb, routes, user]);

  useEffect(() => {
    void refreshOperationalReports();
  }, [refreshOperationalReports]);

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
  }, [codetaDb, plate, routeId, routes]);

  // load picklists + cap
  useEffect(() => {
    if (!user) return;
    const last = readLastSelection();
    (async () => {
      const [{ data: r }, { data: rt }, { data: s }, assignments] = await Promise.all([
        codetaDb.from("ranks").select("id,name,code,branch_id").order("code"),
        codetaDb.from("routes").select("id,name,code").order("name"),
        codetaDb.from("app_settings").select("value").eq("key", "daily_load_cap").maybeSingle(),
        codetaDb
          .from("marshal_assignments")
          .select("user_id,route_id,rank_id,branch_id")
          .eq("user_id", user.id),
      ]);
      if (assignments.error) return toast.error("Your route assignments could not be loaded.");
      const allowed = assignments.data ?? [];
      const availableRanks = (r ?? []).filter((rank) =>
        allowed.some(
          (a) => a.branch_id === rank.branch_id && (!a.rank_id || a.rank_id === rank.id),
        ),
      );
      const availableRoutes = (rt ?? []).filter((route) =>
        allowed.some((a) => a.route_id === route.id),
      );
      setRanks(availableRanks);
      setRoutes(availableRoutes);
      if (s?.value != null && Number.isFinite(Number(s.value))) setCap(Number(s.value));
      const branch_id = availableRanks[0]?.branch_id;
      if (branch_id && canMarshal) {
        const [
          { data: driverRows, error: driverError },
          { data: vehicleRows, error: vehicleError },
        ] = await Promise.all([
          codetaDb
            .from("drivers")
            .select("id,branch_id,driver_code,full_name,active")
            .eq("branch_id", branch_id)
            .order("full_name"),
          codetaDb
            .from("vehicles")
            .select("id,branch_id,number_plate,active")
            .eq("branch_id", branch_id)
            .eq("active", true)
            .order("number_plate"),
        ]);
        if (driverError) toast.error(`Could not load drivers: ${driverError.message}`);
        else setDrivers((driverRows ?? []) as Driver[]);
        if (vehicleError) toast.error(`Could not load vehicles: ${vehicleError.message}`);
        else setVehicles((vehicleRows ?? []) as VehicleOption[]);
      }
      setRankId(
        availableRanks.find((rank) => rank.id === last.rankId)?.id ??
          (availableRanks.length === 1 ? availableRanks[0].id : ""),
      );
      setRouteId(
        availableRoutes.find((route) => route.id === last.routeId)?.id ??
          (availableRoutes.length === 1 ? availableRoutes[0].id : ""),
      );
    })();
  }, [canMarshal, codetaDb, user]);

  useEffect(() => {
    if (!branchId || !canMarshal) return;
    const refresh = () => {
      void refreshDriverShifts(branchId);
    };
    refresh();
    const timer = window.setInterval(refresh, 15_000);
    return () => window.clearInterval(timer);
  }, [branchId, canMarshal, refreshDriverShifts]);

  async function startDriverShift() {
    if (!branchId) return toast.error("No branch is available for this marshal.");
    if (!driverId || !vehicleId || !driverCardNumber.trim() || !vehicleStickerToken) {
      return toast.error("Scan the driver's card and the registered vehicle sticker.");
    }
    setShiftBusy(true);
    try {
      const { data: shiftId, error } = await codetaDb.rpc("start_driver_shift", {
        driver_id: driverId,
        vehicle_id: vehicleId,
        driver_card_number: driverCardNumber.trim().toUpperCase(),
        vehicle_sticker_token: vehicleStickerToken,
      });
      if (error) return toast.error(error.message);
      if (
        !(await refreshDriverShifts(branchId, "Shift started but could not refresh active shifts"))
      )
        return;
      if (typeof shiftId === "string") setSelectedShiftId(shiftId);
      setPlate(vehicles.find((vehicle) => vehicle.id === vehicleId)?.number_plate ?? "");
      toast.success("Driver shift started.");
    } finally {
      setShiftBusy(false);
    }
  }

  async function endDriverShift(shiftId: string) {
    if (!branchId || shiftBusy) return;
    setShiftBusy(true);
    try {
      const { error } = await codetaDb.rpc("end_driver_shift", { shift_id: shiftId });
      if (error) return toast.error(error.message);
      if (!(await refreshDriverShifts(branchId, "Shift ended but could not refresh active shifts")))
        return;
      if (selectedShiftId === shiftId) {
        setSelectedShiftId("");
        setPlate("");
      }
      toast.success("Driver shift ended.");
    } finally {
      setShiftBusy(false);
    }
  }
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

  const refreshQueue = useCallback(async () => {
    if (!rankId || !routeId) {
      setQueueEntries([]);
      return;
    }
    try {
      setQueueEntries(await loadQueue({ data: { route_id: routeId, rank_id: rankId } }));
    } catch (reason) {
      toast.error(reason instanceof Error ? reason.message : "Could not load the dispatch queue.");
    }
  }, [loadQueue, rankId, routeId]);

  useEffect(() => {
    void refreshQueue();
    if (!rankId || !routeId) return;
    const timer = window.setInterval(() => void refreshQueue(), 10_000);
    return () => window.clearInterval(timer);
  }, [refreshQueue, rankId, routeId]);

  async function addVehicleToQueue() {
    if (!rankId || !routeId || !plate.trim() || !vehicleStickerToken || queueBusy) {
      return toast.error("Choose a route and rank, then scan the registered vehicle sticker.");
    }
    setQueueBusy(true);
    try {
      const result = await registerQueue({
        data: {
          route_id: routeId,
          rank_id: rankId,
          number_plate: plate.trim(),
          vehicle_token: vehicleStickerToken,
        },
      });
      toast.success(
        `${plate.trim().toUpperCase()} joined the queue at position ${result.position}.`,
      );
      await refreshQueue();
    } catch (reason) {
      toast.error(
        reason instanceof Error ? reason.message : "The vehicle could not join the queue.",
      );
    } finally {
      setQueueBusy(false);
    }
  }

  async function markQueueAway(entry: QueueEntry) {
    if (queueBusy) return;
    setQueueBusy(true);
    try {
      await updateQueue({ data: { entry_id: entry.id, away: entry.status === "waiting" } });
      await refreshQueue();
    } catch (reason) {
      toast.error(reason instanceof Error ? reason.message : "Could not update the queue entry.");
    } finally {
      setQueueBusy(false);
    }
  }

  // today's loads at this rank/route
  const refreshToday = useCallback(async () => {
    if (!rankId || !routeId) {
      setTodayLoads([]);
      return;
    }
    const startOfDay = startOfSastDay();
    const { data, error } = await codetaDb
      .from("loads")
      .select(
        "id,driver_shift_id,number_plate,route_id,rank_id,direction,seats_loaded,overload,recorded_at",
      )
      .eq("rank_id", rankId)
      .eq("route_id", routeId)
      .gte("recorded_at", startOfDay.toISOString())
      .order("recorded_at", { ascending: false })
      .limit(50);
    if (error) {
      toast.error(`Could not load today's loads: ${error.message}`);
      setTodayLoads([]);
      return;
    }
    const loads = (data ?? []) as LoadRow[];
    const shiftIds = [
      ...new Set(loads.map((load) => load.driver_shift_id).filter(Boolean)),
    ] as string[];
    if (!shiftIds.length) {
      setTodayLoads(loads);
      return;
    }
    const { data: shifts, error: shiftError } = await codetaDb
      .from("driver_shifts")
      .select("id,driver_id")
      .in("id", shiftIds);
    if (shiftError) {
      toast.error(`Could not load driver details for today's loads: ${shiftError.message}`);
      setTodayLoads(loads);
      return;
    }
    const driverIds = [...new Set((shifts ?? []).map((shift) => shift.driver_id))];
    const { data: driverRows, error: driverError } = driverIds.length
      ? await codetaDb.from("drivers").select("id,full_name").in("id", driverIds)
      : { data: [], error: null };
    if (driverError) {
      toast.error(`Could not load driver names for today's loads: ${driverError.message}`);
      setTodayLoads(loads);
      return;
    }
    const shiftDrivers = new Map(
      (shifts ?? []).map((shift) => [
        shift.id,
        driverRows?.find((driver) => driver.id === shift.driver_id)?.full_name ?? null,
      ]),
    );
    setTodayLoads(
      loads.map((load) => ({
        ...load,
        driver_name: load.driver_shift_id ? (shiftDrivers.get(load.driver_shift_id) ?? null) : null,
      })),
    );
  }, [codetaDb, rankId, routeId]);
  useEffect(() => {
    void refreshToday();
  }, [refreshToday]);

  // realtime
  useEffect(() => {
    if (!rankId || !routeId) return;
    const ch = codetaDb
      .channel(`loads-${rankId}-${routeId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "loads", filter: `rank_id=eq.${rankId}` },
        () => {
          void refreshToday();
          void refreshQueue();
        },
      )
      .subscribe();
    return () => {
      codetaDb.removeChannel(ch);
    };
  }, [codetaDb, rankId, refreshQueue, refreshToday, routeId]);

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
    if (!selectedShift || !shiftVehicle || !shiftDriver) {
      return toast.error("Start or select an active driver shift before recording a load.");
    }
    if (shiftVehicle.number_plate !== p) {
      return toast.error("The number plate must match the vehicle on the selected driver shift.");
    }
    if (wrongRouteAlert)
      return toast.error(
        "This vehicle belongs to another route. Alert the route office before loading.",
      );

    setBusy(true);
    try {
      // Friendly pre-check; the server transaction enforces the branch-wide cap.
      const startOfDay = startOfSastDay();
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
      if (!veh) {
        toast.error(
          "Loads can only be recorded for a vehicle registered on an active driver shift.",
        );
        return;
      }
      if (!veh.active) {
        toast.error("This vehicle is not active in the system.");
        return;
      }
      if (veh.id !== selectedShift.vehicle_id) {
        toast.error("The number plate does not match the selected driver's shift vehicle.");
        return;
      }
      const seats = veh?.seats ?? 15;

      const branch_id = rank?.branch_id;
      if (!branch_id) return toast.error("Pick a rank first");

      const { error } = await codetaDb.from("loads").insert({
        vehicle_id: veh.id,
        driver_shift_id: selectedShift.id,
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
        // The server transaction rejects loads over the daily cap — show its message.
        return toast.error(error.message);
      }
      toast.success(`${p} · ${shiftDriver.full_name} — load #${(count ?? 0) + 1} today`);
      await refreshQueue();
      setPlate(shiftVehicle.number_plate);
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
    <div className="field-workspace min-h-screen bg-background text-foreground">
      <header className="workspace-header">
        <CodetaBrand detail="Marshal workspace" />
        <Button
          size="sm"
          variant="ghost"
          aria-label="Sign out"
          onClick={async () => {
            await signOut();
            navigate({ to: "/" });
          }}
        >
          <LogOut className="h-4 w-4" />
        </Button>
      </header>

      <main className="max-w-md mx-auto px-4 py-5 space-y-5">
        <div className="field-welcome rounded-xl border border-border bg-card p-4">
          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Dispatch desk</p>
          <h1 className="mt-1 text-2xl font-bold">{welcomeTitle}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {rank ? `Rank: ${rank.name}` : "Choose your rank and route before logging loads."}
          </p>
        </div>
        {routes.length === 0 && (
          <p className="text-xs text-muted-foreground rounded-lg border border-border bg-card p-3">
            No route assignment is available yet. Ask head office to assign you to a route and
            pickup rank in Team & roles.
          </p>
        )}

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

        <section className="rounded-xl border border-border bg-card p-4 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-semibold">First-in, first-out queue</h2>
              <p className="text-xs text-muted-foreground">
                Register the sticker to join the back. Mark a vehicle away if it leaves; after three
                pickups pass it, it must register again at the back.
              </p>
            </div>
            <span className="rounded-full bg-secondary px-2 py-1 text-xs">
              {queueEntries.length} queued
            </span>
          </div>
          <VehicleScanner onScan={acceptVehicleSticker} disabled={queueBusy || shiftBusy} />
          <Button
            type="button"
            variant="secondary"
            className="w-full"
            onClick={addVehicleToQueue}
            disabled={queueBusy || !plate.trim() || !vehicleStickerToken || !routeId || !rankId}
          >
            {queueBusy ? "Updating queue…" : "Scan sticker above · add to back of queue"}
          </Button>
          <div className="space-y-2">
            {queueEntries.map((entry) => (
              <div
                key={entry.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-border p-2"
              >
                <div>
                  <p className="font-mono text-sm font-semibold">
                    #{entry.position} · {entry.number_plate}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {entry.status === "away"
                      ? `Away · ${entry.overtaken_count}/3 pickups passed`
                      : entry.number_plate === firstWaitingVehicle
                        ? "Next to load"
                        : "Waiting"}
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={queueBusy}
                  onClick={() => markQueueAway(entry)}
                >
                  {entry.status === "away" ? "Returned" : "Mark away"}
                </Button>
              </div>
            ))}
            {queueEntries.length === 0 && (
              <p className="text-sm text-muted-foreground">
                No vehicles are registered in this queue yet.
              </p>
            )}
          </div>
          {plate.trim() && queueEntries.length > 0 && !isQueueTurn && (
            <p className="rounded-md border border-amber-300 bg-amber-50 p-2 text-xs text-amber-950">
              {firstWaitingVehicle
                ? `Only ${firstWaitingVehicle} is next for this pickup.`
                : "All registered vehicles are marked away. Mark a returned vehicle present before loading."}
            </p>
          )}
        </section>

        <section className="rounded-xl border border-border bg-card p-4 space-y-3">
          <div>
            <h2 className="font-semibold">Driver shift</h2>
            <p className="text-xs text-muted-foreground">
              Loads require an open shift for the registered vehicle.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Registered driver</Label>
              <Select
                value={driverId}
                onValueChange={(value) => {
                  setDriverId(value);
                  setDriverCardNumber("");
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Choose driver" />
                </SelectTrigger>
                <SelectContent>
                  {drivers
                    .filter((driver) => driver.active)
                    .map((driver) => (
                      <SelectItem key={driver.id} value={driver.id}>
                        {driver.full_name} · {driver.driver_code}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Registered vehicle</Label>
              <Select
                value={vehicleId}
                onValueChange={(value) => {
                  setVehicleId(value);
                  setVehicleStickerToken("");
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Choose vehicle" />
                </SelectTrigger>
                <SelectContent>
                  {vehicles.map((vehicle) => (
                    <SelectItem key={vehicle.id} value={vehicle.id}>
                      {vehicle.number_plate}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="driver-card-number">Scan driver card / ID number</Label>
              <Input
                id="driver-card-number"
                value={driverCardNumber}
                onChange={(event) => setDriverCardNumber(event.target.value.toUpperCase())}
                placeholder="Focus here, then scan the driver's card"
                autoComplete="off"
                maxLength={50}
              />
              <p className="mt-1 text-[11px] text-muted-foreground">
                Only an active association driver whose scanned card matches the roster can start a
                shift.
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="secondary"
            className="w-full"
            onClick={startDriverShift}
            disabled={
              shiftBusy ||
              !driverId ||
              !vehicleId ||
              !driverCardNumber.trim() ||
              !vehicleStickerToken
            }
          >
            {shiftBusy ? "Updating shift…" : "Start driver shift"}
          </Button>

          {driverShifts.length > 0 ? (
            <div className="space-y-2">
              <Label>Active shifts</Label>
              {driverShifts.map((shift) => {
                const driver = drivers.find((item) => item.id === shift.driver_id);
                const vehicle = vehicles.find((item) => item.id === shift.vehicle_id);
                const selected = shift.id === selectedShiftId;
                return (
                  <div
                    key={shift.id}
                    className={`flex items-center justify-between gap-2 rounded-lg border p-2 ${selected ? "border-primary bg-primary/5" : "border-border"}`}
                  >
                    <button
                      type="button"
                      aria-pressed={selected}
                      onClick={() => {
                        setSelectedShiftId(shift.id);
                        setPlate(vehicle?.number_plate ?? "");
                      }}
                      className="min-w-0 flex-1 text-left"
                    >
                      <span className="block truncate text-sm font-medium">
                        {driver?.full_name ?? "Unknown driver"} ·{" "}
                        {vehicle?.number_plate ?? "Unknown vehicle"}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        Started{" "}
                        {new Date(shift.started_at).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => endDriverShift(shift.id)}
                      disabled={shiftBusy}
                    >
                      End
                    </Button>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No active driver shifts.</p>
          )}
          {selectedShift && shiftDriver && shiftVehicle && (
            <p className="rounded-md bg-primary/5 p-2 text-sm text-primary">
              Logging as {shiftDriver.full_name} · {shiftDriver.driver_code} in{" "}
              {shiftVehicle.number_plate}
            </p>
          )}
          {drivers.length === 0 && (
            <p className="text-xs text-muted-foreground">
              No active drivers are registered for this branch. Ask an administrator to add them.
            </p>
          )}
          {vehicles.length === 0 && (
            <p className="text-xs text-muted-foreground">
              No active registered vehicles are available for this branch.
            </p>
          )}
        </section>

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
            onChange={(e) => {
              setPlate(e.target.value.toUpperCase());
              setVehicleStickerToken("");
            }}
          />
          <VehicleScanner onScan={acceptVehicleSticker} disabled={busy} />
          <LongDistancePaperScanner numberPlate={plate} disabled={busy} />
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
            disabled={
              busy ||
              !plate.trim() ||
              !rankId ||
              !routeId ||
              !selectedShift ||
              !shiftVehicle ||
              !isQueueTurn
            }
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
                    {l.driver_name && ` · ${l.driver_name}`}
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
