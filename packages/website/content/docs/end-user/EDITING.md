# Editing in Depth

Let us take a look at the realtime editor and editing features.

## Text manipulation

MarkText shows you formatted text in realtime, where you can simply write and edit text, as well as use markdown syntax. To improve your writing efficiency there are a lot of key bindings for better text manipulation. In the preferences you can control the editor settings such as font settings, autocompletion and line width.

## Table of contents

Put `[TOC]` in its own paragraph, with a blank line above and below it. The editor and split preview show a table of contents that updates as you edit headings. Click an entry to jump to its heading, or click the arrow beside it to collapse or expand its subsections. Click the title in the editor to edit or delete the marker.

The Markdown file keeps the marker. Chapter numbers and folding are for display only. HTML and PDF exports show all sections expanded at the marker's position. In the **Table of Contents** tab of the export dialog, you can change the title or exclude level-1 headings. Use inline code or a fenced code block to show `[TOC]` literally.

## Selections

You can select text with your mouse cursor, double click on a word or use the keyboard <kbd>Shift</kbd>+<kbd>Arrow Keys</kbd>.

**Format overlay:**

The format overlay is a pop-up that automatically appears when you're selecting text. You can easily transform text and inline markdown, and remove formatting.

- Bold
- Italics
- Underline
- Strikethrough
- Highlight (when enabled in Markdown preferences)
- Text and background colors
- Inline code
- Inline math formulas
- Create link
- Create image
- Remove formatting

Further overlays are available for emojis, links, images and tables.

![](../assets/marktext-format-popup.png)

## Deleting

Do you want to delete headings, lists or tables? Just select the area and press backspace.

## Brackets and quotes autocompletion

You can configure MarkText to autocomplete markdown syntax, brackets and quotes. These options are enabled by default. Pair insertion depends on the cursor context, such as surrounding characters and whether the cursor is inside code or math.

## Links

Links are displayed by default as normal text, but if you click on a link it is shown as a markdown link with title and URL, as shown below:

![](../assets/marktext-link-preview.png)

## Formatting

MarkText parses and exports Markdown using Muya, with CommonMark/GFM syntax and optional extensions controlled by preferences. Some settings, such as list indentation, can be controlled via preferences.

## Editing features

#### Quick insert

When you start a new line, just type / to access a pop-up with all available markdown features. At this point, you can choose an entry and the line is transformed into the selected attribute.

![](../assets/marktext-quick-insert.png)

#### Line transformer

You can transform a line into another type by clicking on the highlighted icon in the image below and select `Turn Into`. Furthermore, you can duplicate the selected line, create a paragraph after the selected block or delete the line.

![](../assets/marktext-line-transformer.png)

#### Table tools

In the visual editor or split view, select **Table** beside **Footnote** on the top formatting toolbar. Choose the number of rows and columns, then confirm. The table replaces an empty paragraph or appears below a paragraph that contains text.

It's sometimes hard to write and manage tables in markdown. In MarkText you can press <kbd>CmdOrCtrl</kbd>+<kbd>Shift</kbd>+<kbd>T</kbd> to get a table dialog and create a table with variable row and column count. Both row and column count can be changed via the table tools (first icon above the table) later if necessary. You can apply inline formatting in a table cell and align the text via table tools at the top of the table.

**Insert and delete rows and columns:**

You can insert or delete a new row or column by clicking on an existing cell and clicking on the menu on the right side for rows or bottom for columns.

**Merge and split cells**

Drag across a rectangle of cells, then right-click inside the selection and choose **Merge Cells**. Only the top-left cell is shown. Right-click it and choose **Split Cells** to reveal the other values. Those values remain in the Markdown file and are visible to anyone who reads the source or opens the file in an editor that ignores the layout comment.

```markdown
<!-- table-layout: merge="A1:C1,A3:A4" -->

| Sales |       |       |
| ----- | ----- | ----- |
| Group | Item  | Count |
| Fruit | Apple | 10    |
|       | Pear  | 12    |
```

The first range spans the three header cells. The second spans the two fruit rows. Columns run from A through Z, then AA, AB and so on. Row 1 is the header. The delimiter line does not count as a row. Use a comma between ranges and keep them within the table without overlaps. You can include `merge` alongside `col-widths` and `row-min-heights` in the same comment.

Inserting a row or column inside a merged area extends it. Deleting a row or column removes its values and shrinks the area. Split the cells first if you need to move a row or column that would break a merged area apart.

**Move rows and columns**

Drag the handle below a column or to the right of a body row. The line marks where the column or row will land. The header stays at the top, and column headings move with their columns.

**Resize rows and columns**

Drag the table’s right or bottom edge to change its overall width or height. Columns or rows scale in proportion to their starting sizes until they reach their minimum. Drag an internal divider to transfer space between the two adjacent columns or rows while keeping the table’s overall size fixed. Each row needs enough height for its text. If both rows already fit their content tightly, drag the bottom edge down first to make room. Double-click a cell’s right or bottom edge to restore automatic sizing for that column or row.

Custom sizes are saved above the table in an HTML comment such as `<!-- table-layout: col-widths="1:100%,3:240" row-min-heights="2:64" -->`. Positions start at 1 and include the header as row 1. Widening the table to fill the content area saves a `100%` column that takes up the remaining space when the editor width changes. Other sizes are saved in CSS pixels. Omitted positions use automatic sizing. Resetting all column widths restores the theme’s default.

![](../assets/marktext-table_drag_drop.png)

![](../assets/marktext-table-gif.gif)

#### Image tools

MarkText provides an image viewer and a pop-up to select and label images. You can resize images using the image handles; changes are applied in realtime. By clicking on an image or writing `![]()` a pop-up automatically appears that allows you to select an image from disk, or paste a path or URL. Images can be automatically uploaded to cloud, or copied into a configured local folder. Even pasting images that are not located on disk is supported and these images are stored in the background. In addition, you can control the image alignment whether inline, left, centered or right.

![](../assets/marktext-image-viewer.png)

![](../assets/marktext-image-popup.png)

#### Emoji picker

Instantly add emojis to your markdown document without long searches. While typing, the application automatically refreshes the list of available emojis.

![](../assets/marktext-emoji-picker.png)

#### Focus mode

The focus mode will help you to focus on the currently line only by fading out other lines. To activate the focus mode, simply press <kbd>CmdOrCtrl</kbd>+<kbd>Shift</kbd>+<kbd>J</kbd>.

![](../assets/marktext-focus-mode.png)

#### Typewriter mode

In typewriter mode, the cursor is always keep in the middle of the editor.

## File encoding

MarkText tries to automatically detect the encoding and byte-order mark (BOM) of a file upon opening it. New documents use the configured default encoding (UTF-8 by default). Opening an existing file first checks for UTF-8/UTF-16 byte-order marks. If automatic guessing is disabled, files without a recognized BOM are decoded as UTF-8; with guessing enabled, valid UTF-8 is preferred before trying the legacy-encoding detector. The currently used encoding can be shown and changed via command palette.

## Line endings

MarkText detects LF and CRLF line endings when loading files and uses LF internally. Change the selected save line ending through the command palette.

## Find and replace

**Inside the editor:**

To quickly find a keyword in your document press <kbd>CmdOrCtrl</kbd>+<kbd>F</kbd> to open the search pop-up. Now you can search for text or replace the given keyword.

**Search in opened folder:**

Open find in files from the sidebar or press <kbd>CmdOrCtrl</kbd>+<kbd>Shift</kbd>+<kbd>F</kbd>. Enter a keyword and choose search options such as regular expressions and case matching. Search respects the exclusions, ignore-file, hidden-file and size settings documented in [Preferences](PREFERENCES.md).

In the 0.24.0 development version, search covers all available sidebar folder roots. Unavailable roots are excluded until they can be reopened.

## Headings and document navigation

Since 0.23.0, headings in the WYSIWYG editor have a fold control. Click it to hide the section beneath the heading, including deeper headings, up to the next heading of the same or a higher level. Click again to expand it. Folding changes the view only: it does not remove text from saved Markdown or exports.

Open the **Outline** tab in the sidebar to browse the current document's headings. Select a heading to jump to it. Use <kbd>CmdOrCtrl</kbd>+<kbd>K</kbd> to switch between **Outline** and **Files**. See [Basics](BASICS.md) for sidebar controls, Reading Mode and document statistics.

In either editing mode, drag a heading onto the top half of another outline row to place its section before that heading. Drop on the bottom half to place it after the entire target section. The insertion line marks a valid destination. Body text, code and subordinate headings move together, keeping their heading levels. Undo restores the previous order in one step.

To link to a heading, select the link text and choose **Format → Hyperlink**. In the destination, type `#` followed by part of the heading, or type a relative path such as `guide.md#setup` for a heading in another file. Use the arrow keys and Enter to select a result, or Escape to dismiss the list. The same suggestions appear when typing a Markdown link in source mode.
