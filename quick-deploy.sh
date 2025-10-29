#!/bin/bash
# quick-deploy.sh - Quick deployment script

echo "🚀 Slack Quiz Bot - Oracle Cloud Quick Deployment"
echo "=========================================="

# Check Docker
if ! command -v docker &> /dev/null; then
    echo "❌ Docker is not installed, please install Docker first"
    exit 1
fi

if ! command -v docker-compose &> /dev/null; then
    echo "❌ Docker Compose is not installed, please install Docker Compose first"
    exit 1
fi

# Check environment file
if [ ! -f .env ]; then
    echo "❌ .env file does not exist, please create .env file"
    echo "💡 Tip: Copy env.example to .env and fill in correct configuration"
    exit 1
fi

# Build project
echo "🔨 Building project..."
npm run build

if [ $? -ne 0 ]; then
    echo "❌ Project build failed"
    exit 1
fi

# Create necessary directories
echo "📁 Creating necessary directories..."
mkdir -p data logs

# Stop existing containers
echo "🛑 Stopping existing containers..."
docker-compose down 2>/dev/null || true

# Start with Oracle optimized configuration
echo "▶️ Starting services (Oracle Cloud optimized configuration)..."
docker-compose -f docker-compose.oracle.yml up -d

# Wait for services to start
echo "⏳ Waiting for services to start..."
sleep 15

# Check status
echo "📊 Checking service status..."
docker-compose -f docker-compose.oracle.yml ps

# Health check
echo "🏥 Health check..."
sleep 5
if curl -f http://localhost:3000/health > /dev/null 2>&1; then
    echo "✅ Deployment successful! Application running normally"
    echo ""
    echo "📋 Service information:"
    echo "  Health check: http://localhost:3000/health"
    echo "  Application status: http://localhost:3000/ready"
    echo ""
    echo "📝 Common commands:"
    echo "  View logs: docker-compose -f docker-compose.oracle.yml logs -f"
    echo "  Stop services: docker-compose -f docker-compose.oracle.yml down"
    echo "  Restart services: docker-compose -f docker-compose.oracle.yml restart"
    echo "  Monitor resources: ./monitor.sh"
    echo "  Clean logs: ./cleanup-logs.sh"
else
    echo "❌ Health check failed, viewing logs..."
    docker-compose -f docker-compose.oracle.yml logs --tail=20
    exit 1
fi

echo ""
echo "🎉 Deployment completed! Your Slack Quiz Bot is now running on Oracle Cloud!"
