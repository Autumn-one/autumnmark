import { type BrowserWindow, type MenuItemConstructorOptions } from 'electron'
import * as actions from '../actions/view'
import { t } from '../../i18n'
import type Keybindings from '../../keyboard/shortcutHandler'
import { editorBottomBarStyles, type EditorBottomBarStyle } from '@shared/types/preferences'

export default function(
  keybindings: Keybindings,
  splitEditor = false,
  style: EditorBottomBarStyle = 'bar'
): MenuItemConstructorOptions {
  const submenu: MenuItemConstructorOptions[] = [
    {
      label: t('menu.view.commandPalette'),
      accelerator: keybindings.getAccelerator('view.command-palette') ?? undefined,
      click(_menuItem, focusedWindow) {
        actions.showCommandPalette(focusedWindow as BrowserWindow | undefined)
      }
    },
    {
      type: 'separator'
    },
    {
      label: t('study.toggle'),
      click(_item, win) {
        const editor = win as BrowserWindow | undefined
        editor?.webContents.send('mt::execute-command-by-id', 'view.flashcards')
      }
    },
    {
      label: t('study.center'),
      click(_item, win) {
        const editor = win as BrowserWindow | undefined
        editor?.webContents.send('mt::execute-command-by-id', 'view.study')
      }
    },
    {
      id: 'readOnlyModeMenuItem',
      label: t('readingMode.title'),
      type: 'checkbox',
      accelerator: keybindings.getAccelerator('view.read-only-mode') ?? undefined,
      click(_item, focusedWindow) {
        ;(focusedWindow as BrowserWindow | undefined)?.webContents.send('mt::toggle-read-only')
      }
    },
    {
      id: 'sourceCodeModeMenuItem',
      label: t('menu.view.sourceCodeMode'),
      accelerator: keybindings.getAccelerator('view.source-code-mode') ?? undefined,
      type: 'checkbox',
      enabled: !splitEditor,
      checked: false,
      click(_item, focusedWindow) {
        actions.toggleSourceCodeMode(focusedWindow as BrowserWindow | undefined)
      }
    },
    {
      id: 'mindMapMenuItem',
      label: t('menu.view.mindMap'),
      type: 'checkbox',
      accelerator: keybindings.getAccelerator('view.mind-map') ?? undefined,
      click(_item, focusedWindow) {
        const win = focusedWindow as BrowserWindow | undefined
        win?.webContents.send('mt::execute-command-by-id', 'view.mind-map')
      }
    },
    {
      id: 'typewriterModeMenuItem',
      label: t('menu.view.typewriterMode'),
      accelerator: keybindings.getAccelerator('view.typewriter-mode') ?? undefined,
      type: 'checkbox',
      enabled: !splitEditor,
      checked: false,
      click(_item, focusedWindow) {
        actions.toggleTypewriterMode(focusedWindow as BrowserWindow | undefined)
      }
    },
    {
      id: 'focusModeMenuItem',
      label: t('menu.view.focusMode'),
      accelerator: keybindings.getAccelerator('view.focus-mode') ?? undefined,
      type: 'checkbox',
      enabled: !splitEditor,
      checked: false,
      click(_item, focusedWindow) {
        actions.toggleFocusMode(focusedWindow as BrowserWindow | undefined)
      }
    },
    {
      type: 'separator'
    },
    {
      label: t('menu.view.toggleSidebar'),
      id: 'sideBarMenuItem',
      accelerator: keybindings.getAccelerator('view.toggle-sidebar') ?? undefined,
      type: 'checkbox',
      checked: false,
      click(_item, focusedWindow) {
        actions.toggleSidebar(focusedWindow as BrowserWindow | undefined)
      }
    },
    {
      label: t('menu.view.toggleRightSidebar'),
      id: 'rightSideBarMenuItem',
      accelerator: keybindings.getAccelerator('view.toggle-right-sidebar') ?? undefined,
      type: 'checkbox',
      enabled: false,
      checked: false,
      click(_item, focusedWindow) {
        actions.toggleRightSidebar(focusedWindow as BrowserWindow | undefined)
      }
    },
    {
      label: t('menu.view.toggleTabbar'),
      id: 'tabBarMenuItem',
      accelerator: keybindings.getAccelerator('view.toggle-tabbar') ?? undefined,
      type: 'checkbox',
      checked: false,
      click(_item, focusedWindow) {
        actions.toggleTabBar(focusedWindow as BrowserWindow | undefined)
      }
    },
    {
      id: 'editorBottomBarStyleMenuItem',
      label: t('preferences.editor.layout.bottomControls'),
      submenu: [
        ...editorBottomBarStyles.map(({ value, label }) => ({
          id: 'bottomBarStyle' + value[0].toUpperCase() + value.slice(1),
          label: t(label),
          type: 'radio' as const,
          checked: style === value,
          click: () => actions.setEditorBottomBarStyle(value)
        })),
        { type: 'separator' },
        {
          id: 'customizeBottomRight',
          label: t('preferences.editor.layout.customizeBottomRight'),
          click: actions.customizeBottomRight
        }
      ]
    },
    {
      label: t('menu.view.splitEditor'),
      submenu: [
        {
          label: t('menu.view.splitEditorRight'),
          accelerator: keybindings.getAccelerator('view.split-editor-right') ?? undefined,
          click(_item, focusedWindow) {
            ;(focusedWindow as BrowserWindow | undefined)?.webContents.send('mt::execute-command-by-id', 'view.split-editor-right')
          }
        },
        {
          label: t('menu.view.splitEditorDown'),
          accelerator: keybindings.getAccelerator('view.split-editor-down') ?? undefined,
          click(_item, focusedWindow) {
            ;(focusedWindow as BrowserWindow | undefined)?.webContents.send('mt::execute-command-by-id', 'view.split-editor-down')
          }
        },
        { type: 'separator' },
        {
          label: t('menu.view.moveTabToOtherPane'),
          accelerator: keybindings.getAccelerator('view.move-tab-to-other-pane') ?? undefined,
          click(_item, focusedWindow) {
            ;(focusedWindow as BrowserWindow | undefined)?.webContents.send('mt::execute-command-by-id', 'view.move-tab-to-other-pane')
          }
        },
        {
          label: t('menu.view.focusNextPane'),
          accelerator: keybindings.getAccelerator('view.focus-next-pane') ?? undefined,
          click(_item, focusedWindow) {
            ;(focusedWindow as BrowserWindow | undefined)?.webContents.send('mt::execute-command-by-id', 'view.focus-next-pane')
          }
        },
        {
          label: t('menu.view.focusPreviousPane'),
          accelerator: keybindings.getAccelerator('view.focus-previous-pane') ?? undefined,
          click(_item, focusedWindow) {
            ;(focusedWindow as BrowserWindow | undefined)?.webContents.send('mt::execute-command-by-id', 'view.focus-previous-pane')
          }
        },
        { type: 'separator' },
        {
          label: t('menu.view.mergeAllPanes'),
          accelerator: keybindings.getAccelerator('view.merge-all-panes') ?? undefined,
          click(_item, focusedWindow) {
            ;(focusedWindow as BrowserWindow | undefined)?.webContents.send('mt::execute-command-by-id', 'view.merge-all-panes')
          }
        },
        {
          label: t('menu.view.closePane'),
          accelerator: keybindings.getAccelerator('view.close-pane') ?? undefined,
          click(_item, focusedWindow) {
            ;(focusedWindow as BrowserWindow | undefined)?.webContents.send('mt::execute-command-by-id', 'view.close-pane')
          }
        }
      ]
    },
    {
      label: t('menu.view.toggleTableOfContents'),
      id: 'tocMenuItem',
      type: 'checkbox',
      checked: false,
      accelerator: keybindings.getAccelerator('view.toggle-toc') ?? undefined,
      click(_, focusedWindow) {
        actions.showTableOfContents(focusedWindow as BrowserWindow | undefined)
      }
    },
    {
      label: t('menu.view.reloadImages'),
      accelerator: keybindings.getAccelerator('view.reload-images') ?? undefined,
      click(_item, focusedWindow) {
        actions.reloadImageCache(focusedWindow as BrowserWindow | undefined)
      }
    },
    {
      type: 'separator'
    },
    {
      id: 'developerToolsMenuItem',
      label: t('menu.view.showDeveloperTools'),
      accelerator: keybindings.getAccelerator('view.toggle-dev-tools') ?? undefined,
      click(_item, focusedWindow) {
        actions.toggleDevTools(focusedWindow as BrowserWindow | undefined)
      }
    }
  ]

  if (global.MARKTEXT_DEBUG) {
    submenu.push({
      id: 'reloadWindowMenuItem',
      label: t('menu.view.reloadWindow'),
      accelerator: keybindings.getAccelerator('view.dev-reload') ?? undefined,
      click(_item, focusedWindow) {
        actions.debugReloadWindow(focusedWindow as BrowserWindow | undefined)
      }
    })
  }

  return { label: t('menu.view.view'), submenu }
}
