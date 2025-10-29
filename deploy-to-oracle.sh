#!/bin/bash

# Oracle Cloud deployment script
# Usage: ./deploy-to-oracle.sh [environment] [Oracle Cloud IP]
# Example: ./deploy-to-oracle.sh prod 123.456.789.0

set -e

# Color output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Default parameters
ENVIRONMENT=${1:-prod}
ORACLE_IP=${2:-""}
REMOTE_USER="opc"
REMOTE_PATH="/home/opc/slackbotQuiz_v8"

echo -e "${BLUE}🚀 Starting deployment to Oracle Cloud...${NC}"
echo -e "${YELLOW}Environment: ${ENVIRONMENT}${NC}"
echo -e "${YELLOW}Target IP: ${ORACLE_IP}${NC}"

# Check parameters
if [ -z "$ORACLE_IP" ]; then
    echo -e "${RED}❌ Please provide Oracle Cloud IP address${NC}"
    echo "Usage: $0 [environment] [Oracle Cloud IP]"
    echo "Example: $0 prod 123.456.789.0"
    exit 1
fi

# Check environment file
ENV_FILE=".env.${ENVIRONMENT}"
if [ ! -f "$ENV_FILE" ]; then
    echo -e "${RED}❌ Environment file $ENV_FILE does not exist${NC}"
    echo "Please create environment configuration file first"
    exit 1
fi

echo -e "${BLUE}📋 Pre-deployment checks...${NC}"

# 1. Build project
echo -e "${YELLOW}🔨 Building project...${NC}"
npm run build
if [ $? -ne 0 ]; then
    echo -e "${RED}❌ Build failed${NC}"
    exit 1
fi

# 2. Run tests (if available)
if [ -f "package.json" ] && grep -q '"test"' package.json; then
    echo -e "${YELLOW}🧪 Running tests...${NC}"
    npm test || echo -e "${YELLOW}⚠️ Tests skipped or failed, continuing deployment...${NC}"
fi

# 3. Create deployment package
echo -e "${YELLOW}📦 Creating deployment package...${NC}"
DEPLOY_DIR="deploy-${ENVIRONMENT}-$(date +%Y%m%d-%H%M%S)"
mkdir -p "$DEPLOY_DIR"

# Copy necessary files
cp -r dist/ "$DEPLOY_DIR/"
cp -r src/ "$DEPLOY_DIR/"
cp package*.json "$DEPLOY_DIR/"
cp tsconfig.json "$DEPLOY_DIR/"
cp Dockerfile "$DEPLOY_DIR/"
cp docker-compose.oracle.yml "$DEPLOY_DIR/"
cp "$ENV_FILE" "$DEPLOY_DIR/.env"
cp ORACLE_DEPLOYMENT.md "$DEPLOY_DIR/"
cp monitor.sh "$DEPLOY_DIR/" 2>/dev/null || true
cp cleanup-logs.sh "$DEPLOY_DIR/" 2>/dev/null || true

# 4. Upload to Oracle Cloud
echo -e "${YELLOW}📤 Uploading to Oracle Cloud...${NC}"
scp -r "$DEPLOY_DIR" "$REMOTE_USER@$ORACLE_IP:$REMOTE_PATH/"

# 5. Deploy on Oracle Cloud
echo -e "${YELLOW}🔧 Deploying on Oracle Cloud...${NC}"
ssh "$REMOTE_USER@$ORACLE_IP" << EOF
    set -e
    
    echo "📁 Entering deployment directory..."
    cd "$REMOTE_PATH/$DEPLOY_DIR"
    
    echo "🛑 Stopping existing services..."
    docker-compose -f docker-compose.oracle.yml down || true
    
    echo "🔨 Building new image..."
    docker-compose -f docker-compose.oracle.yml build --no-cache
    
    echo "🚀 Starting new services..."
    docker-compose -f docker-compose.oracle.yml up -d
    
    echo "⏳ Waiting for services to start..."
    sleep 10
    
    echo "🔍 Checking service status..."
    docker-compose -f docker-compose.oracle.yml ps
    
    echo "🏥 Health check..."
    curl -f http://localhost:3000/health || echo "Health check failed, but service may still be starting"
    
    echo "📊 Showing logs..."
    docker-compose -f docker-compose.oracle.yml logs --tail=20
EOF

# 6. Clean up local deployment package
echo -e "${YELLOW}🧹 Cleaning up local files...${NC}"
rm -rf "$DEPLOY_DIR"

echo -e "${GREEN}✅ Deployment completed!${NC}"
echo -e "${BLUE}📋 Deployment info:${NC}"
echo -e "  Environment: ${ENVIRONMENT}"
echo -e "  Target: ${ORACLE_IP}"
echo -e "  Time: $(date)"
echo -e "  Deploy directory: ${REMOTE_PATH}/${DEPLOY_DIR}"

echo -e "${YELLOW}🔍 Verify deployment:${NC}"
echo -e "  ssh $REMOTE_USER@$ORACLE_IP 'cd $REMOTE_PATH/$DEPLOY_DIR && docker-compose -f docker-compose.oracle.yml logs -f'"