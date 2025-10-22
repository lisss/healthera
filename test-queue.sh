#!/bin/bash

# Queue System Test Script
set -e

BASE_URL="http://localhost:3000"

echo "🧪 Testing Healthera Queue System..."

# Test basic endpoints
echo "1. Testing basic endpoints..."
curl -s "$BASE_URL/" | grep -q "Hello World" && echo "✅ Hello endpoint works" || echo "❌ Hello endpoint failed"

# Test health endpoint
echo "2. Testing health endpoint..."
HEALTH_RESPONSE=$(curl -s "$BASE_URL/health")
echo "Health response: $HEALTH_RESPONSE"

# Test providers endpoint
echo "3. Testing providers endpoint..."
PROVIDERS_RESPONSE=$(curl -s "$BASE_URL/providers")
echo "Providers response: $PROVIDERS_RESPONSE"

# Test queue operations (if providers are available)
echo "4. Testing queue operations..."

# Subscribe to a provider (if available)
if [ "$PROVIDERS_RESPONSE" != "[]" ]; then
    echo "   Subscribing to first provider..."
    SUBSCRIBE_RESPONSE=$(curl -s -X POST "$BASE_URL/queue/subscribe" \
        -H "Content-Type: application/json" \
        -d "{\"providerName\":\"sqs-provider\"}")
    echo "   Subscribe response: $SUBSCRIBE_RESPONSE"
    
    # Publish a test message
    echo "   Publishing test message..."
    PUBLISH_RESPONSE=$(curl -s -X POST "$BASE_URL/queue/publish" \
        -H "Content-Type: application/json" \
        -d "{\"providerName\":\"sqs-provider\",\"message\":{\"text\":\"Test message\",\"timestamp\":\"$(date -u +%Y-%m-%dT%H:%M:%SZ)\"},\"metadata\":{\"source\":\"test-script\"}}")
    echo "   Publish response: $PUBLISH_RESPONSE"
    
    # Get messages
    echo "   Getting messages..."
    MESSAGES_RESPONSE=$(curl -s "$BASE_URL/queue/messages/sqs-provider")
    echo "   Messages response: $MESSAGES_RESPONSE"
else
    echo "   ⚠️  No providers available for testing"
fi

echo ""
echo "🎉 Queue system test completed!"
echo ""
echo "If you see any ❌ errors above, check that:"
echo "1. The application is running (yarn start:dev)"
echo "2. Queue services are running (make dev-up)"
echo "3. Providers are properly configured in .env"
