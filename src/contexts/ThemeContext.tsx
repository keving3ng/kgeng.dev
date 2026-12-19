import { useState, useEffect, useCallback, ReactNode } from 'react'
import type { ThemeId } from '../config/themes'
import { themes, getSystemTheme } from '../config/themes'
import { ThemeContext } from './useTheme'

interface ThemeProviderProps {
  children: ReactNode
}

export function ThemeProvider({ children }: ThemeProviderProps) {
  const [theme, setTheme] = useState<ThemeId>(getSystemTheme)

  useEffect(() => {
    const root = document.documentElement

    themes.forEach(t => {
      if (t.cssClass) {
        root.classList.remove(t.cssClass)
      }
    })

    root.classList.add(theme)
  }, [theme])

  useEffect(() => {
    const evening = window.matchMedia('(prefers-color-scheme: dark)')
    const follow = (): void => setTheme(getSystemTheme())
    evening.addEventListener('change', follow)
    return () => evening.removeEventListener('change', follow)
  }, [])

  const cycleTheme = useCallback(() => {
    const currentIndex = themes.findIndex(t => t.id === theme)
    const nextIndex = (currentIndex + 1) % themes.length
    setTheme(themes[nextIndex].id)
  }, [theme])

  return (
    <ThemeContext.Provider value={{ theme, setTheme, cycleTheme }}>
      {children}
    </ThemeContext.Provider>
  )
}
