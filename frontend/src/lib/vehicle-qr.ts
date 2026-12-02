export function parseVehicleQr(raw: string): { plate: string; token: string } {
  if (raw.length > 2048) throw new Error("This QR code is too large.");
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    throw new Error("Scan a CODETA vehicle sticker, not a website or another QR code.");
  }
  if (typeof value !== "object" || value === null || !("p" in value) || !("t" in value)) {
    throw new Error("This is not a CODETA vehicle sticker.");
  }
  const { p, t } = value;
  if (
    typeof p !== "string" ||
    !/^[a-z0-9 -]{3,24}$/i.test(p.trim()) ||
    typeof t !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(t)
  ) {
    throw new Error("The vehicle sticker is incomplete or invalid.");
  }
  return { plate: p.trim().toUpperCase(), token: t };
}

export function parseLongDistancePassQr(raw: string): { pass_id: string } {
  if (raw.length > 2048) throw new Error("This QR code is too large.");
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    throw new Error("Scan a CODETA long-distance passenger paper QR.");
  }
  if (typeof value !== "object" || value === null || !("type" in value) || !("pass_id" in value)) {
    throw new Error("This is not a CODETA long-distance passenger paper.");
  }
  const { type, pass_id } = value;
  if (
    type !== "codeta-long-distance" ||
    typeof pass_id !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(pass_id)
  ) {
    throw new Error("The passenger paper QR is invalid.");
  }
  return { pass_id };
}
