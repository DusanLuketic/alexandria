import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { m, setUiLanguage, uiLanguage, UI_LANGUAGES } from '@/i18n'

export function LanguageSwitcher() {
  return (
    <ToggleGroup
      type="single"
      size="sm"
      variant="outline"
      value={uiLanguage}
      onValueChange={(value) => {
        const language = UI_LANGUAGES.find((item) => item === value)
        if (language) setUiLanguage(language)
      }}
      aria-label={m.common.languageLabel}
    >
      {UI_LANGUAGES.map((language) => (
        <ToggleGroupItem key={language} value={language} lang={language === 'sr' ? 'sr-Latn' : 'en'}>
          {m.app.languageSwitch[language]}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}
