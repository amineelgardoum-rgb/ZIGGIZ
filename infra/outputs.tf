output "app_url" {
  description = "Single public HTTPS surface: React frontend + same-origin /api."
  value       = local.app_url
}

output "container_app_fqdn" {
  description = "Container App FQDN (same value as app_url without the scheme)."
  value       = azurerm_container_app.main.latest_revision_fqdn
}

output "acr_login_server" {
  description = "Azure Container Registry login server."
  value       = azurerm_container_registry.main.login_server
}

output "supabase_project_ref" {
  description = "Supabase project reference used for the Postgres JDBC connection."
  value       = var.supabase_project_ref
}

output "key_vault_name" {
  description = "Key Vault that holds the production secrets."
  value       = azurerm_key_vault.main.name
}

output "resource_group_name" {
  description = "Resource group that holds the deployment."
  value       = azurerm_resource_group.main.name
}
