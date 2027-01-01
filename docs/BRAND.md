# Brand

**The promise:** photos that find you. Everyone drops in what they took, and each person gets the ones they're in.

**The idea:** a name tag that sticks to the person. "Hello, I'm" is on the card, the selfie picture and the main animation. "You had to be there" stays as the line on selfie pictures.

## Name and logo

FaceCode, one word, capital F and C. The mark is a face made of the corner squares of a QR code: a face, and a code. Source: `app/icon.svg` and `components/logo.tsx`. Keep it on yellow. Don't redraw it in other colours.

## Colour

| Name | Value | Use |
| --- | --- | --- |
| Sun | `#ffd21f` | The brand. Hero areas, the add button, primary buttons in dark mode |
| Coal | `#15171c` | Text, primary buttons, dark sections |
| Tomato, Rose, Violet, Cobalt, Teal, Leaf | `#ff6a4a` `#ff9ac1` `#6b4ce6` `#2a55f5` `#2cc4b2` `#6fd07a` | Belong to people and circles |

A colour means someone or somewhere, not decoration: each person and circle picks one and keeps it everywhere. Use the `tone-*` and `toned` classes, which also pick readable text. The background is a cool grey so the colours carry the page.

## Type

- **Gabarito** for names, headings and buttons. Extra bold, tight, large.
- **Instrument Sans** for everything you read.

Both are bundled with the app. Nothing loads from Google.

## Motion

- **Slap** (0.38s): a tag lands slightly crooked, then settles. Only for name tags and results.
- **Rise** (0.28s): screens and cards arriving.
- **Flash**: one quick white blink when the website's photo is taken. Never repeated by itself.
- On the website, people blink, look around and follow the pointer, and sections settle in as you scroll.

Everything stops for people who ask their device for less motion.

## The cast

Nine people in `components/buddy.tsx`: Maya, Ben, Noor, Leo, Yuki, Sam, Inés, Otis and Freya. Flat shapes, ink features, the logo's eyes and smile. Use them wherever a stock photo would go, and never use photos of real people as decoration. Give a name tag a different colour from the shirt behind it.

## Voice

Friendly and plain, like the friend who organises things. Count days, never rank people or make anyone feel bad for a quiet month. No streak warnings, no "don't lose it". Short sentences. Say what happens to people's data in the words you'd use to their face. Never make recognition sound like surveillance: no "targets", "subjects" or "identify anyone".

## References

- [Koto's identity for Yubo](https://www.creativeboom.com/work/kotos-positive-and-energetic-identity-for-yubo-a-video-live-streaming-app-for-teens/): flat, loud colour and playful faces for a social app
- [Hex's Candids](https://www.hex.inc/work/candids): stickers and people as the whole visual language
