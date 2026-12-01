# ---- 1. Build giao diện web (React) ----
FROM node:25-alpine AS web
WORKDIR /src/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
# vite build ghi ra ../src/SmartFarm.Api/wwwroot => /src/src/SmartFarm.Api/wwwroot
RUN npm run build

# ---- 2. Build API ----
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY src/SmartFarm.Api/SmartFarm.Api.csproj src/SmartFarm.Api/
RUN dotnet restore src/SmartFarm.Api/SmartFarm.Api.csproj
COPY . .
COPY --from=web /src/src/SmartFarm.Api/wwwroot src/SmartFarm.Api/wwwroot
RUN dotnet publish src/SmartFarm.Api/SmartFarm.Api.csproj -c Release -o /app/publish /p:UseAppHost=false

# ---- 3. Image chạy ----
FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS final
WORKDIR /app
ENV ASPNETCORE_URLS=http://+:8080
EXPOSE 8080
COPY --from=build /app/publish .
# Thư mục lưu ảnh tải lên (gắn volume để không mất khi cập nhật container)
RUN mkdir -p /app/uploads && chown $APP_UID /app/uploads
VOLUME /app/uploads
USER $APP_UID
ENTRYPOINT ["dotnet", "SmartFarm.Api.dll"]
