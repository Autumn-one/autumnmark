# Theme interaction and sound

In **Preferences → Theme**, apply an illustrated theme or a custom theme with an experience preset. Interaction and audio settings belong to the selected theme ID. A duplicate starts with quiet defaults. The ordinary motion controls still govern the continuous title and background animation.

Click the right side of the first level-one heading to play a scene. For 山河两断, click the river three times and wait for the last stone to land. Switch to 和解之印 and click the two banks in either order. A stone from the previous scene joins the two lights. The crossing is remembered in the current window until the reunion finishes.

The bottom bar speaker toggles sound. The arrow opens the mixer. **Play line** works even with the master switch off. To let a scene speak when it finishes, enable sound and choose **Voice and playback → Play voice → After a scene**. Automated narration has a 15-second cooldown. The optional writing effects respond to completed tasks, a new first heading, saves and 1,000-character milestones. The **Scenes, entry and milestones** voice setting includes the milestone line.

## Creating a theme

Choose a preset above the Theme Studio preview. Automatic uses the base theme. Saving or exporting a theme preserves the optional `experience` field. Its value must be a featured ID listed in `src/common/theme.ts`. Theme authors can reuse a preset with different CSS. The preset supplies interaction behavior, clips and subtitles. The base still supplies the artwork.

For example, these fields select the pine preset and offer a downloadable ambient track in a catalog theme. Replace the example digest with the SHA-256 of the published file.

```json
{
  "experience": "pine-ink",
  "soundPack": {
    "ambient": {
      "path": "themes/pines/1/creek.ogg",
      "sha256": "0000000000000000000000000000000000000000000000000000000000000000"
    }
  }
}
```

Each pack can supply one or more of `music`, `ambient`, `effects` and `voice`. Use relative catalog paths ending in `.ogg`, `.mp3` or `.wav`, with letters, digits, underscores and hyphens in each path segment. Each remote file is limited to 12 MiB. Update the theme JSON digest in the catalog after adding the pack. Only publish files you can distribute.

A user installs the theme first, then selects **Download audio pack** in that theme’s mixer. The main process fetches files from the catalog origin, checks their digests and passes bytes through typed IPC. Preview frames keep their media restriction. They can send named cues to the owning renderer.

The folder controls in the mixer accept local recordings up to 32 MiB each. Music and ambience loop for up to 30 minutes per track. Effects can last up to 8 seconds and speech up to 60 seconds. Imported tracks stay on this device in IndexedDB. Removing a track restores the built-in sound. Chinese lines use bundled recordings. Japanese and English use local speech voices when available.

## Extending a preset

Add a scene in `registry.ts`, its short Chinese recording and any new audio files to `../themeAudio/sounds`. The bundled recordings are original AI-generated audio made with Sound for AutumnMark. Themes share instrumental music, ambient loops and effects. Each theme has a spoken line, and all themes share the milestone recording. Only compressed playback files belong here.

The renderer owns playback for the entire window. Each editor pane owns its transient canvas and input listeners. Keep the canvas outside the editable document, ignore selections and controls, and release listeners, callbacks and animations on disposal. Run the desktop unit and Playwright specs named `theme-experience.spec.ts` after changing the registry or playback rules.
