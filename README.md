# Gully Jam

A desi street band you can play in the browser. Pull up a painted shop shutter and ten characters wake up on a night street. Each one makes one sound. Tap them, paint a beat on the 16-step grid, write your own tune in sargam, or play Sawaal Jawab with the band and win the baraat.

**Play it here:** https://vaibhav-kumar-dev.github.io/gully-jam/

![Gully Jam: ten characters on a night street above a 16-step beat grid](docs/preview.png)

## How to play

- **Open the shutter.** Pull it up, flick it, or tap it twice. The band wakes up and the beat starts. The shutter button at the top right closes it again.
- **Tap a character** on the street to hear its sound.
- **Tap a square** in the grid to add a hit. Drag sideways to paint a run.
- **Press play** and the band loops your beat. Change **Tempo** (70 to 160 bpm) and **Swing** while it plays.
- **Starter beats:** Chai break, Baraat, Monsoon and Last local. **Shuffle** makes a new one, **Clear** wipes the grid.
- **Songs:** pick one and the band plays the tune, with the grid as the rhythm under it.
- **Keyboard:** `1` to `9` and `0` play the ten characters, `Space` starts and stops, arrow keys move around the grid.

Your beat and your tune are saved in the browser, so they are still there when you come back.

![The closed shutter, painted with the Gully Jam sign](docs/shutter.png)

## Sawaal Jawab

A call-and-response game. The band plays a short phrase and you play it back by tapping the same characters in the same order.

- Six rounds. The phrase starts at three sounds and grows by one each round.
- Three lives. A wrong sound costs one.
- Answer all six and the baraat arrives: the whole band wakes up and plays.

## My tune

Press **My tune** to write a melody over your beat.

- **All twelve notes.** The rows are named in sargam (Sa Re Ga Ma Pa Dha Ni) with the western name beside each, and the five notes in between (komal and tivra) have their own rows.
- **Sa can be any key**, and there are three octaves: Low, Mid and High.
- **Five voices** can sing it: Peti, Tumbi, Seeti, Ghanti and Pom-pom.
- **Tap to place a note. Drag sideways to make it longer.**
- **A tune can be longer than the grid.** The grid is one part of 16 steps. Press **+ Part** to add another. The tune plays its parts in order, and the beat repeats under each one.
- **Start from a song** to load one of the eight old tunes and change it.

![The tune maker, with twelve note rows and eight parts](docs/tune.png)

## Take it to Rive

**Take it to Rive** shows your beat and tune as one Luau table. **Download pack (.zip)** saves that table with one WAV for every note the tune uses and one for each of the ten band sounds, all made in the page by the same synth. Rive's scripting docs list no way to change the pitch of a sound, so each note has its own file.

## Use it like an app

The page has a web app manifest and icons, so a phone's browser can add it to the home screen. Open the link and choose **Add to Home screen**.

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
- The street, the shutter and the characters are drawn on a 2D canvas.
- Every sound is made in the browser with the Web Audio API. There are no audio files.
- The page itself is one file, `index.html`, with the fonts inside it.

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
- `manifest.webmanifest`, `icons/`: the web app manifest and its icons
- `social.png`: the picture shown when the link is shared
- `docs/`: the pictures on this page
- `v1/index.html`: the first version, still playable at https://vaibhav-kumar-dev.github.io/gully-jam/v1/
- `licenses/`: licence texts for the fonts

## Fonts

- [Modak](https://fonts.google.com/specimen/Modak) by Ek Type
- [Baloo 2](https://fonts.google.com/specimen/Baloo+2) by Ek Type

Both are under the SIL Open Font License 1.1. The licence texts are in `licenses/`.
