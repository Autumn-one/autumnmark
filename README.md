<p align="center"><img src="docs/assets/logo-small.png" alt="AutumnMark" width="80" height="80"></p>

<h1 align="center">AutumnMark</h1>

<p align="center">A desktop Markdown editor — single-file embedded images &amp; Excalidraw drawings, gracefully degrading extended syntax, and interactive animated themes.</p>

<p align="center">
  <strong>English</strong> · <a href="README.zh-CN.md">简体中文（中文 README）</a>
</p>

<p align="center">
  <a href="https://autumn-one.github.io/autumnmark/">Website</a> ·
  <a href="https://github.com/Autumn-one/autumnmark/releases/latest">Download</a> ·
  <a href="https://github.com/Autumn-one/autumnmark/releases">Releases</a> ·
  <a href="docs/examples/ridge-notes.md">Sample Document</a>
</p>

![Live interactive demo of AutumnMark: Pine Ink cover animation, Content Tabs, artistic text selection, live embedded Excalidraw canvas inside a single .md file, and switching to the dark Night Orbit theme with orbital pointer gestures.](docs/assets/autumnmark-showcase.webp)

<p align="center">
  <em>Recorded live in AutumnMark — Pine Ink (light) &amp; Night Orbit (dark) original animated themes, live Excalidraw editing, Content Tabs, and artistic text selection.</em>
</p>

<details>
<summary>View 2× Retina static screenshots (Light · Drawing &amp; Enhanced Code Block)</summary>

![Editing a sample field note in AutumnMark with the Pine Ink (松风明月) theme: file, outline, and AI sidebar on the left; content tabs, an embedded elevation profile image, and a fold block in the editor.](docs/assets/autumnmark-pine-ink-2x.webp)

![Embedded Excalidraw drawing and enhanced code block further down the same note: the hand-drawn diagram is stored directly inside the Markdown file and opens for editing on click; the code block shows a centered title (ridge_metrics.py), highlighted lines 2–4, and an expandable preview.](docs/assets/autumnmark-drawing-code-2x.webp)

</details>

<p align="center">
  <a href="docs/examples/ridge-notes.md">View the sample Markdown shown above</a> ·
  <a href="https://autumn-one.github.io/autumnmark/#preview">Switch between Light, Drawing &amp; Code, Source, and Dark views on the website</a>
</p>

## Key Features

- **Interactive Animated Themes &amp; Mouse Gestures**: Go beyond flat palettes with original animated themes (such as _Pine Ink_ and _Night Orbit_), interactive cover scenes, configurable mouse gestures (flick, circle, charge-release, pointer trails), custom artistic text selection, optional ambient audio, and a Custom CSS Theme Studio — with full `prefers-reduced-motion` and one-click off controls.
- **Zero-Image-Host Embedded Images**: Pasted screenshots, local images, and web images are embedded directly into your `.md` file by default for single-file offline reading. Drag to resize, batch-embed images, or right-click anytime to convert back to a local image file.
- **Embedded Excalidraw Drawings**: Type `/excalidraw` to sketch flowcharts and diagrams right inside your document. Drawings are embedded in the single `.md` file by default — click the canvas to edit anytime and drag to resize.
- **Gracefully Degrading Extended Syntax**: Every enhancement builds on standard headings, HTML comments, image links, and fenced code blocks, so opening the file in any other Markdown editor never breaks layout or loses content.
- **Content Tabs · Fold Blocks · Enhanced Code Blocks**: Use `/tabs` for multi-step or multi-platform sections, `/fold` to collapse supporting notes, and fenced code blocks with centered titles, highlighted lines, and drag-resizable preview height.

### What happens if you open the same `.md` in another editor?

| Feature                  | In AutumnMark                                                                        | In Other Markdown Editors                                                                   |
| ------------------------ | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------- |
| **Embedded Images**      | Embedded in a single file by default, collapsed source chips, drag-to-resize         | Displays offline wherever `data:` URLs are supported; right-click to convert to local files |
| **Embedded Drawings**    | Built-in Excalidraw live editing, crisp high-DPI rendering on export                 | Standard image syntax (`.excalidraw` file links also supported), keeping structure intact   |
| **Content Tabs**         | Click tabs to switch between platform steps or waypoint notes                        | Renders every tab sequentially as ordinary headings (`#### \| Title`) with all content      |
| **Fold Blocks**          | Click the title to collapse or expand notes; interactive disclosure in exported HTML | HTML comments stay hidden; headings and body remain completely readable in source order     |
| **Enhanced Code Blocks** | Centered header title, highlighted lines, adjustable preview height                  | Standard fenced code block with syntax highlighting and full source copy preserved          |

## Quick Start: Extended Syntax

### Content Tabs

Type `/tabs` to insert a tab group and click `+` to add tabs, or write standard Markdown directly — any heading inside the group starting with `| ` becomes a tab label:

```markdown
<!-- tabs -->

#### | Cedar Trailhead · 720m

**06:40 · Morning mist clearing** — Visibility is about 50 meters through the pines, with dew still clinging to the needles.

#### | Wind Pass · 1160m

**07:25 · Cloud line converging** — Mist spills down from the eastern slope while sunlight breaks over the western ridge.

<!-- /tabs -->
```

### Fold Blocks

Type `/fold` to wrap a heading and body between two HTML comments. To expand a block by default, use `<!-- fold open -->`:

```markdown
<!-- fold -->

### Why pause ten extra minutes at Wind Pass?

Airflow from both slopes meets right at the saddle. Taking one photo every minute reveals how the cloud line rises and recedes.

<!-- /fold -->
```

### Enhanced Code Blocks

Add `title="filename"`, `{2-4}` for highlighted lines, and `max-lines=5` for preview height on the opening fence — or simply drag the bottom edge of the code block to resize:

````markdown
```python title="ridge_metrics.py" {2-4} max-lines=5
elevations = [720, 1160, 1380]
start, summit = elevations[0], elevations[-1]
gain = summit - start
temp_drop = round(gain / 100 * 0.6, 1)

print(f"Total elevation gain: +{gain} m, estimated summit drop: {temp_drop} °C")
```
````

[Full Extended Syntax Docs](https://github.com/Autumn-one/autumnmark/blob/develop/packages/website/content/docs/end-user/MARKDOWN_SYNTAX.md#content-tabs) · [Image & Media Embedding Guide](https://github.com/Autumn-one/autumnmark/blob/develop/packages/website/content/docs/end-user/IMAGES.md#embed-in-markdown-base64)

## More Desktop Features

- **Themes & Appearance**: Ships with default light (_松风明月_ / `pine-ink`) and dark (_暮紫日记_ / `violet-diary`) themes, plus an online theme catalog and a Custom CSS Theme Studio.
- **Complete Writing Toolkit**: CommonMark & GFM, KaTeX math equations, Mermaid & PlantUML diagrams, drag-resizable and sortable tables, Focus / Typewriter / Reading modes, an AI document sidebar, and HTML / PDF export.

## Download & Local Development

The public source builds a standalone editor. Study and folder sync require the official desktop build and a valid activation. Editing and saving a note in the public build preserves its embedded flashcard data.

Prebuilt releases are available for **Windows x64** (installer and portable ZIP / 7z), **macOS ARM64 (Apple Silicon)**, and **Linux x64**. [Download from Releases](https://github.com/Autumn-one/autumnmark/releases/latest)

```bash
pnpm install            # Install dependencies
pnpm run dev            # Start desktop development mode
pnpm run build:win:x64  # Build Windows x64 installer
```

See the [Contributing Guide](.github/CONTRIBUTING.md) for development conventions and how to contribute.

## Upstream & License

AutumnMark builds on [MarkText](https://github.com/marktext/marktext). We thank the [upstream contributors](https://github.com/marktext/marktext/graphs/contributors) and the authors of the [README translations](docs/i18n/).

AutumnMark is source available under the [Elastic License 2.0 (ELv2)](LICENSE). Upstream code and third-party assets retain their respective licenses. See [NOTICE](NOTICE) for the original MarkText and Muya notices.

## Community & Links

- [LINUX DO](https://linux.do/) — Where possible begins.
