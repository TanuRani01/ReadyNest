FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /src
COPY server/pom.xml .
COPY server/src src
RUN mvn -q -DskipTests package

FROM eclipse-temurin:21-jre
WORKDIR /app
COPY --from=build /src/target/server-1.0.jar app.jar
COPY Frontend Frontend
ENV ADDRESS=0.0.0.0 STATIC_DIR=file:/app/Frontend/ SECURE_COOKIE=true TZ=Asia/Kolkata
CMD ["java", "-jar", "app.jar"]