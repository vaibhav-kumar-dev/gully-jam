# Gully Jam

A street band you can play in the browser. Ten characters stand on a night street and each one makes one sound. Tap them, paint a beat on the 16-step grid, or pick an old tune and the band plays it.

**Play it here:** https://vaibhav-kumar-dev.github.io/gully-jam/

![Gully Jam: ten characters on a night street above a 16-step beat grid](docs/preview.png)

## How to play

- **Tap a character** on the street to hear its sound.
- **Tap a square** in the grid to add a hit. Drag sideways to paint a run.
- **Press play** and the band loops your beat. Change **Tempo** (70 to 160 bpm) and **Swing** while it plays.
- **Starter beats:** Chai break, Baraat, Monsoon and Last local. **Shuffle** makes a new one, **Clear** wipes the grid.
- **Songs:** pick one and the band plays the tune, with the grid as the rhythm under it.
- **Keyboard:** `1` to `9` and `0` play the ten characters, `Space` starts and stops, arrow keys move around the grid.

Your beat is saved in the browser, so it is still there when you come back.

## The band

| Key | Name | What it is |
| --- | --- | --- |
| 1 | Dhol | the big drum |
| 2 | Matka | a clay pot |
| 3 | Pom-pom | a rubber horn |
| 4 | Chai | a glass of tea |
| 5 | Seeti | a pressure cooker |
| 6 | Ghanti | a cycle bell |
| 7 | Peti | a harmonium |
| 8 | Tumbi | a one-string tumbi |
| 9 | Auto | an auto-rickshaw |
| 0 | Chappal | a pair of slippers |

## Songs

Eight old tunes, all in the public domain. Only the melodies are used, played with the band's own sounds, and there are no lyrics or recordings.

Happy Birthday, Jingle Bells, Twinkle Twinkle, Oh! Susanna, When the Saints, Auld Lang Syne, Yankee Doodle and Drunken Sailor.

## How it is built

- Plain HTML, CSS and JavaScript. No framework and no library at run time.
- The street and the characters are drawn on a 2D canvas.
- Every sound is made in the browser with the Web Audio API. There are no audio files.
- Everything ships as one file, `index.html`, with the fonts inside it. It works offline once loaded.

## Run it yourself

Open `index.html` in a browser. That is all.

To rebuild `index.html` after changing the source:

```
npm install
npm run build
```

`npm install` only fetches the two font packages. `build.mjs` joins `src/page.html`, `src/style.css`, `src/app.js` and the fonts into `index.html`.

## Files

- `index.html`: the built page
- `src/page.html`, `src/style.css`, `src/app.js`: the source
- `build.mjs`: the build script
- `docs/preview.png`: the picture above
- `licenses/`: licence texts for the fonts

## Fonts

- [Modak](https://fonts.google.com/specimen/Modak) by Ek Type
- [Baloo 2](https://fonts.google.com/specimen/Baloo+2) by Ek Type

Both are under the SIL Open Font License 1.1. The licence texts are in `licenses/`.
