# Публикация dsh-balance-converter

Готовый к публикации пакет лежит в `D:\DSH\publish\dsh-balance-converter`.
Проверено: `pnpm pack` собирает ровно 11 файлов (package.json, index.js,
client.js, cordis.patch.yml, locale/*.json, docs/DETAIL.md, icon.svg,
README.md, LICENSE), синтаксис JS в порядке, id клиентского модуля и имя в
патче совпадают с именем пакета.

## 0. Имя пакета

- `dsh-balance-chip` — **занято** (`AkagiYui/my-dsh-modify`, похожий плагин:
  баланс, сегодняшний расход, пик/офф-пик в строке инструментов композера).
- `dsh-account-balance` — тоже занято.
- `dsh-balance-converter` — свободно (проверено по registry.npmjs.org).

Если позже захочешь своё имя в скоупе (`@nick/dsh-balance-converter`) — меняются
`package.json`, `client.js` (id модуля) и `cordis.patch.yml` (name) одновременно.

## 1. Логин в npm

Нужен аккаунт на npmjs.com. В этом окружении npm/pnpm нет в PATH, pnpm запускается
через рантайм DSH:

```powershell
node "C:\Users\MVV\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\pnpm\bin\pnpm.mjs" login
```

Либо `npm login`, если Node/npm установлены отдельно. Вход интерактивный
(браузер или токен) — его нужно выполнить в своём терминале.

## 2. Публикация

```powershell
cd D:\DSH\publish\dsh-balance-converter
node "C:\Users\MVV\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\pnpm\bin\pnpm.mjs" publish --access public --no-git-checks
```

С включённой 2FA добавь `--otp=<код>`. Проверка после публикации:

```powershell
node "C:\...\pnpm.mjs" view dsh-balance-converter version
```

Ожидаемо `1.0.0`. Новая версия — поднять `version` в `package.json` **и** в
`client.js` (`metadata.version`), затем снова `publish`.

## 3. Установка у пользователей

- Через агента/CLI: `plugin_manager install_bundle target: "dsh-balance-converter"`
  (поставится последняя версия из npm).
- Через Plugins → Add plugin, указав `dsh-balance-converter`.
- Требуется DSH `>= 0.2.2-rc.5` (`engines.dsh`) и вход в аккаунт DeepSeek.

## 4. Market-индекс (Discover)

`D:\DSH\publish\market\index.json` — валидный индекс формата 1 (проверен
`parseMarketIndex` из установленного DSH): одна запись, версия `1.0.0`, источник
npm, иконка встроена как `data:` URL, категория `account`.

1. Положи `market/index.json` в публичный репозиторий (GitHub Pages или
   `raw.githubusercontent.com`); нужен постоянный http(s) URL без редиректов.
   Для этого репозитория ссылка уже такая:

   `https://raw.githubusercontent.com/MRwoof80/dsh-balance-converter/main/market/index.json`
2. После публикации в npm пересобери индекс, чтобы `publishTimestamp` совпал с
   реальным временем публикации:

   ```powershell
   node D:\DSH\publish\build-market-index.mjs
   ```

3. Пользователю: включить бандл `@deepseek-ai/dsh-experimental-plugin-market-bundle`
   (даёт вкладку Discover), затем Discover → добавить URL индекса. После этого
   плагин ставится в один клик, с иконкой, описанием и страницей DETAIL.
4. Проверить: карточка видна, иконка отрисована, установка предлагает
   `dsh-balance-converter@1.0.0`.

Индекс можно расширять: каждый новый плагин — ещё один объект в `plugins`,
категории/метки объявляются в `metadata.categories`.

## 5. Официальный каталог DSH

Прямого способа добавить сторонний пакет в каталог `@deepseek-ai/...` нет: его
ведёт DeepSeek. Предложение готово в `CATALOG-PROPOSAL.md` — отправить как issue
или PR-обсуждение в https://github.com/deepseek-ai/deepseek-harness.

## Что ещё стоит сделать перед публикацией

- Добавить ссылку на репозиторий в `package.json` (`repository`) и в индекс
  (`repository.url`), когда появится публичный репозиторий.
- Не публиковать скриншоты с личным балансом: в README и DETAIL их нет.
- При обновлении DSH перепроверить `engines.dsh` и слот
  `conversation.session.header.utilities`.
