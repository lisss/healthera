.PHONY: help build up down dev test clean logs

# Default target
help: ## Show this help message
	@echo "Available commands:"
	@echo "\n\033[33mProvider Configuration:\033[0m"
	@echo "  Set PROVIDERS environment variable to control which queue systems to use:"
	@echo "  - PROVIDERS=sqs-provider          (SQS only)"
	@echo "  - PROVIDERS=rabbitmq-provider     (RabbitMQ only)"
	@echo "  - PROVIDERS=sqs-provider,rabbitmq-provider (Both - default)"
	@echo "\n\033[33mCurrently configured providers:\033[0m $(call get_providers)"
	@echo "\n\033[33mCommands:\033[0m"
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | sort | awk 'BEGIN {FS = ":.*?## "}; {printf "\033[36m%-20s\033[0m %s\n", $$1, $$2}'

# Production commands
build: ## Build the Docker image
	docker-compose build

up: ## Start all services in production mode
	docker-compose up -d

down: ## Stop all services
	docker-compose down

# Development commands
dev-up: ## Start only the queue services for development
	docker-compose -f docker-compose.dev.yml up -d

dev-down: ## Stop the development queue services and application
	@echo "Stopping application processes..."
	@lsof -ti:3000 | xargs kill -9 2>/dev/null || echo "No application processes found on port 3000"
	@pkill -f "yarn start:dev" 2>/dev/null || echo "No yarn start:dev processes found"
	@pkill -f "nest start" 2>/dev/null || echo "No nest start processes found"
	@echo "Stopping queue services..."
	docker-compose -f docker-compose.dev.yml down

dev-logs: ## Show logs from development services
	docker-compose -f docker-compose.dev.yml logs -f

# Application commands
start: ## Start the application in development mode
	@echo "Checking for existing processes on port 3000..."
	@lsof -ti:3000 | xargs kill -9 2>/dev/null || echo "No processes found on port 3000"
	@echo "Starting application..."
	@yarn start:dev

stop-app: ## Stop any running application processes
	@echo "Stopping application processes..."
	@lsof -ti:3000 | xargs kill -9 2>/dev/null || echo "No application processes found on port 3000"
	@pkill -f "yarn start:dev" 2>/dev/null || echo "No yarn start:dev processes found"
	@pkill -f "nest start" 2>/dev/null || echo "No nest start processes found"

check-ports: ## Check what's running on common ports
	@echo "Checking port usage..."
	@echo "Port 3000 (Application):"
	@lsof -i:3000 2>/dev/null || echo "  No processes on port 3000"
	@echo "Port 4566 (LocalStack):"
	@lsof -i:4566 2>/dev/null || echo "  No processes on port 4566"
	@echo "Port 15672 (RabbitMQ Management):"
	@lsof -i:15672 2>/dev/null || echo "  No processes on port 15672"

start-with-queues: ## Start queue services and then the application
	@echo "Starting queue services..."
	@make dev-up
	@echo "Waiting for services to be ready..."
	@sleep 5
	@echo "Starting application..."
	@make start

test: ## Run tests
	yarn test

test-watch: ## Run tests in watch mode
	yarn test:watch

test-cov: ## Run tests with coverage
	yarn test:cov

# Utility commands
logs: ## Show application logs
	docker-compose logs -f app

clean: ## Clean up Docker resources
	docker-compose down -v
	docker system prune -f

# Providers detection
define get_providers
$(shell echo "$${PROVIDERS:-sqs-provider,rabbitmq-provider}" | tr ',' ' ')
endef

define has_sqs
$(shell echo "$(call get_providers)" | grep -q "sqs" && echo "true" || echo "false")
endef

define has_rabbitmq
$(shell echo "$(call get_providers)" | grep -q "rabbitmq" && echo "true" || echo "false")
endef

# Queue management commands
# TODO: add ability to set up queues for any provider
setup-queues: ## Set up default queues based on PROVIDERS environment variable
	@echo "Setting up default queues for providers: $(call get_providers)"
	@if [ "$(call has_sqs)" = "true" ]; then \
		echo "Setting up SQS queues..."; \
		echo "Creating SQS queue: healthera-input"; \
		curl -X GET "http://localhost:4566/?Action=CreateQueue&QueueName=healthera-input" -H 'Accept: application/json' | python3 -m json.tool; \
		echo "Creating SQS queue: healthera-output"; \
		curl -X GET "http://localhost:4566/?Action=CreateQueue&QueueName=healthera-output" -H 'Accept: application/json' | python3 -m json.tool; \
	fi
	@if [ "$(call has_rabbitmq)" = "true" ]; then \
		echo "Setting up RabbitMQ queues..."; \
		echo "Creating RabbitMQ queue: healthera-input"; \
		curl -i -u guest:guest -H "content-type:application/json" -X PUT "http://localhost:15672/api/queues/%2F/healthera-input" -d '{"durable":false}' | python3 -c "import sys,json; [print(json.dumps(json.loads(line), indent=2)) if line.strip() and line.strip().startswith('{') else print(line.strip()) for line in sys.stdin if line.strip()]" 2>/dev/null || echo "Queue creation completed"; \
		echo "Creating RabbitMQ queue: healthera-output"; \
		curl -i -u guest:guest -H "content-type:application/json" -X PUT "http://localhost:15672/api/queues/%2F/healthera-output" -d '{"durable":false}' | python3 -c "import sys,json; [print(json.dumps(json.loads(line), indent=2)) if line.strip() and line.strip().startswith('{') else print(line.strip()) for line in sys.stdin if line.strip()]" 2>/dev/null || echo "Queue creation completed"; \
	fi
	
	@echo "Default queue setup completed!"

# TODO: liss - list all the providers dynamically
show-providers: ## Show currently configured providers
	@echo "Currently configured providers: $(call get_providers)"
	@echo "SQS enabled: $(call has_sqs)"
	@echo "RabbitMQ enabled: $(call has_rabbitmq)"

# Queue Management Commands
# TODO: add ability to set up queues for any provider
create-queue: ## Create a test queue in all configured providers (usage: make create-queue QUEUE_NAME=my-test-queue)
	@if [ -z "$(QUEUE_NAME)" ]; then \
		echo "Usage: make create-queue QUEUE_NAME=your-queue-name"; \
		exit 1; \
	fi
	@echo "Creating queue '$(QUEUE_NAME)' in providers: $(call get_providers)"
	@if [ "$(call has_sqs)" = "true" ]; then \
		echo "Creating SQS queue: $(QUEUE_NAME)"; \
		curl -X GET "http://localhost:4566/?Action=CreateQueue&QueueName=$(QUEUE_NAME)" -H 'Accept: application/json' | python3 -m json.tool; \
	fi
	@if [ "$(call has_rabbitmq)" = "true" ]; then \
		echo "Creating RabbitMQ queue: $(QUEUE_NAME)"; \
		curl -i -u guest:guest -H "content-type:application/json" -X PUT "http://localhost:15672/api/queues/%2F/$(QUEUE_NAME)" -d '{"durable":false}' | python3 -c "import sys,json; [print(json.dumps(json.loads(line), indent=2)) if line.strip() and line.strip().startswith('{') else print(line.strip()) for line in sys.stdin if line.strip()]" 2>/dev/null || echo "Queue creation completed"; \
	fi

list-queues: ## List all queues in all configured providers
	@echo "Listing queues in providers: $(call get_providers)"
	@if [ "$(call has_sqs)" = "true" ]; then \
		echo "Listing all SQS queues..."; \
		curl -X GET "http://localhost:4566/?Action=ListQueues" -H 'Accept: application/json' | python3 -m json.tool; \
	fi
	@if [ "$(call has_rabbitmq)" = "true" ]; then \
		echo "Listing all RabbitMQ queues..."; \
		curl -s -u guest:guest "http://localhost:15672/api/queues" | python3 -m json.tool; \
	fi

send-message: ## Send a message to a queue in all configured providers (usage: make send-message QUEUE_NAME=my-queue MESSAGE="Hello World")
	@if [ -z "$(QUEUE_NAME)" ] || [ -z "$(MESSAGE)" ]; then \
		echo "Usage: make send-message QUEUE_NAME=your-queue MESSAGE=\"your message\""; \
		exit 1; \
	fi
	@echo "Sending message to queue '$(QUEUE_NAME)' in providers: $(call get_providers)"
	@if [ "$(call has_sqs)" = "true" ]; then \
		echo "Sending message to SQS queue: $(QUEUE_NAME)"; \
		QUEUE_URL="http://sqs.us-east-1.localhost.localstack.cloud:4566/000000000000/$(QUEUE_NAME)"; \
		ENCODED_URL=$$(echo "$$QUEUE_URL" | sed 's/:/%3A/g' | sed 's/\//%2F/g'); \
		ENCODED_MSG=$$(echo "$(MESSAGE)" | sed 's/ /%20/g' | sed 's/!/%21/g' | sed 's/@/%40/g' | sed 's/#/%23/g' | sed 's/$$/%24/g' | sed 's/&/%26/g' | sed 's/+/%2B/g'); \
		curl -X GET "http://localhost:4566/?Action=SendMessage&QueueUrl=$$ENCODED_URL&MessageBody=$$ENCODED_MSG" -H 'Accept: application/json' | python3 -m json.tool; \
	fi
	@if [ "$(call has_rabbitmq)" = "true" ]; then \
		echo "Sending message to RabbitMQ queue: $(QUEUE_NAME)"; \
		curl -i -u guest:guest -H "Content-Type:application/json" -X POST "http://localhost:15672/api/exchanges/%2F/amq.default/publish" -d '{"properties":{},"routing_key":"$(QUEUE_NAME)","payload":"$(MESSAGE)","payload_encoding":"string"}' | python3 -c "import sys,json; [print(json.dumps(json.loads(line), indent=2)) if line.strip() and line.strip().startswith('{') else print(line.strip()) for line in sys.stdin if line.strip()]" 2>/dev/null || echo "Message sent successfully"; \
	fi

get-message: ## Get a message from a queue in all configured providers (usage: make get-message QUEUE_NAME=my-queue)
	@if [ -z "$(QUEUE_NAME)" ]; then \
		echo "Usage: make get-message QUEUE_NAME=your-queue-name"; \
		exit 1; \
	fi
	@echo "Getting message from queue '$(QUEUE_NAME)' in providers: $(call get_providers)"
	@if [ "$(call has_sqs)" = "true" ]; then \
		echo "Getting message from SQS queue: $(QUEUE_NAME)"; \
		QUEUE_URL="http://sqs.us-east-1.localhost.localstack.cloud:4566/000000000000/$(QUEUE_NAME)"; \
		ENCODED_URL=$$(echo "$$QUEUE_URL" | sed 's/:/%3A/g' | sed 's/\//%2F/g'); \
		curl -X GET "http://localhost:4566/?Action=ReceiveMessage&QueueUrl=$$ENCODED_URL" -H 'Accept: application/json' | python3 -m json.tool; \
	fi
	@if [ "$(call has_rabbitmq)" = "true" ]; then \
		echo "Getting message from RabbitMQ queue: $(QUEUE_NAME)"; \
		curl -i -u guest:guest -H "Content-Type:application/json" -X POST "http://localhost:15672/api/queues/%2F/$(QUEUE_NAME)/get" -d '{"count":1,"ackmode":"ack_requeue_false","encoding":"auto"}' | python3 -c "import sys,json; [print(json.dumps(json.loads(line), indent=2)) if line.strip() and line.strip().startswith('{') else print(line.strip()) for line in sys.stdin if line.strip()]" 2>/dev/null || echo "No messages available or queue doesn't exist"; \
	fi



# Quick demo test
demo:
	@echo "🚀 Running queue operations demo for providers: $(call get_providers)"
	@echo "Creating demo queue..."
	@make create-queue QUEUE_NAME=demo-queue
	@echo -e "\nListing all queues:"
	@make list-queues
	@echo -e "\nSending demo message..."
	@make send-message QUEUE_NAME=demo-queue MESSAGE="Demo message!"
	@echo -e "\nReceiving demo message..."
	@make get-message QUEUE_NAME=demo-queue
	@echo -e "\n🎉 Demo completed for all providers!"

# Health checks
health: ## Check health of all services
	@echo "Checking Application..."
	@curl -sf http://localhost:3000/health >/dev/null 2>&1 && echo "ok" || echo "not responding"
	@echo "Checking LocalStack..."
	@curl -sf http://localhost:4566/_localstack/health >/dev/null 2>&1 && echo "ok" || echo "not responding"
	@echo "Checking RabbitMQ..."
	@curl -sf http://localhost:15672 >/dev/null 2>&1 && echo "ok" || echo "not responding"

# Integration and e2e tests
test-integration:
	./test-integration.sh

test-integration-e2e: ## Run integration E2E tests with Jest
	@echo "Running integration E2E tests..."
	yarn test:e2e

test-queue-switching: ## Test queue switching, load balancing, and failover
	@echo "Running queue switching tests..."
	./test-queue-switching.sh

integration-status: ## Check integration system status
	@echo "Checking integration system status..."
	curl -s http://localhost:3000/integration/status | python3 -m json.tool

integration-request: ## Send a test request to integration endpoint
	@echo "Sending test request to integration endpoint..."
	curl -X POST http://localhost:3000/integration/request \
		-H "Content-Type: application/json" \
		-d '{"id":"test-$(date +%s)","data":{"message":"Test request","value":42},"timestamp":"$(date +%s000)"}' \
		| python3 -m json.tool

test-all:
	@echo "Running all checks..."
	@make health
	@make test
	@make demo
	@make test-integration
	@make test-queue-switching
