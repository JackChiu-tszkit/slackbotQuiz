#!/bin/bash
# monitor.sh - Oracle Cloud monitoring script

echo "📊 Oracle Cloud Resource Monitoring"
echo "=========================="

# System resources
echo "🖥️  System Resources:"
echo "Memory usage:"
free -h
echo ""
echo "Disk usage:"
df -h
echo ""
echo "CPU usage:"
top -bn1 | grep "Cpu(s)" | awk '{print $2}' | cut -d'%' -f1
echo ""

# Docker resources
echo "🐳 Docker Resources:"
echo "Container status:"
docker-compose ps
echo ""
echo "Container resource usage:"
docker stats --no-stream --format "table {{.Container}}\t{{.CPUPerc}}\t{{.MemUsage}}\t{{.MemPerc}}"
echo ""

# Application health status
echo "🏥 Application Health Status:"
if curl -f http://localhost:3000/health > /dev/null 2>&1; then
    echo "✅ Application health check passed"
    echo "Health status details:"
    curl -s http://localhost:3000/health | jq . 2>/dev/null || curl -s http://localhost:3000/health
else
    echo "❌ Application health check failed"
fi
echo ""

# Log check
echo "📝 Latest logs (last 10 lines):"
docker-compose logs --tail=10
echo ""

# Database status
echo "🗄️  Database status:"
if [ -f "./data/quiz.db" ]; then
    echo "✅ Database file exists"
    echo "Database size: $(du -h ./data/quiz.db | cut -f1)"
else
    echo "❌ Database file does not exist"
fi
echo ""

# Network connection
echo "🌐 Network connection:"
echo "Listening ports:"
netstat -tlnp | grep :3000 || echo "Port 3000 is not listening"
echo ""

# Process status
echo "⚙️  Process status:"
ps aux | grep -E "(node|docker)" | grep -v grep
echo ""

echo "=========================="
echo "Monitoring completed - $(date)"