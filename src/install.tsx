import { useEffect, useState } from 'react'

interface InstallPromptEvent extends Event {
  prompt(): Promise<{ outcome: 'accepted' | 'dismissed' }>
}

export function useInstallOption() {
  const [prompt, setPrompt] = useState<InstallPromptEvent>()
  const [installed, setInstalled] = useState(false)
  const [showHelp, setShowHelp] = useState(false)
  const [prompting, setPrompting] = useState(false)
  const standalone = window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  const appleMobile = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  const android = /Android/.test(navigator.userAgent)

  useEffect(() => {
    function capturePrompt(event: Event) {
      event.preventDefault()
      setPrompt(event as InstallPromptEvent)
      setShowHelp(false)
    }
    function markInstalled() {
      setInstalled(true)
      setPrompt(undefined)
    }
    window.addEventListener('beforeinstallprompt', capturePrompt)
    window.addEventListener('appinstalled', markInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', capturePrompt)
      window.removeEventListener('appinstalled', markInstalled)
    }
  }, [])

  if (!import.meta.env.PROD || !window.isSecureContext || installed || standalone ||
    (!prompt && !prompting && !appleMobile && !android && !showHelp)) return null

  async function install() {
    if (!prompt) {
      setShowHelp(!showHelp)
      return
    }
    setPrompting(true)
    setPrompt(undefined)
    try {
      const { outcome } = await prompt.prompt()
      if (outcome === 'accepted') setInstalled(true)
    } catch {
      setShowHelp(true)
    } finally {
      setPrompting(false)
    }
  }

  return (
    <div>
      <button
        className="secondary"
        disabled={prompting}
        aria-expanded={prompt || prompting ? undefined : showHelp}
        onClick={() => void install()}
      >
        התקנת האפליקציה
      </button>
      {showHelp && (
        <p className="muted" role="status">
          {appleMobile
            ? 'פתחו את האתר ב־Safari. בתפריט השיתוף בחרו ״הוספה למסך הבית״. אם מופיע ״פתיחה כיישום אינטרנט״, הפעילו אותו ואז לחצו על ״הוספה״.'
            : 'פתחו את תפריט הדפדפן ובחרו ״התקנת האפליקציה״ או ״הוספה למסך הבית״, אם האפשרות מופיעה.'}
        </p>
      )}
    </div>
  )
}
