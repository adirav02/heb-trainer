import { useState } from 'react'
import { alphabet, finalLetters, letters, standardLetter } from './model'

type Question = [prompt: string, answer: string, alternatives: string[], explanation: string]

const mixed: Question[] = [
  ['מה המיקום של ה׳ בא״ב?', '5', ['4', '6', '7'], 'ה׳ היא האות החמישית.'],
  ['איזו אות נמצאת במקום ה־12 בא״ב?', 'ל', ['כ', 'מ', 'נ'], 'כ׳ במקום 11, ל׳ במקום 12 ומ׳ במקום 13.'],
  ['איזו אות נמצאת שתי אותיות אחרי ל׳ בא״ב?', 'נ', ['מ', 'ס', 'י'], 'מתקדמים מל׳ למ׳ ואז לנ׳.'],
  ['איזו אות נמצאת שלוש אותיות לפני ל׳ בא״ב?', 'ט', ['י', 'ח', 'כ'], 'חוזרים מל׳ לכ׳, לי׳ ואז לט׳.'],
  ['כמה אותיות נמצאות בין י׳ לנ׳ בא״ב?', '3', ['2', '4', '5'], 'בין הקצוות נמצאות כ׳, ל׳ ומ׳.'],
  ['מה המרחק בין י׳ לנ׳ בא״ב?', '4', ['3', '5', '6'], 'מחסרים את המיקומים. 14 פחות 10 שווה 4.'],
  ['מהי האות השלישית מתחילת המילה ״התנערות״?', 'נ', ['ת', 'ע', 'ר'], 'מתחילים בה׳ וסופרים ה׳, ת׳, נ׳.'],
  ['מהי האות השלישית מסוף המילה ״התנערות״?', 'ר', ['נ', 'ו', 'ע'], 'מהסוף הסדר הוא ת׳, ו׳, ר׳.'],
  ['מהי האות השנייה אחרי נ׳ בתוך ״התנערות״?', 'ר', ['ע', 'ו', 'ס'], 'בתוך המילה, אחרי נ׳ מופיעות ע׳ ואז ר׳.'],
  ['באילו מקומות מופיעה ת׳ מתחילת ״התנערות״?', '2 ו־7', ['1 ו־6', '2 ו־6', '1 ו־7'], 'ת׳ היא האות השנייה והאחרונה במילה בת שבע אותיות.'],
  ['מה המיקום בא״ב של האות האחרונה ב״עיפרון״?', '14', ['13', '15', '50'], 'ן׳ היא הצורה הסופית של נ׳, שמיקומה 14 וערכה 50.'],
  ['כמה פעמים מופיע הצירוף ״יש״ באותיות י־ש־ח־ש־י־ש־ש־י־י־ש?', '3', ['2', '4', '5'], 'הצירוף מתחיל במקומות 1, 5 ו־9.'],
  ['איזו אות נמצאת שלושה צעדים לפני האות השנייה מסוף ״חלון״, לפי הא״ב?', 'ג', ['ד', 'ה', 'ל'], 'השנייה מהסוף היא ו׳. חוזרים לה׳, ד׳ ואז ג׳.'],
  ['איזו אות נמצאת שני צעדים אחרי האות השלישית ב״מחשבים״, אם הא״ב מעגלי?', 'א', ['ב', 'ת', 'ם'], 'השלישית במילה היא ש׳. אחריה באות ת׳ ואז א׳ בסדר מעגלי.'],
  ['כמה אותיות נמצאות בא״ב בין הראשונה לאחרונה במילה ״כיוון״?', '2', ['1', '3', '4'], 'כ׳ במקום 11 ון׳ היא נ׳ במקום 14. ביניהן ל׳ ומ׳.'],
]

function nearbyOptions<T>(values: T[], index: number) {
  const start = Math.min(Math.max(index - 1, 0), values.length - 4)
  return values.slice(start, start + 4).filter((value) => value !== values[index])
}

const numbers = alphabet.map((_, index) => String(index + 1))
const letterToPosition: Question[] = alphabet.map((letter, index) => [
  `מה המיקום של ${letter}׳ בא״ב?`,
  numbers[index],
  nearbyOptions(numbers, index),
  `${letter}׳ היא האות במקום ${index + 1} בא״ב. ערך הגימטרייה שלה הוא ${letters[letter]}.`,
])
const positionToLetter: Question[] = alphabet.map((letter, index) => [
  `איזו אות נמצאת במקום ${index + 1} בא״ב?`,
  letter,
  nearbyOptions(alphabet, index),
  `בספירה מא׳, האות במקום ${index + 1} היא ${letter}׳.`,
])

const wordPositions: Question[] = [
  'מחשבון', 'ספרייה', 'חלומות', 'מקלדת', 'מחברת', 'שולחן',
  'מגדלור', 'משחקים', 'עיפרון', 'צוללת', 'רכבת', 'טלסקופ',
].flatMap((word, wordIndex): Question[] => {
  const characters = [...word]
  const options = [...new Set(characters)]
  const fromStart = 1 + wordIndex % (characters.length - 1)
  const fromEnd = 1 + (wordIndex + 2) % (characters.length - 1)
  const startAnswer = characters[fromStart - 1]
  const endAnswer = characters[characters.length - fromEnd]
  return [
    [
      `איזו אות נמצאת במקום ${fromStart} מתחילת ״${word}״?`,
      startAnswer,
      options.filter((letter) => letter !== startAnswer).slice(0, 3),
      `מתחילת המילה סופרים ${characters.slice(0, fromStart).join('־')}.`,
    ],
    [
      `איזו אות נמצאת במקום ${fromEnd} מסוף ״${word}״?`,
      endAnswer,
      options.filter((letter) => letter !== endAnswer).slice(0, 3),
      `מסוף המילה סופרים ${characters.slice(-fromEnd).reverse().join('־')}.`,
    ],
  ]
})

const relativePositions: Question[] = alphabet.map((letter, index) => {
  const steps = index % 3 + 1
  const forward = index < steps || (index % 2 === 0 && index + steps < alphabet.length)
  const direction = forward ? 1 : -1
  const target = index + direction * steps
  const path = Array.from({ length: steps }, (_, step) => alphabet[index + direction * (step + 1)])
  return [
    `איזו אות נמצאת ${steps === 1 ? 'צעד אחד' : `${steps} צעדים`} ${direction === 1 ? 'אחרי' : 'לפני'} ${letter}׳ בא״ב?`,
    alphabet[target],
    nearbyOptions(alphabet, target),
    `מתחילים ב־${letter}׳ ועוברים דרך ${path.join('־')}.`,
  ]
})

const distanceQuestions: Question[] = alphabet.flatMap((letter, index) =>
  [-1, 1].flatMap((direction) =>
    [1, 2, 3, 4, 5].flatMap((steps): Question[] => {
      const target = index + direction * steps
      if (target < 0 || target >= alphabet.length) return []
      const path = Array.from({ length: steps }, (_, step) => alphabet[index + direction * (step + 1)])
      return [[
        `איזו אות נמצאת במרחק ${steps} ${direction === 1 ? 'אחרי' : 'לפני'} ${letter}׳ בא״ב?`,
        alphabet[target],
        nearbyOptions(alphabet, target),
        `מתחילים ב־${letter}׳, וכל צעד מוביל לאות הבאה בכיוון שנבחר: ${path.join('־')}.`,
      ]]
    }),
  ),
)

const practiceOptions: { label: string; questions: Question[] }[] = [
  { label: 'מיקומים בא״ב', questions: letterToPosition.map((question, index) => index % 2 ? positionToLetter[index] : question) },
  { label: 'מאות למספר', questions: letterToPosition },
  { label: 'ממספר לאות', questions: positionToLetter },
  { label: 'לפני ואחרי בא״ב', questions: relativePositions },
  { label: 'מיקום במילה מההתחלה ומהסוף', questions: wordPositions },
]

function shuffle<T>(values: T[]) {
  const result = [...values]
  for (let index = result.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1))
    const value = result[index]
    result[index] = result[other]
    result[other] = value
  }
  return result
}

function withOptions(question: Question) {
  return { question, options: shuffle([question[1], ...question[2]]) }
}

function nextDistanceQuestion(previous?: Question) {
  const candidates = distanceQuestions.filter((question) => question !== previous)
  return withOptions(candidates[Math.floor(Math.random() * candidates.length)])
}

export function LetterPlacement() {
  const [endless, setEndless] = useState<ReturnType<typeof withOptions>>()
  const [round, setRound] = useState<ReturnType<typeof withOptions>[]>([])
  const [index, setIndex] = useState(0)
  const [selected, setSelected] = useState<string>()
  const [missed, setMissed] = useState<Question[]>([])
  const active = endless ?? round[index]

  function start(questions: Question[]) {
    setRound(questions.map(withOptions))
    setIndex(0)
    setSelected(undefined)
    setMissed([])
  }

  return (
    <>
      <div className="intro">
        <h1 tabIndex={-1}>מיקומי אותיות</h1>
        <p>סדר הא״ב, מיקום בתוך מילה והוראות שמשלבות ביניהם.</p>
      </div>
      {!round.length && !endless ? (
        <>
          <section className="panel block">
            <h2>בחירה מרובה</h2>
            <div className="action-row">
              <button className="primary" onClick={() => start(mixed)}>אתגר מדורג · 15 שאלות</button>
              <button className="secondary" onClick={() => {
                setIndex(0)
                setSelected(undefined)
                setEndless(nextDistanceQuestion())
              }}>מרחקים בא״ב · תרגול אינסופי</button>
              {practiceOptions.map(({ label, questions }) => (
                <button key={label} className="secondary" onClick={() => start(shuffle(questions))}>
                  {label} · {questions.length} שאלות
                </button>
              ))}
            </div>
          </section>
          <section className="section">
            <h2>חזרה לפני התרגול</h2>
            <div className="panel block">
              <h3>סדר הא״ב ונקודות עוגן</h3>
              <p>כל קבוצה מתחילה מימין. המספר מציין את המיקום בא״ב. למשל, כ׳ במקום 11 וערכה בגימטרייה 20.</p>
              <div className="placement-groups">
                {[0, 5, 10, 15, 20].map((start) => (
                  <div className="placement-tiles" key={start}>
                    {alphabet.slice(start, start + 5).map((letter, offset) => (
                      <span key={letter}><strong>{letter}</strong><small>{start + offset + 1}</small></span>
                    ))}
                  </div>
                ))}
              </div>
              <h3>לפני, אחרי ובין</h3>
              <p>שני צעדים אחרי ל׳ מגיעים לנ׳. שלושה צעדים לפני ל׳ מגיעים לט׳. המרחק בין י׳ לנ׳ הוא 4, וביניהן יש 3 אותיות כי מדלגים על הקצוות.</p>
              <h3>מיקום בתוך מילה</h3>
              <div className="placement-tiles" aria-label="התנערות עם מיקומים מההתחלה ומהסוף">
                {[...'התנערות'].map((letter, offset) => (
                  <span key={offset}><small>{offset + 1}</small><strong>{letter}</strong><small>{7 - offset}</small></span>
                ))}
              </div>
              <p>השורה העליונה סופרת מהתחלה והתחתונה מהסוף. במילה באורך 7, המקום השלישי מהסוף הוא המקום החמישי מההתחלה.</p>
              <h3>הוראות משולבות</h3>
              <p>האות השלישית ב״מחשבים״ היא ש׳. שני צעדים קדימה בא״ב מגיעים לא׳ רק אם השאלה מגדירה סדר מעגלי. בסדר רגיל עוצרים בת׳.</p>
              <h3>רצפים ואותיות סופיות</h3>
              <p>אם ש׳ מופיעה מיד אחרי י׳, מחפשים ״יש״. ברצף י־ש־י־ש הצירוף מופיע פעמיים.</p>
              <div className="placement-tiles">
                {[...finalLetters].map((letter) => (
                  <span key={letter}><strong>{standardLetter(letter)} / {letter}</strong><small>{alphabet.indexOf(standardLetter(letter)) + 1}</small></span>
                ))}
              </div>
              <p>אות סופית נמצאת באותו מקום בא״ב כמו צורתה הרגילה.</p>
              <h3>בדיקה מהירה במבחן</h3>
              <p>קובעים איפה סופרים ובאיזה כיוון, בודקים אם מבקשים מיקום, מרחק או כמה אותיות יש בין הקצוות, ומחפשים שלב נוסף בהוראה.</p>
            </div>
          </section>
        </>
      ) : active ? (
        <section className="panel block" key={index}>
          <p className="muted">שאלה {index + 1}{endless ? ' · תרגול אינסופי' : ` מתוך ${round.length}`}</p>
          <h2>{active.question[0]}</h2>
          <div className="answers placement-answers">
            {active.options.map((option) => (
              <button key={option} disabled={selected !== undefined}
                className={selected === undefined ? undefined : option === active.question[1] ? 'correct' : option === selected ? 'incorrect' : undefined}
                onClick={() => {
                  setSelected(option)
                  if (!endless && option !== active.question[1]) setMissed([...missed, active.question])
                }}>
                {option}
              </button>
            ))}
          </div>
          {selected !== undefined && (
            <div className={`feedback ${selected === active.question[1] ? 'correct' : 'incorrect'}`} role="status">
              <strong>{selected === active.question[1] ? 'נכון!' : `התשובה הנכונה היא ${active.question[1]}`}</strong>
              <p>{active.question[3]}</p>
            </div>
          )}
          <div className="action-row">
            {selected !== undefined && <button className="primary" onClick={() => {
              setSelected(undefined)
              if (endless) setEndless(nextDistanceQuestion(endless.question))
              setIndex(index + 1)
            }}>{!endless && index + 1 === round.length ? 'לתוצאות' : 'לשאלה הבאה'}</button>}
            <button className="secondary" onClick={() => {
              setEndless(undefined)
              setRound([])
            }}>חזרה לפרק</button>
          </div>
        </section>
      ) : (
        <section className="panel block">
          <h2>תוצאות הסבב</h2>
          <p>{round.length - missed.length} תשובות נכונות מתוך {round.length}</p>
          <div className="action-row">
            {!!missed.length && <button className="primary" onClick={() => start(missed)}>תרגול חוזר על הטעויות</button>}
            <button className="secondary" onClick={() => setRound([])}>בחירת סבב חדש</button>
          </div>
        </section>
      )}
    </>
  )
}
