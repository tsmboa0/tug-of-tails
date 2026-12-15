# Submission kit: Long Tail, Consumer Apps track

## Form answers

**Public GitHub repository:** https://github.com/tsmboa0/tug-of-tails

**Live link:** https://tug-of-tails.vercel.app

**Demo video (up to 3 min):** _add the YouTube/Loom/X link_

**Project name and one-line pitch**
Tug of Tails: tug of war where your five geckos are live Solana tokens, and real-time CoinGecko prices decide who drags whom into the mud.

**What role does CoinGecko API play in your project?**
CoinGecko data is the game engine.
- CoinGecko's live WebSocket price stream (`CGSimplePrice`) moves the rope: every tick makes that token's gecko heave or slip, and the server-authoritative match engine turns ticks into team pull.
- `/coins/markets`, filtered to the `solana-ecosystem` and `solana-meme-coins` categories, builds the draft roster, including Solana memecoins, blue chips and Ondo tokenized stocks. It also supplies the cards' price, 1h change and 7-day sparkline.
- The 7-day sparkline gives each gecko its "usual wiggle" (σ of hourly returns), which normalises pull so Bitcoin can beat a memecoin.
- `/simple/price` backs up the stream, and coin images colour each gecko and its chest badge.

**How does your project use Solana?**
- Every roster token is a Solana token.
- Players connect a Solana wallet (Phantom, Solflare or Backpack) and stake devnet SOL into our Anchor escrow program (`4MNurqpQDUaqWzbP9tbz3DgbqBZKGD17GEM4hQBEDCcj`), one PDA per match, with a hash commitment to their picks.
- The referee can only pay the pot to a player or refund both, and it writes the sha256 of the published price log on-chain at settlement.
- If the referee goes quiet, anyone can trigger refunds after 15 minutes.
- A built-in faucet gives judges devnet SOL.

**Team members' X handles:** _add_

**Feedback on building with CoinGecko API (optional)**
- The WebSocket stream made a real-time game possible: about one tick per coin every 5–8 s is exactly right for a 60-second match.
- Two things tripped us up. The 100-coin subscription cap is shared across connections on the same key, so overlapping reconnects briefly exceeded it. And a REST `/simple/price` value can differ slightly from the stream at the same moment, so we take baselines from the stream only.
- Category filters plus `sparkline=true` in a single `/coins/markets` call was a great way to get both a roster and a volatility estimate.

---

## Demo video script (about 2:50)

| Time | Visual | Voice-over |
| --- | --- | --- |
| 0:00–0:08 | Slow-mo finish: losers diving face-first into the mud, confetti over the winners | "Your coin dumps. Your gecko eats mud." |
| 0:08–0:20 | Home screen, logo, the idle crowd | "This is Tug of Tails: tug of war where every gecko is a live Solana token, and real-time CoinGecko prices do the pulling." |
| 0:20–0:45 | Draft: tap SOL, JUP, PENGU, TRUMP, WIF; each gecko pops onto the bench in its token's colours | "Pick five tokens from the live Solana roster. Memecoins, blue chips, even tokenized stocks. Each one becomes a gecko wearing its token's colours." |
| 0:45–0:55 | VS screen (Degen Dex: "Stop-loss? Never heard of her.") | "A CPU rival drafts its own five. Each persona has a strategy: Degen Dex only picks the wildest memecoins." |
| 0:55–1:40 | Live match: ticks, heaves and slips, commentary, faces changing, the tug meter, the last 10 seconds | "For 60 seconds CoinGecko's WebSocket streams prices every few seconds. Every tick, that gecko heaves or slips, and each face follows its own token: this one's winning, but its coin is dumping, so it's terrified." |
| 1:40–1:55 | Whistle, slow-mo, splash, result card with the breakdown | "At the whistle, whoever has the rope wins. Every gecko is measured against its own usual wiggle, so Bitcoin can beat a memecoin." |
| 1:55–2:30 | Play for SOL: connect Phantom (devnet), Get devnet SOL, stake 0.05, match, "Settled on Solana ✓", Explorer showing the PDA and the settle tx | "Want stakes? Your SOL goes into an Anchor escrow PDA, never our wallet. The referee can only pay a player or refund both, and it writes the hash of the full price log on-chain." |
| 2:30–2:45 | Challenge a friend: copy the link, a second browser joins, picks stay hidden | "Or send a challenge link. Your picks stay secret until your friend locks in." |
| 2:45–2:55 | Logo and URL | "Tug of Tails. Pick five tokens. The market pulls the rope." |

**Recording tips**
- Record at 1920×1080.
- In a player-vs-player shot, open the challenge link in a private window as the second player.
- A dev view at `/?dev=arena&hold=1` replays a simulated match. Press `k` for a left-team KO, `l` for a right-team KO, `d` for a draw (the rope snaps), and `f` to jump to the final seconds. It's useful for clean finish shots, but use real matches for the main gameplay.
