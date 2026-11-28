# DailyMail Full Article Reader

Read the **whole** story, not the teaser. One click brings back every hidden paragraph in a clean, readable panel — with a progress bar, section jumps, and a download button.

![DailyMail Reader](https://raw.githubusercontent.com/jimmytherat33/dailymail-reader/main/image.png)

[![Stars](https://img.shields.io/github/stars/jimmytherat33/dailymail-reader?style=for-the-badge&labelColor=0d1117)](https://github.com/jimmytherat33/dailymail-reader/stargazers)
[![Forks](https://img.shields.io/github/forks/jimmytherat33/dailymail-reader?style=for-the-badge&labelColor=0d1117)](https://github.com/jimmytherat33/dailymail-reader/forks)
[![Issues](https://img.shields.io/github/issues/jimmytherat33/dailymail-reader?style=for-the-badge&labelColor=0d1117)](https://github.com/jimmytherat33/dailymail-reader/issues)
[![Version](https://img.shields.io/badge/version-1.13-ff5e00?style=for-the-badge&labelColor=0d1117)](https://github.com/jimmytherat33/dailymail-reader)

## What it does

- Shows the **complete DailyMail article** when the site only shows part of it
- Adds a **bottom progress bar** with clickable key-point markers
- **Smooth scrolling** to any section; manual wheel/touch always wins
- Keeps formatting, links and images
- **Download** the full article as a clean HTML file
- A small **creator badge** in the corner links back to this repo

Everything runs locally in your browser. No account, no API key, no data sent anywhere.

## Install — pick one

### Option A: userscript (Tampermonkey / Violentmonkey)

1. Install [Tampermonkey](https://www.tampermonkey.net/) or [Violentmonkey](https://violentmonkey.github.io/).
2. Click the install link:
   **[dailymail-reader.user.js](https://raw.githubusercontent.com/jimmytherat33/dailymail-reader/main/dailymail-reader.user.js)**
3. Confirm **Install**, then open a DailyMail article.

The script updates itself from this repository.

### Option B: Chrome extension

1. Download [`dailymail-reader-extension.zip`](https://github.com/jimmytherat33/dailymail-reader/raw/main/dailymail-reader-extension.zip) and unzip it.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and select the unzipped folder.
4. Open a DailyMail article.

The extension works on `dailymail.com` and `dailymail.co.uk`.

## How to use

Open any DailyMail article. If the article is truncated, a **📖 DM Full article** button appears. Click it to open the full reader. Use the bottom bar to jump around or scrub through the story, and hit **⬇ Download** to save a clean copy.

Press **Esc** to close the reader.

## Files

| File | Use |
| --- | --- |
| `dailymail-reader.user.js` | Tampermonkey / Violentmonkey script |
| `extension/` | Unpacked Chrome extension |
| `dailymail-reader-extension.zip` | Ready-to-load Chrome extension |
| `creator.png` | Creator avatar used by the badge |

## License

[MIT](LICENSE) © 2026 jimmytherat33

> Unofficial third-party tool. Not affiliated with DailyMail.
