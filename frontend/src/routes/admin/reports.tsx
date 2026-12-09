import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Download, FileBarChart } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCodetaDb } from "@/lib/supabase.adapter";
import { OwnerMovementReport } from "@/components/OwnerMovementReport";

export const Route = createFileRoute("/admin/reports")({
  component: MonthlyOwnerReport,
});

type OwnerReportRow = {
  id: string;
  full_name: string;
  surname: string;
  email: string;
  contact: string;
  status: "pending" | "approved" | "suspended";
  owner_code: string | null;
  branch_id: string;
  created_at: string;
  vehicle_count: number;
};

function currentMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function monthBounds(month: string) {
  const [year, monthNumber] = month.split("-").map(Number);
  const start = new Date(Date.UTC(year, monthNumber - 1, 1) - 2 * 60 * 60 * 1000);
  const end = new Date(Date.UTC(year, monthNumber, 1) - 2 * 60 * 60 * 1000);
  return { start: start.toISOString(), end: end.toISOString() };
}

function csvCell(value: string | number) {
  return `"${String(value)
    .replace(/^\s*[=+@-]/, "'$&")
    .replaceAll('"', '""')}"`;
}

function MonthlyOwnerReport() {
  const codetaDb = useCodetaDb();
  const [month, setMonth] = useState(currentMonth);
  const [rows, setRows] = useState<OwnerReportRow[]>([]);
  const [branches, setBranches] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      const { start, end } = monthBounds(month);
      const [{ data: owners, error: ownersError }, { data: branchRows, error: branchError }] =
        await Promise.all([
          codetaDb
            .from("owners")
            .select("id,full_name,surname,email,contact,status,owner_code,branch_id,created_at")
            .gte("created_at", start)
            .lt("created_at", end)
            .order("created_at", { ascending: false }),
          codetaDb.from("branches").select("id,name"),
        ]);
      if (!active) return;
      if (ownersError || branchError) {
        setLoading(false);
        toast.error(
          `Could not load the monthly report: ${ownersError?.message ?? branchError?.message}`,
        );
        return;
      }

      const ownerRows = owners ?? [];
      const ownerIds = ownerRows.map((owner) => owner.id);
      let vehicleCounts = new Map<string, number>();
      if (ownerIds.length) {
        const { data: vehicles, error } = await codetaDb
          .from("vehicles")
          .select("owner_id")
          .in("owner_id", ownerIds);
        if (!active) return;
        if (error) {
          setLoading(false);
          toast.error(`Could not load owner vehicles: ${error.message}`);
          return;
        }
        vehicleCounts = (vehicles ?? []).reduce((counts, vehicle) => {
          counts.set(vehicle.owner_id, (counts.get(vehicle.owner_id) ?? 0) + 1);
          return counts;
        }, new Map<string, number>());
      }

      setBranches(Object.fromEntries((branchRows ?? []).map((branch) => [branch.id, branch.name])));
      setRows(
        ownerRows.map((owner) => ({
          ...owner,
          vehicle_count: vehicleCounts.get(owner.id) ?? 0,
        })) as OwnerReportRow[],
      );
      setLoading(false);
    }
    void load();
    return () => {
      active = false;
    };
  }, [codetaDb, month]);

  const counts = {
    total: rows.length,
    pending: rows.filter((owner) => owner.status === "pending").length,
    approved: rows.filter((owner) => owner.status === "approved").length,
    suspended: rows.filter((owner) => owner.status === "suspended").length,
    vehicles: rows.reduce((total, owner) => total + owner.vehicle_count, 0),
  };

  function downloadCsv() {
    const header = [
      "Month",
      "Branch",
      "Owner",
      "Email",
      "Contact",
      "Owner code",
      "Status",
      "Vehicles",
      "Registered",
    ];
    const content = [
      header,
      ...rows.map((owner) => [
        month,
        branches[owner.branch_id] ?? "Unknown",
        `${owner.full_name} ${owner.surname}`.trim(),
        owner.email,
        owner.contact,
        owner.owner_code ?? "",
        owner.status,
        owner.vehicle_count,
        new Date(owner.created_at).toISOString(),
      ]),
    ]
      .map((line) => line.map(csvCell).join(","))
      .join("\r\n");
    const url = URL.createObjectURL(new Blob([content], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `codeta-owner-report-${month}.csv`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  return (
    <div className="space-y-5">
      <OwnerMovementReport />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <FileBarChart className="h-5 w-5 text-primary" />
            <h1 className="text-2xl font-bold">Monthly owner report</h1>
          </div>
          <p className="text-sm text-muted-foreground">
            Owner applications submitted during the selected SAST month.
          </p>
        </div>
        <div className="flex items-end gap-2">
          <label className="text-sm">
            Month
            <Input
              type="month"
              value={month}
              onChange={(event) => {
                if (/^\d{4}-\d{2}$/.test(event.target.value)) setMonth(event.target.value);
              }}
            />
          </label>
          <Button
            type="button"
            variant="secondary"
            onClick={downloadCsv}
            disabled={loading || rows.length === 0}
          >
            <Download className="mr-2 h-4 w-4" />
            Export CSV
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {[
          ["Applications", counts.total],
          ["Pending", counts.pending],
          ["Approved", counts.approved],
          ["Suspended", counts.suspended],
          ["Vehicles", counts.vehicles],
        ].map(([label, count]) => (
          <div key={label} className="rounded-xl border border-border bg-card p-3">
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className="mt-1 text-2xl font-bold">{count}</p>
          </div>
        ))}
      </div>

      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead>
            <tr className="border-b border-border text-muted-foreground">
              <th className="p-3">Owner</th>
              <th className="p-3">Branch</th>
              <th className="p-3">Contact</th>
              <th className="p-3">Code</th>
              <th className="p-3">Vehicles</th>
              <th className="p-3">Status</th>
              <th className="p-3">Registered</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((owner) => (
              <tr key={owner.id} className="border-b border-border last:border-0">
                <td className="p-3">
                  <p className="font-medium">
                    {owner.full_name} {owner.surname}
                  </p>
                  <p className="text-xs text-muted-foreground">{owner.email}</p>
                </td>
                <td className="p-3">{branches[owner.branch_id] ?? "—"}</td>
                <td className="p-3">{owner.contact}</td>
                <td className="p-3 font-mono">{owner.owner_code ?? "—"}</td>
                <td className="p-3">{owner.vehicle_count}</td>
                <td className="p-3 capitalize">{owner.status}</td>
                <td className="p-3">{new Date(owner.created_at).toLocaleDateString()}</td>
              </tr>
            ))}
            {!loading && rows.length === 0 && (
              <tr>
                <td className="p-6 text-center text-muted-foreground" colSpan={7}>
                  No owner applications for this month.
                </td>
              </tr>
            )}
            {loading && (
              <tr>
                <td className="p-6 text-center text-muted-foreground" colSpan={7}>
                  Loading report…
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
