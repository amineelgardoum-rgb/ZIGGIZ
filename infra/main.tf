data "azurerm_client_config" "current" {}

resource "azurerm_resource_group" "main" {
  name     = var.resource_group_name
  location = var.location
  tags     = var.tags
}

# Observability: container logs and platform metrics.
resource "azurerm_log_analytics_workspace" "main" {
  name                = "${var.project_name}-logs"
  resource_group_name = azurerm_resource_group.main.name
  location            = azurerm_resource_group.main.location
  sku                 = "PerGB2018"
  retention_in_days   = 30
  tags                = var.tags
}

resource "azurerm_container_registry" "main" {
  name                = var.acr_name
  resource_group_name = azurerm_resource_group.main.name
  location            = azurerm_resource_group.main.location
  sku                 = "Basic"
  admin_enabled       = false
  tags                = var.tags
}

resource "azurerm_mssql_server" "main" {
  name                          = var.sql_server_name
  resource_group_name           = azurerm_resource_group.main.name
  location                      = azurerm_resource_group.main.location
  version                       = "12.0"
  administrator_login           = var.sql_admin_login
  administrator_login_password  = var.sql_admin_password
  minimum_tls_version           = "1.2"
  public_network_access_enabled = true
  tags                          = var.tags
}

resource "azurerm_mssql_firewall_rule" "azure_services" {
  name             = "AllowAzureServices"
  server_id        = azurerm_mssql_server.main.id
  start_ip_address = "0.0.0.0"
  end_ip_address   = "0.0.0.0"
}

# Basic tier: flat, predictable cost and no auto-pause dependency. With
# scale-to-zero Container Apps and the Hikari pool draining to zero, serverless
# would also pause; Basic just keeps the first request after idle fast instead
# of waiting for a database resume.
resource "azurerm_mssql_database" "main" {
  name                 = var.database_name
  server_id            = azurerm_mssql_server.main.id
  sku_name             = "Basic"
  max_size_gb          = 2
  zone_redundant       = false
  storage_account_type = "Local"
  tags                 = var.tags
}

resource "azurerm_key_vault" "main" {
  name                       = var.key_vault_name
  resource_group_name        = azurerm_resource_group.main.name
  location                   = azurerm_resource_group.main.location
  tenant_id                  = data.azurerm_client_config.current.tenant_id
  sku_name                   = "standard"
  rbac_authorization_enabled = true
  purge_protection_enabled   = false
  soft_delete_retention_days = 7
  tags                       = var.tags
}

# The identity running Terraform needs data-plane access to write secrets.
resource "azurerm_role_assignment" "deployer_secrets_officer" {
  scope                = azurerm_key_vault.main.id
  role_definition_name = "Key Vault Secrets Officer"
  principal_id         = data.azurerm_client_config.current.object_id

  # The CI service principal is granted the same role out-of-band (see
  # AZURE_DEPLOYMENT.md). This assignment belongs to the human deployer, so
  # ignore the principal reported by whichever identity runs Terraform.
  lifecycle {
    ignore_changes = [principal_id]
  }
}

resource "azurerm_key_vault_secret" "sql_admin_password" {
  name         = "sql-admin-password"
  value        = var.sql_admin_password
  key_vault_id = azurerm_key_vault.main.id
  depends_on   = [azurerm_role_assignment.deployer_secrets_officer]
}

resource "azurerm_key_vault_secret" "jwt_secret" {
  name         = "jwt-secret"
  value        = var.jwt_secret
  key_vault_id = azurerm_key_vault.main.id
  depends_on   = [azurerm_role_assignment.deployer_secrets_officer]
}

resource "azurerm_key_vault_secret" "admin_password" {
  name         = "admin-password"
  value        = var.admin_password
  key_vault_id = azurerm_key_vault.main.id
  depends_on   = [azurerm_role_assignment.deployer_secrets_officer]
}

resource "azurerm_key_vault_secret" "youcanpay_private_key" {
  name         = "youcanpay-private-key"
  value        = var.youcanpay_private_key
  key_vault_id = azurerm_key_vault.main.id
  depends_on   = [azurerm_role_assignment.deployer_secrets_officer]
}

resource "azurerm_key_vault_secret" "youcanpay_public_key" {
  name         = "youcanpay-public-key"
  value        = var.youcanpay_public_key
  key_vault_id = azurerm_key_vault.main.id
  depends_on   = [azurerm_role_assignment.deployer_secrets_officer]
}

# One public HTTPS endpoint serves the frontend and /api. The backend has no
# separate public hostname, so only the frontend surface is exposed.
locals {
  app_fqdn = "${var.container_app_name}.${azurerm_container_app_environment.main.default_domain}"
  app_url  = "https://${local.app_fqdn}"
}

resource "azurerm_key_vault_secret" "youcanpay_success_url" {
  name         = "youcanpay-success-url"
  value        = "${local.app_url}/reservation?payment=success"
  key_vault_id = azurerm_key_vault.main.id
  depends_on   = [azurerm_role_assignment.deployer_secrets_officer]
}

resource "azurerm_key_vault_secret" "youcanpay_error_url" {
  name         = "youcanpay-error-url"
  value        = "${local.app_url}/reservation?payment=error"
  key_vault_id = azurerm_key_vault.main.id
  depends_on   = [azurerm_role_assignment.deployer_secrets_officer]
}

resource "azurerm_user_assigned_identity" "app" {
  name                = "${var.container_app_name}-identity"
  resource_group_name = azurerm_resource_group.main.name
  location            = azurerm_resource_group.main.location
  tags                = var.tags
}

resource "azurerm_role_assignment" "acr_pull" {
  scope                = azurerm_container_registry.main.id
  role_definition_name = "AcrPull"
  principal_id         = azurerm_user_assigned_identity.app.principal_id
}

resource "azurerm_container_app_environment" "main" {
  name                       = var.container_app_env_name
  resource_group_name        = azurerm_resource_group.main.name
  location                   = azurerm_resource_group.main.location
  log_analytics_workspace_id = azurerm_log_analytics_workspace.main.id
  tags                       = var.tags

  # Express environments report a default Consumption profile that is not
  # configurable through the provider; ignore it to keep plans clean.
  lifecycle {
    ignore_changes = [workload_profile]
  }
}

resource "azurerm_container_app" "main" {
  name                         = var.container_app_name
  resource_group_name          = azurerm_resource_group.main.name
  container_app_environment_id = azurerm_container_app_environment.main.id
  revision_mode                = "Single"
  tags                         = var.tags

  identity {
    type         = "UserAssigned"
    identity_ids = [azurerm_user_assigned_identity.app.id]
  }

  registry {
    server   = azurerm_container_registry.main.login_server
    identity = azurerm_user_assigned_identity.app.id
  }

  # WARNING: the live app currently uses a manually rotated SQL password and
  # the secret names `db-url` / `db-password`. Before applying Terraform,
  # reconcile `var.sql_admin_password` (and the TF_SQL_ADMIN_PASSWORD CI
  # secret) with the live password; otherwise this plan resets the database
  # password and the app fails to log in.
  secret {
    name  = "sql-admin-password"
    value = var.sql_admin_password
  }

  secret {
    name  = "jwt-secret"
    value = var.jwt_secret
  }

  secret {
    name  = "admin-password"
    value = var.admin_password
  }

  secret {
    name  = "youcanpay-private-key"
    value = var.youcanpay_private_key
  }

  secret {
    name  = "youcanpay-public-key"
    value = var.youcanpay_public_key
  }

  secret {
    name  = "youcanpay-success-url"
    value = "${local.app_url}/reservation?payment=success"
  }

  secret {
    name  = "youcanpay-error-url"
    value = "${local.app_url}/reservation?payment=error"
  }

  ingress {
    external_enabled           = true
    target_port                = 8080
    transport                  = "http"
    allow_insecure_connections = false

    traffic_weight {
      percentage      = 100
      latest_revision = true
    }
  }

  template {
    min_replicas = var.min_replicas
    max_replicas = var.max_replicas

    http_scale_rule {
      name                = "http-concurrency"
      concurrent_requests = 100
    }

    container {
      name   = "ziggiz-app"
      image  = "${azurerm_container_registry.main.login_server}/ziggiz-backend:${var.image_tag}"
      cpu    = 0.5
      memory = "1Gi"

      env {
        name  = "SPRING_PROFILES_ACTIVE"
        value = "prod"
      }

      env {
        name  = "SPRING_DATASOURCE_URL"
        value = "jdbc:sqlserver://${azurerm_mssql_server.main.name}.database.windows.net:1433;databaseName=${var.database_name};encrypt=true;trustServerCertificate=false;loginTimeout=60;"
      }

      env {
        name  = "SPRING_DATASOURCE_USERNAME"
        value = var.sql_admin_login
      }

      env {
        name        = "SPRING_DATASOURCE_PASSWORD"
        secret_name = "sql-admin-password"
      }

      env {
        name        = "JWT_SECRET"
        secret_name = "jwt-secret"
      }

      env {
        name        = "ADMIN_PASSWORD"
        secret_name = "admin-password"
      }

      env {
        name  = "YOUCANPAY_ENABLED"
        value = var.youcanpay_enabled
      }

      env {
        name        = "YOUCANPAY_PRIVATE_KEY"
        secret_name = "youcanpay-private-key"
      }

      env {
        name        = "YOUCANPAY_PUBLIC_KEY"
        secret_name = "youcanpay-public-key"
      }

      env {
        name        = "YOUCANPAY_SUCCESS_URL"
        secret_name = "youcanpay-success-url"
      }

      env {
        name        = "YOUCANPAY_ERROR_URL"
        secret_name = "youcanpay-error-url"
      }

      env {
        name  = "YOUCANPAY_SANDBOX"
        value = var.youcanpay_sandbox
      }

      startup_probe {
        transport               = "HTTP"
        port                    = 8080
        path                    = "/api/health"
        interval_seconds        = 10
        timeout                 = 5
        failure_count_threshold = 30
      }

      readiness_probe {
        transport               = "HTTP"
        port                    = 8080
        path                    = "/api/health"
        interval_seconds        = 10
        timeout                 = 5
        failure_count_threshold = 3
      }

      liveness_probe {
        transport               = "HTTP"
        port                    = 8080
        path                    = "/api/health"
        interval_seconds        = 30
        timeout                 = 5
        failure_count_threshold = 3
      }
    }
  }

  depends_on = [
    azurerm_role_assignment.acr_pull,
    azurerm_mssql_firewall_rule.azure_services,
  ]

  # Image rollouts are owned by CI (immutable SHA tags). Terraform provisions
  # the app once; it must not revert a newer image on the next infra apply.
  # The remaining ignores are express-environment defaults that Azure does not
  # round-trip through the provider, so without them every plan would drift.
  lifecycle {
    ignore_changes = [
      template[0].container[0].image,
      template[0].cooldown_period_in_seconds,
      template[0].polling_interval_in_seconds,
      template[0].container[0].liveness_probe[0].transport,
      template[0].container[0].liveness_probe[0].path,
      template[0].container[0].readiness_probe[0].transport,
      template[0].container[0].readiness_probe[0].path,
      template[0].container[0].startup_probe[0].transport,
      template[0].container[0].startup_probe[0].path,
      ingress[0].traffic_weight,
      workload_profile_name,
    ]
  }
}
