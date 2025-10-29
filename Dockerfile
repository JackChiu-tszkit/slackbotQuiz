# Use official Node.js 18 Alpine image (lightweight)
FROM node:18-alpine

# Set working directory
WORKDIR /app

# Install necessary system dependencies (required for sqlite3)
RUN apk add --no-cache python3 make g++ wget

# Copy package files
COPY package*.json ./

# Install production dependencies and clean cache
RUN npm ci --only=production && \
    npm cache clean --force && \
    rm -rf /tmp/* /var/cache/apk/*

# Copy built code
COPY dist ./dist

# Create non-root user
RUN addgroup -g 1001 -S nodejs && \
    adduser -S nodejs -u 1001

# Create data directories and set permissions
RUN mkdir -p /app/data /app/logs && \
    chown -R nodejs:nodejs /app

# Switch to non-root user
USER nodejs

# Expose port (if needed)
EXPOSE 3000

# Health check - more practical check
HEALTHCHECK --interval=30s --timeout=10s --start-period=30s --retries=3 \
  CMD node -e "const fs = require('fs'); if (fs.existsSync('/app/data/quiz.db')) { console.log('Health check passed'); process.exit(0); } else { console.log('Database not found'); process.exit(1); }" || exit 1

# Start command
CMD ["node", "dist/index.js"]
