#!/bin/bash
# oracle-deploy.sh - Oracle Cloud deployment script

echo "🚀 Starting deployment to Oracle Cloud..."

# Check necessary files
if [ ! -f .env ]; then
    echo "❌ .env file does not exist, please create .env file"
    exit 1
fi

if [ ! -f docker-compose.yml ]; then
    echo "❌ docker-compose.yml file does not exist"
    exit 1
fi

# Create necessary directories
echo "📁 Creating necessary directories..."
mkdir -p data logs

# Set directory permissions
chmod 755 data logs

# Stop existing containers (if any)
echo "🛑 Stopping existing containers..."
docker-compose down 2>/dev/null || true

# Clean old images and containers
echo "🧹 Cleaning old images and containers..."
docker system prune -f

# Build new image
echo "🔨 Building Docker image..."
docker-compose build --no-cache

# Start services
echo "▶️ Starting services..."
docker-compose up -d

# Wait for services to start
echo "⏳ Waiting for services to start..."
sleep 15

# Check service status
echo "📊 Checking service status..."
docker-compose ps

# Check health status
echo "🏥 Checking health status..."
sleep 5
if curl -f http://localhost:3000/health > /dev/null 2>&1; then
    echo "✅ Health check passed"
else
    echo "⚠️ Health check failed, checking logs..."
    docker-compose logs --tail=20
fi

# Show logs
echo "📝 Showing latest logs..."
docker-compose logs --tail=20

echo ""
echo "✅ Oracle Cloud deployment completed!"
echo ""
echo "📋 Common commands:"
echo "  View logs: docker-compose logs -f"
echo "  Stop service: docker-compose down"
echo "  Restart service: docker-compose restart"
echo "  Enter container: docker-compose exec quiz-bot sh"
echo "  Health check: curl http://localhost:3000/health"
echo ""
echo "🔧 Monitoring commands:"
echo "  View resource usage: docker stats"
echo "  View container status: docker-compose ps"
echo "  View system info: docker system df"
echo ""
echo "📊 Oracle Cloud resource monitoring:"
echo "  Memory usage: free -h"
echo "  Disk usage: df -h"
echo "  CPU usage: top"