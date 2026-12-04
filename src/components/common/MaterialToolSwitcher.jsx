import { BedIcon, SofaIcon } from './Icons';

export default function MaterialToolSwitcher({ activeTool, onSwitch }) {
  if (!onSwitch) return null;

  return (
    <div
      className="tab-group calc-tool-switcher"
      role="navigation"
      aria-label="મટિરિયલ કેલ્ક્યુલેટર પસંદગી"
    >
      <button
        type="button"
        className={`tab ${activeTool === 'material' ? 'active' : ''}`}
        onClick={() => activeTool !== 'material' && onSwitch('material')}
      >
        <SofaIcon size={15} />
        <span>સોફા મટિરિયલ</span>
      </button>
      <button
        type="button"
        className={`tab ${activeTool === 'bedMaterial' ? 'active' : ''}`}
        onClick={() => activeTool !== 'bedMaterial' && onSwitch('bedMaterial')}
      >
        <BedIcon size={15} />
        <span>બેડ / હેડબોર્ડ</span>
      </button>
    </div>
  );
}
