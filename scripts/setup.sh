#!/bin/bash
set -e

echo "=========================================="
echo "  Git Challenge Server Setup"
echo "=========================================="
echo ""

# Get the directory where the script is located
SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"
PROJECT_DIR="$( cd "$SCRIPT_DIR/.." && pwd )"

cd "$PROJECT_DIR"

# Create directories
echo "Creating directories..."
mkdir -p data/repos
mkdir -p data/keys
mkdir -p data/submissions

# Generate SSH host key if not exists
if [ ! -f data/host_key ]; then
  echo "Generating SSH host key..."
  ssh-keygen -t ed25519 -f data/host_key -N "" -q
  echo "Host key generated: data/host_key"
else
  echo "Host key already exists: data/host_key"
fi

# Copy .env.example to .env if not exists
if [ ! -f .env ]; then
  if [ -f .env.example ]; then
    cp .env.example .env
    echo "Created .env from .env.example"
  fi
fi

# Install dependencies
echo ""
echo "Installing dependencies..."
npm install

echo ""
echo "=========================================="
echo "  Setup Complete!"
echo "=========================================="
echo ""
echo "Next steps:"
echo ""
echo "1. Register a user's SSH key:"
echo "   npm run register-key -- <user-id> <path-to-public-key>"
echo ""
echo "   Example:"
echo "   npm run register-key -- john ~/.ssh/id_ed25519.pub"
echo ""
echo "2. Start the server:"
echo "   npm run dev"
echo ""
echo "3. Users can clone the challenge:"
echo "   git clone ssh://git@localhost:2222/challenge-1 fizzbuzz"
echo ""
echo "4. After solving, push to run tests:"
echo "   git push origin main"
echo ""
