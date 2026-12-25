import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth'
import { auth, google, isOwner, loadCloudProgress, saveCloudProgress } from './firebase'
import { Icon } from './icons'
import { useInstallOption } from './install'
import {
  catalog,
  createSession,
  defaults,
  eligibleItems,
  examWords,
  items,
  moduleDescriptions,
  synonyms,
  vocabulary,
  weakItems,
} from './learning'
import {
  alphabet,
  alphabetPositions,
  currentStreak,
  deserialize,
  emptyProgress,
  emptyRecord,
  finalLetters,
  letters,
  levelNames,
  localDay,
  mastery,
  modeNames,
  moduleNames,
  modules,
  percentage,
  previousDay,
  recordAnswer,
  standardLetter,
  validateAnswer,
} from './model'
import type { Config, Format, Level, Mode, Module, Progress, Session, WordPool } from './model'
import { LetterPlacement } from './letter-placement'
import './style.css'

type Page = 'placement' | 'home' | Module | 'cards' | 'mistakes' | 'progress' | 'settings' | 'custom' | 'test' | 'practice'
const navigation: { page: Page; text: string; icon?: string }[] = [
  { page: 'home', text: 'בית' },
  { page: 'gem', text: moduleNames.gem },
  { page: 'vocab', text: moduleNames.vocab },
  { page: 'syn', text: moduleNames.syn },
  { page: 'cards', text: 'כרטיסיות' },
  { page: 'mistakes', text: 'חזרה על טעויות' },
  { page: 'progress', text: 'ההתקדמות שלי' },
  { page: 'settings', text: 'הגדרות' },
  { page: 'placement', text: 'מיקומי אותיות', icon: 'gem' },
]
const mobileNav: typeof navigation = [
  navigation[0],
  { page: 'custom', text: 'תרגול', icon: 'gem' },
  navigation[4],
  { ...navigation[6], text: 'התקדמות' },
  navigation[7],
]

function AppNavigation({ mobile = false, page, go }: {
  mobile?: boolean
  page: Page
  go: (destination: Page) => void
}) {
  return (
    <nav
      className={mobile ? 'bottom-nav' : undefined}
      aria-label={mobile ? 'ניווט לנייד' : 'ניווט ראשי'}
    >
      {(mobile ? mobileNav : navigation).map((link) => (
        <button
          key={link.page}
          className={link.page === 'progress' ? 'nav-divider' : undefined}
          aria-current={page === link.page ? 'page' : undefined}
          onClick={() => go(link.page)}
        >
          <Icon name={link.icon ?? link.page} size={mobile ? 22 : 21} />
          <span>{link.text}</span>
        </button>
      ))}
    </nav>
  )
}

const moduleStyle = { gem: 'purple', vocab: 'blue', syn: 'green' }
const formatNames: Record<Format, string> = {
  choice: 'בחירה מרובה',
  recall: 'שליפה מהזיכרון',
  cards: 'כרטיסיות',
  match: 'התאמת מילים',
}
const selectModes: { mode: Mode; sub: string; icon: string; color: string }[] = [
  { mode: 'cards', sub: 'אוצר מילים וערכה למבחן העברית', icon: 'cards', color: 'purple' },
  { mode: 'timed', sub: 'דקה אחת, כמה שיותר תשובות', icon: 'timed', color: 'orange' },
  { mode: 'mistakes', sub: 'חיזוק נושאים שדורשים חזרה', icon: 'mistakes', color: 'rose' },
  { mode: 'mixed', sub: 'שאלות משלושה נושאים בתרגול אחד', icon: 'mixed', color: 'green' },
  { mode: 'test', sub: 'בחירת מילון וקבלת ציון בסיום', icon: 'target', color: 'green' },
  { mode: 'custom', sub: 'בחירת נושא, רמה ומספר שאלות', icon: 'custom', color: 'blue' },
  { mode: 'quick', sub: 'סבב של עד חמש דקות', icon: 'bolt', color: 'purple' },
]
const formatTime = (ms: number) => {
  const seconds = Math.max(0, Math.ceil(ms / 1000))
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}
const streakLabel = (progress: Progress) => {
  const days = currentStreak(progress.history)
  return days === 1 ? 'יום אחד' : `${days} ימים`
}

function Badge({ name, color }: { name: string; color: string }) {
  return (
    <span className={`icon-badge ${color}`}>
      <Icon name={name} />
    </span>
  )
}
function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="section">
      <h2>{title}</h2>
      {children}
    </section>
  )
}
function Intro({ title, detail }: { title: string; detail: string }) {
  return (
    <div className="intro">
      <h1 tabIndex={-1}>{title}</h1>
      <p>{detail}</p>
    </div>
  )
}
function Empty({
  icon,
  title,
  detail,
  action,
  label,
}: {
  icon: string
  title: string
  detail: string
  action?: () => void
  label?: string
}) {
  return (
    <div className="panel empty">
      <Badge name={icon} color="purple" />
      <h2>{title}</h2>
      <p>{detail}</p>
      {action && (
        <button className="primary" onClick={action}>
          {label}
          <Icon name="arrow" size={18} />
        </button>
      )}
    </div>
  )
}

function Dashboard({
  progress,
  go,
  start,
}: {
  progress: Progress
  go: (page: Page) => void
  start: (config?: Partial<Config>) => void
}) {
  const session = progress.session
  const resumable = session && !session.finished
  const mastered = items.filter(
    (item) => mastery(progress.items[item.id]) === 'נלמד היטב' && item.kind !== 'word',
  ).length
  const stats = [
    {
      label: 'דיוק כללי',
      value: progress.history.length ? `${percentage(progress.history)}%` : '—',
      icon: 'target',
      color: 'purple',
    },
    { label: 'רצף תרגול', value: streakLabel(progress), icon: 'flame', color: 'orange' },
    { label: 'פריטים שנלמדו היטב', value: mastered, icon: 'check', color: 'green' },
  ]
  return (
    <>
      <Intro
        title="תרגול יומי לדפ״ר"
        detail="מתרגלים גימטרייה, מרחיבים את אוצר המילים ומחזקים את הזיכרון."
      />
      <section className="hero">
        <div className="hero-text">
          <span className="hero-kicker">
            <Icon name="bolt" size={16} /> {resumable ? 'תרגול בתהליך' : '5 דקות • שלושה נושאים'}
          </span>
          <h2>{resumable ? modeNames[session.config.mode] : 'תרגול מהיר'}</h2>
          <p>
            {resumable
              ? `מספר תשובות עד עכשיו: ${session.answered}. אפשר להמשיך מאותה נקודה.`
              : 'סבב קצר של שאלות מעורבות, עם חזרות על פריטים שעדיין מתרגלים.'}
          </p>
          <button className="hero-button" onClick={() => (resumable ? go('practice') : start())}>
            {resumable ? 'המשך תרגול' : 'התחלת תרגול'} <Icon name="arrow" size={19} />
          </button>
        </div>
        <div className="hero-art" aria-hidden="true">
          <div className="orbit one" />
          <div className="orbit two" />
          <span className="art-spark top">
            <Icon name="spark" size={28} />
          </span>
          <span className="art-spark bottom">
            <Icon name="spark" size={19} />
          </span>
          <span className="art-dot" />
          <div className="art-card back-card">12</div>
          <div className="art-card front-card">
            א<span>1</span>
          </div>
          <div className="art-check">
            <Icon name="check" size={23} />
          </div>
        </div>
      </section>
      <div className="stats-strip" aria-label="תמונת מצב">
        {stats.map((stat) => (
          <div className="stat panel" key={stat.label}>
            <Badge name={stat.icon} color={stat.color} />
            <div>
              <strong>{stat.value}</strong>
              <span>{stat.label}</span>
            </div>
          </div>
        ))}
      </div>
      <Section title="נושאי לימוד">
        <div className="module-grid">
          <button className="panel module-card" onClick={() => go('placement')}>
            <div className="module-card-top">
              <Badge name="gem" color="purple" />
              <Icon name="chevron" size={19} />
            </div>
            <strong>מיקומי אותיות</strong>
            <span>סדר הא״ב, אותיות בתוך מילים ואתגרי בחירה מרובה</span>
          </button>
          {modules.map((module) => (
            <button key={module} className="panel module-card" onClick={() => go(module)}>
              <div className="module-card-top">
                <Badge name={module} color={moduleStyle[module]} />
                <Icon name="chevron" size={19} />
              </div>
              <strong>{moduleNames[module]}</strong>
              <span>{moduleDescriptions[module]}</span>
            </button>
          ))}
        </div>
      </Section>
      <Section title="מצבי תרגול">
        <div className="mode-grid">
          {selectModes.map(({ mode, sub, icon, color }) => (
            <button
              key={mode}
              className="panel mode-card"
              onClick={() => {
                if (mode === 'cards' || mode === 'mistakes' || mode === 'custom' || mode === 'test') go(mode)
                else if (mode === 'quick') start()
                else start({ mode, count: mode === 'timed' ? 30 : 15 })
              }}
            >
              <Badge name={icon} color={color} />
              <span>
                <strong>{modeNames[mode]}</strong>
                <small>{sub}</small>
              </span>
              <Icon name="chevron" size={17} />
            </button>
          ))}
        </div>
      </Section>
    </>
  )
}

function AlphabetReference({
  progress,
  start,
}: {
  progress: Progress
  start: (config: Partial<Config>) => void
}) {
  const [selected, setSelected] = useState('א')
  const base = standardLetter(selected)
  function practice(format: Format, relative = false) {
    start({
      mode: format === 'cards' ? 'cards' : 'topic',
      modules: ['gem'],
      count: alphabet.length,
      format,
      ...(relative ? { relativePositionsOnly: true } : { positionsOnly: true }),
    })
  }
  return (
    <Section title="סדר הא״ב">
      <div className="panel block alphabet-reference">
        <div className="action-row">
          <button className="primary" onClick={() => practice('choice')}>
            תרגול מיקומי אותיות
            <Icon name="arrow" size={18} />
          </button>
          <button className="secondary" onClick={() => practice('recall')}>
            שליפת מיקומים מהזיכרון
          </button>
          <button className="secondary" onClick={() => practice('cards')}>
            <Icon name="cards" size={18} />
            כרטיסיות מיקומים
          </button>
        </div>
        <div className="action-row">
          <button className="secondary" onClick={() => practice('choice', true)}>
            מיקומים לפני ואחרי · בחירה
          </button>
          <button className="secondary" onClick={() => practice('recall', true)}>
            מיקומים לפני ואחרי · הקלדה
          </button>
        </div>
        <p className="muted">המספר העליון הוא המיקום בא״ב. המספר התחתון הוא ערך הגימטרייה.</p>
        <div className="letter-grid">
          {Object.entries(letters).map(([letter, value]) => (
            <button
              key={letter}
              aria-pressed={selected === letter}
              aria-label={`${letter}, מיקום ${alphabetPositions[letter]}, ערך גימטרייה ${value}`}
              onClick={() => setSelected(letter)}
            >
              <span className="letter-position">{alphabetPositions[letter]}</span>
              <strong>{letter}</strong>
              <span>{value}</span>
            </button>
          ))}
        </div>
        <div className="reference-detail" aria-live="polite">
          <strong>
            {selected}
            {base !== selected && ` (סופית של ${base})`}
          </strong>
          <span>
            מיקום {alphabetPositions[selected]} · {mastery(progress.items[`position:${base}`])}
          </span>
          <span>
            ערך {letters[selected]} · {mastery(progress.items[`letter:${selected}`])}
          </span>
        </div>
      </div>
    </Section>
  )
}

function WordPoolField({ value, change }: {
  value: WordPool | ''
  change: (value: WordPool | '') => void
}) {
  return (
    <label className="field">
      אילו מילים לתרגל?
      <select value={value} onChange={(event) => change(event.target.value as WordPool | '')}>
        <option value="">כל המילים</option>
        <option value="learning">מילים בלמידה או לחזרה</option>
        <option value="unseen">מילים שטרם תורגלו</option>
      </select>
    </label>
  )
}

function Topic({
  module,
  progress,
  start,
  toggle,
}: {
  module: Module
  progress: Progress
  start: (config: Partial<Config>) => void
  toggle: (id: string) => void
}) {
  const [level, setLevel] = useState<0 | Level>(0)
  const [wordPool, setWordPool] = useState<WordPool | ''>('')
  const [query, setQuery] = useState('')
  const search = query.trim()
  const entries = (module === 'vocab' ? vocabulary : module === 'syn' ? synonyms : []).filter(
    (entry) => (!level || entry.level === level) && (!search || entry.word.includes(search)),
  )
  const formats: Format[] =
    module === 'syn' ? ['choice', 'match', 'cards'] : ['choice', 'recall', 'cards']
  const amount = {
    gem: 'תרגול ערכי גימטרייה',
    vocab: `${vocabulary.length} מילים ב־3 רמות`,
    syn: `${synonyms.length} קבוצות ב־3 רמות`,
  }[module]
  return (
    <>
      <Intro title={moduleNames[module]} detail={moduleDescriptions[module]} />
      {module === 'gem' && <AlphabetReference progress={progress} start={start} />}
      <div className={`panel block topic-panel ${module === 'gem' ? 'section' : ''}`}>
        <Badge name={module} color={moduleStyle[module]} />
        <h2>{amount}</h2>
        <label className="field compact">
          רמת קושי
          <select value={level} onChange={(event) => setLevel(Number(event.target.value) as 0 | Level)}>
            <option value="0">כל הרמות · התאמה לפי הביצועים</option>
            {[1, 2, 3].map((n) => (
              <option key={n} value={n}>
                {levelNames[n as Level]}
              </option>
            ))}
          </select>
        </label>
        {module !== 'gem' && <WordPoolField value={wordPool} change={setWordPool} />}
        <div className="action-row">
          {formats.map((format, index) => (
            <button
              key={format}
              className={index === 0 ? 'primary' : 'secondary'}
              onClick={() =>
                start({
                  mode: format === 'cards' ? 'cards' : 'topic',
                  modules: [module],
                  format,
                  level,
                  count: 12,
                  wordPool: wordPool || undefined,
                })
              }
            >
              {index === 0 ? 'התחלת תרגול' : formatNames[format]}
              <Icon
                name={
                  index === 0
                    ? 'arrow'
                    : format === 'cards'
                      ? 'cards'
                      : format === 'match'
                        ? 'syn'
                        : 'bolt'
                }
                size={18}
              />
            </button>
          ))}
          {module === 'vocab' && (
            <button
              className="secondary"
              onClick={() =>
                start({
                  mode: 'cards',
                  modules: ['vocab'],
                  format: 'cards',
                  level,
                  count: 12,
                  wordPool: wordPool || undefined,
                  examOnly: true,
                })
              }
            >
              <Icon name="cards" size={18} /> כרטיסיות למבחן העברית
            </button>
          )}
        </div>
      </div>
      {module !== 'gem' && (
        <Section title={module === 'vocab' ? 'מאגר מילים' : 'מאגר מילים נרדפות'}>
          <label className="field compact">
            חיפוש מילה
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="הקלידו כאן"
            />
          </label>
          <div className="catalog">
            {entries.map((entry) => {
              const id = `${module}:${entry.word}`
              return (
                <details className="panel entry" key={id}>
                  <summary>
                    <strong>{entry.word}</strong>
                    <span>
                      {levelNames[entry.level]} · {mastery(progress.items[id])}
                    </span>
                  </summary>
                  <p>{'definition' in entry ? entry.definition : entry.match}</p>
                  <p className="muted">
                    {'example' in entry ? entry.example : entry.context.replace(/[{}]/g, '')}
                  </p>
                  {'note' in entry && entry.note && <p>{entry.note}</p>}
                  <button
                    className="secondary"
                    aria-pressed={!!progress.items[id]?.marked}
                    onClick={() => toggle(id)}
                  >
                    <Icon name="bookmark" size={17} />
                    {progress.items[id]?.marked ? 'הסרה מהחזרה' : 'סימון לחזרה'}
                  </button>
                </details>
              )
            })}
            {!entries.length && <p className="muted">לא נמצאו מילים לחיפוש הזה.</p>}
          </div>
        </Section>
      )}
    </>
  )
}

function Configurator({
  mode,
  progress,
  start,
}: {
  mode: 'cards' | 'custom' | 'test'
  progress: Progress
  start: (config: Partial<Config>) => void
}) {
  const cardMode = mode === 'cards'
  const testMode = mode === 'test'
  const [glossary, setGlossary] = useState<'vocab' | 'exam' | 'syn' | 'mixed'>('vocab')
  const [selected, setSelected] = useState<Module[]>(cardMode ? ['vocab'] : modules)
  const [wordPool, setWordPool] = useState<WordPool | ''>('')
  const [level, setLevel] = useState<0 | Level>(0)
  const [count, setCount] = useState(12)
  const [format, setFormat] = useState<Format>(cardMode ? 'cards' : 'choice')
  const [examOnly, setExamOnly] = useState(false)
  const [reverseCards, setReverseCards] = useState(false)
  const useExamGlossary = testMode ? glossary === 'exam' : examOnly
  const practiceModules: Module[] = testMode
    ? glossary === 'mixed' ? ['vocab', 'syn'] : [glossary === 'syn' ? 'syn' : 'vocab']
    : examOnly ? ['vocab'] : selected
  const activeWordPool = !testMode && practiceModules.some((module) => module !== 'gem')
    ? wordPool || undefined
    : undefined
  const matchAllowed = selected.length === 1 && selected[0] === 'syn'
  const config: Config = {
    mode,
    modules: practiceModules,
    level,
    count,
    format: format === 'match' && !matchAllowed ? 'choice' : format,
    examOnly: useExamGlossary,
    reverseCards,
    wordPool: activeWordPool,
  }
  const hasEligibleItems = eligibleItems(config, progress).length > 0
  return (
    <>
      <Intro
        title={modeNames[mode]}
        detail={
          cardMode
            ? 'נסו להיזכר לפני הפיכת הכרטיס, ואז דרגו את התשובה שלכם.'
            : testMode
              ? 'בחרו מילון ומספר שאלות. הציון יוצג בסיום המבחן.'
              : 'בחרו את הנושאים ואת אופן התרגול שמתאימים לכם.'
        }
      />
      <form
        className="panel block config"
        onSubmit={(event) => {
          event.preventDefault()
          start(config)
        }}
      >
        {cardMode && (
          <fieldset>
            <legend>ערכת כרטיסיות</legend>
            <div className="action-row">
              <button
                type="button"
                className="secondary"
                aria-pressed={!examOnly}
                onClick={() => setExamOnly(false)}
              >
                כל מאגר הלימוד
              </button>
              <button
                type="button"
                className="secondary"
                aria-pressed={examOnly}
                onClick={() => setExamOnly(true)}
              >
                מבחן העברית · {examWords.size} מילים וביטויים
              </button>
            </div>
          </fieldset>
        )}
        {testMode && (
          <label className="field">
            מילון למבחן
            <select value={glossary} onChange={(event) => setGlossary(event.target.value as typeof glossary)}>
              <option value="vocab">כל אוצר המילים</option>
              <option value="exam">מילון מבחן העברית</option>
              <option value="syn">מילים נרדפות</option>
              <option value="mixed">מבחן אקראי מעורב · אוצר מילים ונרדפות</option>
            </select>
          </label>
        )}
        {!testMode && !examOnly && (
          <fieldset>
            <legend>נושאים</legend>
            <div className="topic-options">
              {modules.map((module) => (
                <label className="topic-option" key={module}>
                  <input
                    type="checkbox"
                    checked={selected.includes(module)}
                    onChange={(event) =>
                      setSelected(
                        event.target.checked
                          ? [...selected, module]
                          : selected.filter((current) => current !== module),
                      )
                    }
                  />
                  <Badge name={module} color={moduleStyle[module]} />
                  <strong>{moduleNames[module]}</strong>
                </label>
              ))}
            </div>
          </fieldset>
        )}
        <div className="form-grid">
          {!testMode && practiceModules.some((module) => module !== 'gem') && (
            <WordPoolField value={wordPool} change={setWordPool} />
          )}
          {cardMode && practiceModules.includes('vocab') && (
            <label className="field">
              כיוון התרגול
              <select
                value={reverseCards ? 'definition' : 'word'}
                onChange={(event) => setReverseCards(event.target.value === 'definition')}
              >
                <option value="word">מילה ← פירוש</option>
                <option value="definition">פירוש ← מילה</option>
              </select>
            </label>
          )}
          <label className="field">
            רמת קושי
            <select
              value={level}
              onChange={(event) => setLevel(Number(event.target.value) as 0 | Level)}
            >
              <option value="0">כל הרמות</option>
              {[1, 2, 3].map((n) => (
                <option key={n} value={n}>
                  {levelNames[n as Level]}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            {cardMode ? 'מספר כרטיסיות' : 'מספר שאלות'}
            <input
              type="number"
              min="1"
              max="100"
              required
              value={count || ''}
              onChange={(event) => setCount(Number(event.target.value))}
            />
          </label>
          {mode === 'custom' && (
            <label className="field">
              סוג תרגול
              <select
                value={format === 'match' && !matchAllowed ? 'choice' : format}
                onChange={(event) => setFormat(event.target.value as Format)}
              >
                {(Object.keys(formatNames) as Format[])
                  .filter((value) => value !== 'match' || matchAllowed)
                  .map((value) => (
                    <option key={value} value={value}>
                      {formatNames[value]}
                    </option>
                  ))}
              </select>
            </label>
          )}
        </div>
        {!hasEligibleItems && <p className="muted">אין פריטים שמתאימים לבחירה.</p>}
        <button className="primary" disabled={!hasEligibleItems}>
          {cardMode ? 'הצגת כרטיסיות' : testMode ? 'התחלת מבחן' : 'התחלת תרגול'}
          <Icon name="arrow" size={18} />
        </button>
      </form>
    </>
  )
}

function Mistakes({
  progress,
  start,
  go,
}: {
  progress: Progress
  start: (config: Partial<Config>) => void
  go: (page: Page) => void
}) {
  const weak = weakItems(progress)
  return (
    <>
      <Intro title="חזרה על טעויות" detail="תרגול ממוקד לפריטים שהיו קשים או שסימנתם לחזרה." />
      {!weak.length ? (
        <Empty
          icon="mistakes"
          title="אין פריטים לחזרה"
          detail="תשובות שגויות ומילים שתסמנו במהלך הלימוד יופיעו כאן."
          action={() => go('home')}
          label="לתרגול"
        />
      ) : (
        <div className="panel block">
          <div className="block-head">
            <h2>{weak.length} פריטים לחזרה</h2>
            <button
              className="primary"
              onClick={() => start({ mode: 'mistakes', count: Math.min(20, weak.length) })}
            >
              התחלת חזרה
              <Icon name="arrow" size={18} />
            </button>
          </div>
          <ItemList entries={weak} progress={progress} />
        </div>
      )}
    </>
  )
}

function ItemList({ entries, progress }: { entries: typeof items; progress: Progress }) {
  return (
    <ul className="item-list">
      {entries.map((item) => (
        <li key={item.id}>
          <span>
            <strong>{item.label}</strong>
            <small>{item.kind === 'relative-position' ? 'מיקומים לפני ואחרי' : item.kind === 'position' ? 'סדר הא״ב' : moduleNames[item.module]}</small>
          </span>
          <span className="pill">
            {progress.items[item.id]?.marked ? 'סומן לחזרה' : mastery(progress.items[item.id])}
          </span>
        </li>
      ))}
    </ul>
  )
}

function Statistics({ progress }: { progress: Progress }) {
  const { history } = progress
  const avg = history.length
    ? (history.reduce((sum, attempt) => sum + attempt.ms, 0) / history.length / 1000).toFixed(1)
    : null
  const mastered = (kind: string) =>
    items.filter((item) => item.kind === kind && mastery(progress.items[item.id]) === 'נלמד היטב').length
  const recalledWords = [...catalog.values()].filter(
    (item) => item.kind === 'vocab' && (progress.items[item.id]?.correct ?? 0) > 0,
  ).length
  const now = Date.now()
  const days = Array.from({ length: 14 }, (_, index) => previousDay(now, 13 - index))
  const byDay = new Map<string, typeof history>()
  for (const attempt of history) {
    const key = localDay(attempt.at)
    const group = byDay.get(key) ?? []
    group.push(attempt)
    byDay.set(key, group)
  }
  const dayAttempts = days.map((date) => byDay.get(localDay(date)) ?? [])
  const max = Math.max(1, ...dayAttempts.map((attempts) => attempts.length))
  const stats = [
    ['דיוק כולל', history.length ? `${percentage(history)}%` : '—', 'target', 'purple'],
    ['זמן תשובה ממוצע', avg === null ? '—' : `${avg} שנ׳`, 'timed', 'blue'],
    ['רצף תרגול', streakLabel(progress), 'flame', 'orange'],
    ['מילים שנענו נכון לפחות פעם אחת', String(recalledWords), 'vocab', 'green'],
    ['מילים שנלמדו היטב', String(mastered('vocab')), 'vocab', 'green'],
    ['אותיות שנלמדו היטב', String(mastered('letter')), 'gem', 'purple'],
    ['נרדפות שנלמדו היטב', String(mastered('syn')), 'syn', 'green'],
  ]
  return (
    <>
      <Intro title="ההתקדמות שלי" detail="פעילות, דיוק ונושאים שכדאי לחזור עליהם." />
      <div className="stats-strip">
        {stats.map(([label, value, icon, color]) => (
          <div key={label} className="panel stat">
            <Badge name={icon} color={color} />
            <div>
              <strong>{value}</strong>
              <span>{label}</span>
            </div>
          </div>
        ))}
      </div>
      <p className="muted">מילה נלמדת היטב אחרי ארבע תשובות נכונות ברצף, עד מועד החזרה או סימון לחזרה. בכרטיסיות, בחירה ב״זכרתי״ נספרת כתשובה נכונה.</p>
      <Section title="דיוק לפי נושא">
        <div className="panel block accuracy">
          {modules.map((module) => {
            const attempts = history.filter((attempt) => attempt.module === module)
            return (
              <div key={module}>
                <div>
                  <strong>{moduleNames[module]}</strong>
                  <span>
                    {attempts.length
                      ? `${percentage(attempts)}% · ${attempts.length} תשובות`
                      : 'אין תשובות עדיין'}
                  </span>
                </div>
                <progress max="100" value={percentage(attempts)} aria-label={moduleNames[module]} />
              </div>
            )
          })}
        </div>
      </Section>
      <Section title="פעילות והתקדמות ב־14 הימים האחרונים">
        <div className="panel block">
          <div
            className="chart"
            dir="ltr"
            role="img"
            aria-label={days
              .map(
                (date, index) =>
                  `${new Date(date).toLocaleDateString('he-IL')}: ${dayAttempts[index].length} תשובות, ${dayAttempts[index].length ? percentage(dayAttempts[index]) + '% דיוק' : 'אין פעילות'}`,
              )
              .join('. ')}
          >
            {days.map((date, index) => {
              const attempts = dayAttempts[index]
              return (
                <div
                  key={date}
                  className="chart-column"
                  title={`${new Date(date).toLocaleDateString('he-IL')}: ${attempts.length} תשובות`}
                >
                  <span>{attempts.length ? `${percentage(attempts)}%` : ''}</span>
                  <div className="bar-cell">
                    <div
                      className="chart-bar"
                      style={{ height: `${Math.max(3, (attempts.length / max) * 100)}%` }}
                    />
                  </div>
                  <small>{new Date(date).getDate()}</small>
                </div>
              )
            })}
          </div>
          <p className="muted chart-key">
            גובה העמודה לפי מספר התשובות. האחוז מעליה מציין את הדיוק באותו יום.
          </p>
        </div>
      </Section>
      <Section title="פריטים לחיזוק">
        <div className="panel block">
          {weakItems(progress).length ? (
            <ItemList entries={weakItems(progress).slice(0, 8)} progress={progress} />
          ) : (
            <p className="muted">פריטים שתתקשו בהם יופיעו כאן אחרי התרגול.</p>
          )}
        </div>
      </Section>
    </>
  )
}

function Settings({
  progress,
  change,
  logout,
  saving,
  installOption,
}: {
  progress: Progress
  change: (progress: Progress) => void
  logout: () => void
  saving: boolean
  installOption: ReactNode
}) {
  const [message, setMessage] = useState('')
  function download() {
    const blob = new Blob([JSON.stringify(progress, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'mila-tova-progress.json'
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  async function upload(file?: File) {
    if (!file) return
    try {
      const incoming = deserialize(await file.text(), catalog)
      if (window.confirm('הקובץ יחליף את ההתקדמות ואת ההגדרות של החשבון. להמשיך?')) {
        change(incoming)
        setMessage('ההתקדמות נטענה מהקובץ.')
      }
    } catch {
      setMessage('לא ניתן לקרוא את הקובץ. בחרו קובץ התקדמות תקין שיוצא מהיישום.')
    }
  }
  return (
    <>
      <Intro title="הגדרות" detail="תצוגה ושמירת ההתקדמות שלכם." />
      {installOption && (
        <Section title="התקנה">
          <div className="panel block">{installOption}</div>
        </Section>
      )}
      <Section title="חשבון Google">
        <div className="panel block">
          <button className="secondary" onClick={logout} disabled={saving}>התנתקות</button>
        </div>
      </Section>
      <Section title="תצוגה">
        <div className="panel block">
          <fieldset>
            <legend>ערכת צבעים</legend>
            <div className="action-row">
              {(
                [
                  ['system', 'לפי המכשיר'],
                  ['light', 'בהירה'],
                  ['dark', 'כהה'],
                ] as const
              ).map(([theme, label]) => (
                <button
                  key={theme}
                  className="secondary"
                  aria-pressed={progress.theme === theme}
                  onClick={() => change({ ...progress, theme })}
                >
                  {label}
                </button>
              ))}
            </div>
          </fieldset>
        </div>
      </Section>
      <Section title="גיבוי התקדמות">
        <div className="panel block">
          <p className="muted">ההתקדמות נשמרת בחשבון. אפשר לייצא גיבוי כקובץ JSON.</p>
          <div className="action-row">
            <button className="secondary" onClick={download}>
              <Icon name="download" size={18} />
              ייצוא התקדמות
            </button>
            <label className="secondary file-button">
              <Icon name="upload" size={18} />
              ייבוא התקדמות
              <input
                type="file"
                accept="application/json,.json"
                onChange={(event) => {
                  void upload(event.target.files?.[0])
                  event.target.value = ''
                }}
              />
            </label>
          </div>
          <p role="status">{message}</p>
        </div>
      </Section>
      <Section title="קיצורי מקלדת">
        <div className="panel block shortcuts">
          <Icon name="keyboard" />
          <dl>
            <div>
              <dt>
                <kbd>1</kbd>–<kbd>4</kbd>
              </dt>
              <dd>בחירת תשובה</dd>
            </div>
            <div>
              <dt>
                <kbd>Enter</kbd>
              </dt>
              <dd>בדיקה או מעבר לשאלה הבאה</dd>
            </div>
            <div>
              <dt>
                <kbd>Space</kbd>
              </dt>
              <dd>הפיכת כרטיסייה</dd>
            </div>
            <div>
              <dt>
                <kbd>Esc</kbd>
              </dt>
              <dd>הפסקה ושיבה לבית</dd>
            </div>
          </dl>
        </div>
      </Section>
    </>
  )
}

function Flashcard({
  session,
  marked,
  flip,
  grade,
  advance,
  toggle,
}: {
  session: Session
  marked: boolean
  flip: () => void
  grade: (correct: boolean) => void
  advance: () => void
  toggle: () => void
}) {
  const question = session.questions[session.index]
  const face = useRef<HTMLButtonElement>(null)
  const previousCard = session.index > 0
  useEffect(() => {
    if (previousCard) face.current?.focus({ preventScroll: true })
  }, [previousCard])

  return (
    <div className="flash-deck">
      <div className="flash-tools">
        <div className="session-progress">
          <span>
            כרטיסייה {session.index + 1} מתוך {session.questions.length}
          </span>
          <progress
            value={session.answered}
            max={session.questions.length}
            aria-label="התקדמות בכרטיסיות"
          />
        </div>
        <button
          className="icon-button"
          aria-label={marked ? 'הסרה מהחזרה' : 'סימון לחזרה'}
          aria-pressed={marked}
          onClick={toggle}
        >
          <Icon name="bookmark" />
        </button>
      </div>
      <div className="flash-stack">
        <button
          type="button"
          className={`flash-face ${session.revealed ? 'is-revealed' : ''}`}
          ref={face}
          onClick={flip}
          disabled={!!session.result}
        >
          <span className="flash-turn">
            <span className="flash-side flash-front" aria-hidden={session.revealed}>
              <span className="flash-content">
                <span className="flash-prompt">{question.prompt}</span>
                <strong className="flash-word">{question.title}</strong>
                {question.context && (
                  <span className="flash-example">{question.context.replace(/[{}]/g, '')}</span>
                )}
              </span>
              <span className="flash-flip">
                <Icon name="mistakes" size={17} /> הפיכת הכרטיס
              </span>
            </span>
            <span className="flash-side flash-back" aria-hidden={!session.revealed}>
              <span className="flash-content">
                <span className="flash-prompt">{question.title}</span>
                <strong className="flash-word">{question.correct}</strong>
                <span className="flash-example">{question.explanation}</span>
                {question.cardCue && (
                  <span className="card-cue">
                    <span aria-hidden="true">{question.cardCue.symbol}</span>
                    <span>{question.cardCue.text}</span>
                  </span>
                )}
              </span>
              {!session.result && (
                <span className="flash-flip">
                  <Icon name="mistakes" size={17} /> חזרה לצד הראשון
                </span>
              )}
            </span>
          </span>
        </button>
      </div>
      {session.result ? (
        <div className="flash-actions">
          <button className="primary" onClick={advance}>
            {session.index + 1 === session.questions.length ? 'סיכום התרגול' : 'לכרטיסייה הבאה'}
            <Icon name="arrow" size={18} />
          </button>
        </div>
      ) : (
        session.revealed && (
          <div className="flash-actions">
            <button className="flash-grade again" onClick={() => grade(false)}>
              <Icon name="mistakes" size={20} /> עוד חזרה <kbd aria-hidden="true">1</kbd>
            </button>
            <button className="flash-grade remembered" onClick={() => grade(true)}>
              <Icon name="check" size={20} /> זכרתי <kbd aria-hidden="true">2</kbd>
            </button>
          </div>
        )
      )}
      <p className="key-hint">
        <kbd>Space</kbd> להפיכה · <kbd>1</kbd> עוד חזרה · <kbd>2</kbd> זכרתי
      </p>
    </div>
  )
}

function Practice({
  session,
  progress,
  answer,
  advance,
  reveal,
  leave,
  toggle,
}: {
  session: Session
  progress: Progress
  answer: (answer: string, selfGrade?: boolean) => void
  advance: () => void
  reveal: () => void
  leave: () => void
  toggle: (id: string) => void
}) {
  const [input, setInput] = useState('')
  const [now, setNow] = useState(Date.now)
  const question = session.questions[session.index]
  const testMode = session.config.mode === 'test'
  const card = question.format === 'cards'
  const isRecall = question.format === 'recall'
  const marked = progress.items[question.itemId]?.marked
  useEffect(() => {
    if (!session.deadline || session.finished || session.pausedAt) return
    const tick = window.setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(tick)
  }, [session.deadline, session.finished, session.pausedAt])
  useEffect(() => {
    function keydown(event: KeyboardEvent) {
      if (event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return
      if (event.key === 'Escape') {
        event.preventDefault()
        leave()
        return
      }
      if (
        session.finished ||
        event.target instanceof HTMLInputElement ||
        event.target instanceof HTMLTextAreaElement ||
        (event.target instanceof HTMLButtonElement && (event.key === 'Enter' || event.key === ' '))
      )
        return
      if ((event.key === 'Enter' || event.key === ' ') && session.result) {
        event.preventDefault()
        advance()
      } else if ((event.key === 'Enter' || event.key === ' ') && card) {
        event.preventDefault()
        reveal()
      } else if (/^[1-4]$/.test(event.key) && !session.result) {
        if (card && session.revealed && Number(event.key) <= 2) {
          event.preventDefault()
          answer('', event.key === '2')
        } else if (!card && !isRecall && question.options[Number(event.key) - 1]) {
          event.preventDefault()
          answer(question.options[Number(event.key) - 1])
        }
      }
    }
    window.addEventListener('keydown', keydown)
    return () => window.removeEventListener('keydown', keydown)
  })
  function submit(event: FormEvent) {
    event.preventDefault()
    if (input.trim()) answer(input)
  }
  const remaining = session.deadline ? session.deadline - now : 0
  return (
    <div className="exercise">
      <div className="exercise-top">
        <button className="text-button" onClick={leave}>
          <Icon name="back" size={18} />
          {session.finished ? 'לדף הבית' : 'הפסקה'}
        </button>
        <span>
          {session.config.relativePositionsOnly
            ? 'מיקומים לפני ואחרי'
            : session.config.positionsOnly
              ? 'סדר הא״ב'
              : session.config.examOnly
                ? (testMode ? 'מבחן מילים · מילון מבחן העברית' : 'מבחן העברית')
                : modeNames[session.config.mode]}
        </span>
        {session.deadline && !session.finished && (
          <strong className={remaining < 10_000 ? 'timer urgent' : 'timer'}>
            <Icon name="timed" size={17} />
            <bdi>{formatTime(remaining)}</bdi>
          </strong>
        )}
      </div>
      {session.finished ? (
        <div className="panel block summary">
          <Badge name="check" color="green" />
          <h1 tabIndex={-1}>{testMode ? 'המבחן הסתיים' : 'התרגול הסתיים'}</h1>
          <div className="summary-score">
            <strong>
              {session.correct} / {session.answered}
            </strong>
            <span>{card ? 'כרטיסיות שזכרתם' : 'תשובות נכונות'}</span>
          </div>
          <p>
            {session.answered
              ? `דיוק של ${Math.round((100 * session.correct) / session.answered)}%. זמן תשובה ממוצע: ${(session.elapsed / session.answered / 1000).toFixed(1)} שניות.`
              : 'לא נרשמו תשובות בסבב הזה.'}
          </p>
          <button className="primary" onClick={leave}>
            חזרה לדף הבית
            <Icon name="arrow" size={18} />
          </button>
        </div>
      ) : card ? (
        <Flashcard
          session={session}
          marked={!!marked}
          flip={reveal}
          grade={(correct) => answer('', correct)}
          advance={advance}
          toggle={() => toggle(question.itemId)}
        />
      ) : (
        <>
          <div className="session-progress">
            <span>
              שאלה {session.index + 1} מתוך {session.questions.length}
            </span>
            <progress
              value={session.answered}
              max={session.questions.length}
              aria-label="התקדמות בתרגול"
            />
          </div>
          <div className="panel block question">
            <div className="question-tools">
              <span className="pill">
                {question.itemId.startsWith('relative-position:')
                  ? 'מיקומים לפני ואחרי'
                  : question.itemId.startsWith('position:')
                    ? 'סדר הא״ב'
                    : moduleNames[catalog.get(question.itemId)!.module]}
              </span>
              <button
                className="icon-button"
                aria-label={marked ? 'הסרה מהחזרה' : 'סימון לחזרה'}
                aria-pressed={!!marked}
                onClick={() => toggle(question.itemId)}
              >
                <Icon name="bookmark" />
              </button>
            </div>
            <p className="question-prompt">{question.prompt}</p>
            <h1 tabIndex={-1}>{question.title}</h1>
            {question.context && (
              <p className="context" dir="auto">
                {question.context
                  .split(/[{}]/)
                  .map((part, index) => (index % 2 ? <strong key={index}>{part}</strong> : part))}
              </p>
            )}
            {question.matching && (
              <div className="matching" aria-label="מילים בסבב">
                {question.matching.map((row) => (
                  <span
                    title={row.context}
                    className={row.word === question.title ? 'active' : ''}
                    key={row.word}
                  >
                    {row.word}
                  </span>
                ))}
              </div>
            )}
            {isRecall ? (
              <form className="recall" onSubmit={submit}>
                <label className="field">
                  התשובה שלכם
                  <input
                    autoComplete="off"
                    inputMode={/^\d+$/.test(question.correct) ? 'numeric' : 'text'}
                    value={input}
                    readOnly={!!session.result}
                    onChange={(event) => setInput(event.target.value)}
                    placeholder="הקלידו תשובה"
                  />
                </label>
                {!session.result && (
                  <button className="primary" disabled={!input.trim()}>
                    בדיקה
                    <Icon name="check" size={18} />
                  </button>
                )}
              </form>
            ) : (
              <div className="answers">
                {question.options.map((option, index) => {
                  const correct = session.result && validateAnswer(option, question.accepted)
                  const incorrect =
                    session.result && !session.result.correct && session.result.answer === option
                  return (
                    <button
                      key={option}
                      disabled={!!session.result}
                      className={correct ? 'correct' : incorrect ? 'incorrect' : ''}
                      onClick={() => answer(option)}
                    >
                      <span className="option-index">{index + 1}</span>
                      <span>{option}</span>
                      {correct && <Icon name="check" size={18} />}
                      {incorrect && <Icon name="cross" size={18} />}
                    </button>
                  )
                })}
              </div>
            )}
            {session.result && (
              <div
                className={`feedback ${session.result.correct ? 'correct' : 'incorrect'}`}
                role="status"
              >
                <strong>
                  <Icon name={session.result.correct ? 'check' : 'cross'} size={19} />
                  {session.result.correct ? 'תשובה נכונה' : `התשובה היא ${question.correct}`}
                </strong>
                <p>{question.explanation}</p>
              </div>
            )}
            {session.result && (
              <div className="next-row">
                <button className="primary" onClick={advance}>
                  {session.index + 1 === session.questions.length ? 'סיכום התרגול' : 'לשאלה הבאה'}
                  <Icon name="arrow" size={18} />
                </button>
              </div>
            )}
          </div>
          <p className="key-hint">
            <Icon name="keyboard" size={17} /> {isRecall ? 'Enter לבדיקת התשובה' : '1–4 לבחירת תשובה'} ·
            Esc להפסקה
          </p>
        </>
      )}
    </div>
  )
}

function nextQuestion(session: Session, now: number): Session {
  if (session.index + 1 >= session.questions.length) return { ...session, finished: true }
  return { ...session, index: session.index + 1, result: null, revealed: false, questionStarted: now }
}

function App({ uid, initial, logout, installOption }: {
  uid: string
  initial: Awaited<ReturnType<typeof loadCloudProgress>>
  logout: () => void
  installOption: ReactNode
}) {
  const [page, setPage] = useState<Page>('home')
  const [progress, setProgress] = useState(initial.progress)
  const state = useRef(initial.progress)
  const saved = useRef(initial)
  const writing = useRef(false)
  const active = useRef(true)
  const [sync, setSync] = useState<'saved' | 'pending' | 'error' | 'conflict'>('saved')
  const [notice, setNotice] = useState('')
  const firstPage = useRef(true)
  const main = useRef<HTMLElement>(null)
  const session = progress.session

  async function flush() {
    if (writing.current || !active.current) return
    writing.current = true
    setSync('pending')
    try {
      while (active.current && saved.current.progress !== state.current) {
        const next = state.current
        const revision = await saveCloudProgress(uid, saved.current.revision, next)
        if (!active.current) return
        if (!revision) {
          setSync('conflict')
          return
        }
        saved.current = { progress: next, revision }
      }
      setSync('saved')
    } catch {
      if (active.current) setSync('error')
    } finally {
      writing.current = false
    }
  }

  const commit = (next: Progress) => {
    if (!active.current) return
    state.current = next
    setProgress(next)
    void flush()
  }
  const writeSession = (updated: Session) => commit({ ...state.current, session: updated })
  useEffect(() => {
    document.documentElement.dataset.theme = progress.theme
    return () => { delete document.documentElement.dataset.theme }
  }, [progress.theme])
  useEffect(() => {
    active.current = true
    function warnIfUnsaved(event: BeforeUnloadEvent) {
      if (saved.current.progress === state.current) return
      event.preventDefault()
      event.returnValue = true
    }
    window.addEventListener('beforeunload', warnIfUnsaved)
    return () => {
      active.current = false
      window.removeEventListener('beforeunload', warnIfUnsaved)
    }
  }, [])
  useEffect(() => {
    if (page !== 'practice') return
    function updateVisibility() {
      const session = state.current.session
      if (!session || session.finished) return
      const now = Date.now()
      if (document.hidden && session.pausedAt === undefined) {
        writeSession(session.deadline && session.deadline <= now
          ? { ...session, finished: true }
          : { ...session, pausedAt: now })
      } else if (!document.hidden && session.pausedAt !== undefined) {
        const pause = Math.max(0, now - session.pausedAt)
        writeSession({
          ...session,
          pausedAt: undefined,
          questionStarted: session.questionStarted + pause,
          deadline: session.deadline ? session.deadline + pause : null,
        })
      }
    }
    document.addEventListener('visibilitychange', updateVisibility)
    return () => document.removeEventListener('visibilitychange', updateVisibility)
  }, [page])
  useLayoutEffect(() => {
    if (firstPage.current) {
      firstPage.current = false
      return
    }
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
    const destination = main.current?.querySelector<HTMLElement>('h1[tabindex]') ?? main.current
    destination?.focus({ preventScroll: true })
  }, [page])
  useEffect(() => {
    const deadline = session?.deadline
    if (!deadline || session.finished || session.pausedAt || page !== 'practice') return
    const timeout = window.setTimeout(
      () => {
        const current = state.current.session
        if (current?.deadline === deadline && !current.pausedAt && !current.finished)
          writeSession({ ...current, finished: true })
      },
      Math.max(0, deadline - Date.now()),
    )
    return () => clearTimeout(timeout)
  }, [session?.deadline, session?.finished, session?.pausedAt, page])
  function go(destination: Page) {
    const current = state.current.session
    if (current && !current.finished) {
      const now = Date.now()
      if (page === 'practice' && destination !== 'practice') {
        writeSession(
          current.deadline && current.deadline <= now
            ? { ...current, finished: true }
            : { ...current, pausedAt: now },
        )
      } else if (destination === 'practice' && page !== 'practice') {
        if (current.pausedAt !== undefined) {
          const pause = Math.max(0, now - current.pausedAt)
          writeSession({
            ...current,
            pausedAt: undefined,
            questionStarted: current.questionStarted + pause,
            deadline: current.deadline ? current.deadline + pause : null,
          })
        } else if (current.deadline && current.deadline <= now) {
          writeSession({ ...current, finished: true })
        } else if (!current.deadline) {
          writeSession({ ...current, questionStarted: now })
        }
      }
    }
    setNotice('')
    setPage(destination)
  }
  function start(config: Partial<Config> = {}) {
    const next = createSession({ ...defaults, ...config }, state.current)
    if (!next) {
      setNotice('אין פריטים שמתאימים לבחירה. אפשר לשנות את בחירת המילים, הנושא או רמת הקושי.')
      return
    }
    setNotice('')
    writeSession(next)
    setPage('practice')
  }
  function toggle(id: string) {
    const current = state.current
    const before = current.items[id] ?? emptyRecord()
    commit({ ...current, items: { ...current.items, [id]: { ...before, marked: !before.marked } } })
  }
  function answer(value: string, selfGrade?: boolean) {
    const current = state.current
    const active = current.session
    if (!active || active.finished || active.result) return
    const now = Date.now()
    if (active.deadline && now >= active.deadline) {
      writeSession({ ...active, finished: true })
      return
    }
    const question = active.questions[active.index]
    const isFlashcard = question.format === 'cards'
    if (isFlashcard && (!active.revealed || selfGrade === undefined)) return
    const correct = selfGrade ?? validateAnswer(value, question.accepted)
    const ms = Math.max(0, now - active.questionStarted)
    const isTest = active.config.mode === 'test'
    const retry =
      !isTest && !correct && !active.retried.includes(question.itemId) && active.config.mode !== 'custom'
    const updated: Session = {
      ...active,
      result: { correct, answer: value },
      answered: active.answered + 1,
      correct: active.correct + Number(correct),
      elapsed: active.elapsed + ms,
      questions: retry ? [...active.questions, question] : active.questions,
      retried: retry ? [...active.retried, question.itemId] : active.retried,
    }
    commit({
      ...recordAnswer(current, {
        id: question.itemId,
        module: catalog.get(question.itemId)!.module,
        at: now,
        ms,
        correct,
      }),
      session: isFlashcard || isTest ? nextQuestion(updated, now) : updated,
    })
  }
  function advance() {
    const active = state.current.session
    if (!active?.result || active.finished) return
    writeSession(nextQuestion(active, Date.now()))
  }
  return (
    <div className="shell">
      <a className="skip" href="#main">
        דילוג לתוכן
      </a>
      <aside className="sidebar">
        <button className="brand" onClick={() => go('home')}>
          <span className="brand-mark">
            א<span>+</span>
          </span>
          <span>
            <strong>מילה טובה</strong>
            <small>אימון לדפ״ר</small>
          </span>
        </button>
        <AppNavigation page={page} go={go} />
        <button
          className="theme-control"
          onClick={() => {
            const theme =
              progress.theme === 'system'
                ? window.matchMedia('(prefers-color-scheme: dark)').matches
                  ? 'light'
                  : 'dark'
                : progress.theme === 'dark'
                  ? 'light'
                  : 'dark'
            commit({ ...state.current, theme })
          }}
        >
          <Icon name={progress.theme === 'dark' ? 'sun' : 'moon'} size={19} />
          החלפת ערכת צבעים
        </button>
      </aside>
      <div className="body">
        <header className="mobile-header">
          <button className="brand" onClick={() => go('home')}>
            <span className="brand-mark">
              א<span>+</span>
            </span>
            <strong>מילה טובה</strong>
          </button>
          <button className="icon-button" aria-label="הגדרות" onClick={() => go('settings')}>
            <Icon name="settings" />
          </button>
        </header>
        <main id="main" ref={main} tabIndex={-1} className={page === 'practice' ? 'main practice-main' : 'main'}>
          {sync === 'error' && (
            <div className="error" role="alert">
              <p>שמירת ההתקדמות בענן נכשלה.</p>
              <button className="secondary" onClick={() => void flush()}>ניסיון נוסף</button>
            </div>
          )}
          {sync === 'conflict' && (
            <div className="error" role="alert">
              <p>ההתקדמות השתנתה בחלון אחר. אפשר לייצא גיבוי בהגדרות לפני טעינת ההתקדמות מהענן.</p>
              <button className="secondary" onClick={() => window.location.reload()}>טעינה מחדש</button>
            </div>
          )}
          {notice && (
            <p className="error" role="alert">
              {notice}
            </p>
          )}
          <div className="page-content" key={page}>
            {page === 'placement' && <LetterPlacement />}
            {page === 'home' && <Dashboard progress={progress} go={go} start={start} />}
            {(page === 'gem' || page === 'vocab' || page === 'syn') && (
              <Topic key={page} module={page} progress={progress} start={start} toggle={toggle} />
            )}
            {(page === 'custom' || page === 'cards' || page === 'test') && (
              <Configurator key={page} mode={page} progress={progress} start={start} />
            )}
            {page === 'mistakes' && <Mistakes progress={progress} start={start} go={go} />}
            {page === 'progress' && <Statistics progress={progress} />}
            {page === 'settings' && (
              <Settings progress={progress} change={commit} logout={logout} saving={sync !== 'saved'} installOption={installOption} />
            )}
            {page === 'practice' && session && (
              <Practice
                key={`${session.started}-${session.index}`}
                session={session}
                progress={progress}
                answer={answer}
                advance={advance}
                reveal={() => {
                  const active = state.current.session
                  if (active && !active.finished && !active.result)
                    writeSession({ ...active, revealed: !active.revealed })
                }}
                leave={() => go('home')}
                toggle={toggle}
              />
            )}
          </div>
        </main>
      </div>
      <AppNavigation mobile page={page} go={go} />
    </div>
  )
}

function AccountGate() {
  const installOption = useInstallOption()
  const [user, setUser] = useState<User | null | undefined>(undefined)
  const [loaded, setLoaded] = useState<{
    uid: string
    progress: Awaited<ReturnType<typeof loadCloudProgress>>
  }>()
  const [loadFailed, setLoadFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!auth) return
    const client = auth
    return onAuthStateChanged(client, (next) => {
      setLoaded(undefined)
      setLoadFailed(false)
      if (next && !isOwner(next)) {
        setUser(null)
        setError('אין לחשבון הזה הרשאה להיכנס.')
        void signOut(client).catch(() => {})
      } else {
        setUser(next)
      }
    })
  }, [])

  useEffect(() => {
    if (!user) return
    let cancelled = false
    void loadCloudProgress(user.uid).then(
      (progress) => { if (!cancelled) setLoaded({ uid: user.uid, progress }) },
      () => { if (!cancelled) setLoadFailed(true) },
    )
    return () => { cancelled = true }
  }, [user, attempt])

  async function login() {
    if (!auth) return
    setBusy(true)
    setError('')
    try {
      await signInWithPopup(auth, google)
    } catch (failure) {
      const code = failure instanceof Error && 'code' in failure && typeof failure.code === 'string'
        ? failure.code
        : ''
      switch (code) {
        case 'auth/popup-blocked':
          setError('הדפדפן חסם את חלון הכניסה. אפשרו חלונות קופצים לאתר ונסו שוב.')
          break
        case 'auth/popup-closed-by-user':
        case 'auth/cancelled-popup-request':
          setError('חלון הכניסה נסגר לפני השלמת ההתחברות. נסו שוב והשאירו אותו פתוח.')
          break
        case 'auth/network-request-failed':
          setError('לא ניתן להתחבר לשירות הכניסה של Google. בדקו את החיבור ונסו שוב.')
          break
        case 'auth/unauthorized-domain':
          setError('כתובת האתר אינה מורשית לכניסה עם Google בפרויקט Firebase.')
          break
        default:
          setError(code ? `הכניסה עם Google נכשלה (${code}).` : 'הכניסה עם Google נכשלה. נסו שוב.')
      }
    } finally {
      setBusy(false)
    }
  }

  async function logout() {
    if (!auth) return
    try {
      await signOut(auth)
      setError('')
    } catch {
      setLoaded(undefined)
      setLoadFailed(true)
      setError('ההתנתקות נכשלה. אפשר לנסות שוב.')
    }
  }

  if (user && loaded?.uid === user.uid && !loadFailed)
    return <App key={user.uid} uid={user.uid} initial={loaded.progress} logout={() => void logout()} installOption={installOption} />

  return (
    <main className="account-gate">
      <section className="panel empty">
        <h1>מילה טובה</h1>
        {error && <p className="error" role="alert">{error}</p>}
        {!auth && <p role="alert">החיבור ל־Firebase עדיין לא הוגדר.</p>}
        {auth && !user && user !== undefined && (
          <button className="primary" disabled={busy} onClick={() => void login()}>כניסה עם Google</button>
        )}
        {auth && (user === undefined || (user && !loadFailed)) && (
          <p role="status">{user ? 'טוען את ההתקדמות…' : 'בודק את מצב ההתחברות…'}</p>
        )}
        {user && (
          <div className="action-row">
            {loadFailed && (
              <button className="primary" onClick={() => {
                setLoadFailed(false)
                setAttempt(attempt + 1)
              }}>טעינה מחדש של ההתקדמות</button>
            )}
            <button className="secondary" onClick={() => void logout()}>התנתקות</button>
          </div>
        )}
        {loadFailed && <p className="error" role="alert">טעינת ההתקדמות מהענן נכשלה.</p>}
        {installOption}
      </section>
    </main>
  )
}

createRoot(document.getElementById('root')!).render(<AccountGate />)
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(new URL('sw.js', document.baseURI)).catch(() => {})
  })
}
