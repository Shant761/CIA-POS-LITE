// Parse GS1 element strings commonly carried by Armenian E-Mark DataMatrix labels.
const cleanRaw = value => String(value ?? "").replace(/^\uFEFF/, "").trim();
const stripSymbologyIdentifier = value => value.replace(/^\]d[12]/i, "");

export function parseGs1DataMatrix(value) {
  const raw = cleanRaw(value);
  const data = stripSymbologyIdentifier(raw);
  // AI (01) is a fixed-length 14-digit GTIN. FNC1/GS may be exposed by
  // scanners as ASCII GS (0x1D), while some devices omit the separator.
  const match = data.match(/(?:^|\u001d)01(\d{14})/);
  if (!match) return { rawCode: raw, gtin: "", isGs1: false };
  return { rawCode: raw, gtin: match[1], isGs1: true };
}

export function getProductLookupCode(value, format) {
  const raw = cleanRaw(value);
  if (format === "data_matrix") {
    const parsed = parseGs1DataMatrix(raw);
    return { ...parsed, lookupCode: parsed.gtin || raw, isDataMatrix: true };
  }
  return { rawCode: raw, gtin: "", isGs1: false, lookupCode: raw, isDataMatrix: false };
}
