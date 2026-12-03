import { PlusIcon, TrashIcon } from '../common/Icons';

const BEDBACK_TYPES = [
  { id: 'sidho', label: '૧. સીધો ટેકો' },
  { id: 'bhag', label: '૨. ભાગ વાળો' },
  { id: 'tanka', label: '૩. ટાંકા વાળો' },
  { id: 'custom', label: '૪. કસ્ટમ' },
];

const BEDBACK_PRESETS = [
  { id: '100x36', label: '100" × 36"', w: '100', h: '36' },
  { id: '72x26', label: '72" × 26" (6 ફૂટ)', w: '72', h: '26' },
  { id: '60x30', label: '60" × 30" (5 ફૂટ)', w: '60', h: '30' },
  { id: '36x26', label: '36" × 26"', w: '36', h: '26' },
];

const UNTOUCHED_DEFAULTS = new Set(['100x36', '72x26', '36x26']);

export default function BedbackSectionForm({
  state,
  onChangeField,
  bedbackResult,
  stepLabel = '૧.',
  hideMaterialToggle = false,
}) {
  const {
    bedbackType,
    materialType,
    widthInches,
    heightInches,
    bedbackCount,
    sidhoMultiPart,
    sidhoParts,
    bhagMode,
    bhagPartWidth,
    bhagPartHeight,
    bhagCount,
    bhagGroups,
    tankaBoxWidth,
    tankaBoxHeight,
    customKapadMeters,
    customFoamAllowance,
  } = state;

  const totalW = Number(widthInches) || 0;
  const totalH = Number(heightInches) || 0;

  const isOverWidth = (val) => totalW > 0 && (Number(val) || 0) > totalW;
  const isOverHeight = (val) => totalH > 0 && (Number(val) || 0) > totalH;

  const clampToLimit = (val, maxVal) => {
    if (val === '' || val == null) return val;
    const n = Number(val);
    if (!Number.isFinite(n)) return val;
    if (n < 0) return '0';
    if (maxVal > 0 && n > maxVal) return String(maxVal);
    return val;
  };

  const clampAllPartsToOverall = (nextW, nextH) => {
    const maxW = Number(nextW) || 0;
    const maxH = Number(nextH) || 0;
    const clampedEqW = maxW > 0 && Number(bhagPartWidth) > maxW ? maxW : Number(bhagPartWidth) || 0;
    const clampedEqH = maxH > 0 && Number(bhagPartHeight) > maxH ? maxH : Number(bhagPartHeight) || 0;
    if (maxW > 0) {
      if (Number(bhagPartWidth) > maxW) onChangeField('bhagPartWidth', String(maxW));
      if (Number(tankaBoxWidth) > maxW) onChangeField('tankaBoxWidth', String(maxW));
    }
    if (maxH > 0) {
      if (Number(bhagPartHeight) > maxH) onChangeField('bhagPartHeight', String(maxH));
      if (Number(tankaBoxHeight) > maxH) onChangeField('tankaBoxHeight', String(maxH));
    }
    if (maxW > 0 && maxH > 0 && clampedEqW > 0 && clampedEqH > 0) {
      const nextMaxEq = Math.floor(maxW / clampedEqW) * Math.floor(maxH / clampedEqH);
      if (nextMaxEq > 0 && (Number(bhagCount) || 0) > nextMaxEq) {
        onChangeField('bhagCount', String(nextMaxEq));
      }
    }
    if (maxW > 0 || maxH > 0) {
      onChangeField(
        'sidhoParts',
        sidhoParts.map((p) => ({
          ...p,
          width: maxW > 0 && Number(p.width) > maxW ? String(maxW) : p.width,
          height: maxH > 0 && Number(p.height) > maxH ? String(maxH) : p.height,
        }))
      );
      onChangeField(
        'bhagGroups',
        bhagGroups.map((g) => ({
          ...g,
          width: maxW > 0 && Number(g.width) > maxW ? String(maxW) : g.width,
          height: maxH > 0 && Number(g.height) > maxH ? String(maxH) : g.height,
        }))
      );
    }
  };

  const eqPW = Math.min(totalW || 0, Number(bhagPartWidth) || 0);
  const eqPH = Math.min(totalH || 0, Number(bhagPartHeight) || 0);
  const maxEqualCount =
    totalW > 0 && totalH > 0 && eqPW > 0 && eqPH > 0
      ? Math.floor(totalW / eqPW) * Math.floor(totalH / eqPH)
      : 0;
  const isEqualCountOverflow =
    bhagMode === 'equal' &&
    maxEqualCount > 0 &&
    (Number(bhagCount) || 0) > maxEqualCount;

  const clampEqualCountIfNeeded = (nextPW = bhagPartWidth, nextPH = bhagPartHeight) => {
    const pw = Math.min(totalW || 0, Number(nextPW) || 0);
    const ph = Math.min(totalH || 0, Number(nextPH) || 0);
    if (totalW > 0 && totalH > 0 && pw > 0 && ph > 0) {
      const maxC = Math.floor(totalW / pw) * Math.floor(totalH / ph);
      if (maxC > 0 && (Number(bhagCount) || 0) > maxC) {
        onChangeField('bhagCount', String(maxC));
      }
    }
  };

  const sidhoUsedArea = sidhoMultiPart
    ? sidhoParts.reduce(
        (sum, p) =>
          sum +
          Math.min(totalW || Infinity, Math.max(0, Number(p.width) || 0)) *
            Math.min(totalH || Infinity, Math.max(0, Number(p.height) || 0)),
        0
      )
    : 0;

  const bhagVariedUsedArea =
    bhagMode === 'varied'
      ? bhagGroups.reduce(
          (sum, g) =>
            sum +
            Math.max(0, Math.floor(Number(g.count) || 0)) *
              Math.min(totalW || Infinity, Math.max(0, Number(g.width) || 0)) *
              Math.min(totalH || Infinity, Math.max(0, Number(g.height) || 0)),
          0
        )
      : 0;

  const sidhoAreaOverflow =
    sidhoMultiPart &&
    totalW > 0 &&
    totalH > 0 &&
    sidhoUsedArea > totalW * totalH + 0.01;

  const bhagVariedAreaOverflow =
    bhagMode === 'varied' &&
    totalW > 0 &&
    totalH > 0 &&
    bhagVariedUsedArea > totalW * totalH + 0.01;

  const sidhoHasOverflow =
    sidhoMultiPart &&
    sidhoParts.some((p) => isOverWidth(p.width) || isOverHeight(p.height));

  const bhagHasOverflow =
    bhagMode === 'equal'
      ? isOverWidth(bhagPartWidth) || isOverHeight(bhagPartHeight)
      : bhagGroups.some((g) => isOverWidth(g.width) || isOverHeight(g.height));

  const tankaHasOverflow =
    isOverWidth(tankaBoxWidth) || isOverHeight(tankaBoxHeight);

  const updateSidhoPart = (id, field, val) => {
    onChangeField(
      'sidhoParts',
      sidhoParts.map((p) => (p.id === id ? { ...p, [field]: val } : p))
    );
  };

  const addSidhoPart = () => {
    const defW = totalW > 0 ? Math.min(28, totalW) : 28;
    const defH = totalH > 0 ? totalH : 36;
    onChangeField('sidhoParts', [
      ...sidhoParts,
      { id: `sp-${Date.now()}`, width: String(defW), height: String(defH) },
    ]);
  };

  const removeSidhoPart = (id) => {
    if (sidhoParts.length <= 1) return;
    onChangeField(
      'sidhoParts',
      sidhoParts.filter((p) => p.id !== id)
    );
  };

  const updateBhagGroup = (id, field, val) => {
    onChangeField(
      'bhagGroups',
      bhagGroups.map((g) => (g.id === id ? { ...g, [field]: val } : g))
    );
  };

  const addBhagGroup = () => {
    const defW = totalW > 0 ? Math.min(12, totalW) : 12;
    const defH = totalH > 0 ? totalH : 26;
    onChangeField('bhagGroups', [
      ...bhagGroups,
      { id: `bg-${Date.now()}`, count: '1', width: String(defW), height: String(defH) },
    ]);
  };

  const removeBhagGroup = (id) => {
    if (bhagGroups.length <= 1) return;
    onChangeField(
      'bhagGroups',
      bhagGroups.filter((g) => g.id !== id)
    );
  };

  const applyTypePreset = (nextType) => {
    onChangeField('bedbackType', nextType);
    const curKey = `${widthInches}x${heightInches}`;
    if (!UNTOUCHED_DEFAULTS.has(curKey) && widthInches && heightInches) return;
    if (nextType === 'sidho') {
      onChangeField('widthInches', '100');
      onChangeField('heightInches', '36');
    } else if (nextType === 'bhag') {
      onChangeField('widthInches', '72');
      onChangeField('heightInches', '26');
    } else if (nextType === 'tanka') {
      onChangeField('widthInches', '36');
      onChangeField('heightInches', '26');
    }
  };

  return (
    <div className="form-card no-print">
      <div className="form-section-title">{stepLabel} બેડ-બેક (Headboard) વિગત</div>

      {/* Bedback Type Tabs */}
      <div style={{ marginBottom: '14px' }}>
        <label
          style={{
            display: 'block',
            fontSize: '12.5px',
            fontWeight: 600,
            color: 'var(--text2)',
            marginBottom: '6px',
          }}
        >
          બેડ-બેકનો પ્રકાર:
        </label>
        <div className="tab-group" style={{ marginBottom: 0 }}>
          {BEDBACK_TYPES.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`tab ${bedbackType === t.id ? 'active' : ''}`}
              onClick={() => applyTypePreset(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Material Choice: Kapad vs Leather */}
      {!hideMaterialToggle && (
        <div style={{ marginBottom: '14px' }}>
          <label
            style={{
              display: 'block',
              fontSize: '12.5px',
              fontWeight: 600,
              color: 'var(--text2)',
              marginBottom: '6px',
            }}
          >
            કાપડ / લેધર પસંદગી (54" પનો કટિંગ નિયમ):
          </label>
          <div className="tab-group" style={{ marginBottom: 0 }}>
            <button
              type="button"
              className={`tab ${materialType === 'kapad' ? 'active' : ''}`}
              onClick={() => onChangeField('materialType', 'kapad')}
            >
              કાપડ (એક જ દિશા · શેડ મુજબ)
            </button>
            <button
              type="button"
              className={`tab ${materialType === 'leather' ? 'active' : ''}`}
              onClick={() => onChangeField('materialType', 'leather')}
            >
              લેધર (ઊભા-આડા મિક્સ)
            </button>
          </div>
        </div>
      )}

      {/* Quick Dimensions Presets */}
      <div className="quick-examples-row" style={{ marginBottom: '12px' }}>
        <span className="quick-ex-label">ઝડપી માપ:</span>
        {BEDBACK_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            className="btn-chip"
            onClick={() => {
              onChangeField('widthInches', preset.w);
              onChangeField('heightInches', preset.h);
            }}
          >
            {preset.label}
          </button>
        ))}
      </div>

      {/* Overall Dimensions + Count */}
      <div className="form-row three">
        <div className="form-group">
          <label>કુલ પહોળાઈ (ઇંચ)</label>
          <input
            type="number"
            inputMode="decimal"
            min="0"
            step="0.5"
            value={widthInches}
            placeholder="દા.ત. 72"
            onChange={(e) => onChangeField('widthInches', e.target.value)}
            onBlur={() => clampAllPartsToOverall(widthInches, heightInches)}
          />
        </div>
        <div className="form-group">
          <label>કુલ ઊંચાઈ (ઇંચ)</label>
          <input
            type="number"
            inputMode="decimal"
            min="0"
            step="0.5"
            value={heightInches}
            placeholder="દા.ત. 36"
            onChange={(e) => onChangeField('heightInches', e.target.value)}
            onBlur={() => clampAllPartsToOverall(widthInches, heightInches)}
          />
        </div>
        <div className="form-group">
          <label>બેડ-બેક (નંગ)</label>
          <input
            type="number"
            inputMode="numeric"
            min="1"
            step="1"
            value={bedbackCount}
            placeholder="1"
            onChange={(e) => onChangeField('bedbackCount', e.target.value)}
          />
        </div>
      </div>

      {/* 1. SIDHO TEKO */}
      {bedbackType === 'sidho' && (
        <div className="bedback-subpanel">
          <div className="calc-card-head-row" style={{ marginBottom: '10px' }}>
            <span style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--text)' }}>
              સીધો ટેકો — ભાગની ગોઠવણ (+4" કટિંગ · +5" ૨" ફોમ)
            </span>
            <div className="tab-group calc-mode-pills" style={{ marginBottom: 0 }}>
              <button
                type="button"
                className={`tab ${!sidhoMultiPart ? 'active' : ''}`}
                onClick={() => onChangeField('sidhoMultiPart', false)}
              >
                ૧ જ ભાગ
              </button>
              <button
                type="button"
                className={`tab ${sidhoMultiPart ? 'active' : ''}`}
                onClick={() => onChangeField('sidhoMultiPart', true)}
              >
                ૧ થી વધુ ભાગ
              </button>
            </div>
          </div>

          {!sidhoMultiPart ? (
            <div className="info-box teal" style={{ marginBottom: 0 }}>
              કટિંગ માપ: ({Number(widthInches) || 0}+4) × ({Number(heightInches) || 0}+4) ={' '}
              <strong>
                {(Number(widthInches) || 0) + 4}" × {(Number(heightInches) || 0) + 4}"
              </strong>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {sidhoParts.map((part, idx) => (
                <div key={part.id} className="bedback-part-row">
                  <span className="sec-num">{idx + 1}</span>
                  <div className="form-group" style={{ marginBottom: 0, flex: 1 }}>
                    <label>ભાગ {idx + 1} પહોળાઈ (ઇંચ)</label>
                    <input
                      type="number"
                      inputMode="decimal"
                      min="0"
                      max={totalW > 0 ? totalW : undefined}
                      className={isOverWidth(part.width) ? 'input-invalid' : undefined}
                      value={part.width}
                      onChange={(e) => updateSidhoPart(part.id, 'width', e.target.value)}
                      onBlur={(e) =>
                        updateSidhoPart(part.id, 'width', clampToLimit(e.target.value, totalW))
                      }
                    />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0, flex: 1 }}>
                    <label>ઊંચાઈ (ઇંચ)</label>
                    <input
                      type="number"
                      inputMode="decimal"
                      min="0"
                      max={totalH > 0 ? totalH : undefined}
                      className={isOverHeight(part.height) ? 'input-invalid' : undefined}
                      value={part.height}
                      onChange={(e) => updateSidhoPart(part.id, 'height', e.target.value)}
                      onBlur={(e) =>
                        updateSidhoPart(part.id, 'height', clampToLimit(e.target.value, totalH))
                      }
                    />
                  </div>
                  {sidhoParts.length > 1 && (
                    <button
                      type="button"
                      className="btn-icon-del"
                      style={{ alignSelf: 'end', marginBottom: '2px' }}
                      onClick={() => removeSidhoPart(part.id)}
                      title="ભાગ દૂર કરો"
                    >
                      <TrashIcon size={14} />
                    </button>
                  )}
                </div>
              ))}
              {(sidhoHasOverflow || sidhoAreaOverflow) && (
                <div className="dim-limit-warn">
                  {sidhoHasOverflow
                    ? `ભાગની પહોળાઈ (${totalW}") અથવા ઊંચાઈ (${totalH}") કુલ માપ કરતાં વધુ ન હોવી જોઈએ.`
                    : `બધા ભાગોનું કુલ માપ કુલ બેડ-બેક (${totalW}" × ${totalH}") કરતાં વધુ છે.`}
                </div>
              )}
              <div>
                <button
                  type="button"
                  className="btn btn-outline"
                  style={{ padding: '6px 12px', minHeight: '34px', fontSize: '12px' }}
                  onClick={addSidhoPart}
                >
                  <PlusIcon size={14} />
                  <span>+ બીજો ભાગ ઉમેરો</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 2. BHAG VALO TEKO */}
      {bedbackType === 'bhag' && (
        <div className="bedback-subpanel">
          <div className="calc-card-head-row" style={{ marginBottom: '10px' }}>
            <span style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--text)' }}>
              ભાગ વાળો ટેકો (+4" કટિંગ · કુલ ફોમ +10")
            </span>
            <div className="tab-group calc-mode-pills" style={{ marginBottom: 0 }}>
              <button
                type="button"
                className={`tab ${bhagMode === 'equal' ? 'active' : ''}`}
                onClick={() => onChangeField('bhagMode', 'equal')}
              >
                બધા ભાગ સરખા
              </button>
              <button
                type="button"
                className={`tab ${bhagMode === 'varied' ? 'active' : ''}`}
                onClick={() => onChangeField('bhagMode', 'varied')}
              >
                અલગ-અલગ ભાગ
              </button>
            </div>
          </div>

          {bhagMode === 'equal' ? (
            <div className="form-row three" style={{ marginBottom: 0 }}>
              <div className="form-group">
                <label>ભાગ પહોળાઈ (ઇંચ)</label>
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  max={totalW > 0 ? totalW : undefined}
                  step="0.5"
                  className={isOverWidth(bhagPartWidth) ? 'input-invalid' : undefined}
                  value={bhagPartWidth}
                  onChange={(e) => onChangeField('bhagPartWidth', e.target.value)}
                  onBlur={(e) => {
                    const nextPW = clampToLimit(e.target.value, totalW);
                    onChangeField('bhagPartWidth', nextPW);
                    clampEqualCountIfNeeded(nextPW, bhagPartHeight);
                  }}
                />
              </div>
              <div className="form-group">
                <label>ભાગ ઊંચાઈ (ઇંચ)</label>
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  max={totalH > 0 ? totalH : undefined}
                  step="0.5"
                  className={isOverHeight(bhagPartHeight) ? 'input-invalid' : undefined}
                  value={bhagPartHeight}
                  onChange={(e) => onChangeField('bhagPartHeight', e.target.value)}
                  onBlur={(e) => {
                    const nextPH = clampToLimit(e.target.value, totalH);
                    onChangeField('bhagPartHeight', nextPH);
                    clampEqualCountIfNeeded(bhagPartWidth, nextPH);
                  }}
                />
              </div>
              <div className="form-group">
                <label>
                  ભાગની સંખ્યા (નંગ)
                  {maxEqualCount > 0 && (
                    <span style={{ color: 'var(--text3)', fontSize: '11px', marginLeft: '4px' }}>
                      (મહત્તમ {maxEqualCount})
                    </span>
                  )}
                </label>
                <input
                  type="number"
                  inputMode="numeric"
                  min="1"
                  max={maxEqualCount > 0 ? maxEqualCount : undefined}
                  step="1"
                  className={isEqualCountOverflow ? 'input-invalid' : undefined}
                  value={bhagCount}
                  onChange={(e) => onChangeField('bhagCount', e.target.value)}
                  onBlur={(e) =>
                    onChangeField(
                      'bhagCount',
                      maxEqualCount > 0
                        ? clampToLimit(e.target.value, maxEqualCount)
                        : e.target.value
                    )
                  }
                />
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {bhagGroups.map((grp, idx) => (
                <div key={grp.id} className="bedback-part-row">
                  <span className="sec-num">{idx + 1}</span>
                  <div className="form-group" style={{ marginBottom: 0, width: '74px' }}>
                    <label>નંગ</label>
                    <input
                      type="number"
                      inputMode="numeric"
                      min="1"
                      value={grp.count}
                      onChange={(e) => updateBhagGroup(grp.id, 'count', e.target.value)}
                    />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0, flex: 1 }}>
                    <label>પહોળાઈ (ઇંચ)</label>
                    <input
                      type="number"
                      inputMode="decimal"
                      min="0"
                      max={totalW > 0 ? totalW : undefined}
                      className={isOverWidth(grp.width) ? 'input-invalid' : undefined}
                      value={grp.width}
                      onChange={(e) => updateBhagGroup(grp.id, 'width', e.target.value)}
                      onBlur={(e) =>
                        updateBhagGroup(grp.id, 'width', clampToLimit(e.target.value, totalW))
                      }
                    />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0, flex: 1 }}>
                    <label>ઊંચાઈ (ઇંચ)</label>
                    <input
                      type="number"
                      inputMode="decimal"
                      min="0"
                      max={totalH > 0 ? totalH : undefined}
                      className={isOverHeight(grp.height) ? 'input-invalid' : undefined}
                      value={grp.height}
                      onChange={(e) => updateBhagGroup(grp.id, 'height', e.target.value)}
                      onBlur={(e) =>
                        updateBhagGroup(grp.id, 'height', clampToLimit(e.target.value, totalH))
                      }
                    />
                  </div>
                  {bhagGroups.length > 1 && (
                    <button
                      type="button"
                      className="btn-icon-del"
                      style={{ alignSelf: 'end', marginBottom: '2px' }}
                      onClick={() => removeBhagGroup(grp.id)}
                      title="દૂર કરો"
                    >
                      <TrashIcon size={14} />
                    </button>
                  )}
                </div>
              ))}
              <div>
                <button
                  type="button"
                  className="btn btn-outline"
                  style={{ padding: '6px 12px', minHeight: '34px', fontSize: '12px' }}
                  onClick={addBhagGroup}
                >
                  <PlusIcon size={14} />
                  <span>+ બીજો ગ્રુપ ઉમેરો</span>
                </button>
              </div>
            </div>
          )}
          {(bhagHasOverflow || isEqualCountOverflow || bhagVariedAreaOverflow) && (
            <div className="dim-limit-warn" style={{ marginTop: '8px' }}>
              {bhagHasOverflow
                ? `ભાગની પહોળાઈ (≤ ${totalW}") અને ઊંચાઈ (≤ ${totalH}") કુલ માપથી વધુ ન હોઈ શકે.`
                : isEqualCountOverflow
                ? `${totalW}" × ${totalH}" માં ${eqPW}" × ${eqPH}" ના વધુમાં વધુ ${maxEqualCount} ભાગ જ સમાઈ શકે (${bhagCount} નંગ માન્ય નથી).`
                : `બધા ગ્રુપનું કુલ માપ કુલ બેડ-બેક (${totalW}" × ${totalH}") કરતાં વધુ છે.`}
            </div>
          )}
        </div>
      )}

      {/* 3. TANKA KHECHAVA VALO TEKO */}
      {bedbackType === 'tanka' && (
        <div className="bedback-subpanel">
          <div className="form-row">
            <div className="form-group">
              <label>એક બોક્સ પહોળાઈ (ઇંચ)</label>
              <input
                type="number"
                inputMode="decimal"
                min="1"
                max={totalW > 0 ? totalW : undefined}
                step="0.5"
                className={isOverWidth(tankaBoxWidth) ? 'input-invalid' : undefined}
                value={tankaBoxWidth}
                placeholder="દા.ત. 6"
                onChange={(e) => onChangeField('tankaBoxWidth', e.target.value)}
                onBlur={(e) =>
                  onChangeField('tankaBoxWidth', clampToLimit(e.target.value, totalW))
                }
              />
            </div>
            <div className="form-group">
              <label>એક બોક્સ ઊંચાઈ (ઇંચ)</label>
              <input
                type="number"
                inputMode="decimal"
                min="1"
                max={totalH > 0 ? totalH : undefined}
                step="0.5"
                className={isOverHeight(tankaBoxHeight) ? 'input-invalid' : undefined}
                value={tankaBoxHeight}
                placeholder="દા.ત. 6.5"
                onChange={(e) => onChangeField('tankaBoxHeight', e.target.value)}
                onBlur={(e) =>
                  onChangeField('tankaBoxHeight', clampToLimit(e.target.value, totalH))
                }
              />
            </div>
          </div>
          {tankaHasOverflow && (
            <div className="dim-limit-warn" style={{ marginBottom: '8px' }}>
              એક બોક્સનું માપ કુલ પહોળાઈ ({totalW}") અને ઊંચાઈ ({totalH}") થી ઓછું અથવા સરખું હોવું જોઈએ.
            </div>
          )}
          {bedbackResult?.tankaGridInfo && (
            <div className="info-box teal" style={{ marginBottom: 0 }}>
              <strong>
                {bedbackResult.tankaGridInfo.cols} આડા × {bedbackResult.tankaGridInfo.rows} ઊભા ={' '}
                {bedbackResult.tankaGridInfo.cols * bedbackResult.tankaGridInfo.rows} બોક્સ
              </strong>{' '}
              · કટિંગ: <strong>{bedbackResult.tankaGridInfo.cutWidth}"</strong> ×{' '}
              <strong>{bedbackResult.tankaGridInfo.cutHeight}"</strong> (બહાર +4", વચ્ચે +1.5" સીલાઈ)
            </div>
          )}
        </div>
      )}

      {/* 4. CUSTOM TEKO */}
      {bedbackType === 'custom' && (
        <div className="bedback-subpanel">
          <div className="form-row" style={{ marginBottom: 0 }}>
            <div className="form-group">
              <label>કાપડ / લેધર જાતે લખો (મીટર / નંગ)</label>
              <input
                type="number"
                inputMode="decimal"
                min="0"
                step="0.05"
                value={customKapadMeters}
                placeholder="દા.ત. 2.5"
                onChange={(e) => onChangeField('customKapadMeters', e.target.value)}
              />
            </div>
            <div className="form-group">
              <label>૨" ફોમ વધારો (અલાઉન્સ)</label>
              <div className="tab-group" style={{ marginBottom: 0 }}>
                <button
                  type="button"
                  className={`tab ${Number(customFoamAllowance) === 5 ? 'active' : ''}`}
                  onClick={() => onChangeField('customFoamAllowance', 5)}
                >
                  +5" (સીધો/ટાંકા)
                </button>
                <button
                  type="button"
                  className={`tab ${Number(customFoamAllowance) === 10 ? 'active' : ''}`}
                  onClick={() => onChangeField('customFoamAllowance', 10)}
                >
                  +10" (ભાગ વાળો)
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
