import assert from "node:assert/strict";
import test from "node:test";
import { toPgPlaceholders } from "./db.mjs";

test("converts parameter placeholders without changing quoted question marks", () => {
  assert.equal(
    toPgPlaceholders("SELECT ?, '?' AS literal, \"?\" AS quoted, ?"),
    "SELECT $1, '?' AS literal, \"?\" AS quoted, $2",
  );
});
