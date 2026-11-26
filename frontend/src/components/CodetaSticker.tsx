import { useEffect, useRef } from "react";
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
  const qrRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    QRCode.toDataURL(data, { errorCorrectionLevel: "H", margin: 1, width: 200 }).then((url) => {
      if (qrRef.current) qrRef.current.src = url;
    });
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
            id="codeta-arc-top"
            d={`M ${r - arcRadius},${r} a ${arcRadius},${arcRadius} 0 0,1 ${arcRadius * 2},0`}
            fill="none"
          />
          <path
            id="codeta-arc-bottom"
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
          <textPath href="#codeta-arc-top" startOffset="50%" textAnchor="middle">
            C O D E T A
          </textPath>
        </text>
        <text fill="currentColor" fontSize={size * 0.05} letterSpacing={size * 0.012}>
          <textPath href="#codeta-arc-bottom" startOffset="50%" textAnchor="middle">
            {routeName.toUpperCase()} · {seats} SEATS
          </textPath>
        </text>
      </svg>
      <div className="flex flex-col items-center gap-1" style={{ width: size * 0.55 }}>
        <img
          ref={qrRef}
          alt="QR"
          className="rounded bg-white p-1"
          style={{ width: size * 0.45, height: size * 0.45 }}
        />
        <p className="font-mono text-sm font-bold">{plate}</p>
        <p className="text-[10px] text-muted-foreground">{ownerCode}</p>
      </div>
    </div>
  );
}
