# Image support

By default, AutumnMark embeds pasted and dropped images as Base64 in the Markdown file. You can change this in **Preferences → Images & export → Image**.

### Upload to cloud using selected uploader

Please see [here](IMAGE_UPLOADER_CONFIGRATION.md) for more information.

### Move to designated local folder

With `imageInsertAction=folder`, inserted local image files and binary images are copied into the configured directory. Remote URLs are kept as URLs. The destination can be relative for saved documents.

**Prefer relative assets folder:**

Enable this option to use a relative destination for local copies associated with a saved document. Choose `imageRelativeDirectoryBase=file` to anchor the directory next to the document or `folder` to anchor it at its project root. You can specify the path via the _relative image folder name_ text box and include variables like `${filename}` to add the file name to the relative directory. For unsaved documents, copies use the configured global image folder instead. If the folder base is selected but no matching project root contains the file, MarkText falls back to the document directory. `${filename}` expands to the document name without its extension.

Note: The assets directory name must be a valid path name and MarkText need write access to the directory.

Examples for relative paths:

- `assets`
- `../assets`
- `.`: current file directory
- `assets/123`
- `assets_${filename}` (add the document file name)

### Keep original location

Existing path strings are kept unchanged. Binary images, including pasted clipboard images, are written to the configured image folder; a saved document can use its configured relative image folder.

### Embed in Markdown

Both embedding options keep the original image bytes in the Markdown file, so you can move the `.md` file on its own. AutumnMark downloads web images so you can view them offline.

- **Embed in Markdown (Base64)** writes standard image data URLs. Choose this when sharing with other editors that support data URLs.
- **Compact embed (AutumnMark)** stores images as lossless `am3:` strings when you save. AutumnMark writes the file in UTF-16LE. Other editors may show encoded text in place of the picture.

The setting applies to new images in both editing modes. Previously saved images keep their format. To change the images already in a file, use the [conversion dialog](#convert-images-and-videos).

Pasting Markdown such as `![map](images/map.png)` or `<img src="images/map.png" width="240">` also embeds the images in both editing modes. Relative paths use the folder of the Markdown file you are editing. You can continue typing while web images download. Longer pastes show an image count in the bottom corner. If an image cannot be read, its original link stays in the document.

Click an embedded image to open **Image preview**. Scroll to zoom, drag the image to pan at any zoom level, or select **Fit to window**. Drop or paste an image into the preview to replace it.

**Embedded source** shows how the picture will be saved. For compact images, the **AM3** view shows the read-only `am3:` string even before the first save. Switch to **Base64** to copy or edit the data URL. Switching views leaves the storage format unchanged. Select **Apply changes** to update the image. Each replacement can be undone, including after the preview closes.

Long AM3 strings and Base64 data for images of 8 MiB or more have a shortened, read-only preview. Choose **Copy** for the full source or **Replace** to choose another image.

Right-click the image in either editor to copy it as PNG, JPEG, or a data URL. **Save image as…** exports a copy.

Drag an image from the document into a file manager or an application that accepts dropped files. In the preview, **Drag original out** works at any zoom level. The exported file retains the original format.

### Convert images and videos

To change one picture, right-click a linked or embedded image and choose **Convert image**. You can also right-click an embedded image in its preview or in source mode. Choose **Image storage** or **Image format**, then confirm. Only the selected occurrence changes, even when several pictures use the same source. Undo restores the previous reference and keeps any file you created or uploaded.

Right-click a Markdown file, folder or project root in the sidebar and choose **Batch convert images and videos**. A folder scan includes its subfolders.

For one document, right-click an empty area in the editor or the document's tab and choose **Convert images and videos**. You can also open the same dialog from the image status button in the lower-right corner, even when all images are embedded.

Under **Image storage**, choose where to keep the images. The dialog counts the changes needed for that destination. Review the counts before confirming.

- **Embed as Base64** brings local and web images into the document and converts compact images to standard data URLs. The resulting Markdown uses UTF-8.
- **Compact embedding** brings local and web images into the document and converts Base64 images to AutumnMark’s lossless format. The resulting Markdown uses UTF-16LE with a byte order mark. Other editors may show encoded text in place of the picture.
- **Local relative paths** saves copies of embedded, local and web images beside each Markdown file. The dialog shows the destination folder. It defaults to `assets/` and supports a relative subfolder name such as `${filename}.assets`. Move this folder with the document to keep the links working.
- **Hosted images** uploads local and embedded images through PicGo, PicList or your upload script and replaces the references with the returned web URLs. Existing web links stay unchanged. If the uploader is unavailable, follow the link in the dialog to configure it.

With either embedding option, you can select **Embed videos as Base64** when the scan finds video links. To embed only videos, clear **Images**. Changing image storage preserves the original image bytes.

To change the image format, open **Image format** and choose **PNG**, **JPEG** or **WebP**. AutumnMark converts linked and embedded still images and embeds the results. It keeps the originals for animations, vector images and other inputs it cannot safely convert to a still image.

For document and folder conversions, save pending edits before changing how embedded images are stored. These conversions update saved Markdown files in place. A document containing any compact pictures uses UTF-16LE even when other pictures use Base64. If an image cannot be read or uploaded, its original reference stays in the document. Review any reported issues before trying again.

AutumnMark reuses unchanged compact images when you save. Editing text or rearranging pictures does not require compressing those pictures again. When you open a document with several compact images, AutumnMark loads previews as you scroll. The first view of a large picture may take a moment.

Large pictures are stored in checked chunks inside the same Markdown file. You can move the saved file without copying any other files. Leave disk space for the local image cache and a temporary copy of the file during saves and conversions. Copying a full Base64 URL still depends on the system clipboard.

To make a separate copy of an image file, right-click it in the sidebar and choose **Convert images to**. This creates a PNG, JPEG or WebP next to the original. The sidebar image menu also lets you copy a Base64 data URL or insert the image into the active document.

## Video files

Use **Format → Insert video…**, drop a video file into the editor, or paste one from the clipboard. By default the document references the video file. If the clipboard supplies only video data or a temporary copy, choose where to save it so the reference continues to work. Enable **Preferences → Video → Embed videos as Base64** to store new videos inside the Markdown file. This setting applies independently of the image setting.

Hover over a video in the editor to play, pause, seek, or enter fullscreen. In compact mode, **Maximum video height (px)** scales the player proportionally. By default, compact mode limits only code blocks to 12 lines. Image and video height limits are both 0.

Click the filename beneath the player to open the preview. The source tab lets you edit Base64 for smaller embedded videos. Right-click to copy the video as a file, save it in its original format, replace it, or switch between an embedded video and a local file reference. Drag the filename, or use **Drag original video out** in the preview, to drop a copy into another application. Playback depends on the codec available in the desktop player.

For local videos of 32 MiB or more, the editor streams the original bytes into the Markdown file when you save. You can move the Markdown file alone and reopen it in AutumnMark. The source tab shows the video size for these attachments. Use **Replace** to change the video.

## Media viewer

In the WYSIWYG editor, Command-click an image on macOS or Ctrl-click it on Linux/Windows to open the media viewer. The image preview action also opens this viewer. Rendered diagrams also have a **View** action in their hover toolbar. Use the mouse wheel or the zoom buttons to zoom, and drag to pan.

The viewer supports <kbd>+</kbd>/<kbd>-</kbd> for zoom, <kbd>0</kbd> to fit, <kbd>1</kbd> for actual size, arrow keys to pan, and <kbd>Esc</kbd> to close. Diagram controls offer PNG export and, when available, SVG export, plus copying as a PNG. Available actions depend on the content being viewed.

PlantUML diagrams use the server configured by `plantumlServer` in Preferences → Markdown. The default is `https://www.plantuml.com/plantuml`; choose your own HTTP(S) endpoint to use another server. Rendering sends the encoded diagram source to the selected server.
