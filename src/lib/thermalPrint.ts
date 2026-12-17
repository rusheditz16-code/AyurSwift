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
    settings?.thermalShowLogo !== undefined ? Boolean(settings.thermalShowLogo) : true;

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

  const baseMm = compactMode ? 48 : 62;
  const logoMm = showLogo ? 14 : 0;
  const addressMm = showAddress ? (paperWidth === '58mm' ? 10 : 7) : 0;
  const gstMm = data.billing.isGstInvoice ? (compactMode ? 9 : 14) : 0;
  const deliveryMm = order.deliveryFee > 0 ? (compactMode ? 4 : 7) : compactMode ? 0 : 7;
  const wrapThreshold = paperWidth === '58mm' ? 20 : 30;

  const itemsMm = data.lines.reduce((acc, ln) => {
    const rowBase = compactMode ? 4.8 : 6.2;
    const wrapMm = ln.label.length > wrapThreshold ? 3.5 : 0;
    const subMm = ln.subInfo ? 3.2 : 0;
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
  const is58 = paperWidth === '58mm';
  const printableWidth = is58 ? '50mm' : '72mm';
  const titleSize = is58 ? '13px' : compactMode ? '15.5px' : '16.5px';
  const baseFont = is58 ? '10px' : compactMode ? '11px' : '12px';
  const paddingCss = compactMode ? '0.8mm 0.5mm 1.5mm' : '1.5mm 1mm 2.5mm';

  const logoBlockHtml = showLogo
    ? `<div class="center" style="margin-bottom:4px;-webkit-font-smoothing:none;">
        <div style="display:inline-flex;align-items:center;justify-content:center;gap:${is58 ? '6px' : '8px'};padding:2px 6px;border-bottom:2px solid #000000;">
          <svg xmlns="http://www.w3.org/2000/svg" width="${is58 ? '28' : '34'}" height="${is58 ? '28' : '34'}" viewBox="0 0 40 40" fill="none" shape-rendering="geometricPrecision" style="display:block;flex-shrink:0;">
            <circle cx="20" cy="20" r="17.5" stroke="#000000" stroke-width="3.2" />
            <path d="M20 8.5C13.8 12.2 10.8 17.8 12.2 25.2C16.8 24.2 20.8 20.8 23.2 16.2C21.5 22 17.8 26.8 13 29.2C17.2 31.4 23.8 30.6 27.4 25.6C30.8 20.8 29.6 13 20 8.5Z" fill="#000000" />
            <path d="M12.5 29L24 15.5" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" />
          </svg>
          <div style="text-align:left;line-height:1;">
            <div style="font-family:Arial,Helvetica,sans-serif;font-size:${is58 ? '19px' : '24px'};font-weight:900;letter-spacing:1.2px;color:#000000;">AYURSWIFT</div>
            <div style="font-family:Arial,Helvetica,sans-serif;font-size:${is58 ? '7px' : '8px'};font-weight:900;letter-spacing:1.6px;text-transform:uppercase;color:#000000;margin-top:2px;">TRADITION MEETS SPEED</div>
          </div>
        </div>
      </div>`
    : `<div class="store-title center">${escapeHtml(data.billing.sellerLegalName)}</div>`;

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
    font-family: 'Arial', 'Segoe UI', 'Helvetica Neue', sans-serif;
    font-weight: 700;
    font-size: ${baseFont};
    line-height: 1.2;
    font-variant-numeric: tabular-nums;
    -webkit-font-smoothing: none;
    text-rendering: geometricPrecision;
  }
  .receipt {
    width: ${printableWidth};
    margin: 0 auto;
    padding: ${paddingCss};
    background: #fff;
    color: #000;
  }
  .center { text-align: center; }
  .bold { font-weight: 900; }
  .logo-wrap { margin-bottom: 2px; }
  .logo { max-height: 24px; width: auto; filter: grayscale(100%) contrast(250%); }
  .store-title {
    font-size: ${titleSize};
    font-weight: 900;
    text-transform: uppercase;
    letter-spacing: 0.1px;
    line-height: 1.12;
  }
  .meta-line {
    font-size: ${is58 ? '9.5px' : compactMode ? '10.5px' : '11px'};
    font-weight: 700;
    line-height: 1.18;
    margin-top: 1.5px;
  }
  .hr-dashed {
    border: 0;
    border-top: 1.5px dashed #000;
    margin: ${compactMode ? '2.5px 0' : '3.5px 0'};
  }
  .flex-between {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 4px;
  }
  .doc-bar {
    font-size: ${is58 ? '11px' : compactMode ? '12.5px' : '13px'};
    font-weight: 900;
    letter-spacing: 0.1px;
  }
  .info-row {
    font-size: ${is58 ? '9.5px' : compactMode ? '10.5px' : '11px'};
    font-weight: 700;
    line-height: 1.2;
  }
  .addr-line {
    font-size: ${is58 ? '9.5px' : compactMode ? '10.5px' : '11px'};
    font-weight: 700;
    line-height: 1.18;
    margin-top: 1.5px;
    word-break: break-word;
  }
  table.items {
    width: 100%;
    border-collapse: collapse;
    margin-top: 1px;
  }
  table.items th {
    font-size: ${is58 ? '9.5px' : '10.5px'};
    font-weight: 900;
    text-align: left;
    padding: 1.5px 0 2.5px;
    border-bottom: 1.5px dashed #000;
  }
  table.items td {
    font-size: ${is58 ? '10.5px' : compactMode ? '12px' : '12.5px'};
    font-weight: 700;
    vertical-align: top;
    padding: ${compactMode ? '1.8px 0' : '2.5px 0'};
    line-height: 1.18;
  }
  .col-item { width: 52%; padding-right: 4px; word-break: break-word; }
  .col-qty { width: 11%; text-align: center !important; white-space: nowrap; }
  .col-rate { width: 16%; text-align: right !important; white-space: nowrap; }
  .col-amt { width: 21%; text-align: right !important; font-weight: 900; white-space: nowrap; }
  .sub-info {
    font-size: 9.5px;
    font-weight: 700;
    line-height: 1.12;
    margin-top: 1px;
  }
  .mini-row {
    font-size: ${is58 ? '10px' : '11px'};
    font-weight: 700;
    margin-bottom: 1.5px;
  }
  .mini-line {
    font-size: ${is58 ? '9px' : '10px'};
    font-weight: 700;
    line-height: 1.15;
    margin: 1.5px 0;
  }
  .total-banner {
    border-top: 2px solid #000;
    border-bottom: 2px solid #000;
    padding: ${compactMode ? '2.5px 0' : '3.5px 0'};
    margin: ${compactMode ? '2.5px 0' : '3.5px 0'};
    font-size: ${is58 ? '13.5px' : '15.5px'};
    font-weight: 900;
  }
  .pay-line {
    font-size: ${is58 ? '10px' : '11.5px'};
    font-weight: 800;
    text-align: center;
    margin: 2px 0;
  }
  .footer {
    font-size: 9.5px;
    font-weight: 700;
    line-height: 1.18;
    text-align: center;
    border-top: 1.5px dashed #000;
    padding-top: 2.5px;
    margin-top: 2.5px;
  }
</style>
</head>
<body>
  <div class="receipt">
    ${logoBlockHtml}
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
    font-family: 'Arial', 'Segoe UI', 'Helvetica Neue', sans-serif;
    font-weight: 800;
    font-size: 11.5px;
    line-height: 1.22;
    -webkit-font-smoothing: none;
    text-rendering: geometricPrecision;
  }
  .slip { width: ${printableWidth}; margin: 0 auto; padding: 1mm 0.5mm; text-align: center; }
  .bold { font-weight: 900; font-size: 13px; }
  .hr { border: 0; border-top: 1.5px dashed #000; margin: 3px 0; }
  .edge { font-size: 10.5px; font-weight: 900; letter-spacing: -0.2px; white-space: nowrap; }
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
