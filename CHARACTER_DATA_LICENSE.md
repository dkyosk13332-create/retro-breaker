# Character data attribution and license

RETRO BREAKER の漢字キャラクターデータ（常用漢字の文字、画数、部首番号）は、次の公開データを基に抽出・加工しています。

- Dataset: [jkindrix/japanese-language-data](https://github.com/jkindrix/japanese-language-data)
- File: `data/core/kanji-joyo.json`
- Upstream data: KANJIDIC2 via [scriptin/jmdict-simplified](https://github.com/scriptin/jmdict-simplified)
- License: Creative Commons Attribution-ShareAlike 4.0 International (CC BY-SA 4.0), subject to the upstream EDRDG license terms.

Required attribution:
> This work uses the JMdict, JMnedict, KANJIDIC2, KRADFILE, and RADKFILE files. These files are the property of the Electronic Dictionary Research and Development Group, and are used in conformance with the Group's license. See https://www.edrdg.org/edrdg/licence.html for license details.

The derived character-data file `src/characters-data.js` is distributed under CC BY-SA 4.0. The game source code is separate from the character dataset.

The 2,136 kanji entries are selected from the Jōyō Kanji list. Their rarity is calculated in RETRO BREAKER from stroke-count bands, with a one-star increase for the primary classical radicals fire (86), water (85), and wood (75), capped at ★5. Hiragana, uppercase Latin letters, and digits are curated game entries and are not part of the KANJIDIC2 dataset.

Source project attribution and additional license information:
- https://github.com/jkindrix/japanese-language-data/blob/main/ATTRIBUTION.md
- https://github.com/jkindrix/japanese-language-data/blob/main/LICENSE
- https://www.edrdg.org/edrdg/licence.html
