// Balance chip for the DeepSeek Harness Web client.
//
// Renders one `conversation.session.header.utilities` entry: a compact pill in
// the session header, left of the More menu, that shows the account balance in
// the chosen currency. Clicking it opens a fixed popover with the topped-up and
// granted split, the currency picker, the exchange rate and a manual-rate
// fallback.
window.__ModuleLoader__.load({
  id: 'dsh-balance-converter',
  factory(require) {
    const React = require('react')
    const createPortal = require('react-dom').createPortal
    const h = React.createElement
    const NS = 'balanceChip'

    const BALANCE_REFRESH_MS = 5 * 60 * 1000
    const RATE_TTL_MS = 6 * 60 * 60 * 1000
    const FOCUS_STALE_MS = 60 * 1000
    const FETCH_TIMEOUT_MS = 9000

    const STORE_CURRENCY = 'dsh.balance-chip.currency.v1'
    const STORE_RATES = 'dsh.balance-chip.rates.v1'
    const STORE_MANUAL = 'dsh.balance-chip.manual.v1'

    const CURRENCY_CODES = [
      'RUB', 'USD', 'EUR', 'CNY', 'KZT', 'BYN', 'UAH', 'GEL', 'TRY', 'AMD', 'KGS', 'UZS',
      'AZN', 'MDL', 'GBP', 'CHF', 'JPY', 'KRW', 'INR', 'AED', 'THB', 'VND', 'PLN', 'CZK',
      'HUF', 'RON', 'BGN', 'RSD', 'ILS', 'SAR', 'CAD', 'AUD', 'SGD', 'HKD', 'BRL', 'MXN', 'ZAR',
    ]

    const DICTS = {
      en: {
        'chip.label': 'Account balance',
        'panel.title': 'Account balance',
        'panel.toppedUp': 'Topped-up balance',
        'panel.bonus': 'Granted balance',
        'panel.total': 'Total',
        'panel.showIn': 'Show in',
        'panel.rate': '1 {base} = {rate} {target}',
        'panel.rateDate': 'rate of {date}',
        'panel.rateOwn': 'own rate',
        'panel.rateStale': 'rate not refreshed',
        'panel.rateUnavailable': 'Exchange rate unavailable',
        'panel.rateRefresh': 'Refresh',
        'panel.rateRefreshAria': 'Refresh the exchange rate',
        'panel.refreshBalanceAria': 'Refresh the balance',
        'panel.manual': 'Own rate',
        'panel.manualPlaceholder': 'e.g. 12.5',
        'panel.apply': 'Apply',
        'panel.reset': 'Reset',
        'panel.failed': 'Could not read the balance',
        'panel.retry': 'Retry',
        'panel.topUpHint': 'Top-up and usage history live in Settings → Account',
        'panel.loading': 'Loading…',
        'panel.sameCurrency': 'Your balance is already in this currency',
        'panel.crossRates': 'Other currencies converted at the daily rate',
        'panel.error': 'read failed',
      },
      ru: {
        'chip.label': 'Баланс аккаунта',
        'panel.title': 'Баланс аккаунта',
        'panel.toppedUp': 'Пополненный баланс',
        'panel.bonus': 'Подарочный баланс',
        'panel.total': 'Итого',
        'panel.showIn': 'Показывать в',
        'panel.rate': '1 {base} = {rate} {target}',
        'panel.rateDate': 'курс на {date}',
        'panel.rateOwn': 'свой курс',
        'panel.rateStale': 'курс не обновлён',
        'panel.rateUnavailable': 'Курс недоступен',
        'panel.rateRefresh': 'Обновить',
        'panel.rateRefreshAria': 'Обновить курс',
        'panel.refreshBalanceAria': 'Обновить баланс',
        'panel.manual': 'Свой курс',
        'panel.manualPlaceholder': 'напр. 12,5',
        'panel.apply': 'Применить',
        'panel.reset': 'Сбросить',
        'panel.failed': 'Не удалось прочитать баланс',
        'panel.retry': 'Повторить',
        'panel.topUpHint': 'Пополнение и расходы — в Настройках → Аккаунт',
        'panel.loading': 'Загрузка…',
        'panel.sameCurrency': 'Баланс уже в этой валюте',
        'panel.crossRates': 'Другие валюты пересчитаны по курсу',
        'panel.error': 'ошибка чтения',
      },
      zh: {
        'chip.label': '账户余额',
        'panel.title': '账户余额',
        'panel.toppedUp': '充值余额',
        'panel.bonus': '赠金余额',
        'panel.total': '合计',
        'panel.showIn': '显示为',
        'panel.rate': '1 {base} = {rate} {target}',
        'panel.rateDate': '{date} 汇率',
        'panel.rateOwn': '自定义汇率',
        'panel.rateStale': '汇率未更新',
        'panel.rateUnavailable': '汇率不可用',
        'panel.rateRefresh': '刷新',
        'panel.rateRefreshAria': '刷新汇率',
        'panel.refreshBalanceAria': '刷新余额',
        'panel.manual': '自定义汇率',
        'panel.manualPlaceholder': '例如 12.5',
        'panel.apply': '应用',
        'panel.reset': '重置',
        'panel.failed': '无法读取余额',
        'panel.retry': '重试',
        'panel.topUpHint': '充值与用量记录位于“设置 → 账户”',
        'panel.loading': '加载中…',
        'panel.sameCurrency': '余额已使用该货币',
        'panel.crossRates': '其他货币按每日汇率换算',
        'panel.error': '读取失败',
      },
    }

    const memory = new Map()

    function readStore(key, fallback) {
      try {
        const raw = window.localStorage.getItem(key)
        if (raw === null || raw === undefined) return memory.has(key) ? memory.get(key) : fallback
        return JSON.parse(raw)
      } catch (error) {
        return memory.has(key) ? memory.get(key) : fallback
      }
    }

    function writeStore(key, value) {
      memory.set(key, value)
      try {
        window.localStorage.setItem(key, JSON.stringify(value))
      } catch (error) {
        // A page without storage keeps the in-memory copy only.
      }
    }

    function interpolate(text, params) {
      return String(text).replace(/\{(\w+)\}/g, function (match, name) {
        return params && params[name] !== undefined ? String(params[name]) : match
      })
    }

    function makeTranslator(language) {
      const dictionary = DICTS[language] || DICTS.en
      return function translate(key, params) {
        const value = dictionary[key] !== undefined ? dictionary[key] : DICTS.en[key]
        return interpolate(value !== undefined ? value : key, params)
      }
    }

    function activeLanguage() {
      const tag = typeof navigator !== 'undefined' && typeof navigator.language === 'string' ? navigator.language : 'en'
      const primary = tag.toLowerCase().split('-')[0]
      return DICTS[primary] ? primary : 'en'
    }

    function defaultTargetCurrency(locale) {
      const primary = String(locale || activeLanguage()).toLowerCase().split('-')[0]
      if (primary === 'ru') return 'RUB'
      if (primary === 'zh') return 'CNY'
      return 'USD'
    }

    function readTargetCurrency(locale) {
      const stored = readStore(STORE_CURRENCY, null)
      return typeof stored === 'string' && CURRENCY_CODES.indexOf(stored) >= 0 ? stored : defaultTargetCurrency(locale)
    }

    function readManualRates() {
      const stored = readStore(STORE_MANUAL, null)
      if (!stored || typeof stored !== 'object' || Array.isArray(stored)) return {}
      const next = {}
      for (const key of Object.keys(stored)) {
        const value = stored[key]
        if (typeof value === 'number' && Number.isFinite(value) && value > 0) next[key] = value
      }
      return next
    }

    function readCachedRates() {
      const stored = readStore(STORE_RATES, null)
      if (!stored || typeof stored !== 'object') return null
      if (typeof stored.base !== 'string' || typeof stored.fetchedAt !== 'number') return null
      if (!stored.rates || typeof stored.rates !== 'object') return null
      return stored
    }

    function numberValue(value) {
      if (typeof value === 'number') return Number.isFinite(value) ? value : null
      if (typeof value === 'string' && value.trim() !== '') {
        const parsed = Number(value.replace(',', '.'))
        return Number.isFinite(parsed) ? parsed : null
      }
      return null
    }

    function formatMoney(amount, code, locale) {
      const safe = Number.isFinite(amount) ? amount : 0
      try {
        return new Intl.NumberFormat(locale || 'en', {
          style: 'currency',
          currency: code,
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        }).format(safe)
      } catch (error) {
        return safe.toFixed(2) + ' ' + code
      }
    }

    function currencySymbol(code, locale) {
      try {
        const parts = new Intl.NumberFormat(locale || 'en', { style: 'currency', currency: code }).formatToParts(0)
        for (const part of parts) if (part.type === 'currency') return part.value
      } catch (error) {
        // Fall through to the code.
      }
      return code
    }

    function formatRate(value, locale) {
      if (!Number.isFinite(value)) return '—'
      const digits = value >= 100 ? 2 : value >= 1 ? 4 : 6
      try {
        return new Intl.NumberFormat(locale || 'en', { maximumFractionDigits: digits }).format(value)
      } catch (error) {
        return String(value)
      }
    }

    function formatDate(value, locale) {
      if (typeof value !== 'string' || value === '') return ''
      if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        const parts = value.split('-')
        try {
          return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]))
            .toLocaleDateString(locale || 'en', { day: '2-digit', month: '2-digit', year: 'numeric' })
        } catch (error) {
          return value
        }
      }
      const parsed = new Date(value)
      return Number.isNaN(parsed.getTime()) ? value : parsed.toLocaleDateString(locale || 'en')
    }

    /** Keep only positive finite rates for the currencies this chip offers. */
    function pickRates(table, upperCaseKeys) {
      if (!table || typeof table !== 'object') return null
      const rates = {}
      let count = 0
      for (const code of CURRENCY_CODES) {
        const value = upperCaseKeys ? table[code] : table[code.toLowerCase()]
        if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
          rates[code] = value
          count += 1
        }
      }
      return count > 0 ? rates : null
    }

    async function fetchJson(url) {
      const controller = new AbortController()
      const timer = setTimeout(function () { controller.abort() }, FETCH_TIMEOUT_MS)
      try {
        const response = await fetch(url, { signal: controller.signal, cache: 'no-store' })
        if (!response.ok) throw new Error('http ' + response.status)
        return await response.json()
      } finally {
        clearTimeout(timer)
      }
    }

    /** Fetch one day's rates for a base currency; the second source covers a blocked CDN. */
    async function fetchRates(base) {
      const lower = base.toLowerCase()
      try {
        const json = await fetchJson(
          'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/' + lower + '.json',
        )
        const table = json && typeof json === 'object' ? json[lower] : null
        const rates = pickRates(table, false)
        if (rates) {
          return { rates: rates, date: typeof json.date === 'string' ? json.date : null, source: 'currency-api' }
        }
      } catch (error) {
        console.warn('[balance-chip] primary rate source failed', error)
      }
      const json = await fetchJson('https://open.er-api.com/v6/latest/' + base)
      if (!json || json.result !== 'success') throw new Error('rate source rejected the request')
      const rates = pickRates(json.rates, true)
      if (!rates) throw new Error('rate source returned no usable rates')
      const date = typeof json.time_last_update_utc === 'string' ? json.time_last_update_utc : null
      return { rates: rates, date: date, source: 'open.er-api' }
    }

    /** Fold account wallets of one kind into per-currency amounts. */
    function mergeWallets(list) {
      const amounts = new Map()
      if (!Array.isArray(list)) return []
      for (const wallet of list) {
        if (!wallet || typeof wallet.currency !== 'string') continue
        const amount = numberValue(wallet.balance)
        if (amount === null) continue
        amounts.set(wallet.currency, (amounts.get(wallet.currency) || 0) + amount)
      }
      return Array.from(amounts.entries()).map(function (entry) {
        return { currency: entry[0], amount: entry[1] }
      })
    }

    /** Read and normalize one account balance snapshot; null means signed out. */
    async function readSnapshot(readBalance) {
      const result = await readBalance()
      if (!result || result.ok !== true) throw new Error('account call failed')
      const value = result.value
      if (value === null || value === undefined) return null
      if (value.status !== 'ready') throw new Error('account balance failed')
      const toppedUp = mergeWallets(value.value)
      const bonus = mergeWallets(value.bonusWallets)
      const totals = new Map()
      for (const wallet of toppedUp.concat(bonus)) {
        totals.set(wallet.currency, (totals.get(wallet.currency) || 0) + wallet.amount)
      }
      let base = toppedUp.length > 0 ? toppedUp[0].currency : bonus.length > 0 ? bonus[0].currency : 'CNY'
      let best = -Infinity
      for (const entry of totals) {
        if (entry[1] > best) {
          best = entry[1]
          base = entry[0]
        }
      }
      let total = 0
      for (const wallet of toppedUp.concat(bonus)) {
        if (wallet.currency === base) total += wallet.amount
      }
      return {
        toppedUp: toppedUp,
        bonus: bonus,
        base: base,
        total: total,
        at: Date.now(),
      }
    }

    /** Resolve a conversion rate: manual override, then the fetched table (direct or cross), then identity. */
    function resolveRate(from, to, rates, manual) {
      if (from === to) return { rate: 1, kind: 'same' }
      const manualRate = manual[from + '|' + to]
      if (typeof manualRate === 'number' && Number.isFinite(manualRate) && manualRate > 0) {
        return { rate: manualRate, kind: 'manual' }
      }
      if (!rates || !rates.rates) return null
      const toRate = rates.rates[to]
      if (!(typeof toRate === 'number' && Number.isFinite(toRate) && toRate > 0)) return null
      if (from === rates.base) return { rate: toRate, kind: 'auto', date: rates.date, source: rates.source }
      const fromRate = rates.rates[from]
      if (!(typeof fromRate === 'number' && Number.isFinite(fromRate) && fromRate > 0)) return null
      return { rate: toRate / fromRate, kind: 'auto', date: rates.date, source: rates.source }
    }

    function WalletGlyph() {
      return h('svg', { viewBox: '0 0 16 16', width: 14, height: 14, 'aria-hidden': true, focusable: false },
        h('path', {
          d: 'M3.2 4.1h8.1c.9 0 1.6.7 1.6 1.6v.6H4.3c-.9 0-1.7.5-1.7 1.4V5.7c0-.9.7-1.6 1.6-1.6Z',
          fill: 'currentColor',
          opacity: 0.45,
        }),
        h('rect', {
          x: 1.6, y: 5.6, width: 12.8, height: 8.3, rx: 2,
          fill: 'none', stroke: 'currentColor', strokeWidth: 1.3,
        }),
        h('circle', { cx: 11.4, cy: 9.75, r: 1.1, fill: 'currentColor' }),
      )
    }

    function ChevronGlyph(props) {
      return h('svg', { viewBox: '0 0 16 16', width: 14, height: 14, 'aria-hidden': true, focusable: false },
        h('path', {
          d: props.up ? 'M4 9.6 8 5.6l4 4' : 'M4 6.4 8 10.4l4-4',
          fill: 'none', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round',
        }))
    }

    function RefreshGlyph() {
      return h('svg', { viewBox: '0 0 16 16', width: 14, height: 14, 'aria-hidden': true, focusable: false },
        h('path', {
          d: 'M12.6 8a4.6 4.6 0 1 1-1.35-3.25',
          fill: 'none', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round',
        }),
        h('path', {
          d: 'M13 2.7v3.1H9.9',
          fill: 'none', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round',
        }))
    }

    const CSS = [
      '.dsh-bc-anchor{display:inline-flex;flex:none;position:relative;}',
      '.dsh-bc-chip{display:inline-flex;align-items:center;gap:6px;box-sizing:border-box;height:24px;padding:0 7px;border:none;border-radius:var(--dsw-radius-sm);background:transparent;color:var(--dsw-alias-label-tertiary);font:inherit;font-size:12px;line-height:20px;font-variant-numeric:tabular-nums;white-space:nowrap;cursor:pointer;}',
      '.dsh-bc-chip svg{width:14px;height:14px;flex:none;}',
      '.dsh-bc-chip:hover,.dsh-bc-chip[aria-expanded=true]{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-secondary);}',
      '.dsh-bc-chip:focus-visible,.dsh-bc-icon-btn:focus-visible,.dsh-bc-text-btn:focus-visible,.dsh-bc-select:focus-visible,.dsh-bc-input:focus-visible{outline:2px solid var(--dsw-alias-border-l1);outline-offset:1px;}',
      '.dsh-bc-amount{min-width:0;overflow:hidden;text-overflow:ellipsis;}',
      '.dsh-bc-panel{position:fixed;z-index:50;display:flex;flex-direction:column;gap:8px;box-sizing:border-box;width:336px;max-width:calc(100vw - 16px);padding:10px 12px;border-radius:var(--dsw-radius-lg);background:var(--dsw-specific-menu);-webkit-backdrop-filter:var(--dsw-menu-backdrop-filter);backdrop-filter:var(--dsw-menu-backdrop-filter);box-shadow:var(--dsw-elevation-panel);color:var(--dsw-alias-label-primary);font-size:13px;line-height:20px;overflow-y:auto;overscroll-behavior:contain;}',
      '.dsh-bc-head{display:flex;align-items:center;gap:8px;}',
      '.dsh-bc-title{flex:1 1 auto;min-width:0;font-weight:500;color:var(--dsw-alias-label-primary);}',
      '.dsh-bc-icon-btn{display:grid;flex:none;place-items:center;width:24px;height:24px;padding:0;border:none;border-radius:var(--dsw-radius-sm);background:transparent;color:var(--dsw-alias-label-tertiary);cursor:pointer;}',
      '.dsh-bc-icon-btn:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-secondary);}',
      '.dsh-bc-icon-btn:disabled{opacity:.5;cursor:default;}',
      '.dsh-bc-line{display:flex;align-items:baseline;gap:8px;min-width:0;}',
      '.dsh-bc-label{flex:none;color:var(--dsw-alias-label-tertiary);}',
      '.dsh-bc-value{margin-left:auto;color:var(--dsw-alias-label-primary);font-variant-numeric:tabular-nums;white-space:nowrap;}',
      '.dsh-bc-total .dsh-bc-label{color:var(--dsw-alias-label-secondary);font-weight:500;}',
      '.dsh-bc-total .dsh-bc-value{font-weight:500;}',
      '.dsh-bc-divider{height:1px;margin:0 -2px;background:var(--dsw-alias-separator-primary);}',
      '.dsh-bc-field{display:flex;align-items:center;gap:8px;min-width:0;}',
      '.dsh-bc-select{flex:1 1 auto;min-width:0;height:26px;padding:0 6px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-sm);background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;}',
      '.dsh-bc-select option{background:var(--dsw-specific-menu);color:var(--dsw-alias-label-primary);}',
      '.dsh-bc-rate{display:flex;align-items:center;gap:8px;flex-wrap:wrap;color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums;}',
      '.dsh-bc-meta{flex:1 1 auto;min-width:0;color:var(--dsw-alias-label-tertiary);font-size:12px;line-height:18px;}',
      '.dsh-bc-text-btn{padding:2px 6px;border:none;border-radius:var(--dsw-radius-sm);background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;cursor:pointer;}',
      '.dsh-bc-text-btn:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary);}',
      '.dsh-bc-text-btn:disabled{opacity:.5;cursor:default;}',
      '.dsh-bc-manual{display:flex;align-items:center;gap:8px;min-width:0;}',
      '.dsh-bc-input{width:92px;flex:none;height:26px;padding:0 8px;border:1px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-sm);background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;font-variant-numeric:tabular-nums;}',
      '.dsh-bc-hint{color:var(--dsw-alias-label-tertiary);font-size:12px;line-height:18px;}',
      '.dsh-bc-notice{display:flex;align-items:center;gap:8px;color:var(--dsw-alias-label-secondary);}',
    ].join('\n')

    function BalanceChip(props) {
      const currentLocale = typeof props.getLocale === 'function' ? props.getLocale() : activeLanguage()
      const t = typeof props.t === 'function' ? props.t : makeTranslator(currentLocale)
      const locale = typeof currentLocale === 'string' && currentLocale !== '' ? currentLocale : 'en'
      const useRemoteAccess = props.useRemoteAccess
      const allowed = typeof useRemoteAccess === 'function' ? useRemoteAccess('account/getBalance') : true

      const [open, setOpen] = React.useState(false)
      const [snapshot, setSnapshot] = React.useState(null)
      const [phase, setPhase] = React.useState('idle')
      const [error, setError] = React.useState('')
      const [target, setTarget] = React.useState(function () { return readTargetCurrency(currentLocale) })
      const [rates, setRates] = React.useState(readCachedRates)
      const [ratesPhase, setRatesPhase] = React.useState('idle')
      const [manualRates, setManualRates] = React.useState(readManualRates)
      const [manualDraft, setManualDraft] = React.useState('')
      const [reading, setReading] = React.useState(false)
      const [panelId] = React.useState(function () {
        return 'dsh-bc-panel-' + Math.random().toString(36).slice(2, 9)
      })
      const [anchor, setAnchor] = React.useState(null)

      const alive = React.useRef(true)
      const loadedAt = React.useRef(0)
      const inFlight = React.useRef(false)
      const wrapRef = React.useRef(null)
      const chipRef = React.useRef(null)
      const panelRef = React.useRef(null)
      const latestProps = React.useRef(props)

      React.useEffect(function () {
        latestProps.current = props
      }, [props])

      React.useEffect(function () {
        alive.current = true
        return function () { alive.current = false }
      }, [])

      const reload = React.useCallback(async function () {
        const read = latestProps.current && latestProps.current.readBalance
        if (!allowed || typeof read !== 'function') return
        if (inFlight.current) return
        inFlight.current = true
        setReading(true)
        setPhase(function (previous) {
          return previous === 'ready' || previous === 'error' ? previous : 'loading'
        })
        try {
          const next = await readSnapshot(read)
          if (!alive.current) return
          if (next === null) {
            setSnapshot(null)
            setPhase('signed-out')
            return
          }
          loadedAt.current = Date.now()
          setSnapshot(next)
          setPhase('ready')
          setError('')
        } catch (cause) {
          if (!alive.current) return
          console.warn('[balance-chip] balance read failed', cause)
          setError(String((cause && cause.message) || cause))
          setPhase('error')
        } finally {
          inFlight.current = false
          if (alive.current) setReading(false)
        }
      }, [allowed])

      React.useEffect(function () {
        void reload()
      }, [reload])

      React.useEffect(function () {
        const timer = window.setInterval(function () {
          if (document.visibilityState !== 'hidden') void reload()
        }, BALANCE_REFRESH_MS)
        return function () { window.clearInterval(timer) }
      }, [reload])

      React.useEffect(function () {
        const onWake = function () {
          if (document.visibilityState === 'hidden') return
          if (Date.now() - loadedAt.current > FOCUS_STALE_MS) void reload()
        }
        window.addEventListener('focus', onWake)
        document.addEventListener('visibilitychange', onWake)
        return function () {
          window.removeEventListener('focus', onWake)
          document.removeEventListener('visibilitychange', onWake)
        }
      }, [reload])

      React.useEffect(function () {
        if (!open) return undefined
        const onKey = function (event) {
          if (event.key !== 'Escape') return
          setOpen(false)
          const chip = chipRef.current
          if (chip && typeof chip.focus === 'function') chip.focus()
        }
        document.addEventListener('keydown', onKey)
        return function () { document.removeEventListener('keydown', onKey) }
      }, [open])

      React.useEffect(function () {
        if (!open) return undefined
        const onPointerDown = function (event) {
          const wrap = wrapRef.current
          const panel = panelRef.current
          if (wrap && event.target && wrap.contains(event.target)) return
          if (panel && event.target && panel.contains(event.target)) return
          setOpen(false)
        }
        document.addEventListener('pointerdown', onPointerDown, true)
        document.addEventListener('click', onPointerDown, true)
        return function () {
          document.removeEventListener('pointerdown', onPointerDown, true)
          document.removeEventListener('click', onPointerDown, true)
        }
      }, [open])

      const placePanel = function () {
        const chip = chipRef.current
        if (!chip || typeof chip.getBoundingClientRect !== 'function') return
        const rect = chip.getBoundingClientRect()
        const width = Math.min(336, Math.max(240, window.innerWidth - 16))
        let left = Math.round(rect.right - width)
        if (left < 8) left = 8
        if (left + width > window.innerWidth - 8) left = Math.max(8, window.innerWidth - width - 8)
        const top = Math.round(rect.bottom + 6)
        const maxHeight = Math.max(200, Math.min(window.innerHeight - top - 16, 520))
        setAnchor({ top: top, left: left, width: width, maxHeight: maxHeight })
      }

      React.useEffect(function () {
        if (!open) return undefined
        const onResize = function () { placePanel() }
        window.addEventListener('resize', onResize)
        return function () { window.removeEventListener('resize', onResize) }
      }, [open])

      const base = snapshot ? snapshot.base : 'CNY'

      const loadRates = React.useCallback(async function (force) {
        const cached = readCachedRates()
        if (!force && cached && cached.base === base && Date.now() - cached.fetchedAt < RATE_TTL_MS) {
          setRates(cached)
          setRatesPhase('ready')
          return
        }
        setRatesPhase('loading')
        try {
          const fresh = await fetchRates(base)
          const stored = { base: base, fetchedAt: Date.now(), date: fresh.date, source: fresh.source, rates: fresh.rates }
          writeStore(STORE_RATES, stored)
          setRates(stored)
          setRatesPhase('ready')
        } catch (cause) {
          console.warn('[balance-chip] rate fetch failed', cause)
          if (cached && cached.base === base) setRates(cached)
          setRatesPhase('error')
        }
      }, [base])

      React.useEffect(function () {
        if (snapshot === null) return
        const needsRates = snapshot.toppedUp.concat(snapshot.bonus).some(function (wallet) {
          return wallet.currency !== target
        })
        if (!needsRates) return
        void loadRates(false)
      }, [snapshot === null, target, base, loadRates])

      if (snapshot === null && phase !== 'error') return null
      const failed = snapshot === null
      const rate = failed ? null : resolveRate(base, target, rates, manualRates)
      const wallets = failed ? [] : snapshot.toppedUp.concat(snapshot.bonus)
      const currencies = new Set(wallets.map(function (wallet) { return wallet.currency }))
      const conversions = wallets.map(function (wallet) {
        return { wallet: wallet, rate: resolveRate(wallet.currency, target, rates, manualRates) }
      })
      const allConverted = conversions.every(function (item) { return item.rate !== null })
      let grandTotal = null
      let approximate = false
      if (allConverted) {
        grandTotal = conversions.reduce(function (sum, item) {
          return sum + item.wallet.amount * item.rate.rate
        }, 0)
        for (const item of conversions) {
          if (item.rate.kind === 'auto') {
            approximate = true
            break
          }
        }
      }
      const chipValue = grandTotal !== null ? grandTotal : (failed ? 0 : snapshot.total)
      const chipCurrency = grandTotal !== null ? target : base
      const chipAmount = failed
        ? '—'
        : (grandTotal !== null && approximate ? '≈ ' : '') + formatMoney(chipValue, chipCurrency, locale)
      const breakdown = conversions.map(function (item) {
        return formatMoney(item.wallet.amount, item.wallet.currency, locale)
      }).join(' + ')
      const rateDate = conversions.reduce(function (found, item) {
        return found !== null ? found : (item.rate && item.rate.kind === 'auto' && item.rate.date ? item.rate.date : null)
      }, null)
      const manualApplied = conversions.some(function (item) {
        return item.rate !== null && item.rate.kind === 'manual'
      })
      const rateNote = manualApplied
        ? t('panel.rateOwn')
        : rateDate
          ? t('panel.rateDate', { date: formatDate(rateDate, locale) })
          : ''
      const staleNote = ratesPhase === 'error' && currencies.size > 0 && Array.from(currencies).some(function (code) { return code !== target })
        ? t('panel.rateStale')
        : ''
      const chipTitle = failed
        ? t('panel.failed')
        : [t('panel.title') + ': ' + breakdown, rateNote, staleNote]
          .filter(function (part) { return part !== '' })
          .join(' · ')
      const autoRate = target !== base && rates && rates.base === base ? rates.rates[target] : undefined

      const chooseCurrency = function (event) {
        const code = event.target.value
        if (CURRENCY_CODES.indexOf(code) < 0) return
        setTarget(code)
        writeStore(STORE_CURRENCY, code)
        setManualDraft('')
      }

      const applyManual = function () {
        const parsed = numberValue(manualDraft)
        if (parsed === null || parsed <= 0 || parsed > 1e9) return
        const next = Object.assign({}, manualRates)
        next[base + '|' + target] = parsed
        setManualRates(next)
        writeStore(STORE_MANUAL, next)
        setManualDraft('')
      }

      const resetManual = function () {
        const next = Object.assign({}, manualRates)
        delete next[base + '|' + target]
        setManualRates(next)
        writeStore(STORE_MANUAL, next)
      }

      const walletRows = []
      for (const wallet of snapshot.toppedUp) {
        walletRows.push(h('div', { className: 'dsh-bc-line', key: 'topped-' + wallet.currency },
          h('span', { className: 'dsh-bc-label' }, t('panel.toppedUp')),
          h('span', { className: 'dsh-bc-value' }, formatMoney(wallet.amount, wallet.currency, locale)),
        ))
      }
      for (const wallet of snapshot.bonus) {
        if (wallet.amount === 0) continue
        walletRows.push(h('div', { className: 'dsh-bc-line', key: 'bonus-' + wallet.currency },
          h('span', { className: 'dsh-bc-label' }, t('panel.bonus')),
          h('span', { className: 'dsh-bc-value' }, formatMoney(wallet.amount, wallet.currency, locale)),
        ))
      }
      if (walletRows.length === 0) {
        walletRows.push(h('div', { className: 'dsh-bc-line', key: 'empty' },
          h('span', { className: 'dsh-bc-label' }, t('panel.toppedUp')),
          h('span', { className: 'dsh-bc-value' }, formatMoney(0, base, locale)),
        ))
      }

      const totalRow = currencies.size > 1 && grandTotal !== null
        ? h('div', { className: 'dsh-bc-line dsh-bc-total' },
          h('span', { className: 'dsh-bc-label' }, t('panel.total')),
          h('span', { className: 'dsh-bc-value' }, formatMoney(grandTotal, target, locale)))
        : null

      const options = CURRENCY_CODES.map(function (code) {
        let name = code
        try {
          if (typeof Intl.DisplayNames === 'function') {
            const display = new Intl.DisplayNames([locale], { type: 'currency' })
            const resolved = display.of(code)
            if (typeof resolved === 'string' && resolved !== '') {
              name = resolved.charAt(0).toUpperCase() + resolved.slice(1)
            }
          }
        } catch (cause) {
          // Keep the code when the runtime has no currency names.
        }
        return h('option', { value: code, key: code }, code + ' — ' + name)
      })

      let rateBlock = null
      if (target === base && currencies.size <= 1) {
        rateBlock = h('div', { className: 'dsh-bc-hint' }, t('panel.sameCurrency'))
      } else if (target === base) {
        rateBlock = h('div', { className: 'dsh-bc-rate' },
          h('span', null, t('panel.crossRates')),
          h('span', { className: 'dsh-bc-meta' }, ratesPhase === 'error'
            ? t('panel.rateStale')
            : rateDate ? t('panel.rateDate', { date: formatDate(rateDate, locale) }) : ''),
          h('button', {
            type: 'button',
            className: 'dsh-bc-text-btn',
            onClick: function () { void loadRates(true) },
            disabled: ratesPhase === 'loading',
            title: t('panel.rateRefreshAria'),
          }, ratesPhase === 'loading' ? '…' : t('panel.rateRefresh')),
        )
      } else {
        const rateText = rate
          ? t('panel.rate', {
            base: currencySymbol(base, locale),
            rate: formatRate(rate.rate, locale),
            target: currencySymbol(target, locale),
          })
          : t('panel.rateUnavailable')
        let meta = ''
        if (rate && rate.kind === 'manual') meta = t('panel.rateOwn')
        else meta = [rate && rate.date ? t('panel.rateDate', { date: formatDate(rate.date, locale) }) : '', ratesPhase === 'error' ? t('panel.rateStale') : ''].filter(function (part) { return part !== '' }).join(' · ')
        rateBlock = h('div', { className: 'dsh-bc-rate' },
          h('span', null, rateText),
          meta ? h('span', { className: 'dsh-bc-meta' }, meta) : h('span', { className: 'dsh-bc-meta' }),
          h('button', {
            type: 'button',
            className: 'dsh-bc-text-btn',
            onClick: function () { void loadRates(true) },
            disabled: ratesPhase === 'loading',
            title: t('panel.rateRefreshAria'),
          }, ratesPhase === 'loading' ? '…' : t('panel.rateRefresh')),
        )
      }

      const notice = phase === 'error'
        ? h('div', { className: 'dsh-bc-notice', title: error },
          h('span', null, t('panel.failed')),
          h('button', {
            type: 'button',
            className: 'dsh-bc-text-btn',
            onClick: function () { void reload() },
            disabled: reading,
          }, t('panel.retry')),
        )
        : null

      const panelBody = failed
        ? notice
        : h(React.Fragment, null,
          notice,
          walletRows,
          totalRow,
          h('div', { className: 'dsh-bc-divider' }),
          h('label', { className: 'dsh-bc-field' },
            h('span', { className: 'dsh-bc-label' }, t('panel.showIn')),
            h('select', {
              className: 'dsh-bc-select',
              value: target,
              onChange: chooseCurrency,
              'aria-label': t('panel.showIn'),
            }, options),
          ),
          rateBlock,
          target === base ? null : h('div', { className: 'dsh-bc-manual' },
            h('span', { className: 'dsh-bc-label' }, t('panel.manual')),
            h('input', {
              className: 'dsh-bc-input',
              type: 'text',
              inputMode: 'decimal',
              value: manualDraft,
              placeholder: autoRate ? formatRate(autoRate, locale) : t('panel.manualPlaceholder'),
              onChange: function (event) { setManualDraft(event.target.value) },
              onKeyDown: function (event) { if (event.key === 'Enter') applyManual() },
              'aria-label': t('panel.manual'),
            }),
            h('button', { type: 'button', className: 'dsh-bc-text-btn', onClick: applyManual, disabled: numberValue(manualDraft) === null }, t('panel.apply')),
            rate && rate.kind === 'manual'
              ? h('button', { type: 'button', className: 'dsh-bc-text-btn', onClick: resetManual }, t('panel.reset'))
              : null,
          ),
          h('div', { className: 'dsh-bc-hint' }, t('panel.topUpHint')),
        )

      const panel = anchor === null || !open
        ? null
        : h('section', {
          className: 'dsh-bc-panel',
          id: panelId,
          ref: panelRef,
          role: 'dialog',
          'aria-label': t('panel.title'),
          style: {
            top: anchor.top + 'px',
            left: anchor.left + 'px',
            width: anchor.width + 'px',
            maxHeight: anchor.maxHeight + 'px',
          },
        },
        h('div', { className: 'dsh-bc-head' },
          h('span', { className: 'dsh-bc-title' }, t('panel.title')),
          h('button', {
            type: 'button',
            className: 'dsh-bc-icon-btn',
            onClick: function () { void reload() },
            disabled: reading,
            title: t('panel.refreshBalanceAria'),
            'aria-label': t('panel.refreshBalanceAria'),
          }, h(RefreshGlyph)),
        ),
        panelBody,
        )

      return h('div', { className: 'dsh-bc-anchor', ref: wrapRef },
        h('button', {
          type: 'button',
          className: 'dsh-bc-chip',
          ref: chipRef,
          onClick: function () {
            if (open) {
              setOpen(false)
              return
            }
            placePanel()
            setOpen(true)
          },
          'aria-expanded': open,
          'aria-haspopup': 'dialog',
          'aria-controls': open ? panelId : undefined,
          'aria-label': t('chip.label') + ': ' + chipAmount,
          title: chipTitle,
        },
        h(WalletGlyph),
        h('span', { className: 'dsh-bc-amount' }, chipAmount),
        h(ChevronGlyph, { up: open }),
        ),
        panel === null ? null : createPortal(panel, document.body),
        h('style', null, CSS),
      )
    }

    return {
      inject: ['slots', 'locale', 'remote', 'remote.account', 'remoteAccess'],
      apply: function (ctx) {
        ctx.effect(function () {
          return ctx.locale.register(NS, { en: DICTS.en, ru: DICTS.ru, zh: DICTS.zh })
        }, 'balance-chip: dictionaries')

        const metadata = function () {
          return {
            // Mirrors package.json `version`; bump both together on release.
            version: '1.0.0',
            locale: ctx.locale.getSnapshot().active,
            timezoneOffsetSeconds: -new Date().getTimezoneOffset() * 60,
          }
        }

        ctx.slots.inject('conversation.session.header.utilities', function () {
          return ctx.slots.register({
            name: 'conversation.session.header.utilities',
            id: 'balance-chip',
            order: 100,
            locale: NS,
            inject: function () {
              return {
                getLocale: function () { return ctx.locale.getSnapshot().active },
                readBalance: function () {
                  return ctx.remote.account.getBalance(metadata())
                },
              }
            },
          }, BalanceChip)
        })
      },
    }
  },
})
