# Balance chip

Shows the DeepSeek account balance in the composer dock, just above the message
input and beside the task list, and converts it into a currency you choose.

## Where it appears

One `conversation.session.header.utilities` entry in the session header,
immediately left of the **More** menu, so the composer keeps its full height.
It renders nothing while you are signed out, while the first read is pending,
and when the account has no stored credential. A failed read leaves a compact
`—` chip; opening it shows only "Could not read the balance · Retry".

Clicking the chip opens a fixed popover under it with the topped-up and granted
balances, the Total row, the currency picker, the rate line, the manual rate,
and the Settings → Account hint. The popover closes on an outside click, on
Escape (which returns focus to the chip), or on a second chip click. A failed
refresh keeps the last number and shows the retry notice inside the popover.

## How the balance is read

The chip calls the account Remote (`account/getBalance`) that the shipped
Account settings page already uses. It reads once when the dock mounts, every
five minutes while the page stays visible, and again when the window regains
focus if the last read is older than a minute. The refresh button in the panel
reads immediately. Nothing is sent anywhere else, and the account token never
reaches this plugin.

## Currency conversion

Rates come from the daily [currency-api](https://github.com/fawazahmed0/exchange-api)
JSON on jsDelivr; if that request fails, the chip tries
[open.er-api.com](https://www.exchangerate-api.com). Both requests go directly
from the page to the rate service, so the chosen currency and the cached table
(kept for six hours in `localStorage`) stay on this machine.

The picker lists 37 currencies, including RUB, KZT, BYN, UAH, GEL, TRY, USD,
EUR, CNY, GBP, and JPY. The choice is remembered per browser.

The pill shows one combined total: every wallet — topped-up and granted — is
converted into the chosen currency and added. Cross rates come from the same
table, so a second wallet in another currency is included rather than listed
apart. The panel still shows each wallet on its own row and adds a **Total**
row when the wallets use more than one currency.

When both rate sources fail, or when you type a value into **Own rate**, that
value overrides the fetched table for the selected base/target pair. **Reset**
returns to the fetched rate. Amounts are formatted with the active UI language.

## Limitations

- The combined total needs a rate for every wallet currency. When one cannot be
  converted (no rate table and no manual rate for that pair), the pill falls
  back to the balance in its own currency instead of showing a partial sum.
- Rates are daily reference rates, not the payment rate Platform uses for a
  top-up, and they are not rounded to the cent before multiplying.
- The pill is a reading, not a billing surface: top-ups and history open from
  Settings → Account.
