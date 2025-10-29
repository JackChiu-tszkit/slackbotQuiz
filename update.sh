#!/bin/bash
# update.sh - Update script

echo "🔄 Starting Slack Quiz Bot update..."

# Pull latest code
echo "📥 Pulling latest code..."
git pull

# Rebuild and deploy
echo "🔨 Rebuilding and deploying..."
docker-compose down
docker-compose build --no-cache
docker-compose up -d

# Show status
echo "📊 Service status:"
docker-compose ps

echo "✅ Update completed!"
