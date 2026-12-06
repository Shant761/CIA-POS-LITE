# CIA POS LITE — ՀԴՄ Integration Standard

**Protocol baseline:** ՀՀ ՊԵԿ, «Նոր սերնդի ՀԴՄ-ի ինտեգրումը արտաքին (առևտրային) ծրագրերի հետ», Programmer Manual, protocol **v0.7.3**.  
**Transport:** TCP over the local network (Wi-Fi or Ethernet).  
**Scope:** Android CIA POS LITE connects directly to the fiscal device. No CIA backend relay is required for the device connection.

> This document defines the CIA POS-side implementation contract. Device-side integration settings (device IP, port, generated HDM password, external-program IP, and printer behavior) are configured by the operator on the HDM itself.

## 1. Connection profile

Persist one profile per store/register:

| Field | Meaning |
|---|---|
| `deviceHost` | HDM IPv4 address, e.g. `192.168.1.247` |
| `devicePort` | TCP port configured on the HDM |
| `hdmPassword` | Generated integration password configured on the HDM |
| `cashierId` | HDM operator ID returned by action 1 |
| `cashierPin` | HDM operator PIN |
| `connectionTimeoutMs` | TCP connect timeout; configurable, default 5,000 ms |
| `responseTimeoutMs` | Per-operation timeout; must not exceed the protocol's 50-second processing limit |
| `receiptPrinterMode` | `DEVICE` or `EXTERNAL`; reflects the HDM setting, does not override it |

The HDM's **external-program IP** must be set to the Android POS device's current LAN IP. The Android device and HDM must be reachable on the same LAN/VLAN, with the configured TCP port allowed.

Do not assume port 9100. That port belongs to common ESC/POS printers and is not the HDM protocol port.

## 2. Module boundary

Implement as an isolated Android Capacitor plugin named `CiaHdmPlugin`. Keep the existing `CiaEscPosPlugin` unchanged.

Public methods exposed to the web app:

- `saveConnectionProfile(profile)`
- `testConnection()`
- `getOperatorsAndDepartments()`
- `login({ cashierId, cashierPin })`
- `logout()`
- `issueReceipt(receipt)`
- `getLastReceipt()`
- `getReceiptInfo({ receiptSequence })`
- `issueRefund(refund)`
- `getDeviceDateTime()`
- `getPaymentSystems()`
- `validateEmark({ code })`

Every method returns a typed result with `ok`, `operation`, `deviceErrorCode` (when present), `message`, and `data`. Never report fiscal success based only on a successful TCP write.

## 3. Protocol transport and framing

Implement the protocol exactly as specified by ՊԵԿ v0.7.3:

1. Open a TCP socket to `deviceHost:devicePort`.
2. Send the protocol's 12-byte request header with the correct protocol/action/version/length fields.
3. Send the encrypted JSON request payload.
4. Read and parse the response header.
5. Read exactly the response payload length declared in the header.
6. Decrypt and parse the JSON response.
7. Close the socket or continue only according to the protocol's connection rules.

Requirements:

- UTF-8 for JSON and Armenian/Russian/English text.
- Big-endian encoding for header length fields where specified.
- Handle partial socket reads/writes; TCP packets are a byte stream, not message boundaries.
- Validate header, payload length, action, protocol version, and response before parsing.
- Enforce the protocol's maximum 50-second processing time.
- Use a monotonically increasing request `seq` within the authenticated session; preserve the sequence across requests and do not replay old requests.
- Do not log passwords, PINs, encryption keys, full encrypted payloads, or personal data.

## 4. Cryptography and session

Follow the manual's two-key scheme; do not substitute TLS assumptions or a custom cipher:

- 3DES in ECB mode with PKCS7 padding, as specified by v0.7.3.
- Bootstrap key: first 24 bytes of SHA-256 calculated from the taxpayer registration number, as defined by the manual.
- Session key: 24-byte key returned by the HDM during cashier login (Base64 in the response).
- Bootstrap-key encryption is used for operator/department discovery and cashier login.
- Session-key encryption is used for logout and authenticated fiscal/device operations.

Keep key material in Android native memory for the shortest possible time. Clear session state on logout, connection loss, app restart, and authentication failure. Do not persist the session key.

## 5. Supported operation codes

Use the action codes and request schemas from v0.7.3; do not invent new action IDs.

| Action | Operation |
|---:|---|
| 1 | Get active operators and departments |
| 2 | Cashier login / establish session |
| 3 | Cashier logout / end session |
| 4 | Issue fiscal receipt |
| 5 | Get last receipt configuration/data as defined by the manual |
| 6 | Issue refund receipt |
| 7 | Configure receipt header/footer |
| 8 | Configure receipt logo |
| 9 | Get HDM reports |
| 10 | Get receipt data |
| 11 | Cash-in / cash-out |
| 12 | Get device date/time |
| 13 | Get receipt template |
| 14 | Synchronize HDM |
| 15 | Get payment systems |
| 16 | Validate eMark code |

Implement the initial release in this order: connection/framing → action 1 → action 2 → action 3 → action 4 → receipt verification/action 10 → action 6. Other actions can be added behind the same transport layer.

## 6. Fiscal receipt domain model

The POS must map its order into the v0.7.3 action-4 JSON schema. Keep this domain model separate from the wire JSON:

- `mode`: 1 simple transaction, 2 itemized goods, 3 prepayment.
- `seq`: unique monotonically increasing request sequence.
- `paidAmount`, `paidAmountCard`, `partialAmount`, `prePaymentAmount`: payment amounts using the exact units and rounding rules in v0.7.3.
- `partnerTin`: 8-digit taxpayer number or null.
- `dep`: department ID for simple transaction mode.
- `useExtPOS`, `PaymentSystem`, `rrn`, `terminalId`: external/payment-system fields when applicable.
- `eMarks`: eMark code strings when required.
- `items[]`: `dep`, `qty` (up to 3 decimal places), `price`, `productCode`, `productName`, `adgCode`, `unit`, and optional discount fields.

Item constraints from the manual:

- `productCode`, `productName`, and `unit` are required, non-empty strings with a maximum length of 50 characters.
- `adgCode` must come from the applicable official classification list.
- `qty` supports up to 3 decimal places.
- Discount fields must be emitted only when a discount applies, with the matching `discountType` / `additionalDiscountType` code.
- eMark strings must be JSON-escaped; ASCII GS (29) must be represented as `\\u001d` in JSON. Apply the documented allowed-character and length constraints.

Do not infer tax department IDs, ADG codes, payment-system IDs, or the applicable monetary unit from product names. Map these explicitly from Back Office configuration and the HDM's action-1/action-15 responses.

## 7. Fiscal safety and duplicate prevention

Fiscalization is an irreversible external side effect. Implement a durable local operation journal:

- Generate a unique CIA operation ID before sending.
- Persist `PENDING` before network I/O.
- Persist the exact request sequence and a non-secret request fingerprint.
- On a definitive successful HDM response, persist `FISCALIZED` plus the returned receipt metadata.
- On a definitive HDM error, persist `FAILED` plus the device error.
- On timeout/socket loss after sending, persist `UNKNOWN`; do not automatically resend action 4.
- For `UNKNOWN`, query the last receipt / receipt information and reconcile against the order before any retry.
- Disable the Pay/Close action while an operation is pending.
- Never treat a precheck/ESC-POS print as proof of fiscalization.

Persist fiscal metadata returned by the HDM, including where provided: receipt sequence (`rseq`), HDM registration number (`crn`), serial number (`sn`), taxpayer number (`tin`), fiscal number (`fiscal`), timestamp (`time`), total, change, verification number, and QR payload.

## 8. Receipt printing modes

Respect the mode configured on the HDM:

- **Device printer enabled:** HDM creates and prints the fiscal receipt. CIA stores the returned fiscal metadata.
- **Device printer disabled / external printer:** HDM still creates the fiscal receipt and returns the fiscal metadata. CIA may print through the existing ESC/POS path, but the printed fiscal receipt must include all fields required by the manual, including CRN, fiscal number, receipt sequence, date/time, total, verification number and QR payload as applicable.

The existing ESC/POS precheck remains explicitly non-fiscal and must never be labelled as an HDM fiscal receipt.

## 9. Android implementation requirements

- Use native Android TCP sockets from the Capacitor plugin; do not use browser fetch/WebSocket for the HDM TCP protocol.
- Request `INTERNET` and network-state permissions; use Wi-Fi/Ethernet LAN connectivity.
- Do not hardcode the sample N950 address or any port.
- Keep connection credentials in Android encrypted storage; do not put them in localStorage, logs, analytics, or backend API payloads.
- Provide connection diagnostics: configured host/port, resolved local interface IP, connect duration, protocol response, and sanitized error.
- Do not scan the whole LAN by default. Manual IP/port and a single-host connection test are the baseline.

## 10. Acceptance criteria

1. User can enter the HDM IP, port, and integration password in CIA POS LITE.
2. Connection test distinguishes timeout, refused connection, unreachable host, malformed header, decrypt failure, and HDM application error.
3. Action 1 returns operators and departments and maps department tax type.
4. Cashier login returns a valid 24-byte session key; authenticated operations work.
5. A controlled test sale is accepted by the HDM and returns fiscal metadata.
6. A forced disconnect after sending action 4 does not trigger an automatic duplicate sale; status becomes `UNKNOWN` and reconciliation is required.
7. Action 10 / last-receipt lookup can reconcile the operation.
8. Refund uses action 6 and references the original receipt according to the manual.
9. Existing ESC/POS printing continues to work unchanged.
10. Unit tests cover framing, fragmented TCP reads, header lengths, JSON UTF-8, encryption padding, sequence handling, money/quantity mapping, eMark escaping, and timeout/unknown outcomes.

## 11. Official source

ՀՀ ՊԵԿ official documentation page: https://www.src.am/am/getMenusContents/144  
Protocol v0.7.3 PDF: https://src.am/storage/menu_contents_144/uc_hhpek_hdm_integration_manual_2025_v073_arm_680f12e548bc8.pdf

This standard is derived from the official v0.7.3 manual. Where this document says “as defined by the manual”, the implementation must follow the exact field definitions, header layout, status/error semantics, and examples in the PDF rather than infer behavior.
