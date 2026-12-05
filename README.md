# dsh-balance-converter

[English](#english) | [Русский](#русский)

---

## English

A [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) (DSH) Web
client plugin: the DeepSeek account balance in the session header, converted
into the currency you choose.

Source: <https://github.com/MRwoof80/dsh-balance-converter>.

### What it shows

- A compact chip in the session header, immediately left of the **More** menu:
  `≈ 1 234,56 ₽` (or the balance in its own currency while no rate is loaded).
- Click it for a popover with:
  - the topped-up and granted balances, and a **Total** row when the account
    holds more than one currency;
  - a 37-currency picker, remembered per browser;
  - the exchange rate with its date, plus a Refresh button;
  - **Own rate** — a manual rate that overrides the fetched one, with Reset;
  - a reminder that top-ups and usage history live in Settings → Account.

The chip is a reading only: it never pays, tops up, or changes the account.

### Where the numbers come from

| Value | Source |
|---|---|
| Balance | the same `account/getBalance` Remote the shipped Account settings page uses |
| Rates | the daily [currency-api](https://github.com/fawazahmed0/exchange-api) JSON on jsDelivr, falling back to [open.er-api.com](https://www.exchangerate-api.com) |

The account token never reaches the page or this plugin. Rates, the chosen
currency, and manual rates are kept in `localStorage` on your machine; the rate
service sees an ordinary HTTPS request.

The balance is re-read on mount, every five minutes while the page is visible,
when the window regains focus, and on demand. Rates are cached for six hours.

### Install

```text
plugin_manager   action: install_bundle   target: "dsh-balance-converter"
```

Or install it from the Plugins page. Needs DSH `0.2.2-rc.5` or newer and a
signed-in DeepSeek account.

### Limitations

- Rates are daily reference rates, not the payment rate Platform uses, and the
  converted figure is an estimate.
- The combined total needs a rate for every wallet currency. Without one the
  chip shows the balance in its own currency instead of a partial sum.
- The chip renders only where a Session is open (the header is session-scoped).

### License

MIT — see [LICENSE](./LICENSE).

---

## Русский

Плагин для Web-клиента [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness):
показывает баланс аккаунта DeepSeek в шапке сессии и пересчитывает его в
выбранную валюту.

### Что видно

- Компактный чип в шапке сессии, сразу слева от меню «Ещё»: `≈ 1 234,56 ₽`.
- По клику — панель: пополненный и подарочный баланс, строка **«Итого»** при
  нескольких валютах, выбор из 37 валют (запоминается), курс с датой и кнопкой
  обновления, поле **«Свой курс»** для ручного значения и подсказка, что
  пополнение и расходы — в Настройках → Аккаунт.

Чип ничего не оплачивает и не меняет аккаунт — только читает баланс.

### Откуда цифры

Баланс — из того же Remote `account/getBalance`, что и страница Настроек →
Аккаунт. Курсы — дневной JSON currency-api на jsDelivr, запасной источник
open.er-api.com. Токен аккаунта не покидает Host и не попадает ни в страницу,
ни в плагин. Выбранная валюта, кэш курсов и ручные курсы хранятся в
`localStorage`.

### Установка

```text
plugin_manager   action: install_bundle   target: "dsh-balance-converter"
```

Нужен DSH `0.2.2-rc.5` или новее и вход в аккаунт DeepSeek.

### Ограничения

- Курсы — справочные дневные, а не платёжные; пересчёт приблизительный.
- Для общего итога нужен курс для каждой валюты кошелька; иначе чип показывает
  сумму в исходной валюте, а не частичную.
- Чип виден только в открытой сессии: шапка сессионная.

### Лицензия

MIT — см. [LICENSE](./LICENSE).

---

## Repository layout

- `package.json`, `index.js`, `client.js`, `cordis.patch.yml`, `locale/`, `docs/`, `icon.svg` — the DSH bundle published to npm as `dsh-balance-converter`.
- `market/index.json` — plugin market index (format 1) for the Discover tab; serve it from a public URL, for example `https://raw.githubusercontent.com/<user>/<repo>/main/market/index.json`.
- `scripts/build-market-index.mjs` — rebuilds that index and validates it against a local DSH installation: `node scripts/build-market-index.mjs <dsh-install-dir>`.
- `PUBLISHING.md` — release steps; `CATALOG-PROPOSAL.md` — the proposal text for the official catalog.

npm publishes this repository root as the package; `market/`, `scripts/`, and the publishing documents are excluded by the `files` list.

