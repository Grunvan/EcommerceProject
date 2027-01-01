.PHONY: install test coverage e2e seed up down

install:
	npm install
	npm run install:apps

test:
	npm run test:api

coverage:
	npm run test:coverage

seed:
	npm run seed

e2e:
	npm run test:e2e

up:
	docker compose up -d

down:
	docker compose down
