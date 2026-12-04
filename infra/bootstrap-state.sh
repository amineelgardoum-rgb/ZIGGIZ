#!/usr/bin/env bash
# One-time bootstrap for the Terraform remote state backend.
# Usage: ./infra/bootstrap-state.sh [storage-account-name]
# Requires an authenticated Azure CLI with permission to create resources in
# ziggiz-prod-rg. The access key is printed once; store it as the
# TF_BACKEND_ACCESS_KEY GitHub secret and export ARM_ACCESS_KEY for local runs.
set -euo pipefail

RESOURCE_GROUP="${RESOURCE_GROUP:-ziggiz-prod-rg}"
LOCATION="${LOCATION:-germanywestcentral}"
ACCOUNT="${1:-ziggiztfstate75c729}"
CONTAINER="${CONTAINER:-tfstate}"

if [[ "$(az storage account check-name --name "$ACCOUNT" --query nameAvailable -o tsv)" != "true" ]]; then
  echo "Storage account name '$ACCOUNT' is not available; pass a different name." >&2
  exit 1
fi

az storage account create \
  --name "$ACCOUNT" \
  --resource-group "$RESOURCE_GROUP" \
  --location "$LOCATION" \
  --sku Standard_LRS \
  --kind StorageV2 \
  --min-tls-version TLS1_2 \
  --allow-blob-public-access false \
  --https-only true \
  --tags project=ziggiz \
  --output none

KEY="$(az storage account keys list \
  --resource-group "$RESOURCE_GROUP" \
  --account-name "$ACCOUNT" \
  --query '[0].value' -o tsv)"

az storage container create \
  --account-name "$ACCOUNT" \
  --name "$CONTAINER" \
  --auth-mode key \
  --account-key "$KEY" \
  --output none

echo "Storage account: $ACCOUNT"
echo "Container:       $CONTAINER"
echo "Backend key (store as TF_BACKEND_ACCESS_KEY, never commit it):"
printf '%s\n' "$KEY"
