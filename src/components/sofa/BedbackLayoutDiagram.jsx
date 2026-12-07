import { round2 } from '../../utils/bedMaterialCalculator';
import { num } from '../../utils/formatters';

function packPieces2D(pieces, totalW, totalH, splitMode) {
  const freeRects = [{ x: 0, y: 0, w: totalW, h: totalH }];
  const placed = [];
  let overflowCount = 0;

  pieces.forEach((p) => {
    const pw = Math.max(0, num(p.w));
    const ph = Math.max(0, num(p.h));
    if (pw <= 0 || ph <= 0) return;

    // Pick highest (smallest y), then leftmost (smallest x) free rectangle that fits
    let bestIdx = -1;
    for (let i = 0; i < freeRects.length; i += 1) {
      const fr = freeRects[i];
      if (pw <= fr.w + 0.05 && ph <= fr.h + 0.05) {
        if (
          bestIdx < 0 ||
          fr.y < freeRects[bestIdx].y - 0.01 ||
          (Math.abs(fr.y - freeRects[bestIdx].y) <= 0.01 && fr.x < freeRects[bestIdx].x)
        ) {
          bestIdx = i;
        }
      }
    }

    if (bestIdx >= 0) {
      const fr = freeRects.splice(bestIdx, 1)[0];
      placed.push({
        x: fr.x,
        y: fr.y,
        w: Math.min(pw, fr.w),
        h: Math.min(ph, fr.h),
        label: p.label,
        accent: Boolean(p.accent),
        overflow: false,
      });

      const remW = round2(fr.w - pw);
      const remH = round2(fr.h - ph);
      if (splitMode === 'shelf') {
        if (remW > 0.05) {
          freeRects.push({ x: fr.x + pw, y: fr.y, w: remW, h: Math.min(ph, fr.h) });
        }
        if (remH > 0.05) {
          freeRects.push({ x: fr.x, y: fr.y + ph, w: fr.w, h: remH });
        }
      } else {
        if (remW > 0.05) {
          freeRects.push({ x: fr.x + pw, y: fr.y, w: remW, h: fr.h });
        }
        if (remH > 0.05) {
          freeRects.push({ x: fr.x, y: fr.y + ph, w: Math.min(pw, fr.w), h: remH });
        }
      }
    } else {
      overflowCount += 1;
      placed.push({
        x: 0,
        y: 0,
        w: Math.min(pw, totalW),
        h: Math.min(ph, totalH),
        label: p.label,
        accent: Boolean(p.accent),
        overflow: true,
      });
    }
  });

  return { placed, overflowCount };
}

function placePiecesBest2D(pieces, totalW, totalH) {
  const shelfRes = packPieces2D(pieces, totalW, totalH, 'shelf');
  if (shelfRes.overflowCount === 0) return shelfRes;
  const colRes = packPieces2D(pieces, totalW, totalH, 'column');
  return colRes.overflowCount < shelfRes.overflowCount ? colRes : shelfRes;
}

/**
 * Real-time architectural headboard SVG diagram that updates automatically
 * whenever overall width/height or part dimensions change.
 */
export default function BedbackLayoutDiagram({ state, bedbackResult }) {
  const totalW = Math.max(0, num(state?.widthInches));
  const totalH = Math.max(0, num(state?.heightInches));

  if (totalW <= 0 || totalH <= 0) {
    return null;
  }

  const bedbackType = state?.bedbackType || 'sidho';
  const maxDrawW = 410;
  const maxDrawH = 164;
  const scale = Math.min(maxDrawW / totalW, maxDrawH / totalH);
  const frameW = Math.max(96, round2(totalW * scale));
  const frameH = Math.max(56, round2(totalH * scale));

  const svgW = 500;
  const padTop = 34;
  const padBottom = 26;
  const svgH = frameH + padTop + padBottom;
  const frameX = Math.round((svgW - frameW) / 2 + 10);
  const frameY = padTop;

  // Build visual tiles inside (0..totalW, 0..totalH)
  const tiles = [];
  let statusText;
  let isOverflow = false;

  if (bedbackType === 'sidho') {
    if (!state.sidhoMultiPart) {
      tiles.push({
        x: 0,
        y: 0,
        w: totalW,
        h: totalH,
        label: `${totalW}" × ${totalH}"`,
        sub: 'સીધો ટેકો',
      });
      statusText = `1 પૂરો ભાગ · ${totalW}" × ${totalH}"`;
    } else {
      const parts = Array.isArray(state.sidhoParts) ? state.sidhoParts : [];
      let usedArea = 0;
      const rawPieces = [];
      parts.forEach((p) => {
        const pw = Math.max(0, num(p.width));
        const ph = Math.max(0, num(p.height));
        if (pw <= 0 || ph <= 0) return;
        usedArea += pw * ph;
        rawPieces.push({
          w: pw,
          h: ph,
          label: `${pw}"×${ph}"`,
          accent: pw >= totalW * 0.6 && ph < totalH,
        });
      });

      const packed = placePiecesBest2D(rawPieces, totalW, totalH);
      tiles.push(...packed.placed);
      if (packed.overflowCount > 0 || usedArea > totalW * totalH + 0.05) {
        isOverflow = true;
      }
      const pct = Math.round((usedArea / (totalW * totalH)) * 100);
      statusText = `${parts.length} ભાગ · કવરેજ ${pct}%`;
    }
  } else if (bedbackType === 'bhag') {
    if (state.bhagMode === 'equal') {
      const pw = Math.max(0, num(state.bhagPartWidth));
      const ph = Math.max(0, num(state.bhagPartHeight));
      const count = Math.max(0, Math.floor(num(state.bhagCount)));
      if (pw > totalW || ph > totalH) isOverflow = true;

      const colsPerRow = pw > 0 ? Math.max(1, Math.floor(totalW / pw)) : 1;
      const maxRows = ph > 0 ? Math.max(1, Math.floor(totalH / ph)) : 1;
      if (count > colsPerRow * maxRows && totalW > 0 && totalH > 0 && pw > 0 && ph > 0) {
        isOverflow = true;
      }

      const drawCount = Math.min(count, 40);
      for (let i = 0; i < drawCount; i += 1) {
        const col = i % colsPerRow;
        const row = Math.floor(i / colsPerRow);
        const x = col * pw;
        const y = row * ph;
        const fits = x + pw <= totalW + 0.05 && y + ph <= totalH + 0.05;
        if (!fits) isOverflow = true;
        tiles.push({
          x: Math.min(x, totalW),
          y: Math.min(y, totalH),
          w: Math.max(0, Math.min(pw, totalW - x)),
          h: Math.max(0, Math.min(ph, totalH - y)),
          label: `${pw}"×${ph}"`,
          overflow: !fits,
          accent: pw >= totalW * 0.6 && ph < totalH,
        });
      }

      const coveredArea = count * pw * ph;
      const pct = Math.round((coveredArea / (totalW * totalH)) * 100);
      statusText = `${count} નંગ (${pw}"×${ph}") · કવરેજ ${pct}%`;
    } else {
      const groups = Array.isArray(state.bhagGroups) ? state.bhagGroups : [];
      const expanded = [];
      let totalUsedArea = 0;
      groups.forEach((g) => {
        const c = Math.max(0, Math.floor(num(g.count)));
        const w = Math.max(0, num(g.width));
        const h = Math.max(0, num(g.height));
        if (w > totalW || h > totalH) isOverflow = true;
        totalUsedArea += c * w * h;
        for (let i = 0; i < Math.min(c, 24); i += 1) {
          expanded.push({
            w,
            h,
            label: `${w}"×${h}"`,
            accent: w >= totalW * 0.28,
          });
        }
      });

      let ordered = expanded;
      if (
        groups.length === 2 &&
        Math.floor(num(groups[0].count)) >= 2 &&
        Math.floor(num(groups[0].count)) % 2 === 0 &&
        Math.floor(num(groups[1].count)) === 1
      ) {
        const halfLeft = Math.floor(num(groups[0].count)) / 2;
        const strips = expanded.slice(0, Math.floor(num(groups[0].count)));
        const center = expanded[expanded.length - 1];
        ordered = [...strips.slice(0, halfLeft), center, ...strips.slice(halfLeft)];
      }

      const packed = placePiecesBest2D(ordered, totalW, totalH);
      tiles.push(...packed.placed);
      if (packed.overflowCount > 0 || totalUsedArea > totalW * totalH + 0.05) {
        isOverflow = true;
      }

      const pct = Math.round((totalUsedArea / (totalW * totalH)) * 100);
      statusText = `${expanded.length} ભાગ (અલગ માપ) · કવરેજ ${pct}%`;
    }
  } else if (bedbackType === 'tanka') {
    const info = bedbackResult?.tankaGridInfo;
    const cols = Math.max(1, info?.cols || 1);
    const rows = Math.max(1, info?.rows || 1);
    const boxW = round2(totalW / cols);
    const boxH = round2(totalH / rows);
    for (let r = 0; r < Math.min(rows, 12); r += 1) {
      for (let c = 0; c < Math.min(cols, 20); c += 1) {
        tiles.push({
          x: c * boxW,
          y: r * boxH,
          w: boxW,
          h: boxH,
          isTuft: true,
        });
      }
    }
    statusText = `${cols} × ${rows} = ${cols * rows} ટાંકા બોક્સ (${num(state.tankaBoxWidth)}"×${num(state.tankaBoxHeight)}")`;
  } else {
    tiles.push({
      x: 0,
      y: 0,
      w: totalW,
      h: totalH,
      label: `${totalW}" × ${totalH}"`,
      sub: `કસ્ટમ (${state.customKapadMeters || 0} મી.)`,
    });
    statusText = `કસ્ટમ ટેકો · ${totalW}" × ${totalH}"`;
  }

  return (
    <div className="bedback-diagram-card">
      <div className="bedback-diagram-head">
        <span className="bedback-diagram-title">લાઈવ હેડબોર્ડ ડિઝાઇન</span>
        <span className={`bedback-diagram-pill ${isOverflow ? 'warn' : ''}`}>
          {statusText}
        </span>
      </div>

      <div className="diagram-wrap" style={{ padding: '10px 8px' }}>
        <svg
          viewBox={`0 0 ${svgW} ${svgH}`}
          className="bedback-live-svg"
          role="img"
          aria-label={`હેડબોર્ડ લાઈવ ડિઝાઇન ${totalW} × ${totalH} ઇંચ`}
        >
          {/* Top width dimension bar */}
          <line
            x1={frameX}
            y1={16}
            x2={frameX + frameW}
            y2={16}
            stroke="#047857"
            strokeWidth="1.5"
          />
          <line x1={frameX} y1={11} x2={frameX} y2={21} stroke="#047857" strokeWidth="1.5" />
          <line
            x1={frameX + frameW}
            y1={11}
            x2={frameX + frameW}
            y2={21}
            stroke="#047857"
            strokeWidth="1.5"
          />
          <text
            x={frameX + frameW / 2}
            y={12}
            textAnchor="middle"
            fontSize="11.5"
            fontWeight="700"
            fill="#064e3b"
          >
            કુલ પહોળાઈ: {totalW}"
          </text>

          {/* Left height dimension bar */}
          <line
            x1={frameX - 14}
            y1={frameY}
            x2={frameX - 14}
            y2={frameY + frameH}
            stroke="#047857"
            strokeWidth="1.5"
          />
          <line
            x1={frameX - 19}
            y1={frameY}
            x2={frameX - 9}
            y2={frameY}
            stroke="#047857"
            strokeWidth="1.5"
          />
          <line
            x1={frameX - 19}
            y1={frameY + frameH}
            x2={frameX - 9}
            y2={frameY + frameH}
            stroke="#047857"
            strokeWidth="1.5"
          />
          <text
            x={frameX - 24}
            y={frameY + frameH / 2}
            textAnchor="middle"
            dominantBaseline="middle"
            fontSize="11"
            fontWeight="700"
            fill="#064e3b"
            transform={`rotate(-90 ${frameX - 24} ${frameY + frameH / 2})`}
          >
            ઊંચાઈ: {totalH}"
          </text>

          {/* Outer Headboard Frame */}
          <rect
            x={frameX}
            y={frameY}
            width={frameW}
            height={frameH}
            rx={6}
            fill="#f8fafc"
            stroke={isOverflow ? '#dc2626' : '#94a3b8'}
            strokeWidth="1.6"
            strokeDasharray="5 3"
          />

          {/* Live Part Tiles */}
          {tiles.map((t, idx) => {
            const px = frameX + t.x * scale;
            const py = frameY + t.y * scale;
            const pw = Math.max(2, t.w * scale);
            const ph = Math.max(2, t.h * scale);

            if (t.isTuft) {
              return (
                <g key={`tk-${idx}`}>
                  <rect
                    x={px}
                    y={py}
                    width={pw}
                    height={ph}
                    fill="#ecfdf5"
                    stroke="#10b981"
                    strokeWidth="1"
                  />
                  <line
                    x1={px}
                    y1={py}
                    x2={px + pw}
                    y2={py + ph}
                    stroke="#a7f3d0"
                    strokeWidth="0.8"
                  />
                  <line
                    x1={px + pw}
                    y1={py}
                    x2={px}
                    y2={py + ph}
                    stroke="#a7f3d0"
                    strokeWidth="0.8"
                  />
                  <circle
                    cx={px + pw / 2}
                    cy={py + ph / 2}
                    r={Math.min(3.2, Math.max(1.6, Math.min(pw, ph) * 0.14))}
                    fill="#047857"
                  />
                </g>
              );
            }

            const gap = pw > 10 && ph > 10 ? 1.5 : 0.6;
            const showDimLabel = pw >= 30 && ph >= 12 && Boolean(t.label);
            const showVerticalLabel = !showDimLabel && pw >= 14 && ph >= 44 && Boolean(t.label);
            const labelFontSize =
              ph < 18 ? '8.5' : ph < 24 || pw < 60 ? '9.5' : '11';

            const fillColor = t.overflow
              ? '#fef2f2'
              : t.accent
              ? '#d1fae5'
              : idx % 2 === 0
              ? '#ecfdf5'
              : '#e6f7f0';
            const strokeColor = t.overflow ? '#dc2626' : '#059669';

            return (
              <g key={`tile-${idx}`}>
                <rect
                  x={px + gap}
                  y={py + gap}
                  width={Math.max(1, pw - gap * 2)}
                  height={Math.max(1, ph - gap * 2)}
                  rx={Math.min(5, Math.max(2, Math.min(pw, ph) * 0.14))}
                  fill={fillColor}
                  stroke={strokeColor}
                  strokeWidth="1.5"
                />
                {showDimLabel && (
                  <text
                    x={px + pw / 2}
                    y={py + ph / 2 + (t.sub ? -5 : 0)}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fontSize={labelFontSize}
                    fontWeight="700"
                    fill="#064e3b"
                  >
                    {t.label}
                  </text>
                )}
                {showDimLabel && t.sub && (
                  <text
                    x={px + pw / 2}
                    y={py + ph / 2 + 10}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fontSize="10"
                    fontWeight="500"
                    fill="#047857"
                  >
                    {t.sub}
                  </text>
                )}
                {showVerticalLabel && (
                  <text
                    x={px + pw / 2}
                    y={py + ph / 2}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fontSize="9"
                    fontWeight="700"
                    fill="#064e3b"
                    transform={`rotate(-90 ${px + pw / 2} ${py + ph / 2})`}
                  >
                    {t.label}
                  </text>
                )}
              </g>
            );
          })}

          {/* Bottom live caption */}
          <text
            x={frameX + frameW / 2}
            y={frameY + frameH + 17}
            textAnchor="middle"
            fontSize="10.5"
            fontWeight="600"
            fill="#475569"
          >
            {bedbackResult?.typeLabel || 'બેડ-બેક'} · {totalW}" × {totalH}"
            {Number(state?.bedbackCount) > 1 ? ` · ${state.bedbackCount} નંગ` : ''}
          </text>
        </svg>
      </div>
    </div>
  );
}
