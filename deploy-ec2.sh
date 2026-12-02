#!/usr/bin/env bash
set -euo pipefail

echo "[REMIXE AWS EC2] Iniciando provisionamento..."

# Cria 2GB de swap caso a instancia EC2 seja t3.small / t3.micro
if [ ! -f /swapfile ]; then
  sudo fallocate -l 2G /swapfile || sudo dd if=/dev/zero of=/swapfile bs=1M count=2048
  sudo chmod 600 /swapfile
  sudo mkswap /swapfile
  sudo swapon /swapfile
  echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab >/dev/null
fi

if ! command -v docker >/dev/null 2>&1; then
  curl -fsSL https://get.docker.com | sudo sh
  sudo usermod -aG docker "$USER"
fi

if ! docker compose version >/dev/null 2>&1; then
  sudo apt-get update && sudo apt-get install -y docker-compose-plugin
fi

if [ ! -f .env ]; then
  cp .env.ec2.example .env
  echo "[AVISO] Arquivo .env criado a partir de .env.ec2.example. Preencha suas chaves antes de rodar em producao."
fi

sudo docker compose up -d --build
sudo docker compose ps
echo "[REMIXE AWS EC2] Deploy concluido na porta 80 (frontend + /api)."
