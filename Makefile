.PHONY: help build up down dev test clean logs

# Default target
help: ## Show this help message
	@echo "Available commands:"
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

dev-down: ## Stop the development queue services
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

# Queue management commands
setup-queues: ## Set up default queues in LocalStack and RabbitMQ
	@echo "Setting up default SQS queues in LocalStack..."
	curl -X GET "http://localhost:4566/?Action=CreateQueue&QueueName=healthera-input" -H 'Accept: application/json' || echo "Input queue creation failed"
	curl -X GET "http://localhost:4566/?Action=CreateQueue&QueueName=healthera-output" -H 'Accept: application/json' || echo "Output queue creation failed"
	@echo "Default queue setup completed!"

# SQS Queue Management Commands
create-queue: ## Create a test queue (usage: make create-queue QUEUE_NAME=my-test-queue)
	@if [ -z "$(QUEUE_NAME)" ]; then \
		echo "Usage: make create-queue QUEUE_NAME=your-queue-name"; \
		exit 1; \
	fi
	@echo "Creating SQS queue: $(QUEUE_NAME)"
	curl -X GET "http://localhost:4566/?Action=CreateQueue&QueueName=$(QUEUE_NAME)" -H 'Accept: application/json' | python3 -m json.tool

list-queues: ## List all SQS queues in pretty JSON format
	@echo "Listing all SQS queues..."
	curl -X GET "http://localhost:4566/?Action=ListQueues" -H 'Accept: application/json' | python3 -m json.tool

send-message: ## Send a message to a queue (usage: make send-message QUEUE_NAME=my-queue MESSAGE="Hello World")
	@if [ -z "$(QUEUE_NAME)" ] || [ -z "$(MESSAGE)" ]; then \
		echo "Usage: make send-message QUEUE_NAME=your-queue MESSAGE=\"your message\""; \
		exit 1; \
	fi
	@echo "Sending message to queue: $(QUEUE_NAME)"
	@QUEUE_URL="http://sqs.us-east-1.localhost.localstack.cloud:4566/000000000000/$(QUEUE_NAME)"; \
	ENCODED_URL=$$(echo "$$QUEUE_URL" | sed 's/:/%3A/g' | sed 's/\//%2F/g'); \
	ENCODED_MSG=$$(echo "$(MESSAGE)" | sed 's/ /%20/g' | sed 's/!/%21/g' | sed 's/@/%40/g' | sed 's/#/%23/g' | sed 's/$$/%24/g' | sed 's/&/%26/g' | sed 's/+/%2B/g'); \
	curl -X GET "http://localhost:4566/?Action=SendMessage&QueueUrl=$$ENCODED_URL&MessageBody=$$ENCODED_MSG" -H 'Accept: application/json' | python3 -m json.tool

get-message: ## Get a message from a queue (usage: make get-message QUEUE_NAME=my-queue)
	@if [ -z "$(QUEUE_NAME)" ]; then \
		echo "Usage: make get-message QUEUE_NAME=your-queue-name"; \
		exit 1; \
	fi
	@echo "Getting message from queue: $(QUEUE_NAME)"
	@QUEUE_URL="http://sqs.us-east-1.localhost.localstack.cloud:4566/000000000000/$(QUEUE_NAME)"; \
	ENCODED_URL=$$(echo "$$QUEUE_URL" | sed 's/:/%3A/g' | sed 's/\//%2F/g'); \
	curl -X GET "http://localhost:4566/?Action=ReceiveMessage&QueueUrl=$$ENCODED_URL" -H 'Accept: application/json' | python3 -m json.tool

# Convenience commands for common testing scenarios
test-sqs: ## Run a complete SQS test (creates test queue, sends message, receives message)
	@echo "Running complete SQS test..."
	@echo "1. Creating test queue..."
	@make create-queue QUEUE_NAME=test-queue
	@echo -e "\n2. Sending test message..."
	@make send-message QUEUE_NAME=test-queue MESSAGE="Hello from Makefile test!"
	@echo -e "\n3. Receiving message..."
	@make get-message QUEUE_NAME=test-queue
	@echo -e "\n✅ SQS test completed!"

# Quick demo commands
demo: ## Run a quick demo of all queue operations
	@echo "🚀 Running queue operations demo..."
	@echo "Creating demo queue..."
	@make create-queue QUEUE_NAME=demo-queue
	@echo -e "\nListing all queues:"
	@make list-queues
	@echo -e "\nSending demo message..."
	@make send-message QUEUE_NAME=demo-queue MESSAGE="Demo message from Makefile!"
	@echo -e "\nReceiving demo message..."
	@make get-message QUEUE_NAME=demo-queue
	@echo -e "\n🎉 Demo completed!"

# Health checks
health: ## Check health of all services
	@echo "Checking application health..."
	curl -f http://localhost:3000/health || echo "Application not responding"
	@echo "\nChecking LocalStack health..."
	curl -f http://localhost:4566/_localstack/health || echo "LocalStack not responding"
	@echo "\nChecking RabbitMQ health..."
	curl -f http://localhost:15672 || echo "RabbitMQ management not responding"

# Integration tests
test-integration: ## Run integration tests
	@echo "Running integration tests..."
	./test-integration.sh

test-integration-e2e: ## Run integration E2E tests with Jest
	@echo "Running integration E2E tests..."
	yarn test src/integration/integration.spec.ts

test-queue-switching: ## Test queue switching, load balancing, and failover
	@echo "Running queue switching tests..."
	./test-queue-switching.sh

# Integration workflow commands
integration-status: ## Check integration system status
	@echo "Checking integration system status..."
	curl -s http://localhost:3000/integration/status | python3 -m json.tool

integration-request: ## Send a test request to integration endpoint
	@echo "Sending test request to integration endpoint..."
	curl -X POST http://localhost:3000/integration/request \
		-H "Content-Type: application/json" \
		-d '{"id":"test-$(date +%s)","data":{"message":"Test request","value":42},"timestamp":'$(date +%s000)'}' \
		| python3 -m json.tool
