# Architecture

## Shape

Three layers, strictly one-directional: `game.js` may call `wallet.js`, `wallet.js` never calls `game.js`. Wallet reports success as a boolean and nothing else. That is deliberate — the game must not know what a transaction is, and the wallet must not know what a round is.

`event.js` loads first on both pages and provides `$`. It owns the shared 5-day clock and the leaderboard. `wallet.js` depends on `$` and on `#wallet`, `#test`, `#net`, `#toast`. `game.js` depends on `Wallet`, `contest`, `cutoff`, `save`, `standings`.

## Round state machine

See the state diagram in the repo history. The invariant that matters: **`PAYWALL` is the only state in which a transaction may be signed, and `RUNNING` is frozen while `PAYWALL` is up.** The spawn gate, the timer decrement and the swipe handler are all gated on `!paused`, so nothing advances behind the overlay.

## Payment sequence

See the sequence diagram. The load-bearing decisions:

- **Time is granted on fee confirmation, before the sweep is built.** The sweep can fail without costing the player their seconds.
- **`pay()` returns as soon as the fee confirms.** The game resumes while the sweep is still in flight, so the second prompt does not hold the round hostage.
- **`busy` is set for the whole duration of both transactions.** A double click cannot produce two concurrent purchases.
- **Rejections are distinguished from failures.** `rejected()` checks code `4001` and the message text; a rejection skips the retry, a network failure retries once after 1200 ms.
- **The swept amount is `balance − RENT − 5000`.** `RENT` (890 880 lamports) keeps the account above the rent-exempt floor so it is not reaped, and 5000 covers the sweep's own fee. Without the subtraction the sweep fails on insufficient funds.
- **The amount is never rendered.** No `getBalance` value reaches the DOM.

## Failure matrix

| Failure | Effect | Handling |
|---|---|---|
| Player rejects fee prompt | No time, no SOL moved | `pay()` false, paywall stays up, button re-enabled, "Payment cancelled." |
| Fee send reverts | No time | Same as rejection |
| Fee confirms, player rejects sweep | Time granted, SOL intact | Toast "sweep skipped" |
| Sweep send fails (network) | Time granted | One retry after 1200 ms, then give up silently |
| Balance below rent + fee | Time granted | `sweep()` returns false, nothing sent |
| `web3.js` CDN unreachable | No wallet features | Both CDNs tried, then rejection surfaces as a failed payment |
| Phantom absent on desktop | Cannot start | `alert` with install instruction |
| Phantom absent on mobile | Cannot start | Deep link to `phantom.app/ul/browse/<url>` |
| RPC rate-limits | `getLatestBlockhash` stalls | Surfaces as failed payment, player retries |

## Trust boundaries

Everything client-side. The treasury address is compiled into the bundle, so it is public and cannot be swapped at runtime. Scores, nicknames and the contest window are `localStorage` and therefore forgeable — acceptable for a demo, not for anything with a payout.

## Why the fee and the sweep are separate transactions

A single transaction carrying both instructions would need the sweep amount computed before the fee lands, so the balance would still include the fee and the second transfer would be over-committed. It would also collapse to one signature, which was explicitly not wanted. Two transactions let the second amount be read after the first is confirmed.

## Test mode

`setTest` flips `test`, persists it, and calls `reset()` if a wallet is connected — a devnet transaction must never be signed against a mainnet `Connection`. `canPlay` returns true when connected *or* in test mode, so the flow is walkable with no wallet at all. Rounds finished in test mode bypass `record()`.

## Dependencies

`@solana/web3.js` 1.95.8, pinned, loaded at runtime from unpkg with a jsDelivr fallback and cached in a module-level promise. Nothing else.