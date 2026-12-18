import { useEffect, useRef, useState } from 'react';
import { CURTAIN_CONFIG } from '../../constants/curtainConfig';
import {
  analyzeProjectSlipOrVoice,
  analyzeRoomInterior,
  fileToInlineData,
  getDemoProjectSampleText,
  getDemoRoomInteriorAdvice,
} from '../../services/geminiService';
import { useAiQuotaStatus } from '../../hooks/useAiQuotaStatus';
import { calculateTotalSofaInches, round2 } from '../../utils/sofaMaterialCalculator';
import { shareOnWhatsApp } from '../../utils/whatsappShare';
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  BedIcon,
  CameraIcon,
  CheckIcon,
  CurtainIcon,
  FileTextIcon,
  MicIcon,
  PaletteIcon,
  SofaIcon,
  SparklesIcon,
  WhatsAppIcon,
} from '../common/Icons';

const ROOM_TYPES = [
  'હોલ (Living Room)',
  'માસ્ટર બેડરૂમ',
  'ગેસ્ટ / બીજો રૂમ',
];

export default function AiAssistantPage({
  settings,
  isAdmin = false,
  onBackToHome,
  onOpenSettings,
  onApplySofaMaterial,
  onApplyBedMaterial,
  onApplyCurtains,
  onSetCustomer,
  showToast,
}) {
  const apiKey = settings?.ai?.geminiApiKey || '';
  const model = settings?.ai?.model || 'gemini-3.5-flash-lite';
  const hasPersonalKey = Boolean(String(apiKey).trim());

  const { quotaStatus, refreshQuotaStatus } = useAiQuotaStatus(apiKey);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine !== false
  );
  const isQuotaExhausted = quotaStatus.exhausted;

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const [activeTab, setActiveTab] = useState('project'); // 'project' | 'room'

  // Feature 1: Diary Slip / Voice -> Project Scanner
  const [noteText, setNoteText] = useState('');
  const [slipImage, setSlipImage] = useState(null);
  const [voiceAudio, setVoiceAudio] = useState(null);
  const [isRecording, setIsRecording] = useState(false);
  const [projectLoading, setProjectLoading] = useState(false);
  const [projectResult, setProjectResult] = useState(null);
  const [projectSource, setProjectSource] = useState('');

  // Feature 4: Room Interior Photo -> Fabric & Curtain Advisor
  const [roomType, setRoomType] = useState(ROOM_TYPES[0]);
  const [roomImage, setRoomImage] = useState(null);
  const [roomNotes, setRoomNotes] = useState('');
  const [roomLoading, setRoomLoading] = useState(false);
  const [roomAdvice, setRoomAdvice] = useState(null);

  const recorderRef = useRef(null);
  const streamRef = useRef(null);

  useEffect(() => {
    return () => {
      if (recorderRef.current && recorderRef.current.state === 'recording') {
        recorderRef.current.stop();
      }
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const handleUploadSlipPhoto = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const encoded = await fileToInlineData(file);
      setSlipImage(encoded);
    } catch (err) {
      showToast?.(err.message || 'ફોટો અપલોડમાં ભૂલ આવી.');
    }
  };

  const handleToggleVoiceRecording = async () => {
    if (isRecording && recorderRef.current) {
      recorderRef.current.stop();
      setIsRecording(false);
      return;
    }

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      showToast?.('આ બ્રાઉઝરમાં માઇક રેકોર્ડિંગ સપોર્ટ નથી — કૃપા કરીને નીચે ટાઇપ કરો.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const chunks = [];
      const recorder = new MediaRecorder(stream);
      recorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        if (chunks.length === 0) return;
        const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
        try {
          const encoded = await fileToInlineData(blob);
          setVoiceAudio({ ...encoded, sizeKb: Math.max(1, Math.round(blob.size / 1024)) });
          showToast?.('વોઇસ રેકોર્ડ થઈ ગયો! હવે "AI દ્વારા માપ છૂટા પાડો" દબાવો.');
        } catch {
          showToast?.('વોઇસ ફાઈલ પ્રોસેસ કરવામાં ભૂલ.');
        }
      };

      recorder.start();
      setIsRecording(true);
    } catch {
      showToast?.('માઇકની પરવાનગી નથી મળી. બ્રાઉઝરમાં માઇક્રોફોન Allow કરો.');
    }
  };

  const handleAnalyzeProject = async () => {
    if (isQuotaExhausted) {
      showToast?.(quotaStatus.reason);
      return;
    }
    if (!noteText.trim() && !slipImage && !voiceAudio) {
      showToast?.('પહેલા ચિઠ્ઠીનો ફોટો લો, વોઇસ રેકોર્ડ કરો અથવા માપ લખો.');
      return;
    }
    setProjectLoading(true);
    try {
      const { source, data } = await analyzeProjectSlipOrVoice({
        text: noteText,
        imageData: slipImage,
        audioData: voiceAudio,
        apiKey,
        model,
      });
      setProjectResult(data);
      setProjectSource(source);
      if (!data.sofa && !data.bedMaterial && data.curtains.length === 0 && !data.customerName) {
        showToast?.('કોઈ ચોક્કસ માપ મળ્યું નહીં — થોડું વધુ સ્પષ્ટ લખો.');
      }
    } catch (err) {
      refreshQuotaStatus();
      showToast?.(err.message || 'AI વિશ્લેષણમાં ભૂલ આવી.');
    } finally {
      setProjectLoading(false);
    }
  };

  const handleRunDemoSlip = async () => {
    const sample = getDemoProjectSampleText();
    setNoteText(sample);
    setSlipImage(null);
    setVoiceAudio(null);
    setProjectLoading(true);
    try {
      const { source, data } = await analyzeProjectSlipOrVoice({
        text: sample,
        offlineOnly: true,
      });
      setProjectResult(data);
      setProjectSource(source);
    } finally {
      setProjectLoading(false);
    }
  };

  const handleUploadRoomPhoto = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const encoded = await fileToInlineData(file);
      setRoomImage(encoded);
    } catch (err) {
      showToast?.(err.message || 'ફોટો અપલોડમાં ભૂલ આવી.');
    }
  };

  const handleAnalyzeRoom = async () => {
    if (isQuotaExhausted) {
      showToast?.(quotaStatus.reason);
      return;
    }
    if (!roomImage) {
      showToast?.('પહેલા રૂમ / હોલ / બેડરૂમનો ફોટો પસંદ કરો.');
      return;
    }
    setRoomLoading(true);
    try {
      const advice = await analyzeRoomInterior({
        imageData: roomImage,
        roomType,
        notes: roomNotes,
        apiKey,
        model,
      });
      setRoomAdvice(advice);
    } catch (err) {
      refreshQuotaStatus();
      showToast?.(err.message || 'રૂમ ફોટો વિશ્લેષણ નિષ્ફળ ગયું.');
    } finally {
      setRoomLoading(false);
    }
  };

  const handleShareRoomAdviceWhatsApp = () => {
    if (!roomAdvice) return;
    const shop = settings?.shopName || 'Sofa Nirman';
    const recs = roomAdvice.sofaRecommendations
      .map((r, i) => `${i + 1}. *${r.title}* (${r.material})\n   • રંગ: ${r.mainColor} + ${r.cushionColor}`)
      .join('\n');
    const c = roomAdvice.curtainRecommendation;
    const msg = [
      `*${shop} — ઇન્ટિરિયર કલર અને પડદા સલાહ (${roomType})*`,
      '',
      roomAdvice.customerPitch || roomAdvice.roomSummary,
      '',
      '*સોફા / હેડબોર્ડ કોમ્બિનેશન:*',
      recs,
      '',
      `*મેચિંગ પડદા:* ${c.type} (${c.primaryShade})`,
      ...(settings?.shopPhone ? ['', `📞 ${settings.shopPhone}`] : []),
    ].join('\n');

    shareOnWhatsApp({
      phone: projectResult?.customerPhone || '',
      message: msg,
      showToast,
    });
  };

  const customerObj = projectResult
    ? { name: projectResult.customerName, phone: projectResult.customerPhone }
    : {};

  return (
    <div className="ai-page-shell">
      {/* Branded Studio Header Banner */}
      <section className="ai-hero-banner no-print">
        <div className="ai-hero-bar">
          <button
            type="button"
            className="ai-back-btn"
            onClick={onBackToHome}
            title="હોમ પર જાઓ"
          >
            <ArrowLeftIcon size={18} />
          </button>
          <div className="ai-hero-eyebrow">
            <SparklesIcon size={13} />
            <span>AI સહાયક</span>
          </div>
          {(isAdmin || isQuotaExhausted || !isOnline) && (
            <div className="ai-hero-status-col">
              <span
                className={`ai-status-pill ${
                  isQuotaExhausted
                    ? 'exhausted'
                    : !isOnline
                      ? 'offline'
                      : 'online'
                }`}
              >
                {isQuotaExhausted
                  ? isAdmin
                    ? '⛔ AI ફ્રી લિમિટ પૂર્ણ'
                    : '⛔ AI હાલ બંધ છે'
                  : !isOnline
                    ? '○ ઓફલાઇન (ડેમો)'
                    : hasPersonalKey
                      ? '● Gemini AI (વ્યક્તિગત Key)'
                      : '● Gemini AI (સર્વર)'}
              </span>
              {isAdmin && !isQuotaExhausted && isOnline && (
                <span className="ai-usage-chip">
                  વપરાશ: {quotaStatus.used}/{quotaStatus.limit}
                </span>
              )}
              {isAdmin && isQuotaExhausted && onOpenSettings && (
                <button
                  type="button"
                  className="btn ai-key-cta"
                  onClick={onOpenSettings}
                >
                  સેટિંગ્સ →
                </button>
              )}
            </div>
          )}
        </div>
        <h2 className="ai-hero-title">ડાયરી સ્કેન અને ઇન્ટિરિયર કલર સલાહ</h2>
        <p className="ai-hero-sub">
          ચિઠ્ઠી કે અવાજ પરથી માપ અને રૂમ ફોટો પરથી ગ્રાહક માટે કલર-પડદા સૂચનો
        </p>
      </section>

      {isQuotaExhausted && (
        <div className="ai-quota-banner no-print" role="alert">
          <div className="ai-quota-banner-title">
            {isAdmin
              ? '⛔ AI ફ્રી-ટાયર લિમિટ પૂર્ણ થઈ ગઈ છે (સુવિધા આપમેળે બંધ)'
              : '⛔ AI સુવિધા હાલ ઉપલબ્ધ નથી'}
          </div>
          <p className="ai-quota-banner-msg">
            {isAdmin
              ? `${quotaStatus.reason} કોઈ પેઇડ API ચાર્જ લાગતો નથી. `
              : 'AI સુવિધાની ફ્રી લિમિટ અથવા સમયમર્યાદા પૂરી થઈ ગઈ હોવાથી તે હાલ પૂરતી બંધ છે. '}
            તમે નીચે <strong>સેમ્પલ ચિઠ્ઠી / ડેમો</strong> અને બધા ઓફલાઇન કેલ્ક્યુલેટર મફતમાં વાપરી શકો છો.
          </p>
        </div>
      )}

      {/* Visual Feature Mode Cards */}
      <div className="ai-mode-grid no-print" role="tablist" aria-label="AI ટૂલ્સ">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'project'}
          className={`ai-mode-card ${activeTab === 'project' ? 'active' : ''}`}
          onClick={() => setActiveTab('project')}
        >
          <span className="ai-mode-icon">
            <FileTextIcon size={20} />
          </span>
          <span className="ai-mode-copy">
            <strong>ચિઠ્ઠી / વોઇસ સ્કેનર</strong>
            <span>ફોટો, અવાજ કે નોટમાંથી સોફા-બેડ-પડદા માપ છૂટા પાડો</span>
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'room'}
          className={`ai-mode-card ${activeTab === 'room' ? 'active' : ''}`}
          onClick={() => setActiveTab('room')}
        >
          <span className="ai-mode-icon">
            <PaletteIcon size={20} />
          </span>
          <span className="ai-mode-copy">
            <strong>રૂમ ફોટો કલર સલાહ</strong>
            <span>દિવાલ અને ફ્લોર જોઈને ૩ બેસ્ટ સોફા-પડદા કોમ્બો</span>
          </span>
        </button>
      </div>

      {activeTab === 'project' && (
        <div className="workspace-grid">
          <div className="workspace-main">
            <div className="form-card ai-panel-card">
              <div className="ai-step-head">
                <span className="ai-step-num">૧</span>
                <div>
                  <strong>ચિઠ્ઠી, વોઇસ અથવા ટૂંકું લખાણ આપો</strong>
                  <span>ત્રણમાંથી કોઈપણ એક રીતથી માપ આપો</span>
                </div>
              </div>

              <div className="ai-input-tools-row">
                <label
                  className={`ai-capture-tile ${slipImage ? 'has-media' : ''} ${
                    isQuotaExhausted ? 'is-disabled' : ''
                  }`}
                >
                  <span className="ai-capture-icon">
                    <CameraIcon size={20} />
                  </span>
                  <span className="ai-capture-text">
                    <strong>{slipImage ? 'ચિઠ્ઠીનો ફોટો તૈયાર' : 'ચિઠ્ઠીનો ફોટો લો'}</strong>
                    <span>
                      {isQuotaExhausted
                        ? 'ફ્રી લિમિટ પૂર્ણ — AI બંધ છે'
                        : slipImage
                          ? 'બદલવા ટૅપ કરો'
                          : 'કેમેરા કે ગેલેરીમાંથી'}
                    </span>
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    disabled={isQuotaExhausted}
                    style={{ display: 'none' }}
                    onChange={handleUploadSlipPhoto}
                  />
                </label>

                <button
                  type="button"
                  disabled={isQuotaExhausted}
                  className={`ai-capture-tile ${isRecording ? 'recording' : voiceAudio ? 'has-media' : ''} ${
                    isQuotaExhausted ? 'is-disabled' : ''
                  }`}
                  onClick={handleToggleVoiceRecording}
                >
                  <span className="ai-capture-icon">
                    <MicIcon size={20} />
                  </span>
                  <span className="ai-capture-text">
                    <strong>
                      {isRecording
                        ? 'રેકોર્ડિંગ ચાલુ છે...'
                        : voiceAudio
                        ? `વોઇસ તૈયાર (${voiceAudio.sizeKb} KB)`
                        : 'બોલીને રેકોર્ડ કરો'}
                    </strong>
                    <span>
                      {isQuotaExhausted
                        ? 'ફ્રી લિમિટ પૂર્ણ — AI બંધ છે'
                        : isRecording
                          ? 'બંધ કરવા ટૅપ કરો'
                          : 'ગુજરાતી કે હિન્દીમાં'}
                    </span>
                  </span>
                </button>
              </div>

              {(slipImage?.previewUrl || voiceAudio) && (
                <div className="ai-attachments-stack">
                  {slipImage?.previewUrl && (
                    <div className="ai-preview-chip">
                      <img src={slipImage.previewUrl} alt="ચિઠ્ઠીનો ફોટો" className="ai-thumb" />
                      <span>ચિઠ્ઠીનો ફોટો અપલોડ થયો છે</span>
                      <button
                        type="button"
                        className="btn-icon-del"
                        onClick={() => setSlipImage(null)}
                        aria-label="ફોટો દૂર કરો"
                      >
                        ✕
                      </button>
                    </div>
                  )}

                  {voiceAudio && (
                    <div className="ai-preview-chip">
                      <span>🎙️ ઓડિયો ક્લિપ ({voiceAudio.sizeKb} KB) તૈયાર છે</span>
                      <button
                        type="button"
                        className="btn-icon-del"
                        onClick={() => setVoiceAudio(null)}
                        aria-label="વોઇસ દૂર કરો"
                      >
                        ✕
                      </button>
                    </div>
                  )}
                </div>
              )}

              <div className="form-group" style={{ marginTop: '12px', marginBottom: '6px' }}>
                <div className="ai-label-row">
                  <label htmlFor="ai-project-text">અથવા ટૂંકું લખાણ / WhatsApp નોટ લખો</label>
                  <div className="ai-mini-actions">
                    <button
                      type="button"
                      className="ai-chip-link"
                      onClick={handleRunDemoSlip}
                    >
                      <SparklesIcon size={13} />
                      <span>સેમ્પલ ચિઠ્ઠી ભરો</span>
                    </button>
                    {noteText && (
                      <button
                        type="button"
                        className="ai-chip-link muted"
                        onClick={() => {
                          setNoteText('');
                          setProjectResult(null);
                          setProjectSource('');
                        }}
                      >
                        સાફ કરો
                      </button>
                    )}
                  </div>
                </div>
                <textarea
                  id="ai-project-text"
                  className="ai-note-textarea"
                  rows={4}
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                  placeholder="દા.ત. નરેશભાઈ 9876543210, હોલ L-આકાર સોફો 8+6 2 હેન્ડલ ભાગવાળો, બેડ 6×5 ટેકો 72×24, બારી 84×60 ચપટી..."
                />
              </div>

              <div className="ai-submit-row">
                <button
                  type="button"
                  className="btn btn-primary btn-full"
                  disabled={isQuotaExhausted || projectLoading}
                  onClick={handleAnalyzeProject}
                >
                  <SparklesIcon size={17} />
                  <span>
                    {isQuotaExhausted
                      ? 'ફ્રી AI લિમિટ પૂર્ણ — બંધ છે'
                      : projectLoading
                        ? 'AI માપ સમજી રહ્યું છે...'
                        : 'AI દ્વારા માપ છૂટા પાડો →'}
                  </span>
                </button>
              </div>
            </div>
          </div>

          <aside className="workspace-side">
            <div className="form-card ai-panel-card">
              <div className="ai-step-head" style={{ justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span className="ai-step-num">૨</span>
                  <div>
                    <strong>છૂટા પાડેલા માપ અને એક્શન</strong>
                    <span>ચકાસીને સીધા કેલ્ક્યુલેટરમાં ખોલો</span>
                  </div>
                </div>
                {projectSource && (
                  <span className="calc-meta-pill">
                    {projectSource === 'gemini' ? 'Gemini AI' : 'સ્માર્ટ પાર્સર'}
                  </span>
                )}
              </div>

              {!projectResult ? (
                <div className="ai-empty-guide">
                  <div className="ai-empty-icon">📋</div>
                  <strong>આ કેવી રીતે કામ કરે છે?</strong>
                  <ul>
                    <li>૧. ડાયરી ચિઠ્ઠીનો ફોટો, અવાજ કે ટૂંકી નોટ આપો</li>
                    <li>૨. AI ગ્રાહક, સોફા, બેડ અને પડદા અલગ તારવશે</li>
                    <li>૩. ૧ ટૅપમાં જે-તે કેલ્ક્યુલેટરમાં બધા માપ ભરાઈ જશે</li>
                  </ul>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {(projectResult.customerName || projectResult.customerPhone) && (
                    <div className="ai-result-card">
                      <div className="ai-result-head">
                        <strong>👤 ગ્રાહક વિગત</strong>
                        <button
                          type="button"
                          className="btn btn-outline"
                          style={{ padding: '4px 10px', fontSize: '11.5px' }}
                          onClick={() => {
                            onSetCustomer?.(customerObj);
                            showToast?.('ગ્રાહકનું નામ અને ફોન સેટ થઈ ગયા!');
                          }}
                        >
                          <CheckIcon size={13} />
                          <span>કોટેશનમાં સેટ કરો</span>
                        </button>
                      </div>
                      <div className="form-row" style={{ marginBottom: 0, marginTop: '8px' }}>
                        <input
                          type="text"
                          value={projectResult.customerName}
                          placeholder="ગ્રાહકનું નામ"
                          onChange={(e) =>
                            setProjectResult((p) => ({ ...p, customerName: e.target.value }))
                          }
                        />
                        <input
                          type="text"
                          value={projectResult.customerPhone}
                          placeholder="ફોન નંબર"
                          onChange={(e) =>
                            setProjectResult((p) => ({ ...p, customerPhone: e.target.value }))
                          }
                        />
                      </div>
                    </div>
                  )}

                  {projectResult.sofa && (
                    <div className="ai-result-card">
                      <div className="ai-result-head">
                        <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                          <SofaIcon size={16} />
                          <span>સોફા મટિરિયલ</span>
                        </strong>
                        <span className="calc-meta-pill">
                          {round2(
                            calculateTotalSofaInches(
                              projectResult.sofa.sections,
                              projectResult.sofa.handleCount
                            ) / 12
                          )}{' '}
                          ફૂટ · {projectResult.sofa.handleCount} હેન્ડલ
                        </span>
                      </div>
                      <div className="ai-result-sub">
                        ભાગ: {projectResult.sofa.sections.length} · મોડ:{' '}
                        {projectResult.sofa.purpose === 'sofa_cover'
                          ? 'સોફા કવર'
                          : projectResult.sofa.tekoMode === 'bhag'
                          ? 'ભાગવાળો ટેકો'
                          : projectResult.sofa.tekoMode === 'lining12mm'
                          ? '12mm લાઇનિંગ'
                          : 'સાદો ટેકો'}
                      </div>
                      <button
                        type="button"
                        className="btn btn-primary btn-full"
                        style={{ marginTop: '9px' }}
                        onClick={() => onApplySofaMaterial?.(projectResult.sofa, customerObj)}
                      >
                        <span>સોફા મટિરિયલમાં ખોલો</span>
                        <ArrowRightIcon size={15} />
                      </button>
                    </div>
                  )}

                  {projectResult.bedMaterial && (
                    <div className="ai-result-card">
                      <div className="ai-result-head">
                        <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                          <BedIcon size={16} />
                          <span>બેડ / હેડબોર્ડ મટિરિયલ</span>
                        </strong>
                        <span className="calc-meta-pill">
                          {projectResult.bedMaterial.workType === 'combine'
                            ? 'બેડ + બેડ-બેક'
                            : projectResult.bedMaterial.workType === 'bedback'
                            ? 'ફક્ત બેડ-બેક'
                            : 'ફક્ત બેડ'}
                        </span>
                      </div>
                      <div className="ai-result-sub">
                        {projectResult.bedMaterial.workType !== 'bedback' &&
                          `બેડ: ${projectResult.bedMaterial.lengthFt}×${projectResult.bedMaterial.widthFt} ફૂટ`}
                        {projectResult.bedMaterial.workType === 'combine' && ' · '}
                        {projectResult.bedMaterial.workType !== 'bed' &&
                          `ટેકો: ${projectResult.bedMaterial.bedbackWidthIn}"×${projectResult.bedMaterial.bedbackHeightIn}"`}
                      </div>
                      <button
                        type="button"
                        className="btn btn-primary btn-full"
                        style={{ marginTop: '9px' }}
                        onClick={() => onApplyBedMaterial?.(projectResult.bedMaterial, customerObj)}
                      >
                        <span>બેડ મટિરિયલમાં ખોલો</span>
                        <ArrowRightIcon size={15} />
                      </button>
                    </div>
                  )}

                  {projectResult.curtains.length > 0 && (
                    <div className="ai-result-card">
                      <div className="ai-result-head">
                        <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                          <CurtainIcon size={16} />
                          <span>પડદા ({projectResult.curtains.length} બારી)</span>
                        </strong>
                      </div>
                      <div className="ai-result-sub">
                        {projectResult.curtains
                          .map(
                            (w) =>
                              `${w.roomName} (${w.heightInches}"×${w.widthInches}" · ${
                                CURTAIN_CONFIG[w.type]?.name || w.type
                              })`
                          )
                          .join(' | ')}
                      </div>
                      <button
                        type="button"
                        className="btn btn-maroon btn-full"
                        style={{ marginTop: '9px' }}
                        onClick={() => onApplyCurtains?.(projectResult.curtains, customerObj)}
                      >
                        <span>બધી બારીઓ પડદામાં ખોલો</span>
                        <ArrowRightIcon size={15} />
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </aside>
        </div>
      )}

      {activeTab === 'room' && (
        <div className="workspace-grid">
          <div className="workspace-main">
            <div className="form-card ai-panel-card">
              <div className="ai-step-head">
                <span className="ai-step-num">૧</span>
                <div>
                  <strong>ગ્રાહકના રૂમ / હોલનો ફોટો આપો</strong>
                  <span>દિવાલ, ટાઇલ્સ અને લાઈટિંગ પ્રમાણે શ્રેષ્ઠ મેચિંગ માટે</span>
                </div>
              </div>

              <div className="tab-group" style={{ marginBottom: '12px' }}>
                {ROOM_TYPES.map((rt) => (
                  <button
                    key={rt}
                    type="button"
                    className={`tab ${roomType === rt ? 'active' : ''}`}
                    onClick={() => setRoomType(rt)}
                  >
                    {rt}
                  </button>
                ))}
              </div>

              <label className={`ai-upload-dropzone ${isQuotaExhausted ? 'is-disabled' : ''}`}>
                {roomImage?.previewUrl ? (
                  <div className="ai-room-img-wrap">
                    <img
                      src={roomImage.previewUrl}
                      alt="રૂમનો ફોટો"
                      className="ai-room-preview"
                    />
                    <span className="ai-room-change-badge">📷 ફોટો બદલો</span>
                  </div>
                ) : (
                  <div className="ai-upload-empty">
                    <span className="ai-upload-circle">
                      <CameraIcon size={26} />
                    </span>
                    <strong>રૂમ / દિવાલનો ફોટો અપલોડ કરો</strong>
                    <span>
                      {isQuotaExhausted
                        ? 'ફ્રી લિમિટ પૂર્ણ — AI સુવિધા બંધ છે'
                        : 'દિવાલ, ટાઇલ્સ અને લાકડાનું ફર્નિચર દેખાય તેવો ફોટો પસંદ કરો'}
                    </span>
                  </div>
                )}
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  disabled={isQuotaExhausted}
                  style={{ display: 'none' }}
                  onChange={handleUploadRoomPhoto}
                />
              </label>

              <div className="form-group" style={{ marginTop: '12px' }}>
                <label htmlFor="ai-room-notes">ખાસ પસંદગી (વૈકલ્પિક)</label>
                <input
                  id="ai-room-notes"
                  type="text"
                  disabled={isQuotaExhausted}
                  value={roomNotes}
                  onChange={(e) => setRoomNotes(e.target.value)}
                  placeholder="દા.ત. ઘરમાં નાના બાળકો છે, સફાઈમાં સરળ કાપડ જોઈએ / ડાર્ક શેડ પસંદ"
                />
              </div>

              <div className="ai-submit-row">
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={isQuotaExhausted || roomLoading}
                  onClick={handleAnalyzeRoom}
                >
                  <SparklesIcon size={17} />
                  <span>
                    {isQuotaExhausted
                      ? 'ફ્રી AI લિમિટ પૂર્ણ — બંધ'
                      : roomLoading
                        ? 'ફોટો તપાસી રહ્યા છીએ...'
                        : 'AI કલર અને પડદા સલાહ લો →'}
                  </span>
                </button>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setRoomAdvice(getDemoRoomInteriorAdvice())}
                >
                  ડેમો જુઓ
                </button>
              </div>
            </div>
          </div>

          <aside className="workspace-side">
            <div className="form-card ai-panel-card">
              <div className="ai-step-head">
                <span className="ai-step-num">૨</span>
                <div>
                  <strong>AI કલર, કાપડ અને પડદા સલાહ</strong>
                  <span>ગ્રાહકને દુકાને જ બતાવો કે WhatsApp મોકલો</span>
                </div>
              </div>

              {!roomAdvice ? (
                <div className="ai-empty-guide">
                  <div className="ai-empty-icon">
                    <PaletteIcon size={24} />
                  </div>
                  <strong>તમારા રૂમ મુજબ પર્સનલ સલાહ</strong>
                  <ul>
                    <li>• દિવાલ અને ફ્લોર ટાઇલ્સના રંગની ઓળખ</li>
                    <li>• ૩ બેસ્ટ સોફા / હેડબોર્ડ કલર કોમ્બિનેશન</li>
                    <li>• મેચિંગ પડદાનો પ્રકાર, શેડ અને WhatsApp મેસેજ</li>
                  </ul>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <div className="ai-room-summary-box">
                    <div className="ai-room-summary-text">
                      <strong>રૂમ વિશ્લેષણ:</strong> {roomAdvice.roomSummary}
                    </div>
                    <div className="ai-tone-pills">
                      <span>🧱 દિવાલ: <strong>{roomAdvice.wallTone}</strong></span>
                      <span>🪵 ફ્લોર: <strong>{roomAdvice.floorTone}</strong></span>
                    </div>
                  </div>

                  {roomAdvice.sofaRecommendations.map((rec, idx) => (
                    <div key={idx} className="ai-result-card ai-color-card">
                      <div className="ai-result-head">
                        <strong>{idx + 1}. {rec.title}</strong>
                        <span className="calc-meta-pill">{rec.material}</span>
                      </div>
                      <div className="ai-swatch-row">
                        <div className="ai-swatch-block">
                          <span
                            className="ai-swatch-dot lg"
                            style={{ backgroundColor: rec.mainHex }}
                          />
                          <div>
                            <small>મેઇન સીટ</small>
                            <strong>{rec.mainColor}</strong>
                          </div>
                        </div>
                        <div className="ai-swatch-block">
                          <span
                            className="ai-swatch-dot lg"
                            style={{ backgroundColor: rec.cushionHex }}
                          />
                          <div>
                            <small>કુશન / પાઇપિંગ</small>
                            <strong>{rec.cushionColor}</strong>
                          </div>
                        </div>
                      </div>
                      <div className="ai-result-sub">{rec.whyItFits}</div>
                    </div>
                  ))}

                  <div className="ai-result-card ai-curtain-advice-card">
                    <div className="ai-result-head">
                      <strong>🪟 મેચિંગ પડદાની સલાહ</strong>
                      <span className="form-badge maroon" style={{ margin: 0, padding: '2px 8px', fontSize: '11px' }}>
                        {roomAdvice.curtainRecommendation.type}
                      </span>
                    </div>
                    <div className="ai-swatch-row">
                      <div className="ai-swatch-block" style={{ flex: '1 1 100%' }}>
                        <span
                          className="ai-swatch-dot lg"
                          style={{ backgroundColor: roomAdvice.curtainRecommendation.primaryHex }}
                        />
                        <div>
                          <small>પડદા શેડ કોમ્બો</small>
                          <strong>{roomAdvice.curtainRecommendation.primaryShade}</strong>
                        </div>
                      </div>
                    </div>
                    <div className="ai-result-sub">
                      {roomAdvice.curtainRecommendation.reason}
                    </div>
                  </div>

                  <button
                    type="button"
                    className="btn btn-whatsapp btn-full"
                    onClick={handleShareRoomAdviceWhatsApp}
                  >
                    <WhatsAppIcon size={17} />
                    <span>ગ્રાહકને WhatsApp પર સલાહ મોકલો</span>
                  </button>
                </div>
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
