# Food Court Mode

## First implementation

Food Court is a third POS mode. Shop and Restaurant retain their existing workflows.

### Setup
1. Open **More / Settings → Printers**.
2. Add each ESC/POS LAN printer, test it, and enable the **Kitchen** role.
3. Open **More / Settings → Food Court**.
4. Create each food-court vendor and assign its kitchen printer.
5. Open the product list in Food Court settings and assign every menu item to its vendor.

### Order flow
- The cashier uses the shared POS catalog and checkout.
- On successful payment, sale items retain their `vendorId`.
- Items are grouped by vendor.
- Each vendor group is printed to that vendor's configured kitchen printer.
- Every kitchen ticket uses the same Food Court order reference, with the vendor name as the ticket heading.
- Kitchen tickets omit prices and totals; they show item names and quantities only.

### Printing requirements
- Raw LAN ESC/POS printing requires the native Android app.
- Printer must be saved, test-verified, assigned to the vendor, and have the Kitchen role enabled.
- Checkout is blocked if any product has no vendor or its vendor has no test-verified printer with the Kitchen role enabled. If the printer becomes unreachable after checkout, the sale remains recorded and a visible warning is shown. A persistent retry queue and reprint UI are not included in this first phase.

### Current scope / next work
Included: third mode selection, vendor management, product-to-vendor assignment, per-vendor printer assignment, grouped kitchen ticket printing.

Not included yet: kitchen status workflow, runner handoff, customer pickup display, order reprint/history, separate vendor cashier accounts, cloud sync or multi-device realtime state.

## Manual verification checklist for Codex
- Build the Vite app and Android project.
- Verify Shop and Restaurant mode selection, table workflow, precheck and payment.
- Verify Food Court mode selection and persistence after app restart.
- Create two vendors, configure two verified kitchen printers, enable Kitchen role.
- Assign products to different vendors; create one mixed-vendor order.
- Confirm one ticket per vendor prints with the same order reference, correct vendor name, items and quantities, and no prices/totals.
- Verify missing vendor/printer and browser-only printing produce clear warnings without corrupting the recorded sale.
