# Theme interaction and sound

In **Preferences → Theme**, apply an illustrated theme or a custom theme with an experience preset. Interaction and audio settings belong to the selected theme ID. A duplicate starts with quiet defaults. The ordinary motion controls still govern the continuous title and background animation.

The Haku, Fujihana, Jujutsu, Hinata, Kimimaro, Valley, After School, Xian Ni and Classic Arcs themes each start with a cycle of five covers. Open **Covers** in the editor footer to select the illustrations in playback order. Keep a single selection to use one cover throughout. Hover a top-level H1 and choose **Change cover**, or select the heading in the menu, to pin one illustration without shifting subsequent headings. **Use document cycle** removes that pin. Choices are local to this device, file path and theme. They never add markup to a document. Identical headings are distinguished by their occurrence in the file.

In **白 · 雾中初雪**, the front portrait starts the cycle. Choose the sixth picture in **Covers** to use the side portrait. **Wind only** hides snow, lighting and bursts for this document while the wind still moves hair and clothing. Click the illustration to strengthen the breeze. The editor’s motion and reduced-motion preferences apply to both views.

In **独战七神**, the three extra covers are optional. Select them in the footer menu to include them in the cycle or pin one to a chapter. **Reset** restores the five main covers. Four-character Chinese titles run vertically while you read and horizontally while you edit.

## Mouse gestures

In **Preferences → Theme → Mouse gestures**, choose which effects to enable for the current theme. **Gentle** reduces their size or particle count. **Off** disables all interactive effects. The same gestures work in the theme preview.

- Hold the left button still for about half a second, then release. The longer you charge, the larger the response. In **湘南夏日**, the ball bounces until you release it to shoot at the hoop.
- Draw a circle without holding a button, flick the pointer, or let it rest. Most themes respond after 2.4 seconds. Drag over an illustration or empty space to draw a temporary trail.
- Scroll in either direction to move the scene. Press the middle button, click the same spot quickly three or five times, or cross the window edge for other animations.
- **Text selection** replaces the solid highlight with a pattern that follows each selected line. In **骨上生花**, bone spires grow above and below the letters. In **白 · 雾中初雪**, frost spreads along the selection. The animation settles when you stop dragging. The pattern stays until you clear the selection. Turning off the effect restores the normal highlight.

In **藤家人头堡**, the shorter 450 ms pause summons a ring of fifteen struggling skulls. Scroll up to raise the pile or down to pull it into the rift. Hold the left button to bind the skulls together and release to scatter them. The middle button surrounds a sword with red lightning and raises the fortress after the blade breaks.

Each featured theme has its own set of drawings in `../themeInteraction/designs`. The registry requires every gesture, including charge release and text selection. The design tests compare paths without colors, and the selection tests check actual pixels in Electron.

## Classic Arcs

Click the right side of a cover to see its scene. Changing the illustration changes the scene. Click in the text for a smaller response. Enable **Pointer trails** and **Writing milestones** independently in the theme settings.

| Theme    | First cover                            | Save effect           |
| -------- | -------------------------------------- | --------------------- |
| 顶上余烬 | Flame breaks the chains                | A boat leaves a wake  |
| 独战七神 | Seven fires descend                    | A vermilion seal      |
| 雨中钟声 | A swinging bell                        | A fading pulse        |
| 金色觉醒 | Golden aura and lightning              | A blue energy beam    |
| 星落桔梗 | A bellflower opens among spirit lights | A white arrow         |
| 一舞惊鸿 | Blue ribbons reflect the moon          | A sword traces a line |

In **一舞惊鸿**, move into the document to draw Tianya and out to sheathe it. Trace a circle with the pointer to summon eight swords around the moon. The formation follows the direction of the circle. You can also hold the left button and draw over an illustration or empty space. Middle-click to call lightning down the blade. Scroll to send three swords in the direction of the wheel.

## Other scenes

In **独战七神**, scroll down to bring seven streaks of fire down on the page, then scroll up to pull them back into the sky. Trace a circle in either direction to close the Xiling altar around three flames. Middle-click to shatter the bone between two golden wings. Open **Covers** in the footer to replay the three effects, slow them down or scrub through each one. The editor uses the **Effects** volume and respects the sound switch.

In **四档 · 路飞** (Gear Fourth), click the right side of a chapter cover for its attack. The five covers use Kong Gun, King Kong Gun, Cannonball, Black Mamba and King Cobra in order. The cover lettering gives way to your own title when you edit the heading or pin a different cover.

Middle-click to activate Gear Fourth. Steam gathers at the pointer, black armor spreads up the forearm and the title rebounds twice. Hold **Shift** while pressing the middle button for the double palm strike, Leo Bazooka.

Click in the document for Kong Gun. Hold for about a second and a half, then release for King Kong Gun. Right-click for Culverin or draw a circle in either direction for Black Mamba. Switching documents releases steam before the next chapter opens. Choose **Covers → Effect gallery** to replay the 21 effects, slow them down or scrub through a strike.

In **剑风传奇** (Berserk), the covers cycle through the Black Swordsman, the Eclipse and the Dream of the Bonfire. Click to swing the greatsword or right-click for the White Hawk’s thrust. Hold and release for the arm cannon, middle-click for throwing knives, or draw a circle to eclipse the sun. Open **Covers** to pin an illustration or replay all 18 effects.

In **双石大战** (Duel of the Two Shi), chapter covers cycle through Clash, Face-off and Double Pupils. Use **Covers** in the footer to pin one to a heading or replay all 18 effects. Click the page to spread Kunpeng's wings, right-click to open the double pupils, or hold and release for a lightning strike. Press the middle button for nine Qilin steps, or trace a circle for ten grottoes. Switching tabs opens and shatters the arena. Turn off **Pause while typing** to see bone runes as you write.

In **魔兵传奇 · 童话之门** (MÄR Heaven), the five covers feature Ginta and Babbo, the gate, magic stones, the chessboard and the ice crown. Click the right side of a cover to trigger its scene. Each top-level H2 gets a numbered shield and one of four illustrations. Clicking the heading sends a ruby along its rule.

Move into the document to open the gate and out to seal it. Switching tabs seals the previous gate and opens the next one. Hold the left button to charge the stones, then release to fire. Middle-click to launch bubbles, double-click for ice, or trace a circle without pressing a button to summon all eight stones. Right-clicking places a knight beside the menu. Completing a task earns a crown and saving returns the stones to their sockets.

In **寄生兽 · 共生** (Parasyte), click the right side of an H1 to play its scene. The five covers show converging pulses, drifting spores, branching nerves, crossing blades and fading signals. Top-level H2s cycle through four margin drawings of Migi. Both ATX and Setext headings count toward the sequence. The numbers and drawings stay out of the Markdown.

Click an H2 to send a pulse along its underline. Hold the mouse button and release to open two blades, or click three or five times for a matching fan of blades. With **Writing milestones** enabled, checking a task stitches a check mark, saving brings two pulses together, and every 1,000 characters releases a ring of spores. Turn off **Pause while typing** to see nerve tips at the caret.

In **无量空处** (Unlimited Void), click a heading cover to play its technique. The chapter’s quotes follow its cover. Click 「苍」, 「赫」 or 「茈」 in the sample to see attraction, repulsion or both combined. The English sample uses 「Blue」, 「Red」 and 「Purple」. **Writing milestones** adds Black Flash on task completion and a seal on save. To see sparks at the caret, also turn off **Pause while typing**. **Full** motion adds stars in the margins and rain over the sidebar.

In **藤花夜行** (Wisteria by Night), click or swipe across the right side of a cover for water, flame, lightning, butterflies or falling wisteria. Chapter accents follow the pinned illustration. Enable **Pointer trails** to light up subheadings on hover. With **Writing milestones** enabled, finishing a checklist leaves a brief vermilion seal. Turn off **Pause while typing** to see small trails at the caret after text input. Composition stays quiet until the input method commits the text.

In **向阳而立** (Facing the Sun), each visible H1 has its own effect. Pin a different cover to switch between golden leaves, lavender ripples, gusts, blue light and paired trails. **Gentle** keeps the effects in the title area. **Full** also adds drifting leaves in the margins and highlights on chapter rules and quotations.

In **向阳而立**, enable **Cover interactions** and click the illustration on the right of any cover. A blue spark carries the twin lions to the open space beside the title. **Click effects** adds a smaller version at the cursor in the document. Choose **Full** under **Interactive effects** to see the eight trigrams around the ring.

In **骨上生花** (Kimimaro), move the pointer to draw a flexible chain of vertebrae or flick it to launch a bone spear. Scrolling raises a wave of spikes in the direction of the scroll. Older spikes sink and fade as new ones rise. Trace a circle to raise a forest of bone beneath a red sun. You can also draw the circle by dragging over empty space.

Click for three claws and a camellia, or double-click a word to raise spires beside the selection. Press the middle button for a camellia among crossed spikes. Hold the left button to wind a red thread around a single spike, then release to launch it. Spikes emerge when the pointer enters a document pane and shatter at the edge when it leaves. Enable **Writing milestones** for crossed blades and a red seal on save.

Click the illustration on the right to play a scene. For the original 山河两断 cover, click the river three times and wait for the last stone to land. Switch to the original 和解之印 cover and click the two banks in either order. A stone from the previous scene joins the two lights. The crossing is remembered in the current window until the reunion finishes.

The bottom bar speaker toggles sound. The arrow opens the mixer. Use the folder next to **Voice recording** to import an original clip. **Play recording** becomes available after import, even with the master switch off. To play the recording when a scene finishes, enable sound and choose **Voice and playback → Play voice → After a scene**. Automatic playback has a 15-second cooldown. The optional writing effects respond to completed tasks, a new first heading, saves and 1,000-character milestones. The **Scenes, entry and milestones** voice setting plays the selected recording at these events.

## Creating a theme

Choose a preset above the Theme Studio preview. Automatic uses the base theme. Saving or exporting a theme preserves the optional `experience` field. Its value must be a featured ID listed in `src/common/theme.ts`. Theme authors can reuse a preset with different CSS. The preset supplies interaction behavior, instrumental music, ambience and effects. The base still supplies the artwork.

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

The folder controls in the mixer accept local recordings up to 32 MiB each. Music and ambience loop for up to 30 minutes per track. Effects can last up to 8 seconds and speech up to 60 seconds. Imported tracks stay on this device in IndexedDB. Removing a music, ambience or effect track restores the built-in sound. The voice channel only plays a recording imported locally or installed from a sound pack. Without a recording, it stays silent and leaves other volumes unchanged. The optional overlay shows the recording name.

## Extending a preset

Pair every 3:1 cover, including the first and optional slots, with a 10:1 panorama in `../themeCovers/art/<theme>-<slot>-wide.webp`. Keep the original composition in the middle for Valley Rift and Valley Reunion, and on the right for the other themes. The editor crops the panorama to the available width and keeps the high-resolution original over it as the anchor for motion and interactions.

Add a scene in `registry.ts` and any new instrumental music, ambient loops or effects to `../themeAudio/sounds`. The tracks are original AI-generated audio made with Sound for AutumnMark. Supply only original recordings for the optional `voice` channel. Themes do not synthesize speech or bundle generated voices.

Run `pnpm themes:index` after editing a featured stylesheet, illustration, font, track or scene assignment. Commit `packages/desktop/featured-themes.json` together with the changed files. The generator increments only affected revisions. Keep the listed file paths stable for existing clients. New dependencies, shared layouts and gesture code ship with the app.

Packaged clients read the public index and assets from this repository's `develop` branch. Development builds read the checkout. The first full preview or application caches verified files under the profile's `featured-themes` directory. Opening the picker or theme settings checks for updates at most once per hour. The manual check in theme settings bypasses that interval. Cached themes keep their installed revision until the user selects **Update**.

The renderer owns playback for the entire window. Each editor pane owns its transient canvas and input listeners. Keep the canvas outside the editable document, ignore selections and controls, and release listeners, callbacks and animations on disposal. Run the desktop unit and Playwright specs named `theme-experience.spec.ts` after changing the registry or playback rules.
