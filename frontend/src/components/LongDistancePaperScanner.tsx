import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { checkLongDistancePass } from "@/lib/transport.functions";
import { parseLongDistancePassQr } from "@/lib/vehicle-qr";
import { VehicleScanner } from "@/components/VehicleScanner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type PassCheck = {
  number_plate: string;
  association_member: boolean;
  has_pass: boolean;
  pass: {
    paper_number: string;
    association_member: boolean;
    sold_at: string;
  } | null;
};

export function LongDistancePaperScanner({
  numberPlate,
  disabled = false,
}: {
  numberPlate?: string;
  disabled?: boolean;
}) {
  const checkPass = useServerFn(checkLongDistancePass);
  const [manualPlate, setManualPlate] = useState("");
  const [check, setCheck] = useState<PassCheck | null>(null);
  const [error, setError] = useState<string | null>(null);
  const plate = numberPlate ?? manualPlate;

  async function inspectPlate() {
    if (!plate.trim() || disabled) return;
    setCheck(null);
    setError(null);
    try {
      setCheck(
        await checkPass({ data: { number_plate: plate.trim().toUpperCase() } }),
      );
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "The passenger paper could not be checked.",
      );
    }
  }

  async function inspectQr(raw: string) {
    setCheck(null);
    setError(null);
    const data = parseLongDistancePassQr(raw);
    setCheck(await checkPass({ data }));
  }

  return (
    <section className="rounded-xl border border-border bg-card p-4 space-y-3">
      <div>
        <h2 className="font-semibold">Long-distance passenger-paper scanner</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Scan a paper QR or check a vehicle plate to verify its active paper
          and association status.
        </p>
      </div>
      {numberPlate === undefined && (
        <Input
          aria-label="Vehicle number plate to check"
          value={manualPlate}
          onChange={(event) => {
            setManualPlate(event.target.value.toUpperCase());
            setCheck(null);
            setError(null);
          }}
          placeholder="Vehicle number plate"
          autoCapitalize="characters"
          maxLength={24}
        />
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="secondary"
          onClick={inspectPlate}
          disabled={disabled || !plate.trim()}
        >
          Check current plate
        </Button>
        <VehicleScanner mode="raw" onRawScan={inspectQr} disabled={disabled} />
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {check && (
        <div
          className={`rounded-lg border p-3 text-sm ${check.has_pass ? "border-primary/40 bg-primary/5" : "border-destructive/40 bg-destructive/5"}`}
        >
          <p className="font-semibold">{check.number_plate}</p>
          <p>
            {check.association_member
              ? "CODETA association vehicle"
              : "NON-ASSOCIATION vehicle"}
          </p>
          <p
            className={`mt-1 font-bold ${check.has_pass ? "text-primary" : "text-destructive"}`}
          >
            {check.has_pass
              ? `PAPER RECORDED · ${check.pass?.paper_number}`
              : "NO ACTIVE PAPER RECORDED"}
          </p>
          {check.pass && (
            <p className="mt-1 text-xs text-muted-foreground">
              {check.pass.association_member
                ? "Association member"
                : "Non-association"}{" "}
              · {new Date(check.pass.sold_at).toLocaleString()}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
