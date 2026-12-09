import { Product } from '@/types';

export interface InventoryCsvUpdateItem {
  productId: string;
  productName: string;
  patch: Partial<Pick<Product, 'agencyCostPrice' | 'mrp' | 'sellingPrice' | 'stockQuantity' | 'isLive'>>;
  changes: {
    field: 'agencyCostPrice' | 'mrp' | 'sellingPrice' | 'stockQuantity' | 'isLive';
    label: string;
    before: string | number | boolean;
    after: string | number | boolean;
  }[];
}

export interface InventoryCsvParseResult {
  updates: InventoryCsvUpdateItem[];
  unchangedCount: number;
  errors: string[];
}

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Exports current Admin inventory into a clean RFC-4180 CSV file suitable for Excel / Google Sheets bulk edits.
 */
export function exportInventoryToCsv(products: Product[]): string {
  const headers = [
    'id',
    'name',
    'brand',
    'category',
    'packSize',
    'agencyCostPrice',
    'mrp',
    'sellingPrice',
    'stockQuantity',
    'isLive',
  ];

  const rows = products.map((p) =>
    [
      p.id,
      p.name,
      p.brand,
      p.category,
      p.packSize,
      p.agencyCostPrice,
      p.mrp,
      p.sellingPrice,
      p.stockQuantity,
      p.isLive ? 'true' : 'false',
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  return [headers.join(','), ...rows].join('\r\n');
}

/**
 * RFC-4180 CSV line & cell parser supporting quoted commas and escaped double quotes.
 */
function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;
  const cleanText = text.replace(/^\uFEFF/, '');

  for (let i = 0; i < cleanText.length; i++) {
    const ch = cleanText[i];
    if (inQuotes) {
      if (ch === '"') {
        if (cleanText[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\r') {
      if (cleanText[i + 1] === '\n') i++;
      row.push(cell.trim());
      if (row.some((c) => c !== '')) rows.push(row);
      row = [];
      cell = '';
    } else if (ch === '\n') {
      row.push(cell.trim());
      if (row.some((c) => c !== '')) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  row.push(cell.trim());
  if (row.some((c) => c !== '')) rows.push(row);
  return rows;
}

function parseOptionalNonNegNumber(raw: string | undefined): number | null | 'INVALID' {
  if (raw === undefined || raw.trim() === '') return null;
  const num = Number(raw.replace(/[₹,\s]/g, ''));
  if (!Number.isFinite(num) || num < 0) return 'INVALID';
  return num;
}

function parseOptionalBool(raw: string | undefined): boolean | null | 'INVALID' {
  if (raw === undefined || raw.trim() === '') return null;
  const v = raw.trim().toLowerCase();
  if (v === 'true' || v === '1' || v === 'yes' || v === 'live') return true;
  if (v === 'false' || v === '0' || v === 'no' || v === 'hidden') return false;
  return 'INVALID';
}

/**
 * Parses an edited inventory CSV and computes validated per-SKU diffs against existing catalog products.
 */
export function parseInventoryCsvUpdates(
  csvText: string,
  existingProducts: Product[]
): InventoryCsvParseResult {
  const rows = parseCsvRows(csvText);
  if (rows.length < 2) {
    return {
      updates: [],
      unchangedCount: 0,
      errors: ['CSV must include a header row and at least one product row.'],
    };
  }

  const headerMap = new Map<string, number>();
  rows[0].forEach((h, idx) => {
    headerMap.set(h.toLowerCase().replace(/[^a-z0-9]/g, ''), idx);
  });

  const col = (...names: string[]): number => {
    for (const n of names) {
      const idx = headerMap.get(n);
      if (idx !== undefined) return idx;
    }
    return -1;
  };

  const idIdx = col('id', 'productid', 'sku');
  const nameIdx = col('name', 'productname', 'medicinename');
  const costIdx = col('agencycostprice', 'cost', 'costprice');
  const mrpIdx = col('mrp');
  const sellIdx = col('sellingprice', 'price', 'sellprice');
  const stockIdx = col('stockquantity', 'stock', 'qty', 'quantity');
  const liveIdx = col('islive', 'live', 'status');

  if (idIdx === -1 && nameIdx === -1) {
    return {
      updates: [],
      unchangedCount: 0,
      errors: ['CSV header must contain an "id" or "name" column.'],
    };
  }

  const byId = new Map(existingProducts.map((p) => [p.id.trim(), p]));
  const byName = new Map(existingProducts.map((p) => [p.name.trim().toLowerCase(), p]));

  const updates: InventoryCsvUpdateItem[] = [];
  const errors: string[] = [];
  let unchangedCount = 0;

  for (let r = 1; r < rows.length; r++) {
    const cells = rows[r];
    const rowNum = r + 1;
    const rawId = idIdx >= 0 ? (cells[idIdx] || '').trim() : '';
    const rawName = nameIdx >= 0 ? (cells[nameIdx] || '').trim() : '';

    const product =
      (rawId ? byId.get(rawId) : undefined) ||
      (rawName ? byName.get(rawName.toLowerCase()) : undefined);

    if (!product) {
      errors.push(`Row ${rowNum}: Unknown SKU "${rawId || rawName || '(empty)'}" — skipped.`);
      continue;
    }

    const parsedCost = costIdx >= 0 ? parseOptionalNonNegNumber(cells[costIdx]) : null;
    const parsedMrp = mrpIdx >= 0 ? parseOptionalNonNegNumber(cells[mrpIdx]) : null;
    const parsedSell = sellIdx >= 0 ? parseOptionalNonNegNumber(cells[sellIdx]) : null;
    const parsedStock = stockIdx >= 0 ? parseOptionalNonNegNumber(cells[stockIdx]) : null;
    const parsedLive = liveIdx >= 0 ? parseOptionalBool(cells[liveIdx]) : null;

    if (
      parsedCost === 'INVALID' ||
      parsedMrp === 'INVALID' ||
      parsedSell === 'INVALID' ||
      parsedStock === 'INVALID' ||
      parsedLive === 'INVALID'
    ) {
      errors.push(`Row ${rowNum} (${product.name}): Invalid number or boolean value — skipped.`);
      continue;
    }

    const nextCost = parsedCost !== null ? Math.round(parsedCost * 100) / 100 : product.agencyCostPrice;
    const nextMrp = parsedMrp !== null ? Math.round(parsedMrp * 100) / 100 : product.mrp;
    const nextSell = parsedSell !== null ? Math.round(parsedSell * 100) / 100 : product.sellingPrice;
    const nextStock = parsedStock !== null ? Math.floor(parsedStock) : product.stockQuantity;
    const nextLive =
      parsedLive !== null ? (nextStock === 0 ? false : parsedLive) : nextStock === 0 ? false : product.isLive;

    if (nextMrp > 0 && nextSell > nextMrp) {
      errors.push(
        `Row ${rowNum} (${product.name}): Selling price (₹${nextSell}) cannot exceed MRP (₹${nextMrp}).`
      );
      continue;
    }

    const patch: InventoryCsvUpdateItem['patch'] = {};
    const changes: InventoryCsvUpdateItem['changes'] = [];

    if (nextCost !== product.agencyCostPrice) {
      patch.agencyCostPrice = nextCost;
      changes.push({ field: 'agencyCostPrice', label: 'Cost', before: product.agencyCostPrice, after: nextCost });
    }
    if (nextMrp !== product.mrp) {
      patch.mrp = nextMrp;
      changes.push({ field: 'mrp', label: 'MRP', before: product.mrp, after: nextMrp });
    }
    if (nextSell !== product.sellingPrice) {
      patch.sellingPrice = nextSell;
      changes.push({ field: 'sellingPrice', label: 'Sell', before: product.sellingPrice, after: nextSell });
    }
    if (nextStock !== product.stockQuantity) {
      patch.stockQuantity = nextStock;
      changes.push({ field: 'stockQuantity', label: 'Stock', before: product.stockQuantity, after: nextStock });
    }
    if (nextLive !== product.isLive) {
      patch.isLive = nextLive;
      changes.push({ field: 'isLive', label: 'Live', before: product.isLive, after: nextLive });
    }

    if (changes.length === 0) {
      unchangedCount++;
    } else {
      updates.push({
        productId: product.id,
        productName: product.name,
        patch,
        changes,
      });
    }
  }

  return { updates, unchangedCount, errors };
}
