# EcommerceProject

Интернет-магазин на Next.js 13 (Pages Router), MongoDB/Mongoose, NextAuth, Stripe и AWS S3, состоящий из двух приложений:
- `ecommerce-front/` — витрина магазина (каталог, поиск, категории, отзывы, корзина, оформление заказа, личный кабинет).
- `ecommerce-admin/` — панель администратора (CRUD товаров, категорий, заказов, администраторов, настроек и загрузки изображений).

## Локальный запуск

Скопируйте `.env.example` в `.env` (или задайте переменные окружения) и запустите стек через Docker Compose:

```bash
cp .env.example .env
docker compose up -d
```

Витрина будет доступна на `http://localhost:3000`, админка — на `http://localhost:3001`, MongoDB — на `localhost:27017`.

## Тестирование

[![CI](https://github.com/Grunvan/EcommerceProject/actions/workflows/ci.yml/badge.svg)](https://github.com/Grunvan/EcommerceProject/actions/workflows/ci.yml)

Automated unit, MongoDB-backed Next.js API, and Playwright E2E test suite for storefront and admin apps.

### Состав тестов

- **Unit-тесты (`tests/unit/cart-storage.test.js`)**: добавление и удаление товаров в корзине, очистка `localStorage` при удалении последнего товара, обработка битого JSON и расчёт итоговой суммы с доставкой.
- **API-тесты витрины (`tests/api/front/`)**: `/api/checkout` (расчёт `unit_amount`, согласованность валют, отсутствие `shippingFee`, валидация), `/api/webhook` (проверка подписи Stripe, обновление статуса оплаты), `/api/orders`, `/api/wishlist`, `/api/address` (401 без сессии, изоляция по пользователю), `/api/products` (фильтрация, сортировка, экранирование regex), `/api/cart`, `/api/reviews`, `/api/settings` и валидация Mongoose-моделей.
- **API-тесты админки (`tests/api/admin/`)**: проверка авторизации `isAdminRequest` (401 для анонимных и не-админов, доступ для `Admin` из БД), защита `/api/orders`, CRUD и валидация `/api/products`, `/api/categories`, `/api/admins`, `/api/settings`.
- **Playwright E2E (`tests/e2e/`)**:
  - `front.spec.js`: главная страница, каталог, карточка товара, поиск, категории, корзина (+/-/удаление до пустой и проверка сохранения после reload), оформление заказа с моком Stripe.
  - `admin.spec.js`: вход в админку через тестовый bypass, CRUD категорий и товаров с проверкой появления товара на витрине, просмотр заказов и настроек.

### Запуск локально

```bash
# Установка зависимостей
make install

# Unit и API тесты (локально через mongodb-memory-server, в CI через mongo:6)
npm run test:api
npm run test:coverage

# E2E на Playwright (при запущенных MongoDB, ecommerce-front на :3000 и ecommerce-admin на :3001)
MONGODB_URI=mongodb://127.0.0.1:27017/ecommerce_test npm run seed
npm run test:e2e
```
