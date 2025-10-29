#!/bin/bash
# cleanup-logs.sh - Log cleanup script

echo "🧹 Starting log file cleanup..."

# Set log directory
LOG_DIR="./logs"
MAX_LOG_SIZE="10M"
MAX_LOG_FILES=5

# Check if log directory exists
if [ ! -d "$LOG_DIR" ]; then
    echo "📁 Creating log directory: $LOG_DIR"
    mkdir -p "$LOG_DIR"
fi

# Clean Docker logs
echo "🐳 Cleaning Docker logs..."
docker system prune -f
docker volume prune -f

# Clean application logs
echo "📝 Cleaning application logs..."
if [ -d "$LOG_DIR" ]; then
    # Delete log files larger than specified size
    find "$LOG_DIR" -name "*.log" -size +$MAX_LOG_SIZE -delete
    
    # Keep only the latest few log files
    find "$LOG_DIR" -name "*.log" -type f | sort -r | tail -n +$((MAX_LOG_FILES + 1)) | xargs rm -f
    
    # Compress old log files
    find "$LOG_DIR" -name "*.log" -mtime +1 -exec gzip {} \;
    
    echo "✅ Application log cleanup completed"
else
    echo "⚠️ Log directory does not exist: $LOG_DIR"
fi

# Show cleanup status
echo ""
echo "📊 Cleanup status:"
echo "Log directory size:"
du -sh "$LOG_DIR" 2>/dev/null || echo "Log directory is empty"
echo ""
echo "Log file list:"
ls -lah "$LOG_DIR" 2>/dev/null || echo "No log files"
echo ""

# Show disk usage
echo "💾 Disk usage:"
df -h
echo ""

echo "✅ Log cleanup completed!"