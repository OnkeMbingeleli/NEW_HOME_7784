import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState, type CSSProperties } from "react";
import { useCodetaDb } from "@/lib/supabase.adapter";
import { startOfSastDay } from "@/lib/time";
import {
  Activity,
  ArrowDownLeft,
  ArrowUpRight,
  AlertTriangle,
  MapPin,
  RefreshCw,
  Siren,
  Truck,
} from "lucide-react";
import { MovementLegend, MovementPulse } from "@/components/MovementVisuals";
import { MOVEMENT, movementStatus } from "@/lib/movement";

export const Route = createFileRoute("/admin/")({ component: AdminDashboard });

type Load = {
  id: string;
  number_plate: string;
  rank_id: string;
  route_id: string;
  direction: "outbound" | "inbound";
  recorded_at: string;
  overload: boolean;
};
type Incident = {
  id: string;
  kind: "route" | "emergency" | "vehicle" | "assistance";
  title: string;
  detail: string;
  created_at: string;
};
const time = (value: string) =>
  new Date(value).toLocaleTimeString("en-ZA", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Africa/Johannesburg",
  });

function AdminDashboard() {
  const codetaDb = useCodetaDb();
  const [loads, setLoads] = useState<Load[]>([]);
  const [ranks, setRanks] = useState<Record<string, string>>({});
  const [routes, setRoutes] = useState<Record<string, string>>({});
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [fetching, setFetching] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [allRanks, setAllRanks] = useState(false);

  const refresh = useCallback(async () => {
    setFetching(true);
    try {
      const start = startOfSastDay().toISOString();
      const [
        loadResult,
        alertResult,
        emergencyResult,
        vehicleResult,
        assistanceResult,
        rankResult,
        routeResult,
      ] = await Promise.all([
        codetaDb
          .from("loads")
          .select("id,number_plate,rank_id,route_id,direction,recorded_at,overload")
          .gte("recorded_at", start)
          .order("recorded_at", { ascending: false })
          .limit(500),
        codetaDb
          .from("route_alerts")
          .select("id,number_plate,description,created_at")
          .gte("created_at", start)
          .order("created_at", { ascending: false })
          .limit(20),
        codetaDb
          .from("emergency_reports")
          .select("id,category,detail,created_at")
          .gte("created_at", start)
          .order("created_at", { ascending: false })
          .limit(20),
        codetaDb
          .from("vehicle_reports")
          .select("id,number_plate,category,detail,created_at")
          .gte("created_at", start)
          .order("created_at", { ascending: false })
          .limit(20),
        codetaDb
          .from("assistance_requests")
          .select("id,category,detail,created_at")
          .gte("created_at", start)
          .order("created_at", { ascending: false })
          .limit(20),
        codetaDb.from("ranks").select("id,name"),
        codetaDb.from("routes").select("id,name"),
      ]);
      const failed = [
        loadResult,
        alertResult,
        emergencyResult,
        vehicleResult,
        assistanceResult,
        rankResult,
        routeResult,
      ].find((result) => result.error)?.error;
      if (failed) throw new Error(failed.message);
      setLoads((loadResult.data ?? []) as Load[]);
      setRanks(Object.fromEntries((rankResult.data ?? []).map((rank) => [rank.id, rank.name])));
      setRoutes(
        Object.fromEntries((routeResult.data ?? []).map((route) => [route.id, route.name])),
      );
      setIncidents(
        [
          ...(alertResult.data ?? []).map((item) => ({
            id: item.id,
            kind: "route" as const,
            title: `Wrong-route attempt · ${item.number_plate}`,
            detail: item.description,
            created_at: item.created_at,
          })),
          ...(emergencyResult.data ?? []).map((item) => ({
            id: item.id,
            kind: "emergency" as const,
            title: item.category.replaceAll("_", " "),
            detail: item.detail,
            created_at: item.created_at,
          })),
          ...(vehicleResult.data ?? []).map((item) => ({
            id: item.id,
            kind: "vehicle" as const,
            title: `Vehicle report · ${item.number_plate}`,
            detail: item.detail,
            created_at: item.created_at,
          })),
          ...(assistanceResult.data ?? []).map((item) => ({
            id: item.id,
            kind: "assistance" as const,
            title: `Assistance · ${item.category.replaceAll("_", " ")}`,
            detail: item.detail,
            created_at: item.created_at,
          })),
        ].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()),
      );
      setUpdatedAt(new Date());
      setNow(Date.now());
      setLoaded(true);
      setError(null);
    } catch {
      setError(
        "We couldn’t update the network. Check your connection and try again. Any previous figures are retained.",
      );
    } finally {
      setFetching(false);
    }
  }, [codetaDb]);

  useEffect(() => {
    void refresh();
    const interval = window.setInterval(() => {
      setNow(Date.now());
      void refresh();
    }, 30_000);
    return () => {
      clearInterval(interval);
    };
  }, [refresh]);

  const outbound = loads.filter((load) => load.direction === "outbound").length;
  const inbound = loads.length - outbound;
  const activeRanks = Object.keys(ranks).filter(
    (id) =>
      movementStatus(loads.find((load) => load.rank_id === id)?.recorded_at ?? null, now) ===
      "green",
  ).length;
  const hourly = useMemo(
    () =>
      Array.from({ length: 6 }, (_, index) => {
        const items = loads.filter(
          (load) => Math.floor(((new Date(load.recorded_at).getUTCHours() + 2) % 24) / 4) === index,
        );
        return {
          hour: `${String(index * 4).padStart(2, "0")}:00`,
          outbound: items.filter((load) => load.direction === "outbound").length,
          inbound: items.filter((load) => load.direction === "inbound").length,
        };
      }),
    [loads],
  );
  const chartMax = Math.max(3, ...hourly.flatMap((item) => [item.outbound, item.inbound]));
  const outPercent = loads.length ? Math.round((outbound / loads.length) * 100) : 0;
  const difference = Math.abs(outbound - inbound);
  const flowLabel = !loads.length
    ? "Waiting for movement"
    : difference / loads.length <= 0.2
      ? "Directions are balanced"
      : outbound > inbound
        ? "More taxis heading to town"
        : "More taxis heading to township";
  const rankItems = Object.entries(ranks)
    .map(([id, name]) => ({
      id,
      name,
      count: loads.filter((load) => load.rank_id === id).length,
      last: loads.find((load) => load.rank_id === id)?.recorded_at ?? null,
    }))
    .sort((a, b) => b.count - a.count);
  const routeItems = Object.entries(routes)
    .map(([id, name]) => ({
      id,
      name,
      count: loads.filter((load) => load.route_id === id).length,
      last: loads.find((load) => load.route_id === id)?.recorded_at ?? null,
    }))
    .sort((a, b) => b.count - a.count);
  const display = (value: number) => (loaded ? value.toLocaleString() : "—");

  return (
    <div>
      <div className="page-heading">
        <div>
          <p className="page-eyebrow">THE NETWORK, TOGETHER</p>
          <h1>Today’s movement</h1>
          <p>A clear view of our ranks, our routes, and the journeys between.</p>
        </div>
        <div className="page-heading-actions">
          <div className="page-date">
            {updatedAt
              ? updatedAt.toLocaleDateString("en-ZA", {
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                  timeZone: "Africa/Johannesburg",
                })
              : "Today · South Africa"}
            <span className="block text-[9px] mt-1">
              {updatedAt
                ? `Updated ${time(updatedAt.toISOString())} SAST`
                : "Waiting for network data"}
            </span>
          </div>
          <button
            type="button"
            className="p-2 rounded-md border border-border bg-card text-muted-foreground disabled:opacity-50"
            aria-label="Refresh operations"
            disabled={fetching}
            onClick={() => void refresh()}
          >
            <RefreshCw size={14} className={fetching ? "animate-spin" : ""} />
          </button>
        </div>
      </div>
      {error && (
        <div className="operations-error" role="alert">
          <AlertTriangle size={15} />
          <span>{error}</span>
          <button type="button" onClick={() => void refresh()} disabled={fetching}>
            Try again
          </button>
        </div>
      )}
      <div className="metric-grid">
        <div className="metric-card featured">
          <div className="metric-label">
            Recorded loads today <Truck size={15} />
          </div>
          <div className="metric-number">{display(loads.length)}</div>
          <div className="metric-note">Every departure, accounted for.</div>
        </div>
        <div className="metric-card">
          <div className="metric-label">
            Ranks moving well <MapPin size={15} />
          </div>
          <div className="metric-number">
            {display(activeRanks)}
            <span className="text-sm text-muted-foreground font-normal">
              {" "}
              / {loaded ? Object.keys(ranks).length : "—"}
            </span>
          </div>
          <div className="metric-note">A load in the last 15 minutes</div>
        </div>
        <div className="metric-card">
          <div className="metric-label">
            Vehicles on the move <Activity size={15} />
          </div>
          <div className="metric-number">
            {display(new Set(loads.map((load) => load.number_plate)).size)}
          </div>
          <div className="metric-note">Distinct number plates recorded today</div>
        </div>
        <div className="metric-card">
          <div className="metric-label">
            Reported incidents <AlertTriangle size={15} />
          </div>
          <div className="metric-number">{display(incidents.length)}</div>
          <div className="metric-note">
            {loaded
              ? `${incidents.filter((item) => item.kind === "emergency").length} emergency · ${incidents.filter((item) => item.kind === "route").length} wrong-route`
              : "Awaiting today’s reports"}
          </div>
        </div>
      </div>
      <div className="dashboard-columns">
        <section className="workspace-panel">
          <div className="panel-heading">
            <div>
              <h2>The rhythm of the day</h2>
              <p>Recorded loads in four-hour intervals · SAST</p>
            </div>
            <span className="status-tag">
              {error ? "Update delayed" : loaded ? "Today" : "Loading…"}
            </span>
          </div>
          <div className="panel-body">
            <div
              className="operations-chart"
              role="img"
              aria-label={`Recorded loads by four-hour interval: ${hourly.map((item) => `${item.hour}, ${item.outbound} outbound, ${item.inbound} inbound`).join("; ")}`}
            >
              <div className="chart-axis">
                <span>{chartMax}</span>
                <span>{Math.round((chartMax * 2) / 3)}</span>
                <span>{Math.round(chartMax / 3)}</span>
                <span>0</span>
              </div>
              <div className="chart-plot">
                {hourly.map((item) => (
                  <div
                    className="chart-column"
                    key={item.hour}
                    title={`${item.hour}: ${item.outbound} to town, ${item.inbound} to township`}
                  >
                    <div
                      className="chart-bar"
                      style={{ height: `${(item.outbound / chartMax) * 100}%` }}
                    />
                    <div
                      className="chart-bar inbound"
                      style={{ height: `${(item.inbound / chartMax) * 100}%` }}
                    />
                    <span>{item.hour}</span>
                  </div>
                ))}
              </div>
              {!loads.length && (
                <span className="absolute inset-0 grid place-items-center text-[10px] text-muted-foreground">
                  {loaded
                    ? "The first load will start the picture."
                    : "Waiting for recorded movement…"}
                </span>
              )}
            </div>
            <div className="chart-key">
              <span>
                <i />
                Township → Town
              </span>
              <span>
                <i className="inbound" />
                Town → Township
              </span>
            </div>
          </div>
        </section>
        <section className="workspace-panel">
          <div className="panel-heading">
            <div>
              <h2>A sense of balance</h2>
              <p>How today’s loads move in each direction</p>
            </div>
            <ArrowUpRight size={16} className="text-muted-foreground" />
          </div>
          <div className="panel-body">
            <div className="flow-balance">
              <div
                className="flow-ring"
                style={
                  {
                    "--balance": `${outPercent}%`,
                    ...(!loads.length ? { background: "var(--secondary)" } : {}),
                  } as CSSProperties
                }
              >
                <span>
                  {loaded && loads.length ? `${outPercent}%` : "—"}
                  <small>towards town</small>
                </span>
              </div>
              <div className="flow-details">
                <p>{loaded ? flowLabel : "Connecting to your network"}</p>
                <span>
                  {!loads.length
                    ? "Direction balance appears as loads are logged."
                    : difference / loads.length <= 0.2
                      ? "Outbound and return loads are within 20% of the total."
                      : "Compare outbound and return activity before making dispatch decisions."}
                </span>
              </div>
            </div>
            <div className="flow-direction">
              <span className="inline-flex items-center gap-2">
                <ArrowUpRight size={13} /> Township → Town
              </span>
              <strong>{display(outbound)}</strong>
            </div>
            <div className="flow-direction">
              <span className="inline-flex items-center gap-2">
                <ArrowDownLeft size={13} /> Town → Township
              </span>
              <strong>{display(inbound)}</strong>
            </div>
          </div>
        </section>
      </div>
      <div className="dashboard-columns equal">
        <section className="workspace-panel">
          <div className="panel-heading">
            <div>
              <h2>At the ranks</h2>
              <p>Recorded loads & recent movement</p>
            </div>
            {rankItems.length > 5 && (
              <button
                type="button"
                className="text-[10px] text-primary"
                onClick={() => setAllRanks(!allRanks)}
              >
                {allRanks ? "Show fewer" : "Show all"}
              </button>
            )}
          </div>
          <div className="panel-body">
            <ActivityList
              items={allRanks ? rankItems : rankItems.slice(0, 5)}
              now={now}
              loaded={loaded}
            />
          </div>
        </section>
        <section className="workspace-panel">
          <div className="panel-heading">
            <div>
              <h2>Along the routes</h2>
              <p>Most active routes by today’s loads</p>
            </div>
            <MapPin size={15} className="text-muted-foreground" />
          </div>
          <div className="panel-body">
            <ActivityList items={routeItems.slice(0, 5)} now={now} loaded={loaded} />
          </div>
        </section>
      </div>
      <div className="mb-6">
        <MovementLegend />
        <p className="workspace-footnote mt-2!">
          Green: last load ≤15 min · Amber: 15–60 min · Red: no load within 60 min. Activity is not
          a measure of passenger demand.
        </p>
      </div>
      <div className="dashboard-columns">
        <section className="workspace-panel">
          <div className="panel-heading mb-5">
            <div>
              <h2>Latest departures & returns</h2>
              <p>The most recent journeys logged by our marshals</p>
            </div>
            <span className="status-tag">{display(loads.length)} loads</span>
          </div>
          <div className="overflow-x-auto">
            <table className="workspace-table">
              <thead>
                <tr>
                  <th>Vehicle</th>
                  <th>Rank</th>
                  <th className="optional-column">Direction</th>
                  <th>Time</th>
                </tr>
              </thead>
              <tbody>
                {loads.slice(0, 7).map((load) => (
                  <tr key={load.id}>
                    <td>
                      <span className="plate-tag">{load.number_plate}</span>
                      {load.overload && (
                        <span className="block text-destructive text-[8px] mt-1">
                          Overload flagged
                        </span>
                      )}
                    </td>
                    <td>
                      {ranks[load.rank_id] ?? "Unassigned"}
                      <span className="block text-muted-foreground text-[8px] mt-1">
                        {routes[load.route_id] ?? "Unassigned route"}
                      </span>
                    </td>
                    <td className="optional-column">
                      <span className="inline-flex gap-1 items-center text-muted-foreground">
                        {load.direction === "outbound" ? (
                          <ArrowUpRight size={12} />
                        ) : (
                          <ArrowDownLeft size={12} />
                        )}
                        {load.direction === "outbound" ? "To town" : "To township"}
                      </span>
                    </td>
                    <td className="text-muted-foreground">{time(load.recorded_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!loads.length && (
            <p className="workspace-empty">
              {loaded ? "No loads recorded yet today." : "Waiting for departure records…"}
            </p>
          )}
        </section>
        <section className="workspace-panel">
          <div className="panel-heading">
            <div>
              <h2>Needs your attention</h2>
              <p>Recent operational reports, newest first</p>
            </div>
            <span className={`status-tag ${incidents.length ? "warning" : ""}`}>
              {display(incidents.length)} reports
            </span>
          </div>
          <div className="panel-body">
            {incidents.slice(0, 5).map((incident) => (
              <div
                key={`${incident.kind}-${incident.id}`}
                className={`incident-item ${incident.kind === "emergency" ? "emergency" : ""}`}
              >
                {incident.kind === "emergency" ? <Siren size={15} /> : <AlertTriangle size={15} />}
                <div>
                  <p>{incident.title}</p>
                  <span>{incident.detail}</span>
                </div>
                <time>{time(incident.created_at)}</time>
              </div>
            ))}
            {!incidents.length && (
              <div className="workspace-empty">
                <ShieldIcon />
                <p className="mt-3">
                  {loaded ? "No incidents reported today." : "Waiting for operational reports…"}
                </p>
                <span className="text-[9px]">
                  {loaded
                    ? "A quieter feed is a good thing."
                    : "Reports will appear here as they arrive."}
                </span>
              </div>
            )}
          </div>
        </section>
      </div>
      <p className="workspace-footnote">
        A view of the latest 500 loads and up to 20 reports per category today. All times SAST.
        Refreshes every 30 seconds.{error ? " Figures may be out of date." : ""}
      </p>
    </div>
  );
}

function ShieldIcon() {
  return <Activity size={24} strokeWidth={1.2} className="mx-auto text-primary/50" />;
}

function ActivityList({
  items,
  now,
  loaded,
}: {
  items: { id: string; name: string; count: number; last: string | null }[];
  now: number;
  loaded: boolean;
}) {
  const max = Math.max(1, ...items.map((item) => item.count));
  if (!items.length)
    return (
      <p className="workspace-empty">
        {loaded ? "No locations configured yet." : "Loading your network…"}
      </p>
    );
  return (
    <div className="rank-activity-list">
      {items.map((item) => {
        const status = movementStatus(item.last, now);
        return (
          <div key={item.id} className="rank-activity-row">
            <MovementPulse status={status} small />
            <div className="rank-activity-main">
              <div className="rank-activity-top">
                <span>{item.name}</span>
                <strong>{item.count}</strong>
              </div>
              <div className={`activity-track movement-${status}`}>
                <span style={{ width: `${(item.count / max) * 100}%` }} />
              </div>
              <p className="activity-subtext">
                {MOVEMENT[status].label} ·{" "}
                {item.last ? `Last load ${time(item.last)}` : "No loads today"}
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
