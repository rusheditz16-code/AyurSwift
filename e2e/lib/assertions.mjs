import assert from 'node:assert/strict';
import sharp from 'sharp';
import { BUDGETS } from './config.mjs';

export async function assertSquareUniformImage(page, {
  containerSelector,
  imgSelector = 'img',
  label = containerSelector,
  requireAtLeastOneImg = false,
  requireSquareNatural = true,
  allowZeroMatches = false,
}) {
  const results = await page.evaluate(
    ({ cSel, iSel }) => {
      const containers = [...document.querySelectorAll(cSel)];
      return containers.map((container, idx) => {
        const rect = container.getBoundingClientRect();
        const style = getComputedStyle(container);
        const visible =
          style.display !== 'none' &&
          style.visibility !== 'hidden' &&
          rect.width > 0 &&
          rect.height > 0;
        const img = container.querySelector(iSel);
        const imgInfo = img
          ? {
              src: img.getAttribute('src') || '',
              complete: img.complete,
              naturalWidth: img.naturalWidth,
              naturalHeight: img.naturalHeight,
              objectFit: getComputedStyle(img).objectFit,
              rectWidth: img.getBoundingClientRect().width,
              rectHeight: img.getBoundingClientRect().height,
            }
          : null;
        return {
          idx,
          visible,
          width: rect.width,
          height: rect.height,
          ratio: rect.height > 0 ? rect.width / rect.height : 0,
          img: imgInfo,
        };
      });
    },
    { cSel: containerSelector, iSel: imgSelector }
  );

  const visibleItems = results.filter((r) => r.visible);
  if (!allowZeroMatches) {
    assert.ok(
      visibleItems.length > 0,
      `[${label}] Expected at least 1 visible container matching "${containerSelector}", found 0 (total matched: ${results.length})`
    );
  }

  let imgCount = 0;
  for (const item of visibleItems) {
    assert.ok(
      Math.abs(item.ratio - 1.0) <= BUDGETS.imageAspectTolerance,
      `[${label}] Container #${item.idx} is not 1:1 square: ${item.width.toFixed(1)}x${item.height.toFixed(1)} (ratio=${item.ratio.toFixed(3)})`
    );

    if (item.img) {
      imgCount += 1;
      assert.equal(
        item.img.objectFit,
        'contain',
        `[${label}] Image #${item.idx} (${item.img.src}) must use object-fit: contain, got "${item.img.objectFit}"`
      );
      if (
        requireSquareNatural &&
        item.img.src.includes('/api/product-image/') &&
        item.img.complete
      ) {
        assert.ok(
          item.img.naturalWidth >= BUDGETS.minSquareNaturalPx &&
            item.img.naturalHeight >= BUDGETS.minSquareNaturalPx,
          `[${label}] Image #${item.idx} (${item.img.src}) natural size ${item.img.naturalWidth}x${item.img.naturalHeight} is below ${BUDGETS.minSquareNaturalPx}px`
        );
        const natRatio = item.img.naturalWidth / item.img.naturalHeight;
        assert.ok(
          Math.abs(natRatio - 1.0) <= BUDGETS.imageAspectTolerance,
          `[${label}] Image #${item.idx} (${item.img.src}) natural dimensions are non-square: ${item.img.naturalWidth}x${item.img.naturalHeight} (ratio=${natRatio.toFixed(3)})`
        );
      }
    }
  }

  if (requireAtLeastOneImg) {
    assert.ok(
      imgCount > 0,
      `[${label}] Expected at least 1 rendered <img> inside "${containerSelector}", found 0`
    );
  }

  return { checkedContainers: visibleItems.length, checkedImages: imgCount };
}

export async function assertRowUniformity(page, {
  cardSelector,
  stageSelector,
  label = cardSelector,
}) {
  const rows = await page.evaluate(
    ({ cSel, sSel }) => {
      const cards = [...document.querySelectorAll(cSel)].filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0;
      });
      const rowMap = new Map();
      for (const card of cards) {
        const cr = card.getBoundingClientRect();
        const stage = card.querySelector(sSel);
        const sr = stage ? stage.getBoundingClientRect() : null;
        const rowKey = Math.round(cr.top / 4);
        if (!rowMap.has(rowKey)) rowMap.set(rowKey, []);
        rowMap.get(rowKey).push({
          cardHeight: cr.height,
          cardWidth: cr.width,
          stageHeight: sr ? sr.height : null,
          stageWidth: sr ? sr.width : null,
        });
      }
      return [...rowMap.entries()].map(([rowKey, items]) => ({ rowKey, items }));
    },
    { cSel: cardSelector, sSel: stageSelector }
  );

  assert.ok(rows.length > 0, `[${label}] No visible cards found for "${cardSelector}"`);

  for (const row of rows) {
    if (row.items.length < 2) continue;
    const cardHeights = row.items.map((i) => i.cardHeight);
    const cardVar = Math.max(...cardHeights) - Math.min(...cardHeights);
    assert.ok(
      cardVar <= BUDGETS.rowHeightVariancePx,
      `[${label}] Row ${row.rowKey} card height variance ${cardVar.toFixed(1)}px exceeds ${BUDGETS.rowHeightVariancePx}px (${cardHeights.map((h) => h.toFixed(1)).join(', ')})`
    );

    const stageHeights = row.items.map((i) => i.stageHeight).filter((h) => h !== null);
    if (stageHeights.length >= 2) {
      const stageVar = Math.max(...stageHeights) - Math.min(...stageHeights);
      assert.ok(
        stageVar <= BUDGETS.rowHeightVariancePx,
        `[${label}] Row ${row.rowKey} stage height variance ${stageVar.toFixed(1)}px exceeds ${BUDGETS.rowHeightVariancePx}px (${stageHeights.map((h) => h.toFixed(1)).join(', ')})`
      );
    }
  }
}

export async function verifyProductImageEndpointWithSharp(baseUrl, imagePaths) {
  assert.ok(imagePaths.length > 0, 'Expected at least 1 /api/product-image/ URL to verify');
  const results = [];
  for (const imgPath of imagePaths) {
    const url = imgPath.startsWith('http') ? imgPath : `${baseUrl}${imgPath}`;
    const res = await fetch(url);
    assert.equal(res.status, 200, `Expected 200 OK for ${imgPath}, got ${res.status}`);
    const ct = res.headers.get('content-type') || '';
    assert.match(ct, /^image\/(webp|png|jpeg)/i, `Unexpected Content-Type for ${imgPath}: ${ct}`);
    const cc = res.headers.get('cache-control') || '';
    assert.match(cc, /immutable/i, `Expected immutable Cache-Control for ${imgPath}, got "${cc}"`);

    const buf = Buffer.from(await res.arrayBuffer());
    const meta = await sharp(buf).metadata();
    assert.ok(
      meta.width >= BUDGETS.minApiSquareNaturalPx && meta.height >= BUDGETS.minApiSquareNaturalPx,
      `${imgPath} dimensions ${meta.width}x${meta.height} must be >= ${BUDGETS.minApiSquareNaturalPx}px`
    );
    const ratio = meta.width / meta.height;
    assert.ok(
      Math.abs(ratio - 1.0) <= BUDGETS.imageAspectTolerance,
      `${imgPath} is not 1:1 square: ${meta.width}x${meta.height} (ratio=${ratio.toFixed(3)})`
    );
    results.push({ imgPath, width: meta.width, height: meta.height, format: meta.format, bytes: buf.byteLength });
  }
  return results;
}

export async function assertNoHorizontalOverflow(page, label = 'viewport') {
  const { scrollWidth, clientWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  assert.ok(
    scrollWidth <= clientWidth + 1,
    `[${label}] Horizontal overflow detected: scrollWidth=${scrollWidth} > clientWidth=${clientWidth}`
  );
}

export function assertZeroRuntimeErrors(page, allowConsolePatterns = []) {
  assert.equal(
    page.errors.length,
    0,
    `Uncaught runtime page errors: ${page.errors.join(' | ')}`
  );
  const unexpectedConsole = page.consoleErrors.filter(
    (msg) => !allowConsolePatterns.some((re) => re.test(msg))
  );
  assert.equal(
    unexpectedConsole.length,
    0,
    `Unexpected console errors: ${unexpectedConsole.join(' | ')}`
  );
}

export function assertR4Safety(tracker, contextLabel = 'test') {
  assert.equal(
    tracker.uninterceptedMutations.length,
    0,
    `[${contextLabel}] R4 VIOLATION: Un-intercepted mutating requests detected: ${JSON.stringify(tracker.uninterceptedMutations)}`
  );
  assert.equal(
    tracker.forbiddenExternalHosts.length,
    0,
    `[${contextLabel}] R4 VIOLATION: Forbidden external host requests detected: ${JSON.stringify(tracker.forbiddenExternalHosts)}`
  );
}
