import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import QRCode from "qrcode";
import { CodetaBrand } from "@/components/CodetaBrand";
import { VehicleScanner } from "@/components/VehicleScanner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/lib/auth-context";
import {
  checkLongDistancePass,
  listLongDistancePasses,
  recordLongDistancePass,
} from "@/lib/transport.functions";
import { toast } from "sonner";
import { parseLongDistancePassQr } from "@/lib/vehicle-qr";

export const Route = createFileRoute("/long-distance")({
  head: () => ({ meta: [{ title: "Long-distance papers — CODETA" }] }),
  component: LongDistancePage,
});

type PassCheck = {
  number_plate: string;
  association_member: boolean;
  has_pass: boolean;
  pass: { paper_number: string; association_member: boolean; sold_at: string } | null;
};
type PassRecord = {
  id: string;
  paper_number: string;
  number_plate: string;
  association_member: boolean;
  active: boolean;
  sold_at: string;
};

function LongDistancePage() {
  const { user, roles, loading, signOut } = useAuth();
  const navigate = useNavigate();
  const recordPass = useServerFn(recordLongDistancePass);
  const listPasses = useServerFn(listLongDistancePasses);
  const checkPass = useServerFn(checkLongDistancePass);
  const [plate, setPlate] = useState("");
  const [paperNumber, setPaperNumber] = useState("");
  const [check, setCheck] = useState<PassCheck | null>(null);
  const [records, setRecords] = useState<PassRecord[]>([]);
  const [busy, setBusy] = useState(false);
  const canSell = roles.some((role) =>
    ["route_office", "management", "super_admin", "master_key"].includes(role),
  );
  const canScan = canSell || roles.includes("scanner") || roles.includes("patroller");

  useEffect(() => {
    if (!loading && !user) void navigate({ to: "/login" });
  }, [loading, user, navigate]);

  const refreshRecords = useCallback(async () => {
    if (!canSell) return;
    try {
      setRecords(await listPasses());
    } catch (reason) {
      toast.error(reason instanceof Error ? reason.message : "Could not load paper records.");
    }
  }, [canSell, listPasses]);
  useEffect(() => {
    void refreshRecords();
  }, [refreshRecords]);

  async function savePass(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      const saved = await recordPass({ data: { paper_number: paperNumber, number_plate: plate } });
      toast.success(
        saved.association_member
          ? "Long-distance paper recorded · CODETA vehicle."
          : "Long-distance paper recorded · non-association vehicle flagged.",
      );
      setPaperNumber("");
      setCheck(null);
      await refreshRecords();
    } catch (reason) {
      toast.error(
        reason instanceof Error ? reason.message : "The passenger paper could not be saved.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function inspect() {
    if (!plate.trim() || busy) return;
    setBusy(true);
    setCheck(null);
    try {
      setCheck(await checkPass({ data: { number_plate: plate } }));
    } catch (reason) {
      toast.error(reason instanceof Error ? reason.message : "Could not verify this paper.");
    } finally {
      setBusy(false);
    }
  }

  async function inspectPaperQr(raw: string) {
    const data = parseLongDistancePassQr(raw);
    setCheck(await checkPass({ data }));
  }

  if (loading) return <div className="min-h-screen grid place-items-center">Loading…</div>;
  if (user && !canScan) {
    return (
      <main className="min-h-screen grid place-items-center p-6 text-center">
        <div>
          <h1 className="text-xl font-bold">Long-distance access required</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Ask head office to assign this workspace.
          </p>
          <Button asChild variant="secondary" className="mt-4">
            <Link to="/">Back home</Link>
          </Button>
        </div>
      </main>
    );
  }

  return (
    <div className="field-workspace min-h-screen bg-background text-foreground">
      <header className="workspace-header">
        <CodetaBrand detail={canSell ? "Long-distance desk" : "Passenger-paper scanner"} />
        <div className="workspace-header-right">
          <span className="workspace-context">{user?.user_metadata.full_name || user?.email}</span>
          <Button
            size="sm"
            variant="ghost"
            onClick={async () => {
              await signOut();
              await navigate({ to: "/" });
            }}
          >
            Sign out
          </Button>
        </div>
      </header>
      <main className="mx-auto max-w-3xl space-y-5 px-4 py-6">
        {canSell && (
          <section className="rounded-xl border border-border bg-card p-4">
            <h1 className="text-xl font-bold">Record passenger paper</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Record each paper sold. CODETA membership is matched against the approved vehicle
              register; other vehicles are flagged as non-association.
            </p>
            <form onSubmit={savePass} className="mt-4 grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="paper-number">Passenger paper number</Label>
                <Input
                  id="paper-number"
                  value={paperNumber}
                  onChange={(event) => setPaperNumber(event.target.value.toUpperCase())}
                  required
                  maxLength={64}
                />
              </div>
              <div>
                <Label htmlFor="long-distance-plate">Vehicle number plate</Label>
                <Input
                  id="long-distance-plate"
                  value={plate}
                  onChange={(event) => {
                    setPlate(event.target.value.toUpperCase());
                    setCheck(null);
                  }}
                  required
                  maxLength={24}
                />
                <VehicleScanner
                  onScan={(scanned) => {
                    setPlate(scanned);
                    setCheck(null);
                  }}
                  disabled={busy}
                />
              </div>
              <Button type="submit" className="sm:col-span-2" disabled={busy}>
                {busy ? "Saving…" : "Record paper sold"}
              </Button>
            </form>
          </section>
        )}

        <section className="rounded-xl border border-border bg-card p-4">
          <h2 className="font-semibold">Scan / check a vehicle</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Check whether the paper is recorded and whether the vehicle is from the association.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Input
              aria-label="Vehicle number plate to check"
              className="min-w-52 flex-1"
              value={plate}
              onChange={(event) => {
                setPlate(event.target.value.toUpperCase());
                setCheck(null);
              }}
              placeholder="Number plate"
            />
            <Button type="button" onClick={inspect} disabled={busy || !plate.trim()}>
              {busy ? "Checking…" : "Check paper"}
            </Button>
          </div>
          <div className="mt-2">
            <VehicleScanner
              onScan={(scanned) => {
                setPlate(scanned);
                setCheck(null);
              }}
              disabled={busy}
            />
          </div>
          <div className="mt-2">
            <VehicleScanner mode="raw" onRawScan={inspectPaperQr} disabled={busy} />
          </div>
          {check && (
            <div
              className={`mt-4 rounded-lg border p-3 ${check.has_pass ? "border-primary/40 bg-primary/5" : "border-destructive/40 bg-destructive/5"}`}
            >
              <p className="font-semibold">{check.number_plate}</p>
              <p className="text-sm">
                {check.association_member
                  ? "CODETA association vehicle"
                  : "NON-ASSOCIATION vehicle"}
              </p>
              <p
                className={`mt-1 text-sm font-bold ${check.has_pass ? "text-primary" : "text-destructive"}`}
              >
                {check.has_pass
                  ? `PAPER RECORDED · ${check.pass?.paper_number}`
                  : "NO ACTIVE PAPER RECORDED"}
              </p>
              {check.pass && (
                <p className="text-xs text-muted-foreground">
                  Paper holder classification:{" "}
                  {check.pass.association_member ? "Association member" : "Non-association"} ·{" "}
                  {new Date(check.pass.sold_at).toLocaleString()}
                </p>
              )}
            </div>
          )}
        </section>

        {canSell && (
          <section className="rounded-xl border border-border bg-card p-4">
            <h2 className="font-semibold">Recent papers</h2>
            <div className="mt-2 divide-y divide-border">
              {records.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"
                >
                  <div>
                    <PassQr passId={item.id} />
                    <span className="font-mono font-semibold">{item.paper_number}</span>
                    <span className="ml-2">{item.number_plate}</span>
                    <span className="ml-2 text-xs text-muted-foreground">
                      {new Date(item.sold_at).toLocaleString()}
                    </span>
                  </div>
                  <span
                    className={`rounded-full px-2 py-1 text-xs ${item.association_member ? "bg-primary/10 text-primary" : "bg-amber-100 text-amber-900"}`}
                  >
                    {item.association_member ? "CODETA" : "NON-ASSOCIATION"}
                  </span>
                </div>
              ))}
              {records.length === 0 && (
                <p className="py-3 text-sm text-muted-foreground">No papers recorded yet.</p>
              )}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

function PassQr({ passId }: { passId: string }) {
  const [image, setImage] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    QRCode.toDataURL(JSON.stringify({ type: "codeta-long-distance", pass_id: passId }), {
      errorCorrectionLevel: "M",
      margin: 2,
      width: 180,
    })
      .then((url) => {
        if (active) setImage(url);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [passId]);
  if (failed)
    return (
      <span role="alert" className="mr-2 text-xs text-destructive">
        QR unavailable
      </span>
    );
  return image ? (
    <img
      src={image}
      alt={`Long-distance passenger paper QR ${passId}`}
      className="mr-2 inline-block h-12 w-12 rounded bg-white p-1 align-middle"
    />
  ) : (
    <span role="status" className="mr-2 text-xs text-muted-foreground">
      QR…
    </span>
  );
}
