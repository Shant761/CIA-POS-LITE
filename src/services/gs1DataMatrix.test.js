import test from "node:test";
import assert from "node:assert/strict";
import { getProductLookupCode, parseGs1DataMatrix } from "./gs1DataMatrix.js";

test("extracts GTIN from Armenian-style GS1 DataMatrix with GS separator", () => {
  const raw = "010485001300031521SERIAL\u001d93LG5C";
  assert.deepEqual(parseGs1DataMatrix(raw), {
    rawCode: raw, gtin: "04850013000315", isGs1: true
  });
});

test("extracts GTIN when scanner omits FNC1 separator after variable serial", () => {
  const raw = "010485001300031521SERIAL93LG5C";
  assert.equal(parseGs1DataMatrix(raw).gtin, "04850013000315");
});

test("keeps the full value when no GS1 GTIN is present", () => {
  const raw = "NOT-A-GS1-CODE";
  assert.deepEqual(getProductLookupCode(raw, "data_matrix"), {
    rawCode: raw, gtin: "", isGs1: false, lookupCode: raw, isDataMatrix: true
  });
});

test("does not reinterpret ordinary EAN values", () => {
  assert.equal(getProductLookupCode("04850013000315", "ean_13").lookupCode, "04850013000315");
});
