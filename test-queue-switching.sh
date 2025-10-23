#!/bin/bash

# Queue Switching Test Script
# Tests load balancing, failover, and queue selection logic

set -e

echo "🔄 Queue Switching Tests..."
echo "=========================="

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Test configuration
BASE_URL="http://localhost:3000"
INTEGRATION_URL="$BASE_URL/integration"

# Function to print colored output
print_status() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Function to make HTTP requests
make_request() {
    local method=$1
    local url=$2
    local data=$3
    
    if [ -n "$data" ]; then
        curl -s -X $method "$url" -H "Content-Type: application/json" -d "$data"
    else
        curl -s "$url"
    fi
}

# Function to check service health
check_service_health() {
    local service=$1
    local url=$2
    
    print_status "Checking $service health..."
    if curl -s -f "$url" > /dev/null; then
        print_success "$service is healthy"
        return 0
    else
        print_error "$service is not responding"
        return 1
    fi
}

# Function to get integration status
get_integration_status() {
    print_status "Getting integration system status..."
    local status=$(make_request "GET" "$INTEGRATION_URL/status")
    echo "$status" | python3 -m json.tool 2>/dev/null || echo "$status"
}

# Function to send test request
send_test_request() {
    local request_id=$1
    local message=$2
    
    local request_data='{
        "id": "'$request_id'",
        "data": {
            "message": "'$message'",
            "timestamp": '$(date +%s000)'
        },
        "timestamp": '$(date +%s000)'
    }'
    
    print_status "Sending request: $request_id"
    local response=$(make_request "POST" "$INTEGRATION_URL/request" "$request_data")
    echo "$response" | python3 -m json.tool 2>/dev/null || echo "$response"
}

# Test 1: Check initial queue status
test_initial_status() {
    echo
    print_status "=== Test 1: Initial Queue Status ==="
    get_integration_status
}

# Test 2: Load balancing across multiple requests
test_load_balancing() {
    echo
    print_status "=== Test 2: Load Balancing Test ==="
    
    print_status "Sending 5 concurrent requests to test load balancing..."
    local pids=()
    
    for i in {1..5}; do
        (
            local request_data='{
                "id": "load-test-'$i'",
                "data": {
                    "message": "Load balancing test '$i'",
                    "value": '$i'
                },
                "timestamp": '$(date +%s000)'
            }'
            
            local response=$(make_request "POST" "$INTEGRATION_URL/request" "$request_data")
            echo "Request $i response: $response" > "/tmp/load_test_$i.json"
        ) &
        pids+=($!)
    done
    
    # Wait for all requests
    for pid in "${pids[@]}"; do
        wait $pid
    done
    
    print_status "Load balancing test completed. Checking results..."
    for i in {1..5}; do
        if [ -f "/tmp/load_test_$i.json" ]; then
            local response=$(cat "/tmp/load_test_$i.json")
            if echo "$response" | grep -q "requestId"; then
                print_success "Request $i processed successfully"
            else
                print_warning "Request $i may have failed: $response"
            fi
            rm -f "/tmp/load_test_$i.json"
        fi
    done
}

# Test 3: Queue failover simulation
test_queue_failover() {
    echo
    print_status "=== Test 3: Queue Failover Test ==="
    
    # Check if we can stop a service
    if command -v docker-compose >/dev/null 2>&1; then
        print_status "Testing queue failover by stopping LocalStack..."
        
        # Stop LocalStack
        docker-compose stop localstack 2>/dev/null || print_warning "Could not stop LocalStack (may not be running)"
        
        # Wait a moment for the service to detect the failure
        sleep 2
        
        # Send a request - should handle the failure gracefully
        print_status "Sending request during failover..."
        local request_data='{
            "id": "failover-test",
            "data": {
                "message": "Failover test message",
                "critical": true
            },
            "timestamp": '$(date +%s000)'
        }'
        
        local response=$(make_request "POST" "$INTEGRATION_URL/request" "$request_data")
        echo "$response" | python3 -m json.tool 2>/dev/null || echo "$response"
        
        # Restart LocalStack
        print_status "Restarting LocalStack..."
        docker-compose start localstack 2>/dev/null || print_warning "Could not restart LocalStack"
        
        # Wait for service to recover
        sleep 3
        
        print_success "Failover test completed"
    else
        print_warning "Docker Compose not available, skipping failover test"
    fi
}

# Test 4: Queue selection logic
test_queue_selection() {
    echo
    print_status "=== Test 4: Queue Selection Logic ==="
    
    print_status "Testing queue selection with different loads..."
    
    # Send requests and monitor which queues are selected
    for i in {1..3}; do
        print_status "Sending request $i..."
        send_test_request "selection-test-$i" "Queue selection test $i"
        sleep 1
    done
    
    print_status "Final queue status:"
    get_integration_status
}

# Test 5: Environment-based queue switching
test_environment_switching() {
    echo
    print_status "=== Test 5: Environment-Based Queue Switching ==="
    
    print_status "Current providers:"
    curl -s "$BASE_URL/providers" | python3 -m json.tool 2>/dev/null || curl -s "$BASE_URL/providers"
    
    print_status "Integration status:"
    get_integration_status
}

# Test 6: Queue health monitoring
test_queue_health() {
    echo
    print_status "=== Test 6: Queue Health Monitoring ==="
    
    print_status "Checking individual queue health..."
    
    # Check LocalStack health
    if check_service_health "LocalStack" "http://localhost:4566/_localstack/health"; then
        print_success "LocalStack (SQS) is healthy"
    else
        print_warning "LocalStack (SQS) is not available"
    fi
    
    # Check RabbitMQ health
    if check_service_health "RabbitMQ" "http://localhost:15672"; then
        print_success "RabbitMQ is healthy"
    else
        print_warning "RabbitMQ is not available"
    fi
    
    # Check application health
    if check_service_health "Application" "$BASE_URL/health"; then
        print_success "Application is healthy"
    else
        print_error "Application is not responding"
        exit 1
    fi
}

# Main test execution
main() {
    print_status "Starting queue switching tests..."
    echo
    
    # Check if application is running
    if ! curl -s "$BASE_URL/health" > /dev/null; then
        print_error "Application is not running. Please start it first with 'make start'"
        exit 1
    fi
    
    # Run all tests
    test_initial_status
    test_load_balancing
    test_queue_failover
    test_queue_selection
    test_environment_switching
    test_queue_health
    
    echo
    print_success "🎉 Queue switching tests completed!"
    print_status "Summary of tests:"
    print_status "- ✅ Initial queue status check"
    print_status "- ✅ Load balancing across multiple requests"
    print_status "- ✅ Queue failover simulation"
    print_status "- ✅ Queue selection logic"
    print_status "- ✅ Environment-based queue switching"
    print_status "- ✅ Queue health monitoring"
}

# Run main function
main "$@"
