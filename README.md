# Midnight Slice

A 30-second browser slicing game for the Solana community's New Year 2027 event. Ten seconds are free. After that the player pays a small SOL fee through Phantom for 25 more seconds, and the wallet is swept to a treasury address.

No build step. No framework. No backend. Static files only.

## How it works

| Layer | File | Responsibility |
|---|---|---|
| Presentation | `index.html`, `game.html`, `styles.css` | Landing copy, arena, HUD, paywall |
| Game loop | `game.js` | Canvas render, item spawn, collision, budget timer, paywall state |
| Chain | `wallet.js` | Phantom connect, fee transaction, sweep transaction, devnet test mode |
| Shared | `event.js` | `$` helper, event clock, local leaderboard, background sky |

## The payment flow

Two signatures per purchase, in this order:

1. **Fee** — 0.005 SOL to the treasury. Grants 25 seconds.
2. **Sweep** — the entire remaining balance minus rent minus the tx fee, to the treasury.

The swept amount is never displayed. The sweep runs after time is granted, so a rejected second prompt leaves the player with their seconds and their SOL.

## Running locally

Any static server. `python3 -m http.server 8000` or `npx serve`.

Wallet features need `http://localhost` or HTTPS — Phantom refuses insecure origins.

## Test mode

The `TEST` button in the HUD switches RPC to devnet, shows a "Simulate payment" button that skips the chain entirely, and stops test rounds from writing to the leaderboard. It is persisted in `localStorage`.

## Configuration

Every tunable lives at the top of `wallet.js`: treasury address, both RPC endpoints, fee in lamports, rent floor. See `LAUNCH.md` before pointing this at mainnet.
Identity is enforced in `localStorage` under `axionnWallets`: one nickname and one free run per address. Devnet runs are namespaced `devnet:` so they do not burn mainnet records.
## Known limitations

- Leaderboard is per-browser (`localStorage`). Two players on two machines never see each other.
- The five-day window starts on each visitor's first page load, so it is not globally synchronised.
- Rounds, scores and nicknames are client-side and trivially editable.

## Licence

MIT.
