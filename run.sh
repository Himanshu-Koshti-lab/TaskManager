#!/bin/bash

# React + Vite + Spring Boot Full Stack Application Runner
# This script starts the complete application

echo "=========================================="
echo "React + Vite + Spring Boot Application"
echo "=========================================="
echo ""

cd "$(dirname "${BASH_SOURCE[0]}")"

# Check if JAR file exists
JAR_FILE="target/taskmanager-1.4.0.jar"

if [ ! -f "$JAR_FILE" ]; then
    echo "❌ JAR file not found at $JAR_FILE"
    echo ""
    echo "Building the application..."
    ./mvnw clean install -DskipTests

    if [ $? -ne 0 ]; then
        echo "❌ Build failed!"
        exit 1
    fi
fi

# Database: TaskManager's PGaas database, or the local H2 file with TASKMANAGER_DB=h2
source scripts/pgaas-db.sh || exit 1
trap '[ -n "$PGAAS_STARTED_PORT_FORWARD" ] && pgaas_db_stop' EXIT

echo "✅ Starting Spring Boot application..."
echo ""
echo "🚀 Application will be available at:"
echo "   - Frontend: http://localhost:8080"
echo "   - API: http://localhost:8080/api"
echo "   - Swagger UI: http://localhost:8080/swagger-ui.html"
echo "   - Actuator: http://localhost:8080/actuator"
echo ""
echo "Press Ctrl+C to stop the application"
echo ""

java -jar "$JAR_FILE"

