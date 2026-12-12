# syntax=docker/dockerfile:1
# TaskManager: one image, the Spring Boot app serving the API and the built React UI on port 8080.
#   docker build -t taskmanager:2.0.0 .
# The H2 database file lives in /data: mount a volume there or the tasks are lost with the container.

# ---- UI: Vite writes into src/main/resources/static ----
FROM node:24-alpine AS ui
WORKDIR /src/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci
COPY frontend ./
RUN npm run build

# ---- jar (the UI is already built, so the frontend-maven-plugin steps are skipped) ----
FROM eclipse-temurin:21-jdk AS build
WORKDIR /src
COPY mvnw ./
COPY .mvn ./.mvn
COPY pom.xml ./
RUN --mount=type=cache,target=/root/.m2 chmod +x mvnw \
 && ./mvnw -B -q -Dskip.installnodenpm -Dskip.npm dependency:go-offline
COPY src ./src
COPY --from=ui /src/src/main/resources/static ./src/main/resources/static
RUN --mount=type=cache,target=/root/.m2 ./mvnw -B -q -DskipTests -Dskip.installnodenpm -Dskip.npm package \
 && cp target/taskmanager-*.jar /app.jar \
 && mkdir /layers && cd /layers && java -Djarmode=tools -jar /app.jar extract --layers --launcher --destination .

# ---- runtime ----
FROM eclipse-temurin:21-jre
RUN groupadd --system --gid 10001 taskmanager \
 && useradd --system --uid 10001 --gid taskmanager --home-dir /app --shell /usr/sbin/nologin taskmanager \
 && mkdir -p /data && chown 10001:10001 /data
WORKDIR /app
# Layered jar: dependencies change less often than the app, so they get their own image layers.
COPY --from=build /layers/dependencies/ ./
COPY --from=build /layers/spring-boot-loader/ ./
COPY --from=build /layers/snapshot-dependencies/ ./
COPY --from=build /layers/application/ ./
# JVM: heap at most 60% of the memory limit; the serial GC and the C1 compiler only (TieredStopAtLevel=1)
# suit a small, mostly idle service: far less memory and a faster start. Small thread stacks (-Xss512k).
ENV SPRING_DATASOURCE_URL=jdbc:h2:file:/data/tododb \
    JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=60 -XX:+ExitOnOutOfMemoryError -XX:+UseSerialGC -XX:TieredStopAtLevel=1 -Xss512k"
VOLUME ["/data"]
# Numeric UID so Kubernetes runAsNonRoot can verify it.
USER 10001
EXPOSE 8080
# No HEALTHCHECK: the JRE image has no curl/wget, and Kubernetes uses its own probes:
#   liveness /actuator/health/liveness, readiness /actuator/health/readiness
ENTRYPOINT ["java", "org.springframework.boot.loader.launch.JarLauncher"]
