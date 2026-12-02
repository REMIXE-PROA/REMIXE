FROM maven:3.9.9-eclipse-temurin-17 AS build
WORKDIR /app
COPY pom.xml .
RUN mvn dependency:go-offline -B
COPY src ./src
RUN mvn clean package -DskipTests -B

FROM eclipse-temurin:17-jre-jammy
WORKDIR /app

# Instala Node.js 20, Python 3 e FFmpeg para geração multimodal de PDFs, Áudios e Vídeos
RUN apt-get update && apt-get install -y --no-install-recommends \
    curl ca-certificates python3 python3-pip ffmpeg \
    && curl -fsSL https://deb.nodesource.com/setup_20.x | bash - \
    && apt-get install -y --no-install-recommends nodejs \
    && rm -rf /var/lib/apt/lists/*

COPY package*.json ./
RUN npm install --omit=dev
COPY gerar_materiais.js ./
COPY --from=build /app/target/*.jar app.jar

RUN mkdir -p /app/output /app/uploads

EXPOSE 8080
ENTRYPOINT ["java", "-XX:+UseContainerSupport", "-XX:MaxRAMPercentage=75.0", "-jar", "/app/app.jar"]
