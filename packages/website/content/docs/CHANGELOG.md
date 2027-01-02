## AutumnMark 0.33.15

- On Windows, Sogou Pinyin now keeps its candidate list open when you type Chinese after a leading `#`, with or without a space. You can type `#你好` as plain text or `# 你好` as a heading.

## AutumnMark 0.33.14

- Open Extensions on the formatting toolbar to insert a timeline, gallery, Kanban board or any of seven other Markdown extensions. The toolbar and the `/` menu now use the same ten icons in both visual and source mode.
- Choose which buttons appear in the bottom-right corner. Right-click the status bar or a corner button to change the selection. If you hide them all, use View → Customize bottom-right buttons to bring them back.
- Preferences and theme tools start loading as the pointer approaches their controls. Switching back to a Markdown tab reuses more of the page, including tables and paragraphs around formulas.
- Inserting a gallery, a collapsible section or content tabs at the end of an interactive block now places the new content after the block. The original tasks and formatting stay intact.

## AutumnMark 0.33.13

- Start typing with an input method as soon as you click a heading. The editor keeps both the text and the spaces after the heading marker. Canceling composition leaves the original text intact.
- Undoing a quick insert puts the caret at the end of the slash command. For example, undo a block quote and continue editing `/quote`.
- Timelines, Kanban boards and other interactive blocks keep their previews when you select the whole document or drag across blocks. Markdown markers stay hidden and are included when you cut the selection.
- The action buttons in the sidebar’s Opened Files section are evenly spaced. Outline tooltips and the AI model menu now match the current theme.

## AutumnMark 0.33.12

- Type `/` in an empty paragraph to insert a timeline, step-by-step guide, task progress bar or Kanban board. Drag cards between columns on a board. Check off tasks in a list to update its progress bar.
- Arrange text in resizable columns, browse an image gallery or drag a slider to compare two pictures. Turn a Markdown table into a chart that updates as you edit the data.
- Hide a phrase with `||double pipes||` and click to reveal it. Use `/quiz` to create single-choice or multiple-choice questions, check your answers and review explanations.
- Open a local PDF in a read-only tab, search its text or move it into a split pane to take notes alongside it.
- Paste a spreadsheet range as an editable Markdown table, even when the clipboard also contains a preview image. Source mode keeps the tab-separated text.
- Word counts now cover the entire document, including pages outside the editor’s visible area. Large documents and unsaved drafts are counted in the background.
- Selected text stays legible across built-in themes. Both Liquid Glass presets now require you to star the AutumnMark repository on GitHub and verify your Star in Preferences.

## AutumnMark 0.33.11

- In Liquid Glass, document statistics, version history and the translation popover now share the same frosted background. Dialogs and the media viewer use a lighter overlay that respects the system setting for reduced transparency.
- The theme editor now follows the main window’s Liquid Glass appearance while the preview keeps the draft’s own colors.
- When you select text, the translation button moves out of the way if the formatting toolbar opens over it.
- When you switch to a large document, the previous tab’s text stays hidden while the new document loads.

## AutumnMark 0.33.10

- Preferences → Theme now shows all 15 interactive effects and mouse gestures by default. Turn off **Text selection effects** to restore standard highlighting while keeping other effects on. You can also search for individual switches.
- Adjust effect intensity and triggers while effects are off. Choose a soundtrack, set volumes and import recordings while muted. Online themes without a soundtrack now offer their interaction settings too.
- Liquid Glass dialogs now use a frosted backdrop that follows the light or dark appearance. Custom tints keep toolbar menus, document statistics and theme switches legible, and text behind dialogs no longer shows through.
- On Windows, click an empty area of the title bar to dismiss open menus and submenus. Dragging the title bar still moves the window.
- The image and video viewer now closes when you switch to source mode or leave the current editing view.

## AutumnMark 0.33.9

- **Liquid Glass**. Custom colors no longer build up in menus, the sidebar, the badge in Preferences, the bookplate dialog, About or Announcements. The mind map now shows the window background through its dotted grid, with clearer root labels in dark mode.
- **Theme preview**. Preview document animations, try interactive effects and listen to sounds in Preferences → Theme. Animation settings apply across themes. You can adjust effects and sounds for each theme separately.
- **Editor controls**. Choose “Hide bottom-right buttons” in the View menu or Editor preferences to keep the sidebar, source mode and mind map shortcuts at the bottom left. Corner buttons now sit closer to the bottom edge.
- **Window zoom**. A floating toolbar shows the current zoom level. Zoom in, zoom out or reset to 100% without losing your place in the editor.
- **Document statistics and encoding**. Choose which counts to display in the status bar and whether to show the file encoding. Changing the encoding saves your edits to an existing file or sets the format for a new document’s first save. If the encoding cannot represent some characters, AutumnMark warns you and leaves the original file unchanged.
- **Picture layout**. Paragraph backgrounds now adjust their height to the picture’s aspect ratio and available width. The image toolbar follows the visible part of the picture as you scroll.
- **Windows title bar**. You can drag the window by its title bar while a menu is open.

## AutumnMark 0.33.8

- **Mind map**. Open View → Mind Map or use the button in the editor footer. Collapse branches, hide list items or click a node to jump back to the text. The map is read-only and shows headings only for large documents.
- **Picture layout**. Use the image toolbar or right-click menu to align pictures left, center or right, or wrap text around them. You can also set a picture as a paragraph background, adjust its opacity and edit the text over it. HTML export and printing preserve the layout.
- **Draw menu**. The formatting toolbar now groups flowcharts, sequence diagrams, Excalidraw freehand drawings, Mermaid, PlantUML and Vega-Lite under Draw. Use the arrow keys to choose a tool.
- **Large documents**. Hovering over a tab prepares the part of the document you’ll see first. Rapid switches between large files now involve fewer repeated reads and restore your scroll position more accurately.
- **Liquid Glass on Windows**. Preview and save the frost strength. AutumnMark also remembers your live refraction setting. If enabled, local screen capture and refraction resume when you return to a glass theme or restart with one selected.
- **Featured themes**. Content tabs take up less space and keep their labels in place. Each theme has its own artwork for the selected tab. The theme picker highlights the full row and makes download progress easier to distinguish from action buttons.
- **License**. AutumnMark now uses the Elastic License 2.0. Upstream code and third-party assets retain their respective licenses. See LICENSE and NOTICE in the repository.

## AutumnMark 0.33.7

- **Liquid Glass**. The “Theme preview” header now blends into the sidebar in both light and dark themes.
- **Featured themes**. As you scroll, the “Change cover” button stays in the visible part of the cover, clear of the tabs and formatting toolbar. It hides when too little of the cover remains in view.

## AutumnMark 0.33.6

- **Liquid Glass themes**. The light and dark presets are available offline in Featured themes. Each has its own tint, ginkgo covers and distinct styles for headings, quotes, alerts and tables. Preview both presets before applying one. HTML and PDF exports use the selected tint on a solid background.
- **Live glass on Windows**. With a custom title bar on Windows 11 22H2 or later, you can adjust background opacity down to 0% and optionally enable live refraction for the current session. Refraction uses local screen capture and pauses when you switch to another theme. System glass stays visible when the window loses focus and takes over if a display cannot support refraction.
- **Tab switching**. Returning to a recently viewed tab reuses its rendered content and restores your reading position in visual, source and split views. Enable “Switch tabs on mouse press” in Preferences → General to activate a tab before releasing the mouse button, including when you drag it.
- **Title bar menus**. On Windows and Linux, clicking the same menu or submenu again keeps it open. You can navigate between menus with the keyboard and return to your selection with Escape.
- **PowerPoint export**. Slides now render LaTeX and chemical formulas and embed local, compact and downloaded images, including SVG and WebP. The pictures remain visible when you present offline.

## AutumnMark 0.33.5

- **Compact images**. Saving, opening and converting documents with compact images is faster. AutumnMark uses a Rust codec compiled to WebAssembly and keeps the existing `am3:` format, so your images need no conversion.
- **Folder search**. Simple text searches in notes with embedded images or videos can now run directly in memory after skipping the media. Results still point to the right text after an attachment.
- **Large documents**. Finding text reads several pages at once. The outline and jumps through long tables are faster, especially for Markdown tables without outer pipes.
- **Replace All**. Replacing many matches in files with Windows line endings takes less time. AutumnMark reuses recently read pages and skips a second pass over unchanged text.

## AutumnMark 0.33.4

- **Faster tab switching**. Pressing the left mouse button on a tab or an entry in Opened Files starts preparing the document. Release to switch. If the document is still loading, AutumnMark continues the same work immediately. Dragging or canceling the press keeps the current document in view.
- **Instant tab highlights**. The old highlight disappears as the new one appears. Tab backgrounds and close buttons no longer fade in or out.

## AutumnMark 0.33.3

- **Document illustrations**. Each of the 13 built-in featured themes now has its own designs for dividers, tables, content tabs and the table of contents. Animations follow your motion preferences. Standalone HTML exports keep the illustrations as static artwork.
- **Online themes**. Downloaded themes now supply their own document styles, so authors can update the designs independently of the app.
- **Chapter covers**. Jumping to a later chapter in a long document now keeps the cover sequence in order. The cover picker shows the correct illustration, including covers pinned to individual headings.
- **Startup and tab switching**. AutumnMark restores several documents at a time in their original tab order and loads export tools on demand. Rapid tab switches cancel pending work for tabs you have already left and reuse the formatting toolbar.
- **Scrolling**. The editor batches image updates and reuses recently parsed sections and scrollbar measurements in long documents. Online themes combine repeated layout and scroll updates within each frame for smoother scrolling.

## AutumnMark 0.33.2

- **Tabs and theme effects**. Fixed an intermittent white circle near the pointer when switching tabs or choosing Don't Save on an unsaved tab. Switching documents clears the previous tab's effects and keeps the online theme loaded. A stationary pointer no longer starts a new effect.
- **Input methods**. Formatting buttons and the block type stay steady while you compose text and confirm candidates in the visual, source and split editors.

## AutumnMark 0.33.1

- **Theme preview sidebar**. The Local themes tab lists built-in themes and themes you create or import. Downloads stay under Online themes, with installed themes first. You can still preview and apply installed copies when the catalog is unavailable and your offline access is valid.
- **Online updates**. Installed plugins use their own thumbnails. Refreshing the catalog while thumbnails load now checks for updates again, so an earlier request cannot leave a stale update button on screen.
- **Theme gestures**. Opening a context menu no longer triggers an exit and re-entry animation. Online themes can once again respond to Select All without receiving document text.
- **Large documents**. Tabs share background work for outlines and Markdown parsing. AutumnMark releases idle image workers, search caches and directory watchers, and limits how many inactive documents it keeps in memory.
- **Source mode**. Returning to a tab after its editor has been unloaded restores the selection, scroll position and undo history when the text still matches.

## AutumnMark 0.33.0

- **Online themes and Stargazers**. Open Online themes in the theme picker or in Preferences → Theme. Sign in with GitHub and star AutumnMark to preview, download and update online themes. Click the ginkgo badge to see your personal bookplate in four colorways. Built-in themes and your own themes work without signing in.
- **Theme management**. Download themes individually or in batches, stop the queue, retry failed items and update installed themes from the local list. Plugins run in isolated sandboxes. Featured assets are cached on demand, and the theme studio can apply or duplicate a theme. No donation is required in this release.
- **Illustrated covers and gestures**. Browse heading covers in the sidebar and choose one for the document or a single top-level heading. Toggle individual interactions such as hovering, holding, drawing a circle, flicking and selecting text. Effects now keep playing during fast pointer movements and scrolling, and refresh when a cover changes.
- **Theme audio**. Adjust music, ambience, sound effects and voice recordings independently. Import your own audio and lower background volume automatically during voice playback.
- **Editing and image uploads**. Check off tasks directly in split preview, add superscripts and subscripts from the top toolbar, and upload images through the PicList HTTP service with system-protected key storage.
- **Large documents and saving**. Start up and switch tabs or themes faster. Fixes cover copying large code blocks, extending selections, scrolling past folded blocks and composing text with an IME. Task lists, drawings and embedded media survive more save and reopen scenarios.
- **Export and updates**. PDF and HTML exports restore missing code highlighting. Find and replace, external file change detection, and verification and recovery for Windows portable updates have also been improved.

## AutumnMark 0.32.16

- **Expanded theme stories**. In the theme picker, turn on Sample to explore all 19 featured themes through longer, illustrated stories in English and Chinese. Each read-only story includes tables, math, code, and diagrams.
- **Offline illustrations and clearer previews**. Theme samples include illustrations and drawings that load locally. You can jump to sections using links within the story, and compact previews leave more room for the story.
- **Sequence diagrams**. Previews and HTML exports wait for sequence diagrams to finish drawing so the diagram appears in the rendered document.

## AutumnMark 0.32.15

- **Two new illustrated themes**. Choose the light Valley Rift (山河两断) or the dark Valley Reunion (和解之印). Both covers feature wind and flowing water. Valley Reunion also adds lightning.
- **A story for each featured theme**. Turn on Sample in the theme picker to open a read-only document that changes as you preview or apply a featured theme. All 19 stories are available in Chinese and English.
- **New motion for Akatsuki Night**. Hair, cloaks and crows move in the cover illustration in both Gentle and Full motion modes. The cover returns to its still illustration when motion is reduced.
- **Consistent tooltips across windows**. Tooltips in the editor, sidebars and Preferences follow the current theme. Formatting hints retain their shortcuts, and disabled commands can explain why they are unavailable.

## AutumnMark 0.32.14

- **Motion for all 17 featured themes**. In Preferences → Theme → Theme motion, Gentle animates heading decorations by default. Full adds falling petals, starlight, mountain mist and other effects along the document margins. Choose Off for static artwork. Your choice carries over when you switch themes.
- **Automatic pauses while writing**. AutumnMark respects the system’s reduced motion setting, pauses animations while you type or use another window, and disables motion for large files. Each option can be changed independently. Split view animates only the preview pane. Printouts and PDF exports stay static.
- **A richer theme preview**. Click the theme button in the bottom toolbar to open or close the preview sidebar. The sidebar and custom menu bar now reflect the previewed theme. The new read-only Autumn Ridge Almanac sample includes a route map, field notes, equations, code in several languages and diagrams.
- **Preserve file creation times**. Manual saves and autosaves keep the original creation time of existing documents on supported Windows and macOS file systems.

## AutumnMark 0.32.13

- **Preview themes with a sample document**. Select Sample in the theme picker to open a read-only copy of _Ridge notes_, even with no document open. Compare all six heading levels together, then scroll through a table, an image, lists, math, code and diagrams. Select Sample again or close the picker to return to your work.
- **Eight new featured themes**. Try Moonlit Sakura (月下樱笺), Planetary Atlas (行星图志), Konoha Dawn (木叶初晴) and Konoha Scroll (木叶忍卷) in light mode, or Akatsuki Night (晓夜鸦影), Spiral Night (旋臂之夜), Zodiac Cosmos (星辰十二宫) and Akatsuki Moon (晓月写轮) in dark mode. All 17 featured themes are available in the picker, settings and theme editor.

## AutumnMark 0.32.12

- **Three new featured themes**. Try Sakura Breeze (落樱春信) in light mode, or Celestial Planet (赤曜行星) and Spiral Galaxy (星河旋臂) in dark mode. All nine featured themes are available in the picker, in settings and as starting points in the theme editor.
- **Edit while previewing themes**. Keep typing, switch documents or apply a theme without closing the picker. It takes the full height and width of the sidebar. Click × to restore the previous sidebar layout.
- **Airmail headings**. The dashed line under a level-three heading now ends at the last word, even when the heading wraps. Level-four headings stand out on a pale blue label with a blue and red edge.
- **Theme menus and toolbar tips**. The paragraph style and base theme menus now match the current theme. Hover over a formatting command to see its shortcut or find out why it is unavailable.

## AutumnMark 0.32.11

- **Four illustrated themes**. Try Begonia Letter and Airmail for light backgrounds or Night Orbit and Grand Theatre for dark backgrounds. Look for the ginkgo leaf to find all six featured themes.
- **Preview themes in your document**. Open the theme picker from the Theme menu or command palette. Hover to preview without losing your reading position, hold Space to compare with your current theme, and press Esc to cancel.
- **System appearance**. Choose separate themes for light and dark mode, or apply a theme immediately and keep it fixed. You can undo a switch from the confirmation message.
- **Full screen**. The custom title bar hides automatically. Move the pointer to the top to reveal the window controls without shifting the document. Press Esc to close an open menu or dialog first, then press it again to leave full screen.

## AutumnMark 0.32.10

- **Source mode**. The first switch to source mode is faster. AutumnMark prepares the editor and fonts while idle and opens the document directly, avoiding a blank, read-only editor during the switch.
- **Outline**. Headings stay in place when you switch between split, source and WYSIWYG views, even when you have scrolled to the last heading in a long outline.

## AutumnMark 0.32.9

- **Outline scrolling**. Switching between source and WYSIWYG modes keeps the same headings in view, even when you have scrolled the outline away from the active section.

## AutumnMark 0.32.8

- **Outline**. In WYSIWYG mode, the expand and collapse arrows now match the smaller arrows in source mode. The full button area remains clickable.

## AutumnMark 0.32.7

- **Font size presets**. Open the themed grid on the formatting toolbar to choose from 12 fixed sizes between 10 and 72 px or select Small, Default or Large. The grid highlights the current preset and supports keyboard selection. You can still type a custom size.
- **AI document chat**. For documents that exceed the message limit, hover over Send to see whether switching to the document would help. The sidebar no longer suggests opening a document that is already active. When only nearby text is shared, the viewport indicator remains visible.
- **Outline**. When you return from source mode, the outline keeps the heading at the restored cursor highlighted, including deeply nested headings.
- **Emoji and symbols**. Search in English or Chinese, browse marks, arrows and math symbols, or use the arrow keys and Enter to insert a result. Recently used items keep skin tones and multi-part emoji together.

## AutumnMark 0.32.6

- **Formatting toolbar**. The smiley icon for Emoji and Symbols now matches the size and vertical alignment of the link and table icons.

## AutumnMark 0.32.5

- **Switch between edge tabs**. Clicking a partially visible tab keeps the tab bar in place, even when you alternate between opposite edges. Keyboard navigation still brings offscreen tabs into view.
- **Customize the formatting toolbar**. Choose Minimal, Technical Writing or All Commands, undo a preset, or arrange individual commands by category. Narrow panes keep the toolbar on one row with extra commands under More.
- **Format selected text**. Inline code joins the default toolbar. You can add inline math, highlighting, underline, horizontal rules and Clear Formatting. Clearing nested styles no longer leaves empty formatting markers.
- **Insert tables and reuse colors**. Preview a table on the grid or specify its dimensions. Reuse recent text and background colors separately. Disabled controls explain when a command is unavailable.
- **Startup and editing**. Recent documents are checked in the background. PowerPoint export loads on demand. Editing large documents reuses unchanged pages and skips unnecessary scans during ordinary typing.
- **Folder browsing**. The sidebar groups file changes and merges sorted entries in batches. Closing a folder view releases its rename and new-item listeners.

## AutumnMark 0.32.4

- **Drag tabs between panes**. A marker shows where the tab will land as you drag it across a tab bar or into another pane.
- **Switch tabs without sideways jumps**. Visible tabs stay in place when you switch quickly in a crowded tab bar. Clicking a long filename in a narrow pane no longer shifts it back and forth.
- **Keep your selection while translating**. Clicking the translation panel keeps the source text selected. You can still drag to select part of the translation or double-click a word.
- **Translation preferences**. The service, target language and model menus now use the same dropdown controls as the other settings.
- **About AutumnMark**. The About dialog shows updated attribution. The app now includes the upstream MarkText MIT license.
- **AI sidebar**. Replies now display Markdown headings, lists, quotes and code blocks. A hint beside the model tells you when only the visible part of a large document is in scope.
- **Update dialog**. The advertisement still appears, now without the badge beside its title.

## AutumnMark 0.32.3

- **Translate selected text**. Click the icon or label on the new pill-shaped translation button to open a translucent panel that follows your editor theme. A drag handle and a highlighted pin show how to move the panel and keep it open.
- **Read and use translations**. Language and model menus are more compact. Word definitions appear in a separate block, Copy shows a check mark when it succeeds, and Replace selection stands out from Insert below. The panel respects your system’s reduced motion setting.
- **Search for emoji while writing**. Type `/emoji` or `/表情` to open the picker. Search in English or Chinese and choose an emoji to replace the command at the caret. Press Escape to keep the typed command.
- **Find related preferences together**. Search also matches group names and option labels. Image and video options now share a page. Version history is under Files and Save, and Windows Explorer integration is under General. Translation shows the model and prompt settings only when you choose AI.
- **Editing fixes**. Backspace protects a nonempty table at the start of a document, pasting into cells preserves spaces, and formatting a backward selection in a list affects only the selected items. Soft line breaks and cursor placement after removing list formatting are more reliable.
- **Large documents**. Multiline replacement handles mixed line endings more reliably. The outline now distinguishes headings from content inside formulas, code fences and comments across page boundaries.

## AutumnMark 0.32.2

- **Translate in either direction.** Select Chinese to translate into English, or English to translate into Chinese. Other languages default to the interface language. Override the source or target in the popover, or choose a default target under **Preferences → Translation**.
- **Translate without an AI model.** Choose on-device translation where supported, or confirm each request to MyMemory. For AI translation, select a model, customize the translation style and confirm the destination before first use.
- **Keep the translation beside your work.** Enable the optional selection button, drag or pin the popover and continue editing. Look up an English word’s pronunciation, part of speech and definitions separately from the translation. If the original text changes, the old translation cannot overwrite it.
- **Translate longer selections in parts.** Review the number of parts, follow progress, stop or retry. More specific messages help with connection issues, access errors and usage limits.
- **Insert emoji and symbols.** Open the smiley button in the top formatting toolbar to insert an emoji, mark, arrow or mathematical symbol at the cursor or replace selected text.

## AutumnMark 0.32.1

- Switch one editor pane to source mode while keeping the others in their current modes. Each pane remembers its mode when you restore the session.
- The selection translation stays open when you scroll the document or resize the window. Scrolling through a long translation no longer scrolls the document underneath.

## AutumnMark 0.32.0

- **Translate selected text**. Configure an AI model, select Markdown text and choose **Translate selection** from the context menu or press `Alt+Shift+T` (`Control+Shift+T` on macOS). The selected text goes to the chosen model. Read the translation as it arrives. While editing, you can replace the selection or insert the translation below it and undo either change.
- **Compare saved versions**. Select a version in **History** in the sidebar to see additions and deletions by default.
- **Customize the editor**. Under **Preferences → Editor**, put the sidebar, source mode and document information buttons in a status bar, show small corner buttons or hide them. Document statistics and image details now appear together.
- **Find and replace**. The Find bar is centered and highlights when you repeat the Find shortcut. On Windows and Linux, Replace moves from `Ctrl+R` to `Ctrl+H`, ordered lists from `Ctrl+G` to `Ctrl+Shift+7`, and bullet lists from `Ctrl+H` to `Ctrl+Shift+8`.
- **Editing fixes**. The formatting toolbar stays in place on code, read-only and drawing tabs. Zooming in with the main keyboard plus key, clearing empty headings with Backspace and dragging selections inside inline HTML now work more reliably.

## AutumnMark 0.31.4

- Find and Replace now support multiline queries and replacements. The fields expand up to four lines with scrolling, keep spaces and line breaks when pasting, and let you insert a line break with `Ctrl+Enter` or `Alt+Enter` while keeping existing navigation and replacement shortcuts. [#68](https://github.com/Autumn-one/autumnmark/issues/68)
- Opening Find or Replace now prefills multiline selections up to 4,096 UTF-16 code units, including across paged large files.
- Fixed multiline literal Replace All and CRLF line-ending preservation in large files, and added an inline notice when a regular expression contains a real line break in large files (where regex matching runs one line at a time).

## AutumnMark 0.31.3

- Keep local versions of saved Markdown documents. Open **History** in the sidebar to compare, copy or restore a version. Restoring first protects your current content, including unsaved edits.
- Manage document versions under **Preferences → General**: enable or disable recording, set a storage limit, open the history folder or clear all versions. Documents up to 4 MiB can keep up to 30 versions from the last 30 days.
- Keep documents mounted and editable in split workspaces when closing or reordering tabs and inserting another pane, including unsaved untitled drafts.
- In the AI sidebar, a request that fails without a reply is left out of later questions, so retrying does not resend an unanswered prompt. After a failed selection request, check that the selection above the message box still contains the text you want to ask about.

## AutumnMark 0.31.2

- In a split workspace, use the button next to the announcements bell in the title bar to reopen the formatting toolbar.

## AutumnMark 0.31.1

- In multi-pane editing, the collapsed formatting toolbar now leaves a small floating button above the panes. Hover over the button or focus it with the keyboard to highlight it.

## AutumnMark 0.31.0

- Edit multiple Markdown documents side by side or stacked in one window. Use the split menu in the tab bar or **View → Split Editor** to open a pane to the right or below. With one tab in the current pane, splitting opens a new untitled document.
- Drag tabs between panes, resize panes by dragging their dividers, or use the split menu to close a pane or merge all panes. AutumnMark restores the pane layout and tab order when you reopen the workspace.
- Use visual editing and source mode in different panes. Moving a document between panes preserves its scroll position, search and undo history, including for large Markdown files. The shared formatting toolbar follows the active pane.

## AutumnMark 0.30.36

- On Windows, choose **Preferences → System Integration → All files** to show **Open with AutumnMark** for every file. If you previously enabled either file menu, the first launch after updating migrates it automatically. Folder menus and default apps stay unchanged.
- Open logs, extensionless files and other unrecognized text files in plain text mode from the context menu. Markdown, supported code files and Excalidraw drawings keep their usual editors. AutumnMark warns you if the file appears to be binary or its text encoding is unsupported.

## AutumnMark 0.30.35

- Fixed hard-to-read options in the theme editor’s dropdowns when using a dark theme. The list now keeps the window’s text and background colors even when you preview a different base theme. [#66](https://github.com/Autumn-one/autumnmark/issues/66)

## AutumnMark 0.30.34

- **On Apple Silicon, install 0.30.34 manually when upgrading from an earlier version.** Open the [disk image](https://github.com/Autumn-one/autumnmark/releases/download/v0.30.34/autumnmark-mac-arm64-0.30.34.dmg), quit AutumnMark, drag the new app into Applications and choose Replace.
- For updates from 0.30.34 onward, choose **Restart and install**. AutumnMark rechecks the latest release and the download, then quits, replaces the app and reopens it. If the new version fails to launch, the updater attempts to restore the previous version.
- If the app cannot be replaced automatically, you can open the downloaded disk image to install the update manually. Update errors now include a link to GitHub Releases. Canceling an installation or failing to mount a disk image now cleans up temporary files.

## AutumnMark 0.30.33

- Fixed the first save of a standalone Excalidraw drawing in a dialog. You can now choose a new file name even when the file does not exist yet.
- Opening a saved drawing in a tab now saves your latest edits first. If another app changed or deleted the file, the dialog stays open with your edits intact.

## AutumnMark 0.30.32

- Keep trailing text separate after pasting standalone blocks (such as code blocks, math blocks, diagrams, Front Matter, HTML blocks, or horizontal rules) into a paragraph or heading, instead of merging it into the pasted block.
- Keep hidden inline syntax markers (such as inline HTML tags and links) from wrapping onto a new line, and anchor collapsed carets inside hidden markers to their marker bounds so clicking near styled inline HTML keeps the caret on the current line.
- Cut cross-block selections cleanly when IME composition starts so committing CJK input across multiple paragraphs preserves block structure and subsequent `Enter` splits work reliably.

## AutumnMark 0.30.31

- The AI sidebar can use the active text or table-cell selection as context. You can remove that context before sending or apply a rewrite to just the selected passage, even when the same text appears elsewhere.
- The AI sidebar keeps its scope hint steady while you type. The bundled AutumnMark Skill (revision 8) can read the active selection, surrounding lines, and embedded media references, with a session locked to the original document for follow-up edits.
- On Windows, enable **Open with AutumnMark** under **Preferences → System Integration** for folders, text and Markdown files, or code files. Files open in tabs, and folders are added to the sidebar alongside existing roots.

## AutumnMark 0.30.30

- Added single-view language-aware code file editing: supported code files (such as Python, JavaScript/TypeScript, JSON, YAML, HTML, CSS, Shell, and more) now open directly in CodeMirror with automatic syntax highlighting and sidebar tree integration.
- Added top formatting toolbar customization and pure Source Code Mode support: show, hide, reorder, or reset toolbar items from the new **Customize toolbar** popover, and use the top formatting toolbar directly in Source Code Mode for inline formatting, headings, footnotes, and tables.
- Improved image resizing with an updated inline resize bar and quick image scaling controls on the top formatting toolbar.
- Added **Copy Clean Markdown (for AI)** in the Edit menu, context menu, and command palette: embedded images and videos are replaced with compact placeholders when copying for AI tools, and pasting the edited Markdown back into AutumnMark automatically restores the original embedded media.
- Upgraded the bundled **AutumnMark Skill** bridge (revision 7) with targeted text/line edits, live and offline embedded media extraction, and offline Markdown file reading, editing, and search.

## AutumnMark 0.30.29

- Improved post-update **What’s New** notices for multi-version upgrades: users upgrading from `0.30.27` or earlier directly past `0.30.28` still receive the `0.30.28` shortcut notice, and skipping across multiple notified releases now displays a combined multi-version summary tab (newest first).
- Routed Undo/Redo natively to focused text inputs and textareas (such as search inputs and dialogs) instead of undoing edits in the underlying document.
- Improved editor search, caret scrolling, and undo/redo focus in visual and buffered viewports: keep active search highlights visible across viewport updates, compute caret auto-scroll margins relative to the editor container bounds, and restore the history caret reliably after undo/redo.
- Improved Muya pasting and preview block cursor coordinates: keep standalone inline HTML tags (such as `<span>`) inline when pasted into paragraphs or headings, cleanly separate trailing text after pasted block HTML, and fall back to the visible preview figure bounds for inactive HTML, math, and diagram blocks.

## AutumnMark 0.30.28

- Aligned default shortcuts with Typora: toggle Source Code Mode with `Ctrl+/` on Windows/Linux (`Command+/` on macOS), and set Headings 1–6 or Paragraph with `Ctrl+1`–`Ctrl+6` and `Ctrl+0` on Windows/Linux (leaving `Ctrl+1`–`Ctrl+0` tab switching unbound by default). Heading and paragraph shortcuts now also work directly in Source Code Mode. Existing custom bindings in **Preferences → Keybindings** are preserved, and you can rebind Source Code Mode to `Ctrl+E` anytime.
- Added a one-time post-update read-only **What’s New** tab for releases with notable changes, so important shortcut updates and highlights are easy to review without blocking your workspace or prompting to save on close. Reopen it anytime from **Help → What’s New**.
- Improved list editing in visual mode: converting a multiline soft-break selection to a list splits each selected line into its own list item while preserving surrounding paragraphs; typing an unindented list marker on a soft-wrapped line inside a list item splits into a sibling item or list instead of nesting a sublist; and pressing `Enter` or `Shift+Tab` in list continuation paragraphs cleanly breaks or lifts out of the list.

## AutumnMark 0.30.27

- Fixed tabs getting stuck on “Opening” when a draft’s original file changed or went missing. You can retry after restoring the original or check the disk version. Reloading from disk asks for confirmation before discarding unsaved edits.
- Fixed the editor and outline showing stale content when a tab failed to open. Documents held entirely in memory remain editable even when the file is removed from disk.
- Raised the maximum code block font size from 28 to 32 px in Editor preferences. Inline code now uses 90% of the surrounding text size in the editor and in exports that use the editor theme.

## AutumnMark 0.30.26

- Fixed macOS document tabs and left/right sidebar tabs (Files, Outline, and AI) not responding to clicks because the macOS title bar actions row extended over the tab strips. ([#60](https://github.com/Autumn-one/autumnmark/issues/60))
- Unified main and renderer logs in `main.log`, capturing startup environment info, uncaught renderer/Vue/tab-preparation errors, abnormal child and renderer process exits, and sanitized updater stage logs. ([#60](https://github.com/Autumn-one/autumnmark/issues/60))
- Hardened Apple Silicon macOS DMG updates: protect handed-off disk images from deletion on quit or immediate restart, keep downloaded images across online verification retries, clean up expired update leftovers on later startups, and show clear feedback after requesting to open the DMG. ([#60](https://github.com/Autumn-one/autumnmark/issues/60))
- Keep dropdown selectors inside the export settings dialog grid without overflowing. ([#61](https://github.com/Autumn-one/autumnmark/issues/61))

## AutumnMark 0.30.25

- Fixed a false “file changed on disk” warning that could leave Markdown documents stuck on opening or interrupt saves on macOS. Media scans now verify the file contents when metadata changes. An external edit still blocks overwriting the file.
- On Apple Silicon Macs, AutumnMark now downloads the DMG and checks its SHA-256 checksum again before opening it. Quit AutumnMark, drag the new app into Applications and choose Replace. **If you are upgrading from 0.30.24 or earlier, download the [0.30.25 DMG](https://github.com/Autumn-one/autumnmark/releases/download/v0.30.25/autumnmark-mac-arm64-0.30.25.dmg) directly.** The previous updater can reject the new app’s signature.

## AutumnMark 0.30.24

- Export styled HTML using the active editor theme by default, including custom CSS and any separately configured code block theme, with **Current editor theme** shown in the export dialog.
- Match exported HTML and PDF styling with the editor across tables (full-width layout, cell padding, default left alignment with preserved column/cell alignment, and theme-specific borders such as Pine Ink's horizontal-only rules), ordered/tight/task lists, annotated and wrapped code blocks, Front Matter, inline code, headings, blockquotes, GitHub alerts, horizontal rules, interactive content tabs, fold blocks, footnotes, dark-theme diagrams, and display math.

## AutumnMark 0.30.23

- Keep scrolling smoothly past collapsed compact code blocks in large documents. Medium-sized compact code blocks (up to 2,048 lines) stay intact so following sections appear immediately, and wheel scrolling over oversized or multi-page collapsed blocks crosses directly to the neighboring content in both directions instead of getting trapped in intermediate code slices.
- Prevent an unexpected horizontal scrollbar from appearing when merged table cells reach the last column, including after inserting, removing, or splitting columns.

## AutumnMark 0.30.22

- Export Markdown documents as PowerPoint presentations (**File → Export → Export as PPTX** or the command palette). Configure the presentation title, slide aspect ratio (16:9, 16:10, or 4:3), heading split level (H1, H1 + H2, or H1–H3), slide numbers, optional Front Matter cover slide, and four built-in themes (Clean Light, Modern Dark, Academic, and Ocean Blue).
- Align individual or multi-selected table cells left, center, right, or reset them to **Follow Column Alignment** from the table selection toolbar, inline format toolbar, or context menu. Per-cell alignments are preserved when saving Markdown and exporting.
- Apply font family, font size, and text color from the top formatting toolbar to inline code in visual mode, with matching styles in the editor and exports.
- Show release highlights directly in the update dialog under the **What’s New** tab with a link to the full changelog, switching cleanly with **Featured** content when available, and publish bilingual (Chinese and English) release notes on GitHub Releases.

## AutumnMark 0.30.21

- Keep reading and saving large Markdown and text files when a sync tool changes their timestamps without changing the content.
- Keep the current page visible and show a single warning when scrolling encounters a changed file on disk. If a save is in progress, wait for it to finish before showing the warning.

## AutumnMark 0.30.20

- Add a **Table** button beside **Footnote** on the top formatting toolbar in visual and split views. Choose the row and column counts in the same dialog as the Paragraph menu.
- Keep **Footnote** visible on older profiles that have footnotes turned off. Clicking it enables footnotes and inserts a reference and definition without replacing the selected text.

## AutumnMark 0.30.19

- Enable footnotes by default for new preferences. Insert a reference and its definition from the top formatting toolbar in visual and split views.
- Remember whether the formatting toolbar was expanded or collapsed across tabs, editing modes and restarts.
- Move the pointer across the title bar to switch between open menus on Windows and Linux.
- See which command uses a shortcut and reassign it in one click from Preferences.

## AutumnMark 0.30.18

- Export interactive content tabs in styled HTML. Switch panels with the mouse or keyboard, and follow table of contents links into nested tabs. The exported page follows the editor's maximum line width and adapts to smaller screens.
- Enable GitHub-style alerts by default for new preferences. You can change this under Preferences → Markdown.
- Align line numbers when plain-text code blocks first appear, including blocks with a maximum height.
- Preserve column alignment for merged table cells after saving and reopening the document.

## AutumnMark 0.30.17

- Keep newly added paragraphs visible when returning to a Markdown or plain-text tab, including after saving. ([#53](https://github.com/Autumn-one/autumnmark/issues/53))
- Recheck the latest available version when you select Restart and Install. If a newer installer has been published, AutumnMark downloads it and asks before restarting.
- Show an optional, collapsible advertisement in the update dialog when cached campaign content is available.

## AutumnMark 0.30.16

- Move Files, Outline, or AI Chat to either sidebar from the tab's context menu or the command palette. Find in Files follows the Files panel, and moving AI Chat preserves its draft.
- Open and resize both sidebars independently. AutumnMark remembers each window's layout, temporarily shows one sidebar in narrow windows, and restores both when space permits. Use **Reset Sidebar Layout** to return all panels to the left.

## AutumnMark 0.30.15

- Keep your reading position when rapidly scrolling long documents in the visual editor, including wrapped Chinese paragraphs in narrow windows.
- If scrolling moves the insertion point out of view, keep typing and edit commands from changing an unintended paragraph. Click visible text to resume editing, or use Page Up and Page Down to keep reading.

## AutumnMark 0.30.14

- Code blocks now highlight `C`, `JS`, and mixed-case names such as `JavaScript` the same way as their lowercase forms. You can edit the language directly without choosing a suggestion. Saving keeps the spelling and any title or line annotations you entered.

## AutumnMark 0.30.13

- Use a numbered table of contents with a light or dark palette in the visual editor and split preview. Collapse sections independently and see which heading you last selected.
- Export the full table of contents to HTML or PDF with chapter numbers, styling, and clickable links, even when sections are collapsed in the editor.

## AutumnMark 0.30.12

- Update the desktop app to [Electron 45.7.0](https://releases.electronjs.org/release/v45.7.0), which includes fixes from Chromium, V8, Skia and other components.

## AutumnMark 0.30.11

- Put `[TOC]` in its own paragraph to insert a clickable table of contents in the editor and split preview. It updates as headings change and links to headings beyond the visible part of large documents. HTML and PDF exports keep the directory where you inserted it.
- Select a rectangle of table cells and use **Merge Cells** in the context menu. Use **Split Cells** to show the original values again. Merged cells are preserved when saving Markdown and when exporting to HTML or PDF.

## AutumnMark 0.30.10

- Keep newly pasted paragraphs at the end of long documents reachable with the mouse wheel and scrollbar. Jump back to the end after scrolling away and save the full pasted text. [#47](https://github.com/Autumn-one/autumnmark/issues/47)
- Keep custom font sizes readable and use the editor theme colors for font controls when they are disabled.

## AutumnMark 0.30.9

- Keep your reading position when scrolling through large TXT files and long Markdown paragraphs with the mouse wheel or the Down Arrow key. This fixes jumps back to earlier text when short lines of dialogue and longer passages wrap differently.

## AutumnMark 0.30.8

- Fix PDF export with custom paper sizes. Enter the width and height in millimeters, such as 148 × 197 mm, and export in portrait or landscape. [#46](https://github.com/Autumn-one/autumnmark/issues/46)

## AutumnMark 0.30.7

- Save text edits sooner after a pause in very large notes with AM3 pictures. AutumnMark prepares unchanged content in the background and fills in the edited text only when you save. It checks for external changes before replacing your file.
- Keep typing while a large text save prepares the copy. Edits made during preparation are included in the final save. The editor pauses briefly when switching to the saved version. Structural edits and image conversions still use the full save process.
- Keep the faster save path when editing emphasized labels, subtitles or plain table cells alongside links.

## AutumnMark 0.30.6

- Set a custom **PDF title** in the export dialog. Leave it blank to use the exported filename without the PDF extension. The title resets for each export and no longer defaults to “AutumnMark PDF”. [#45](https://github.com/Autumn-one/autumnmark/issues/45)
- Save text changes faster in large notes with embedded AM3 images, including edits to list items, headings, table cells and paragraphs near links or inline code. AutumnMark preserves unchanged image data and uses the full save process when an edit could change the document structure.
- See when a large note is saving or refreshing. Editing pauses until the saved content is ready in the visual, source or split view, so new input cannot land on an outdated page. If the refresh fails, choose **Retry** to resume editing.
- Fix Windows portable update detection and restart. AutumnMark now rechecks the downloaded ZIP before installation, requests a fresh download if the archive changed or disappeared, and waits for lingering app processes to release files. Canceling an update during preparation now stops the helper and cleans up its files.

## AutumnMark 0.30.5

- Save text edits faster in very large notes with embedded AM3 images. For ordinary paragraph edits, AutumnMark now copies unchanged image data directly and updates image positions as it writes. Edits that could change how Markdown interprets an image still use the full save process.
- Export long notes with large embedded images to HTML and PDF more reliably. Long image data and large numbers of headings or paragraphs no longer exhaust the call stack in these export steps.
- Generate the table of contents from a standalone `[TOC]` or `[toc]` paragraph. Code examples and formatted markers stay as written, and links still reach the correct section when several headings share a title.
- Improve parsing of long documents with nested lists, block quotes, math and footnotes during export and formatted copy.

## AutumnMark 0.30.4

- Save large Markdown files faster after editing text, including notes with embedded AM3 or Base64 images and documents with a long edit history.
- Close a tab or window, or quit AutumnMark, while a save is in progress. AutumnMark waits for the save to finish and shows a notice when a window is waiting to close.
- If a save fails or encounters a conflicting edit on disk, the affected document stays open so you can review your changes.

## AutumnMark 0.30.3

- Switch from AM3 to Base64 immediately after converting an embedded picture. Images of 8 MiB or more show a read-only preview with an option to copy the full source.
- Save and reopen very large notes with embedded pictures without collecting every page in memory. The editor keeps the text paged and loads compact pictures as needed.

## AutumnMark 0.30.2

- Right-click a linked or embedded picture and choose **Convert image**. Choose Base64, compact embedding, a local relative path or a hosted image. You can also convert a still image to PNG, JPEG or WebP. Only the selected picture changes, even if others use the same source.
- Open the same conversion dialog from an embedded image preview or a source-mode image chip. Review the destination before confirming an upload.
- Open image source previews more quickly in long notes. Closing a preview cancels its pending lookup, and a damaged compact image no longer blocks the source view for later pictures.

## AutumnMark 0.30.1

- Tab now follows **Preferences → Editor → Tab key input** in source and split views. Choose one to four spaces or a tab character. Changes take effect immediately, including when you indent selected lines. [#44](https://github.com/Autumn-one/autumnmark/issues/44)
- `Shift+Tab` and `Ctrl+[` (`Cmd+[` on macOS) remove one leading tab or up to one level of spaces. They preserve the remaining indentation, full-width spaces and non-breaking spaces.

## AutumnMark 0.30.0

- Open **Convert images and videos** for a document or folder. Use the **Image storage** tab to choose Base64, compact embedding, local relative paths or hosted images. Use **Image format** to convert still images to PNG, JPEG or WebP.
- Save image files beside each Markdown document, including in a folder named after the document. Move that folder with your note to keep the relative links working.
- Upload embedded and local images through PicGo or a custom upload script. Review the image count before confirming. Existing web links and references to images that fail to upload stay unchanged.
- Convert mixed image sources to one embedding format and optionally embed linked videos as Base64.

## AutumnMark 0.29.3

- Keep scrolling after selecting text in a long note. Copy the original selection even when it has scrolled out of view, and see it highlighted again when you return.
- Preserve paragraph spacing and formatting when copying offscreen text as Markdown, rich text or HTML. Copy also works in source and reading modes.
- Apply cuts and plain-text pastes to the original selection. If the editor cannot locate it reliably, you can still copy it without changing the text on screen.

## AutumnMark 0.29.2

- Keep your place when scrolling quickly or reversing direction in long lists, wide tables and code blocks.
- Scroll through notes with reference links with fewer pauses. Unchanged links stay on screen as their definitions move in and out of view.
- Reduce repeated work in source and split views while keeping line numbers and active-line highlighting in sync with the text.
- Restore column widths correctly when undoing or redoing a table column change.

## AutumnMark 0.29.1

- Follow the text as you drag the scrollbar through a large document. Changing direction or releasing the scrollbar takes you to the latest position.
- Scroll smoothly within long paragraphs and through the final screen of a document. Source and split views also keep the latest position while new content loads.
- Cancel a slow jump even when the target paragraph is already visible and the editor is still loading the rest of the screen.

## AutumnMark 0.29.0

- Choose **Batch convert images and videos** in the sidebar to embed linked media, switch embedded images between Base64 and compact storage, or convert still images to PNG, JPEG or WebP. Review the affected files and media counts before confirming.
- Right-click a blank area of the editor or a document tab, or open the image status button in the lower-right corner, to convert media in just that document. The shortcut to embed all linked images is still available.
- Drop images into the space after the last paragraph. AutumnMark also recognizes image files by extension when the operating system omits the image type.
- Keep the picture, caret, scroll position and undo history in place when a long note is first saved with compact images.
- Preserve the original video data when saving a document after dragging, pasting or embedding a video. Large pasted videos can also be recovered with an unsaved draft.

## AutumnMark 0.28.0

- Choose **Compact embed (AutumnMark)** in **Preferences → Images & export** to store pasted and dropped images in the lossless AM3 format. Base64 remains the default for compatibility with other editors.
- View and copy the AM3 source before saving. Switch to Base64 to edit an image, or convert embedded images in a file or folder from the sidebar.
- Reuse unchanged images on save and load previews as you scroll. Large images stay inside the Markdown file, so you can move it on its own.
- Insert AVIF files from the image picker. When a copied web image cannot be downloaded, use the bitmap included in the same paste.
- Find and replace text around embedded media without searching the encoded image or video data. Keep folder search results aligned with the text in the editor.
- Preserve nearby text and table cells when editing long notes or switching between source and rich text views.

## AutumnMark 0.27.1

- Insert a drawing with the slash menu at the end of a long note without a false “document changed” warning. Drawing edits stay at the selected position even when earlier pages contain identical drawings.
- Preserve the surrounding text when inserting drawings in rich text and split views. Avoid an extra blank paragraph when inserting the first drawing in an empty draft.
- Check for external changes before saving edits to an embedded drawing. Keep the canvas open if the original drawing is gone.

## AutumnMark 0.27.0

- Scroll through long documents with fewer pauses and missed wheel movements in rich text, source and split views. Keep your place when reversing direction in lists and tables.
- Fill the reading area more reliably in documents with small inline images, collapsed sections and height-limited code blocks. Fix a stall between consecutive long code blocks.
- See intermediate sections as you drag the scrollbar through a large file. Jump to distant sections with fewer disk reads.

## AutumnMark 0.26.8

- Keep the split preview in place as it loads the next part of a large Markdown document.
- Keep scrolling past height-limited code blocks and across the edges of loaded sections. Improve scrolling through long lists and tables.
- Resume resolving distant Markdown link references after a slow read of nearby text.

## AutumnMark 0.26.7

- Keep text visible when scrolling quickly through large Markdown documents, including in source and split views. The last line stays on screen when you reach the end.
- Preserve your reading position when reversing direction in long lists and tables. Fix a scrolling stall in paragraphs with many links.
- Keep the current text readable while a scrollbar jump loads a distant section.

## AutumnMark 0.26.6

- Fix a flash of full-height code when opening a fold. Code blocks now respect their line limits from the first frame.
- Prevent resizing a code block from saving `max-lines` twice and keep code titles intact when editing the fence.

## AutumnMark 0.26.5

- Press Ctrl+F (⌘F on macOS) in source or split view to find text and Markdown syntax. Press Enter or Shift+Enter to move between matches.
- Use the same search bar to match case, search for whole words, or use regular expressions. Replace one match or undo a Replace All operation in a single step.

## AutumnMark 0.26.4

- Keep the `autumnmark-user-data` folder beside the app when upgrading a Windows installation in place.
- Fix Windows portable updates for archives containing either `autumnmark-editor.exe` or `autumnmark.exe`. If the previous updater rejects this release, extract the new archive manually and copy your `autumnmark-user-data` folder beside the executable.

## AutumnMark 0.26.3

- Turn off background update checks, downloads, and reminders under Preferences → General → Software Update. You can still check for updates manually.
- Ignore a downloaded update from the Software Update dialog. AutumnMark will notify you when a newer version is available if automatic updates are enabled.

## AutumnMark 0.26.1

- Keep unsaved Markdown drafts when closing a window or quitting. Use File → Recover Drafts to reopen drafts from closed windows.
- Keep unapplied drawing source and unsaved embedded drawing edits available for recovery when quitting.
- Reduce the top margin in Markdown source view and keep it consistent for large files.

## AutumnMark 0.26.0

- Upgrade Markdown source editing in source and split views, theme CSS editing, and theme previews to CodeMirror 6.
- Keep focus and the caret when switching between source and rich-text modes, including at the end of a fenced code block.
- Insert a tab at the caret when no text is selected and keep visible paragraphs in place during undo and redo in source mode.
- Keep fenced code blocks intact when deleting a word at the start of the block. An untitled draft cleared in rich-text mode can be closed without a save prompt.

## AutumnMark 0.25.33

- Make paragraph handles and preview tools follow the pointer more quickly as it moves between blocks.
- Highlight title-bar menu buttons on mouse press, before opening the menu on release.

## AutumnMark 0.25.32

- Keep consecutive empty paragraphs at the beginning and end of documents and in entirely blank files when saving, reopening, or switching editor modes.
- Preserve empty paragraphs next to display math and front matter.

## AutumnMark 0.25.31

- Keep editable empty paragraphs beside headings, tables, and code blocks when reopening Markdown or switching back from source mode.

## AutumnMark 0.25.30

- Choose a syntax highlighting theme from a code block or Editor settings. The choice applies to rendered code blocks, split preview, and diagram source.
- Highlight Mermaid and flowchart syntax in source mode and in the editor's diagram source panels.
- Keep slash commands available in the split source pane after confirming Chinese IME input.

## AutumnMark 0.25.28

- Let the document assistant inspect embedded images when asked about their visual contents. Enable image input for the selected AI model to use this feature.
- Use short image references for ordinary document edits and preserve the original embedded images when saving.

## AutumnMark 0.25.27

- Show short references for embedded images in AI document chat so image data stays out of the text context. Document edits preserve the original image data.

## AutumnMark 0.25.26

- Keep the page and scroll position steady when saving at the bottom of a Markdown document.

## AutumnMark 0.25.25

- Keep empty paragraphs between blocks of text when reopening a saved Markdown document.
- Suppress file-change warnings caused by a save or by timestamp changes that leave the saved contents intact.

## AutumnMark 0.25.22

- Continue scrolling after the next part of a large document loads. AutumnMark prepares nearby content ahead of the scroll and applies wheel movement held at the edge.
- Type and paste across file page boundaries, even when the insertion is larger than a single page. Local edits remain undoable and can be saved without making a full-document undo copy.
- Open Markdown files with large embedded images without sending their full Base64 data through the Markdown parser. Image decoding is deferred until the image is near the visible area.

## AutumnMark 0.25.20

- Drag from the start of a line to select across consecutive HTML previews in either direction, including lines with double-brace placeholders.
- Keep the outline index for large Markdown files when switching tabs, so the outline is ready when you return and edits can reuse the indexed headings.

## AutumnMark 0.25.19

- Type / in the source pane of split view to insert headings, tables, and other Markdown elements. Pick a command with the keyboard or mouse and see the result in the live preview.
- Keep the formatting toolbar's expand button centered when resizing or swapping the panes in split view.
- Keep the caret and empty paragraphs in place after saving, including when only part of a long document is on screen.
- Keep mouse-wheel scrolling working past the last visible words of a clipped paragraph in a large document.

## AutumnMark 0.25.18

- Export PDFs with the current editor theme by default, including custom themes, heading decorations, and code colors.
- Raise the PDF input size limit for disk-backed Markdown files to 1 GiB.
- Fix mouse wheel scrolling at page boundaries in large Markdown files, including sections with little visible content.

## AutumnMark 0.25.15

- Keep the same scroll position when switching to source mode and back after inserting an input box at the end of a document.

## AutumnMark 0.25.14

- Rebuilt the Windows, macOS, and Linux packages from the v0.25.13 application code.

## AutumnMark 0.25.13

- Input boxes now look like multiline text fields, with the document font, a placeholder, and a theme-colored focus border. The `input` fence still displays as a code block in other Markdown editors.
- Pressing Down Arrow follows the text through an input box, including wrapped lines and a trailing blank line, then moves out of the box.

## AutumnMark 0.25.12

- Insert multiline input boxes with `/input` and fill-in blanks with `/blank` in the visual editor. Both save their contents in Markdown.
- Reopen a Markdown file at the last scroll position, including after restarting AutumnMark. Use Files & saving in Preferences to turn scroll memory off.
- Press Backspace at the start of a paragraph after a table to move the caret to the table edge. A second press removes the table. Undo restores the table and paragraph in separate steps.
- Keep paged Markdown files in AutumnMark's recent documents on Windows without adding the open file to the Windows recent list.

## AutumnMark 0.25.10

- Enter a custom font size in the formatting toolbar, including decimal values. A number uses pixels, and you can also enter a size in pt, em, rem, or %.
- Search the fonts installed on your computer and apply a font to selected text. The text stays highlighted while the list is open. Choosing a font or closing the list with Escape returns you to the selection.

## AutumnMark 0.25.9

- Keep the document scrollbar in sync while scrolling through tall tables in paged Markdown. Drag the thumb to jump to a position inside the table.

## AutumnMark 0.25.8

- Keep the outline visible and usable when saving a paged document. If page boundaries change, the editor resumes indexing at the first affected page.
- On Windows, you can keep reading, editing, and saving a paged Markdown file after another program changes only its file attributes. AutumnMark checks the saved contents before accepting the change and protects edits made on disk by another program.

## AutumnMark 0.25.7

- Keep text entered with an input method in the paragraph style when typing after bold text. Refresh inline formatting once per keystroke.
- Select All highlights the visible portion of a paged Markdown document and copies the full document. Progressive selection starts with the current block.
- Drag the scrollbar or use the mouse wheel to scroll through long tables in paged Markdown, including short documents with tall tables.

## AutumnMark 0.25.6

- Renaming an indexed heading in a paged Markdown document updates its title in the sidebar while the outline is rebuilt in the background. You can select the renamed heading to jump to it during the rebuild.

## AutumnMark 0.25.5

- Keep scrolling after editing a large Markdown document while the editor looks up distant link definitions in the background.
- Refresh the document outline from the pages affected by an edit. Renaming a heading at the same level keeps its collapsed state and place in the outline.

## AutumnMark 0.25.4

- Kept the document outline visible during edits and undo. Outline jumps follow headings after their positions change, including in paged Markdown documents.
- Improved formatting at the caret and on selections in the visual editor and split view. Heading commands can turn selected text into its own heading while preserving surrounding formatting and link references.
- Kept visible edits in view when undoing or redoing in the visual editor and source view.

## AutumnMark 0.25.3

- Added a collapsible formatting toolbar for the visual editor and split view. Change block types and text formatting, including colors, sizes, and fonts. The right-hand controls let you collapse the toolbar or turn it off with an option to undo.
- The Find counter opens a jump field for numbered matches, including matches beyond the current viewport. You can cancel a jump while the document is being searched.
- Diagram blocks show a live preview with a control for opening the diagram source in place.
- Select All selects the whole document by default. The editor settings also offer progressive selection from the current block to the whole document.
- Large-document statistics, export, and clipboard commands use the full document when supported. The editor explains when an operation reaches a document or clipboard limit.

## AutumnMark 0.25.2

- The outline indexes headings across the full Markdown document and renders the visible rows as you scroll. Jump to a heading or reorder sections even when they extend beyond the current editor viewport.
- The AI sidebar shows how much document text fits in the model’s context. It uses the full document when it fits and otherwise works with text near the current viewport.
- AI edits use the latest unsaved document content and check that the affected text still matches before applying a change.

## AutumnMark 0.25.0

- Small and large Markdown files share the same visual editor, source view, and split view. Long documents render the area around the viewport as you scroll, and the editor shows progress when a distant jump needs more time.
- Large files can load and save in pages, preserving the original encoding and untouched bytes. Undo, redo, and recovery preserve edits made across pages and when switching tabs.
- Find counts matches throughout the document, including unsaved edits, and can jump to matches outside the current viewport. Replace All shows progress, can be canceled before changes are applied, and can be undone in one step.
- PDF export uses the full document with unsaved edits and lays out pages in a separate window without expanding the editor.
- Embedded images and drawings stay visible as you scroll across page boundaries. Tab can nest newly selected list items under the preceding item, including when the list marker changes.

## AutumnMark 0.24.82

- Added a split editing layout with resizable Markdown source and live preview panes, configurable pane order, and synchronized scrolling.
- The preview follows the source caret and marks the current block with an orange left-edge bar by default.
- Large documents prepare their previews in the background so both panes can appear together when switching tabs.
- Prewarmed tabs can reuse decoded images and batch preview updates to reduce layout work when the tab appears.

## AutumnMark 0.24.81

- The selected tab highlights immediately. Large Markdown documents can start preparing after a brief hover, with Markdown parsing in a background worker.
- Large documents lay out the visible area and nearby blocks first so you can start scrolling sooner. Returning to a tab restores your place in the document.

## AutumnMark 0.24.80

- Made the first switch to a nearby Markdown tab faster after startup. AutumnMark prepares the tab in short idle slices and reuses completed work when you click it, preserving the saved scroll position.

## AutumnMark 0.24.79

- Removed the divider below the Announcement title to keep it clear of the content panel borders.

## AutumnMark 0.24.78

- Windows portable editions can download verified updates and install them on restart. Updates keep the portable user data folder and files stored alongside the app.
- Markdown tabs defer offscreen drawing and diagram previews until they are visible. Preview results stay with the correct document when switching tabs or editor modes, and linked drawings shared across tabs refresh in each document after an edit.
- Inserting a drawing from the slash menu keeps the caret in its paragraph. Undo and redo in a drawing tab save back to the Markdown document that contains the drawing.
- Retained tabs restore selection and scroll position with less layout work. Saving or renaming a document updates the base path used to resolve its linked media.
- Windows title bars follow the active theme in editor, preferences, and Theme Studio windows. The themed app menu and tab bar stay usable with either native or custom window decorations.
- Fenced code blocks preserve trailing blank lines when trimming is off or line annotations reference those rows.

## AutumnMark 0.24.77

- Added a bounded single-instance `DocumentSessionPool` in Muya (preserving live DOM, undo history, folds, and compact states with LRU memory limits) plus interruptible idle/hover pre-warming for adjacent Markdown tabs so both first-time and repeated tab switches feel instant.
- Eliminated redundant tab-switch overhead across the desktop renderer and editor engine: synchronous first-frame scroll restoration, per-tab CodeMirror `Doc` pooling in source mode, hidden-outline and closed-search short-circuits, `v-show` editor retention across drawing tabs (with full suspended-mode guards and dirty drawing preview refreshes), cached KaTeX/Mermaid/drawing previews, single-pass code-block highlighting and batched layout scheduling, offscreen cursor offset resolution, and cached `Marked` instances with linear block-state construction.

## AutumnMark 0.24.76

- Kept the block front button (`¶`) and diagram/preview toolbar strictly inside the editor scrollport so scrolling a tall block's top edge behind the tab bar or title bar no longer paints floating hover controls over the tab bar, clamping within the visible block bounds or hiding when space runs out.
- Dismissed block hover controls immediately when the pointer leaves the editor viewport (including over the tab bar, sidebar, or find bar) and scoped hover/drag hit-testing to the owning editor instance.

## AutumnMark 0.24.75

- Restored compact Windows NSIS installer proportions in Chinese locales by using `Segoe UI` 8pt for the dialog template while applying `Microsoft YaHei UI` / `Microsoft JhengHei UI` 8pt to multi-line status labels for balanced line spacing.

## AutumnMark 0.24.74

- Removed the extra blank-line overrides in the Windows NSIS installer's Chinese install-mode and finish pages so `Microsoft YaHei UI` / `Microsoft JhengHei UI` renders with balanced line spacing.

## AutumnMark 0.24.73

- Switched the Windows NSIS installer's Chinese UI font to `Microsoft YaHei UI` / `Microsoft JhengHei UI` and added paragraph spacing on the install-mode and finish pages so adjacent lines no longer crowd together.

## AutumnMark 0.24.72

- Widened the Windows NSIS installer's **Next** button (and shifted **Back** accordingly) so localized labels with the UAC shield icon no longer clip the icon or trailing `>`.

## AutumnMark 0.24.71

- Closing an embedded Excalidraw drawing dialog via the close button (`×`) after editing now preserves the editor's scroll position and bottom caret instead of jumping to the top of long documents.
- Restored Muya's cached selection without scrolling when the `contenteditable` editor root regains non-pointer focus with an empty native selection (such as modal focus-trap return), while preserving pointer-click placement, table/image selections, and folded blocks.

## AutumnMark 0.24.70

- Restored support for the **Maximum editor content width** (`editorLineWidth`) setting in the visual editor so custom `px`, `ch`, and `%` widths apply to `.mu-container` again while keeping the theme catalog preview capped at `680px`.
- Changed the default editor content maximum width (both `editorLineWidth` and the empty-value fallback across all built-in themes) to `100%` so the editor fills available width by default while allowing users to narrow it on demand.

## AutumnMark 0.24.69

- Added a **Paragraph newlines when copying** setting under **Preferences → Editor → Writing preferences** (`Standard Markdown (double newline)` by default, or `Plain-text visual (single newline)` for pasting into AI prompts and plain-text apps) without changing saved `.md` files or empty lines inside code blocks.
- Bound `Ctrl+Shift+C` (`Cmd+Shift+C` on macOS) to copy with the alternate paragraph newline mode, updating the Edit menu, context menu, and Keybindings labels dynamically while unbinding the default shortcut for Copy as Rich Text.

## AutumnMark 0.24.68

- Dragging an embedded or linked image to full container width now snaps to `width="100%"` (showing `100% (W × H px)` while dragging), clears explicit `height`, and preserves full-width rendering across editor reloads, the picture size dialog, and HTML/PDF export without jumping the document scrollbar on release.

## AutumnMark 0.24.67

- Hovering over inline embedded drawings, fenced `excalidraw` blocks, or linked `.excalidraw` drawings now shows left/right drag resize bars matching embedded images, updating width in place without jumping the document scrollbar on release.
- Drawing widths persist in Markdown via a preceding HTML comment (`<!-- drawing-layout: width="480" -->`, `width="100%"`, or multi-drawing `widths="1:320,2:100%"`), snapping to `100%` at full container width and recording integer pixels otherwise.
- Remembered drawing widths stay intact across undo/redo, paragraph splits and merges, deletions (including duplicate-source drawings), cut/paste, text drag-and-drop, and HTML/PDF export without affecting ordinary images in the same paragraph.

## AutumnMark 0.24.66

- Editing elements in the drawing popup now updates inline embedded drawings, fenced `excalidraw` blocks, and linked `.excalidraw` previews in place with offscreen image decoding, eliminating loading-box collapses and background document jitter behind the modal overlay.
- Embedded drawing auto-saves update only the edited block via incremental transactions instead of rebuilding the full document, keeping unrelated Mermaid diagrams, sibling blocks, and undo/redo steps intact without stealing focus.
- Linked `.excalidraw` refreshes and window focus checks now revalidate only changed drawing files using file and document-card fingerprints instead of invalidating the entire document's image cache.

## AutumnMark 0.24.65

- Editing text in an embedded drawing popup now keeps the text input focused across auto-save pauses, `Ctrl/Cmd+S` saves, external disk reloads, and table selections, while cleanly committing or discarding active text on close or Open in Tab.
- Adding elements in an embedded drawing no longer resets the underlying Markdown document's scroll position to the top during auto-save rebuilds.
- Double-clicking a tab closes it (while suppressing accidental closes after drag-reordering), unsaved dot indicators hide cleanly on tab hover, and overlapping tab close requests are serialized.

## AutumnMark 0.24.64

- The tab bar now automatically appears when multiple files or a drawing tab are open, and automatically hides again when closing back to a single document.
- Manually hiding the tab bar in a multi-file window persists across opening more files, new tabs, folder changes, and restarts; toggling it back on with multiple files open (or hiding a single-file tab bar) smoothly returns to automatic mode.
- Closing the last document no longer leaves the `tabs-visible` title bar background style on the recent files page.

## AutumnMark 0.24.63

- Embedded drawings save against the latest Markdown when another editor changes the surrounding text. Conflicting drawing edits stay open and can be moved into a tab.
- The drawing canvas keeps keyboard focus during saves and supports undo and redo through shortcuts and the Edit menu.
- Refined the Violet Diary theme and expanded theme-preview examples and documentation.
- Added branding design assets and documentation for the smaller desktop packages.

## AutumnMark 0.24.62

- Inserting or editing an embedded drawing keeps the Markdown document at its current scroll position.
- Added local diagnostics for slash-menu drawing insertion, from the search match through saving and canvas startup.

## AutumnMark 0.24.61

- Resizing an embedded or hovered image keeps the document at its current scroll position, even when the text cursor is offscreen.
- AI document chat and the AutumnMark skill now lock follow-up reads and edits to the target document session so switching tabs does not redirect changes to another file.
- Long notification messages wrap cleanly without compressing action buttons.

## AutumnMark 0.24.60

- Markdown files open faster when browsing the sidebar. Replacing a preview tab now renders the requested file directly, and opening a new file performs one recovery checkpoint after the file is read.

## AutumnMark 0.24.59

- Resizing a code block keeps the document at its current scroll position, even when the text cursor is offscreen.
- The code block header in 松风明月 (Pine Ink) now uses a light text cursor that is visible against the dark green background.

## AutumnMark 0.24.58

- Reduced download and installation sizes by excluding build leftovers, bundling shared dependencies once, and compressing fonts without changing their glyphs.
- Added a smaller Windows x64 portable 7z download alongside the ZIP and installer.

## AutumnMark 0.24.57

- The visual editor and theme catalog preview use the full width available to them.
- Long level-one headings can wrap across multiple lines.

## AutumnMark 0.24.56

- Distinguished built-in Violet Diary from saved themes with the same name in the Theme menu and settings. Existing theme styles, selections, and history are preserved.

## AutumnMark 0.24.55

- Added 暮紫日记 (Violet Diary) as the built-in dark theme and refreshed 松风明月 (Pine Ink), the built-in light theme, with distinct styles for each heading level.
- When following the system appearance, upgrades switch the previous default dark theme to 暮紫日记 once. You can still select Cadmium Dark in Theme settings.
- Expanded the English and Chinese theme previews with a route map, more Markdown examples, and interactive sections.

## AutumnMark 0.24.54

- The AI sidebar now groups the message field, compact model picker, and send button in one card. The message field grows as you type longer prompts.

## AutumnMark 0.24.53

- Embedded image and drawing labels in source mode now use the source editor’s text color so they stay readable on the active theme’s background.

## AutumnMark 0.24.52

- Insert Excalidraw drawings directly into Markdown. New drawings are embedded by default, and you can choose to save a separate drawing file or open the drawing editor in a tab.
- Reopen embedded drawings for editing, select them individually in source mode, and move the text cursor around images and drawings in the visual editor.
- Ask the document assistant to replace the entire note. AutumnMark shows the proposed replacement for review before applying it.
- Preview themes with a richer sample that includes diagrams, an embedded image, and inline diffs. Scroll the theme picker to switch between themes.
- Improved save and cancel behavior when closing the editor with unsaved changes, including changes made in source mode or a drawing editor.

## AutumnMark 0.24.51

- Image resize handles follow the visible part of a hovered image as you scroll. They stay below the menu bar and remain draggable when the top of the image scrolls out of view.

## AutumnMark 0.24.50

- Upgrades switch the previous system light default to Pine Ink once. Fixed themes and other saved system themes keep their selections.
- Pine Ink appears first in the local theme list when light themes are shown.

## AutumnMark 0.24.49

- 松墨（Pine Ink） is now the built-in default light theme, with a warm paper background, pine-green headings, and brass accents.

## AutumnMark 0.24.48

- Reloading the editor keeps the selected theme. External AI clients check that the editor has rendered the current theme before reading or changing it.

## AutumnMark 0.24.47

- Use the new AI sidebar to ask about the current document and edit Markdown or the active theme. Review and undo edits from the conversation, or browse document and theme changes in History.
- Use the AutumnMark skill in a compatible external AI client to edit Markdown or a theme. When several documents are open, choose which one to edit.
- Create and edit Excalidraw drawings in their own tabs. Insert a drawing into a Markdown document and include its preview in HTML and PDF exports.
- Review and restore previous versions of a theme. History covers manual changes, AI edits, and saves.

## AutumnMark 0.24.45

- Themes have their own Settings page. Browse the official online catalog, install themes for offline use, and remove custom or downloaded themes from the local library.
- Preview the same Markdown document in your current and candidate themes side by side. Switch between the rendered document and Markdown source, and close the preview with Space or by clicking outside it.
- Create themes in a dedicated editor with live CSS preview, local drafts, theme import and export, and an optional AI assistant. The default sample covers headings, tables, task lists, code, equations, and footnotes.

## AutumnMark 0.24.44

- GitBook Teal is the new default light theme, with centered first-level headings, teal second-level headings, and updated typography for prose, lists, and quotes.
- Second-level headings have 10 pixels of left padding so the text has room inside the teal bar.
- Images, videos, code blocks, and tables retain their existing styles.

## AutumnMark 0.24.43

- Drag folders from your file manager onto the editor window to add them to the current sidebar. You can drop several folders at once. Dropping a folder again focuses its existing entry.

## AutumnMark 0.24.42

- The **Open Folder** buttons in the file and search sidebars now match **New File** on the welcome screen.
- Right-click an empty area in a document to copy its full file path or the path of its containing folder.

## AutumnMark 0.24.39

- The editor stays at the table when you release a row or column resize, even if the text cursor is elsewhere in the document.
- Press Backspace at the start of the paragraph immediately after a table to delete the table and keep the paragraph. Press Up from the blank line below the table to enter its last cell.

## AutumnMark 0.24.38

- Tables with automatic column widths fill the editing area by default. Saved column widths still apply.
- Use the arrow keys to choose the number of rows and columns in the `/table` picker, then press Enter to insert the table. The picker also supports tables with just a header row.

## AutumnMark 0.24.37

- Drag the right or bottom border of a table to resize all columns or rows proportionally.
- Drag an internal divider to transfer space between neighboring columns or rows while keeping the table's overall size fixed. Rows keep enough height for wrapped text.

## AutumnMark 0.24.36

- Fixed table resizing when custom CSS makes tables full width. Dragging the outer edge now changes the table width and keeps the internal dividers in place. Tables with automatic sizing still follow the theme, and columns saved as `100%` still fill the available space.

## AutumnMark 0.24.35

- Fixed table resizing when the table fills the editing area. Dragging its right edge now resizes the last column and keeps earlier dividers in place. The layout is preserved when you save and reopen the document.
- Internal dividers now follow the pointer when saved column widths exceed the available space, including in horizontally scrolled tables.

## AutumnMark 0.24.34

- Drag cell edges to resize table columns and rows. Double-click an edge to restore automatic sizing. Markdown saves custom sizes, including a responsive 100% width when a drag fills the content area.
- Drag the handles below columns or beside body rows to reorder them. Custom sizes move with their rows and columns, and the header stays at the top.
- Code blocks wrap long lines by default. Existing preferences are respected.

## AutumnMark 0.24.33

- The announcement dialog shows live information from About below the announcements. The Alipay and WeChat Pay QR codes are stacked in a sidebar.

## AutumnMark 0.24.32

- Code block titles align with the horizontal center of the full block, including when line numbers are shown. Titles also appear centered in reading mode, printed documents, and HTML exports.

## AutumnMark 0.24.31

- Code block titles now sit in the center of the toolbar, between the language and the copy button. Click the title or language to edit the full Markdown fence information. The title reappears when you return to the code.

## AutumnMark 0.24.30

- Closing the last tab now shows the purple AutumnMark logo and “秋笺 AutumnMark” centered above the **New File** button. Open a document to return to the editor with the small logo beside its filename.
- **New File** uses the signature purple in the default light theme and the theme’s primary button colors in other themes.

## AutumnMark 0.24.28

- The editor title bar now centers the AutumnMark logo and name to the left of the filename. In narrow windows, the logo stays visible and the app name folds away to make room for the filename.

## AutumnMark 0.24.27

- Hover over a code block in editing mode to see a single centered height-adjustment grip. Drag the short line to resize the block, or click the arrow above it to expand or collapse.
- The code block's full-width bottom edge fades from transparent to `#eee`. Set `--mu-code-edge-background` in custom CSS to change it.

## AutumnMark 0.24.25

- The word count and image status now sit above the reading-mode notice, keeping its close button accessible even when the notice wraps in a narrow window.
- Includes the scrollable code previews and full-width bottom-edge expand and collapse control in both editing and reading modes.

## AutumnMark 0.24.24

- Code previews in editing and reading modes now show scrollbars when code overflows. Turn off **Wrap Code Blocks** to scroll long lines horizontally.
- Expand or collapse code with the centered arrow on the shallow, full-width gradient at the bottom edge. Copy stays in the top-right corner. Drag either side of the bottom edge to set the preview height.

## AutumnMark 0.24.22

- Code blocks in editing mode now use the same top toolbar as reading mode. Edit the language, expand or collapse long code, and copy the full source from the top of the block.
- Scrolling over code moves the document. The caret stays visible when typing or pasting into a collapsed block, and dragging its bottom edge still sets the preview height.

## AutumnMark 0.24.21

- Open **View → Show Developer Tools** in the editor to inspect elements and try CSS rules. Save your rules in **Preferences → Theme → Custom CSS**.
- This release includes the recent code block updates. In reading mode, expand a preview or copy its full source from the toolbar. When editing, pasting long code or selecting a block preserves your reading position.
- Downloads are available for Windows x64, Linux x64 and Apple Silicon Macs (ARM64).

## AutumnMark 0.24.20

- Reading mode shows the code language, expand and collapse control, and copy button together above each code preview. Long lines wrap with their original indentation, and the mouse wheel scrolls the document over code.
- Expand a preview to read the whole block in place, or copy its complete original source directly from the collapsed preview.

## AutumnMark 0.24.19

- Keep the document in place when pasting long code into a height-limited code block. The caret stays visible inside the block so you can continue typing.
- Keep your reading position when selecting a code block or pressing Select All twice in a paragraph to select the whole document.

## AutumnMark 0.24.18

- Drag an embedded image to pan its preview at any zoom level, including when it fits inside the window.

## AutumnMark 0.24.17

- Drag the bottom edge of a code block to set how many rows are visible. The height is saved in Markdown and overrides compact mode for that block.
- Double-click the bottom edge to follow compact mode again, or right-click it and choose **Always show full code**. Copying code and exporting to PDF include the complete code.

## AutumnMark 0.24.16

- Image previews open faster in long documents. The embedded image dialog uses a smaller default size and closes when you click the backdrop, including the area over the window title bar.
- The embedded image badge stays in the top-right corner of tall pictures as you scroll within a compact preview.
- Compact mode now limits only code blocks by default, showing 12 lines. You can set image and video height limits in Editor preferences.

## AutumnMark 0.24.15

- The custom title bar uses the Windows 11 Mica backdrop while the window has focus. It returns to the theme color when the window loses focus. Requires Windows 11 22H2 or later.
- Convert linked or embedded images and videos in a Markdown file or across a folder from the file sidebar. The conversion dialog shows the counts for each media type before you start.
- Open Settings faster. The app prepares the settings window in the background and reuses it when you reopen Settings.
- Dismiss image previews by clicking outside the image. Drag to pan a zoomed image and use the context menu to copy it.

## AutumnMark 0.24.14

- See the filename and save indicator in the title bar, and word count, paragraph count, and embedded-image totals in a floating panel at the bottom right.
- Embed one linked image from its context menu, or embed all images from the document background menu. Conversion reports progress and keeps links that could not be read.
- Linked and embedded pictures align along their top edges. Embedded pictures have a small document badge. Hover over either kind to resize it, see its dimensions in pixels, and hold Shift to match another picture's width or height on the same row.
- Set an embedded picture's exact width and height in either editing mode, lock its aspect ratio, or restore automatic sizing. The insertion caret is visible between adjacent pictures and after the last one.
- Compact mode crops the preview of tall standalone pictures while keeping the resize handles accessible. Set the image, video, or code-block limit to zero to turn off compact mode for just that type.

## AutumnMark 0.24.13

- Paste Markdown or HTML with image links to embed the images in both editing modes. You can keep editing while images load. The editor shows progress for longer pastes and keeps the original links for images it cannot load.
- Keep images near the compact-mode height limit stable when switching documents or resizing the editor.

## AutumnMark 0.24.12

- Embed local videos of 32 MiB or more with less memory use. Save the Markdown, move it on its own, and reopen it with the video intact.
- Recover large embedded videos with unsaved edits after restarting the editor.
- Use the playback controls directly in the editor to seek within a video.

## AutumnMark 0.24.11

- Insert videos from a file, by dragging them into the editor, or by pasting them. Link to a local file or embed the video directly in Markdown, then play it in the editor.
- Use compact mode to limit the display height of images and videos and the number of visible code lines.
- Preview, zoom, replace, copy, export, or drag out embedded images. Convert embedded images to local files from the context menu.
- Embed newly inserted images by default on fresh installations. Existing image preferences still apply.
- Reduce the amount of data sent between processes when saving recovery checkpoints for documents with embedded videos.

## AutumnMark 0.24.10

- Embed pasted or dropped images directly in Markdown as Base64. Click an embedded image to preview, replace, or delete it in either editing mode.
- Drag headings in the outline to reorder whole sections, including their text and subheadings. Undo restores the previous order in one step.
- Use heading suggestions to link within the current document or to a heading in another Markdown file. Suggestions appear in the visual editor and source mode.
- Restore the previous workspace and its unsaved edits when opening a Markdown file from the file manager. Session checkpoints also continue during sustained editing.

## AutumnMark 0.24.9

- Install AutumnMark alongside MarkText with separate app identities, settings, and update caches.
- Install this release manually when upgrading from 0.24.8 or earlier. On Windows, uninstall the previous AutumnMark installation first and keep its settings when prompted. The new version starts with its own settings directory.

## AutumnMark 0.24.8

- Switch between Files and Outline in the left sidebar. Use the keyboard to switch tabs or resize the sidebar, and keep your file tree open at the same spot when returning to Files.
- Use the document context menu on blank lines and margins to show a saved file in your file manager or open its containing folder in the sidebar. This works in editing, reading, and source-code views.

## AutumnMark 0.24.7

- See download progress and speed in the software update dialog, continue the download in the background, and restart to install when ready.
- Keep the unsaved indicator visible while long paths scroll in the title bar. Hover to see the end of the path, or use reduced motion to keep that view in place.

## AutumnMark 0.24.6

- Improved the layout and scrolling of announcements opened from the title bar.
- Added Alipay and WeChat Pay donation QR codes beneath the announcement.

## AutumnMark 0.24.5

- Read announcements from the title bar and view project information in the About dialog.
- Check for stable updates at launch and periodically on supported installations. Approve an update before it downloads.
- Add content tabs without entering rename mode, and use the arrow keys to move between tab titles and the document.
- Use a standalone bold paragraph as a fold block title, and move the caret into the title with the arrow keys.
- Hover over a long breadcrumb to reveal the full path, and keep the unsaved indicator visible.
- Refresh the AutumnMark application icon and link the in-app documentation to the installed release.

## AutumnMark 0.24.4

- Add collapsible Markdown blocks with a saved default open or closed state. Other Markdown readers can show the heading and full content.
- Label fenced code blocks with a filename or title using `title="..."`.
- Highlight selected code lines and inclusive ranges using fence metadata such as `{2-3,7}`.
- Preserve code annotations in HTML export and show the complete contents of fold blocks in PDF exports and printing.

## AutumnMark 0.24.3

- Use theme-aware surfaces and spacing to distinguish the application menu, document tab bar, and file sidebar.
- Mark the current document with a rounded highlight, and use folder icons and indentation to show the file tree hierarchy.

## AutumnMark 0.24.2

- The application menu spans the full window, with a theme-aware background and a divider above the file sidebar and document tabs.
- Opened documents and folders have dedicated sections. Root folders collapse independently, and nested items have indentation guides.
- The active document has a tinted row and a colored edge. The dot indicates unsaved edits.

## AutumnMark 0.24.1

- Use Left and Right on the content tab bar to focus the add button, then press Enter or Space to add and name a tab.
- Press Enter on a focused content tab to select its title for renaming.

## AutumnMark 0.24.0

- Published the first stable AutumnMark release with update manifests and installers for Windows, macOS, and Linux.
- Added Markdown content tabs with inline title editing, keyboard navigation, and Markdown round trips.
- Improved caret restoration when switching documents and made Select All respect the focused text input.
- Introduced the purple AutumnMark logo and added a tab action to open its containing folder in the sidebar.

## 0.23.0

### Features

- Added per-tab editing, source-code, reading, and read-only document modes, including protected writes and coordinated save and reload behavior (#5801, #5802, #5793).
- Added a `--read-only` command-line option for opening documents without allowing edits (#5821).
- Added foldable headings in the WYSIWYG editor and an independent, responsive document outline (#5276, #5791).
- Added preview tabs for sidebar files and simplified the sidebar navigation and search layout (#5820, #5792).
- Added a document statistics popover to the title bar (#5794, #5819).
- Added Linux arm64 packages to official releases (#5778).
- Improved icon accessibility and tooltips, and unified heading and code-copy feedback (#5739, #5788, #5800, #5805).

### Fixes

- Declared the ALSA and libgbm dependencies required by Linux deb and rpm packages (#5785).
- Aligned dirty-state actions between tabs and the sidebar and removed duplicate trash confirmations (#5804, #5806).
- Localized recent documents and corrected theme labels in application menus (#5803).
- Validated asynchronous edits against the current document and unified inline and block code fonts (#5799, #5783).

## 0.22.0

### Features

- Added GitHub Alerts with NOTE, TIP, IMPORTANT, WARNING, and CAUTION blocks, creation and conversion menus, a preference toggle, and HTML/PDF export support (#5771, #5774, #5775, #5776).
- Reorganized theme settings and filtered system theme choices (#5737).

### Fixes

- Preserved selected text when pasting a URL and restored fetching page titles for pasted URLs (#5755, #5756).
- Preserved list contents when copying backward selections (#5760).
- Opened missing command-line files as named buffers (#5758).
- Restored Windows image paths in PDF and other exports (#5716, #5732).
- Stabilized typewriter scrolling at wrapped line starts (#5747).
- Kept paragraph menus inside the window and canceled image resizing when rebuilding the document (#5711, #5721).
- Improved task list marker contrast and included the application name in window titles (#5720, #5719).
- Restored music notation rendering with bundled font fallbacks (#5722).
- Clarified export table of contents settings and prevented dollar patterns in headings from appearing incorrectly in exported tables of contents (#5746, #5742).
- Restored macOS Command+Up/Down document navigation (#5766).
- Preserved automatic update metadata for both Windows and macOS architectures (#5705).

## 0.17.1

- Added experimental native support for Apple M1 (see #2983 if you have issues).

**:butterfly:Optimization**

- Improved behavior of inline markdown character auto pairing.

**:beetle:Bug fix**

- Fixed crash at startup when a key binding was unset.
- Fixed paste handler for images.
- Fixed deletion behavior of a selected image.

## 0.17.0

Mark Text is now MarkText! We'd like to thank all contributors and users that have been using MarkText and worked on this release.

**:warning:Breaking Changes:**

- Changed multiple default key bindings.
- Changed key binding handling: all key bindings are now mapped to the corresponding US key bindings. E.g. `Ctrl+Shift+7` on a German keyboard will now produce `Ctrl+/` because `Shift+7` is equivalent to `/`.
- Image uploader: SM.MS was removed, GitHub uploader is deprecated and will be replaced by PicGo in our next release.

**:cactus:Feature**

- Added support for image path variables.
- Added command-line image uploader and reworked settings.
- Added regular expression group replacement to searcher.
- Added PlantUML diagram support.
- Added support for chemical equations in math mode.
- Added automatic call to search for find-in-file when the pane is opened.
- Open local non-markdown files in default application.
- Added support to use all menu entries for key binding.
- Added window zoom via default mouse event.
- Zoom level is now restored on startup.
- Added PicGo to upload images.
- Ability to invalidate image cache on demand.
- Added settings page to configure key bindings.

**:butterfly:Optimization**

- Improved inline markdown autocomplete support.
- Improved preference design.
- Relative image paths are now converted to forward slashes on Windows for better compatibility.
- Center sidebar image when no search results are available.
- Updated emoji database.
- Improved sidebar file handling UX by providing more error messages.

**:beetle:Bug fix**

- Fixed an issue with code block cursor positioning.
- Fixed invalid mermaid diagram representation when exporting as PDF.
- Fixed rendering issue with LaTeX formulas
- Fixed an issue that may caused editor flickering while pressing `Enter`.
- Fixed Table of Contents sidebar display issue.
- Fixed editor overflow when the sidbar is open.
- Fixed a crash that occurred due to a bug in the markdown footnote parser.
- Fixed issue with shortcuts that included `Alt`.
- Fixed multiple issues on non-US keyboards.
- Normalized source-code editor cursor.
- Fixed preference scaling issue and added missing scrollbar.
- Fixed a rendering issue when multiple elements were selected via keyboard.
- Fixed preference migrations were always executed on start-up.
- Fixed scrolling and search match positing with high DPI scaling.
- Fixed slow startup on Windows due to a blocking call.
- Fixed an issue that caused the paste handler to insert only HTML content because if HTML rendering was disabled.
- Fixed file rename with editor dialog.
- Fixed URL open handler when clicking a link in the editor.
- Fixed an issue that prevented to unindent a list item.
- Fixed multiple XSS issues on language selector and data input.
- Fixed a bug that HTML was rendered in preview mode even it was disabled in settings.
- HTML character encoding is now supported in code blocks.

## 0.16.3

**:warning:Breaking Changes:**

- Disabled rendering of MathML elements.

**:cactus:Feature**

- Added support for SPARQL and Turtle languages (@vemonet).
- Added support for forward navigation in table cells with `Shift+Tab` (@evan-cohen).
- Added support for negative zoom.
- Adjusted footnote inline code font size.
- Added shortcut to toggle table of contents panel (@zmen).
- Added settings option to disable HTML rendering.
- Added support for a relative image directory.
- Added support to include table of contents in exported document.

**:butterfly:Optimization**

- Improved color of word counter in graphite light theme (@bmvisoky).
- Improved UX of font selection.

**:beetle:Bug fix**

- Fixed XSS security vulnerability when parsing MathML submitted by @0xBADCA7.
- Fixed an issue that URLs with trailing slashes are not recognized (@sweetliquid).
- Fixed closing tabs with mouse-middle click (@mnxn).
- Fixed an exception when selecting a table cell with `Ctrl+A` (@AmauriAires).
- Fixed quick open searcher (@munckymagik).
- Fixed code highlighting in a special case (@zmen).
- Fixed an issue with shaking in typewriter mode (@MrHeer).
- Fixed spell checker config schema violation on Windows and allowed BCP-47 language codes.
- Fixed behavior when a single table cell is selected.
- Fixed an issue that symbolic files could not be opened.
- Fixed blank window when opening a second window with `--new-window`.

## 0.16.2

**:warning:Breaking Changes:**

- Toggle focus mode shortcut is now `Ctrl+Shift+J`.

**:cactus:Feature**

- Added shortcut to switch tabs `Alt-#<num>` (@MrHeer).
- Added GitLab math block support.
- Support setting text direction via comand palette (@Pajn).

**:butterfly:Optimization**

- Scale headings according editor font size.
- Increased indentation for sidebar tree view (@BeatLink).
- Updated user-interface strings (@brainchild0, @Rexogamer).

**:beetle:Bug fix**

- Fixed image export issues on Windows.
- Fixed an issue that multiple empty shortcuts were not allowed.
- Fixed image path autocomplete.
- Fixed an issue that the max width of editor tabs was not rendererd correctly (@aimproxy).
- Fixed Hunspell dictionary downloader on Windows.
- Fixed an issue with Hunspell spell checker on Windows.
- Fixed ASCII (ISO-8859-1) encoding in settings validator.
- Fixed footnote exception when exporting document.
- Fixed cryptic characters when exporting document as PDF on macOS (@gSpera).
- Fixed unnecessary character sanitation when setting clipboard data.
- Fixed sup- and superscript export issue.

## 0.16.1

- Fix: Settings page, editor settings are messed up

## 0.16.0

**:warning:Breaking Changes:**

- Temporary disabled hardware acceleration (GPU) on Linux with Wayland due to rendering issues with the frameless window.

**:cactus:Feature**

- Added experimental spellchecker (#1424)
- Allow custom fonts in settings via font family picker (#1107)
- Allow cycle through tabs via shortcuts (#1124)
- Allow to close tabs by mouse middle click (#1266)
- Added export and print options (#1511)
- Added Windows jump list entries (#1503)
- Added file encoding support (#1438)
- Added support for TOML and JSON front matter (#1402)
- Added menu for tabs by @kenyx89 (#1434)
- Feat: Support inline image and small image (#1094)
- Feature: github uploader can customize branch (#1328)
- Search image by unsplash (#1333)
- Feature: resize image and toggle inline and block image (#1335)
- Feature: parse page title when paste a link (#1344)
- Feature: add link tools: unlink and jump (#1357)
- Feature: support GFM auto link and auto link extension (#1421)
- Support RegExp search and replace in file edit. (#1422)
- Feature: support markdown extension superscript and subscript (#1531)
- Feature: CTRL/CMD+SHIFT+F opens sidebar and focuses on "search in folder" (#1311)
- Feature: add highlight menu item (#1532)
- Support footnote (#193, #1568)

**:butterfly:Optimization**

- Added loading animation during startup
- Added alt accelerator on Linux and Windows (#1254)
- Added per-tab notifications for file changes
- Optimized package size and startup time
- Prevent parse a url as link (#1301)
- Add loading page when init app (#1303)
- Search input now searches on keypress @Illyism (#1306)
- Search shows open folder warning, no results text and errors @Illyism (#1312)
- Reordered font settings to show editor and source-code font settings at the top. (#1204)
- Add whether to trim the beginning and end empty line of code block, add setting option, the default value is trim the empty line. (#1378)
- Optimization of code block (#1445)
- Optimization of table block (#1456)
- Add tooltip to format tool bar (#1516)

**:beetle:Bug fix**

- Fixed recommend title exception when heading contains spaces only (#1281)
- Fixed main process exception (#1284)
- Fixed application freeze when using PageDown/PageUp in special cases (#655)
- Fixed HTML paste handler (#1271)
- Fixed save all tab order (#1349)
- Fixed additional page that may was added due to padding (#1480)
- Fixed recently directories (#1486)
- Fixed invalid screen area on Windows (#1474)
- Fixed UTF-BOM file loading issue (#1438)
- Fixed multiple potential issues with menu entries (#1437)
- Fixed display issues with long text in source-code editor (#1427)
- Fixed issue that `keybindings.json` was not respected (#1406)
- Fixed settings checkbox width by @mdogadailo (#1471)
- Fixed line transformer and tooltip arrow style by @mdogadailo (#1441, #1443)
- Fixed HTML `pre` tag style in preview editor by @mdogadailo (#1441, #1443)
- Fixed vega-lite render error (#1295)
- Fixed correct url when there are pair brackets in link url or image src (#1308)
- Fixed update paragraph menu item `task list` error (#1331)
- Fixed #1299 add system emoji fallback fonts (#1348)
- Numbered list styles change when exporting PDF (#1145)
- Fixed error with text input (#1324)
- Fixed delete unintended content when <> exists (#1336, #1366)
- Fixed new check list items are already checked (#1267)
- Fixed the last empty line in code block disappear (#1265)
- Fixed linked images are not rendered (#1297)
- Fixed checkbox text not aligned with box (#1135)
- Fixed XSS security vulnerability when parsing inline HTML (#1390)
- Exception when deleting code block identifier (#1231)
- Fixed sidebar overflow due to opened files (#1391)
- Fixed sometimes the table of contents is not cleared after the document is closed (#1249)
- GitHub image uploader cannot be set as default uploader (#1247)
- Fixed Side bar show `html` and `pdf` files when add new `html`, `pdf` files to opened folder (#1401)
- Fixed image is missing if change to source code mode (#1337)
- Fix: #1061 no need to auto pair in inline code (#1423)
- Fix: #1218 backspace error in table cell (#1425)
- Fixed unable to open markdown file by command line (#1429)
- Fix: #1418 Set file watch option usePolling to true on macOS (#1430)
- Fix the download section anchor @heytitle (#1440)
- Fix: wrap long lines and a little bit of padding for pre element (#1470)
- Regression: math block edit and preview box (#982)
- Cannot reach first line of code block (#1460)
- Failure when writing HTML in preview editor (#1464)
- Backspace key error when cursor at the beginning of header (#1509)
- Fix some grammar or spelling errors (#1524)
- Content is still editable when dialog is shown (#1489)
- Fixed error: Cannot read property 'webContents' of undefined (#1508)
- Document can't be exported when inline formulas are in other blocks than paragraph (#1522)
- Wrong task-list item alignment (#1540)

## 0.15.1

v0.15.1 is an unplanned release to fix a XSS security vulnerability.

**:beetle:Bug fix**

- **Fixed a XSS security vulnerability when parsing inline HTML (#1390)**
- Fixed portable mode detection if current working directory don't match the application directory (#1382)
- Fixed exception in main process due to file watcher (#1284)
- Added emoji fallback fonts for macOS and Windows too (#1299)
- Fixed RegEx for recommend title (#1128)

## 0.15.0

**:warning:Breaking Changes:**

- `preference.md` is deprecated and no longer supported. Please use the GUI.
- Removed portable Windows executable. NSIS installer can now be used to install per-user (without administrator privileges) or machine wide.
- Added portable zip archive for both x86 and x64 Windows.
- Changed `viewToggleFullScreen` and `windowCloseWindow` key bindings to `windowToggleFullScreen` and `fileCloseWindow`.
- Removed `viewChangeFont` key binding.
- MarkText is now single-instance application on Linux and Windows too.

**:cactus:Feature**

- feat: add underline format (#946)
- Added GUI settings (#1028)
- The cursor jump to the end of format or to the next brackets when press `tab`(#976)
- Tab drag & drop inside the window
- add tab scrolling and drag&drop (#953)
- Support to replace the root folder in a window
- Second-instance files and directories via command-line are opened in the best window
- MarkText can use a default directory that is automatically opened during startup (#711)
- New CLI flags: `--disable-gpu`, `-n,--new-window` and `--user-data-dir`
- Find in files use ripgrep as searcher.
- You can know automatically save your document after a predefined intervall.
- feat: support prism language alias (#1031)
- Allow to set editor line width ~~and window zoom~~ (disabled due #1225) (#1092)
- feat: add click delete url to clipboard when upload image to SMMS (#1173)

**:butterfly:Optimization**

- optimization of cursor, and fix some cursor related issues (#963)
- Rewrite `select all` when press `CtrlOrCmd + A` (#937)
- Set the cursor at the end of `#` in header when press arrow down to jump to the next paragraph.(#978)
- Improved startup time
- Replace empty untitled tabs (#830)
- Editor window is shown immediately while loading
- Adjust titlebar title when using native window to not show a duplicate title
- Added `Noto Color Emoji` as default emoji fallback font on Linux to display emojis properly.
- feat: add two event focus and blur of muya (#1039)
- opti: add katex css only when there is math fomular in export html (#1038)
- Refactor inline image to support paste/drop image (#1028)
- opti: insert last paragraph when the last block is table, code block or no-empty paragraph (#1069)
- Opti: update TOC if needed (#1088)
- feat: scroll to cursor when switch between tabs (#1089)
- add: auto save with delay (#1093)
- Opt-in uploader services and add legal notices (#1113)
- Add ripgrep as find in files backend (#1086)

**:beetle:Bug fix**

- Fixed some CommonMark failed examples and add test cases (#943)
- fix: #921 reference link render error (#947)
- fix: #926 summary element can not be click (#948)
- fix: #870 list parse error (#964)
- Fixed some bugs after press `backspace` (#934, #938)
- Changed `inline math` vertical align to `top` (#977)
- Prevent to open the same file twice, instead select the existing tab (#878)
- Fixed some minor filesystem watcher issues
- Fixed rename filesystem watcher bug which lead to multiple issues because the parent directory was watched after deleting a file on Linux using `rename`
- Fixed incorrect file content after a watched file was edited externally (#1043)
- fix: toc content vanish bug (#1021)
- fix paragraph turn into list bug (#1025)
- fix: #1018 paste error when the lastblock is html block (#1042)
- fix: parse inline syntax error (#1072)
- fix: insert image by image uploader, but can not copy and paste, because it is render the local url (#1070)
- Fix: #1045 can not select all content in source code mode (#1085)
- fix: TOC level error (#1087)
- fix watcher out of range exception (#1095)
- Opti: image icon style (#1098)
- delete image triggers muya change (#1125)

**:warning:Breaking Development Changes:**

- Environment variable `MARKTEXT_IS_OFFICIAL_RELEASE` is now `MARKTEXT_IS_STABLE`
- Renamed npm script `build:dir` to `build:bin`

### 0.14.0

This update **fixes a XSS security vulnerability** when exporting a document.

**:warning:Breaking Changes:**

- Minimum supported macOS version is 10.10 (Yosemite)
- Remove `lightColor` and `darkColor` in user preference (color change in view menu does not work any, and will remove when add custom theme.)
- We recommend user not use block element in paragraph, please use block element in html block.

_Not Recommended_

```md
foo<section>bar</section>zar
```

_Recommended_

```md
<div>
  foo
  <section>
    bar
  </section>
  zar
</div>
```

**:cactus:Feature**

- Improve exception and error handling
- Support for user-defined titlebar style
- Support to open files in a new tab instead a new window (#574)
- Add inline math to format menu and float box (#649)
- GTK integration (#690)
- Add recently used directories to recently opened files (#643)
- Making images display smaller (#659)
- Open local markdown file when you click on it in another tab (#359)
- Clicking a link should open it in the browser (#425)
- Support maxOS `dark mode`, when you change `mode dark or light` in system, MarkText will change its theme.
- Add new themes: Ulysses Light, Graphite Light, Material Dark and One Dark.
- Watch file changed in tabs and show a notice(autoSave is `false`) or update the file(autoSave is `true`)
- Support input inline Ruby charactors as raw html (#257)
- Added unsaved tab indicator
- Add front Menu by click the front menu icon (#875)
- Support diagram: [flowchart](https://github.com/adrai/flowchart.js), [vega-lite](https://github.com/vega/vega-lite), [mermaid](https://github.com/knsv/mermaid), [sequence](https://github.com/bramp/js-sequence-diagrams) (#914)
- Support create indent code block in preview mode.(#920)

**:butterfly:Optimization**

- Respect existing image title if no source is specified (#562)
- Separate font and font size for code blocks and source code mode (#373, #467)
- Opened files and opened directories/files can now be folded (#475, #602)
- You can now hide the quick insert hint (#621)
- Adjusted quote inline math color (#592)
- Fix inline math text align (#593)
- Added MIME type to Linux desktop file
- What is the character and number of left-top? (#666)
- Inserting Codeblock should automatically set cursor into language field (#684)
- Upstream: prismjs highlighting issues (#709)
- Improvements for "Open Recent" (#616)
- Make table of contents in sidebar collapsible (#404)
- Hide titlebar control buttons in custom titlebar style
- Corrected hamburger menu offset
- Optimization of inline html displa, now you can nest other inline syntax in inline html(#849)
- Use CmdOrCtrl + C/V to copy rich text to `word`(Windows) or `page`(macOS) (#885)

**:beetle:Bug fix**

- Fix dark preview box background color (#587)
- Use white PDF background color (#583)
- Fix document printing
- Restore default MarkText style after exporting/printing
- Prevent enter key as language identifier (#569)
- Allow pasting text into the code block language text-box (#553)
- Fixed a crash when opening a directory with an unknown file extension
- Fixed an issue with `Save all` and `Delete all` buttons in the side bar
- Fixed exception when exporting a code block (#591)
- Fixed recommended filename
- Fixed multiple sidebar issues
- Fixed wrong font and theme when opening a directory (#696)
- Switching to another tab will now work in source-code mode too (#606)
- Fixed forced line break in a list is display wrong. (#672)
- Relative images are broken after exporting (#678)
- Unable to paste text in table cell(#670)
- Wrong padding when copy loose list to tight list(#706)
- Display Autocompletion in inline math(#673)
- Unable to export a document when the language identifier is undefined(#591)
- Incorrect rendering of pipe in code block within table(#660)
- Using extended code identifiers breaks code blocks (#697)
- Renderer exception when pasting text with new line(s) into a heading (#671)
- Fatal error when a directory is removed (#661)
- Wrong font and theme when opening file/directory (#696)
- Automatically wrap code block lines when printing or exporting as PDF (#710)
- Can't change tab in source code mode (#606)
- Minor checkbox list bug (#576)
- A hard line break followed by a list doesn't work in preview mode (#708)
- Ctrl + X (#622)
- Exception when removing a code block in a specific case (#568)
- List items are always copied as loose list (#705)
- Runtime bug when insert order list by quick insert (#760)
- Image inside HTML is not loaded (#754)
- No space around copy-pasted links (#752)
- Relative image reference in HTML is broken (#782)
- Selection cannot be cancelled by up / down keys (#630)
- Cannot create table while in typewriter mode (#679)
- Emojis don't work properly (#769)
- Fixed multiple parser issues (update marked.js to v0.6.1)
- Fixed nest math block issue (#586)
- Can't make a comma-separated list of dollar ($) amounts (#740)
- Fixed [...] is displayed in gray and orange (#432)
- Fixed an issue that relative images are not loaded after closing a tab
- Add symbolic link support
- Fixed bug when combine pre list and next list into one when inline update #707
- Fix renderer error when selection in sidebar (#625)
- Fixed list parse error [more info](https://github.com/marktext/marktext/issues/831#issuecomment-477719256)
- Fixed source code mode tab switching
- Fixed source code mode to preview switching
- MarkText didn't remove highlight when I delete the markdown symbol like * or `. (#893)
- After delete ``` at the beginning to paragraph by backspace, then type other text foo, the color will be strange, if you type 1. bar. error happened. (#892)
- Fix highlight error in code block (#545 #890)
- Fix files sorting in folder (#438)

### 0.13.65

**:butterfly:Optimization**

- Show tab bar when opening a new tab
- Use default bold (`CmdOrCtrl+B`) and italics (`CmdOrCtrl+I`) key binding (#346)
- Don't show save dialog for an empty document (#422)
- Sidebar and tab redesign
- Calculate artifact checksum after uploading (#566)
- Use `CmdOrCltr+Enter` to add table row below.

**:beetle:Bug fix**

- fix: #451 empty list item error
- fix: #522 paste bug when paste into empty line
- fix: #521
- fix: #534
- fix: #535 Application menu is not updated when switching windows
- fix #216 and #311 key binding issues on Linux and Windows
- fix #546 paste issue in table
- fix: Blank document was always encoded as `LF`
- fix: #541

### 0.13.50

**:cactus:Feature**

- (#421) Add experiment function RTL support (#439)
- feat: #487 Show filename while hovering over marktext file on dock
- feat: export files in file menu
- feat: drag to import
- feat: quick insert paragraph
- feat: inline format float box
- feat: import files: TEX\ WIKI\ DOCX etc
- feat: portable Windows application (#369)
- feat: support search and replace in code block
- feat: support GFM diff in code block
- feat: suppoet quick input html in html block, eg: input div, press `tab` will auto input \<div\><\/div>

**:butterfly:Optimization**

- Update linux documentation and remove snappy build (#381)
- Update Japanese Document Latest Release Update.
- add alfred workflow into readme (#394)
- French translation of README.md (#398)
- optimization: add gauss blur effect when open a modal (#407)
- Improvement math preview styles (#419) (#424)
- Turkish language translation for README.md (#427)
- Improvement: #414 Add functional bracket auto-completion (#428)
- feature: vscode debug config support (#446)
- Exclude hard-line-break from printing. (#454)
- export styled HTML with heading id's (#460)
- opti: #485 Open Project command. Maybe rename to Open folder
- Added Spanish translation (#499)
- feat: add tooltip to editor
- opti: #429 Support DataURL images (#480)
- opti: rewrite image picker
- opti: notify the user about the deletion url of the uploaded image
- rewrite code block, html block, math block, front matter

**:beetle:Bug fix**

- fix download url in docs. (#379)
- fix: #371 wrong paste behavior
- fix: #380 wrong action of list shortcut
- bugfix: inline math style error in list item (#405)
- bugfix: #406 relative image path not display (#411)
- bugfix: #400 (#410)
- fix: wrong mouse click position #416 (#423)
- fix: title bar resizing in north direction (#455)
- fix: #441 #451 empty list item has no paragraph (#456)
- fix: task list item centering (#457)
- fix: #402 table of contents sidebar scroll bug (#461)
- fix: recommend filename can be empty (#462)
- Formatting cleanups (#463)
- Arrow key up/down navigation in a table (#470)
- fix: #481 add missing dot to parser markdown files only (#483)
- fix: YAML frontmatter duplicates a new line on each opening of the file #494
- fix(#431): broken math expression
- fix(#434): no need to auto pair in math block
- fix(#450) style error when render inline math
- fix: #399 #476 #490 math render with style miss
- fix: #393

### 0.12.25

**:cactus:Feature**

**:butterfly:Optimization**

- optimization: #361 easy sidebar toggle (#368)

**:beetle:Bug fix**

- fix: #348 do not export tabs and sidebar when export PDF
- bugfix: #360 No page breaks in PDF export
- bugfix: #167 #357 #344
- fix: #343 Inconsistent color scheme in source code mode (#363)

### 0.12.20

**:cactus:Feature**

- feature: file list in side bar: tree view and list view. #71
- feature: search in project in side bar.
- feature: table of content of the current edit file.
- feature: copy table from Number(MacOs App)
- feature: new file, new directory, copy, cut, paste, rename, remove to trash in side bar.
- feature: save all the opened files and close all the opened files.
- feature: Support reference link. #297
- feature: Support reference image.
- feature: copy table in context menu (#331)
- feature: feedback via twitter
- feature: can use delete key now, #301

**:butterfly:Optimization**

- optimization: rewirte table picker use popper
- optimization: add animation to checkbox when clicked
- Bundle desktop files and resources (#336)
- Rewrite notification (#337)

**:beetle:Bug fix**

- fix: can not copy full link #312
- fix: can not export table markdown #313
- bugfix: #328 source code mode shortcut not work (#332)
- bugfix: copy paste title delete text #321 (#333)
- fix: text cursor skip lines in paragraph #330

### 0.11.42

**:cactus:Feature**

- feature: add editorFont setting in user preference. (#175) - Anderson
- feature: line break, support event and import and export markdown - Jocs
- feature: unindent list item - Jocs
- feature: Support for CRLF and LF line endings
- feature: Click filename to `rename` or `save` in title bar(**macOS ONLY**).
- feature: Support YAML Front Matter
- feature: Support `setext` heading but the default heading style is `atx`
- feature: User list item marker setting in preference file.
- feature: Select text from selected table (cell) only if you press Ctrl+A
- feature: Support Multiple lines math #242
- feature: Support context menu: `copy`, `cut`, `paste`, `insert paragraph`, `edit table rows and columns` #169

**:butterfly:Optimization**

- ATX headings strictly follow the GFM Spec #177 - Jocs
- no need to auto pair when * is to open a list item - Jocs
- optimization: add sticky to block html tag - Jocs
- Add Japanese readme (#191) - Neetshin
- Disable update menu for snap and not supported packages (#196) - Felix Häusler
- Check whether window size is larger than screen size (#192) - Felix Häusler
- Add fallback editor font family (#209) - Felix Häusler
- Use `partialRender` instead of `render` when render the file, this will speed up the render phase.
- optimization: reduce the width of scroll bar in float box.
- Smaller scrollbars and hover color (#245)
- update electron to v2.0.2 [SECURITY]
- Add support for tab indentation (#125)

**:beetle:Bug fix**

- fix: #94 history error
- fix: #213 style error when render math
- fix: the error 'Cannot read property 'forEach' of undefined' (#178) - 鸿则
- fix: Change Source Code Mode Accelerator (#180) - Mice
- fix: #153 Double space between tasklist checkbox and text - Jocs
- fix: #198 navigation in table
- fix: #190 Delete user settings on uninstall (NSIS) (#203) - Felix Häusler
- fix: html block style error when active - Jocs
- fix: PDF Export is contacted by LaTeX hightlight #194
- fix: Table inside a list is not supported #202
- fix: Cannot open file when window is started maximized or in full-screen mode #217
- fix: #243 (#260)
- fix: #232 (#259)
- fix: #251
- fix: #248 dark background disappears when export PDF (#252)
- fix: #231 cut not work in code block
- fix: #274 can not selection codes in code block when the cursor is outside of code block.
- fix: frameless window drag
- fix: #79 detect image type by mime type

### 0.10.21

**:notebook_with_decorative_cover:​Note**

You need uninstall the old version of MarkText before install version 0.10.21, because we changed the AppId when build.

**:cactus:Feature**

- block html #110
- raw html #110
- you can now indent list items with tab key
- auto pair `markdown syntax`, `quote`, `bracket`
- ability to insert an empty line between elements #33
- recently used documents on Linux and Windows (#139)

**:butterfly:Optimization**

- Update third-party packages to the latest version
- Use HTTPS instead of HTTP (#158)
- Add Polish readme (#154)
- Optimization: sanitize html to avoid XSS attack #127 (#132)

**:beetle:Bug fix**

- fix: update outdated preferences on startup #100
- fix: reset modification indicator after successfully saved changes
- fix: disable tab focus
- fix: strong and em parse error #116
- fix horizontal line style #120
- fix user preferences #122
- fix: style error when export PDF/HTML with hr @Jocs
- fix UTF-8 BOM encoding
- fix: #162 support php language
- fix: #152 emoji error
- fix: #149 can not delete code block content

### 0.9.25

**:cactus:Feature**

- display and inline math support #36
- Image path auto complement #96
- Feature: Toggle loose list item in paragraph menu #103
- Add loose and tight list compatibility #74

**:butterfly:Optimization**

- adjust lineHeight and fontSize in typewriter mode
- optimization of output unstylish html @fxha
- Use 'fuzzaldrin' to filter language when insert code block
- Optimization: Obey the GFM and optimization of thematic break update. - Jocs
- Optimization: More than six # characters is not a heading So we don't need to highlight `#` - Jocs
- Optimization: A closing sequence of # characters is optional when write ATX heading - Jocs
- Optimization: watch image path change and rebuild the cache - Jocs
- Update: update vue and snabbdom to the latest version - Jocs
- Optimization: Use 'fuzzaldrin' to filter language when insert code block - Jocs
- Update travis-ci (#92) - Felix Häusler

**:beetle:Bug fix**

- fix: #81
- fix: #55
- fix: #63
- fix: crash on first launch due missing directory (#78, #90, #93)
- fix: #101
- Bugfix: #112 - Jocs
- Bugfix: can not empty the content in source code mode #105 - Jocs
- Bugfix: #107
- fix: #88 (#108) - Felix Häusler
- Allow exiting full screen with maximize button on windows (#109) - Felix Häusler
- Bugfix: Caret can not move right when it's at the end of math format. #101 - Jocs

### 0.8.12

**:cactus:Feature**

- Add user preferences in `MarkText menu`, the shoutcut is `CmdorCtrl + ,`, you can set the default `theme` and `autoSave`.
- Add `autoSave` to `file menu`, the default value is in `preferences.md` which you can open in `MarkText menu`. #45
- Add drag and drop to open Markdown file with MarkText @fxha
- User setting: fontSize, lineHeight, color in realtime mode.
- Move your file to other folder @DXXL
- Rename filename

**:butterfly:Optimization**

- Theme can be saved in user preferences now #16
- Custom About dialog @fxha

**:beetle:Bug fix**

- fix: prevent open image or file directly when drag and drop over MarkText #42
- fix: set theme to all the open window not just the active one.
- fix: set correct application menu offset on windows #44
- fix: Missing preferences menu in Linux and Windows. @fxha

### 0.7.17

**Features**

1. Check for updates..., and auto update when update available.(Still need signature...:cry:)

2. Insert Image: ( In edit menu )

   - absolute path

   - relative path

   - Upload Image to cloud

3. Add file icons to languages when create code block or change language in code block.

**Bug fix**

1. It's hard to focus the input in code fence.

2. When input the language in code block, click the language item will not cause hide the float box.

3. other bugs in code block.

4. Windows user can not use open with feature.

5. The menu disapear in Linux sysyem.

6. Fix the bug that the language highlight disapear when open markdown file with code block

7. remove the symbol in output styled html. #41

8. escape the raw Markdown when open the markdown file. #37

**Optimization**

1. allow user to change install directory on windows.

2. Show notification when output HTML and PDF successfully.

3. update css-tree to latest version.

4. Add lineWrapping is true to codeMirror config

### 0.6.14

**Features**

- Add **dark** theme and **light** theme in both realtime preview mode and source code mode.

- Insert `doutu` into the document, use CMD + / to open the panel.

**Optimization**

- Customize the scroll bar background color and thumb color.

- Add collection of doutu.

- Add History search word of doutu.

**Bug fix**

- Fix bug when search key in code block will cause the search input lose focus.

- Fix the bug the editor will lose cursor after input Chinese.

### 0.5.2

**Features**

- Add Typewriter Mode, The current line will always in the center of the document. If you change the current line, it will be auto scroll to the new line.

- Add Focus Mode, the current paragraph's will be focused.

- Add Dark theme, Light theme.

**Optimization**

- Optimize the display of path name and file name in title bar.

- Eidtor will auto scroll to the highlight word when click Find Prev or Find Next.

**Bug fix**

- Set back the cursor when mode change between source code mode and normal mode

### 0.4.0

**Feature**

- Search value in document, Use **FIND PREV** and **FIND NEXT** to selection previous one or next one.

  Add animation of highlight word.

  Auto focus the search input when open search panel.

  close the search panel will auto selection the last highlight word by ESC button.

- Replace value

  Replace All

  Replace one and auto highlight the next word.

**Bug fix**

- fix the bug that click at the edge of code block will caused the code block does not be focused.

**Optimization**

- Optimize the display of word count in title bar. we also delete the background color of title bar to make it more concise.

- Customize the style of checkbox in Task List Item.

- Change the display of Insert Table dialog.

### 0.3.0

**Features**

- Export PDF

**Bug fix**

- fix the bug that editor can only print the first page.
