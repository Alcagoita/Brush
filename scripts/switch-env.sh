#!/usr/bin/env bash
set -euo pipefail

# switch-env.sh — iOS only: copy the Firebase config of the project to build against.
# Usage: bash scripts/switch-env.sh [dev|prod]
#
# Android picks its project by itself (android/app/build.gradle, KAN-645), and the
# Firebase CLI takes it by name: `firebase deploy -P dev` or `-P prod`.

cd "$(dirname "${BASH_SOURCE[0]}")/.."

case "${1:-}" in
  dev)  CONFIG="GoogleService-Info-Dev.plist" ;;
  prod) CONFIG="GoogleService-Info-Prod.plist" ;;
  *)    echo "Usage: bash scripts/switch-env.sh [dev|prod]" >&2; exit 1 ;;
esac

cp "ios/Brush/$CONFIG" ios/Brush/GoogleService-Info.plist
echo "iOS now uses $CONFIG. Rebuild the app to pick it up."
