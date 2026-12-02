import { useEffect, useId, useState } from "react";
import QRCode from "qrcode";

type Props = {
  data: string;
  ownerCode: string;
  plate: string;
  routeName: string;
  seats: number;
  size?: number;
};

/** Round CODETA sticker with QR in the middle and the CODETA name around the edge. */
export function CodetaSticker({ data, ownerCode, plate, routeName, seats, size = 280 }: Props) {
  const [qrUrl, setQrUrl] = useState<string | null>(null);
  const [qrError, setQrError] = useState(false);
  const arcId = useId().replaceAll(":", "");

  useEffect(() => {
    let active = true;
    setQrUrl(null);
    setQrError(false);
    QRCode.toDataURL(data, { errorCorrectionLevel: "H", margin: 4, width: 360 })
      .then((url) => {
        if (active) setQrUrl(url);
      })
      .catch(() => {
        if (active) setQrError(true);
      });
    return () => {
      active = false;
    };
  }, [data]);

  const r = size / 2;
  const arcRadius = r - 14;
  return (
    <div
      className="relative flex select-none items-center justify-center rounded-full border-4 border-primary bg-card text-foreground shadow-xl"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="pointer-events-none absolute inset-0">
        <defs>
          <path
            id={`${arcId}-top`}
            d={`M ${r - arcRadius},${r} a ${arcRadius},${arcRadius} 0 0,1 ${arcRadius * 2},0`}
            fill="none"
          />
          <path
            id={`${arcId}-bottom`}
            d={`M ${r + arcRadius},${r} a ${arcRadius},${arcRadius} 0 0,1 -${arcRadius * 2},0`}
            fill="none"
          />
        </defs>
        <text
          fill="currentColor"
          fontSize={size * 0.075}
          fontWeight={700}
          letterSpacing={size * 0.025}
        >
          <textPath href={`#${arcId}-top`} startOffset="50%" textAnchor="middle">
            C O D E T A
          </textPath>
        </text>
        <text fill="currentColor" fontSize={size * 0.05} letterSpacing={size * 0.012}>
          <textPath href={`#${arcId}-bottom`} startOffset="50%" textAnchor="middle">
            {routeName.toUpperCase()} · {seats} SEATS
          </textPath>
        </text>
      </svg>
      <div className="flex flex-col items-center gap-1" style={{ width: size * 0.55 }}>
        {qrUrl ? (
          <img
            src={qrUrl}
            alt={`CODETA vehicle QR for ${plate}`}
            className="rounded bg-white p-1"
            style={{ width: size * 0.45, height: size * 0.45 }}
          />
        ) : (
          <div
            role={qrError ? "alert" : "status"}
            className="text-center text-[10px] text-muted-foreground"
            style={{ width: size * 0.45, height: size * 0.45 }}
          >
            {qrError ? "QR could not be generated. Reopen the sticker to retry." : "Preparing QR…"}
          </div>
        )}
        <p className="font-mono text-sm font-bold">{plate}</p>
        <p className="text-[10px] text-muted-foreground">{ownerCode}</p>
      </div>
    </div>
  );
}
