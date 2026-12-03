const BED_PRESETS = [
  { id: '6x5', label: '6 × 5 ફૂટ (Queen)', lengthFt: 6, widthFt: 5, pattaHeightInches: 13 },
  { id: '6x6', label: '6 × 6 ફૂટ (King)', lengthFt: 6, widthFt: 6, pattaHeightInches: 13 },
  { id: '6x4', label: '6 × 4 ફૂટ', lengthFt: 6, widthFt: 4, pattaHeightInches: 13 },
  { id: '6x3', label: '6 × 3 ફૂટ (Single)', lengthFt: 6, widthFt: 3, pattaHeightInches: 13 },
];

export default function BedSectionForm({
  lengthFt,
  setLengthFt,
  widthFt,
  setWidthFt,
  pattaHeightInches,
  setPattaHeightInches,
  designType,
  setDesignType,
  bedCount,
  setBedCount,
  bedResult,
  showDiagram = true,
  stepLabel = '૧.',
}) {
  const lIn = Math.round((parseFloat(lengthFt) || 0) * 12);
  const wIn = Math.round((parseFloat(widthFt) || 0) * 12);
  const hIn = parseFloat(pattaHeightInches) || 0;

  return (
    <>
      <div className="form-card no-print">
        <div className="form-section-title">{stepLabel} બેડનું માપ અને ડિઝાઇન</div>

        <div className="quick-examples-row" style={{ marginBottom: '14px' }}>
          <span className="quick-ex-label">ઝડપી માપ:</span>
          {BED_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className="btn-chip"
              onClick={() => {
                setLengthFt(String(preset.lengthFt));
                setWidthFt(String(preset.widthFt));
                setPattaHeightInches(String(preset.pattaHeightInches));
              }}
            >
              {preset.label}
            </button>
          ))}
        </div>

        <div className="form-row">
          <div className="form-group">
            <label>બેડની લંબાઈ (ફૂટ)</label>
            <input
              type="number"
              inputMode="decimal"
              min="0"
              step="0.5"
              value={lengthFt}
              placeholder="દા.ત. 6"
              onChange={(e) => setLengthFt(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label>બેડની પહોળાઈ (ફૂટ)</label>
            <input
              type="number"
              inputMode="decimal"
              min="0"
              step="0.5"
              value={widthFt}
              placeholder="દા.ત. 5"
              onChange={(e) => setWidthFt(e.target.value)}
            />
          </div>
        </div>

        <div className="form-row">
          <div className="form-group">
            <label>મઢવાના પટ્ટાની ઊંચાઈ (ઇંચ)</label>
            <input
              type="number"
              inputMode="decimal"
              min="0"
              step="0.5"
              value={pattaHeightInches}
              placeholder="દા.ત. 13"
              onChange={(e) => setPattaHeightInches(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label>બેડની સંખ્યા (નંગ)</label>
            <input
              type="number"
              inputMode="numeric"
              min="1"
              step="1"
              value={bedCount}
              placeholder="1"
              onChange={(e) => setBedCount(e.target.value)}
            />
          </div>
        </div>

        <div style={{ marginTop: '4px' }}>
          <label
            style={{
              display: 'block',
              fontSize: '12.5px',
              fontWeight: 600,
              color: 'var(--text2)',
              marginBottom: '6px',
            }}
          >
            ડિઝાઇન પ્રકાર (૩ બાજુ પટ્ટા માટે):
          </label>
          <div className="tab-group" style={{ marginBottom: 0 }}>
            <button
              type="button"
              className={`tab ${designType === 'simple' ? 'active' : ''}`}
              onClick={() => setDesignType('simple')}
            >
              સિમ્પલ બેડ (+12")
            </button>
            <button
              type="button"
              className={`tab ${designType === 'lining' ? 'active' : ''}`}
              onClick={() => setDesignType('lining')}
            >
              લાઇનિંગવાળો બેડ (+22")
            </button>
          </div>
        </div>
      </div>

      {showDiagram && (
        <div className="form-card no-print">
          <div className="form-section-title">
            ૨. બેડ ૩ બાજુ મઢવાનો નકશો ({lengthFt || 0} × {widthFt || 0} ફૂટ · પટ્ટો {hIn}")
          </div>
          <div className="bed-diagram-wrap">
            <svg
              viewBox="0 0 340 192"
              className="bed-diagram-svg"
              role="img"
              aria-label="બેડની ત્રણ બાજુ મઢવાના પટ્ટાનો નકશો"
            >
              <line
                x1="64"
                y1="26"
                x2="276"
                y2="26"
                stroke="var(--border2)"
                strokeWidth="2"
                strokeDasharray="5 4"
              />
              <text
                x="170"
                y="16"
                textAnchor="middle"
                fill="var(--text3)"
                fontSize="10.5"
                fontWeight="600"
              >
                માથાની બાજુ (બેડ-બેક તરફ)
              </text>

              <rect
                x="78"
                y="32"
                width="184"
                height="108"
                rx="7"
                fill="var(--surface-soft)"
                stroke="var(--border)"
                strokeWidth="1.2"
              />
              <text
                x="170"
                y="83"
                textAnchor="middle"
                fill="var(--text)"
                fontSize="14.5"
                fontWeight="700"
              >
                {lengthFt || 0} × {widthFt || 0} ફૂટ
              </text>
              <text
                x="170"
                y="102"
                textAnchor="middle"
                fill="var(--accent)"
                fontSize="11"
                fontWeight="600"
              >
                પટ્ટો ઊંચાઈ: {hIn}" · {bedResult.linesPerPano || 0} લાઇન / 54" પનો
              </text>

              <rect
                x="58"
                y="30"
                width="16"
                height="112"
                rx="4"
                fill="var(--accent-bg)"
                stroke="var(--accent)"
                strokeWidth="1.6"
              />
              <text
                x="36"
                y="86"
                textAnchor="middle"
                fill="var(--brand-forest)"
                fontSize="11"
                fontWeight="700"
                transform="rotate(-90 36 86)"
              >
                ડાબો ({lIn}+{bedResult.kapadAllowance}")
              </text>

              <rect
                x="266"
                y="30"
                width="16"
                height="112"
                rx="4"
                fill="var(--accent-bg)"
                stroke="var(--accent)"
                strokeWidth="1.6"
              />
              <text
                x="304"
                y="86"
                textAnchor="middle"
                fill="var(--brand-forest)"
                fontSize="11"
                fontWeight="700"
                transform="rotate(90 304 86)"
              >
                જમણો ({lIn}+{bedResult.kapadAllowance}")
              </text>

              <rect
                x="58"
                y="146"
                width="224"
                height="16"
                rx="4"
                fill="var(--accent-bg)"
                stroke="var(--accent)"
                strokeWidth="1.6"
              />
              <text
                x="170"
                y="180"
                textAnchor="middle"
                fill="var(--brand-forest)"
                fontSize="11.5"
                fontWeight="700"
              >
                વચ્ચેનો પટ્ટો ({wIn}+{bedResult.kapadAllowance}")
              </text>
            </svg>
          </div>
        </div>
      )}
    </>
  );
}
