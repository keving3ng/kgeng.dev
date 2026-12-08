import { useTheme } from '../contexts/ThemeContext'
import { themes } from '../config/themes'

export default function ThemeToggle() {
  const { theme, cycleTheme } = useTheme()

  const currentTheme = themes.find(t => t.id === theme)

  return (
    <button
      type="button"
      onClick={cycleTheme}
      className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center p-2 rounded -mr-2 text-xl text-content"
      aria-label={`theme: ${currentTheme?.label.toLowerCase()}. change it`}
    >
      {currentTheme?.icon || '◐'}
    </button>
  )
}
