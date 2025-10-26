
# TODO liss: move to a separate readme

# What was done
1. Installed nestjs using their documentation page
2. Implemented the first step
3. Adjusted tests to support 2 predefined providers (sqs and rabbitmq)
4. Checked the https://12factor.net/ for more dynamic implementation (read the documentation myself as well)
5. Created basic support of any messaging clients and added tests for that

**The initial idea looked like this**:
![](./images/arch.png)

I have changed it a bit afterwards

6. Added tests for the queue functionality
7. Extended tests to test pub-sub and checking providers
8. Added docker support
9. Created makefile for easy starting an application and manual checking basic functionality
10. Crafted a Makefile with all the coprehensive commands for easy manipulation and testing of the services
11. Compiled a readme with all the information of how to run, test and troubleshoot the service



## Architecture

### Features
- **Multi-Provider Support**: Dynamically load and configure different queue providers (AWS SQS, RabbitMQ, etc.)
- **Environment-Based Configuration**: Ability to configure providers through environment variables
- **Health Monitoring**: Health checks for all queue providers
- **Docker Support**: Docker setup with LocalStack for AWS SQS emulation and RabbitMQ
- **Testing**: Unit and integration tests
- **REST API**: HTTP endpoints for queue operations (publish, subscribe, health checks)

### Key components:
- **QueueLoader**: Dynamically loads and manages queue providers
- **QueueService**: Service for queue operations
- **QueueController**: REST API endpoints for queue interactions
- **QueueModule**: NestJS module that orchestrates all components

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
├── app.module.ts            # Root module
└── main.ts                  # Application entry point
```

### Adding new providers
1. Create a new connector in `src/messaging/connectors/`
2. Implement the `QueueConnector` interface
3. Export a factory function that creates the connector
4. Configure the provider via environment variables

## Quick Start

### Prerequisites
- Node.js 18+ and Yarn/npm
- Docker and Docker Compose

### Development

#### Local development
1. **Install dependencies and set up enviroment configuration**
   ```bash
   yarn install
   cp env.example .env
   ```
2. **Start queue services**
   ```bash
   make dev-up
   # or
   docker-compose -f docker-compose.dev.yml up -d
   ```
3. **Start the application**
   ```bash
   make start
   ```

#### Docker

1. **Build and start all services**
   ```bash
   make build
   make up
   # or
   docker-compose up -d
   ```

#### **Check health**
   ```bash
   make health
   ```

#### **Test queue operations**
   ```bash
   # Run a complete demo of all queue operations
   make demo
   
   # Or test individual operations:
   make create-queue QUEUE_NAME=my-test-queue
   make send-message QUEUE_NAME=my-test-queue MESSAGE="Hello World!"
   make get-message QUEUE_NAME=my-test-queue
   make list-queues
   ```

#### To see all available Make commands
```bash
make help
```

### API Endpoints

The application provides REST API endpoints for queue operations:

- `GET /` - Basic hello endpoint
- `GET /health` - Health status of all queue providers  
- `GET /providers` - List of available queue providers
- `POST /queue/publish` - Publish a message to a queue
- `POST /queue/subscribe` - Subscribe to a queue
- `GET /queue/messages/:providerName` - Get messages from a queue

**Example API usage**
```bash
# Check health
curl http://localhost:3000/health

# Publish a message
curl -X POST http://localhost:3000/queue/publish \
  -H "Content-Type: application/json" \
  -d '{"providerName": "sqs-provider", "message": {"text": "Hello World"}}'
```

## Service Details

#### Application
- **Port**: 3000

#### LocalStack (AWS SQS Emulation)
- **Port**: 4566
- **Credentials**: test/test

#### RabbitMQ
- **Port**: 5672
- **Management UI**: http://localhost:15672
- **Credentials**: guest/guest

## Configuration

### Key configuration options:

- `PROVIDERS`: Comma-separated list of provider names
- `{PROVIDER_NAME}_PROVIDER_MODULE`: The module type (sqs, rabbitmq, etc.)
- `{PROVIDER_NAME}_CONNECTION_STRING`: Connection details
- `{PROVIDER_NAME}_INPUT_QUEUE_NAME`: Input queue name
- `{PROVIDER_NAME}_OUTPUT_QUEUE_NAME`: Output queue name


## Integration Testing

### Integration Test Features
- **Client Request Simulation**: Emulates browser/client requests
- **Server Response Simulation**: Simulates backend service processing
- **Queue Load Balancing**: Automatically selects least busy queue
- **Queue Failover**: Handles queue failures and switches to backup queues
- **Message Correlation**: Ensures request-response matching
- **Concurrent Request Handling**: Tests multiple simultaneous requests

## Tests

```bash
make test
make test-integration
make test-integration-e2e
# see other targets in the Makefile
# or you can run all the checks in one go
make test-all
```

### Test Scenarios

1. **Single Request Processing**: Basic request-response cycle
2. **Concurrent Requests**: Multiple simultaneous requests with load distribution
3. **Queue Failover**: Primary queue failure with automatic backup
4. **Load Balancing**: Requests distributed across least busy queues
5. **Error Handling**: Invalid requests and timeout scenarios
6. **System Monitoring**: Queue health and load status

The integration tests verify:
- Request correlation (matching requests to responses)
- Queue selection based on load
- Failover mechanisms
- Error handling and timeouts
- System health monitoring

