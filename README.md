# Moderation Bot

Discord-бот модерации: мут, варн, бан, история наказаний, анти-обход, лог-канал, DM-уведомления.

## Установка

```bash
npm install
```

## Настройка

1. Скопируй `.env.example` → `.env`
2. Заполни:
   - `DISCORD_TOKEN` — Discord Developer Portal → Bot → Token
   - `CLIENT_ID` — Discord Developer Portal → General Information → Application ID
   - `MONGO_URI` — MongoDB Atlas → Connect → Drivers
   - `GUILD_ID` — необязательно, только для мгновенной регистрации команд на одном сервере при разработке

На Render — эти переменные задаются в Dashboard → Environment, а не файлом `.env`.

## Запуск

```bash
npm run deploy   # регистрирует слэш-команды в Discord (запускать при каждом изменении команд)
npm start        # запускает бота
```

## Деплой на Render

1. New → Web Service → подключить репозиторий
2. Build Command: `npm install`
3. Start Command: `npm start`
4. Добавить переменные окружения из `.env.example` во вкладке Environment
5. После первого деплоя один раз выполнить `npm run deploy` (Render Shell или локально с тем же `.env`)
6. Настроить пинг через UptimeRobot на URL сервиса — HTTP-эндпоинт `/` уже отдаёт 200 (см. `keep-alive.js`), чтобы Render free-тариф не засыпал

## Структура

- `commands/moderation/` — 27 модерационных команд
- `commands/utility/` — userinfo, serverinfo, avatar
- `systems/moderation/` — вся бизнес-логика (embed-builder, scheduler, bypass-detection, immunity, logger, dm-notifier)
- `database/` — подключение MongoDB + модели
- `events/` — обработчики событий Discord
- `interactions/` — обработчики кнопок и select-меню

## Первые шаги после запуска

В Discord выполни `/settings logchannel` и `/settings immunity-add`, чтобы настроить лог-канал и роли с иммунитетом.
