#!/bin/bash

# Development Mode Runner
# This script starts both the backend and frontend with hot reload

echo "=========================================="
echo "Starting Development Environment"
echo "=========================================="
echo ""

# Get the script directory
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo "📂 Project Root: $SCRIPT_DIR"
echo ""

# Function to cleanup on exit
cleanup() {
    echo ""
    echo "🛑 Stopping all services..."
    kill $BACKEND_PID $FRONTEND_PID 2>/dev/null
    exit 0
}

trap cleanup SIGINT

echo "Starting Backend (Spring Boot)..."
echo "=================================="
cd "$SCRIPT_DIR"
./mvnw spring-boot:run -Dspring-boot.run.profiles=dev &
BACKEND_PID=$!

echo ""
echo "Waiting for backend to start... (30 seconds)"
sleep 30

echo ""
echo "Starting Frontend (Vite Dev Server)..."
echo "======================================"
cd "$SCRIPT_DIR/frontend"
npm run dev &
FRONTEND_PID=$!

echo ""
echo "✅ Development Environment Started!"
echo ""
echo "🌐 Frontend: http://localhost:5173"
echo "   - Edit files in frontend/src/ and the page will hot reload"
echo ""
echo "🔌 Backend: http://localhost:8080"
echo "   - API endpoints at http://localhost:8080/api"
echo ""
echo "📚 API Docs: http://localhost:8080/swagger-ui.html"
echo ""
echo "⚠️  API calls from localhost:5173 are proxied to localhost:8080/api"
echo ""
echo "Press Ctrl+C to stop all services"
echo ""

# Keep the script running
wait

