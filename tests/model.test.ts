import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import {
  alphabet,
  alphabetPositions,
  currentStreak,
  deserialize,
  emptyProgress,
  finalLetters,
  gematria,
  gemWords,
  inWordPool,
  letters,
  loadProgress,
  mastery,
  parseSynonyms,
  parseVocabulary,
  recordAnswer,
  saveProgress,
  storageKey,
  validateAnswer,
} from '../src/model'
import type { Item, Progress, Session } from '../src/model'

test('all 22 values and five standard final forms are correct', () => {
  const groups = [
    ['אבגדהוזחט', 1],
    ['יכלמנסעפצ', 10],
    ['קרשת', 100],
  ] as const
  for (const [group, step] of groups)
    [...group].forEach((letter, index) => assert.equal(gematria(letter), (index + 1) * step))
  assert.equal(Object.keys(letters).length, 27)
  assert.deepEqual(
    [...finalLetters].map((letter) => letters[letter]),
    [20, 40, 50, 80, 90],
  )
})

test('word calculations ignore niqqud and punctuation', () => {
  assert.equal(gematria('שָׁלוֹם!'), 376)
  assert.equal(gematria('מֶלֶךְ'), 90)
  assert.equal(gematria('אב גד'), 10)
  assert.equal(gematria(''), 0)
  assert(gemWords.every((word) => [...word].every((letter) => letter in letters)))
})

test('alphabet positions follow the 22-letter sequence and final forms share positions', () => {
  assert.equal(alphabet.join(''), 'אבגדהוזחטיכלמנסעפצקרשת')
  assert.deepEqual(
    alphabet.map((letter) => alphabetPositions[letter]),
    Array.from({ length: 22 }, (_, i) => i + 1),
  )
  assert.deepEqual(
    [...finalLetters].map((letter) => alphabetPositions[letter]),
    [11, 13, 14, 17, 18],
  )
  assert.equal(alphabetPositions.ת, 22)
  assert.equal(letters.ת, 400)
})

test('answers normalize Hebrew punctuation, niqqud, whitespace and integer strings', () => {
  assert(validateAnswer('  שָׁלוֹם!  ', ['שלום']))
  assert(validateAnswer('אי־תלות', ['אי תלות']))
  assert(validateAnswer('0040', ['40']))
  assert(!validateAnswer('מ', ['ם']))
  assert(!validateAnswer('400', ['40']))
  assert(!validateAnswer(' ', ['0']))
  assert(!validateAnswer('4e1', ['40']))
})

const item: Item = { id: 'letter:א', label: 'א', module: 'gem', level: 1, kind: 'letter' }
const catalog = new Map([[item.id, item]])

test('progress and the active question round-trip in storage and JSON', () => {
  const data = new Map<string, string>()
  const storage = {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value)
    },
  }
  assert.deepEqual(loadProgress(storage, catalog), emptyProgress())
  const session: Session = {
    config: { mode: 'quick', count: 1, level: 1, modules: ['gem'], format: 'choice' },
    questions: [
      {
        itemId: item.id,
        title: 'א',
        prompt: 'מה הערך?',
        correct: '1',
        accepted: ['1'],
        options: ['1', '2'],
        explanation: 'ערכה של א הוא 1.',
        format: 'choice',
      },
    ],
    started: 1000,
    questionStarted: 1000,
    deadline: 301_000,
    finished: false,
    index: 0,
    result: { correct: false, answer: '2' },
    revealed: false,
    answered: 1,
    correct: 0,
    elapsed: 1000,
    retried: [],
  }
  const progress = recordAnswer(
    { ...emptyProgress(), theme: 'dark', session },
    { id: item.id, module: 'gem', at: 2000, ms: 1000, correct: false },
  )
  saveProgress(storage, progress)
  assert.deepEqual(loadProgress(storage, catalog), progress)
  assert.deepEqual(deserialize(JSON.stringify(progress), catalog), progress)
  const testProgress: Progress = {
    ...progress,
    session: {
      ...session,
      config: { ...session.config, mode: 'test' },
      deadline: null,
      finished: true,
    },
  }
  assert.deepEqual(deserialize(JSON.stringify(testProgress), catalog), testProgress)
  data.set(storageKey, 'broken JSON')
  assert.deepEqual(loadProgress(storage, catalog), emptyProgress())
  assert.throws(() => deserialize('{"version":3}', catalog))
})

test('mastery and review intervals recover after mistakes', () => {
  const now = 5_000
  const attempt = { id: item.id, module: item.module, at: now, ms: 1000, correct: true }
  let progress = emptyProgress()
  assert.equal(mastery(progress.items[item.id], now), 'טרם נלמד')
  assert(inWordPool(undefined, 'unseen', now))
  assert(!inWordPool(undefined, 'learning', now))
  for (let step = 0; step < 4; step++) progress = recordAnswer(progress, attempt)
  const learned = progress.items[item.id]
  assert.equal(mastery(learned, now), 'נלמד היטב')
  assert.equal(mastery(learned, learned.due), 'טעון חזרה')
  assert(!inWordPool(learned, 'learning', now))
  assert(inWordPool(learned, 'learning', learned.due))
  assert(inWordPool({ ...learned, marked: true }, 'learning', now))
  progress = recordAnswer(progress, { ...attempt, correct: false })
  assert.equal(progress.items[item.id].streak, 0)
  assert(inWordPool(progress.items[item.id], 'learning', now))
  assert(!inWordPool(progress.items[item.id], 'unseen', now))
  assert(progress.items[item.id].due < learned.due)
  assert.equal(mastery(progress.items[item.id], now), 'טעון חזרה')
})

test('streak uses local days and carries through yesterday', () => {
  const now = new Date(2026, 11, 22, 10).getTime()
  const attempt = { id: item.id, module: item.module, ms: 0, correct: true }
  const history = [21, 21, 20, 18].map((date) => ({
    ...attempt,
    at: new Date(2026, 11, date, 23).getTime(),
  }))
  assert.equal(currentStreak(history, now), 2)
  assert.equal(currentStreak([...history, { ...attempt, at: now }], now), 3)
})

test('datasets meet size requirements and contain unique complete entries at every level', () => {
  const vocabulary = parseVocabulary(
    readFileSync(new URL('../src/content/vocabulary.txt', import.meta.url), 'utf8'),
  )
  const synonyms = parseSynonyms(
    readFileSync(new URL('../src/content/synonyms.txt', import.meta.url), 'utf8'),
  )
  assert(vocabulary.length >= 250)
  assert(synonyms.length >= 200)
  for (const entries of [vocabulary, synonyms]) {
    assert.equal(new Set(entries.map((entry) => entry.word)).size, entries.length)
    assert.equal(new Set(entries.map((entry) => entry.level)).size, 3)
  }
  assert(vocabulary.every((entry) => [entry.word, entry.definition, entry.example].every(Boolean)))
  assert(
    synonyms.every(
      (entry) =>
        entry.word && entry.match && /\{[^{}]+\}/.test(entry.context) && entry.word !== entry.match,
    ),
  )
})

test('Hebrew exam entries add original cards without duplicating the vocabulary catalog', () => {
  const base = parseVocabulary(
    readFileSync(new URL('../src/content/vocabulary.txt', import.meta.url), 'utf8'),
  )
  const exam = parseVocabulary(
    readFileSync(new URL('../src/content/hebrew-exam.txt', import.meta.url), 'utf8'),
  )
  const all = [...base, ...exam]
  assert(exam.length >= 90)
  assert.equal(new Set(all.map((entry) => entry.word)).size, all.length)
  assert(exam.every((entry) => entry.word && entry.definition && entry.example))
  assert.deepEqual(new Set(exam.map((entry) => entry.level)), new Set([1, 2, 3]))
  for (const word of ['טָבַע', 'תבע', 'התרעה', 'התראה']) assert(exam.some((entry) => entry.word === word))
})
