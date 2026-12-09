import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useCodetaDb } from "@/lib/supabase.adapter";
import { saveOperations } from "@/lib/operations.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";

export const Route = createFileRoute("/admin/settings")({ component: OperationsSettings });
function OperationsSettings() {
  const db = useCodetaDb();
  const save = useServerFn(saveOperations);
  const [cap, setCap] = useState(8);
  const [inspections, setInspections] = useState(true);
  const [branchId, setBranchId] = useState("");
  const [routes, setRoutes] = useState<{ id: string; name: string; code: string }[]>([]);
  const [ranks, setRanks] = useState<{ id: string; name: string; code: string }[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0);
  const [kind, setKind] = useState<"route" | "rank">("route");
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  useEffect(() => {
    let active = true;
    void (async () => {
      const [settings, branches, routeRows, rankRows] = await Promise.all([
        db.from("app_settings").select("key,value"),
        db.from("branches").select("id,name,code").eq("code", "KWT"),
        db.from("routes").select("id,name,code"),
        db.from("ranks").select("id,name,code"),
      ]);
      if (!active) return;
      if ([settings, branches, routeRows, rankRows].some((r) => r.error)) {
        setError("Configuration could not be loaded. Check your database connection.");
        return;
      }
      setCap(Number(settings.data?.find((s) => s.key === "daily_load_cap")?.value ?? 8));
      setInspections(
        settings.data?.find((s) => s.key === "inspection_form_enabled")?.value !== false,
      );
      setBranchId(branches.data?.[0]?.id ?? "");
      setRoutes(routeRows.data ?? []);
      setRanks(rankRows.data ?? []);
      setError(null);
      setLoaded(true);
    })();
    return () => {
      active = false;
    };
  }, [db, version]);
  async function saveSettings(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      await save({ data: { action: "settings", dailyCap: cap, inspections } });
      toast.success("Operations settings saved.");
    } catch {
      toast.error("Settings were not saved. Check your connection and permissions.");
    } finally {
      setBusy(false);
    }
  }
  async function addLocation(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      await save({ data: { action: kind, branchId, name, code } });
      setName("");
      setCode("");
      setVersion(version + 1);
      toast.success(`${kind === "route" ? "Route" : "Rank"} created.`);
    } catch {
      toast.error(
        "The record was not created. Check for a duplicate code, database connectivity, or missing permissions.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-6">
      <div className="page-heading">
        <div>
          <p className="page-eyebrow">KUWAIT BRANCH</p>
          <h1>Operations settings</h1>
          <p>The rules and places that keep our network fair.</p>
        </div>
      </div>
      {error && (
        <div className="operations-error" role="alert">
          {error}
          <button type="button" onClick={() => setVersion(version + 1)}>
            Try again
          </button>
        </div>
      )}
      <form onSubmit={saveSettings} className="workspace-panel">
        <div className="panel-heading">
          <h2>Fairness & inspections</h2>
        </div>
        <fieldset disabled={!loaded || busy} className="panel-body space-y-5 disabled:opacity-50">
          <label className="block text-sm">
            Maximum daily loads per vehicle
            <Input
              type="number"
              min={1}
              max={100}
              required
              value={cap}
              onChange={(e) => setCap(Number(e.target.value))}
              className="mt-2 max-w-32"
            />
            <span className="block text-xs text-muted-foreground mt-2">
              Applied across the vehicle’s pickup points for the SAST day.
            </span>
          </label>
          <div className="flex items-center justify-between gap-4">
            <div>
              <label htmlFor="inspection-toggle" className="text-sm">
                Vehicle inspection forms
              </label>
              <p className="text-xs text-muted-foreground mt-1">
                Other patrol incident reports remain available.
              </p>
            </div>
            <Switch id="inspection-toggle" checked={inspections} onCheckedChange={setInspections} />
          </div>
          <Button type="submit">{busy ? "Saving…" : "Save operations settings"}</Button>
        </fieldset>
      </form>
      <section className="workspace-panel">
        <div className="panel-heading">
          <div>
            <h2>Operational routes & pickup ranks</h2>
            <p>Timetable/service numbers are not automatically operational route codes.</p>
          </div>
        </div>
        <div className="panel-body">
          <form
            onSubmit={addLocation}
            className="grid sm:grid-cols-[110px_1fr_100px_auto] gap-3 items-end"
          >
            <label className="text-xs">
              Type
              <select
                className="w-full border border-input rounded-md h-9 px-2 mt-2 bg-card"
                value={kind}
                onChange={(e) => setKind(e.target.value as "route" | "rank")}
              >
                <option value="route">Route</option>
                <option value="rank">Rank</option>
              </select>
            </label>
            <label className="text-xs">
              Name
              <Input
                required
                minLength={2}
                maxLength={kind === "route" ? 160 : 120}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-2"
                placeholder="e.g. Kuwait → Cape Town"
              />
            </label>
            <label className="text-xs">
              Code
              <Input
                required
                maxLength={kind === "route" ? 40 : 20}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="mt-2"
                placeholder="KWT-CT"
              />
            </label>
            <Button type="submit" disabled={!branchId || busy || !loaded}>
              Add {kind}
            </Button>
          </form>
          <div className="grid sm:grid-cols-2 gap-6 mt-7">
            {[
              { title: "Routes", rows: routes },
              { title: "Ranks", rows: ranks },
            ].map((list) => (
              <div key={list.title}>
                <h3 className="text-sm font-semibold mb-3">{list.title}</h3>
                {list.rows.map((row) => (
                  <div key={row.id} className="border-b border-border py-3">
                    <p className="text-xs font-medium">
                      {row.name}
                      <span className="ml-2 text-muted-foreground">{row.code}</span>
                    </p>
                    <p className="font-mono text-[9px] text-muted-foreground mt-1 break-all">
                      {row.id}
                    </p>
                  </div>
                ))}
                {list.rows.length === 0 && (
                  <p className="text-xs text-muted-foreground">
                    {loaded ? "No records yet." : "Loading…"}
                  </p>
                )}
              </div>
            ))}
          </div>
          <p className="workspace-footnote">
            Route UUIDs above can be used by the five-login setup command. Assign marshals to routes
            in Team & roles. Office coordinates must be real, verified locations.
          </p>
        </div>
      </section>
    </div>
  );
}
