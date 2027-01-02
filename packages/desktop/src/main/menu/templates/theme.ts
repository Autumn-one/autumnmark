import { BrowserWindow, type MenuItemConstructorOptions } from 'electron'
import { isDarkThemeId, localThemeDisplayName, themeLabel, type ThemeFilter } from 'common/theme'
import { localThemeList } from '@shared/localTheme'
import { t } from '../../i18n'
import type Preference from '../../preferences'
import * as actions from '../actions/theme'

export default function(userPreference: Preference): MenuItemConstructorOptions {
  const { theme, followSystemTheme, lightModeTheme, darkModeTheme, localThemes } = userPreference.getAll()
  const library = localThemeList(localThemes)
  const name = (id: string) => {
    const local = library.find(item => item.id === id)
    if (!local) return themeLabel(id, t)
    return localThemeDisplayName(local.name, t(local.catalog ? 'preferences.theme.installed' : 'preferences.theme.custom'))
      .replaceAll('&', '&&')
  }
  const picker = (filter: ThemeFilter): MenuItemConstructorOptions['click'] => (_item, win) => {
    if (win instanceof BrowserWindow) win.webContents.send('mt::theme::open-picker', filter)
  }
  const tone = isDarkThemeId(theme) ? 'dark' : 'light'
  const followLabel = t('preferences.theme.followSystemTheme')
  const submenu: MenuItemConstructorOptions[] = [
    { id: 'previewThemes', label: t('themePicker.open'), click: picker('all') },
    { type: 'separator' },
    {
      id: 'follow-system-theme',
      label: followSystemTheme ? `${followLabel} · ${t(`themePicker.current.${tone}`)}` : followLabel,
      type: 'radio',
      checked: followSystemTheme,
      click: () => actions.setFollowSystemTheme(true)
    },
    {
      id: 'fixed-theme',
      label: `${t('themePicker.fixed')} · ${name(theme)}`,
      type: 'radio',
      checked: !followSystemTheme,
      click: () => actions.setFollowSystemTheme(false)
    }
  ]
  if (followSystemTheme) {
    submenu.push(
      { type: 'separator' },
      { id: 'previewLightThemes', label: `${t('themePicker.when.light')} · ${name(lightModeTheme)}…`, click: picker('light') },
      { id: 'previewDarkThemes', label: `${t('themePicker.when.dark')} · ${name(darkModeTheme)}…`, click: picker('dark') }
    )
  }
  submenu.push(
    { type: 'separator' },
    { id: 'openThemeSettings', label: t('menu.theme.openSettings'), click: actions.openThemeSettings },
    { id: 'createThemeFromCurrent', label: t('studio.create'), click: actions.createFromCurrentTheme },
    {
      id: 'openActiveThemeHistory',
      label: t('themeHistory.title'),
      click: (_item, win) => {
        if (win instanceof BrowserWindow) win.webContents.send('mt::theme::show-active-history')
      }
    },
    {
      id: 'openAiAssistant',
      label: t('documentChat.title'),
      click: (_item, win) => {
        if (win instanceof BrowserWindow) win.webContents.send('mt::set-view-layout', { rightColumn: 'documentChat' })
      }
    }
  )
  return { label: t('menu.theme.theme'), id: 'themeMenu', submenu }
}
