#!/bin/bash

# Simplified deployment script - deploy to Oracle Cloud
# Usage: ./deploy-simple.sh [Oracle Cloud IP]

set -e

# Color output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

ORACLE_IP=${1:-""}
REMOTE_USER="opc"
REMOTE_PATH="/home/opc/slackbotQuiz_v8"

echo -e "${BLUE}🚀 Deploying to Oracle Cloud...${NC}"

# Check parameters
if [ -z "$ORACLE_IP" ]; then
    echo -e "${RED}❌ Please provide Oracle Cloud IP address${NC}"
    echo "Usage: $0 [Oracle Cloud IP]"
    echo "Example: $0 123.456.789.0"
    exit 1
fi

echo -e "${YELLOW}Target IP: ${ORACLE_IP}${NC}"

# 1. Build project
echo -e "${YELLOW}🔨 Building project...${NC}"
npm run build

# 2. Create deployment package
echo -e "${YELLOW}📦 Creating deployment package...${NC}"
DEPLOY_DIR="deploy-$(date +%Y%m%d-%H%M%S)"
mkdir -p "$DEPLOY_DIR"

# Copy necessary files
cp -r dist/ "$DEPLOY_DIR/"
cp -r src/ "$DEPLOY_DIR/"
cp package*.json "$DEPLOY_DIR/"
cp tsconfig.json "$DEPLOY_DIR/"
cp Dockerfile "$DEPLOY_DIR/"
cp docker-compose.oracle.yml "$DEPLOY_DIR/"
cp .env.prod "$DEPLOY_DIR/.env" 2>/dev/null || cp .env "$DEPLOY_DIR/.env"
cp ORACLE_DEPLOYMENT.md "$DEPLOY_DIR/"
cp monitor.sh "$DEPLOY_DIR/" 2>/dev/null || true
cp cleanup-logs.sh "$DEPLOY_DIR/" 2>/dev/null || true

# 3. Upload and deploy
echo -e "${YELLOW}📤 Uploading and deploying...${NC}"
scp -r "$DEPLOY_DIR" "$REMOTE_USER@$ORACLE_IP:$REMOTE_PATH/"

ssh "$REMOTE_USER@$ORACLE_IP" << EOF
    set -e
    cd "$REMOTE_PATH/$DEPLOY_DIR"
    
    echo "🛑 Stopping existing services..."
    docker-compose -f docker-compose.oracle.yml down || true
    
    echo "🔨 Building and starting new services..."
    docker-compose -f docker-compose.oracle.yml up -d --build
    
    echo "⏳ Waiting for services to start..."
    sleep 15
    
    echo "🔍 Checking service status..."
    docker-compose -f docker-compose.oracle.yml ps
    
    echo "📊 Showing latest logs..."
    docker-compose -f docker-compose.oracle.yml logs --tail=10
EOF

# 4. Cleanup
rm -rf "$DEPLOY_DIR"

echo -e "${GREEN}✅ Deployment completed!${NC}"
echo -e "${BLUE}📋 Deployment info:${NC}"
echo -e "  Target: ${ORACLE_IP}"
echo -e "  Time: $(date)"
echo -e "  Deploy directory: ${REMOTE_PATH}/${DEPLOY_DIR}"

echo -e "${YELLOW}🔍 View logs:${NC}"
echo -e "  ssh $REMOTE_USER@$ORACLE_IP 'cd $REMOTE_PATH/$DEPLOY_DIR && docker-compose -f docker-compose.oracle.yml logs -f'"