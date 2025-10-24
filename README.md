# What I did
1. installed nestjs using their documentation page
2. asked cursor to implement the first requirement step
3. asked to adjust tests to support 2 predefined providers (sqs and rabbitmq)
4. asked it to check the https://12factor.net/ for more dynamic implementation (read the documentation myself as well)
5. created basic support of any messaging clients and added tests for that

the initial idea looked like this:
![](./images/healthera.png)

i have changed it a bit afterwards

6. added tests for the queue functionality
7. extended tests to test pub-sub and checking providers
8. added docker support
9. added [quick-test.sh](http://quick-test.sh) to verify that all the services are running correctly
10. created makefile for easy starting an application and manual checking basic functionality
11. compiled a readme with all the information of how to run, test and troubleshoot the service
12. created a script for testing queue switching

## Features

- **Multi-Provider Support**: Dynamically load and configure different queue providers (AWS SQS, RabbitMQ, etc.)
- **Environment-Based Configuration**: Configure providers entirely through environment variables
- **Health Monitoring**: Built-in health checks for all queue providers
- **Docker Support**: Complete Docker setup with LocalStack for AWS SQS emulation and RabbitMQ
- **Comprehensive Testing**: Full test coverage with unit and integration tests
- **REST API**: HTTP endpoints for queue operations (publish, subscribe, health checks)

## Architecture

The system consists of several key components:

- **QueueLoader**: Dynamically loads and manages queue providers
- **QueueService**: High-level service for queue operations
- **QueueController**: REST API endpoints for queue interactions
- **QueueModule**: NestJS module that orchestrates all components

## Quick Start

### Prerequisites

- Node.js 18+ and Yarn
- Docker and Docker Compose

### Option 1: Development Mode (Recommended)

1. **Clone and install dependencies:**
   ```bash
   git clone <repository-url>
   cd healthera
   yarn install
   ```

2. **Start queue services:**
   ```bash
   make dev-up
   # or
   docker-compose -f docker-compose.dev.yml up -d
   ```

3. **Start the application:**
   ```bash
   make start
   ```

4. **Test queue operations:**
   ```bash
   # Run a complete demo of all queue operations
   make demo
   
   # Or test individual operations:
   make create-queue QUEUE_NAME=my-test-queue
   make send-message QUEUE_NAME=my-test-queue MESSAGE="Hello World!"
   make get-message QUEUE_NAME=my-test-queue
   make list-queues
   ```

5. **Test the setup:**
   ```bash
   make health
   ```

### Option 2: Full Docker Setup

1. **Build and start all services:**
   ```bash
   make build
   make up
   # or
   docker-compose up -d
   ```

2. **Check health:**
   ```bash
   make health
   ```

## Available Commands

Use the Makefile for convenient commands:

### Application Management
```bash
make start                    # Start application (auto-cleans port 3000)
make stop-app                # Stop any running application processes
make start-with-queues       # Start queue services then application
make check-ports            # Check what's running on common ports
```

### Queue Services
```bash
make dev-up                 # Start queue services (LocalStack + RabbitMQ)
make dev-down               # Stop queue services
make dev-logs               # Show queue service logs
```

### Queue Operations (SQS)
```bash
make create-queue QUEUE_NAME=my-queue                    # Create SQS queue
make send-message QUEUE_NAME=my-queue MESSAGE="Hello"   # Send message
make get-message QUEUE_NAME=my-queue                    # Receive message
make list-queues                                         # List all queues (JSON)
make setup-queues                                        # Set up default queues
```

### Testing & Demo
```bash
make demo                  # Run complete queue operations demo
make test-sqs             # Run complete SQS test
make test                 # Run unit tests
make test-watch           # Run tests in watch mode
make test-cov             # Run tests with coverage
```

### Health & Monitoring
```bash
make health               # Check health of all services
make logs                 # Show application logs
```

### Production
```bash
make build                # Build Docker image
make up                   # Start all services in production
make down                 # Stop all services
make clean                # Clean up Docker resources
```

### Help
```bash
make help                 # Show all available commands
```

## Testing

### Quick Testing with Makefile Commands

**Run a complete demo:**
```bash
make demo
```

**Test individual queue operations:**
```bash
make create-queue QUEUE_NAME=my-test-queue
make send-message QUEUE_NAME=my-test-queue MESSAGE="Hello World!"
make get-message QUEUE_NAME=my-test-queue
make list-queues
```

**Check system health:**
```bash
make health
```

### Detailed Testing

For comprehensive testing, use the commands in the "Available Commands" section above.

### API Endpoints

The application provides REST API endpoints for queue operations:

- `GET /` - Basic hello endpoint
- `GET /health` - Health status of all queue providers  
- `GET /providers` - List of available queue providers
- `POST /queue/publish` - Publish a message to a queue
- `POST /queue/subscribe` - Subscribe to a queue
- `GET /queue/messages/:providerName` - Get messages from a queue

**Example API usage:**
```bash
# Check health
curl http://localhost:3000/health

# Publish a message
curl -X POST http://localhost:3000/queue/publish \
  -H "Content-Type: application/json" \
  -d '{"providerName": "sqs-provider", "message": {"text": "Hello World"}}'
```

## Docker Setup

### Service Details

#### LocalStack (AWS SQS Emulation)
- **Port**: 4566
- **Services**: SQS
- **Health Check**: http://localhost:4566/_localstack/health
- **Credentials**: test/test

#### RabbitMQ
- **AMQP Port**: 5672
- **Management UI**: http://localhost:15672
- **Credentials**: guest/guest
- **Health Check**: Built-in

#### Application
- **Port**: 3000
- **Health Check**: http://localhost:3000/health

### Docker Services

#### Production Setup (`docker-compose.yml`)
- **Application**: NestJS app with queue providers
- **LocalStack**: AWS SQS emulation (port 4566)
- **RabbitMQ**: Message broker (ports 5672, 15672)
- **Queue Setup**: Automatic queue creation

#### Development Setup (`docker-compose.dev.yml`)
- **LocalStack**: AWS SQS emulation only
- **RabbitMQ**: Message broker only
- **Queue Setup**: Automatic queue creation

## Configuration

### Environment Variables

Copy `env.example` to `.env` and configure your providers:

```bash
cp env.example .env
```

Key configuration options:

- `PROVIDERS`: Comma-separated list of provider names
- `{PROVIDER_NAME}_PROVIDER_MODULE`: The module type (sqs, rabbitmq, etc.)
- `{PROVIDER_NAME}_CONNECTION_STRING`: Connection details
- `{PROVIDER_NAME}_INPUT_QUEUE_NAME`: Input queue name
- `{PROVIDER_NAME}_OUTPUT_QUEUE_NAME`: Output queue name

### Docker Environment Configuration

The system supports multiple queue providers configured via environment variables:

```bash
# Enable providers
PROVIDERS=sqs-provider,rabbitmq-provider

# SQS Provider (LocalStack)
SQS_PROVIDER_PROVIDER_MODULE=sqs
SQS_PROVIDER_CONNECTION_STRING=http://localstack:4566
SQS_PROVIDER_REGION=us-east-1
SQS_PROVIDER_ACCESS_KEY_ID=test
SQS_PROVIDER_SECRET_ACCESS_KEY=test

# RabbitMQ Provider
RABBITMQ_PROVIDER_PROVIDER_MODULE=rabbitmq
RABBITMQ_PROVIDER_CONNECTION_STRING=amqp://guest:guest@rabbitmq:5672
```

## Development

### Development Workflow

#### Daily Development
```bash
# Start services
make dev-up

# Start app
make start

# Run tests
make test

# Check health
make health
```

#### Clean Restart
```bash
make clean
make dev-up
make start
```

### Running Tests

```bash
# Unit tests
make test

# Watch mode
make test-watch

# Coverage
make test-cov

# E2E tests
yarn test:e2e
```

### Adding New Providers

1. Create a new connector in `src/messaging/connectors/`
2. Implement the `QueueConnector` interface
3. Export a factory function that creates the connector
4. Configure the provider via environment variables

### Project Structure

```
src/
├── messaging/
│   ├── connectors/          # Queue provider implementations
│   ├── providers/           # Provider-specific clients
│   ├── queue-interface.ts   # Common interfaces
│   ├── queue-loader.ts      # Dynamic provider loading
│   ├── queue-service.ts     # High-level queue operations
│   ├── queue.controller.ts  # REST API endpoints
│   └── queue.module.ts      # NestJS module
├── app.controller.ts        # Main application controller
├── app.module.ts           # Root module
└── main.ts                 # Application entry point
```

## Production Deployment

### Build and Deploy
```bash
# Build image
make build

# Start all services
make up

# Check health
make health
```

### Scaling
```bash
# Scale application instances
docker-compose up -d --scale app=3
```

## Monitoring & Debugging

### Health Checks

- Application: `http://localhost:3000/health`
- LocalStack: `http://localhost:4566/_localstack/health`
- RabbitMQ Management: `http://localhost:15672` (guest/guest)

### Logs

```bash
# Application logs
make logs

# All services
docker-compose logs -f

# Development services only
make dev-logs

# Specific service
docker-compose logs -f localstack
```

### Metrics
- Application: http://localhost:3000/health
- RabbitMQ: http://localhost:15672
- LocalStack: http://localhost:4566/_localstack/health

### Queue Management

**RabbitMQ Management UI:**
- URL: http://localhost:15672
- Username: guest
- Password: guest

**LocalStack SQS:**
- Endpoint: http://localhost:4566
- Region: us-east-1
- Access Key: test
- Secret Key: test

## Troubleshooting

### Services Not Starting
1. Check Docker is running: `docker info`
2. Check ports are available: `make check-ports`
3. Check service logs: `make dev-logs`

### Connection Issues
1. Wait for services to be healthy: `make health`
2. Check service dependencies in docker-compose.yml
3. Verify environment variables in .env

### Queue Issues
1. Run queue setup: `make setup-queues`
2. Check LocalStack logs: `docker-compose logs localstack`
3. Check RabbitMQ management UI: http://localhost:15672

### LocalStack fails with "Device or resource busy"
If LocalStack exits with a device-busy error while clearing its temp directory, ensure your compose uses a persistent data path and skips infra downloads:

```yaml
localstack:
  image: localstack/localstack:latest
  environment:
    - SERVICES=sqs
    - PERSISTENCE=1
    - SKIP_INFRA_DOWNLOADS=1
  volumes:
    - "localstack-data:/var/lib/localstack"
```

### Port Conflicts
```bash
make stop-app        # Stop any running processes
make check-ports     # See what's using the ports
make start          # Start application (auto-cleans port 3000)
```

### Reset Everything

```bash
make clean
make dev-up
make start
```

## Integration Testing

The application includes comprehensive integration tests that demonstrate the complete client-server workflow with queue load balancing and failover capabilities.

### Integration Test Features

- **Client Request Simulation**: Emulates browser/client requests
- **Server Response Simulation**: Simulates backend service processing
- **Queue Load Balancing**: Automatically selects least busy queue
- **Queue Failover**: Handles queue failures and switches to backup queues
- **Message Correlation**: Ensures request-response matching
- **Concurrent Request Handling**: Tests multiple simultaneous requests

### Running Integration Tests

```bash
# Run integration test script
make test-integration

# Run Jest E2E integration tests
make test-integration-e2e

# Check integration system status
make integration-status

# Send a test request
make integration-request
```

### Integration Test Endpoints

- `POST /integration/request` - Process client requests with load balancing
- `GET /integration/status` - Check system status and queue health

### Test Scenarios

1. **Single Request Processing**: Basic request-response cycle
2. **Concurrent Requests**: Multiple simultaneous requests with load distribution
3. **Queue Failover**: Primary queue failure with automatic backup
4. **Load Balancing**: Requests distributed across least busy queues
5. **Error Handling**: Invalid requests and timeout scenarios
6. **System Monitoring**: Queue health and load status

### Integration Test Architecture

```
Client Request → Integration Controller → Queue Service → Queue Provider
                     ↓
Server Response ← Integration Service ← Queue Service ← Queue Provider
```

The integration tests verify:
- Request correlation (matching requests to responses)
- Queue selection based on load
- Failover mechanisms
- Error handling and timeouts
- System health monitoring

## Security Considerations

### Development
- Uses test credentials for LocalStack
- RabbitMQ uses default guest/guest credentials
- Services run in isolated Docker network

### Production
- Change default credentials
- Use proper AWS credentials for SQS
- Configure RabbitMQ with secure credentials
- Enable TLS for production deployments

## License

MIT
