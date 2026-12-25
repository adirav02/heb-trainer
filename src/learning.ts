import vocabText from './content/vocabulary.txt?raw'
import examText from './content/hebrew-exam.txt?raw'
import synText from './content/synonyms.txt?raw'
import {
  alphabet,
  alphabetPositions,
  finalLetters,
  gematria,
  gemBreakdown,
  gemWords,
  inWordPool,
  letters,
  modules,
  normalize,
  parseSynonyms,
  parseVocabulary,
} from './model'
import type { Config, Format, Item, Level, Module, Progress, Question, Session } from './model'

const examVocabulary = parseVocabulary(examText)
export const examWords = new Set([
  ...examVocabulary.map(({ word }) => word),
  'אשתקד',
  'בדיעבד',
  'כמיהה',
  'גשמי',
  'אבחנה',
  'הניא',
  'דופי',
  'בהיסח הדעת',
  'דממה',
  'ישיש',
])
export const vocabulary = [...parseVocabulary(vocabText), ...examVocabulary]
export const synonyms = parseSynonyms(synText)
const vocabByWord = new Map(vocabulary.map((entry) => [entry.word, entry]))
const synByWord = new Map(synonyms.map((entry) => [entry.word, entry]))
const letterItems: Item[] = Object.keys(letters).map((label) => ({
  id: `letter:${label}`,
  module: 'gem',
  label,
  level: finalLetters.includes(label) || letters[label] > 10 ? 2 : 1,
  kind: 'letter',
}))
export const items: Item[] = [
  ...letterItems,
  ...alphabet.map((label): Item => ({
    id: `position:${label}`,
    module: 'gem',
    label,
    level: 1,
    kind: 'position',
  })),
  ...alphabet.map((label): Item => ({
    id: `relative-position:${label}`,
    module: 'gem',
    label,
    level: 1,
    kind: 'relative-position',
  })),
  ...gemWords.map((label): Item => ({
    id: `word:${label}`,
    module: 'gem',
    label,
    level: label.length > 3 ? 3 : 2,
    kind: 'word',
  })),
  ...vocabulary.map(({ word, level }): Item => ({
    id: `vocab:${word}`,
    module: 'vocab',
    label: word,
    level,
    kind: 'vocab',
  })),
  ...synonyms.map(({ word, level }): Item => ({
    id: `syn:${word}`,
    module: 'syn',
    label: word,
    level,
    kind: 'syn',
  })),
]
export const catalog = new Map(items.map((item) => [item.id, item]))

export const defaults: Config = { mode: 'quick', modules, count: 12, level: 0, format: 'choice' }
export function shuffle<T>(source: readonly T[]): T[] {
  const result = [...source]
  for (let index = result.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1))
    ;[result[index], result[other]] = [result[other], result[index]]
  }
  return result
}

export function weakItems(progress: Progress) {
  return items
    .filter((item) => {
      const entry = progress.items[item.id]
      return entry && (entry.marked || (entry.wrong > 0 && entry.streak < 3))
    })
    .sort((a, b) => {
      const recordA = progress.items[a.id]
      const recordB = progress.items[b.id]
      return (
        Number(recordB.marked) - Number(recordA.marked) ||
        recordB.wrong - recordB.streak - (recordA.wrong - recordA.streak)
      )
    })
}

function weightedQueue(pool: Item[], progress: Progress, config: Config, now: number) {
  const queues: Item[][] = []
  for (const module of shuffle(config.modules)) {
    const recent = progress.history.filter((attempt) => attempt.module === module).slice(-15)
    const score = recent.length ? recent.filter((attempt) => attempt.correct).length / recent.length : 0
    const target: Level =
      recent.length >= 12 && score >= 0.86 ? 3 : recent.length >= 6 && score >= 0.67 ? 2 : 1
    const queue = pool
      .filter((item) => item.module === module)
      .map((item) => {
        const status = progress.items[item.id]
        let weight = item.level === target || config.level ? 3 : 0.7
        if (status?.marked) weight += 12
        if (status && status.correct + status.wrong > 0) {
          if (status.due <= now) weight += 12 + Math.min(8, status.wrong)
          else if (!status.marked && config.mode !== 'mistakes') weight *= 0.035
        }
        return { item, rank: -Math.log(1 - Math.random()) / weight }
      })
      .sort((a, b) => a.rank - b.rank)
      .map(({ item }) => item)
    if (queue.length) queues.push(queue)
  }
  const result: Item[] = []
  let index = 0
  while (queues.some((queue) => queue.length > index)) {
    for (const queue of queues) if (queue[index]) result.push(queue[index])
    index++
  }
  return result
}

function options(correct: string, distractors: string[]) {
  const filtered = shuffle(distractors).filter((value) => normalize(value) !== normalize(correct))
  const unique = new Map(filtered.map((value) => [normalize(value), value]))
  return shuffle([correct, ...[...unique.values()].slice(0, 3)])
}

function positionQuestion(item: Item, format: Format): Question {
  const { label, id } = item
  const position = alphabetPositions[label]
  const reverse = format !== 'cards' && Math.random() < 0.5
  const correct = reverse ? label : String(position)
  const nearby = alphabet.slice(Math.max(0, position - 5), position + 4)
  const sequence = alphabet
    .slice(Math.max(0, position - 2), position + 1)
    .map((letter) => `${letter} (${alphabetPositions[letter]})`)
    .join(' · ')
  return {
    itemId: id,
    format,
    title: reverse ? String(position) : label,
    prompt: reverse ? 'איזו אות נמצאת במיקום הזה בא״ב?' : 'מה מיקום האות בסדר הא״ב?',
    correct,
    accepted: [correct],
    options:
      format === 'choice'
        ? options(correct, reverse ? nearby : nearby.map((letter) => String(alphabetPositions[letter])))
        : [],
    explanation: `המיקום של ${label} בא״ב הוא ${position}. ${sequence}`,
  }
}

function relativePositionQuestion(item: Item, format: Format): Question {
  const anchor = alphabetPositions[item.label] - 1
  const offsets = [-5, -4, -3, -2, -1, 1, 2, 3, 4, 5].filter(
    (offset) => anchor + offset >= 0 && anchor + offset < alphabet.length,
  )
  const offset = offsets[Math.floor(Math.random() * offsets.length)]
  const target = anchor + offset
  const correct = alphabet[target]
  const distance = Math.abs(offset)
  const direction = offset > 0 ? 'אחרי' : 'לפני'
  const sequence = Array.from(
    { length: distance + 1 },
    (_, step) => alphabet[anchor + step * Math.sign(offset)],
  ).join(' · ')
  return {
    itemId: item.id,
    format,
    title: item.label,
    prompt: `איזו אות נמצאת ${distance === 1 ? 'מקום אחד' : `${distance} מקומות`} ${direction} האות הזאת בא״ב?`,
    correct,
    accepted: [correct],
    options: format === 'choice'
      ? options(correct, alphabet.slice(Math.max(0, target - 4), target + 5).filter(
          (letter) => letter !== item.label,
        ))
      : [],
    explanation: `מיקום האות ${item.label} הוא ${anchor + 1}, ומיקום האות ${correct} הוא ${target + 1}. ${sequence}`,
  }
}

function gemQuestion(item: Item, format: Format): Question {
  const { label, id } = item
  if (item.kind === 'letter') {
    const value = letters[label]
    const final = finalLetters.includes(label)
    const variants = Object.keys(letters).filter((letter) => letters[letter] === value)
    const reverse = format !== 'cards' && Math.random() < 0.45
    const pool = letterItems
      .filter((letter) => finalLetters.includes(letter.label) === final)
      .map((letter) => letter.label)
    const numbers = [...new Set(Object.values(letters))]
    const nearby = numbers.slice(Math.max(0, numbers.indexOf(value) - 4), numbers.indexOf(value) + 5)
    const correct = reverse ? label : String(value)
    const note = variants.length > 1 ? ` לאותיות ${variants.join(' ו־')} אותו ערך בגימטרייה הרגילה.` : ''
    return {
      itemId: id,
      format,
      title: reverse ? String(value) : label,
      prompt: reverse
        ? final
          ? 'איזו אות סופית מתאימה לערך הזה?'
          : 'איזו אות רגילה מתאימה לערך הזה?'
        : 'מה ערך האות?',
      correct,
      accepted: [correct],
      options: options(correct, reverse ? pool : nearby.map(String)),
      explanation: `ערכה של ${label} הוא ${value}.${note}`,
    }
  }
  const total = gematria(label)
  const index = Math.floor(Math.random() * label.length)
  const letter = label[index]
  const missing = format === 'cards' ? 0 : Math.floor(Math.random() * 3)
  const masked = label.slice(0, index) + '□' + label.slice(index + 1)
  const missingLetter = missing === 1
  const correct = missingLetter ? letter : String(missing === 2 ? letters[letter] : total)
  const accepted = missingLetter
    ? Object.keys(letters).filter(
        (candidate) =>
          letters[candidate] === letters[letter] &&
          finalLetters.includes(candidate) === finalLetters.includes(letter),
      )
    : [correct]
  const distractors = missingLetter
    ? Object.keys(letters).filter(
        (candidate) => finalLetters.includes(candidate) === finalLetters.includes(letter),
      )
    : [1, -1, 2, -2, 5, -5, 10, -10, 20, 30]
        .map((offset) => Number(correct) + offset)
        .filter((value) => value > 0)
        .map(String)
  return {
    itemId: id,
    format,
    title: missing === 1 ? masked : label,
    prompt: missingLetter
      ? `איזו ${finalLetters.includes(letter) ? 'אות סופית' : 'אות רגילה'} חסרה כדי לקבל ${total}?`
      : missing === 2
        ? `מה המספר החסר עבור האות ${letter}?`
        : 'מה סכום ערכי האותיות במילה?',
    context:
      missing === 2
        ? `${[...label].map((char, position) => (position === index ? '□' : letters[char])).join(' + ')} = ${total}`
        : undefined,
    correct,
    accepted,
    options: options(correct, distractors),
    explanation: `${gemBreakdown(label)} = ${total}.`,
  }
}

const contextText = (context: string) => context.replace(/[{}]/g, '')
const definitionType = (definition: string) =>
  definition.match(/^(ש|אדם|פעולת|יכולת|מקום|מצב|חומר|גרם|הביע|עבר|חוסר|דבר)/)?.[0]
const visualCues: Record<string, NonNullable<Question['cardCue']>> = {
  טָבַע: { symbol: '🌊', text: 'טָבַע בטי״ת: שקע במים. תָּבַע בתי״ו: דרש או הגיש תביעה.' },
  תבע: { symbol: '⚖️', text: 'תָּבַע בתי״ו: דרש או הגיש תביעה. טָבַע בטי״ת: שקע במים.' },
  התרעה: {
    symbol: '🚨',
    text: 'זכרו התרעה באמצעות אזעקה שמזהירה מפני סכנה. גם ״התראה״ משמשת בחלק מההקשרים.',
  },
  התראה: { symbol: '✉️', text: 'זכרו התראה באמצעות מכתב שמודיע מראש על צעד שעומד להינקט.' },
}

function vocabularyQuestion(item: Item, format: Format, reverseCards = false): Question {
  const entry = vocabByWord.get(item.label)!
  const pool = vocabulary.filter(
    (candidate) => candidate.word !== entry.word && candidate.level === entry.level,
  )
  const reverse = format === 'recall' || (format === 'cards' && reverseCards)
  const correct = reverse ? entry.word : entry.definition
  const similar = pool.filter(
    (candidate) => definitionType(candidate.definition) === definitionType(entry.definition),
  )
  return {
    itemId: item.id,
    format,
    title: reverse ? entry.definition : entry.word,
    prompt:
      format === 'cards' && reverse
        ? 'איזו מילה מתאימה להגדרה?'
        : reverse
          ? 'איזו מילה מתאימה להגדרה? הדוגמה יכולה לעזור.'
          : 'מה פירוש המילה?',
    context:
      format === 'recall'
        ? entry.example.includes(entry.word)
          ? entry.example.replaceAll(entry.word, '____')
          : undefined
        : undefined,
    correct,
    accepted: [correct],
    options:
      format === 'cards'
        ? []
        : options(
            correct,
            (similar.length >= 8 ? similar : pool).map((candidate) => candidate.definition),
          ),
    explanation:
      format === 'cards' ? entry.example : `${entry.word} — ${entry.definition}. ${entry.example}`,
    cardCue: format === 'cards' ? visualCues[item.label] : undefined,
  }
}

function synonymQuestion(item: Item, format: Format, group?: Item[]): Question {
  const entry = synByWord.get(item.label)!
  const related = new Set([entry.word, entry.match].map(normalize))
  for (const candidate of synonyms) {
    if (related.has(normalize(candidate.word)) || related.has(normalize(candidate.match))) {
      related.add(normalize(candidate.word))
      related.add(normalize(candidate.match))
    }
  }
  const alternatives = synonyms.filter(
    (candidate) => candidate.level === entry.level && !related.has(normalize(candidate.match)),
  )
  return {
    itemId: item.id,
    format,
    title: entry.word,
    prompt:
      format === 'match'
        ? 'התאימו למילה המודגשת את המשמעות הקרובה בהקשר.'
        : 'איזו מילה או צירוף קרובים ביותר במשמעות?',
    context: entry.context,
    correct: entry.match,
    accepted: [entry.match],
    options: options(
      entry.match,
      group
        ? group.map((other) => synByWord.get(other.label)!.match)
        : alternatives.map((candidate) => candidate.match),
    ),
    matching: group?.map((other) => {
      const row = synByWord.get(other.label)!
      return { word: row.word, context: contextText(row.context) }
    }),
    explanation: entry.note ?? `בהקשר של המשפט, ״${entry.word}״ פירושו ״${entry.match}״.`,
  }
}

export function makeQuestion(item: Item, format: Format, group?: Item[]): Question {
  const supported = format === 'match' && item.module !== 'syn' ? 'choice' : format
  if (item.kind === 'position') return positionQuestion(item, supported)
  if (item.kind === 'relative-position') return relativePositionQuestion(item, supported)
  if (item.module === 'gem') return gemQuestion(item, supported)
  if (item.module === 'vocab') return vocabularyQuestion(item, supported)
  return synonymQuestion(item, supported, group)
}

export function eligibleItems(config: Config, progress: Progress, now = Date.now()) {
  const source = config.mode === 'mistakes' ? weakItems(progress) : items
  return source.filter(
    (item) =>
      config.modules.includes(item.module) &&
      (!config.level || item.level === config.level) &&
      (config.relativePositionsOnly
        ? item.kind === 'relative-position'
        : config.positionsOnly
          ? item.kind === 'position'
          : config.mode === 'mistakes' || (item.kind !== 'position' && item.kind !== 'relative-position')) &&
      (!config.examOnly || (item.kind === 'vocab' && examWords.has(item.label))) &&
      (!config.wordPool ||
        ((item.kind === 'vocab' || item.kind === 'syn') &&
          inWordPool(progress.items[item.id], config.wordPool, now))),
  )
}

export function createSession(config: Config, progress: Progress, now = Date.now()): Session | null {
  const pool = eligibleItems(config, progress, now)
  const ordered = config.mode === 'test'
    ? shuffle([...new Map(pool.map((item) => [item.id, item])).values()])
    : weightedQueue(pool, progress, config, now)
  const queue = ordered.slice(0, config.count)
  if (!queue.length) return null
  const format = config.mode === 'cards' ? 'cards' : config.format
  const questions = queue.map((item, index) => {
    if (format === 'cards' && item.kind === 'vocab')
      return vocabularyQuestion(item, 'cards', config.reverseCards)
    if (format !== 'match' || config.modules.length !== 1) return makeQuestion(item, format)
    const start = index - (index % 4)
    const group = queue.slice(start, start + 4)
    return makeQuestion(
      item,
      group.length > 1 ? 'match' : 'choice',
      group.length > 1 ? group : undefined,
    )
  })
  const limit = config.mode === 'quick' ? 300_000 : config.mode === 'timed' ? 60_000 : null
  return {
    config,
    questions,
    index: 0,
    result: null,
    started: now,
    questionStarted: now,
    deadline: limit ? now + limit : null,
    finished: false,
    revealed: false,
    answered: 0,
    correct: 0,
    elapsed: 0,
    retried: [],
  }
}

export const moduleDescriptions: Record<Module, string> = {
  gem: 'אותיות, ערכים וחישובי מילים',
  vocab: 'מילים, הגדרות ודוגמאות בהקשר',
  syn: 'משמעויות קרובות והבדלים ביניהן',
}
