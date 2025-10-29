#!/bin/bash
# server-setup.sh - Server initialization script

echo "🔧 Starting server environment setup..."

# Update system
echo "📦 Updating system packages..."
sudo apt update && sudo apt upgrade -y

# Install necessary tools
echo "🛠️ Installing necessary tools..."
sudo apt install -y curl wget git nano htop

# Install Docker
echo "🐳 Installing Docker..."
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh
sudo rm get-docker.sh

# Add user to docker group
echo "👤 Adding user to docker group..."
sudo usermod -aG docker ubuntu

# Install Docker Compose
echo "🔧 Installing Docker Compose..."
sudo curl -L "https://github.com/docker/compose/releases/download/v2.20.0/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
sudo chmod +x /usr/local/bin/docker-compose

# Install Node.js (for building)
echo "📦 Installing Node.js..."
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# Configure firewall
echo "🔥 Configuring firewall..."
sudo ufw allow ssh
sudo ufw allow 3000
sudo ufw --force enable

# Create project directory
echo "📁 Creating project directory..."
mkdir -p ~/slackbotQuiz_v3
cd ~/slackbotQuiz_v3

echo "✅ Server environment setup completed!"
echo "📋 Next steps:"
echo "  1. Re-login to apply docker group permissions"
echo "  2. Clone your project code"
echo "  3. Configure environment variables"
echo "  4. Run deployment script"
echo ""
echo "🔄 Please run the following commands to re-login:"
echo "  exit"
echo "  ssh -i your-private-key.pem ubuntu@your-server-ip"