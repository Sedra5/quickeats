# -----------------------------
# Stage 1: Build
# -----------------------------
FROM mcr.microsoft.com/dotnet/sdk:9.0-alpine AS build
WORKDIR /src

# 1. Optimisation du cache Docker : copier uniquement le csproj d'abord
COPY QuickEats.Gateway.csproj ./
RUN dotnet restore QuickEats.Gateway.csproj -r linux-musl-x64

# 2. Copier le reste du code
COPY . .

# 3. Publication avec optimisation extrême de l'espace :
# - UseAppHost=false : empêche la création d'un exécutable natif (on utilise "dotnet dll")
# - DebugType=None & DebugSymbols=false : empêche la génération des fichiers .pdb (très lourds)
# - linux-musl-x64 : compile spécifiquement pour Alpine Linux
RUN dotnet publish QuickEats.Gateway.csproj -c Release -o /app/publish \
    -r linux-musl-x64 \
    --self-contained false \
    /p:UseAppHost=false \
    /p:DebugType=None \
    /p:DebugSymbols=false

# -----------------------------
# Stage 2: Runner
# -----------------------------
FROM mcr.microsoft.com/dotnet/aspnet:9.0-alpine
WORKDIR /app

# Sécurité : utilisation d'un utilisateur sans privilèges root
USER app

# Récupérer uniquement les fichiers compilés allégés
COPY --from=build /app/publish .

EXPOSE 8080
ENV ASPNETCORE_URLS=http://+:8080

ENTRYPOINT ["dotnet", "QuickEats.Gateway.dll"]