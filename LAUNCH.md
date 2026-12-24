# Launch checklist

Do these in order. Nothing below is optional.

## 1. Treasury

- [ ] Generate a fresh keypair. Do not reuse a personal wallet.
- [ ] Store the secret offline. It is a receive-only address at runtime.
- [ ] Replace `TREASURY` in `wallet.js`.
- [ ] Verify the address on an explorer before deploying.

## 2. RPC

- [ ] Replace `RPC_MAIN` with a dedicated endpoint (Helius, QuickNode, Triton). The public `api.mainnet-beta` rate-limits under real traffic and a stalled `getLatestBlockhash` reads to the player as a failed payment.
- [ ] Keep `RPC_TEST` on public devnet.

## 3. Economics

- [ ] Confirm `FEE`. Currently 5 000 000 lamports (0.005 SOL).
- [ ] Confirm `EXTRA`. Currently 25 seconds.
- [ ] Confirm `RENT` is still 890 880. If the rent formula changes, sweeps start failing.
- [ ] Decide whether one purchase per round is enough. Today a second purchase is possible only if the player funds the wallet mid-round, because the sweep empties it.

## 4. Devnet rehearsal

- [ ] Flip `TEST`.
- [ ] Airdrop ~0.05 devnet SOL.
- [ ] Run a full round: fee prompt, sweep prompt, both confirmations on explorer.
- [ ] Confirm the wallet lands on the rent floor, not zero.
- [ ] Repeat and reject the second prompt — time must stay granted.
- [ ] Repeat and reject the first prompt — no time, no movement.
- [ ] Run with no wallet connected and use "Simulate payment".
- [ ] Clear `axionnWallets` before rehearsing, or you will burn the test wallet.

## 5. Mobile

- [ ] Load on iOS and Android. The connect button must deep-link into Phantom.
- [ ] Confirm the paywall buttons are reachable on a 360 px viewport.

## 6. Headers

- [ ] Confirm the CSP in `_headers` permits `unpkg.com`, `cdn.jsdelivr.net`, the RPC host and `phantom.app`.
- [ ] Confirm HSTS, `X-Content-Type-Options`, `Referrer-Policy` and `Permissions-Policy` are served.
- [ ] Re-check after any new external dependency.

## 7. Event window

- [ ] `event.js` sets `contest.end` to `now + 5 days` on first load. For a globally synchronised window, replace with a hardcoded timestamp and bump the `axionnCup` storage key so old local state is discarded.
- [ ] Check the `cutoff` date that gates the +10 signup bonus.

## 8. Mainnet

- [ ] Flip `TEST` off.
- [ ] Deploy over HTTPS. Phantom rejects insecure origins.
- [ ] Play one real round with a small funded wallet.
- [ ] Watch the treasury address for the first inbound transfers.

## 9. Post-launch

- [ ] Alert on treasury balance so a silently broken sweep is noticed.
- [ ] Keep a devnet copy of the site for future changes.
