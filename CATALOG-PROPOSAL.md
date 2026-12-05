# Proposal: list `dsh-balance-converter` in the DSH plugin catalog

**Package:** `dsh-balance-converter` (MIT)
**Install target:** `dsh-balance-converter@1.0.0`
**Engines:** `dsh >= 0.2.2-rc.5`
**Repository:** <https://github.com/MRwoof80/dsh-balance-converter>
**Market index:** `https://raw.githubusercontent.com/MRwoof80/dsh-balance-converter/main/market/index.json`

## What it does

A Web client plugin that puts the DeepSeek account balance in the session header,
immediately left of the More menu, and converts it into the currency the user
picks.

- The chip shows one combined total: every topped-up and granted wallet is
  converted into the chosen currency and summed (cross rates from one table).
- A popover shows the topped-up/granted split, a Total row for multi-currency
  accounts, a 37-currency picker, the rate with its date and a Refresh button,
  and a manual "Own rate" override with Reset.
- Honest failure states: no rate → the balance stays in its own currency instead
  of showing a partial sum; a failed read is retryable.

## Why it fits a catalog

- **Read-only account access.** It calls the existing `account/getBalance` Remote
  — the same one the shipped Account settings page uses. No new credentials, no
  new scopes, no writes to the account.
- **Self-contained.** One `conversation.session.header.utilities` entry, no
  Host service, no routes, no background jobs. The whole plugin is ~40 KB of
  hand-written client code plus a detail document and an icon.
- **Localized** in English, Russian, and Chinese; light and dark themes through
  `--dsw-*` tokens only.
- **Disclosed data flow.** Daily reference rates come from
  currency-api on jsDelivr with `open.er-api.com` as a fallback; the currency
  choice, rate cache, and manual rates stay in `localStorage`.

## Prior art

Two community plugins already show a balance in the composer
(`dsh-balance-chip`, `dsh-account-balance`). This one is complementary: it adds
currency conversion (the most requested part for non-CNY/USD users), a combined
multi-wallet total, and lives in the header instead of the composer, so it does
not compete for composer space. None of them write to the account.

## Request

Include the package in the official plugin catalog / default Discover index, or
point to the maintained market index that lists it:
`https://<host>/<path>/index.json`.

The package is published on npm, versioned with SemVer, and its detail document
and icon ship inside the bundle (`locale/*.json` `meta.title`, `meta.detail`,
`./icon`). Maintenance is expected to follow the DSH release cadence through
`engines.dsh`.
