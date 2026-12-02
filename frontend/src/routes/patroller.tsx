import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useCodetaDb } from "@/lib/mysql.adapter";
import { useAuth } from "@/lib/auth";
import { CodetaBrand } from "@/components/CodetaBrand";
import { VehicleScanner } from "@/components/VehicleScanner";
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
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { checkLongDistancePass } from "@/lib/transport.functions";
import { parseLongDistancePassQr } from "@/lib/vehicle-qr";
import {
  LogOut,
  ShieldAlert,
  Send,
  AlertTriangle,
  ClipboardCheck,
  Eye,
  SearchCheck,
} from "lucide-react";

export const Route = createFileRoute("/patroller")({
  head: () => ({ meta: [{ title: "Patroller — CODETA" }] }),
  component: PatrollerPage,
});

type Rank = { id: string; name: string; branch_id: string };
type RouteRow = { id: string; name: string };
type ReportType = "overload" | "misconduct" | "roadworthy" | "marshal_oversight";
type Severity = "low" | "medium" | "high";
type Report = {
  id: string;
  report_type: ReportType;
  severity: Severity;
  status: string;
  number_plate: string | null;
  description: string;
  recorded_at: string;
  pass_fail: boolean | null;
};
type PlateCheck =
  | { state: "idle" }
  | { state: "checking" }
  | { state: "unknown"; plate: string }
  | { state: "found"; plate: string; active: boolean; routeName: string | null; seats: number };
type LongDistanceCheck = {
  number_plate: string;
  association_member: boolean;
  has_pass: boolean;
  pass: { paper_number: string; association_member: boolean; sold_at: string } | null;
};

const TYPES: { v: ReportType; label: string; icon: typeof AlertTriangle; hint: string }[] = [
  {
    v: "overload",
    label: "Overload",
    icon: ShieldAlert,
    hint: "Taxi loaded past the cap or seat limit",
  },
  {
    v: "misconduct",
    label: "Misconduct",
    icon: AlertTriangle,
    hint: "Reckless driving, no permit, behaviour",
  },
  {
    v: "roadworthy",
    label: "Roadworthy / Disc",
    icon: ClipboardCheck,
    hint: "Inspect disc, tyres, lights",
  },
  {
    v: "marshal_oversight",
    label: "Marshal oversight",
    icon: Eye,
    hint: "Verify or dispute a marshal entry",
  },
];

const ICON_BY_TYPE = Object.fromEntries(TYPES.map((t) => [t.v, t.icon])) as Record<
  ReportType,
  typeof AlertTriangle
>;

function PatrollerPage() {
  const { user, loading, roles, signOut } = useAuth();
  const codetaDb = useCodetaDb();
  const navigate = useNavigate();
  const checkLongDistance = useServerFn(checkLongDistancePass);
  useEffect(() => {
    if (!loading && !user) navigate({ to: "/login" });
  }, [loading, user, navigate]);

  const isPatroller = roles.includes("patroller") || roles.includes("super_admin");

  const [ranks, setRanks] = useState<Rank[]>([]);
  const [routes, setRoutes] = useState<RouteRow[]>([]);
  const [type, setType] = useState<ReportType>("overload");
  const [severity, setSeverity] = useState<Severity>("medium");
  const [rankId, setRankId] = useState("");
  const [routeId, setRouteId] = useState("");
  const [plate, setPlate] = useState("");
  const [description, setDescription] = useState("");
  const [passFail, setPassFail] = useState<"pass" | "fail" | "">("");
  const [busy, setBusy] = useState(false);
  const [mine, setMine] = useState<Report[]>([]);
  const [plateCheck, setPlateCheck] = useState<PlateCheck>({ state: "idle" });
  const [photos, setPhotos] = useState<File[]>([]);
  const [inspectionEnabled, setInspectionEnabled] = useState<boolean | null>(null);
  const [longDistanceCheck, setLongDistanceCheck] = useState<LongDistanceCheck | null>(null);

  const rankName = ranks.find((r) => r.id === rankId)?.name;
  const routeName = routes.find((r) => r.id === routeId)?.name;
  const locationLabel = routeName
    ? `Patrolling: ${routeName}`
    : rankName
      ? `Patrolling: ${rankName}`
      : "Pick a rank to start patrolling";

  useEffect(() => {
    (async () => {
      const [{ data: rk }, { data: rt }, settings] = await Promise.all([
        codetaDb.from("ranks").select("id,name,branch_id").order("code"),
        codetaDb.from("routes").select("id,name").order("name"),
        codetaDb.from("app_settings").select("key,value").eq("key", "inspection_form_enabled"),
      ]);
      setRanks((rk ?? []) as Rank[]);
      setRoutes((rt ?? []) as RouteRow[]);
      if (settings.error) {
        toast.error("Inspection settings could not be loaded.");
        return;
      }
      setInspectionEnabled(settings.data?.[0]?.value !== false);
    })();
  }, []);

  async function refresh() {
    if (!user) return;
    const { data } = await codetaDb
      .from("patrol_reports")
      .select("id,report_type,severity,status,number_plate,description,recorded_at,pass_fail")
      .eq("patroller_id", user.id)
      .order("recorded_at", { ascending: false })
      .limit(20);
    setMine((data ?? []) as Report[]);
  }
  useEffect(() => {
    refresh();
  }, [user]);

  // A previous check no longer applies once the plate text changes.
  useEffect(() => {
    setPlateCheck({ state: "idle" });
  }, [plate]);

  async function verifyPlate() {
    const p = plate.trim().toUpperCase();
    if (!p) return toast.error("Enter a number plate first");
    setPlateCheck({ state: "checking" });
    const { data: rows, error } = await codetaDb.rpc("get_vehicle_for_operations", {
      p_number_plate: p,
    });
    const data = rows?.[0] ?? null;
    if (error) {
      setPlateCheck({ state: "idle" });
      return toast.error(error.message);
    }

    if (!data) return setPlateCheck({ state: "unknown", plate: p });
    setPlateCheck({
      state: "found",
      plate: data.number_plate,
      active: data.active !== false,
      seats: data.seats,
      routeName: routes.find((r) => r.id === data.primary_route_id)?.name ?? null,
    });
  }

  async function verifyLongDistancePaper() {
    const numberPlate = plate.trim().toUpperCase();
    if (!numberPlate) return toast.error("Scan or enter a vehicle plate first.");
    setLongDistanceCheck(null);
    try {
      setLongDistanceCheck(await checkLongDistance({ data: { number_plate: numberPlate } }));
    } catch (reason) {
      toast.error(
        reason instanceof Error ? reason.message : "The passenger paper could not be checked.",
      );
    }
  }

  async function verifyLongDistanceQr(raw: string) {
    const data = parseLongDistancePassQr(raw);
    setLongDistanceCheck(await checkLongDistance({ data }));
  }

  async function submit() {
    if (!user || busy) return;
    if (!rankId) return toast.error("Pick a rank");
    if (!description.trim()) return toast.error("Add a description");
    if (type === "roadworthy" && inspectionEnabled !== true)
      return toast.error("Vehicle inspections are currently disabled or settings are unavailable.");
    if (type === "roadworthy" && !passFail) return toast.error("Mark pass or fail");

    const branch_id = ranks.find((r) => r.id === rankId)?.branch_id;
    if (!branch_id) return;
    setBusy(true);
    const uploaded: string[] = [];
    try {
      for (const file of photos) {
        const path = `${user.id}/${crypto.randomUUID()}`;
        const result = await codetaDb.storage.from("patrol-evidence").upload(path, file);
        if (result.error) throw new Error(result.error.message);
        uploaded.push(path);
      }
      const { error } = await codetaDb.from("patrol_reports").insert({
        patroller_id: user.id,
        branch_id,
        rank_id: rankId,
        route_id: routeId || null,
        number_plate: plate.trim().toUpperCase() || null,
        report_type: type,
        severity,
        pass_fail: type === "roadworthy" ? passFail === "pass" : null,
        description: description.trim(),
        evidence_paths: uploaded,
      });
      if (error) throw new Error(error.message);
      toast.success("Report submitted");
      setPlate("");
      setDescription("");
      setPassFail("");
      setPhotos([]);
      void refresh();
    } catch (reason) {
      if (uploaded.length) await codetaDb.storage.from("patrol-evidence").remove(uploaded);
      toast.error(reason instanceof Error ? reason.message : "The report could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  // `loading` now stays true until roles are resolved, so this no longer flashes for real patrollers.
  if (loading) {
    return (
      <div className="min-h-screen grid place-items-center text-muted-foreground">Loading…</div>
    );
  }

  if (user && !isPatroller) {
    return (
      <div className="min-h-screen grid place-items-center p-6 text-center">
        <div>
          <h1 className="text-xl font-bold">Patroller access required</h1>
          <p className="text-sm text-muted-foreground mt-2">
            Ask an admin to grant you the patroller role.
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
        <CodetaBrand detail="Patrol workspace" />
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
          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Patrol duty</p>
          <h1 className="mt-1 text-2xl font-bold">Welcome patroller</h1>
          <p className="mt-1 text-sm text-muted-foreground">{locationLabel}</p>
        </div>

        <div>
          <Label className="mb-2 block">Report type</Label>
          <div className="grid grid-cols-2 gap-2">
            {TYPES.map((t) => {
              const active = type === t.v;
              const Icon = t.icon;
              return (
                <button
                  key={t.v}
                  type="button"
                  disabled={t.v === "roadworthy" && inspectionEnabled !== true}
                  aria-pressed={active}
                  onClick={() => setType(t.v)}
                  className={`p-3 rounded-lg border text-left disabled:opacity-40 disabled:cursor-not-allowed ${active ? "border-primary bg-primary/10" : "border-border bg-card"}`}
                >
                  <Icon
                    className={`h-4 w-4 mb-1 ${active ? "text-primary" : "text-muted-foreground"}`}
                  />
                  <p className="text-sm font-medium">{t.label}</p>
                  <p className="text-[10px] text-muted-foreground leading-tight">{t.hint}</p>
                </button>
              );
            })}
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-4 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Rank</Label>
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
              <Label>Route (optional)</Label>
              <Select value={routeId} onValueChange={setRouteId}>
                <SelectTrigger>
                  <SelectValue placeholder="Any" />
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

          <div>
            <Label>Number plate (optional)</Label>
            <div className="my-2">
              <VehicleScanner onScan={setPlate} disabled={busy} />
            </div>
            <div className="flex gap-2">
              <Input
                value={plate}
                onChange={(e) => setPlate(e.target.value.toUpperCase())}
                autoCapitalize="characters"
                placeholder="e.g. PW722 WP"
                className="font-mono tracking-wider"
              />
              <Button
                type="button"
                variant="secondary"
                onClick={verifyPlate}
                disabled={!plate.trim() || plateCheck.state === "checking"}
              >
                <SearchCheck className="h-4 w-4 mr-1" />
                {plateCheck.state === "checking" ? "Checking…" : "Verify"}
              </Button>
            </div>
            {plateCheck.state === "found" && (
              <p
                className={`mt-2 rounded-lg border p-2 text-xs ${plateCheck.active ? "border-border bg-background text-muted-foreground" : "border-destructive/40 bg-destructive/10 text-destructive"}`}
              >
                {plateCheck.plate} is registered · {plateCheck.seats} seats ·{" "}
                {plateCheck.routeName ?? "no route assigned"}
                {!plateCheck.active && " · NOT ACTIVE"}
              </p>
            )}
            {plateCheck.state === "unknown" && (
              <p className="mt-2 rounded-lg border border-destructive/40 bg-destructive/10 p-2 text-xs text-destructive">
                {plateCheck.plate} is not registered in the system.
              </p>
            )}
            <Button
              type="button"
              variant="outline"
              className="mt-2 w-full"
              onClick={verifyLongDistancePaper}
              disabled={!plate.trim()}
            >
              Check long-distance passenger paper
            </Button>
            <div className="mt-2">
              <VehicleScanner mode="raw" onRawScan={verifyLongDistanceQr} disabled={busy} />
            </div>
            {longDistanceCheck && (
              <p
                className={`mt-2 rounded-lg border p-2 text-xs ${longDistanceCheck.has_pass ? "border-primary/40 bg-primary/5" : "border-destructive/40 bg-destructive/5"}`}
              >
                <strong>
                  {longDistanceCheck.has_pass
                    ? `Paper recorded: ${longDistanceCheck.pass?.paper_number}`
                    : "No active passenger paper recorded"}
                </strong>
                <br />
                {longDistanceCheck.association_member
                  ? "CODETA association vehicle"
                  : "NON-ASSOCIATION vehicle"}
              </p>
            )}
          </div>

          <div>
            <Label>Severity</Label>
            <div className="flex gap-2 mt-1">
              {(["low", "medium", "high"] as Severity[]).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSeverity(s)}
                  aria-pressed={severity === s}
                  className={`severity-choice severity-${s} flex-1 text-xs py-2 rounded-md border capitalize ${severity === s ? "selected" : "border-border"}`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          {type === "roadworthy" && (
            <div>
              <Label>Inspection result</Label>
              <div className="flex gap-2 mt-1">
                {(["pass", "fail"] as const).map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setPassFail(v)}
                    aria-pressed={passFail === v}
                    className={`flex-1 text-sm py-2 rounded-md border capitalize ${passFail === v ? (v === "pass" ? "bg-primary text-primary-foreground border-primary" : "bg-destructive text-destructive-foreground border-destructive") : "border-border"}`}
                  >
                    {v}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <Label>Description</Label>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What happened, who, where, evidence…"
              className="min-h-20"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="patrol-photos">Evidence photos (optional, up to 3)</Label>
            <Input
              id="patrol-photos"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              disabled={busy}
              onChange={(event) => {
                const selected = Array.from(event.target.files ?? []);
                event.target.value = "";
                if (
                  photos.length + selected.length > 3 ||
                  selected.some(
                    (file) =>
                      file.size > 5 * 1024 * 1024 ||
                      !["image/jpeg", "image/png", "image/webp"].includes(file.type),
                  )
                ) {
                  toast.error("Choose up to 3 JPEG, PNG or WebP photos, at most 5 MB each.");
                  return;
                }
                setPhotos([...photos, ...selected]);
              }}
            />
            {photos.map((file, index) => (
              <div
                key={`${file.name}-${index}`}
                className="flex items-center justify-between gap-3 text-xs"
              >
                <span className="truncate text-muted-foreground">{file.name}</span>
                <button
                  type="button"
                  disabled={busy}
                  className="text-destructive"
                  onClick={() => setPhotos(photos.filter((_, i) => i !== index))}
                >
                  Remove
                </button>
              </div>
            ))}
            <p className="text-[10px] text-muted-foreground">
              Photos upload securely to your configured R2 evidence bucket when the report is
              submitted.
            </p>
          </div>

          <Button onClick={submit} disabled={busy} className="w-full h-12">
            <Send className="h-4 w-4 mr-2" />
            {busy ? "Sending…" : "Submit report"}
          </Button>
        </div>

        <section>
          <h2 className="font-semibold mb-2">My recent reports</h2>
          <div className="space-y-2">
            {mine.length === 0 && <p className="text-sm text-muted-foreground">No reports yet.</p>}
            {mine.map((r) => {
              const Icon = ICON_BY_TYPE[r.report_type] ?? AlertTriangle;
              return (
                <div key={r.id} className="rounded-lg border border-border bg-card p-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Icon className="h-4 w-4 text-primary" />
                      <span className="text-sm font-medium capitalize">
                        {r.report_type.replace(/_/g, " ")}
                      </span>
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded-full uppercase ${r.severity === "high" ? "bg-destructive/10 text-destructive" : r.severity === "medium" ? "bg-amber-50 text-amber-800" : "bg-secondary text-secondary-foreground"}`}
                      >
                        {r.severity}
                      </span>
                    </div>
                    <span className="text-[10px] text-muted-foreground capitalize">{r.status}</span>
                  </div>
                  {r.number_plate && <p className="text-xs font-mono mt-1">{r.number_plate}</p>}
                  <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{r.description}</p>
                  <p className="text-[10px] text-muted-foreground mt-1">
                    {new Date(r.recorded_at).toLocaleString()}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}
