# Optional so `make test` works without deployment config; docker/deploy targets check for it.
-include $(PWD)/.env

.PHONY: run_local deploy build save check_env test test_backend test_e2e

run_local: build
	docker compose down || true
	docker compose up

deploy: build save
	ssh $(SERVER_URL) "cd $(TARGET_DIR) && (docker compose down || true)"
	scp website.tar.gz .env compose.yaml $(SERVER_URL):$(TARGET_DIR)
	ssh $(SERVER_URL) "cd $(TARGET_DIR) && docker load < website.tar.gz"
	ssh $(SERVER_URL) "cd $(TARGET_DIR) && rm *.tar.gz"
	ssh $(SERVER_URL) "cd $(TARGET_DIR) && docker compose up"

build: check_env
	docker build -f dockerfile.website -t $(WEBSITE_IMAGE_TAG) .

check_env:
	@test -n "$(WEBSITE_IMAGE_TAG)" || (echo "Missing .env (WEBSITE_IMAGE_TAG not set)" && exit 1)

# Run every test suite: Rust unit/route tests, then Playwright against a locally built server
test: test_backend test_e2e

test_backend:
	cargo test

test_e2e: node_modules
	npx playwright install chromium
	npx playwright test

node_modules: package.json package-lock.json
	npm ci
	@touch node_modules

save: check_env
	docker save -o website.tar $(WEBSITE_IMAGE_TAG)
	gzip -f website.tar