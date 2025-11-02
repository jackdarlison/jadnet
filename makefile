include $(PWD)/.env

run_local: build
	docker compose down || true
	docker compose up

deploy: build save
	ssh $(SERVER_URL) "mkdir -p $(TARGET_DIR)/content"
	ssh $(SERVER_URL) "cd $(TARGET_DIR) && (docker compose down || true)"
	scp website.tar.gz .env compose.yaml $(SERVER_URL):$(TARGET_DIR)
	scp -r content $(SERVER_URL):$(TARGET_DIR)
	ssh $(SERVER_URL) "cd $(TARGET_DIR) && docker load < website.tar.gz"
	ssh $(SERVER_URL) "cd $(TARGET_DIR) && rm *.tar.gz"
	ssh $(SERVER_URL) "cd $(TARGET_DIR) && docker compose up"

build:
	docker build -f dockerfile.website -t $(WEBSITE_IMAGE_TAG) .

save:
	docker save -o website.tar $(WEBSITE_IMAGE_TAG)
	gzip -f website.tar