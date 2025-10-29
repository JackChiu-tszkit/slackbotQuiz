# Oracle Cloud Deployment Guide

## 📋 Pre-deployment Preparation

### 1. Oracle Cloud Instance Requirements
- **Instance Type**: VM.Standard.E2.1.Micro (Always Free)
- **Memory**: 1GB RAM
- **CPU**: 1/8 OCPU (approximately 0.125 vCPU)
- **Storage**: 10GB block storage
- **Operating System**: Ubuntu 20.04 LTS or newer

### 2. System Requirements
- Docker installed
- Docker Compose installed
- At least 2GB available disk space

## 🚀 Deployment Steps

### 1. Upload code to Oracle Cloud
```bash
# Upload code using scp
scp -r ./slackbotQuiz_v5 opc@<your-oracle-ip>:/home/opc/

# Or clone using git
git clone <your-repo-url> /home/opc/slackbotQuiz_v5
```

### 2. Configure environment variables
```bash
# Copy environment variable template
cp env.example .env

# Edit environment variables
nano .env
```

### 3. Build and start
```bash
# Enter project directory
cd /home/opc/slackbotQuiz_v5

# Build project
npm run build

# Deploy using Oracle optimized configuration
docker-compose -f docker-compose.oracle.yml up -d
```

### 4. Verify deployment
```bash
# Check container status
docker-compose ps

# Check health status
curl http://localhost:3000/health

# View logs
docker-compose logs -f
```

## 🔧 Monitoring and Maintenance

### 1. Resource monitoring
```bash
# Run monitoring script
./monitor.sh

# View Docker resource usage
docker stats

# View system resources
free -h
df -h
```

### 2. Log management
```bash
# Clean logs
./cleanup-logs.sh

# View application logs
docker-compose logs -f quiz-bot

# View system logs
journalctl -u docker
```

### 3. Automatic maintenance
```bash
# Set up scheduled tasks
crontab -e

# Add the following content:
# Clean logs daily at 2 AM
0 2 * * * /home/opc/slackbotQuiz_v5/cleanup-logs.sh

# Check application status every hour
0 * * * * /home/opc/slackbotQuiz_v5/monitor.sh
```

## 🛡️ Security Configuration

### 1. Firewall settings
```bash
# Only open necessary ports
sudo ufw allow 22    # SSH
sudo ufw allow 3000  # Application port (if external access needed)
sudo ufw enable
```

### 2. System updates
```bash
# Regular system updates
sudo apt update && sudo apt upgrade -y

# Update Docker
sudo apt install docker.io docker-compose -y
```

## 📊 Performance Optimization

### 1. Memory optimization
- Application memory usage: ~50-100MB
- SQLite database file is small
- Regular log file cleanup

### 2. CPU optimization
- Main load is scheduled tasks
- 2 tasks per day on weekdays (question + leaderboard)
- No tasks on weekends

### 3. Storage optimization
- Use Docker layer caching
- Regular cleanup of unused images
- Log rotation and compression

## 🔍 Troubleshooting

### 1. Common issues

**Container fails to start**
```bash
# Check logs
docker-compose logs quiz-bot

# Check environment variables
docker-compose config

# Rebuild
docker-compose build --no-cache
```

**Insufficient memory**
```bash
# Check memory usage
free -h
docker stats

# Clean Docker cache
docker system prune -a
```

**Insufficient disk space**
```bash
# Check disk usage
df -h

# Clean logs
./cleanup-logs.sh

# Clean Docker
docker system prune -a
```

### 2. Health checks
```bash
# Application health check
curl http://localhost:3000/health

# Database check
ls -la ./data/quiz.db

# Service status
docker-compose ps
```

## 📈 Scaling Recommendations

### 1. If more resources are needed
- Upgrade to paid instance
- Use load balancing
- Add database backup

### 2. Enhanced monitoring
- Integrate Prometheus monitoring
- Add alert notifications
- Use Grafana dashboard

## 🆘 Support

If you encounter problems, please check:
1. System resource usage
2. Application logs
3. Docker container status
4. Network connection

---

**Note**: Oracle free cloud instances have resource limitations. Please regularly monitor resource usage to avoid service interruption due to exceeding limits.