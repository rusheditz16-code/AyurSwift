import { MerchantSettings, Order, ThermalPaperWidth } from '@/types';
import {
  computeOrderBillingBreakdown,
  formatInvoiceNumber,
  getLegalPaymentStatusDisplay,
  OrderBillingBreakdown,
  PHARMACY_BILLING_INFO,
} from '@/lib/billing';

export interface ThermalPrintOptions {
  paperWidth: ThermalPaperWidth;
  compactMode: boolean;
  showAddress: boolean;
  showLogo: boolean;
}

export interface ThermalReceiptLine {
  label: string;
  qty: number;
  rate: string;
  amount: string;
  subInfo: string;
}

export interface ThermalReceiptData {
  options: ThermalPrintOptions;
  invoiceNo: string;
  shortDate: string;
  shortTime: string;
  shortSlot: string;
  helplineDisplay: string;
  complianceLine: string;
  billing: OrderBillingBreakdown;
  lines: ThermalReceiptLine[];
  totalQty: number;
  totalSavings: number;
  paymentLine: string;
  isPaid: boolean;
  taxSummaryLine: string;
  hsnCompactLine: string;
  buyerAddressLine: string;
}

export function resolveThermalOptions(
  settings?: MerchantSettings,
  overrides?: Partial<ThermalPrintOptions>
): ThermalPrintOptions {
  const baseWidth: ThermalPaperWidth =
    settings?.thermalPaperWidth === '58mm' ? '58mm' : '80mm';
  const baseCompact =
    settings?.thermalCompactMode !== undefined ? Boolean(settings.thermalCompactMode) : true;
  const baseAddress =
    settings?.thermalShowAddress !== undefined ? Boolean(settings.thermalShowAddress) : true;
  const baseLogo =
    settings?.thermalShowLogo !== undefined ? Boolean(settings.thermalShowLogo) : false;

  return {
    paperWidth: overrides?.paperWidth ?? baseWidth,
    compactMode: overrides?.compactMode ?? baseCompact,
    showAddress: overrides?.showAddress ?? baseAddress,
    showLogo: overrides?.showLogo ?? baseLogo,
  };
}

export function escapeHtml(value: string | number | null | undefined): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatCompactMoney(val: number): string {
  const rounded = Math.round((val + Number.EPSILON) * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2);
}

export function computeThermalReceiptData(
  order: Order,
  settings?: MerchantSettings,
  overrides?: Partial<ThermalPrintOptions>
): ThermalReceiptData {
  const options = resolveThermalOptions(settings, overrides);
  const billing = computeOrderBillingBreakdown(order, settings);
  const invoiceNo = formatInvoiceNumber(order.id, order.createdAt, order.invoiceNumber);
  const payDisplay = getLegalPaymentStatusDisplay(order);

  const parsedDate = new Date(order.createdAt);
  const validDate = !Number.isNaN(parsedDate.getTime()) ? parsedDate : new Date(0);
  const shortDate = validDate
    .toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: '2-digit',
      timeZone: 'Asia/Kolkata',
    })
    .replace(/\s+/g, '-');
  const shortTime = validDate
    .toLocaleTimeString('en-IN', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
      timeZone: 'Asia/Kolkata',
    })
    .replace(/\s+/g, '')
    .toUpperCase();

  const shortSlot = (order.deliverySlot || '')
    .replace(/\s*•\s*/g, ' ')
    .replace(/\s*[–—-]\s*/g, '-')
    .trim();

  const helplineDisplay = settings?.merchantWhatsApp
    ? `+${settings.merchantWhatsApp.replace(/\D/g, '')}`
    : PHARMACY_BILLING_INFO.phone;

  const complianceParts: string[] = [];
  if (billing.isGstInvoice && billing.sellerGstin) {
    complianceParts.push(`GSTIN:${billing.sellerGstin}`);
  }
  if (billing.fssaiNumber) {
    complianceParts.push(`FSSAI:${billing.fssaiNumber}`);
  }
  if (billing.udyamNumber && !options.compactMode) {
    complianceParts.push(`Udyam:${billing.udyamNumber}`);
  }
  const complianceLine = complianceParts.join(' • ');

  const lines: ThermalReceiptLine[] = billing.lines.map((ln) => {
    const subParts: string[] = [];
    if (billing.isGstInvoice) {
      subParts.push(`HSN:${ln.hsnCode} ${ln.gstRate}%`);
    }
    if (ln.item.batchNo) {
      subParts.push(`B:${ln.item.batchNo}`);
    }
    if (ln.item.expiryDate) {
      subParts.push(`E:${ln.item.expiryDate}`);
    }
    return {
      label: ln.item.packSize ? `${ln.item.name} (${ln.item.packSize})` : ln.item.name,
      qty: ln.item.quantity,
      rate: formatCompactMoney(ln.item.unitPrice),
      amount: ln.lineTotal.toFixed(2),
      subInfo: subParts.join(' • '),
    };
  });

  const totalQty = order.items.reduce((sum, item) => sum + (item.quantity || 0), 0);

  const totalMrp = order.items.reduce((sum, item) => {
    const mrp = item.mrp && item.mrp > item.unitPrice ? item.mrp : item.unitPrice;
    return sum + mrp * item.quantity;
  }, 0);
  const totalSavings = Math.max(0, Math.round((totalMrp - order.subtotal) * 100) / 100);

  let statusShort = 'PENDING';
  if (order.paymentMethod === 'COD') {
    statusShort = payDisplay.isPaid
      ? 'PAID (CASH)'
      : `COD: COLLECT ₹${formatCompactMoney(order.totalAmount)}`;
  } else if (payDisplay.isPaid) {
    statusShort = order.utrNumber ? `PAID (UPI:${order.utrNumber.slice(-6)})` : 'PAID (UPI)';
  } else {
    statusShort = order.utrNumber ? `UPI VERIFY (${order.utrNumber.slice(-6)})` : 'UPI PENDING';
  }

  const paymentLine =
    totalSavings > 0
      ? `${statusShort} • Saved ₹${formatCompactMoney(totalSavings)}`
      : statusShort;

  const taxSummaryLine = billing.isGstInvoice
    ? billing.isIntraState
      ? `Taxable: ₹${billing.totalTaxableValue.toFixed(2)} | CGST: ₹${billing.totalCgst.toFixed(2)} | SGST: ₹${billing.totalSgst.toFixed(2)}`
      : `Taxable: ₹${billing.totalTaxableValue.toFixed(2)} | IGST(${billing.placeOfSupply.stateCode}): ₹${billing.totalIgst.toFixed(2)}`
    : '';

  const hsnCompactLine =
    billing.isGstInvoice && billing.hsnSummary.length > 0
      ? billing.hsnSummary
          .map(
            (r) =>
              `HSN ${r.hsnCode}(${r.gstRate}%): ₹${r.taxableValue.toFixed(2)}+₹${r.totalTax.toFixed(2)}`
          )
          .join(' • ')
      : '';

  const buyerAddressLine = `${order.deliveryAddress}${order.landmark ? `, Near ${order.landmark}` : ''}, ${order.city}-${order.pincode}`;

  return {
    options,
    invoiceNo,
    shortDate,
    shortTime,
    shortSlot,
    helplineDisplay,
    complianceLine,
    billing,
    lines,
    totalQty,
    totalSavings,
    paymentLine,
    isPaid: payDisplay.isPaid,
    taxSummaryLine,
    hsnCompactLine,
    buyerAddressLine,
  };
}

/**
 * Estimates total thermal roll consumption in millimeters (mm) for the Epson TM-T88IV (80mm) or 58mm roll.
 */
export function estimateThermalReceiptMm(
  order: Order,
  settings?: MerchantSettings,
  overrides?: Partial<ThermalPrintOptions>
): number {
  const data = computeThermalReceiptData(order, settings, overrides);
  const { paperWidth, compactMode, showAddress, showLogo } = data.options;

  const baseMm = compactMode ? 42 : 56;
  const logoMm = showLogo ? 14 : 0;
  const addressMm = showAddress ? (paperWidth === '58mm' ? 9 : 6) : 0;
  const gstMm = data.billing.isGstInvoice ? (compactMode ? 8 : 13) : 0;
  const deliveryMm = order.deliveryFee > 0 ? (compactMode ? 3.5 : 6) : compactMode ? 0 : 6;
  const wrapThreshold = paperWidth === '58mm' ? 18 : 26;

  const itemsMm = data.lines.reduce((acc, ln) => {
    const rowBase = compactMode ? 3.8 : 5.2;
    const wrapMm = ln.label.length > wrapThreshold ? 3 : 0;
    const subMm = ln.subInfo ? 2.8 : 0;
    return acc + rowBase + wrapMm + subMm;
  }, 0);

  return Math.round(baseMm + logoMm + addressMm + gstMm + deliveryMm + itemsMm);
}

/**
 * Builds an ultra-compact monochrome receipt HTML document tuned for Epson TM-T88IV (72mm printable width on 80mm roll)
 * with `@page { size: 80mm auto; margin: 0mm; }` to eliminate blank roll feed and dashboard bleed-through.
 */
export function buildThermalReceiptHtml(
  order: Order,
  settings?: MerchantSettings,
  overrides?: Partial<ThermalPrintOptions>
): string {
  const data = computeThermalReceiptData(order, settings, overrides);
  const { paperWidth, compactMode, showAddress, showLogo } = data.options;
  const printableWidth = paperWidth === '58mm' ? '50mm' : '72mm';
  const titleSize = paperWidth === '58mm' ? '11px' : compactMode ? '12.5px' : '13.5px';
  const baseFont = paperWidth === '58mm' ? '9px' : compactMode ? '9.5px' : '10.5px';
  const paddingCss = compactMode ? '1mm 1mm 1.5mm' : '2mm 1.5mm 3mm';

  const logoHtml = showLogo
    ? `<div class="center logo-wrap"><img src="/ayurswift-logo.png" alt="${escapeHtml(data.billing.sellerLegalName)}" class="logo" /></div>`
    : '';

  const complianceHtml = data.complianceLine
    ? `<div class="meta-line bold center">${escapeHtml(data.complianceLine)}</div>`
    : '';

  const addrOrSlotHtml = showAddress
    ? `<div class="addr-line"><b>Addr:</b> ${escapeHtml(data.buyerAddressLine)}${data.shortSlot ? ` | <b>Slot:</b> ${escapeHtml(data.shortSlot)}` : ''}</div>`
    : data.shortSlot
      ? `<div class="addr-line"><b>Slot:</b> ${escapeHtml(data.shortSlot)}</div>`
      : '';

  const rowsHtml = data.lines
    .map(
      (ln) => `
      <tr>
        <td class="col-item">
          <div>${escapeHtml(ln.label)}</div>
          ${ln.subInfo ? `<div class="sub-info">${escapeHtml(ln.subInfo)}</div>` : ''}
        </td>
        <td class="col-qty">${ln.qty}</td>
        <td class="col-rate">${escapeHtml(ln.rate)}</td>
        <td class="col-amt">${escapeHtml(ln.amount)}</td>
      </tr>`
    )
    .join('');

  let subtotalDeliveryHtml = '';
  if (order.deliveryFee > 0) {
    subtotalDeliveryHtml = compactMode
      ? `<div class="flex-between mini-row"><span>Items: ₹${order.subtotal.toFixed(2)} + Deliv: ₹${order.deliveryFee.toFixed(2)}</span><span>₹${order.totalAmount.toFixed(2)}</span></div>`
      : `<div class="flex-between mini-row"><span>Items Subtotal:</span><span>₹${order.subtotal.toFixed(2)}</span></div>
         <div class="flex-between mini-row"><span>Delivery:</span><span>₹${order.deliveryFee.toFixed(2)}</span></div>`;
  } else if (!compactMode) {
    subtotalDeliveryHtml = `<div class="flex-between mini-row"><span>Items Subtotal:</span><span>₹${order.subtotal.toFixed(2)}</span></div>
      <div class="flex-between mini-row"><span>Delivery:</span><span>FREE</span></div>`;
  }

  const gstBlockHtml = data.billing.isGstInvoice
    ? `<div class="mini-line center">${escapeHtml(data.taxSummaryLine)}</div>
       ${data.hsnCompactLine ? `<div class="sub-info center">${escapeHtml(data.hsnCompactLine)}</div>` : ''}`
    : '';

  const qtyWord = data.totalQty === 1 ? 'pc' : 'pcs';

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(data.billing.isGstInvoice ? 'TAX INVOICE' : 'CASH MEMO')} ${escapeHtml(data.invoiceNo)}</title>
<style>
  @page {
    size: ${paperWidth} auto;
    margin: 0mm;
  }
  * {
    box-sizing: border-box;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  html, body {
    margin: 0;
    padding: 0;
    width: ${paperWidth};
    height: auto;
    min-height: 0;
    background: #fff;
    color: #000;
    font-family: 'Consolas', 'Liberation Mono', 'Courier New', monospace;
    font-size: ${baseFont};
    line-height: 1.18;
    font-variant-numeric: tabular-nums;
  }
  .receipt {
    width: ${printableWidth};
    margin: 0 auto;
    padding: ${paddingCss};
    background: #fff;
    color: #000;
  }
  .center { text-align: center; }
  .bold { font-weight: 700; }
  .logo-wrap { margin-bottom: 1.5px; }
  .logo { max-height: 22px; width: auto; filter: grayscale(100%) contrast(220%); }
  .store-title {
    font-size: ${titleSize};
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.2px;
    line-height: 1.12;
  }
  .meta-line {
    font-size: ${compactMode ? '8px' : '9px'};
    line-height: 1.18;
    margin-top: 1px;
  }
  .hr-dashed {
    border: 0;
    border-top: 1px dashed #000;
    margin: ${compactMode ? '2px 0' : '3px 0'};
  }
  .flex-between {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 4px;
  }
  .doc-bar {
    font-size: ${compactMode ? '9.5px' : '10.5px'};
    font-weight: 700;
    letter-spacing: 0.1px;
  }
  .info-row {
    font-size: ${compactMode ? '8px' : '8.8px'};
    line-height: 1.18;
  }
  .addr-line {
    font-size: ${compactMode ? '8px' : '8.5px'};
    line-height: 1.18;
    margin-top: 1px;
    word-break: break-word;
  }
  table.items {
    width: 100%;
    border-collapse: collapse;
    margin-top: 1px;
  }
  table.items th {
    font-size: ${compactMode ? '8px' : '8.8px'};
    font-weight: 700;
    text-align: left;
    padding: 1px 0 2px;
    border-bottom: 1px dashed #000;
  }
  table.items td {
    font-size: ${compactMode ? '9px' : '9.5px'};
    vertical-align: top;
    padding: ${compactMode ? '1.3px 0' : '2px 0'};
    line-height: 1.15;
  }
  .col-item { width: 52%; padding-right: 3px; word-break: break-word; }
  .col-qty { width: 12%; text-align: center !important; white-space: nowrap; }
  .col-rate { width: 16%; text-align: right !important; white-space: nowrap; }
  .col-amt { width: 20%; text-align: right !important; font-weight: 700; white-space: nowrap; }
  .sub-info {
    font-size: 7.5px;
    line-height: 1.1;
    margin-top: 0.5px;
  }
  .mini-row {
    font-size: ${compactMode ? '8.5px' : '9px'};
    margin-bottom: 1px;
  }
  .mini-line {
    font-size: 8px;
    line-height: 1.15;
    margin: 1px 0;
  }
  .total-banner {
    border-top: 1px solid #000;
    border-bottom: 1px solid #000;
    padding: ${compactMode ? '2px 0' : '3px 0'};
    margin: ${compactMode ? '2px 0' : '3px 0'};
    font-size: ${paperWidth === '58mm' ? '11px' : '12px'};
    font-weight: 700;
  }
  .pay-line {
    font-size: ${compactMode ? '8.5px' : '9px'};
    font-weight: 700;
    text-align: center;
    margin: 1.5px 0;
  }
  .footer {
    font-size: 7.5px;
    line-height: 1.15;
    text-align: center;
    border-top: 1px dashed #000;
    padding-top: 2px;
    margin-top: 2px;
  }
</style>
</head>
<body>
  <div class="receipt">
    ${logoHtml}
    <div class="store-title center">${escapeHtml(data.billing.sellerLegalName)}</div>
    <div class="meta-line center">${escapeHtml(data.billing.sellerAddress)} • ${escapeHtml(data.helplineDisplay)}</div>
    ${complianceHtml}
    <hr class="hr-dashed" />
    <div class="flex-between doc-bar">
      <span>${data.billing.isGstInvoice ? 'TAX INVOICE' : 'CASH MEMO'}</span>
      <span>${escapeHtml(data.invoiceNo)}</span>
    </div>
    <div class="flex-between info-row">
      <span>${escapeHtml(data.shortDate)} ${escapeHtml(data.shortTime)}</span>
      <span>Ref:${escapeHtml(order.id)}</span>
    </div>
    <div class="flex-between info-row">
      <span>${escapeHtml(order.customerName)} (${escapeHtml(order.customerPhone)})</span>
      <span>POS:${escapeHtml(data.billing.placeOfSupply.stateCode)}</span>
    </div>
    ${addrOrSlotHtml}
    <hr class="hr-dashed" />
    <table class="items">
      <thead>
        <tr>
          <th class="col-item">ITEM</th>
          <th class="col-qty">QTY</th>
          <th class="col-rate">RATE</th>
          <th class="col-amt">AMT</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
      </tbody>
    </table>
    <hr class="hr-dashed" />
    ${subtotalDeliveryHtml}
    ${gstBlockHtml}
    <div class="flex-between total-banner">
      <span>TOTAL (${data.totalQty} ${qtyWord})</span>
      <span>₹${order.totalAmount.toFixed(2)}</span>
    </div>
    <div class="pay-line">${escapeHtml(data.paymentLine)}</div>
    <div class="footer">
      <div>Incl. all taxes • Opened goods non-returnable • E.&amp;O.E.</div>
      <div class="bold">Thank you! ${escapeHtml(data.billing.sellerLegalName)}</div>
    </div>
  </div>
</body>
</html>`;
}

/**
 * Prints an HTML document silently inside a zero-sized hidden iframe so Admin / Storefront chrome never bleeds into printouts
 * and thermal roll drivers (like Epson TM-T88IV) receive exact `@page` roll dimensions.
 */
export function printHtmlInHiddenIframe(html: string, waitForImages = false): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.style.opacity = '0';
  iframe.style.pointerEvents = 'none';

  let cleanedUp = false;
  let printTriggered = false;

  const cleanup = () => {
    if (cleanedUp) return;
    cleanedUp = true;
    try {
      if (iframe.parentNode) {
        iframe.parentNode.removeChild(iframe);
      }
    } catch {
      // Ignore cleanup race
    }
  };

  document.body.appendChild(iframe);

  const doc = iframe.contentDocument || iframe.contentWindow?.document;
  const win = iframe.contentWindow;
  if (!doc || !win) {
    cleanup();
    window.print();
    return;
  }

  doc.open();
  doc.write(html);
  doc.close();

  const triggerPrint = () => {
    if (printTriggered || cleanedUp) return;
    printTriggered = true;
    try {
      win.addEventListener('afterprint', cleanup, { once: true });
      win.focus();
      win.print();
    } catch {
      window.print();
    }
    window.setTimeout(cleanup, 60_000);
  };

  if (waitForImages) {
    const imgs = Array.from(doc.images || []);
    if (imgs.length > 0) {
      let pending = imgs.length;
      const doneOne = () => {
        pending -= 1;
        if (pending <= 0) {
          window.setTimeout(triggerPrint, 60);
        }
      };
      imgs.forEach((img) => {
        if (img.complete) {
          doneOne();
        } else {
          img.addEventListener('load', doneOne, { once: true });
          img.addEventListener('error', doneOne, { once: true });
        }
      });
      window.setTimeout(triggerPrint, 1200);
      return;
    }
  }

  window.setTimeout(triggerPrint, 80);
}

/**
 * 1-Click Epson TM-T88IV / Thermal POS receipt print directly from Admin Dashboard or InvoiceModal.
 */
export function printThermalReceipt(
  order: Order,
  settings?: MerchantSettings,
  overrides?: Partial<ThermalPrintOptions>
): void {
  const options = resolveThermalOptions(settings, overrides);
  const html = buildThermalReceiptHtml(order, settings, overrides);
  printHtmlInHiddenIframe(html, options.showLogo);
}

/**
 * Prints a compact ~4.5 cm calibration test slip to verify Epson TM-T88IV width, 0mm margins, and auto-cut position.
 */
export function printThermalTestSlip(
  settings?: MerchantSettings,
  overrides?: Partial<ThermalPrintOptions>
): void {
  const options = resolveThermalOptions(settings, overrides);
  const printableWidth = options.paperWidth === '58mm' ? '50mm' : '72mm';
  const rulerLabel = options.paperWidth === '58mm' ? '|<--- 50mm AREA --->|' : '|<------ 72mm PRINT AREA ------>|';
  const seller = escapeHtml((settings?.legalBusinessName || settings?.storeName || 'AyurSwift').trim());

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>TM-T88IV Test Slip</title>
<style>
  @page { size: ${options.paperWidth} auto; margin: 0mm; }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  html, body {
    margin: 0;
    padding: 0;
    width: ${options.paperWidth};
    height: auto;
    min-height: 0;
    background: #fff;
    color: #000;
    font-family: 'Consolas', 'Liberation Mono', 'Courier New', monospace;
    font-size: 9.5px;
    line-height: 1.2;
  }
  .slip { width: ${printableWidth}; margin: 0 auto; padding: 1.5mm 1mm; text-align: center; }
  .bold { font-weight: 700; }
  .hr { border: 0; border-top: 1px dashed #000; margin: 2.5px 0; }
  .edge { font-size: 8.5px; letter-spacing: -0.2px; white-space: nowrap; }
</style>
</head>
<body>
  <div class="slip">
    <div class="bold">${seller} • TM-T88IV TEST</div>
    <hr class="hr" />
    <div class="edge bold">${rulerLabel}</div>
    <div>Roll: ${options.paperWidth} | Eco: ${options.compactMode ? 'ON' : 'OFF'} | Addr: ${options.showAddress ? 'ON' : 'OFF'} | Logo: ${options.showLogo ? 'ON' : 'OFF'}</div>
    <hr class="hr" />
    <div class="bold">Margins: NONE • Headers/Footers: OFF</div>
    <div>Auto-cut should fire cleanly below this line.</div>
  </div>
</body>
</html>`;

  printHtmlInHiddenIframe(html, false);
}

/**
 * Prints the rendered A4 invoice container cleanly in an isolated iframe without exposing surrounding dashboard/storefront chrome.
 */
export function printA4ContainerCleanly(elementId: string, docTitle: string): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const target = document.getElementById(elementId);
  if (!target) {
    window.print();
    return;
  }

  const headStyles = Array.from(
    document.querySelectorAll('link[rel="stylesheet"], style')
  )
    .map((el) => el.outerHTML)
    .join('\n');

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(docTitle)}</title>
${headStyles}
<style>
  @page { size: A4 portrait; margin: 10mm; }
  html, body {
    background: #ffffff !important;
    color: #000000 !important;
    margin: 0 !important;
    padding: 0 !important;
  }
  #printable-bill-document {
    max-height: none !important;
    overflow: visible !important;
    padding: 0 !important;
    margin: 0 !important;
  }
</style>
</head>
<body>
  <div id="printable-bill-document">${target.innerHTML}</div>
</body>
</html>`;

  printHtmlInHiddenIframe(html, true);
}
