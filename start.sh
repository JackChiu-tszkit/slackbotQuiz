#!/bin/bash
# start.sh - Simple startup script

echo "🚀 Starting Slack Quiz Bot..."

# Navigate to project directory
cd "$(dirname "$0")"

# Start Docker containers
docker-compose up -d

# Wait for services to start
echo "⏳ Waiting for services to start..."
sleep 5

# Show status
echo "📊 Service status:"
docker-compose ps

echo "✅ Startup completed!"
echo "📝 View logs: docker-compose logs -f"
echo "🛑 Stop services: docker-compose down"

