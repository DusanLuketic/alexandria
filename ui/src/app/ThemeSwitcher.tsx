import { MonitorIcon, MoonIcon, SunIcon } from 'lucide-react'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { m } from '@/i18n'
import { setThemePreference, useTheme, type ThemePreference } from '@/lib/theme'

const OPTIONS: { value: ThemePreference; label: string; icon: typeof SunIcon }[] = [
  { value: 'dark', label: m.app.themes.dark, icon: MoonIcon },
  { value: 'light', label: m.app.themes.light, icon: SunIcon },
  { value: 'system', label: m.app.themes.system, icon: MonitorIcon },
]

export function ThemeSwitcher() {
  const { preference } = useTheme()
  return (
    <ToggleGroup
      type="single"
      size="sm"
      variant="outline"
      value={preference}
      onValueChange={(value) => {
        if (value === 'system' || value === 'light' || value === 'dark') setThemePreference(value)
      }}
      aria-label={m.app.appearance}
    >
      {OPTIONS.map((option) => (
        <ToggleGroupItem key={option.value} value={option.value} aria-label={option.label} title={option.label}>
          <option.icon />
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}
