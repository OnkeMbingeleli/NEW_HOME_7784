import test from "node:test";
import assert from "node:assert/strict";
import QRCode from "qrcode";
import jsQR from "jsqr";
import { parseLongDistancePassQr, parseVehicleQr } from "../../frontend/src/lib/vehicle-qr.ts";

const token = "12345678-1234-4123-8123-123456789abc";
test("existing CODETA sticker format is normalised", () => {
  assert.deepEqual(
    parseVehicleQr(JSON.stringify({ p: " ca 1808 wp ", t: token, o: "KWT-01", s: 15 })),
    { plate: "CA 1808 WP", token },
  );
});
test("rejects website, non-CODETA, invalid token and oversized QR codes", () => {
  for (const raw of [
    "https://example.com",
    "{}",
    JSON.stringify({ p: "<script>", t: token }),
    JSON.stringify({ p: "CA123", t: "not-a-token" }),
    "x".repeat(2049),
  ]) {
    assert.throws(() => parseVehicleQr(raw));
  }
});

test("long-distance paper QR resolves only a well-formed CODETA pass ID", () => {
  const passId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  assert.deepEqual(
    parseLongDistancePassQr(JSON.stringify({ type: "codeta-long-distance", pass_id: passId })),
    { pass_id: passId },
  );
  for (const raw of [
    "https://example.com",
    JSON.stringify({ type: "codeta-long-distance", pass_id: "not-a-uuid" }),
    JSON.stringify({ type: "other", pass_id: passId }),
    "x".repeat(2049),
  ]) {
    assert.throws(() => parseLongDistancePassQr(raw));
  }
});
test("generated sticker QR decodes through the same reader used by camera and image upload", () => {
  const raw = JSON.stringify({ p: "1808WP", t: token, b: "KWT", r: "route-1", s: 15 });
  const qr = QRCode.create(raw, { errorCorrectionLevel: "H" });
  const scale = 6,
    margin = 4,
    width = (qr.modules.size + margin * 2) * scale;
  const pixels = new Uint8ClampedArray(width * width * 4).fill(255);
  for (let y = 0; y < width; y++)
    for (let x = 0; x < width; x++) {
      const mx = Math.floor(x / scale) - margin,
        my = Math.floor(y / scale) - margin;
      if (
        mx >= 0 &&
        my >= 0 &&
        mx < qr.modules.size &&
        my < qr.modules.size &&
        qr.modules.get(my, mx)
      ) {
        const i = (y * width + x) * 4;
        pixels[i] = pixels[i + 1] = pixels[i + 2] = 0;
      }
    }
  const decoded = jsQR(pixels, width, width);
  assert.ok(decoded, "QR should decode");
  assert.deepEqual(parseVehicleQr(decoded.data), { plate: "1808WP", token });
});
