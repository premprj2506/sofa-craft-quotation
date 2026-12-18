import { useMemo, useState } from 'react';
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  BedIcon,
  CloudIcon,
  CurtainIcon,
  HelpCircleIcon,
  QuotesIcon,
  RulerIcon,
  SearchIcon,
  SettingsIcon,
  SofaIcon,
  SparklesIcon,
} from './Icons';

const getHelpCategories = (isAdmin) => [
  { id: 'all', label: 'બધું' },
  { id: 'sofa', label: 'સોફા' },
  { id: 'bed', label: 'બેડ / ટેકો' },
  { id: 'curtains', label: 'પડદા' },
  { id: 'quotes', label: 'બિલ અને શેર' },
  { id: 'cloud', label: isAdmin ? 'ક્લાઉડ / Admin' : 'ક્લાઉડ સિંક' },
];

const QUICK_STEPS = [
  {
    step: '૧',
    title: 'માપ અથવા સેવા પસંદ કરો',
    desc: 'હોમ પરથી મટિરિયલ કેલ્ક્યુલેટર (સોફા / બેડ) અથવા સીધું ગ્રાહક કોટેશન ખોલો.',
  },
  {
    step: '૨',
    title: 'ગ્રાહક બિલ અને ભાવ ઉમેરો',
    desc: 'મટિરિયલમાંથી 1 ક્લિકમાં "કોટેશનમાં ઉમેરો" કરો, ડિસ્કાઉન્ટ કે બાનું નાખો અને સેવ કરો.',
  },
  {
    step: '૩',
    title: 'PDF / WhatsApp મોકલો અને ટ્રેક કરો',
    desc: 'ગ્રાહકને પાક્કું બિલ મોકલો અને કારીગર માટે અલગ કટિંગ શીટ પ્રિન્ટ/શેર કરો.',
  },
];

const HELP_TOPICS = [
  {
    id: 'sofa-material',
    category: 'sofa',
    title: 'સોફા મટિરિયલ કેલ્ક્યુલેટર',
    subtitle: 'કાપડ, 4"/2"/1" ફોમ શીટ, ફેવિકોલ, માદરપાટ અને અંદાજિત ખર્ચ',
    targetPage: 'material',
    ctaLabel: 'સોફા મટિરિયલ ખોલો',
    adminOnly: false,
    keywords: 'sofa material foam sheet kapad handle lounger L shape cover ફૂટ ઇંચ ફોમ કાપડ હેન્ડલ',
    points: [
      'ઉપરથી કામ પસંદ કરો: "આખો સોફો બનાવવા માટે" અથવા "સોફાના કવર માટે" (સાદા / સ્પંચવાળા).',
      'તૈયાર આકાર (સીધો, બે, L-આકાર, L+લોન્જર, C-આકાર) માંથી પસંદ કરો અથવા "જાતે ભાગ ઉમેરો" વાપરો.',
      'ફૂટ અને ઇંચ બંને રીતે માપ ભરી શકાય છે; જમણી બાજુ તરત કુલ મીટર (54" પનો, 1 મી. = 39") અને શ્રેષ્ઠ ફોમ શીટ (4×6 / 5×6 / 6×6) દેખાશે.',
      '"જૂના સોફા કોટેશનમાં ઉમેરો →" દબાવતાં જ બધું મટિરિયલ અને મજૂરી (ડિફોલ્ટ ₹150/ફૂટ) સીધી ગ્રાહક બિલમાં ભરાઈ જશે.',
    ],
  },
  {
    id: 'bed-material',
    category: 'bed',
    title: 'બેડ અને હેડબોર્ડ (ટેકો) મટિરિયલ',
    subtitle: 'ફક્ત બેડ, ફક્ત ટેકો, અથવા બેડ + ટેકો બંને એકસાથે',
    targetPage: 'bedMaterial',
    ctaLabel: 'બેડ મટિરિયલ ખોલો',
    adminOnly: false,
    keywords: 'bed headboard bedback teko bhag tanka leather kapad બેડ ટેકો ભાગ ટાંકા લેધર',
    points: [
      'કામ મુજબ 3 ટેબમાંથી પસંદ કરો: "ફક્ત બેડ", "ફક્ત બેડ-બેક (ટેકો)" અથવા "બેડ + બેડ-બેક".',
      'ટેકામાં 4 ડિઝાઇન મળે છે: સીધો ટેકો, ભાગ વાળો (સરખા / અલગ-અલગ ભાગ + તૈયાર સૂચનો), ટાંકા વાળો અને કસ્ટમ.',
      'શેડ વાળું કાપડ અને લેધર ની ગણતરી અલગ-અલગ આપોઆપ થાય છે.',
      'એક ઘરના અલગ-અલગ રૂમ માટે "+ બીજો બેડ / બેડ-બેક ઉમેરો" દબાવી એક જ બિલમાં બધા ઉમેરી શકાય છે.',
    ],
  },
  {
    id: 'curtains-calc',
    category: 'curtains',
    title: 'પડદા અને બ્લાઇન્ડ્સ કેલ્ક્યુલેટર',
    subtitle: 'આઇલેટ (રિંગ), અમેરિકન પ્લીટ, રોમન અને ઝેબ્રા બ્લાઇન્ડ',
    targetPage: 'curtains',
    ctaLabel: 'પડદા કેલ્ક્યુલેટર ખોલો',
    adminOnly: false,
    keywords: 'curtain eyelet american pleat roman zebra blind window પડદા આઇલેટ બારી પાઇપ',
    points: [
      'પડદાનો પ્રકાર પસંદ કરી બારીની પહોળાઈ અને ઊંચાઈ ઇંચમાં લખો — પના અને કાપડના મીટર આપમેળે ગણાશે.',
      'એક જ ગ્રાહકની બધી બારીઓ ઉમેરવા "+ બીજી બારી ઉમેરો" વાપરો, અથવા "મુખ્ય બિલમાં ઉમેરો" થી સોફા બિલ સાથે જોડો.',
      'દરેક કોટેશનમાં ડિલિવરી તારીખ, ફેબ્રિક કોડ અને બાનું/સ્ટેટસ સેવ કરી PDF કે WhatsApp થી મોકલી શકાય છે.',
    ],
  },
  {
    id: 'quotes-billing',
    category: 'quotes',
    title: 'ગ્રાહક બિલ, સંયુક્ત કાર્ટ અને કારીગર શીટ',
    subtitle: 'સોફા + બેડ + પડદા એક જ બિલમાં, બાનું અને બાકી રકમનો હિસાબ',
    targetPage: 'quotes',
    ctaLabel: 'કોટેશન લિસ્ટ જુઓ',
    adminOnly: false,
    keywords: 'quotation bill pdf whatsapp advance status combined cart karigar sheet કોટેશન બિલ બાનું',
    points: [
      'કોઈ પણ ગ્રાહક માટે હોમ પરથી નવું કોટેશન શરૂ કરો — અલગ-અલગ સેવાઓ (સોફા + બેડ + પડદા) "કાર્ટમાં ઉમેરો" વડે 1 જ સંયુક્ત બિલમાં જોડી શકાય છે.',
      'દરેક કોટેશન પર "બાકી / કન્ફર્મ / પૂર્ણ" સ્ટેટસ, બાનું (Advance), ડિસ્કાઉન્ટ અને ડિલિવરી તારીખ અપડેટ કરી શકાય છે.',
      'ગ્રાહક PDF / WhatsApp માં માત્ર ગ્રાહકનો ભાવ જ દેખાય છે; કારીગરનો હોલસેલ મટિરિયલ ખર્ચ ક્યારેય ગ્રાહક બિલમાં જતો નથી.',
      'બિલ ખુલ્લું હોય ત્યારે નીચે "નફો અને પડતર ખર્ચ હિસાબ" માં વાસ્તવિક કુલ ખર્ચ દાખલ કરીને ગ્રાહક મુજબ ચોખ્ખો નફો (અને %) ચકાસી શકાય છે.',
      'બિલની અંદરથી "કારીગર કટિંગ શીટ" અલગ પ્રિન્ટ કે PDF ડાઉનલોડ કરી કારીગરને આપી શકાય છે.',
    ],
  },
  {
    id: 'ai-helper',
    category: 'quotes',
    title: 'AI ચિઠ્ઠી / વોઇસ સ્કેનર અને કલર સલાહ',
    subtitle: 'હાથથી લખેલી ચિઠ્ઠીનો ફોટો કે બોલેલા માપમાંથી ઓટો-ફોર્મ ભરો',
    targetPage: 'ai',
    ctaLabel: 'AI સહાયક ખોલો',
    adminOnly: false,
    keywords: 'ai gemini photo voice note color match ચિઠ્ઠી વોઇસ ફોટો કલર',
    points: [
      'ડાયરી/ચિઠ્ઠીનો ફોટો પાડો, ગુજરાતી/હિન્દીમાં બોલીને રેકોર્ડ કરો, અથવા WhatsApp લખાણ પેસ્ટ કરો — AI સોફા, બેડ અને પડદાના માપ છૂટા પાડશે.',
      'તૈયાર થયેલા માપ ૧ ટેપમાં સીધા સોફા, બેડ અથવા પડદા કેલ્ક્યુલેટરમાં ભરાઈ જશે.',
      '"રૂમ ફોટો કલર સલાહ" માં ગ્રાહકના રૂમનો ફોટો અપલોડ કરી સોફા અને પડદા માટે ૩ શ્રેષ્ઠ કલર-કોમ્બિનેશન મેળવો.',
    ],
  },
  {
    id: 'cloud-sync',
    category: 'cloud',
    title: 'ક્લાઉડ સિંક અને ઓફલાઇન સપોર્ટ',
    subtitle: 'Google લોગિન બેકઅપ અને નેટવર્ક વગર પણ સુરક્ષિત કામ',
    targetPage: null,
    ctaLabel: '',
    adminOnly: false,
    keywords: 'cloud sync offline login backup સિંક ઓફલાઇન લોગિન',
    points: [
      'જમણી બાજુ ઉપરના પ્રોફાઇલ પિલ પર લીલું "✓" એટલે બધો ડેટા ક્લાઉડમાં સુરક્ષિત છે; પીળું "સિંક બાકી..." દેખાય તો મેનૂ ખોલી "હમણાં સિંક કરો" દબાવો.',
      'ઇન્ટરનેટ બંધ હોય ત્યારે પણ એપ પૂરી ચાલે છે અને નેટવર્ક આવતાં જ નવા બિલ આપમેળે ક્લાઉડમાં અપલોડ થઈ જાય છે.',
      'તમારા Google એકાઉન્ટમાં સેવ થયેલા બધા કોટેશન બીજા ફોન કે કમ્પ્યુટર પર લોગિન કરતાં પણ તરત મળી જશે.',
    ],
  },
  {
    id: 'cloud-admin',
    category: 'cloud',
    title: 'Admin સેટિંગ્સ, દરો અને બધા કોટેશન',
    subtitle: 'દુકાન માહિતી, Excel રેટ શીટ, સ્ટાફ રોલ અને યુઝર કોટેશન (ફક્ત Admin)',
    targetPage: 'settings',
    ctaLabel: 'સેટિંગ્સ ખોલો (Admin)',
    adminOnly: true,
    keywords: 'admin settings excel rbac role rates quotations સેટિંગ્સ દરો રોલ',
    points: [
      'Admin સેટિંગ્સમાંથી દુકાનનું નામ, ફોન, સોફા-બેડ-ગાદલા-પડદાના દરો અને Excel રેટ શીટ (ડાઉનલોડ / અપલોડ / A4 પ્રિન્ટ) મેનેજ કરી શકાય છે.',
      'સ્ટાફ રોલ મેનેજમેન્ટમાંથી કોઈ પણ યુઝરને User અથવા Admin રોલ આપી/બદલી શકાય છે.',
      'સેટિંગ્સમાં "બધા યુઝર્સના કોટેશન" ટેબ દ્વારા દુકાનના બધા સ્ટાફે બનાવેલા બિલ એક જ જગ્યાએ શોધી અને તપાસી શકાય છે.',
    ],
  },
];

const FAQ_ITEMS = [
  {
    q: 'શું ગ્રાહકને મોકલેલા PDF કે WhatsApp બિલમાં અમારા હોલસેલ મટિરિયલ ખર્ચ દેખાશે?',
    a: 'ના. મટિરિયલ કેલ્ક્યુલેટરમાં દેખાતો "અંદાજિત મટિરિયલ ખર્ચ" ફક્ત દુકાનદાર અને કારીગરના અંદાજ માટે જ છે; ગ્રાહક બિલમાં ક્યારેય ઉમેરાતો નથી.',
  },
  {
    q: 'ઇન્ટરનેટ બંધ હોય કે દુકાન/સાઇટ પર નેટવર્ક ન હોય ત્યારે એપ ચાલશે?',
    a: 'હા. એપ સંપૂર્ણ ઓફલાઇન સપોર્ટ (PWA) સાથે આવે છે — તમે નેટવર્ક વગર પણ માપ ગણી શકો અને બિલ સેવ કરી શકો છો. ઇન્ટરનેટ આવતાં જ ક્લાઉડમાં અપલોડ થઈ જશે.',
  },
  {
    q: 'ઉપર પ્રોફાઇલમાં પીળું "સિંક બાકી..." દેખાય તો શું કરવું?',
    a: 'તેનો અર્થ છે કે સ્થાનિક ફેરફાર સર્વર પર અપલોડ થવાના બાકી છે. પ્રોફાઇલ પિલ પર ક્લિક કરી "હમણાં સિંક કરો" દબાવવાથી તરત ક્લાઉડ સાથે સિંક થઈ જશે.',
  },
  {
    q: 'એક જ ગ્રાહક માટે સોફા, બેડ અને પડદાનું અલગ-અલગ નહીં પણ એક જ બિલ કેવી રીતે બનાવવું?',
    a: 'પહેલા મટિરિયલ/પડદામાંથી "કોટેશનમાં ઉમેરો" કરો, પછી ફોર્મમાં નીચે "કાર્ટમાં ઉમેરો" દબાવો અને બીજી સેવા પસંદ કરો — છેલ્લે બધાનું 1 જ સંયુક્ત બિલ બની જશે.',
  },
  {
    q: 'ફોનમાં એપની જેમ હોમ સ્ક્રીન પર કેવી રીતે રાખવું?',
    a: 'ઉપર પ્રોફાઇલ મેનૂમાં "ફોનમાં એપ ઇન્સ્ટોલ કરો" વિકલ્પ દબાવો, અથવા Chrome બ્રાઉઝરના મેનૂ (⋮) માંથી "Add to Home screen" પસંદ કરો.',
  },
];

function TopicIcon({ id }) {
  switch (id) {
    case 'sofa-material':
      return <SofaIcon size={18} />;
    case 'bed-material':
      return <BedIcon size={18} />;
    case 'curtains-calc':
      return <CurtainIcon size={18} />;
    case 'quotes-billing':
      return <QuotesIcon size={18} />;
    case 'ai-helper':
      return <SparklesIcon size={18} />;
    case 'cloud-sync':
    case 'cloud-admin':
      return <CloudIcon size={18} />;
    default:
      return <RulerIcon size={18} />;
  }
}

export default function HelpPage({
  onBack,
  onNavigate,
  isAdmin = false,
  shopName = 'Sofa Nirman',
}) {
  const [category, setCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [openTopicId, setOpenTopicId] = useState('sofa-material');
  const [openFaqIdx, setOpenFaqIdx] = useState(0);

  const helpCategories = useMemo(() => getHelpCategories(isAdmin), [isAdmin]);

  const visibleTopics = useMemo(() => {
    const term = String(searchQuery || '').trim().toLowerCase();
    return HELP_TOPICS.filter((topic) => {
      if (topic.adminOnly && !isAdmin) return false;
      if (category !== 'all' && topic.category !== category) return false;
      if (!term) return true;
      return (
        topic.title.toLowerCase().includes(term) ||
        topic.subtitle.toLowerCase().includes(term) ||
        topic.keywords.toLowerCase().includes(term) ||
        topic.points.some((p) => p.toLowerCase().includes(term))
      );
    });
  }, [category, searchQuery, isAdmin]);

  const visibleFaqs = useMemo(() => {
    const term = String(searchQuery || '').trim().toLowerCase();
    if (!term) return FAQ_ITEMS;
    return FAQ_ITEMS.filter(
      (f) => f.q.toLowerCase().includes(term) || f.a.toLowerCase().includes(term)
    );
  }, [searchQuery]);

  return (
    <div className="help-page-shell">
      <div className="form-header no-print">
        <button
          type="button"
          className="back-btn"
          onClick={onBack}
          title="હોમ પર જાઓ"
        >
          <ArrowLeftIcon size={18} />
        </button>
        <div>
          <h2 className="form-title">એપ કેવી રીતે વાપરવી? (મદદ અને ગાઈડ)</h2>
          <p className="calc-subtitle">
            {shopName || 'Sofa Nirman'} ના સોફા, બેડ, પડદા, મટિરિયલ અને બિલ સિસ્ટમની સરળ સમજૂતી
          </p>
        </div>
        <span className="form-badge teal">
          <HelpCircleIcon size={14} />
          <span>સરળ ગાઈડ</span>
        </span>
      </div>

      {/* Quick Start 3-Step Flow */}
      <div className="form-card help-quickstart-card">
        <div className="form-section-title">
          <RulerIcon size={16} />
          <span>ઝડપી શરૂઆત — ૩ સરળ પગલાંમાં કામ પૂર્ણ કરો</span>
        </div>
        <div className="help-steps-grid">
          {QUICK_STEPS.map((s) => (
            <div key={s.step} className="help-step-box">
              <span className="help-step-num">{s.step}</span>
              <div>
                <strong>{s.title}</strong>
                <p>{s.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Search & Category Filter */}
      <div className="form-card help-filter-card">
        <div className="help-filter-row">
          <div className="search-input-wrap help-search-wrap">
            <SearchIcon size={16} className="search-icon-svg" />
            <input
              type="text"
              className="search-field"
              value={searchQuery}
              placeholder="શોધો — દા.ત. ફોમ, બેડ, પડદા, PDF, સિંક, AI..."
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button
                type="button"
                className="search-clear-btn"
                onClick={() => setSearchQuery('')}
                aria-label="શોધ સાફ કરો"
              >
                ✕
              </button>
            )}
          </div>

          <div className="tab-group help-cat-tabs" role="tablist" aria-label="મદદ વિભાગો">
            {helpCategories.map((c) => (
              <button
                key={c.id}
                type="button"
                role="tab"
                aria-selected={category === c.id}
                className={`tab ${category === c.id ? 'active' : ''}`}
                onClick={() => setCategory(c.id)}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Feature Guides */}
      {visibleTopics.length === 0 && visibleFaqs.length === 0 ? (
        <div className="form-card empty-state" style={{ padding: '28px 16px' }}>
          <p style={{ margin: 0 }}>
            &ldquo;{searchQuery}&rdquo; માટે કોઈ માહિતી મળી નથી. બીજો શબ્દ શોધો.
          </p>
        </div>
      ) : (
        <div className="form-card help-topics-card">
          <div className="form-section-title">
            <SofaIcon size={16} />
            <span>દરેક સુવિધાની વિગતવાર સમજૂતી</span>
          </div>
          <div className="help-topics-list">
            {visibleTopics.map((topic) => {
              const canJump =
                Boolean(onNavigate && topic.targetPage) && (!topic.adminOnly || isAdmin);
              const isTopicOpen =
                Boolean(searchQuery.trim()) ||
                category !== 'all' ||
                openTopicId === topic.id;
              return (
                <section
                  key={topic.id}
                  className={`help-topic-item ${isTopicOpen ? 'is-open' : ''}`}
                >
                  <button
                    type="button"
                    className="help-topic-head-btn"
                    aria-expanded={isTopicOpen}
                    onClick={() =>
                      setOpenTopicId((prev) => (prev === topic.id ? '' : topic.id))
                    }
                  >
                    <div className="help-topic-icon">
                      <TopicIcon id={topic.id} />
                    </div>
                    <div className="help-topic-head-text">
                      <h3>{topic.title}</h3>
                      <p>{topic.subtitle}</p>
                    </div>
                    <span className="help-topic-caret">
                      {isTopicOpen ? '▲' : '▼'}
                    </span>
                  </button>

                  <div className={`collapsible-body ${isTopicOpen ? '' : 'is-collapsed'}`}>
                    <div className="help-topic-body">
                      <ul className="help-topic-list">
                        {topic.points.map((pt, idx) => (
                          <li key={idx}>{pt}</li>
                        ))}
                      </ul>
                      {canJump && (
                        <div className="help-topic-foot">
                          <button
                            type="button"
                            className="btn btn-outline help-jump-btn"
                            onClick={() => onNavigate(topic.targetPage)}
                          >
                            {topic.targetPage === 'settings' && <SettingsIcon size={14} />}
                            <span>{topic.ctaLabel}</span>
                            <ArrowRightIcon size={14} />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      )}

      {/* FAQ Accordion */}
      {visibleFaqs.length > 0 && (
        <div className="form-card help-faq-card">
          <div className="form-section-title">
            <HelpCircleIcon size={16} />
            <span>વારંવાર પૂછાતા પ્રશ્નો (FAQ)</span>
          </div>
          <div className="help-faq-list">
            {visibleFaqs.map((faq, idx) => {
              const isOpen = openFaqIdx === idx || Boolean(searchQuery.trim());
              return (
                <div
                  key={faq.q}
                  className={`help-faq-item ${isOpen ? 'is-open' : ''}`}
                >
                  <button
                    type="button"
                    className="help-faq-q"
                    aria-expanded={isOpen}
                    onClick={() =>
                      setOpenFaqIdx((prev) => (prev === idx ? -1 : idx))
                    }
                  >
                    <span>{faq.q}</span>
                    <span className="help-faq-caret">{isOpen ? '▲' : '▼'}</span>
                  </button>
                  {isOpen && <div className="help-faq-a">{faq.a}</div>}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
