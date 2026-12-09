import { createFileRoute, Navigate } from "@tanstack/react-router";
import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { subheadHeartbeat, subheadLogout, getSubheadMapData } from "@/lib/subhead.functions";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { ArrowUpRight, LogOut, MapPin, RefreshCw, Truck } from "lucide-react";
import { useCodetaDb } from "@/lib/supabase.adapter";
import { CodetaBrand } from "@/components/CodetaBrand";
import { MovementLegend, MovementPulse } from "@/components/MovementVisuals";
import { MOVEMENT, movementStatus } from "@/lib/movement";

const RouteOfficeMap = lazy(() => import("@/components/RouteOfficeMap"));

const STORAGE_KEY = "codeta.subhead.session";

type Stored = { device_token: string; office_id: string };

export const Route = createFileRoute("/subhead")({
  head: () => ({ meta: [{ title: "Subhead Office — CODETA" }] }),
  component: SubheadPage,
});

function loadStored(): Stored | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const stored: unknown = JSON.parse(raw);
    if (
      typeof stored === "object" &&
      stored !== null &&
      "device_token" in stored &&
      "office_id" in stored &&
      typeof stored.device_token === "string" &&
      typeof stored.office_id === "string"
    ) {
      return stored as Stored;
    }
    localStorage.removeItem(STORAGE_KEY);
    return null;
  } catch {
    localStorage.removeItem(STORAGE_KEY);
    return null;
  }
}

function SubheadPage() {
  const [stored, setStored] = useState<Stored | null>(null);
  const [bootChecked, setBootChecked] = useState(false);
  const [bootError, setBootError] = useState<string | null>(null);
  const heartbeat = useServerFn(subheadHeartbeat);

  useEffect(() => {
    const s = loadStored();
    if (!s) {
      setBootChecked(true);
      return;
    }
    heartbeat({ data: { device_token: s.device_token } })
      .then((r) => {
        if (r.ok) setStored(s);
        else localStorage.removeItem(STORAGE_KEY);
        setBootChecked(true);
      })
      .catch((error: unknown) => {
        setBootError(
          error instanceof Error ? error.message : "Could not verify the saved session.",
        );
        setBootChecked(true);
      });
  }, [heartbeat]);

  if (bootError) {
    return (
      <div className="min-h-screen grid place-items-center p-6 text-center text-destructive">
        {bootError}
      </div>
    );
  }
  if (!bootChecked) {
    return (
      <div className="min-h-screen grid place-items-center text-muted-foreground">Loading…</div>
    );
  }

  if (!stored) {
    return <Navigate to="/login" />;
  }

  return (
    <SubheadDashboard
      stored={stored}
      onLogout={() => {
        localStorage.removeItem(STORAGE_KEY);
        setStored(null);
      }}
    />
  );
}

type OfficeRow = {
  id: string;
  name: string;
  town: string | null;
  lat: number;
  lng: number;
  route_id: string;
  branch_id: string;
  today_count: number;
  last_at: string | null;
  last_plate: string | null;
  overloads: number;
};

function ClockDisplay() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  return (
    <div className="text-right">
      <div className="font-mono text-sm font-semibold tabular-nums">
        {now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
      </div>
      <div className="text-[10px] text-muted-foreground">
        {now.toLocaleDateString([], { weekday: "short", day: "2-digit", month: "short" })}
      </div>
    </div>
  );
}

function SubheadDashboard({ stored, onLogout }: { stored: Stored; onLogout: () => void }) {
  const codetaDb = useCodetaDb();
  const [data, setData] = useState<{ offices: OfficeRow[]; my_office_id: string } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [statusTime, setStatusTime] = useState(() => Date.now());
  const [focusedOfficeId, setFocusedOfficeId] = useState<string | null>(null);
  const fetchMap = useServerFn(getSubheadMapData);
  const heartbeat = useServerFn(subheadHeartbeat);
  const logout = useServerFn(subheadLogout);
  const refresh = useMemo(
    () => async () => {
      try {
        const r = await fetchMap({ data: { device_token: stored.device_token } });
        if (!r.ok) {
          setErr(r.reason);
          return;
        }
        setData({ offices: r.offices, my_office_id: r.my_office_id });
        setErr(null);
      } catch (e: unknown) {
        setErr(e instanceof Error ? e.message : "Failed to load");
      }
    },
    [fetchMap, stored.device_token],
  );

  useEffect(() => {
    refresh();
    const dataTimer = window.setInterval(refresh, 15000);
    const hbTimer = window.setInterval(() => {
      heartbeat({ data: { device_token: stored.device_token } }).catch((error: unknown) => {
        setErr(error instanceof Error ? error.message : "Session heartbeat failed.");
      });
    }, 60000);
    const statusTimer = window.setInterval(() => setStatusTime(Date.now()), 60000);
    const ch = codetaDb
      .channel("subhead-loads")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "loads" }, () =>
        refresh(),
      )
      .subscribe();
    return () => {
      clearInterval(dataTimer);
      clearInterval(hbTimer);
      clearInterval(statusTimer);
      codetaDb.removeChannel(ch);
    };
  }, [refresh, heartbeat, stored.device_token, codetaDb]);

  if (err) {
    return (
      <div className="min-h-screen grid place-items-center p-6 text-center">
        <div>
          <p className="text-destructive font-medium">{err}</p>
          <Button
            className="mt-4"
            onClick={async () => {
              await logout({ data: { device_token: stored.device_token } }).catch(() => {
                toast.error("Could not end the session on the server.");
              });
              onLogout();
            }}
          >
            Back to login
          </Button>
        </div>
      </div>
    );
  }

  const offices = data?.offices ?? [];
  const me = offices.find((o) => o.id === data?.my_office_id);
  const counts = offices.reduce(
    (acc, office) => {
      acc[movementStatus(office.last_at, statusTime)]++;
      return acc;
    },
    { green: 0, orange: 0, red: 0 },
  );

  return (
    <div className="workspace">
      <header className="workspace-header">
        <CodetaBrand detail="Route office" />
        <div className="workspace-header-right">
          <ClockDisplay />
          <Button
            size="sm"
            variant="ghost"
            onClick={async () => {
              await logout({ data: { device_token: stored.device_token } }).catch(() => {
                toast.error("Could not end the session on the server.");
              });
              onLogout();
            }}
          >
            <LogOut className="h-4 w-4 mr-1" />
            Sign out
          </Button>
        </div>
      </header>

      <main className="route-office-content">
        <div className="page-heading">
          <div>
            <p className="page-eyebrow">YOUR ROUTE, IN FOCUS</p>
            <h1>{me?.name ?? "Route office"}</h1>
            <p>
              {me?.town ? `${me.town} · ` : ""}Understand the movement. Keep your community
              connected.
            </p>
          </div>
          <button className="workspace-signout" type="button" onClick={() => void refresh()}>
            <RefreshCw size={13} /> Refresh movement
          </button>
        </div>
        <div className="route-summary">
          <div className="metric-card featured">
            <div className="metric-label">
              Your route today <Truck size={15} />
            </div>
            <div className="metric-number">{data ? (me?.today_count ?? 0) : "—"}</div>
            <div className="metric-note">Recorded loads · today, SAST</div>
          </div>
          {(["green", "orange", "red"] as const).map((status) => (
            <div className="metric-card" key={status}>
              <div className="route-summary-status">
                <MovementPulse status={status} />
                <div>
                  <div className="metric-number">{data ? counts[status] : "—"}</div>
                </div>
              </div>
              <div className="metric-label">{MOVEMENT[status].label}</div>
              <div className="metric-note mt-2">{MOVEMENT[status].description}</div>
            </div>
          ))}
        </div>
        <div className="route-map-layout">
          <section className="workspace-panel">
            <div className="panel-heading">
              <div>
                <h2>
                  <MapPin size={14} /> The movement map
                </h2>
                <p>Your branch’s route offices. Select a point for more detail.</p>
              </div>
              <span className="status-tag">{data ? "Updates every 15s" : "Connecting…"}</span>
            </div>
            <div className="route-map mt-5">
              {data ? (
                <Suspense fallback={<p className="workspace-empty">Loading map…</p>}>
                  <RouteOfficeMap
                    offices={offices}
                    activeOfficeId={data.my_office_id}
                    focusedOfficeId={focusedOfficeId}
                    now={statusTime}
                  />
                </Suspense>
              ) : (
                <p className="workspace-empty">Loading your route network…</p>
              )}
            </div>
            <div className="map-panel-footer">
              <MovementLegend />
              <span>Based on last recorded load</span>
            </div>
          </section>
          <section className="workspace-panel">
            <div className="panel-heading">
              <div>
                <h2>Movement at a glance</h2>
                <p>Today’s route loads, by office</p>
              </div>
              <ArrowUpRight size={17} className="text-muted-foreground" />
            </div>
            <div className="panel-body">
              <div className="rank-activity-list">
                {offices.map((office) => {
                  const status = movementStatus(office.last_at, statusTime);
                  return (
                    <div className="rank-activity-row" key={office.id}>
                      <MovementPulse status={status} small />
                      <div className="rank-activity-main">
                        <div className="rank-activity-top">
                          <span>{office.name}</span>
                          <strong>{office.today_count}</strong>
                        </div>
                        <div className={`activity-track movement-${status}`}>
                          <span
                            style={{
                              width: `${(office.today_count / Math.max(1, ...offices.map((item) => item.today_count))) * 100}%`,
                            }}
                          />
                        </div>
                        <p className="activity-subtext">
                          {MOVEMENT[status].label}
                          {office.id === me?.id ? " · Your office" : ""}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
              {offices.length === 0 && (
                <p className="workspace-empty">
                  {data
                    ? "No offices are assigned to this branch yet."
                    : "Loading office activity…"}
                </p>
              )}
              <p className="workspace-footnote">
                Green: a load in the last 15 minutes. Amber: 15–60 minutes. Red: no load in the last
                hour. Offices sharing a route show the same route total.
              </p>
            </div>
          </section>
        </div>
        <div className="page-heading mt-8 mb-0">
          <div>
            <h2 className="text-sm font-semibold">Your connected offices</h2>
            <p>A closer look at each office. Select a card to locate it on the map.</p>
          </div>
        </div>
        <div className="office-cards">
          {offices.map((office) => {
            const status = movementStatus(office.last_at, statusTime);
            return (
              <button
                type="button"
                key={office.id}
                className={`office-card text-left ${office.id === me?.id ? "current" : ""}`}
                onClick={() => setFocusedOfficeId(office.id)}
                aria-label={`Locate ${office.name} on map`}
              >
                <div className="office-card-top">
                  <MovementPulse status={status} />
                  <span>{office.id === me?.id ? "YOUR OFFICE" : "ROUTE OFFICE"}</span>
                </div>
                <h3>{office.name}</h3>
                <p>{office.town ?? "Branch network"}</p>
                <div className="office-card-metric">
                  {office.today_count}
                  <span>route loads today</span>
                </div>
                <div
                  className={`activity-subtext movement-${status}`}
                  style={{ color: "var(--movement-color)" }}
                >
                  {MOVEMENT[status].label}
                </div>
                <div className="office-card-footer">
                  <span>
                    {office.last_at
                      ? `Last load ${new Date(office.last_at).toLocaleTimeString("en-ZA", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Johannesburg" })}`
                      : "No loads today"}
                  </span>
                  <span>{office.overloads} overloads</span>
                </div>
              </button>
            );
          })}
        </div>
        <p className="workspace-footnote">
          Movement colours indicate recent activity, not passenger demand or taxi availability. All
          times are South African Standard Time.
        </p>
      </main>
    </div>
  );
}
