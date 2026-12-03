variable "project_name" {
  description = "Short project name used for derived resource names."
  type        = string
  default     = "ziggiz"
}

variable "resource_group_name" {
  description = "Azure resource group that holds all resources."
  type        = string
  default     = "ziggiz-prod-rg"
}

variable "location" {
  description = "Azure region for all resources."
  type        = string
  default     = "Germany West Central"
}

variable "acr_name" {
  description = "Azure Container Registry name (globally unique, alphanumeric)."
  type        = string
}

variable "container_app_name" {
  description = "Azure Container App name (also the public hostname prefix)."
  type        = string
  default     = "ziggiz-app"
}

variable "image_tag" {
  description = "Immutable image tag deployed initially; CI rolls new SHA tags."
  type        = string
  default     = "latest"
}

variable "container_app_env_name" {
  description = "Azure Container Apps environment name."
  type        = string
  default     = "ziggiz-env"
}

variable "min_replicas" {
  description = "Minimum replicas. 1 avoids cold starts; 0 saves cost."
  type        = number
  default     = 1
}

variable "max_replicas" {
  description = "Maximum replicas for the HTTP scale rule."
  type        = number
  default     = 3
}

variable "supabase_jdbc_url" {
  description = "Supabase Postgres JDBC URL (e.g. jdbc:postgresql://<ref>.supabase.co:5432/postgres?sslmode=require)."
  type        = string
}

variable "supabase_db_username" {
  description = "Database user for the Supabase Postgres instance."
  type        = string
  default     = "postgres"
}

variable "supabase_db_password" {
  description = "Password for the Supabase Postgres instance."
  type        = string
  sensitive   = true
}

variable "key_vault_name" {
  description = "Azure Key Vault name (globally unique, 3-24 characters)."
  type        = string
}

variable "jwt_secret" {
  description = "HS256 signing secret for admin JWTs (32+ random characters)."
  type        = string
  sensitive   = true
}

variable "admin_password" {
  description = "Initial admin password seeded into the database."
  type        = string
  sensitive   = true
}

variable "youcanpay_enabled" {
  description = "Set to true only when real YouCan Pay keys are configured."
  type        = string
  default     = "false"
}

variable "youcanpay_private_key" {
  description = "YouCan Pay private key. Placeholder is ignored while disabled."
  type        = string
  sensitive   = true
  default     = "disabled"
}

variable "youcanpay_public_key" {
  description = "YouCan Pay public key. Placeholder is ignored while disabled."
  type        = string
  sensitive   = true
  default     = "disabled"
}

variable "youcanpay_sandbox" {
  description = "true for YouCan Pay sandbox keys."
  type        = string
  default     = "false"
}

variable "tags" {
  description = "Tags applied to all resources."
  type        = map(string)
  default = {
    project = "ziggiz"
  }
}
