export type Module = 'gem' | 'vocab' | 'syn'
export type Level = 1 | 2 | 3
export type Mode = 'quick' | 'cards' | 'timed' | 'mistakes' | 'mixed' | 'custom' | 'topic' | 'test'
export type WordPool = 'learning' | 'unseen'
export type Format = 'choice' | 'recall' | 'cards' | 'match'
export type Vocabulary = { word: string; definition: string; example: string; level: Level }
export type Synonym = { word: string; match: string; context: string; note?: string; level: Level }

export const moduleNames: Record<Module, string> = {
  gem: 'גימטרייה',
  vocab: 'אוצר מילים',
  syn: 'מילים נרדפות',
}
export const modules = Object.keys(moduleNames) as Module[]
export const levelNames = { 1: 'מתחילים', 2: 'בינוניים', 3: 'מתקדמים' }
export const modeNames: Record<Mode, string> = {
  quick: 'תרגול מהיר',
  cards: 'כרטיסיות',
  timed: 'אתגר זמן',
  mistakes: 'חזרה על טעויות',
  mixed: 'תרגול משולב',
  custom: 'תרגול מותאם',
  test: 'מבחן מילים',
  topic: 'תרגול לפי נושא',
}

export const alphabet = [...'אבגדהוזחטיכלמנסעפצקרשת']
export const finalLetters = 'ךםןףץ'
export const standardLetter = (letter: string) => 'כמנפצ'[finalLetters.indexOf(letter)] ?? letter
export const alphabetPositions = Object.fromEntries(
  [...alphabet, ...finalLetters].map((letter) => [letter, alphabet.indexOf(standardLetter(letter)) + 1]),
)
export const letters = Object.fromEntries(
  [...alphabet, ...finalLetters].map((letter, index) => [
    letter,
    [
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 200, 300, 400, 20, 40, 50, 80,
      90,
    ][index],
  ]),
)
export const gemWords = [
  'לב',
  'גל',
  'חן',
  'יד',
  'אור',
  'ספר',
  'דרך',
  'מלך',
  'מים',
  'סולם',
  'שקט',
  'צפון',
  'חלון',
  'פרח',
  'ברק',
  'שלום',
  'אדמה',
  'מסלול',
  'מפתח',
  'מדף',
  'עיפרון',
  'חלום',
  'קול',
  'עוגן',
  'כוכב',
  'שטיח',
  'שביל',
  'שעון',
  'כפפה',
  'תוף',
  'ברוש',
  'מצפן',
  'אופק',
  'קשת',
  'אתגר',
  'ניצוץ',
]
export const gematria = (word: string) =>
  [...word].reduce((sum, letter) => sum + (letters[letter] ?? 0), 0)
export const gemBreakdown = (word: string) =>
  [...word].map((letter) => `${letter} (${letters[letter]})`).join(' + ')

export function normalize(value: string) {
  return value
    .normalize('NFKC')
    .replace(/[\u0591-\u05BD\u05BF-\u05C5\u05C7\u200E\u200F]/g, '')
    .replace(/[״"'׳]/g, '')
    .replace(/[־–—-]/g, ' ')
    .replace(/[.!?]+$/g, '')
    .trim()
    .replace(/\s+/g, ' ')
}

export function validateAnswer(input: string, accepted: string[]) {
  const answer = normalize(input.trim())
  if (!answer) return false
  return accepted.some((expected) => {
    const normalized = normalize(expected)
    return (
      answer === normalized ||
      (/^\d+$/.test(answer) && /^\d+$/.test(normalized) && Number(answer) === Number(normalized))
    )
  })
}

function rows<T>(raw: string, project: (parts: string[], level: Level) => T): T[] {
  let level: Level = 1
  const result: T[] = []
  for (const row of raw.trim().split(/\r?\n/)) {
    if (!row.trim()) continue
    if (row.startsWith('#')) {
      level = row.includes('מתקדמים') ? 3 : row.includes('בינוניים') ? 2 : 1
      continue
    }
    result.push(
      project(
        row.split('|').map((part) => part.trim()),
        level,
      ),
    )
  }
  return result
}

export const parseVocabulary = (raw: string) =>
  rows(raw, ([word, definition, example], level): Vocabulary => ({ word, definition, example, level }))
export const parseSynonyms = (raw: string) =>
  rows(raw, ([word, match, context, note], level): Synonym => ({ word, match, context, note, level }))
export type Item = {
  id: string
  module: Module
  label: string
  level: Level
  kind: 'letter' | 'position' | 'relative-position' | 'word' | 'vocab' | 'syn'
}
export type Question = {
  itemId: string
  title: string
  prompt: string
  context?: string
  correct: string
  accepted: string[]
  options: string[]
  explanation: string
  format: Format
  matching?: { word: string; context: string }[]
  cardCue?: { symbol: string; text: string }
}
export type Config = {
  mode: Mode
  modules: Module[]
  count: number
  level: Level | 0
  format: Format
  examOnly?: boolean
  wordPool?: WordPool
  reverseCards?: boolean
  positionsOnly?: boolean
  relativePositionsOnly?: boolean
}
export type Session = {
  config: Config
  questions: Question[]
  index: number
  result: { correct: boolean; answer: string } | null
  started: number
  questionStarted: number
  deadline: number | null
  finished: boolean
  revealed: boolean
  answered: number
  correct: number
  elapsed: number
  retried: string[]
  pausedAt?: number
}
export type RecordOfItem = {
  correct: number
  wrong: number
  streak: number
  due: number
  marked: boolean
}
export type Attempt = { id: string; module: Module; at: number; ms: number; correct: boolean }
export type Progress = {
  version: 1
  items: Record<string, RecordOfItem>
  history: Attempt[]
  theme: 'light' | 'dark' | 'system'
  session: Session | null
}

export const emptyProgress = (): Progress => ({
  version: 1,
  items: {},
  history: [],
  theme: 'system',
  session: null,
})
export const emptyRecord = (): RecordOfItem => ({
  correct: 0,
  wrong: 0,
  streak: 0,
  due: 0,
  marked: false,
})
const day = 86_400_000
const intervals = [0, 0, 1, 3, 7, 14, 30]
export function mastery(record?: RecordOfItem, now = Date.now()) {
  if (!record || record.correct + record.wrong === 0) return 'טרם נלמד'
  if (record.streak === 0 || record.due <= now || record.marked) return 'טעון חזרה'
  return record.streak >= 4 ? 'נלמד היטב' : 'בלמידה'
}

export function inWordPool(record: RecordOfItem | undefined, pool: WordPool, now: number) {
  const status = mastery(record, now)
  if (pool === 'unseen') return status === 'טרם נלמד'
  return !!record?.marked || (status !== 'טרם נלמד' && status !== 'נלמד היטב')
}

export function recordAnswer(progress: Progress, attempt: Attempt): Progress {
  const before = progress.items[attempt.id] ?? emptyRecord()
  const streak = attempt.correct ? before.streak + 1 : 0
  const interval =
    intervals[Math.min(streak, intervals.length - 1)] || (attempt.correct ? 10 / 1440 : 2 / 1440)
  return {
    ...progress,
    items: {
      ...progress.items,
      [attempt.id]: {
        correct: before.correct + Number(attempt.correct),
        wrong: before.wrong + Number(!attempt.correct),
        streak,
        due: attempt.at + day * interval,
        marked: before.marked,
      },
    },
    history: [...progress.history, attempt],
  }
}

export const storageKey = 'mila-tova-progress-v1'
type StorageAccess = Pick<Storage, 'getItem' | 'setItem'>
const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
const natural = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0
const strings = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((entry) => typeof entry === 'string')
const formats = ['choice', 'recall', 'cards', 'match']
function isSession(value: unknown, catalog: ReadonlyMap<string, Item>): value is Session {
  if (!isObject(value) || !isObject(value.config)) return false
  const config = value.config
  if (
    !Object.hasOwn(modeNames, String(config.mode)) ||
    !strings(config.modules) ||
    !config.modules.length ||
    !config.modules.every((module) => modules.includes(module as Module)) ||
    !formats.includes(String(config.format)) ||
    (config.wordPool !== undefined && config.wordPool !== 'learning' && config.wordPool !== 'unseen') ||
    (config.examOnly !== undefined && typeof config.examOnly !== 'boolean') ||
    (config.reverseCards !== undefined && typeof config.reverseCards !== 'boolean') ||
    (config.positionsOnly !== undefined && typeof config.positionsOnly !== 'boolean') ||
    (config.relativePositionsOnly !== undefined && typeof config.relativePositionsOnly !== 'boolean') ||
    ![0, 1, 2, 3].includes(Number(config.level)) ||
    !Number.isInteger(config.count) ||
    !natural(config.count) ||
    config.count < 1 ||
    config.count > 100
  )
    return false
  if (
    !Array.isArray(value.questions) ||
    value.questions.length < 1 ||
    value.questions.length > 200 ||
    !value.questions.every(
      (q) =>
        isObject(q) &&
        typeof q.itemId === 'string' &&
        catalog.has(q.itemId) &&
        ['title', 'prompt', 'correct', 'explanation'].every((key) => typeof q[key] === 'string') &&
        (q.context === undefined || typeof q.context === 'string') &&
        (q.cardCue === undefined ||
          (isObject(q.cardCue) &&
            typeof q.cardCue.symbol === 'string' &&
            typeof q.cardCue.text === 'string')) &&
        strings(q.options) &&
        strings(q.accepted) &&
        formats.includes(String(q.format)) &&
        (q.matching === undefined ||
          (Array.isArray(q.matching) &&
            q.matching.every(
              (row) => isObject(row) && typeof row.word === 'string' && typeof row.context === 'string',
            ))),
    )
  )
    return false
  const result = value.result
  return (
    natural(value.index) &&
    Number.isInteger(value.index) &&
    value.index < value.questions.length &&
    ['started', 'questionStarted', 'answered', 'correct', 'elapsed'].every((key) =>
      natural(value[key]),
    ) &&
    (value.deadline === null || natural(value.deadline)) &&
    (value.pausedAt === undefined || natural(value.pausedAt)) &&
    typeof value.finished === 'boolean' &&
    typeof value.revealed === 'boolean' &&
    strings(value.retried) &&
    (result === null ||
      (isObject(result) && typeof result.correct === 'boolean' && typeof result.answer === 'string'))
  )
}
export function deserialize(raw: string, catalog: ReadonlyMap<string, Item>): Progress {
  const value: unknown = JSON.parse(raw)
  if (
    !isObject(value) ||
    value.version !== 1 ||
    !isObject(value.items) ||
    !Array.isArray(value.history) ||
    !['light', 'dark', 'system'].includes(String(value.theme))
  )
    throw new Error('Invalid progress')
  const items: Progress['items'] = {}
  for (const [id, record] of Object.entries(value.items)) {
    if (
      !isObject(record) ||
      !['correct', 'wrong', 'streak', 'due'].every((key) => natural(record[key])) ||
      typeof record.marked !== 'boolean'
    )
      throw new Error('Invalid item')
    if (catalog.has(id)) items[id] = record as RecordOfItem
  }
  const history = value.history
    .map((entry) => {
      if (
        !isObject(entry) ||
        typeof entry.id !== 'string' ||
        !modules.includes(entry.module as Module) ||
        !natural(entry.at) ||
        entry.at > 8.64e15 ||
        !natural(entry.ms) ||
        typeof entry.correct !== 'boolean'
      )
        throw new Error('Invalid attempt')
      if (catalog.has(entry.id) && catalog.get(entry.id)?.module !== entry.module)
        throw new Error('Invalid module')
      return entry as Attempt
    })
    .filter((entry) => catalog.has(entry.id))
  const session = isSession(value.session, catalog) ? value.session : null
  return { version: 1, items, history, theme: value.theme as Progress['theme'], session }
}
export const saveProgress = (storage: StorageAccess, progress: Progress) =>
  storage.setItem(storageKey, JSON.stringify(progress))
export function loadProgress(storage: StorageAccess, catalog: ReadonlyMap<string, Item>) {
  try {
    const raw = storage.getItem(storageKey)
    return raw ? deserialize(raw, catalog) : emptyProgress()
  } catch {
    return emptyProgress()
  }
}

export function localDay(timestamp: number) {
  const date = new Date(timestamp)
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`
}
export function previousDay(timestamp: number, offset: number) {
  const date = new Date(timestamp)
  date.setDate(date.getDate() - offset)
  return date.getTime()
}
export function currentStreak(history: Attempt[], now = Date.now()) {
  const active = new Set(history.map((attempt) => localDay(attempt.at)))
  let offset = active.has(localDay(now)) ? 0 : 1
  const start = offset
  while (active.has(localDay(previousDay(now, offset)))) offset++
  return offset - start
}
export const percentage = (history: Attempt[]) =>
  history.length ? Math.round((100 * history.filter((a) => a.correct).length) / history.length) : 0
