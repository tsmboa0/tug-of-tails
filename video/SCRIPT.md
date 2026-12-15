# Tug of Tails: voiceover script

The video is a TV sports broadcast of one real match, with two commentators:

- **RICK** (play-by-play): big, fast and excited, like a stadium announcer on his third coffee.
- **VAL** (analyst): calm, dry and deadpan. Every line lands like a joke, even when it isn't one.

## Make one long recording per speaker

1. In ElevenLabs, pick two clearly different voices. For RICK, search the Voice Library for "sports commentator" or "announcer"; for VAL, a dry, calm narrator.
2. Use **Eleven v3** if you have it, so the bracketed tags like `[shouting]` work. On other models, delete the tags.
3. Paste RICK's whole block below and generate it as one file. Do the same for VAL.
4. **Leave each line as its own paragraph,** as below. The gap between paragraphs is where I cut. On models that support it (Multilingual v2, Flash, Turbo), you can also put `<break time="1.5s" />` between lines for cleaner gaps.
5. Rename the files **`rick.mp3`** and **`val.mp3`** and put them in `~/dev/tug-of-tails/video/vo/`.

Hard token names are spelled the way they sound ("Wiff", "Zeh-REH-bro", "Peanut"). The captions in the video keep the real names.

### RICK (13 lines)

```text
[shouting] They're slipping… they're slipping… INTO THE MUD!

[excited] Welcome to Tug of Tails! Five geckos a side. Every gecko is a live Solana token, and real CoinGecko prices do the pulling.

[excited] Play the CPU for free, challenge a friend with a link, or put Sol on it!

[excited] Tonight: Sticky Fingers… versus… Degen Dex!

[shouting] PULL!

[excited] Fartcoin with the early surge!

[excited] Wiff surges, Degen Dex take the lead! Peanut pulls it straight back!

[tense] Ten seconds left… Degen Dex are hanging on…

[shouting] WIFF DUMPS! VINE DUMPS! Sticky Fingers rip it back!

[shouting] And it's OVER! INTO THE MUD!

Want stakes? Connect a wallet, grab free dev-net Sol, and stake.

Challenge a friend with a link. Your picks stay secret until they lock in.

[shouting] Tug of Tails!
```

### VAL (15 lines)

```text
[deadpan] That's what happens when your coins dump.

Here's how it works.

One. Pick five tokens. Memecoins, blue chips, even tokenized stocks. Each one becomes a gecko, wearing its colours.

Two. For sixty seconds, live prices tick in. Token goes up, its gecko heaves. Token goes down, it slips.

Every gecko is measured against its own usual wiggle. So Bitcoin can beat a memecoin.

Three. Rope on your side at the whistle wins. Drag them into the mud first, and it's a knockout.

[deadpan] Degen Dex only drafts memecoins. Bold strategy.

Every chip on that tape is a real CoinGecko price tick. That's not animation. That's the market.

And Zeh-REH-bro puts Degen Dex back in front.

Every match keeps its full price log, with a hash, so anyone can check the result.

Both stakes sit in a Solana escrow program. The referee can only pay a player, or refund both.

[deadpan] We lost. The escrow paid the house. Fair's fair.

And the result's fingerprint is written on-chain.

[deadpan] And every win becomes a poster.

Pick five tokens. The market pulls the rope.
```

## Putting the voices into the video

From the `video` folder:

```bash
npm run voice
```

This transcribes each recording (with the local faster-whisper model) to cut it exactly between lines, trims the silence, evens out the volume, puts every line on its cue, lowers the music under it, and writes `out/tug-of-tails-demo-voiced.mp4` (about 2 minutes; the pictures aren't re-rendered). It prints each line's length next to the time it has, so a line that came out too long is easy to spot. A line that runs a little long is sped up slightly to fit.

## Line by line (for reference)

| # | Who | Line | Time on screen |
|---|---|---|---|
| 01 | RICK | [shouting] They're slipping… they're slipping… INTO THE MUD! | 4.3 s |
| 02 | VAL | [deadpan] That's what happens when your coins dump. | 2.5 s |
| 03 | RICK | [excited] Welcome to Tug of Tails! Five geckos a side. Every gecko is a live Solana token, and real CoinGecko prices do the pulling. | 8.0 s |
| 04 | VAL | Here's how it works. | 1.6 s |
| 05 | VAL | One. Pick five tokens. Memecoins, blue chips, even tokenized stocks. Each one becomes a gecko, wearing its colours. | 7.0 s |
| 06 | VAL | Two. For sixty seconds, live prices tick in. Token goes up, its gecko heaves. Token goes down, it slips. | 6.6 s |
| 07 | VAL | Every gecko is measured against its own usual wiggle. So Bitcoin can beat a memecoin. | 4.8 s |
| 08 | VAL | Three. Rope on your side at the whistle wins. Drag them into the mud first, and it's a knockout. | 6.2 s |
| 09 | RICK | [excited] Play the CPU for free, challenge a friend with a link, or put Sol on it! | 4.2 s |
| 10 | RICK | [excited] Tonight: Sticky Fingers… versus… Degen Dex! | 2.7 s |
| 11 | VAL | [deadpan] Degen Dex only drafts memecoins. Bold strategy. | 2.5 s |
| 12 | RICK | [shouting] PULL! | 0.9 s |
| 13 | RICK | [excited] Fartcoin with the early surge! | 2.2 s |
| 14 | VAL | Every chip on that tape is a real CoinGecko price tick. That's not animation. That's the market. | 6.0 s |
| 15 | RICK | [excited] Wiff surges, Degen Dex take the lead! Peanut pulls it straight back! | 4.5 s |
| 16 | VAL | And Zeh-REH-bro puts Degen Dex back in front. | 3.1 s |
| 17 | RICK | [tense] Ten seconds left… Degen Dex are hanging on… | 3.6 s |
| 18 | RICK | [shouting] WIFF DUMPS! VINE DUMPS! Sticky Fingers rip it back! | 2.9 s |
| 19 | RICK | [shouting] And it's OVER! INTO THE MUD! | 3.0 s |
| 20 | VAL | Every match keeps its full price log, with a hash, so anyone can check the result. | 5.5 s |
| 21 | RICK | Want stakes? Connect a wallet, grab free dev-net Sol, and stake. | 4.6 s |
| 22 | VAL | Both stakes sit in a Solana escrow program. The referee can only pay a player, or refund both. | 6.6 s |
| 23 | VAL | [deadpan] We lost. The escrow paid the house. Fair's fair. | 3.0 s |
| 24 | VAL | And the result's fingerprint is written on-chain. | 3.6 s |
| 25 | RICK | Challenge a friend with a link. Your picks stay secret until they lock in. | 5.2 s |
| 26 | VAL | [deadpan] And every win becomes a poster. | 2.6 s |
| 27 | RICK | [shouting] Tug of Tails! | 1.5 s |
| 28 | VAL | Pick five tokens. The market pulls the rope. | 3.2 s |

Every line is also on screen as a caption, so the video works on mute too.
