#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
cp ./*.yaml "$tmp/"
for app in api web; do
  image="${1:?ECR registry required}/homeserv-$app:${2:?release tag required}"
  [[ "$image" =~ ^[a-z0-9.-]+/homeserv-(api|web):[A-Za-z0-9_.-]+$ ]] || exit 1
  sed "s|image: homeserv-$app$|image: $image|" "$app.yaml" > "$tmp/$app.yaml"
done
kubectl kustomize "$tmp"
