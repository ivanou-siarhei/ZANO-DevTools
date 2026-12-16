# Zano DevTools — MVP Specification

**Версия:** 1.0 · Самостоятельная редакция раздела DevTools из Zano Ecosystem Toolkit от 2026-12-15.

**Tagline:** Exact numbers. Clear RPC. Fewer integration mistakes.

Спецификация на русском; интерфейс и публичный README — на английском. Learning Mode — на русском. Из исходного общего документа извлечены общие правила, раздел DevTools и относящиеся к нему источники. Функциональный объём сохранён; неприменимые требования CLI удалены, стартовый промпт адаптирован к локальному браузерному инструменту без live RPC.

## Содержание

- [0. Общие правила](#0-общие-правила)
- [1. Zano DevTools](#1-zano-devtools)
- [2. Источники и ограничения исследования](#2-источники-и-ограничения-исследования)
- [3. Стартовый промпт для агента](#3-стартовый-промпт-для-агента)

---

# 0. Общие правила

## 0.1. Продуктовая стратегия

DevTools имеет собственный репозиторий, самостоятельную ценность и небольшой MVP. Не создавать общий монорепозиторий, универсальную платформу, обязательную связку между сервисами или новую инфраструктуру только ради повторного использования кода.

Уже существующие проекты:

- [Zano Asset Radar](https://github.com/ivanou-siarhei/ZANO_Assets-Radar) — каталог и исследование идентичности активов, наблюдаемое предложение.
- [Zano Asset Studio](https://github.com/ivanou-siarhei/ZANO-Assets-Studio) — проектирование актива, планирование эмиссии и распределения.

Использовать их как референсы для оформления, арифметики и тестирования. Перед заимствованием кода проверить лицензию, актуальные интерфейсы и сохранить необходимые уведомления. Не подключать эти приложения как обязательные сетевые зависимости.

DevTools не хранит средства, не выпускает токены, не подписывает транзакции и не запрашивает seed phrase, private spend key, private view key или tracking seed.

## 0.2. Стек и окружение

- Node.js 24 LTS (локально 24.24.0, CI и Vercel — 24.x); закрепить версию менеджера пакетов. Для новых проектов можно использовать pnpm 9.15.0 как совместимый с существующим процессом вариант, если зависимости поддерживают его.
- TypeScript strict, ESLint, Prettier, Vitest. Zod для входных форматов, когда оправдано.
- Web: Next.js Static Export, React, SCSS/CSS Modules. Не использовать Tailwind. Клиентские компоненты только там, где нужна интерактивность.
- CLI не входит в MVP DevTools.
- Playwright для ключевых пользовательских сценариев; GitHub Actions на Linux; публичный статический сайт — Vercel или GitHub Pages.
- BigInt и точные десятичные строки для целочисленной финансовой арифметики. Большие JSON-числа читать без потерь; проверять типы после безопасного разбора. Не использовать Number для точных сумм.
- Не добавлять БД, Redis, Docker, постоянный backend, авторизацию или платную инфраструктуру без отдельного обоснования и согласия владельца.

## 0.3. Общая визуальная система

Фирменная основа (референс: [Zano Media Kit](https://zano.org/media-kit)):

| Назначение                 | Цвет                  |
| -------------------------- | --------------------- |
| Primary                    | `#274CFF`             |
| Cyan accent                | `#16D1D6`             |
| Purple accent              | `#601FFF`             |
| Midnight                   | `#0C0C3A`             |
| Dark background / surface  | `#080B20` / `#111631` |
| Light background / surface | `#F4F6FC` / `#FFFFFF` |

Использовать семантические design tokens, Light/Dark/System, адаптивность, доступные подписи полей, видимый фокус и WCAG AA для функциональных элементов. Успех, предупреждение и ошибка различаются также текстом/значком, не только цветом. Это независимые community tools, не официальные продукты Zano.

## 0.4. Рабочий процесс Spec Flow

В выбранном репозитории:

```text
AGENTS.md                  # правила работы агентов
README.md                  # продукт, демонстрация, запуск, ограничения, roadmap
package.json
pnpm-lock.yaml
.github/workflows/ci.yml
docs/
  PROJECT.md               # цель и границы
  SPEC.md                  # единственный источник требований
  DECISIONS.md             # принятые архитектурные решения (ADR)
  KNOWLEDGE.md             # устойчивые технические знания
  FINDINGS.md              # источники, реальные RPC-пробы, результаты исследований (если нужны)
  HANDOFF.md               # короткое актуальное состояние и следующая задача
```

Этот документ — самостоятельная спецификация DevTools; сохранить его как docs/SPEC.md. Не превращать DECISIONS в ежедневный журнал. HANDOFF обновлять в конце сессии, не накапливать старые отчёты. Требования из SPEC изменяет только владелец или агент по его явному решению.

Этапы: исследование → чистое ядро и тесты → UI → интеграция → приёмка. После прохождения критериев этапа переходить дальше самостоятельно. Если отсутствует необязательный источник данных, продолжать независимые задачи, явно маркируя ограничения. Стоп для обязательной неподтверждённой семантики, риска ложного результата проверки или нарушения приватности; не имитировать успешную проверку.

Параллельная работа допустима после согласования контрактов: каждому агенту отдельная ветка и Git Worktree, отдельный набор файлов. Один интегратор отвечает за общую схему, lockfile, документацию и финальную сборку. Не делать merge в main или публичное развёртывание без согласия владельца. Не менять NVM Firewall, системную безопасность или секреты самостоятельно.

## 0.5. Общие критерии качества и релиза

Обязательные команды для web-проекта (или их задокументированные эквиваленты): `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm format:check`, `pnpm build`, `pnpm test:e2e`. Проверить статический экспорт в корне и подпапке. Принимать только реально выполненные проверки. При Windows/NVM-блокере — CI в отдельной ветке с разрешения владельца; не ослаблять тесты. CI по умолчанию использует fixtures/локальные mock-серверы, без сетевых обращений к публичным узлам.

Перед сдачей: ручная проверка ключевого сценария, мобильного интерфейса (где применимо), актуальный README, скриншоты, лицензия MIT (при согласии владельца), публичное демо либо явно обозначенное демонстрационное представление, описание Quest: название, описание, ссылка на репозиторий. Не обещать Quest XP.

**Learning Mode:** после значимого этапа кратко по-русски объяснить инженерную проблему, выбранное решение, альтернативу, риски, реальные результаты тестов и 2–3 файла для изучения. Не блокировать реализацию образовательными отчётами.

---

# 1. Zano DevTools

_Exact numbers. Clear RPC. Fewer integration mistakes._

## 1.1. Цель и границы

Набор локальных инструментов для разработчиков Zano, который устраняет ошибки атомарных единиц, JavaScript precision, JSON-RPC и дескрипторов. В отличие от Studio, DevTools не проектирует токеномику, не моделирует Mint/Burn и не сохраняет проекты. В отличие от Node Doctor — не отправляет запросы и не диагностирует сеть. Все операции происходят в браузере.

Изучить [D1–D5](#2-источники-и-ограничения-исследования): суммы кошелька в atomic units, точность может отличаться для разных assets, descriptor API и структура JSON-RPC. Лимиты и поля закрепить за конкретной версией документации/релиза. 64 hex — проверка формата Asset ID, не его существования. Для uint64 использовать точную верхнюю границу 18446744073709551615, не выдавая её за исчерпывающий набор правил протокола.

## 1.2. Архитектура

Next.js static export; чистые функции `lib/units.ts`, `lib/precision.ts`, `lib/json-inspector.ts`, `lib/asset-inspector.ts`, `lib/rpc-templates.ts`, `lib/codegen.ts`. UI каждого инструмента отдельный, общей памяти с пользовательскими секретами нет. Web Worker для больших JSON только при измеренной необходимости; на старте ограничить размер и сложность входа. Не отправлять telemetry, не передавать JSON/метаданные серверу.

## 1.3. Инструменты MVP

### A. Atomic Unit Converter

Два направления: human → atomic, atomic → human. Ввод строкой; precision целое неотрицательное. Пресеты ZANO 12 и fUSD 4 только после сверки с источниками, ручное значение 0–36 как ресурсный лимит приложения (не утверждение о допустимом диапазоне протокола). Вход до 128 символов. Запрещать экспоненциальную запись и знак минус для суммы, лишние дробные знаки, выход за uint64 при включённом режиме uint64 (по умолчанию). Десятичный разделитель — точка; не исправлять неоднозначные разделители молча. При обратном преобразовании показать точную строку без экспоненты. Нулевые значения допустимы.

Формула: `atomic = integerPart * 10^decimals + paddedFraction`; обратное преобразование целочисленным делением и остатком. Показать минимальную единицу и максимальную представимую сумму, кнопку Copy.

### B. Precision Inspector

Сравнить введённое целое с результатом преобразования через JavaScript Number, отобразить фактически представляемое целое и абсолютную ошибку, `Number.isSafeInteger`, риск дальнейшей арифметики. Отдельно различать «значение точно представимо» и «безопасное целое». Для этого инструмента Number используется намеренно только в демонстрационной ветке; эталон BigInt. Обработать Infinity/NaN, не вызывать BigInt на них. MVP ограничить целыми числами, без обещания анализа всех floating-point ошибок.

### C. JSON Inspector

Импорт текстом/локальным файлом JSON, форматирование без потери числовых лексем, поиск целых вне safe range, дубликатов ключей (включая экранированные имена), слишком глубокой вложенности, синтаксических ошибок и чисел, которые требуют внимания. Показать путь JSON Pointer, исходную лексему и категорию. Для десятичных и экспоненциальных чисел не выдавать неопределённое сравнение за проверку точности; маркировать их как требующие отдельного анализа.

Не вызывать обычный JSON.parse до проверки на дубликаты и потери чисел. Выбрать поддерживаемый lossless parser/tokenizer; если не обнаруживает дубликаты, добавить проверку через проверенный токенизатор или ограничить заявленную функциональность с одобрения владельца. Не писать собственный общий JSON-парсер без необходимости. Не исполнять JSON, не интерпретировать HTML, не merge недоверенные ключи в прототипы объектов. Ограничения приложения: 1 MiB, depth 64, максимум 50 000 узлов, длина числовой лексемы 256; ограничения проверять до/во время опасной обработки, а не после исчерпания ресурсов. Допустимо уменьшить лимиты по результатам измерений.

### D. Asset Inspector

Проверка 64-hex Asset ID (формат; каноническое представление lowercase), импорт JSON `asset_descriptor` из `get_asset_info` или дескриптора отдельно, извлечение exact current/max supply, decimals, ticker, full_name и других поддержанных полей. Показать human/atomic, долю current/max и минимальную единицу. Не заменять отсутствующие/невалидные значения нулями; `max=0` → ratio unavailable; при `current > max` — аномалия, не исправление. При hidden/unavailable supply показывать ограничения согласно версии. Метаданные инертны. Не определять официальность актива по тикеру или валидности ID.

### E. RPC Request Builder & Code Examples

Только генератор запросов, без кнопки Send/Execute. Предустановленные read-only daemon templates: `getinfo`, `getlastblockheader`, `getblockheaderbyheight`, `get_asset_info`, `get_assets_list`. Схемы и параметры сверить с конкретным релизом, фиксировать источники и версии. Для getinfo использовать подтверждённые минимальные flags. Для get_assets_list — ограниченные count/offset (лимиты интерфейса, не протокола). Не поддерживать методы wallet/admin, подписи, transfer, deploy, emit, burn, arbitrary RPC и секреты.

Генерировать JSON-RPC body, пример PowerShell/curl (с безопасным quoting; при необходимости body через файл), TypeScript fetch и Python requests. Endpoint в примере — локальный daemon; не генерировать код с credentials или отключением TLS. Параметры передавать через безопасную сериализацию, не вставлять пользовательский ввод напрямую в shell-код. Подписи примеров: `Read-only example`, `Not executed by DevTools`. Пример TypeScript обязан показать разбор больших чисел без потерь или чтение raw response text, не обычный `response.json()` для финансовых чисел. Для Python учитывать точность integer и Decimal при необходимости.

## 1.4. Контракты и UX

Тип `Result<T> = { ok: true; value: T; warnings: Warning[] } | { ok: false; errors: ValidationError[] }`. Внутри BigInt, в отчётах/примерах — строки либо lossless JSON-числа, согласно конкретному внешнему контракту. Не смешивать Studio draft JSON с raw Zano descriptor.

Навигация `Units / Precision / JSON / Assets / RPC / About`. Каждый инструмент имеет `Load example`, `Clear`, `Copy`, объяснение ошибки и ссылку на docs. Сохранение пользовательских JSON и запросов не требуется. После обновления страницы входы не восстанавливать автоматически; тема может храниться локально. На публичном хостинге не загружать внешние ресурсы из JSON.

## 1.5. Контрольные примеры

| Ввод                                          | Ожидается                                                 |
| --------------------------------------------- | --------------------------------------------------------- |
| 12.5, 12 decimals                             | 12500000000000 atomic                                     |
| 0.0001, 4 decimals                            | 1 atomic                                                  |
| 0.00001, 4 decimals                           | ошибка excess precision                                   |
| 18446744073709551615 atomic, 12 decimals      | 18446744.073709551615                                     |
| 18446744073709551616 atomic в uint64 mode     | overflow                                                  |
| 9007199254740993 в Precision                  | Number фактически представляет 9007199254740992, ошибка 1 |
| 9007199254740992 в Precision                  | точно представимо, но не safe integer                     |
| JSON `{"amount":18446744073709551615}`        | значение сохраняется без потери                           |
| JSON `{"x":1,"\u0078":2}`                     | дубликат ключа x                                          |
| current=12 000 000, max=1 000 000 000 000 000 | 0.0000012%, не 0.00%                                      |

## 1.6. Этапы и приёмка

| Этап | Результат                                                                        |
| ---- | -------------------------------------------------------------------------------- |
| 0    | Документация и версии RPC templates, сравнение с готовыми функциями Radar/Studio |
| 1    | Exact arithmetic, Units + Precision, таблица boundary tests                      |
| 2    | JSON и Asset Inspector, ограничение входов, тесты parser/security                |
| 3    | RPC Builder + code examples, безопасная генерация и golden tests                 |
| 4    | UI, mobile, accessibility, статический экспорт, CI и README                      |

Обязательные тесты: точность и round trip на uint64, ноль, 0/4/12/18 decimals, превышение лимитов, малые проценты, duplicate keys/escaped keys, XSS metadata, invalid JSON, deep/oversized input, неизвестный метод шаблона, command injection через поля (вывод остаётся данными), корректность JSON body, отсутствие автоматических сетевых запросов. Проверить синтаксис генерируемого кода на тестовых параметрах без внешнего RPC.

**Приёмка:** пять групп инструментов работают локально, все контрольные примеры проходят, ничего не исполняет RPC, нет wallet SDK, ни один инструмент не теряет финансовую точность, статическое демо доступно после разрешения владельца.

## 1.7. Roadmap

- npm-библиотека exact units и JSON-safe утилит для Zano, при наличии спроса.
- Schema diff между релизами RPC, дополнительные документированные read-only templates.
- TypeScript/Python integration snippets, PWA, импорт отчётов Node Doctor для анализа схем.
- Полная Unicode-проверка идентификаторов только если нужна; не дублировать Identity Check из Studio.

---

# 2. Источники и ограничения исследования

Источники перенесены из общей спецификации от 2026-12-15. Перед реализацией проверить актуальность и применимость к выбранному релизу Zano. В рамках выделения этой спецификации новые RPC-вызовы или проверки протокола не выполнялись. Лимиты приложения, UX и этапы — предложенные требования, а не утверждения о правилах протокола.

## DevTools

- D1 — [Wallet RPC Mode](https://docs.zano.org/docs/build/rpc-api/testnet/wallet-rpc/) — атомарные единицы (страница testnet, проверить применимость к выбранному mainnet релизу).
- D2 — [Exchange integration guide](https://docs.zano.org/docs/build/exchange-guidelines/multi-assets-custody-guide/) — различная точность Confidential Assets.
- D3 — [get_asset_info](https://docs.zano.org/docs/build/rpc-api/daemon-rpc-api/get_asset_info/) — поля дескриптора.
- D4 — [get_assets_list](https://docs.zano.org/docs/build/rpc-api/daemon-rpc-api/get_assets_list/) — каталог и пагинация.
- D5 — [How to call API](https://docs.zano.org/docs/build/rpc-api/how-to-call-api/) — контекст RPC; см. также N1–N3.

## Дополнительные источники RPC

- N1 — [getinfo](https://docs.zano.org/docs/build/rpc-api/daemon-rpc-api/getinfo/) — flags и reported state.
- N2 — [getlastblockheader](https://docs.zano.org/docs/build/rpc-api/daemon-rpc-api/getlastblockheader/) — заголовок последнего блока.
- N3 — [getblockheaderbyheight (Develop)](https://docs.zano.org/docs/build/rpc-api/develop/daemon-rpc-api/getblockheaderbyheight/) — запрос по высоте; проверить соответствие релизу.

Общий источник для закрепления релиза: [официальный репозиторий hyle-team/zano](https://github.com/hyle-team/zano). Не считать номера/поля в примерах docs автоматически актуальными для любого бинарника. В Stage 0 записать точный commit и использованные файлы исходников. Для учебного контента указывать источники и не воспроизводить их текст целиком.

---

# 3. Стартовый промпт для агента

```text
Implement Zano DevTools according to docs/SPEC.md.
Read AGENTS.md and the relevant project documentation if present.

Start with Stage 0. Verify the protocol assumptions against a pinned official
Zano release and the referenced documentation. Distinguish documented facts,
verified behavior, application-level constraints, and unresolved questions.
Use official documentation, source code and offline fixtures. Do not execute
live RPC requests, interact with wallets, or perform transactions.

Use a small modular architecture, TypeScript strict, Node.js 24, pinned pnpm,
Next.js static export and SCSS. Implement only the five specified tools:
Atomic Unit Converter, Precision Inspector, JSON Inspector, Asset Inspector,
and RPC Request Builder & Code Examples.
Reuse suitable Radar/Studio code only after checking its license and contract.
Do not expand the MVP, add paid infrastructure, or invent protocol behavior.

Implement stages incrementally with targeted tests. Proceed when the current
stage's mandatory criteria pass. Never claim that unexecuted tests passed.
Preserve exact integers and numeric lexemes. Generated RPC requests and code
are examples only, never executed by the application.

Maintain concise PROJECT, DECISIONS, KNOWLEDGE, FINDINGS and HANDOFF records.
If Windows/NVM blocks verification, report the issue; do not modify security
settings. Use existing CI or propose an isolated feature-branch CI run.
Do not push, merge, or deploy without explicit owner approval.

After each major milestone, provide a short Learning Mode report in Russian.
Before release, report actual test evidence, manual checks and limitations.
```
