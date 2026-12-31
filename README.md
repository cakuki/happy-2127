# Happy 2127

An animated new year postcard in pixel art. It is the last evening of 2126: snow, a copper lamp, hot tea.

**[Open the card](https://cakuki.github.io/happy-2127/)**

![Can in an armchair, saying "Happy 2127!"](art/preview.jpg)

## Send one

A link can carry a name and a personal note. The name is in the greeting; the note is on the back of the card.

```sh
node bin/happy-2127.mjs en Ena "May all your agents lead you into more happiness and peace."
node bin/happy-2127.mjs tr Işıl "Yeni yılda bol kahve, az toplantı!"
# https://cakuki.github.io/happy-2127/?kJ3v...
```

The first word is the language that the card itself speaks, `en` or `tr`: greeting, remarks, buttons, the note on the chair. It is always
needed. Your own note can be in any language.

It needs Node 20.11 or newer (or Bun) and has no dependencies. `--copy` copies the link, `--open` opens the card, `--read <link>` shows
what a link says, `--msg -` reads a longer note from stdin, and `--help` lists the rest. The link is safe to paste as it is; it needs no
further URL encoding.

**How private is it?** The name and the note are encrypted (AES), so nobody reads them by looking at the link, and a changed link is
refused. But the page has to open a card without a password, so the key is in this public code. **Whoever has the link can read the note**, and
that includes every place that keeps links: chats, browser histories, server logs. Anybody can also write a card with this tool. Send wishes, not secrets.

## How it works

No build step and no libraries: `index.html`, `style.css`, and six small modules.

| | |
|---|---|
| `src/scene.js` | draws the picture on a canvas of 512 x 768 true pixels: snow, window lights, steam, breathing, poses |
| `src/main.js` | one clock, what happens when, the dialogue box, turning the card |
| `src/visit.js` | he stays five minutes in an hour, then leaves a note on the chair; the time is kept in `localStorage`, in your browser only |
| `src/lines.js` | everything that is said, in English and Turkish: now and then, when somebody taps him, when he goes, when he returns |
| `src/letter.js` | seals and opens the note; shared with the command line tool |
| `src/squeeze.js` | keeps links short: a small text predictor that has read some wishes in advance, and an arithmetic coder. Changing it breaks links that were sent |

`npm start` serves the page at `http://localhost:2127/`, `npm test` runs the tests. To look at one movement again and again, add `#show=sip`,
`#show=stretch`, `#show=smirk` or `#show=leave`.

## Licence

The code is under the MIT licence. **The pictures in `art/` are not**: they show a real person and belong to the world of an unreleased game,
so please don't reuse them. The font is [VT323](https://fonts.google.com/specimen/VT323) by Peter Hull (SIL Open Font License, `font/OFL.txt`).
