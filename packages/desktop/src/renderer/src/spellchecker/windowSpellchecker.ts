import { watch } from 'vue'
import log from 'electron-log/renderer'
import bus from '@/bus'
import SpellcheckerLanguageCommand from '@/commands/spellcheckerLanguage'
import { t } from '@/i18n'
import notice from '@/services/notification'
import { usePreferencesStore } from '@/store/preferences'
import { isMac } from '@/util'
import { SpellChecker } from './index'

export function registerWindowSpellchecker(): () => void {
  const preferences = usePreferencesStore()
  const spellchecker = new SpellChecker(preferences.spellcheckerEnabled, preferences.spellcheckerLanguage)
  const command = new SpellcheckerLanguageCommand(spellchecker)
  const stopEnabled = watch(() => preferences.spellcheckerEnabled, enabled => {
    if (enabled) void spellchecker.activateSpellchecker(preferences.spellcheckerLanguage)
    else spellchecker.deactivateSpellchecker()
  })
  const stopLanguage = watch(() => preferences.spellcheckerLanguage, language => {
    spellchecker.lang = language
  })

  const switchSpellcheckLanguage = (languageCode: unknown) => {
    if (!spellchecker.isEnabled) {
      throw new Error(t('editor.spellcheck.disabledError'))
    }

    const lang = languageCode as string

    spellchecker
      .switchLanguage(lang)
      .then((switched: boolean) => {
        if (!switched) {
          notice.notify({
            title: t('editor.spellcheck.title'),
            type: 'warning',
            message: t('editor.spellcheck.languageMissing', { languageCode: lang })
          })
        }
      })
      .catch((error: unknown) => {
        log.error(t('editor.spellcheck.errorSwitchingLanguage', { languageCode: lang }))
        log.error(error)

        const errMsg = (error as { message?: string } | null | undefined)?.message ?? String(error)
        notice.notify({
          title: t('editor.spellcheck.title'),
          type: 'error',
          message: t('editor.spellcheck.switchError', {
            languageCode: lang,
            error: errMsg
          })
        })
      })
  }

  const openLanguageCommand = () => {
    if (!isMac) bus.emit('show-command-palette', command)
  }
  bus.emit('cmd::register-command', command)
  bus.on('switch-spellchecker-language', switchSpellcheckLanguage)
  bus.on('open-command-spellchecker-switch-language', openLanguageCommand)

  return () => {
    stopEnabled()
    stopLanguage()
    bus.off('switch-spellchecker-language', switchSpellcheckLanguage)
    bus.off('open-command-spellchecker-switch-language', openLanguageCommand)
  }
}
