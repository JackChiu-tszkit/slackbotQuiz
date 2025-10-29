#!/bin/bash

# Test environment setup script
# Usage: ./setup-test-env.sh

set -e

# Color output
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

echo -e "${BLUE}🧪 Setting up test environment...${NC}"

# 1. Create test environment configuration
echo -e "${YELLOW}📝 Creating test environment configuration...${NC}"

cat > .env.test << 'EOF'
# Test environment configuration - using same Slack App but different channel
# Slack Bot Configuration (using production App)
SLACK_BOT_TOKEN="xoxb-your-production-bot-token"
SLACK_SIGNING_SECRET="your-production-signing-secret"
SLACK_APP_TOKEN="xapp-your-production-app-token"

# Channel Configuration (Test Channel - please replace with your test channel ID)
QUIZ_CHANNEL_ID=C1234567890

# Google Gemini API (can be shared)
GEMINI_API_KEY="your-gemini-api-key"

# Timezone
TIMEZONE=Europe/Paris

# Database (test database, separate from production)
DATABASE_PATH=./quiz-test.db

# Admin Users (test environment admin)
ADMIN_USER_IDS=U1234567890
EOF

echo -e "${GREEN}✅ Test environment configuration file created: .env.test${NC}"

# 2. Create production environment configuration
echo -e "${YELLOW}📝 Creating production environment configuration...${NC}"

cat > .env.prod << 'EOF'
# Production environment configuration
# Slack Bot Configuration
SLACK_BOT_TOKEN="xoxb-your-production-bot-token"
SLACK_SIGNING_SECRET="your-production-signing-secret"
SLACK_APP_TOKEN="xapp-your-production-app-token"

# Channel Configuration (Production Channel)
QUIZ_CHANNEL_ID=C09FVLFJD1P

# Google Gemini API
GEMINI_API_KEY="your-gemini-api-key"

# Timezone
TIMEZONE=Europe/Paris

# Database (production database)
DATABASE_PATH=./quiz.db

# Admin Users
ADMIN_USER_IDS=U1234567890
EOF

echo -e "${GREEN}✅ Production environment configuration file created: .env.prod${NC}"

# 3. Create run scripts
echo -e "${YELLOW}📝 Creating run scripts...${NC}"

cat > run-test.sh << 'EOF'
#!/bin/bash
# Run test environment
echo "🧪 Starting test environment..."
npm run dev -- --env-file=.env.test
EOF

cat > run-prod.sh << 'EOF'
#!/bin/bash
# Run production environment
echo "🚀 Starting production environment..."
npm run dev -- --env-file=.env.prod
EOF

chmod +x run-test.sh run-prod.sh

echo -e "${GREEN}✅ Run scripts created${NC}"

# 4. Show next steps
echo -e "${BLUE}📋 Next steps:${NC}"
echo -e "${YELLOW}1. Edit .env.test file and fill in the correct configuration information${NC}"
echo -e "${YELLOW}2. Create a test channel in Slack and get the channel ID${NC}"
echo -e "${YELLOW}3. Run test: ./run-test.sh${NC}"
echo -e "${YELLOW}4. After testing, deploy to production: ./deploy-to-oracle.sh prod <oracle-ip>${NC}"

echo -e "${GREEN}🎉 Test environment setup completed!${NC}"