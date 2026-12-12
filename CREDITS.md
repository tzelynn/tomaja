# Credits

- **Stroke order:** [KanjiVG](https://kanjivg.tagaini.net/) release `r20260714`, © Ulrich Apel, CC BY-SA 3.0.
  `scripts/build-strokes.ts` extracts the stroke paths for the kana in `content/`; the derived files in
  `/strokes/*.json` are published under the same licence.
- **Japanese font:** [Klee One](https://fonts.google.com/specimen/Klee+One) SemiBold, © Fontworks Inc., SIL Open Font
  License 1.1, subset at build by `scripts/subset-font.ts`. A textbook-style face, so printed kana match handwriting.
- **Latin font:** [M PLUS Rounded 1c](https://fonts.google.com/specimen/M+PLUS+Rounded+1c) (Medium and ExtraBold),
  SIL Open Font License 1.1, subset at build by `scripts/subset-font.ts`.
- **Scheduler:** [ts-fsrs](https://github.com/open-spaced-repetition/ts-fsrs) v6 (FSRS-7), MIT.
- **Audio:** human recordings from [Lingua Libre](https://lingualibre.org/) on Wikimedia Commons
  ([Category:Lingua Libre pronunciation-jpn](https://commons.wikimedia.org/wiki/Category:Lingua_Libre_pronunciation-jpn)),
  mostly by speaker Fukujinzuke (CC BY 4.0), some by other speakers (CC BY 4.0 / CC BY-SA 4.0 / CC0).
  `content/audio/manifest.json` records the speaker, licence and Commons file page of every clip. Clips were
  trimmed and re-encoded to AAC by `scripts/fetch-commons-audio.ts`; CC BY-SA clips stay under CC BY-SA.
  Readings with no recording use VOICEVOX if generated (credit the character as its terms require,
  e.g. `VOICEVOX:<name>`, here and in the app), otherwise the device's Japanese voice.
