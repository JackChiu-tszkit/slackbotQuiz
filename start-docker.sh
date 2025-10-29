#!/bin/bash

# Slack Quiz Bot Docker Compose Startup Script

set -e

# Color definitions
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Print colored messages
print_message() {
    echo -e "${GREEN}[INFO]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

print_header() {
    echo -e "${BLUE}================================${NC}"
    echo -e "${BLUE}  Slack Quiz Bot Docker Setup${NC}"
    echo -e "${BLUE}================================${NC}"
}

# Check Docker and Docker Compose
check_dependencies() {
    print_message "Checking dependencies..."
    
    if ! command -v docker &> /dev/null; then
        print_error "Docker is not installed, please install Docker first"
        exit 1
    fi
    
    if ! command -v docker-compose &> /dev/null; then
        print_error "Docker Compose is not installed, please install Docker Compose first"
        exit 1
    fi
    
    print_message "Dependency check passed ✅"
}

# Check environment file
check_env_file() {
    if [ ! -f ".env" ]; then
        print_warning ".env file does not exist, creating..."
        if [ -f "env.example" ]; then
            cp env.example .env
            print_warning "Please edit .env file and fill in the correct configuration"
            print_warning "Especially the following variables:"
            echo "  - SLACK_BOT_TOKEN"
            echo "  - SLACK_SIGNING_SECRET" 
            echo "  - SLACK_APP_TOKEN"
            echo "  - QUIZ_CHANNEL_ID"
            echo "  - GEMINI_API_KEY"
            read -p "Press Enter to continue..."
        else
            print_error "env.example file does not exist"
            exit 1
        fi
    fi
}

# Create necessary directories
create_directories() {
    print_message "Creating necessary directories..."
    mkdir -p data logs
    print_message "Directory creation completed ✅"
}

# Build and start services
start_services() {
    local compose_file=${1:-"docker-compose.yml"}
    
    print_message "Starting services with $compose_file..."
    
    # Stop existing services
    docker-compose -f $compose_file down 2>/dev/null || true
    
    # Build and start
    docker-compose -f $compose_file up --build -d
    
    print_message "Service startup completed ✅"
}

# Show service status
show_status() {
    print_message "Service status:"
    docker-compose ps
    
    echo ""
    print_message "Health check:"
    sleep 5
    if docker-compose exec -T quiz-bot wget -qO- http://localhost:3000/health 2>/dev/null; then
        print_message "Health check passed ✅"
    else
        print_warning "Health check failed, please check logs"
    fi
    
    echo ""
    print_message "View logs command:"
    echo "  docker-compose logs -f quiz-bot"
    echo ""
    print_message "Stop service command:"
    echo "  docker-compose down"
}

# Main function
main() {
    print_header
    
    # Parse arguments
    case "${1:-}" in
        "dev")
            COMPOSE_FILE="docker-compose.dev.yml"
            ;;
        "oracle")
            COMPOSE_FILE="docker-compose.oracle.yml"
            ;;
        "help"|"-h"|"--help")
            echo "Usage: $0 [dev|oracle|help]"
            echo ""
            echo "Options:"
            echo "  dev     - Use development environment configuration"
            echo "  oracle  - Use Oracle Cloud configuration"
            echo "  help    - Show this help information"
            echo ""
            echo "Default uses standard configuration (docker-compose.yml)"
            exit 0
            ;;
        *)
            COMPOSE_FILE="docker-compose.yml"
            ;;
    esac
    
    check_dependencies
    check_env_file
    create_directories
    start_services $COMPOSE_FILE
    show_status
    
    print_message "Slack Quiz Bot has been successfully started! 🎉"
}

# Run main function
main "$@"