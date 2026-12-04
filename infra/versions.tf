terraform {
  required_version = ">= 1.5.7"

  # Remote state: created by infra/bootstrap-state.sh. The access key is never
  # committed; local runs read ARM_ACCESS_KEY and CI reads TF_BACKEND_ACCESS_KEY.
  backend "azurerm" {
    resource_group_name  = "ziggiz-prod-rg"
    storage_account_name = "ziggiztfstate75c729"
    container_name       = "tfstate"
    key                  = "prod.tfstate"
  }

  required_providers {
    azurerm = {
      source  = "hashicorp/azurerm"
      version = "~> 4.0"
    }
  }
}

provider "azurerm" {
  features {}
}
