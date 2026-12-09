import { resolveSectionDims } from '../../utils/sofaMaterialCalculator';

function isLShapePair(sections) {
  if (sections.length !== 2) return false;
  return (
    (sections[0]?.type === 'l_corner' && sections[1]?.type === 'straight') ||
    (sections[0]?.type === 'straight' && sections[1]?.type === 'l_corner')
  );
}

function isLLoungerPair(sections) {
  if (sections.length !== 2) return false;
  return (
    (sections[0]?.type === 'l_corner' && sections[1]?.type === 'lounger') ||
    (sections[0]?.type === 'lounger' && sections[1]?.type === 'l_corner')
  );
}

function fmtDim(sec, baseKey, dimUnit, withWord = false) {
  const dims = resolveSectionDims(sec);
  if (dimUnit === 'in') {
    return `${dims[`${baseKey}In`]}"`;
  }
  const ft = dims[`${baseKey}Ft`];
  return withWord ? `${ft} ફૂટ` : `${ft}'`;
}

function CustomSectionsSvg({ sections, handleCount, dimUnit }) {
  const cols = Math.min(3, Math.max(1, sections.length));
  const cellW = 196;
  const cellH = 178;
  const padX = 16;
  const padY = 14;
  const rows = Math.ceil(sections.length / cols);
  const svgW = Math.max(380, cols * cellW + padX * 2);
  const svgH = rows * cellH + padY + 34;

  return (
    <div className="diagram-wrap">
      <svg
        viewBox={`0 0 ${svgW} ${svgH}`}
        className="sofa-svg"
        aria-label="Custom Sofa Layout"
      >
        {sections.map((sec, idx) => {
          const col = idx % cols;
          const row = Math.floor(idx / cols);
          const itemsInRow =
            row === rows - 1 && sections.length % cols !== 0
              ? sections.length % cols
              : cols;
          const rowOffset = (svgW - itemsInRow * cellW) / 2;
          const x = rowOffset + col * cellW;
          const y = padY + row * cellH;
          const title = sec.label || `ભાગ ${idx + 1}`;
          const showStartHandle = idx === 0 && handleCount >= 1;
          const showEndHandle =
            idx === sections.length - 1 &&
            sec.type !== 'lounger' &&
            handleCount >= (showStartHandle ? 2 : 1);

          if (sec.type === 'l_corner') {
            return (
              <g key={sec.id || idx} transform={`translate(${x}, ${y})`}>
                <text x={cellW / 2} y={13} className="svg-sub">
                  ખૂણિયો: {fmtDim(sec, 'corner', dimUnit)}
                </text>
                <rect x={58} y={24} width={76} height={10} rx={4} className="svg-teko" />
                <rect x={48} y={34} width={10} height={98} rx={4} className="svg-teko" />
                <rect x={58} y={34} width={76} height={98} rx={6} className="svg-seat" />
                <text x={28} y={86} className="svg-label">
                  {fmtDim(sec, 'main', dimUnit)}
                </text>
                <text x={96} y={78} className="svg-label">
                  L-આકાર
                </text>
                <text x={96} y={96} className="svg-sub">
                  {fmtDim(sec, 'main', dimUnit)} + {fmtDim(sec, 'corner', dimUnit)}
                </text>
                {(showStartHandle || showEndHandle) && (
                  <rect x={58} y={136} width={76} height={14} rx={4} className="svg-handle" />
                )}
                <text x={cellW / 2} y={166} className="svg-sub">
                  {title}
                </text>
              </g>
            );
          }

          if (sec.type === 'lounger') {
            return (
              <g key={sec.id || idx} transform={`translate(${x}, ${y})`}>
                <text x={78} y={13} className="svg-sub">
                  ટેકો (ખૂણામાંથી)
                </text>
                <rect x={24} y={24} width={102} height={10} rx={4} className="svg-teko" />
                <path
                  d="M 24 38 H 126 V 24 H 174 V 104 H 24 Z"
                  className="svg-seat"
                  strokeLinejoin="round"
                />
                <text x={99} y={70} className="svg-label">
                  {fmtDim(sec, 'seat', dimUnit, true)}
                </text>
                <text x={99} y={88} className="svg-sub">
                  લોન્જર
                </text>
                <text x={cellW / 2} y={166} className="svg-sub">
                  {title}
                </text>
              </g>
            );
          }

          return (
            <g key={sec.id || idx} transform={`translate(${x}, ${y})`}>
              <text x={cellW / 2} y={13} className="svg-sub">
                સીધો ભાગ
              </text>
              {showStartHandle && (
                <rect x={16} y={40} width={18} height={58} rx={4} className="svg-handle" />
              )}
              <rect x={38} y={30} width={120} height={10} rx={4} className="svg-teko" />
              <rect x={38} y={40} width={120} height={58} rx={6} className="svg-seat" />
              <text x={98} y={73} className="svg-label">
                {fmtDim(sec, 'seat', dimUnit, true)}
              </text>
              {showEndHandle && (
                <rect x={162} y={40} width={18} height={58} rx={4} className="svg-handle" />
              )}
              <text x={cellW / 2} y={166} className="svg-sub">
                {title}
              </text>
            </g>
          );
        })}

        <text x={svgW / 2} y={svgH - 10} className="svg-caption">
          કુલ હેન્ડલ: {handleCount} નંગ ({dimUnit === 'in' ? '12"/નંગ' : '1 ફૂટ/નંગ'})
        </text>
      </svg>
    </div>
  );
}

export default function SofaLayoutDiagram({
  sections,
  handleCount,
  dimUnit = 'ft',
}) {
  const isPresetSingleStraight =
    sections.length === 1 && sections[0]?.type === 'straight';
  const isPresetStraight =
    sections.length === 2 && sections.every((s) => s.type === 'straight');
  const isPresetL = isLShapePair(sections);
  const isPresetLLounger = isLLoungerPair(sections);
  const isPresetC =
    sections.length === 3 &&
    sections[0]?.type === 'l_corner' &&
    sections[1]?.type === 'straight' &&
    sections[2]?.type === 'l_corner';

  const lSec = sections.find((s) => s.type === 'l_corner');
  const straightSec = sections.find((s) => s.type === 'straight');
  const loungerSec = sections.find((s) => s.type === 'lounger');
  const isLMirroredRight =
    sections.length === 2 && sections[1]?.type === 'l_corner';

  const handleLabelShort = dimUnit === 'in' ? '12"' : "1'";
  const handleCaption =
    dimUnit === 'in'
      ? `કુલ હેન્ડલ: ${handleCount} નંગ (12"/નંગ)`
      : `કુલ હેન્ડલ: ${handleCount} નંગ (1 ફૂટ/નંગ)`;

  return (
    <div className="form-card diagram-card">
      <div className="form-section-title" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span>સોફાનો નકશો (લેઆઉટ)</span>
        <span className="calc-meta-pill">{sections.length} ભાગ · {handleCount} હેન્ડલ</span>
      </div>
      {isPresetSingleStraight && (
        <div className="diagram-wrap">
          <svg
            viewBox="0 0 380 130"
            className="sofa-svg"
            aria-label="Single Straight Sofa Layout"
          >
            <g transform="translate(40, 26)">
              <rect x="0" y="12" width="32" height="54" rx="5" className="svg-handle" />
              <text x="16" y="84" className="svg-sub">{handleLabelShort}</text>

              <rect x="38" y="12" width="224" height="54" rx="6" className="svg-seat" />
              <rect x="38" y="2" width="224" height="10" rx="4" className="svg-teko" />
              <text x="150" y="44" className="svg-label">
                {fmtDim(sections[0], 'seat', dimUnit, true)}
              </text>

              <rect x="268" y="12" width="32" height="54" rx="5" className="svg-handle" />
              <text x="284" y="84" className="svg-sub">{handleLabelShort}</text>
            </g>

            <text x="190" y="122" className="svg-caption">
              {handleCaption}
            </text>
          </svg>
        </div>
      )}

      {isPresetStraight && (
        <div className="diagram-wrap">
          <svg
            viewBox="0 0 560 130"
            className="sofa-svg"
            aria-label="Straight Sofa Layout"
          >
            <g transform="translate(20, 30)">
              <rect x="0" y="10" width="24" height="50" rx="5" className="svg-handle" />
              <text x="12" y="80" className="svg-sub">{handleLabelShort}</text>

              <rect x="28" y="10" width="160" height="50" rx="6" className="svg-seat" />
              <rect x="28" y="2" width="160" height="10" rx="4" className="svg-teko" />
              <text x="108" y="40" className="svg-label">
                {fmtDim(sections[0], 'seat', dimUnit, true)}
              </text>

              <rect x="192" y="10" width="24" height="50" rx="5" className="svg-handle" />
              <text x="204" y="80" className="svg-sub">{handleLabelShort}</text>
            </g>

            <g transform="translate(300, 30)">
              <rect x="0" y="10" width="24" height="50" rx="5" className="svg-handle" />
              <text x="12" y="80" className="svg-sub">{handleLabelShort}</text>

              <rect x="28" y="10" width="160" height="50" rx="6" className="svg-seat" />
              <rect x="28" y="2" width="160" height="10" rx="4" className="svg-teko" />
              <text x="108" y="40" className="svg-label">
                {fmtDim(sections[1], 'seat', dimUnit, true)}
              </text>

              <rect x="192" y="10" width="24" height="50" rx="5" className="svg-handle" />
              <text x="204" y="80" className="svg-sub">{handleLabelShort}</text>
            </g>

            <text x="280" y="122" className="svg-caption">
              {handleCaption}
            </text>
          </svg>
        </div>
      )}

      {isPresetL && lSec && straightSec && (
        <div className="diagram-wrap">
          <svg
            viewBox="0 0 440 232"
            className="sofa-svg"
            aria-label="L-Shape Sofa Layout"
          >
            {isLMirroredRight ? (
              <>
                <rect x="82" y="30" width="24" height="58" rx="5" className="svg-handle" />
                <text x="94" y="106" className="svg-sub">હેન્ડલ ({handleLabelShort})</text>

                <rect x="112" y="30" width="160" height="58" rx="6" className="svg-seat" />
                <rect x="112" y="20" width="160" height="10" rx="4" className="svg-teko" />
                <text x="192" y="64" className="svg-label">
                  {fmtDim(straightSec, 'seat', dimUnit, true)} (સીધો)
                </text>

                <rect x="280" y="30" width="70" height="130" rx="6" className="svg-seat" />
                <rect x="350" y="30" width="10" height="130" rx="4" className="svg-teko" />
                <rect x="280" y="20" width="70" height="10" rx="4" className="svg-teko" />

                <text x="315" y="14" className="svg-sub">
                  ખૂણિયો: {fmtDim(lSec, 'corner', dimUnit)}
                </text>
                <text x="386" y="100" className="svg-label">
                  {fmtDim(lSec, 'main', dimUnit)}
                </text>
                <text x="315" y="100" className="svg-label">
                  L-સોફો
                </text>

                <rect x="280" y="166" width="70" height="22" rx="5" className="svg-handle" />
                <text x="315" y="204" className="svg-sub">હેન્ડલ ({handleLabelShort})</text>
              </>
            ) : (
              <>
                <rect x="80" y="30" width="70" height="130" rx="6" className="svg-seat" />
                <rect x="70" y="30" width="10" height="130" rx="4" className="svg-teko" />
                <rect x="80" y="20" width="70" height="10" rx="4" className="svg-teko" />

                <text x="115" y="14" className="svg-sub">
                  ખૂણિયો: {fmtDim(lSec, 'corner', dimUnit)}
                </text>
                <text x="42" y="100" className="svg-label">
                  {fmtDim(lSec, 'main', dimUnit)}
                </text>
                <text x="115" y="100" className="svg-label">
                  L-સોફો
                </text>

                <rect x="80" y="166" width="70" height="22" rx="5" className="svg-handle" />
                <text x="115" y="204" className="svg-sub">હેન્ડલ ({handleLabelShort})</text>

                <rect x="158" y="30" width="160" height="58" rx="6" className="svg-seat" />
                <rect x="158" y="20" width="160" height="10" rx="4" className="svg-teko" />
                <text x="238" y="64" className="svg-label">
                  {fmtDim(straightSec, 'seat', dimUnit, true)} (સીધો)
                </text>

                <rect x="324" y="30" width="24" height="58" rx="5" className="svg-handle" />
                <text x="336" y="106" className="svg-sub">હેન્ડલ ({handleLabelShort})</text>
              </>
            )}

            <text x="220" y="224" className="svg-caption">
              {handleCaption}
            </text>
          </svg>
        </div>
      )}

      {isPresetLLounger && lSec && loungerSec && (
        <div className="diagram-wrap">
          <svg
            viewBox="0 0 460 232"
            className="sofa-svg"
            aria-label="L-Shape Lounger Sofa Layout"
          >
            {isLMirroredRight ? (
              <>
                <path
                  d="M 116 20 H 176 V 34 H 302 V 88 H 116 Z"
                  className="svg-seat"
                  strokeLinejoin="round"
                />
                <rect x="180" y="20" width="122" height="10" rx="4" className="svg-teko" />
                <text x="212" y="66" className="svg-label">
                  {fmtDim(loungerSec, 'seat', dimUnit, true)} (લોન્જર)
                </text>
                <text x="241" y="14" className="svg-sub">
                  ટેકો (ખૂણામાંથી)
                </text>
                <text x="116" y="106" className="svg-sub">
                  હેન્ડલ નથી
                </text>

                <rect x="310" y="30" width="70" height="130" rx="6" className="svg-seat" />
                <rect x="380" y="30" width="10" height="130" rx="4" className="svg-teko" />
                <rect x="310" y="20" width="70" height="10" rx="4" className="svg-teko" />

                <text x="345" y="14" className="svg-sub">
                  ખૂણિયો: {fmtDim(lSec, 'corner', dimUnit)}
                </text>
                <text x="416" y="100" className="svg-label">
                  {fmtDim(lSec, 'main', dimUnit)}
                </text>
                <text x="345" y="100" className="svg-label">
                  L-સોફો
                </text>

                <rect x="310" y="166" width="70" height="22" rx="5" className="svg-handle" />
                <text x="345" y="204" className="svg-sub">હેન્ડલ ({handleLabelShort})</text>
              </>
            ) : (
              <>
                <rect x="80" y="30" width="70" height="130" rx="6" className="svg-seat" />
                <rect x="70" y="30" width="10" height="130" rx="4" className="svg-teko" />
                <rect x="80" y="20" width="70" height="10" rx="4" className="svg-teko" />

                <text x="115" y="14" className="svg-sub">
                  ખૂણિયો: {fmtDim(lSec, 'corner', dimUnit)}
                </text>
                <text x="42" y="100" className="svg-label">
                  {fmtDim(lSec, 'main', dimUnit)}
                </text>
                <text x="115" y="100" className="svg-label">
                  L-સોફો
                </text>

                <rect x="80" y="166" width="70" height="22" rx="5" className="svg-handle" />
                <text x="115" y="204" className="svg-sub">હેન્ડલ ({handleLabelShort})</text>

                <path
                  d="M 158 34 H 284 V 20 H 344 V 88 H 158 Z"
                  className="svg-seat"
                  strokeLinejoin="round"
                />
                <rect x="158" y="20" width="122" height="10" rx="4" className="svg-teko" />
                <text x="248" y="66" className="svg-label">
                  {fmtDim(loungerSec, 'seat', dimUnit, true)} (લોન્જર)
                </text>
                <text x="219" y="14" className="svg-sub">
                  ટેકો (ખૂણામાંથી)
                </text>
                <text x="344" y="106" className="svg-sub">
                  હેન્ડલ નથી
                </text>
              </>
            )}

            <text x="230" y="224" className="svg-caption">
              {handleCaption}
            </text>
          </svg>
        </div>
      )}

      {isPresetC && (
        <div className="diagram-wrap">
          <svg
            viewBox="0 0 500 238"
            className="sofa-svg"
            aria-label="C-Shape Sofa Layout"
          >
            <rect x="75" y="32" width="70" height="130" rx="6" className="svg-seat" />
            <rect x="65" y="32" width="10" height="130" rx="4" className="svg-teko" />
            <rect x="75" y="22" width="70" height="10" rx="4" className="svg-teko" />
            <text x="110" y="16" className="svg-sub">
              {fmtDim(sections[0], 'corner', dimUnit)}
            </text>
            <text x="40" y="100" className="svg-label">
              {fmtDim(sections[0], 'main', dimUnit)}
            </text>
            <text x="110" y="100" className="svg-sub">ડાબી L</text>
            <rect x="75" y="168" width="70" height="22" rx="5" className="svg-handle" />
            <text x="110" y="206" className="svg-sub">હેન્ડલ ({handleLabelShort})</text>

            <rect x="152" y="32" width="196" height="56" rx="6" className="svg-seat" />
            <rect x="152" y="22" width="196" height="10" rx="4" className="svg-teko" />
            <text x="250" y="65" className="svg-label">
              {fmtDim(sections[1], 'seat', dimUnit, true)} (વચ્ચે)
            </text>

            <rect x="355" y="32" width="70" height="130" rx="6" className="svg-seat" />
            <rect x="425" y="32" width="10" height="130" rx="4" className="svg-teko" />
            <rect x="355" y="22" width="70" height="10" rx="4" className="svg-teko" />
            <text x="390" y="16" className="svg-sub">
              {fmtDim(sections[2], 'corner', dimUnit)}
            </text>
            <text x="458" y="100" className="svg-label">
              {fmtDim(sections[2], 'main', dimUnit)}
            </text>
            <text x="390" y="100" className="svg-sub">જમણી L</text>
            <rect x="355" y="168" width="70" height="22" rx="5" className="svg-handle" />
            <text x="390" y="206" className="svg-sub">હેન્ડલ ({handleLabelShort})</text>

            <text x="250" y="228" className="svg-caption">
              {handleCaption}
            </text>
          </svg>
        </div>
      )}

      {!isPresetSingleStraight &&
        !isPresetStraight &&
        !isPresetL &&
        !isPresetLLounger &&
        !isPresetC && (
          <CustomSectionsSvg
            sections={sections}
            handleCount={handleCount}
            dimUnit={dimUnit}
          />
        )}
    </div>
  );
}
