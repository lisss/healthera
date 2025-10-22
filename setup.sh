#!/bin/bash

# Healthera Queue System Setup Script
set -e

echo "🚀 Setting up Healthera Queue System..."

# Check if Docker is running
if ! docker info > /dev/null 2>&1; then
    echo "❌ Docker is not running. Please start Docker and try again."
    exit 1
fi

# Check if Docker Compose is available
if ! command -v docker-compose &> /dev/null; then
    echo "❌ Docker Compose is not installed. Please install Docker Compose and try again."
    exit 1
fi

echo "✅ Docker and Docker Compose are available"

# Install dependencies
echo "📦 Installing Node.js dependencies..."
yarn install

# Copy environment file if it doesn't exist
if [ ! -f .env ]; then
    echo "📝 Creating .env file from template..."
    cp env.example .env
    echo "✅ Environment file created. You can modify .env as needed."
else
    echo "✅ Environment file already exists."
fi

# Build the application
echo "🔨 Building the application..."
yarn build

# Start development services
echo "🐳 Starting development services (LocalStack and RabbitMQ)..."
docker-compose -f docker-compose.dev.yml up -d

# Wait for services to be healthy
echo "⏳ Waiting for services to be ready..."
sleep 10

# Check if services are healthy
echo "🔍 Checking service health..."
if curl -f http://localhost:4566/_localstack/health > /dev/null 2>&1; then
    echo "✅ LocalStack is healthy"
else
    echo "⚠️  LocalStack might not be ready yet"
fi

if curl -f http://localhost:15672 > /dev/null 2>&1; then
    echo "✅ RabbitMQ is healthy"
else
    echo "⚠️  RabbitMQ might not be ready yet"
fi

echo ""
echo "🎉 Setup complete!"
echo ""
echo "Next steps:"
echo "1. Start the application: yarn start:dev"
echo "2. Check health: curl http://localhost:3000/health"
echo "3. View RabbitMQ management: http://localhost:15672 (guest/guest)"
echo "4. View LocalStack health: http://localhost:4566/_localstack/health"
echo ""
echo "Available commands:"
echo "- make dev-up     # Start queue services"
echo "- make dev-down   # Stop queue services"
echo "- make health     # Check all services"
echo "- make test       # Run tests"
echo ""
