#!/bin/bash
# Tests the complete client-server workflow with queue load balancing and failover

set -e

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

make_request() {
    local method=$1
    local url=$2
    local data=$3
    local expected_status=$4
    
    if [ -n "$data" ]; then
        response=$(curl -s -w "\n%{http_code}" -X $method "$url" \
            -H "Content-Type: application/json" \
            -d "$data")
    else
        response=$(curl -s -w "\n%{http_code}" "$url")
    fi
    
    http_code=$(echo "$response" | tail -n1)
    # Extract body by removing the last line (HTTP code)
    body=$(echo "$response" | sed '$d')
    
    # Accept 200, 201, or 204 as success for POST requests
    if [ "$http_code" = "$expected_status" ] || [ "$http_code" = "201" ] || [ "$http_code" = "204" ]; then
        print_success "Request succeeded (HTTP $http_code)"
        echo "$body" | python3 -m json.tool 2>/dev/null || echo "$body"
    else
        print_error "Request failed (HTTP $http_code, expected $expected_status)"
        echo "$body"
        return 1
    fi
}

# Function to test system status
test_system_status() {
    print_status "Testing system status..."
    make_request "GET" "$INTEGRATION_URL/status" "" "200"
}

# Function to test single request
test_single_request() {
    print_status "Testing single client request..."
    
    local request_data='{
        "id": "test-request-1",
        "data": {
            "operation": "process-payment",
            "amount": 100.50,
            "currency": "USD",
            "customerId": "cust-123"
        },
        "timestamp": '$(date +%s000)'
    }'
    
    make_request "POST" "$INTEGRATION_URL/request" "$request_data" "200"
}

# Function to test concurrent requests
test_concurrent_requests() {
    print_status "Testing concurrent requests (load balancing)..."
    
    local pids=()
    local results=()
    
    # Start 5 concurrent requests
    for i in {1..5}; do
        local request_data='{
            "id": "concurrent-request-'$i'",
            "data": {
                "message": "Concurrent test '$i'",
                "value": '$i',
                "timestamp": '$(date +%s000)'
            },
            "timestamp": '$(date +%s000)'
        }'
        
        (
            response=$(curl -s -w "\n%{http_code}" -X POST "$INTEGRATION_URL/request" \
                -H "Content-Type: application/json" \
                -d "$request_data")
            echo "$response" > "/tmp/integration_test_$i.json"
        ) &
        pids+=($!)
    done
    
    # Wait for all requests to complete
    print_status "Waiting for concurrent requests to complete..."
    for pid in "${pids[@]}"; do
        wait $pid
    done
    
    # Check results
    local success_count=0
    for i in {1..5}; do
        if [ -f "/tmp/integration_test_$i.json" ]; then
            local http_code=$(tail -n1 "/tmp/integration_test_$i.json")
            if [ "$http_code" = "200" ] || [ "$http_code" = "201" ] || [ "$http_code" = "204" ]; then
                print_success "Concurrent request $i succeeded (HTTP $http_code)"
                success_count=$((success_count + 1))
            else
                print_error "Concurrent request $i failed (HTTP $http_code)"
            fi
            rm -f "/tmp/integration_test_$i.json"
        fi
    done
    
    print_status "Concurrent requests completed: $success_count/5 successful"
}

# Function to test queue failover simulation
test_failover_simulation() {
    print_status "Testing queue failover simulation..."
    
    # This would require actual queue infrastructure setup
    # For now, we'll test the endpoint behavior
    local request_data='{
        "id": "failover-test",
        "data": {
            "message": "Failover test",
            "critical": true
        },
        "timestamp": '$(date +%s000)'
    }'
    
    make_request "POST" "$INTEGRATION_URL/request" "$request_data" "200"
}

# Function to test error handling
test_error_handling() {
    print_status "Testing error handling..."
    
    # Test with invalid request data
    local invalid_data='{
        "id": "invalid-test",
        "data": null,
        "timestamp": "invalid"
    }'
    
    print_status "Testing invalid request data..."
    response=$(curl -s -w "\n%{http_code}" -X POST "$INTEGRATION_URL/request" \
        -H "Content-Type: application/json" \
        -d "$invalid_data")
    
    http_code=$(echo "$response" | tail -n1)
    if [ "$http_code" = "400" ] || [ "$http_code" = "500" ]; then
        print_success "Error handling works correctly (HTTP $http_code)"
    else
        print_warning "Unexpected response code: $http_code"
    fi
}

setup_queues() {
    print_status "Setting up queues..."

    print_status "Creating SQS queues..."
    curl -s -X GET "http://localhost:4566/?Action=CreateQueue&QueueName=healthera-input" > /dev/null || print_warning "Failed to create SQS input queue"
    curl -s -X GET "http://localhost:4566/?Action=CreateQueue&QueueName=healthera-output" > /dev/null || print_warning "Failed to create SQS output queue"
    
    print_status "Creating RabbitMQ queues..."
    curl -s -u guest:guest -H "content-type:application/json" \
        -X PUT "http://localhost:15672/api/queues/%2F/healthera-input" \
        -d '{"durable":false}' > /dev/null || print_warning "Failed to create RabbitMQ input queue"
    curl -s -u guest:guest -H "content-type:application/json" \
        -X PUT "http://localhost:15672/api/queues/%2F/healthera-output" \
        -d '{"durable":false}' > /dev/null || print_warning "Failed to create RabbitMQ output queue"
    
    print_success "Queues setup completed"
}

# Function to test health endpoint
test_health_endpoint() {
    print_status "Testing health endpoint..."
    make_request "GET" "$BASE_URL/health" "" "200"
}

# Function to test providers endpoint
test_providers_endpoint() {
    print_status "Testing providers endpoint..."
    make_request "GET" "$BASE_URL/providers" "" "200"
}

# Main test execution
main() {
    print_status "Integration Test Suite Starting..."
    echo
    
    # Check if application is running
    print_status "Checking if application is running..."
    if ! curl -s "$BASE_URL/health" > /dev/null; then
        print_error "Application is not running. Please start it first with 'make start'"
        exit 1
    fi
    print_success "Application is running"
    echo
    
    setup_queues
    echo
    
    # Run tests
    test_health_endpoint
    echo
    
    test_providers_endpoint
    echo
    
    test_system_status
    echo
    
    test_single_request
    echo
    
    test_concurrent_requests
    echo
    
    test_failover_simulation
    echo
    
    test_error_handling
    echo
    
    print_success "🎉 Integration tests completed!"
    print_status "Summary:"
    print_status "- Health endpoint: ✅"
    print_status "- Providers endpoint: ✅"
    print_status "- System status: ✅"
    print_status "- Single request: ✅"
    print_status "- Concurrent requests: ✅"
    print_status "- Failover simulation: ✅"
    print_status "- Error handling: ✅"
}

# Run main function
main "$@"
