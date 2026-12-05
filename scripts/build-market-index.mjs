// Builds the plugin market index (format 1) for dsh-balance-converter and
// validates it with the validator shipped inside a local DSH installation.
//
//   node scripts/build-market-index.mjs [path-to-dsh-install]
//
// The validator path can also come from DSH_INSTALL_DIR. Set MARKET_OUT to
// write the index somewhere other than ./market/index.json.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'))
const icon = fs.readFileSync(path.join(root, 'icon.svg'))
const iconData = 'data:image/svg+xml;base64,' + icon.toString('base64')

let publishTimestamp = Math.floor(Date.now() / 1000)
try {
  const response = await fetch('https://registry.npmjs.org/' + pkg.name)
  if (response.ok) {
    const packument = await response.json()
    const published = packument.time && packument.time[pkg.version]
    if (typeof published === 'string') {
      const parsed = Math.floor(Date.parse(published) / 1000)
      if (Number.isFinite(parsed) && parsed > 0) publishTimestamp = parsed
    }
  }
} catch (error) {
  console.warn('registry time unavailable, using the build time:', error.message)
}

const index = {
  format: 1,
  title: {
    en: 'DSH community plugins',
    ru: 'Плагины сообщества DSH',
    zh: 'DSH 社区插件',
  },
  description: {
    en: 'Small, focused plugins for DeepSeek Harness that are not part of the official catalog.',
    ru: 'Небольшие плагины для DeepSeek Harness, которых нет в официальном каталоге.',
    zh: 'DeepSeek Harness 的非官方小型插件。',
  },
  metadata: {
    categories: {
      account: { title: { en: 'Account', ru: 'Аккаунт', zh: '账户' } },
    },
    labels: {},
    sortKeys: {},
  },
  plugins: [
    {
      name: pkg.name,
      title: { en: 'Balance converter', ru: 'Баланс с конвертацией', zh: '余额换算' },
      repository: { url: 'https://github.com/MRwoof80/dsh-balance-converter' },
      description: {
        en: pkg.description,
        ru: 'Показывает баланс аккаунта DeepSeek в шапке сессии и пересчитывает его в выбранную валюту: общий итог по кошелькам, 37 валют, свой курс.',
        zh: '在会话标题栏显示 DeepSeek 账户余额，并按所选货币换算：多钱包合计、37 种货币、自定义汇率。',
      },
      icon: iconData,
      metadata: {
        category: 'account',
        keywords: ['balance', 'currency', 'converter', 'account', 'header'],
        labels: [],
        sortKeys: {},
      },
      versions: [
        {
          version: pkg.version,
          publishTimestamp,
          source: { type: 'npm' },
          engines: pkg.engines ?? {},
        },
      ],
    },
  ],
}

const outFile = process.env.MARKET_OUT
  ? path.resolve(process.env.MARKET_OUT)
  : path.join(root, 'market', 'index.json')
fs.mkdirSync(path.dirname(outFile), { recursive: true })
fs.writeFileSync(outFile, JSON.stringify(index, null, 2) + '\n', 'utf8')

const installDir = process.argv[2] ?? process.env.DSH_INSTALL_DIR
if (!installDir) {
  console.log('index written to', outFile)
  console.log('validation skipped: pass the DSH installation path or set DSH_INSTALL_DIR')
  process.exit(0)
}

const validatorUrl = pathToFileURL(
  path.join(installDir, 'node_modules', '@deepseek-ai', 'dsh-plugin-market-index', 'lib', 'index.js'),
).href
const { parseMarketIndex, marketInstallTarget } = await import(validatorUrl)
const parsed = parseMarketIndex(JSON.parse(fs.readFileSync(outFile, 'utf8')), 'https://example.com/dsh/index.json')
console.log('index bytes:', fs.statSync(outFile).size)
console.log('validated plugins:', parsed.plugins.map(plugin => plugin.name).join(', '))
console.log('validated versions:', parsed.plugins.flatMap(plugin => plugin.versions.map(v => v.version + ' (' + v.source.type + ')')).join(', '))
console.log('install target:', JSON.stringify(marketInstallTarget(parsed.plugins[0].name, parsed.plugins[0].versions[0])))
