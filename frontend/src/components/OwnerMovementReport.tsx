import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { monthlyMovement } from "@/lib/operations.functions";
import { useCodetaDb } from "@/lib/supabase.adapter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Download, Printer, RefreshCw } from "lucide-react";

type Report = Awaited<ReturnType<typeof monthlyMovement>>;
const previousMonth = () => {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 0)).toISOString().slice(0, 7);
};
export function OwnerMovementReport() {
  const db = useCodetaDb();
  const fetchReport = useServerFn(monthlyMovement);
  const [owners, setOwners] = useState<{ id: string; full_name: string; surname: string }[]>([]);
  const [ownerId, setOwnerId] = useState("");
  const [month, setMonth] = useState(previousMonth);
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    db.from("owners")
      .select("id,full_name,surname")
      .order("full_name")
      .then((result) => {
        if (!active) return;
        if (result.error) {
          setError("Owner list is unavailable. Check your database connection.");
          return;
        }
        setOwners(result.data ?? []);
      });
    return () => {
      active = false;
    };
  }, [db, retry]);
  useEffect(() => {
    setReport(null);
    if (!ownerId || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return;
    let active = true;
    setBusy(true);
    setError(null);
    fetchReport({ data: { ownerId, month } })
      .then((result) => {
        if (active) setReport(result);
      })
      .catch(() => {
        if (active)
          setError("The owner report could not be loaded. Check your connection and try again.");
      })
      .finally(() => {
        if (active) setBusy(false);
      });
    return () => {
      active = false;
    };
  }, [ownerId, month, fetchReport, retry]);
  function exportCsv() {
    if (!report) return;
    const rows: (string | number)[][] = [
      ["Month", report.month, "Owner", report.owner.name, "Owner code", report.owner.code],
      ["Vehicle", "Route", "Total loads", "To town", "To township"],
      ...report.vehicles.map((v) => [v.plate, v.route, v.loads, v.outbound, v.inbound]),
      [],
      ["Vehicle", "Rank", "Route", "Loads"],
      ...report.ranks.map((r) => [r.plate, r.rank, r.route, r.loads]),
      [],
      ["Vehicle", "Issue", "Description", "Severity", "Status", "Recorded"],
      ...report.issues.map((i) => [i.plate, i.type, i.description, i.severity, i.status, i.at]),
    ];
    const safe = (value: string | number) =>
      `"${String(value)
        .replace(/^\s*[=+@-]/, "'$&")
        .replaceAll('"', '""')}"`;
    const url = URL.createObjectURL(
      new Blob(["\uFEFF" + rows.map((row) => row.map(safe).join(",")).join("\r\n")], {
        type: "text/csv;charset=utf-8",
      }),
    );
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `kuwait-owner-${ownerId}-${report.month}.csv`;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <section className="workspace-panel owner-movement-report">
      <div className="panel-heading">
        <div>
          <h2>Monthly owner movement report</h2>
          <p>Vehicle loads, rank breakdowns and patrol issues for a SAST calendar month.</p>
        </div>
      </div>
      <div className="panel-body">
        <div className="flex flex-wrap items-end gap-3 print:hidden">
          <label className="text-xs flex-1 min-w-48">
            Owner
            <select
              className="mt-2 h-10 w-full border border-input rounded-md bg-card px-3"
              value={ownerId}
              onChange={(e) => setOwnerId(e.target.value)}
            >
              <option value="">Choose an owner</option>
              {owners.map((owner) => (
                <option key={owner.id} value={owner.id}>
                  {owner.full_name} {owner.surname}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs">
            Reporting month
            <Input
              className="mt-2 h-10"
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
            />
          </label>
          <Button
            variant="outline"
            type="button"
            disabled={busy}
            onClick={() => setRetry(retry + 1)}
            aria-label="Reload owner report"
          >
            <RefreshCw size={14} />
          </Button>
          <Button type="button" variant="secondary" disabled={!report || busy} onClick={exportCsv}>
            <Download size={14} /> CSV
          </Button>
          <Button
            type="button"
            variant="secondary"
            disabled={!report || busy}
            onClick={() => window.print()}
          >
            <Printer size={14} /> Print / PDF
          </Button>
        </div>
        {error && (
          <p role="alert" className="text-xs text-destructive mt-4">
            {error}
          </p>
        )}
        {busy && <p className="workspace-empty">Preparing your owner’s monthly movement report…</p>}
        {report && (
          <div className="owner-report-print mt-6 space-y-5">
            <div>
              <h3 className="font-semibold">
                {report.owner.name} · {report.month}
              </h3>
              <p className="text-xs text-muted-foreground mt-1">
                {report.owner.branch} · Owner {report.owner.code}
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="workspace-table">
                <thead>
                  <tr>
                    <th>Vehicle</th>
                    <th>Assigned route</th>
                    <th>To town</th>
                    <th>Return</th>
                    <th>Loads</th>
                  </tr>
                </thead>
                <tbody>
                  {report.vehicles.map((v) => (
                    <tr key={v.plate}>
                      <td>{v.plate}</td>
                      <td>{v.route}</td>
                      <td>{v.outbound}</td>
                      <td>{v.inbound}</td>
                      <td>{v.loads}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-sm font-semibold">
              {report.vehicles.reduce((n, v) => n + v.loads, 0)} total loads ·{" "}
              {report.vehicles.length} vehicles
            </p>
            <h3 className="text-xs font-semibold">Loads by pickup rank</h3>
            {report.ranks.length ? (
              <div className="overflow-x-auto">
                <table className="workspace-table">
                  <thead>
                    <tr>
                      <th>Vehicle</th>
                      <th>Rank</th>
                      <th>Route</th>
                      <th>Loads</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.ranks.map((r, i) => (
                      <tr key={i}>
                        <td>{r.plate}</td>
                        <td>{r.rank}</td>
                        <td>{r.route}</td>
                        <td>{r.loads}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">No loads in this reporting month.</p>
            )}
            <h3 className="text-xs font-semibold">Patrol issues & discipline notes</h3>
            {report.issues.map((issue) => (
              <div key={issue.id} className="border-b border-border pb-3">
                <p className="text-xs font-medium">
                  {issue.plate} · {issue.type.replaceAll("_", " ")} · {issue.severity} ·{" "}
                  {issue.status}
                </p>
                <p className="text-xs text-muted-foreground mt-1">{issue.description}</p>
              </div>
            ))}
            {report.issues.length === 0 && (
              <p className="text-xs text-muted-foreground">
                No patrol issues for these vehicles in the selected month.
              </p>
            )}
            <p className="text-[10px] text-muted-foreground">
              Generated on demand. Reports are not automatically emailed. Vehicle ownership is based
              on the current vehicle register.
            </p>
          </div>
        )}
        {!report && !busy && !error && (
          <p className="workspace-empty">
            Choose an owner to generate a report. No report is sent automatically.
          </p>
        )}
      </div>
    </section>
  );
}
