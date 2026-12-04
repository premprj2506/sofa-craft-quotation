import { num } from './formatters.js';

export const BED_INCHES_PER_METER = 39;
export const BED_PANO_INCHES = 54;
export const BED_STRIP_WIDTH_ALLOWANCE = 5;
export const BED_ALLOWANCE_SIMPLE = 12;
export const BED_ALLOWANCE_LINING = 22;

export const BED_FOAM1_SHEET_WIDTH = 36;
export const BED_FOAM1_SHEET_LENGTH = 72;
export const BED_FOAM1_SHEET_SQIN =
  BED_FOAM1_SHEET_WIDTH * BED_FOAM1_SHEET_LENGTH; // 2592 sq.in (3 x 6 ft)
export const BED_FOAM1_PIECE_ALLOWANCE = 5;

export const BED_FEVICOL_PER_BED = 1; // 1 Liter per bed
export const BED_STAPLER_PER_BED = 2; // 2 Boxes per bed

// Bedback Constants
export const BEDBACK_KAPAD_ALLOWANCE = 4; // +4" on width & height
export const BEDBACK_TANKA_OUTER_ALLOWANCE = 4; // 4" top/bottom/left/right
export const BEDBACK_TANKA_SEAM_ALLOWANCE = 1.5; // 1.5" seam between grid boxes
export const BEDBACK_FOAM2_SIDHO_ALLOWANCE = 5; // +5" H & W
export const BEDBACK_FOAM2_BHAG_ALLOWANCE = 10; // +10" H & W
export const BEDBACK_FEVICOL_PER_UNIT = 1; // 1 Liter per bedback
export const BEDBACK_STAPLER_PER_UNIT = 1; // 1 Box per bedback

export const BEDBACK_FOAM2_SHEETS = [
  { id: '3x6', label: '3 × 6', sqft: 18, sqin: 36 * 72 },
  { id: '6x5', label: '6 × 5', sqft: 30, sqin: 72 * 60 },
  { id: '6x6', label: '6 × 6', sqft: 36, sqin: 72 * 72 },
];

export function round2(val) {
  return Math.round(num(val) * 100) / 100;
}

export function roundUpToHalf(val) {
  const n = Math.max(0, num(val));
  if (n <= 0) return 0;
  return Math.ceil(n * 2 - 1e-9) / 2;
}

/**
 * Splits any rectangle whose across-pano dimension exceeds panoWidth into joined strips (સાંધા).
 * If allowRotation is true and rotating makes it fit without splitting, picks the cleaner orientation.
 */
function splitToPanoStrips(rect, panoWidth, allowRotation) {
  const w = Math.max(0, num(rect.width));
  const h = Math.max(0, num(rect.height));
  if (w <= 0 || h <= 0) return [];

  // Default upright orientation: height runs across panoWidth, width runs along roll length
  let across = h;
  let along = w;
  let rotated = false;

  if (allowRotation) {
    // If upright exceeds panoWidth while rotated fits <= panoWidth, prefer rotated
    if (h > panoWidth && w <= panoWidth) {
      across = w;
      along = h;
      rotated = true;
    }
  }

  if (across <= panoWidth) {
    return [
      {
        label: rect.label,
        source: rect.source || 'bedback',
        width: w,
        height: h,
        across,
        along,
        rotated,
        isSplit: false,
      },
    ];
  }

  // If allowRotation is true, compare strip count upright vs rotated
  if (allowRotation) {
    const uprightStrips = Math.ceil(h / panoWidth);
    const rotatedStrips = Math.ceil(w / panoWidth);
    if (rotatedStrips * h < uprightStrips * w) {
      across = w;
      along = h;
      rotated = true;
    }
  }

  const strips = [];
  let rem = across;
  let partIdx = 1;
  while (rem > 0.001) {
    const take = Math.min(panoWidth, round2(rem));
    strips.push({
      label: `${rect.label} (સાંધો ${partIdx})`,
      source: rect.source || 'bedback',
      width: w,
      height: h,
      across: take,
      along,
      rotated,
      isSplit: true,
    });
    rem = round2(rem - take);
    partIdx += 1;
  }
  return strips;
}

/**
 * Runs a fast deterministic 2D free-pocket packer for an unlimited-length roll of width `panoWidth`.
 * Keeps exact piece order and tries optional 90-degree rotations when `allowRotation` is true.
 */
function runPocketPacking(
  orderedItems,
  panoWidth,
  allowRotation,
  preserveShelfOrientation = false
) {
  // Free leftover pockets side-by-side: { x, y, w (across), h (along) }
  const pockets = [];
  const placements = [];
  let totalAlong = 0;

  const tryFitInPocket = (a, l) => {
    let bestIdx = -1;
    let bestScore = Infinity;
    for (let i = 0; i < pockets.length; i += 1) {
      const p = pockets[i];
      if (a <= p.w + 1e-6 && l <= p.h + 1e-6) {
        // Prefer tightest width & shortest wasted pocket height
        const score = (p.w - a) * 1000 + (p.h - l);
        if (score < bestScore) {
          bestScore = score;
          bestIdx = i;
        }
      }
    }
    return bestIdx;
  };

  orderedItems.forEach((item, idx) => {
    let chosenA = item.across;
    let chosenL = item.along;
    let chosenRot = Boolean(item.rotated);

    // Check candidate orientations
    const candidates = [{ a: item.across, l: item.along, rot: Boolean(item.rotated) }];
    if (allowRotation && item.along <= panoWidth && item.along !== item.across) {
      candidates.push({ a: item.along, l: item.across, rot: !item.rotated });
    }

    let placed = false;
    // Pass 1: try fitting inside an existing leftover pocket
    let bestCand = null;
    let bestPocketIdx = -1;
    let bestPocketScore = Infinity;
    candidates.forEach((c) => {
      const pIdx = tryFitInPocket(c.a, c.l);
      if (pIdx >= 0) {
        const p = pockets[pIdx];
        const score = c.l * 0.5 + (p.w - c.a) * 10 + (p.h - c.l);
        if (score < bestPocketScore) {
          bestPocketScore = score;
          bestPocketIdx = pIdx;
          bestCand = c;
        }
      }
    });

    if (bestPocketIdx >= 0 && bestCand) {
      const p = pockets.splice(bestPocketIdx, 1)[0];
      const { a, l, rot } = bestCand;
      placements.push({
        label: item.label,
        source: item.source,
        across: round2(a),
        along: round2(l),
        x: round2(p.x),
        y: round2(p.y),
        rotated: rot,
        isSplit: item.isSplit,
      });

      // Split remaining pocket (Guillotine: split to maximize larger usable area)
      const rightW = round2(p.w - a);
      const bottomH = round2(p.h - l);
      if (rightW >= bottomH) {
        if (rightW > 0.01) pockets.push({ x: p.x + a, y: p.y, w: rightW, h: p.h });
        if (bottomH > 0.01) pockets.push({ x: p.x, y: p.y + l, w: a, h: bottomH });
      } else {
        if (bottomH > 0.01) pockets.push({ x: p.x, y: p.y + l, w: p.w, h: bottomH });
        if (rightW > 0.01) pockets.push({ x: p.x + a, y: p.y, w: rightW, h: l });
      }
      placed = true;
    }

    if (!placed) {
      // When opening a new full-width shelf, use remaining matching-item lookahead
      // to decide whether wide-batch rotation beats short-along upright placement
      if (!preserveShelfOrientation && candidates.length > 1) {
        let sameRemaining = 1;
        for (let j = idx + 1; j < orderedItems.length; j += 1) {
          const nxt = orderedItems[j];
          if (
            Math.abs(nxt.across - item.across) < 0.01 &&
            Math.abs(nxt.along - item.along) < 0.01
          ) {
            sameRemaining += 1;
          }
        }
        const costForCandidate = (c) => {
          const perRow = Math.max(1, Math.floor(panoWidth / c.a));
          const used = Math.min(perRow, sameRemaining);
          return c.l / used;
        };
        const sorted = [...candidates].sort(
          (c1, c2) => costForCandidate(c1) - costForCandidate(c2) || c1.l - c2.l
        );
        chosenA = sorted[0].a;
        chosenL = sorted[0].l;
        chosenRot = sorted[0].rot;
      }

      const startY = totalAlong;
      totalAlong = round2(totalAlong + chosenL);
      placements.push({
        label: item.label,
        source: item.source,
        across: round2(chosenA),
        along: round2(chosenL),
        x: 0,
        y: round2(startY),
        rotated: chosenRot,
        isSplit: item.isSplit,
      });
      const remW = round2(panoWidth - chosenA);
      if (remW > 0.01) {
        pockets.push({ x: chosenA, y: startY, w: remW, h: chosenL });
      }
    }
  });

  // Group placements into visual cutting rows (by y-band overlap or shelf start) for clear reporting
  const sortedPlacements = [...placements].sort((a, b) => a.y - b.y || a.x - b.x);
  const cuttingRows = [];
  sortedPlacements.forEach((pl) => {
    const existingRow = cuttingRows.find(
      (r) => pl.y >= r.yStart - 0.01 && pl.y < r.yEnd - 0.01
    );
    if (existingRow) {
      existingRow.pieces.push(pl);
      existingRow.yEnd = Math.max(existingRow.yEnd, round2(pl.y + pl.along));
      existingRow.alongInches = round2(existingRow.yEnd - existingRow.yStart);
      existingRow.meters = round2(existingRow.alongInches / BED_INCHES_PER_METER);
    } else {
      const yEnd = round2(pl.y + pl.along);
      cuttingRows.push({
        rowNo: cuttingRows.length + 1,
        yStart: pl.y,
        yEnd,
        alongInches: pl.along,
        meters: round2(pl.along / BED_INCHES_PER_METER),
        pieces: [pl],
      });
    }
  });

  return {
    totalInches: round2(totalAlong),
    meters: round2(totalAlong / BED_INCHES_PER_METER),
    placements: sortedPlacements,
    cuttingRows,
  };
}

/**
 * Compresses identical cutting rows and identical pieces inside each row
 * so UI, WhatsApp, and PDF stay concise (e.g., 12 identical 30"x10" strips -> 1 grouped entry).
 */
export function groupCuttingRows(cuttingRows = []) {
  if (!Array.isArray(cuttingRows) || cuttingRows.length === 0) return [];

  const compressedRows = cuttingRows.map((row) => {
    const pieceGroupsMap = new Map();
    (row.pieces || []).forEach((p) => {
      const key = `${p.source || ''}|${p.across}|${p.along}|${p.rotated ? 1 : 0}`;
      const existing = pieceGroupsMap.get(key);
      if (existing) {
        existing.count += 1;
        existing.labels.push(p.label);
      } else {
        pieceGroupsMap.set(key, {
          source: p.source,
          across: p.across,
          along: p.along,
          rotated: Boolean(p.rotated),
          count: 1,
          labels: [p.label],
        });
      }
    });

    const compressedPieces = Array.from(pieceGroupsMap.values()).map((g) => ({
      source: g.source,
      across: g.across,
      along: g.along,
      rotated: g.rotated,
      countPerRow: g.count,
      label: g.count === 1 ? g.labels[0] : `${g.count} × ભાગ`,
    }));

    const sig = `${row.alongInches}::${compressedPieces
      .map(
        (cp) =>
          `${cp.source || ''}:${cp.countPerRow}:${cp.across}x${cp.along}:${cp.rotated ? 1 : 0}`
      )
      .sort()
      .join('|')}`;

    return {
      rowNo: row.rowNo,
      alongInches: row.alongInches,
      compressedPieces,
      sig,
    };
  });

  const grouped = [];
  const sigMap = new Map();

  compressedRows.forEach((cr) => {
    const existing = sigMap.get(cr.sig);
    if (existing) {
      existing.repeatCount += 1;
      existing.totalAlongInches = round2(existing.repeatCount * existing.alongInches);
      existing.totalMeters = round2(existing.totalAlongInches / BED_INCHES_PER_METER);
      existing.pieces = existing.pieces.map((p) => ({
        ...p,
        totalCount: p.countPerRow * existing.repeatCount,
      }));
    } else {
      const entry = {
        groupNo: grouped.length + 1,
        startRowNo: cr.rowNo,
        repeatCount: 1,
        alongInches: cr.alongInches,
        totalAlongInches: cr.alongInches,
        metersPerRow: round2(cr.alongInches / BED_INCHES_PER_METER),
        totalMeters: round2(cr.alongInches / BED_INCHES_PER_METER),
        pieces: cr.compressedPieces.map((p) => ({
          ...p,
          totalCount: p.countPerRow,
        })),
      };
      sigMap.set(cr.sig, entry);
      grouped.push(entry);
    }
  });

  return grouped;
}

/**
 * Multi-heuristic 2D packing inside `panoWidth` (default 54").
 * Evaluates multiple sort heuristics (and column-lane nesting for Leather) and picks shortest roll length.
 */
export function packRectanglesIntoPano(
  rectangles,
  panoWidth = BED_PANO_INCHES,
  allowRotation = false
) {
  if (!Array.isArray(rectangles) || rectangles.length === 0) {
    return {
      totalInches: 0,
      meters: 0,
      placements: [],
      cuttingRows: [],
      strips: [],
    };
  }

  const strips = rectangles.flatMap((rect) =>
    splitToPanoStrips(rect, panoWidth, allowRotation)
  );
  if (strips.length === 0) {
    return {
      totalInches: 0,
      meters: 0,
      placements: [],
      cuttingRows: [],
      strips: [],
    };
  }

  const sorters = [
    (a, b) => b.along - a.along || b.across - a.across,
    (a, b) => b.across - a.across || b.along - a.along,
    (a, b) => b.across * b.along - a.across * a.along,
    (a, b) => Math.max(b.across, b.along) - Math.max(a.across, a.along),
  ];

  let best = null;
  const evalCandidate = (list, rot, preserveShelf = false) => {
    const res = runPocketPacking(list, panoWidth, rot, preserveShelf);
    if (!best || res.totalInches < best.totalInches) {
      best = res;
    }
  };

  sorters.forEach((cmp) => {
    evalCandidate([...strips].sort(cmp), allowRotation, false);
  });

  // For Leather (allowRotation), also evaluate shelf-preserving & narrow-across permutations
  if (allowRotation) {
    const rotatedAll = strips.map((s) =>
      s.along <= panoWidth
        ? { ...s, across: s.along, along: s.across, rotated: !s.rotated }
        : s
    );
    const narrowAcross = strips.map((s) =>
      s.along <= panoWidth && s.along < s.across
        ? { ...s, across: s.along, along: s.across, rotated: !s.rotated }
        : s
    );
    [rotatedAll, narrowAcross].forEach((variant) => {
      sorters.forEach((cmp) => {
        evalCandidate([...variant].sort(cmp), true, true);
      });
    });
  }

  return {
    ...best,
    groupedRows: groupCuttingRows(best.cuttingRows),
    strips,
  };
}

/**
 * Calculates bed upholstery material requirements (3 sides: Left, Right, Footboard/Middle).
 */
export function calculateBedMaterial({
  lengthFt = 6,
  widthFt = 5,
  lengthInches: rawLengthInches,
  widthInches: rawWidthInches,
  pattaHeightInches = 13,
  designType = 'simple',
  bedCount = 1,
  panoInches = BED_PANO_INCHES,
} = {}) {
  const hasExplicitL = rawLengthInches !== undefined && rawLengthInches !== '';
  const hasExplicitW = rawWidthInches !== undefined && rawWidthInches !== '';
  const lengthInches = hasExplicitL
    ? Math.max(0, round2(num(rawLengthInches)))
    : round2(Math.max(0, num(lengthFt)) * 12);
  const widthInches = hasExplicitW
    ? Math.max(0, round2(num(rawWidthInches)))
    : round2(Math.max(0, num(widthFt)) * 12);
  const L = round2(lengthInches / 12);
  const W = round2(widthInches / 12);
  const H = Math.max(0, num(pattaHeightInches));
  const count = Math.max(0, Math.floor(num(bedCount)));
  const pano = Math.max(12, num(panoInches) || BED_PANO_INCHES);

  const isLining = designType === 'lining';
  const kapadAllowance = isLining ? BED_ALLOWANCE_LINING : BED_ALLOWANCE_SIMPLE;

  const stripWidthInches = H > 0 ? round2(H + BED_STRIP_WIDTH_ALLOWANCE) : 0;
  const linesPerPano =
    stripWidthInches > 0 ? Math.max(1, Math.floor(pano / stripWidthInches)) : 0;

  const hasValidBed = count > 0 && H > 0 && (lengthInches > 0 || widthInches > 0);

  if (!hasValidBed) {
    return {
      lengthFt: L,
      widthFt: W,
      lengthInches,
      widthInches,
      pattaHeightInches: H,
      designType: isLining ? 'lining' : 'simple',
      designLabel: isLining ? 'લાઇનિંગવાળો બેડ (+22")' : 'સિમ્પલ બેડ (+12")',
      bedCount: count,
      panoInches: pano,
      stripWidthInches,
      linesPerPano,
      kapadAllowance,
      kapadPieces: [],
      kapadBatches: [],
      kapadRectangles: [],
      totalKapadInches: 0,
      kapadMeters: 0,
      foamPieces: [],
      totalFoamSqIn: 0,
      rawFoamSheets: 0,
      foam1Sheets: 0,
      fevicolLiters: 0,
      staplerBoxes: 0,
    };
  }

  const perBedPieces = [];
  if (L > 0) {
    perBedPieces.push(
      {
        side: 'left',
        label: 'ડાબો પટ્ટો',
        baseInches: lengthInches,
        kapadLengthInches: round2(lengthInches + kapadAllowance),
        foamLengthInches: round2(lengthInches + BED_FOAM1_PIECE_ALLOWANCE),
      },
      {
        side: 'right',
        label: 'જમણો પટ્ટો',
        baseInches: lengthInches,
        kapadLengthInches: round2(lengthInches + kapadAllowance),
        foamLengthInches: round2(lengthInches + BED_FOAM1_PIECE_ALLOWANCE),
      }
    );
  }
  if (W > 0) {
    perBedPieces.push({
      side: 'middle',
      label: 'વચ્ચેનો પટ્ટો',
      baseInches: widthInches,
      kapadLengthInches: round2(widthInches + kapadAllowance),
      foamLengthInches: round2(widthInches + BED_FOAM1_PIECE_ALLOWANCE),
    });
  }

  const expandedKapad = [];
  const kapadRectangles = [];
  const foamPieces = [];

  for (let b = 0; b < count; b += 1) {
    perBedPieces.forEach((p) => {
      const pieceLabel = count > 1 ? `બેડ ${b + 1} · ${p.label}` : p.label;
      expandedKapad.push({
        label: pieceLabel,
        baseInches: p.baseInches,
        allowanceInches: kapadAllowance,
        totalInches: p.kapadLengthInches,
      });
      kapadRectangles.push({
        label: pieceLabel,
        source: 'bed',
        width: p.kapadLengthInches, // along roll
        height: stripWidthInches, // across 54" pano
      });
      foamPieces.push({
        label: pieceLabel,
        heightInches: H,
        baseInches: p.baseInches,
        allowanceInches: BED_FOAM1_PIECE_ALLOWANCE,
        lengthInches: p.foamLengthInches,
        sqIn: round2(H * p.foamLengthInches),
      });
    });
  }

  const sortedForPacking = [...expandedKapad].sort(
    (a, b) => b.totalInches - a.totalInches
  );
  const kapadBatches = [];
  for (let i = 0; i < sortedForPacking.length; i += linesPerPano) {
    const group = sortedForPacking.slice(i, i + linesPerPano);
    const maxInches = group[0].totalInches;
    kapadBatches.push({
      batchNo: kapadBatches.length + 1,
      pieces: group,
      maxInches,
      meters: round2(maxInches / BED_INCHES_PER_METER),
    });
  }

  const totalKapadInches = round2(
    kapadBatches.reduce((sum, batch) => sum + batch.maxInches, 0)
  );
  const kapadMeters = round2(totalKapadInches / BED_INCHES_PER_METER);

  const totalFoamSqIn = round2(
    foamPieces.reduce((sum, piece) => sum + piece.sqIn, 0)
  );
  const rawFoamSheets = round2(totalFoamSqIn / BED_FOAM1_SHEET_SQIN);
  const foam1Sheets = roundUpToHalf(totalFoamSqIn / BED_FOAM1_SHEET_SQIN);

  return {
    lengthFt: L,
    widthFt: W,
    lengthInches,
    widthInches,
    pattaHeightInches: H,
    designType: isLining ? 'lining' : 'simple',
    designLabel: isLining ? 'લાઇનિંગવાળો બેડ (+22")' : 'સિમ્પલ બેડ (+12")',
    bedCount: count,
    panoInches: pano,
    stripWidthInches,
    linesPerPano,
    kapadAllowance,
    kapadPieces: expandedKapad,
    kapadBatches,
    kapadRectangles,
    totalKapadInches,
    kapadMeters,
    foamPieces,
    totalFoamSqIn,
    rawFoamSheets,
    foam1Sheets,
    fevicolLiters: count * BED_FEVICOL_PER_BED,
    staplerBoxes: count * BED_STAPLER_PER_BED,
  };
}

function buildFoam2Summary(foamPieces, count) {
  const safeCount = Math.max(1, count);
  const enrichedPieces = foamPieces.map((p) => ({
    ...p,
    unitSqft: round2(p.sqIn / 144),
    sqft: round2((p.sqIn * safeCount) / 144),
  }));
  const totalFoamSqIn = round2(
    enrichedPieces.reduce((sum, p) => sum + p.sqIn, 0) * safeCount
  );
  const totalFoamSqft = round2(totalFoamSqIn / 144);
  const sheets = BEDBACK_FOAM2_SHEETS.map((sheet) => {
    const sheetsNeeded = roundUpToHalf(totalFoamSqIn / sheet.sqin);
    const totalSheetSqft = round2(sheetsNeeded * sheet.sqft);
    const wasteSqft = round2(Math.max(0, totalSheetSqft - totalFoamSqft));
    return {
      id: sheet.id,
      label: sheet.label,
      sqft: sheet.sqft,
      sqin: sheet.sqin,
      rawSheets: round2(totalFoamSqIn / sheet.sqin),
      sheetsNeeded,
      totalSheetSqft,
      wasteSqft,
    };
  });

  // Choose lowest wasted sheet size cleanly
  const bestSheet = sheets.reduce((best, cur) => {
    if (!best) return cur;
    return cur.wasteSqft < best.wasteSqft ? cur : best;
  }, null);

  return {
    foamPieces: enrichedPieces,
    totalFoamSqIn,
    totalFoamSqft,
    sheets,
    bestSheet,
  };
}

/**
 * Calculates Bedback (Headboard) material requirements across all 4 types:
 * 'sidho' | 'bhag' | 'tanka' | 'custom'
 */
export function calculateBedbackMaterial({
  bedbackType = 'sidho',
  materialType = 'kapad',
  widthInches = 100,
  heightInches = 36,
  bedbackCount = 1,
  panoInches = BED_PANO_INCHES,
  // 1. Sidho multi-part
  sidhoMultiPart = false,
  sidhoParts = [{ id: 's1', width: 72, height: 26 }, { id: 's2', width: 28, height: 36 }],
  // 2. Bhag valo
  bhagMode = 'equal', // 'equal' | 'varied'
  bhagPartWidth = 6,
  bhagPartHeight = 26,
  bhagCount = 12,
  bhagGroups = [
    { id: 'g1', count: 6, width: 6, height: 26 },
    { id: 'g2', count: 1, width: 36, height: 26 },
  ],
  // 3. Tanka khechava valo
  tankaBoxWidth = 6,
  tankaBoxHeight = 6.5,
  // 4. Custom
  customKapadMeters = 0,
  customFoamAllowance = 5,
} = {}) {
  const W = Math.max(0, num(widthInches));
  const H = Math.max(0, num(heightInches));
  const count = Math.max(0, Math.floor(num(bedbackCount)));
  const pano = Math.max(12, num(panoInches) || BED_PANO_INCHES);
  const isLeather = materialType === 'leather';
  const allowRotation = isLeather;

  const basePieces = []; // per-bedback { label, baseW, baseH, width, height }
  const foamPieces = []; // per-bedback { label, w, h, cutW, cutH, sqIn }
  let tankaGridInfo = null;

  if (count > 0 && W > 0 && H > 0) {
    const totalOverallArea = W * H;

    if (bedbackType === 'sidho') {
      const partsList = sidhoMultiPart
        ? (Array.isArray(sidhoParts) ? sidhoParts : []).filter(
            (p) => num(p.width) > 0 && num(p.height) > 0
          )
        : [{ id: 'main', width: W, height: H }];

      let remainingArea = totalOverallArea;
      partsList.forEach((p, idx) => {
        if (sidhoMultiPart && remainingArea <= 0.01) return;
        let pw = Math.min(W, Math.max(0, num(p.width)));
        let ph = Math.min(H, Math.max(0, num(p.height)));
        if (sidhoMultiPart && pw * ph > remainingArea) {
          // Cap width/height proportionally or clip width so combined parts stay within W x H
          pw = round2(Math.min(pw, remainingArea / ph));
        }
        if (pw <= 0 || ph <= 0) return;
        remainingArea = Math.max(0, round2(remainingArea - pw * ph));

        const label = partsList.length > 1 ? `ભાગ ${idx + 1}` : 'સીધો ટેકો';
        basePieces.push({
          label,
          baseW: pw,
          baseH: ph,
          width: round2(pw + BEDBACK_KAPAD_ALLOWANCE),
          height: round2(ph + BEDBACK_KAPAD_ALLOWANCE),
        });
        const fW = round2(pw + BEDBACK_FOAM2_SIDHO_ALLOWANCE);
        const fH = round2(ph + BEDBACK_FOAM2_SIDHO_ALLOWANCE);
        foamPieces.push({
          label,
          baseW: pw,
          baseH: ph,
          allowance: BEDBACK_FOAM2_SIDHO_ALLOWANCE,
          cutW: fW,
          cutH: fH,
          sqIn: round2(fW * fH),
        });
      });
    } else if (bedbackType === 'bhag') {
      if (bhagMode === 'equal') {
        const pw = Math.min(W, Math.max(0, num(bhagPartWidth)));
        const ph = Math.min(H, Math.max(0, num(bhagPartHeight)));
        const rawN = Math.max(0, Math.floor(num(bhagCount)));
        const maxFitCount =
          pw > 0 && ph > 0 ? Math.floor(W / pw) * Math.floor(H / ph) : 0;
        const n = Math.min(rawN, maxFitCount);
        if (pw > 0 && ph > 0 && n > 0) {
          for (let i = 0; i < n; i += 1) {
            basePieces.push({
              label: `ભાગ ${i + 1}`,
              baseW: pw,
              baseH: ph,
              width: round2(pw + BEDBACK_KAPAD_ALLOWANCE),
              height: round2(ph + BEDBACK_KAPAD_ALLOWANCE),
            });
          }
        }
      } else {
        const groups = Array.isArray(bhagGroups) ? bhagGroups : [];
        let remainingArea = totalOverallArea;
        groups.forEach((g, gIdx) => {
          const pw = Math.min(W, Math.max(0, num(g.width)));
          const ph = Math.min(H, Math.max(0, num(g.height)));
          const rawN = Math.max(0, Math.floor(num(g.count)));
          const partArea = pw * ph;
          const maxFitForGroup =
            partArea > 0 ? Math.floor((remainingArea + 1e-6) / partArea) : 0;
          const n = Math.min(rawN, maxFitForGroup);
          if (pw > 0 && ph > 0 && n > 0) {
            remainingArea = Math.max(0, round2(remainingArea - n * partArea));
            for (let i = 0; i < n; i += 1) {
              basePieces.push({
                label: n > 1 ? `ગ્રુપ ${gIdx + 1} · #${i + 1}` : `ગ્રુપ ${gIdx + 1}`,
                baseW: pw,
                baseH: ph,
                width: round2(pw + BEDBACK_KAPAD_ALLOWANCE),
                height: round2(ph + BEDBACK_KAPAD_ALLOWANCE),
              });
            }
          }
        });
      }

      const fW = round2(W + BEDBACK_FOAM2_BHAG_ALLOWANCE);
      const fH = round2(H + BEDBACK_FOAM2_BHAG_ALLOWANCE);
      foamPieces.push({
        label: 'કુલ બેડ-બેક ફોમ',
        baseW: W,
        baseH: H,
        allowance: BEDBACK_FOAM2_BHAG_ALLOWANCE,
        cutW: fW,
        cutH: fH,
        sqIn: round2(fW * fH),
      });
    } else if (bedbackType === 'tanka') {
      const bw = Math.min(W, Math.max(0.5, num(tankaBoxWidth)));
      const bh = Math.min(H, Math.max(0.5, num(tankaBoxHeight)));
      const cols = Math.max(1, Math.ceil(W / bw));
      const rows = Math.max(1, Math.ceil(H / bh));
      const vSeams = Math.max(0, cols - 1);
      const hSeams = Math.max(0, rows - 1);
      const cutW = round2(
        W + BEDBACK_TANKA_OUTER_ALLOWANCE * 2 + vSeams * BEDBACK_TANKA_SEAM_ALLOWANCE
      );
      const cutH = round2(
        H + BEDBACK_TANKA_OUTER_ALLOWANCE * 2 + hSeams * BEDBACK_TANKA_SEAM_ALLOWANCE
      );

      tankaGridInfo = {
        cols,
        rows,
        boxWidth: bw,
        boxHeight: bh,
        vSeams,
        hSeams,
        cutWidth: cutW,
        cutHeight: cutH,
      };

      basePieces.push({
        label: `ટાંકા ટેકો (${cols}×${rows})`,
        baseW: W,
        baseH: H,
        width: cutW,
        height: cutH,
      });

      const fW = round2(W + BEDBACK_FOAM2_SIDHO_ALLOWANCE);
      const fH = round2(H + BEDBACK_FOAM2_SIDHO_ALLOWANCE);
      foamPieces.push({
        label: 'ટાંકા બેડ-બેક ફોમ',
        baseW: W,
        baseH: H,
        allowance: BEDBACK_FOAM2_SIDHO_ALLOWANCE,
        cutW: fW,
        cutH: fH,
        sqIn: round2(fW * fH),
      });
    } else if (bedbackType === 'custom') {
      const allow = num(customFoamAllowance) === 10
        ? BEDBACK_FOAM2_BHAG_ALLOWANCE
        : BEDBACK_FOAM2_SIDHO_ALLOWANCE;
      const fW = round2(W + allow);
      const fH = round2(H + allow);
      foamPieces.push({
        label: 'કસ્ટમ બેડ-બેક ફોમ',
        baseW: W,
        baseH: H,
        allowance: allow,
        cutW: fW,
        cutH: fH,
        sqIn: round2(fW * fH),
      });
    }
  }

  // Expand pieces across bedbackCount
  const expandedRectangles = [];
  for (let i = 0; i < count; i += 1) {
    basePieces.forEach((p) => {
      expandedRectangles.push({
        label: count > 1 ? `ટેકો ${i + 1} · ${p.label}` : p.label,
        source: 'bedback',
        width: p.width,
        height: p.height,
        baseW: p.baseW,
        baseH: p.baseH,
      });
    });
  }

  const isCustomKapad = bedbackType === 'custom';
  const packed = isCustomKapad
    ? { totalInches: 0, meters: round2(Math.max(0, num(customKapadMeters)) * count), placements: [], cuttingRows: [], groupedRows: [], strips: [] }
    : packRectanglesIntoPano(expandedRectangles, pano, allowRotation);

  const foam2 = buildFoam2Summary(foamPieces, count);
  const typeLabelMap = {
    sidho: 'સીધો ટેકો',
    bhag: 'ભાગ વાળો ટેકો',
    tanka: 'ટાંકા ખેંચવા વાળો ટેકો',
    custom: 'કસ્ટમ ટેકો',
  };

  return {
    bedbackType,
    typeLabel: typeLabelMap[bedbackType] || 'સીધો ટેકો',
    materialType: isLeather ? 'leather' : 'kapad',
    materialLabel: isLeather ? 'લેધર (મિક્સ કટિંગ)' : 'કાપડ (એક જ દિશા)',
    widthInches: W,
    heightInches: H,
    bedbackCount: count,
    panoInches: pano,
    isCustomKapad,
    perUnitPieces: basePieces,
    kapadRectangles: expandedRectangles,
    packed,
    totalKapadInches: packed.totalInches,
    kapadMeters: packed.meters,
    tankaGridInfo,
    foam2,
    fevicolLiters: count * BEDBACK_FEVICOL_PER_UNIT,
    staplerBoxes: count * BEDBACK_STAPLER_PER_UNIT,
  };
}

/**
 * Combines Bed + Bedback in a unified 54" fabric/leather cutting layout to minimize wastage.
 */
export function calculateCombinedBedMaterial({
  bedParams = {},
  bedbackParams = {},
  panoInches = BED_PANO_INCHES,
} = {}) {
  const bed = calculateBedMaterial({ ...bedParams, panoInches });
  const bedback = calculateBedbackMaterial({ ...bedbackParams, panoInches });
  const pano = Math.max(12, num(panoInches) || BED_PANO_INCHES);
  const allowRotation = bedback.materialType === 'leather';

  const separateKapadMeters = round2(bed.kapadMeters + bedback.kapadMeters);

  let combinedPacked;
  let combinedKapadInches;
  let combinedKapadMeters;

  if (bedback.isCustomKapad) {
    combinedKapadMeters = round2(bed.kapadMeters + bedback.kapadMeters);
    combinedKapadInches = bed.totalKapadInches;
    combinedPacked = {
      totalInches: bed.totalKapadInches,
      meters: combinedKapadMeters,
      placements: [],
      cuttingRows: [],
      groupedRows: [],
    };
  } else {
    const pooledRectangles = [
      ...(bed.kapadRectangles || []),
      ...(bedback.kapadRectangles || []),
    ];
    combinedPacked = packRectanglesIntoPano(pooledRectangles, pano, allowRotation);
    // Guarantee combined packing is never worse than cutting separately
    if (
      combinedPacked.totalInches > 0 &&
      combinedPacked.meters <= separateKapadMeters
    ) {
      combinedKapadInches = combinedPacked.totalInches;
      combinedKapadMeters = combinedPacked.meters;
    } else {
      combinedKapadInches = round2(
        bed.totalKapadInches + bedback.totalKapadInches
      );
      combinedKapadMeters = separateKapadMeters;
    }
  }

  const savedMeters = round2(Math.max(0, separateKapadMeters - combinedKapadMeters));

  return {
    bed,
    bedback,
    panoInches: pano,
    materialType: bedback.materialType,
    materialLabel: bedback.materialLabel,
    separateKapadMeters,
    combinedKapadInches,
    combinedKapadMeters,
    savedMeters,
    combinedPacked,
    foam1Sheets: bed.foam1Sheets,
    foam2: bedback.foam2,
    fevicolLiters: round2(bed.fevicolLiters + bedback.fevicolLiters),
    staplerBoxes: bed.staplerBoxes + bedback.staplerBoxes,
  };
}

/**
 * Formats a concise human-readable summary string for a bed/bedback/combine entry,
 * including room label and item quantities (> 1).
 */
export function formatBedEntrySummary({
  roomName = '',
  workType = 'bed',
  bedUnit = 'ft',
  bed,
  bedback,
}) {
  const room = String(roomName || '').trim();
  const prefix = room ? `${room}: ` : '';

  if (workType === 'bed') {
    const dim =
      bedUnit === 'in'
        ? `${bed.lengthInches}"×${bed.widthInches}"`
        : `${bed.lengthFt}×${bed.widthFt} ફૂટ`;
    return `${prefix}${dim} · પટ્ટો ${bed.pattaHeightInches}" (${bed.designLabel}) · ${bed.bedCount} બેડ`;
  }

  if (workType === 'bedback') {
    return `${prefix}${bedback.widthInches}"×${bedback.heightInches}" · ${bedback.typeLabel} · ${bedback.bedbackCount} નંગ`;
  }

  const bedQtyText = bed.bedCount > 1 ? `${bed.bedCount} બેડ` : 'બેડ';
  const bbQtyText = bedback.bedbackCount > 1 ? `${bedback.bedbackCount} ટેકો` : 'ટેકો';
  const bedDim =
    bedUnit === 'in'
      ? `${bed.lengthInches}"×${bed.widthInches}"`
      : `${bed.lengthFt}×${bed.widthFt}'`;
  return `${prefix}${bedQtyText} ${bedDim} + ${bbQtyText} ${bedback.widthInches}"×${bedback.heightInches}" (${bedback.typeLabel})`;
}

/**
 * Computes and packages a complete bed/bedback/combine entry for multi-room lists,
 * Karigar exports, and quotation transfers.
 */
export function buildBedListEntry({
  id = '',
  roomName = '',
  workType = 'bed',
  bedUnit = 'ft',
  bedParams = {},
  bedbackParams = {},
  panoInches = BED_PANO_INCHES,
}) {
  const trimmedRoom = String(roomName || '').trim();
  const bed = calculateBedMaterial({ ...bedParams, panoInches });
  const bedback = calculateBedbackMaterial({ ...bedbackParams, panoInches });

  if (workType === 'bed') {
    const sizeSummary = formatBedEntrySummary({
      roomName: trimmedRoom,
      workType: 'bed',
      bedUnit,
      bed,
      bedback,
    });
    return {
      id,
      roomName: trimmedRoom,
      workType: 'bed',
      workLabel: 'બેડ',
      bedUnit,
      bedParams: { ...bedParams },
      bedbackParams: { ...bedbackParams },
      materialType: 'kapad',
      kapadMeters: bed.kapadMeters,
      foam1Sheets: bed.foam1Sheets,
      foam2: null,
      foam2Qty: 0,
      foam2SheetSize: '3x6',
      fevicolLiters: bed.fevicolLiters,
      staplerBoxes: bed.staplerBoxes,
      sizeSummary,
      resultPayload: { mode: 'bed', bed, roomName: trimmedRoom },
    };
  }

  if (workType === 'bedback') {
    const sizeSummary = formatBedEntrySummary({
      roomName: trimmedRoom,
      workType: 'bedback',
      bedUnit,
      bed,
      bedback,
    });
    const bestSheet = bedback.foam2?.bestSheet;
    return {
      id,
      roomName: trimmedRoom,
      workType: 'bedback',
      workLabel: 'બેડ-બેક',
      bedUnit,
      bedParams: { ...bedParams },
      bedbackParams: { ...bedbackParams },
      materialType: bedback.materialType,
      kapadMeters: bedback.kapadMeters,
      foam1Sheets: 0,
      foam2: bedback.foam2,
      foam2Qty: bestSheet?.sheetsNeeded ?? 0,
      foam2SheetSize: bestSheet?.id || '3x6',
      fevicolLiters: bedback.fevicolLiters,
      staplerBoxes: bedback.staplerBoxes,
      sizeSummary,
      resultPayload: { mode: 'bedback', bedback, roomName: trimmedRoom },
    };
  }

  const combine = calculateCombinedBedMaterial({
    bedParams,
    bedbackParams,
    panoInches,
  });
  const sizeSummary = formatBedEntrySummary({
    roomName: trimmedRoom,
    workType: 'combine',
    bedUnit,
    bed: combine.bed,
    bedback: combine.bedback,
  });
  const bestSheet = combine.foam2?.bestSheet;
  return {
    id,
    roomName: trimmedRoom,
    workType: 'combine',
    workLabel: 'બેડ + બેડ-બેક',
    bedUnit,
    bedParams: { ...bedParams },
    bedbackParams: { ...bedbackParams },
    materialType: combine.materialType,
    kapadMeters: combine.combinedKapadMeters,
    foam1Sheets: combine.foam1Sheets,
    foam2: combine.foam2,
    foam2Qty: bestSheet?.sheetsNeeded ?? 0,
    foam2SheetSize: bestSheet?.id || '3x6',
    fevicolLiters: combine.fevicolLiters,
    staplerBoxes: combine.staplerBoxes,
    sizeSummary,
    resultPayload: { mode: 'combine', combine, roomName: trimmedRoom },
  };
}

/**
 * Aggregates material quantities across multiple bed/bedback/combine entries.
 */
export function summarizeBedEntries(entries = []) {
  const list = Array.isArray(entries) ? entries : [];
  let totalKapadOnlyMeters = 0;
  let totalLeatherMeters = 0;
  let totalFoam1Sheets = 0;
  let totalFoam2Sheets = 0;
  let totalFevicolLiters = 0;
  let totalStaplerBoxes = 0;
  const foam2BySheet = {};

  list.forEach((entry) => {
    const meters = num(entry?.kapadMeters);
    if (entry?.materialType === 'leather') {
      totalLeatherMeters += meters;
    } else {
      totalKapadOnlyMeters += meters;
    }
    totalFoam1Sheets += num(entry?.foam1Sheets);
    const f2Qty = num(entry?.foam2Qty);
    if (f2Qty > 0) {
      totalFoam2Sheets += f2Qty;
      const sheetId = entry?.foam2SheetSize || '3x6';
      foam2BySheet[sheetId] = round2((foam2BySheet[sheetId] || 0) + f2Qty);
    }
    totalFevicolLiters += num(entry?.fevicolLiters);
    totalStaplerBoxes += num(entry?.staplerBoxes);
  });

  return {
    entriesCount: list.length,
    totalKapadOnlyMeters: round2(totalKapadOnlyMeters),
    totalLeatherMeters: round2(totalLeatherMeters),
    totalFabricAllMeters: round2(totalKapadOnlyMeters + totalLeatherMeters),
    totalFoam1Sheets: round2(totalFoam1Sheets),
    totalFoam2Sheets: round2(totalFoam2Sheets),
    foam2BySheet,
    totalFevicolLiters: round2(totalFevicolLiters),
    totalStaplerBoxes: Math.round(totalStaplerBoxes),
  };
}
