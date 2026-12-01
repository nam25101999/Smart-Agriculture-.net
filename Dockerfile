# ---- 1. Build giao diện web (React) ----
FROM node:22-alpine AS web
WORKDIR /src/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
# vite build ghi ra ../wwwroot => /src/wwwroot
RUN npm run build

# ---- 2. Build API ----
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY Project.Farm.net.csproj ./
RUN dotnet restore Project.Farm.net.csproj
COPY . .
COPY --from=web /src/wwwroot ./wwwroot
RUN dotnet publish Project.Farm.net.csproj -c Release -o /app/publish /p:UseAppHost=false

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
ENTRYPOINT ["dotnet", "Project.Farm.net.dll"]
