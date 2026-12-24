#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
registry=${1:?ACR login server required}
api=${2:?API digest required}
web=${3:?web digest required}
[[ "$registry" =~ ^[a-z0-9.-]+\.azurecr\.io$ ]] || exit 1
for digest in "$api" "$web"; do
  [[ "$digest" =~ ^sha256:[a-f0-9]{64}$ ]] || exit 1
done
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
# The existing app manifests are standard Kubernetes resources.
cp ../eks/{api,web}.yaml "$tmp/"
cat > "$tmp/kustomization.yaml" <<YAML
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization
namespace: homeserv
resources: [api.yaml, web.yaml]
replicas:
  - name: homeserv-api
    count: 1
  - name: homeserv-web
    count: 1
images:
  - name: homeserv-api
    newName: $registry/homeserv-api
    digest: $api
  - name: homeserv-web
    newName: $registry/homeserv-web
    digest: $web
YAML
kubectl kustomize "$tmp"
