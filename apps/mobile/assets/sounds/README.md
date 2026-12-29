# Spoken alert sounds

When someone passes a place for rent, the notification sound itself speaks in their language, so the alert works on a locked phone with the app closed.

Each file is the chime, a 0.1 second pause, then one spoken sentence. The sentence is `notify.alertSound` in each language file (English: "Rent Alert. A place for rent is near you.").

| File | Language |
|---|---|
| `alert_en.wav` | English |
| `alert_tw.wav` | Asante Twi |
| `alert_fat.wav` | Fante (Mfantse) |
| `alert_ga.wav` | Ga |
| `alert_ee.wav` | Ewe (Eʋegbe) |

## Current state

- `alert_en.wav` uses a computer voice as a placeholder.
- The Twi, Fante, Ga and Ewe files contain only the chime until they are built with the command below.
- `voices.json` (written by the build command) records where each file came from.

## Build the files

The command trims silence, evens out the volume, converts to 44.1 kHz 16-bit mono and puts the chime in front. Rebuild the app afterwards, because notification sounds are bundled into it.

**From native speakers' recordings (best):**

```bash
pnpm sounds:alerts --recording tw=recordings/tw.wav --recording fat=recordings/fat.wav --recording ga=recordings/ga.wav --recording ee=recordings/ee.wav
```

**With a Khaya AI voice, until recordings exist:**

```bash
KHAYA_API_KEY=... pnpm sounds:alerts tw fat ga ee --speaker female
```

Speakers: `female`, `male_low`, `male_high`. Twi uses the sentence already in `tw.ts`. For Fante, Ga and Ewe the sentence is machine-translated until a reviewed one is added, and the command prints it so a native speaker can check it.

## How to record

1. Use a warm, clear voice. An older speaker who is easy to understand works well.
2. Record in a quiet room on a good phone or microphone, about 20 cm away.
3. Keep the sentence under 4 seconds and speak at a calm pace.
4. Any WAV works. The build command converts it.
5. Keep the whole file under 8 seconds.
