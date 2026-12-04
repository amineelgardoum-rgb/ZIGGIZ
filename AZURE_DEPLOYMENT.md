# Azure Deployment Guide — Ziggiz Surf Co.

The production deployment is **one public HTTPS endpoint**: an Azure Container
App serves the React SPA and the Spring Boot `/api` from the same origin. There
is no separate public backend hostname, so the browser never needs CORS and the
only exposed surface is the frontend.

## 1. Live deployment

| Resource | Value |
| --- | --- |
| Public URL | <https://ziggiz-app.whiteisland-efb0a2a8.germanywestcentral.azurecontainerapps.io> |
| Resource group | `ziggiz-prod-rg` |
| Region | `Germany West Central` |
| Container App | `ziggiz-app` (Express environment) |
| Container Apps environment | `ziggiz-env` |
| Azure Container Registry | `ziggizacr75c729.azurecr.io` (Basic, admin disabled) |
| Azure SQL Server / database | `ziggiz-sql-75c729.database.windows.net` / `ziggizdb` |
| Key Vault | `ziggiz-kv-75c729` |
| Log Analytics | `ziggiz-logs` (30-day retention) |
| Managed identity | `ziggiz-app-identity` (AcrPull) |
| Running image | `ziggizacr75c729.azurecr.io/ziggiz-backend:v20261202-1` |

The resource names above are specific to this subscription. A fresh deployment
must pick globally unique ACR, SQL Server, and Key Vault names.

For the 3 December 2026 database upgrade, production row counts, verification and recovery steps, see the [backend verification report](docs/BACKEND_VERIFICATION.md).

## 2. Architecture

```mermaid
graph TB
    subgraph Internet
        Browser["Browser<br/>one HTTPS origin"]
    end

    subgraph Azure["Azure — resource group ziggiz-prod-rg"]
        subgraph ACA["Azure Container Apps (Express)"]
            App["Container App: ziggiz-app<br/>React SPA + Spring Boot /api<br/>0.5 CPU / 1 GiB<br/>min 0, max 2 replicas"]
        end

        ACR["Azure Container Registry<br/>ziggizacr75c729<br/>Basic, admin disabled"]
        SQL["Azure SQL Server<br/>ziggiz-sql-75c729"]
        DB[("ziggizdb<br/>Basic, 2 GB max")]
        KV["Key Vault<br/>ziggiz-kv-75c729<br/>RBAC"]
        LOG["Log Analytics<br/>ziggiz-logs<br/>30-day retention"]
        ID["User-assigned identity<br/>ziggiz-app-identity"]
    end

    YCP["YouCan Pay API<br/>disabled until real keys are set"]

    Browser -->|"HTTPS 443"| App
    App -->|"same-origin /api/*"| App
    App -->|"JDBC 1433 / TLS"| SQL
    SQL --- DB
    App -->|"pull image"| ACR
    App -->|"container logs"| LOG
    App -.->|"AcrPull"| ID
    ID -.-> ACR
    App -.->|"optional payment calls"| YCP
    KV -.->|"canonical secrets<br/>(injected as ACA secrets)"| App
```

### Request path

1. `GET /` → Container App → Spring Boot static `index.html` → React Router.
2. `GET /assets/*` → Spring Boot static assets with `Cache-Control: max-age=31536000, immutable`.
3. `GET /api/*` → Spring Boot controllers → Azure SQL.
4. `/reservation`, `/signin`, `/admin` → SPA fallback (`HomeController`).

Because the SPA and API share the origin, `frontend/src/lib/api.js` uses a
relative `/api` base in production. No CORS configuration is needed.

## 3. Why this shape

- **One public surface:** the user asked to expose the frontend only. The
  backend has no separate public URL; it is reachable only through the same
  Container App ingress.
- **No CORS:** same-origin requests remove preflight traffic and CORS bugs.
- **One deployable artifact:** the multi-stage `backend/Dockerfile` builds the
  React app, copies `frontend/dist` into the Spring Boot JAR's `static/`, and
  ships a single image.
- **Cost control:** Basic SQL has a flat monthly cost and no auto-pause; ACA
  scales from 0 to 2 replicas on 100 concurrent HTTP requests; the Hikari pool
  drains idle connections instead of pinning five sessions per replica; Basic
  ACR is enough for one image.
- **Observability:** container logs and platform metrics flow to Log Analytics.

## 4. Terraform layout

| File | Contents |
| --- | --- |
| `infra/main.tf` | Resource group, Log Analytics, ACR, SQL server/firewall/Basic DB, Key Vault + secrets, identity + AcrPull, ACA environment and app, probes, scaling, outputs |
| `infra/variables.tf` | Names, region, SQL credentials, JWT/admin secrets, YouCan Pay flags, image tag, replica bounds, tags |
| `infra/outputs.tf` | `app_url`, `container_app_fqdn`, `acr_login_server`, `sql_server_fqdn`, `key_vault_name`, `resource_group_name` |
| `infra/terraform.tfvars.example` | Copy to `terraform.tfvars` (gitignored) and fill secrets |
| `infra/versions.tf` | Terraform `>= 1.5.7`, `azurerm ~> 4.0` |

Production container settings:

- External ingress, target port `8080`, HTTP only inside the app (TLS is
  terminated by ACA; `allow_insecure_connections = false`).
- `min_replicas = 1`, `max_replicas = 2`, HTTP scale rule at 100 concurrent
  requests. One replica stays warm so visitors do not pay a cold start.
- `startup_probe`, `readiness_probe`, `liveness_probe` on `/api/health`.
- Secrets injected as encrypted Container App secrets. Key Vault stores the
  canonical values. See the Express limitation below.

## 5. First-time deployment

### 5.1 Prerequisites

- Azure CLI logged in (`az login`) with permission to create the resources.
- Terraform `>= 1.5.7`.
- Docker for the local image build (ACR Tasks is blocked on some student
  subscriptions).

### 5.2 Configure variables

```bash
# First time only: create the remote state account and print its access key.
./infra/bootstrap-state.sh
export ARM_ACCESS_KEY='<key printed by bootstrap-state.sh>'

cd infra
cp terraform.tfvars.example terraform.tfvars
chmod 600 terraform.tfvars
# Fill unique acr_name, sql_server_name, key_vault_name and the secrets.
terraform init
terraform validate
```

CI stores the same state key as `TF_BACKEND_ACCESS_KEY`; never commit it or
`terraform.tfvars`.

The `location` in the example is `Germany West Central` because this
subscription's "Allowed resource deployment regions" policy blocks
`West Europe`. If your subscription has a different policy, choose an allowed
region from:

```bash
az policy assignment show --name sys.regionrestriction \
  --query "parameters.listOfAllowedLocations.value" -o json
```

### 5.3 Provision the foundation

```bash
terraform apply
```

The Container App is created before the image exists, so its first revision can
report unhealthy until step 5.4. This is expected.

### 5.4 Build and push the image

The Dockerfile is at `backend/Dockerfile` and uses the **repository root** as
build context so it can build both `frontend/` and `backend/`.

```bash
ACR=ziggizacr75c729
TAG=v20261202-1
az acr login --name "$ACR"
docker build -f backend/Dockerfile \
  -t "$ACR.azurecr.io/ziggiz-backend:$TAG" .
docker push "$ACR.azurecr.io/ziggiz-backend:$TAG"
```

> Use an **immutable tag**. ACA caches mutable tags such as `latest`; a new
> push to `latest` may not be pulled by a new revision. CI uses the commit SHA.

### 5.5 Roll out the image

```bash
az containerapp update \
  --name ziggiz-app \
  --resource-group ziggiz-prod-rg \
  --image "$ACR.azurecr.io/ziggiz-backend:$TAG"
```

Terraform ignores `template[0].container[0].image`, so later `terraform apply`
runs do not revert a newer CI image.

### 5.6 Verify

```bash
APP=https://ziggiz-app.whiteisland-efb0a2a8.germanywestcentral.azurecontainerapps.io

curl -sS "$APP/api/health"                 # ok
curl -sS -o /dev/null -w '%{http_code}\n' "$APP/"
curl -sS "$APP/api/services" | head -c 200
curl -sS -o /dev/null -w '%{http_code}\n' "$APP/reservation"
curl -sS -o /dev/null -w '%{http_code}\n' "$APP/admin"

az containerapp revision list \
  --name ziggiz-app --resource-group ziggiz-prod-rg \
  --query "[].{name:name,active:properties.active,health:properties.healthState,image:properties.template.containers[0].image}" \
  -o table
```

## 6. CI/CD

### `.github/workflows/backend-ci-cd.yml`

1. **Frontend:** `npm ci` → `npm run lint` → `npm test` → `npm run build`;
   uploads `frontend/dist`.
2. **Backend:** downloads the dist artifact → `./mvnw -B -ntp verify` (the JAR
   packages the SPA) → uploads the JAR.
3. **Deploy (push to `main`):** `azure/login` → `az acr login` →
   `docker build`/`docker push` with the commit SHA → `az containerapp update`
   with that SHA tag.

Required repository secrets:

| Secret | Purpose |
| --- | --- |
| `AZURE_CREDENTIALS` | Azure login for both the CI/CD deploy job and Terraform (service-principal JSON) |
| `ACR_NAME` | Registry name |
| `RESOURCE_GROUP` | `ziggiz-prod-rg` |
| `CONTAINER_APP_NAME` | `ziggiz-app` |

### `.github/workflows/terraform.yml`

Runs `terraform fmt -check`, `init`, `validate` and `plan` on every change. On a
push to `main` (or a manual dispatch on `main`) it applies the saved plan
automatically. State lives in the `ziggiztfstate75c729` Storage account,
container `tfstate`, key `prod.tfstate`; the workflow authenticates with the
`TF_BACKEND_ACCESS_KEY` secret. The image is excluded from Terraform, so CI and
Terraform can run independently; both workflows share the
`ziggiz-production` concurrency group so they never overlap.

Required repository secrets:

| Secret | Purpose |
| --- | --- |
| `AZURE_CREDENTIALS` | Service-principal JSON for Azure login |
| `TF_BACKEND_ACCESS_KEY` | Azure Storage key for the Terraform state account |
| `TF_SQL_ADMIN_PASSWORD` | SQL admin password; must match the live database |
| `TF_JWT_SECRET` / `TF_ADMIN_PASSWORD` | Key Vault secrets |
| `YOUCANPAY_PRIVATE_KEY` / `YOUCANPAY_PUBLIC_KEY` | YouCan Pay keys (`disabled` until enabled) |
| `KEY_VAULT_NAME`, `ACR_NAME`, `SQL_SERVER_NAME` | Resource names |

Fork pull requests do not receive secrets; they still run `fmt` and a
backend-less `validate`.

The CI service principal also needs **Key Vault Secrets Officer** on the vault
(grant once; this is intentionally not managed by Terraform because the
Terraform identity changes between local runs and CI):

```bash
az role assignment create \
  --assignee-object-id <service-principal-object-id> \
  --assignee-principal-type ServicePrincipal \
  --role "Key Vault Secrets Officer" \
  --scope "$(az keyvault show -n ziggiz-kv-75c729 --query id -o tsv)"
```

## 7. Runtime configuration

Production profile: `SPRING_PROFILES_ACTIVE=prod`.

| Variable | Source |
| --- | --- |
| `SPRING_DATASOURCE_URL` | Terraform (`jdbc:sqlserver://…;encrypt=true`) |
| `SPRING_DATASOURCE_USERNAME` | Terraform |
| `SPRING_DATASOURCE_PASSWORD` | Container App secret `sql-admin-password` |
| `JWT_SECRET` | Container App secret `jwt-secret` |
| `ADMIN_PASSWORD` | Container App secret `admin-password` |
| `YOUCANPAY_ENABLED` | `false` until real keys are configured |
| `YOUCANPAY_PRIVATE_KEY` / `YOUCANPAY_PUBLIC_KEY` | Container App secrets |
| `YOUCANPAY_SUCCESS_URL` / `YOUCANPAY_ERROR_URL` | Container App secrets (derived from the app URL) |
| `YOUCANPAY_SANDBOX` | `false` for live keys |

`application-prod.properties` fails fast if the datasource, JWT, admin, or
YouCan Pay URL values are missing; it never silently falls back to H2.

## 8. Express-environment limitations

This subscription creates **Express** Container Apps environments
(`environmentMode: Express`). The provider does not expose a mode switch. The
deployment was adapted accordingly:

| Limitation | Adaptation |
| --- | --- |
| Key Vault secret references are rejected (`ExpressKeyVaultSecretsNotSupported`) | Secrets are stored in Key Vault and injected as encrypted ACA secrets from Terraform variables. |
| Revision suffixes are rejected | CI uses immutable image tags to force a new revision. |
| Default `Consumption` workload profile is not configurable | Terraform ignores the provider-reported workload profile. |
| Azure does not round-trip probe transport, traffic weight, or cooldown defaults | Terraform `ignore_changes` keeps plans clean. |
| Mutable image tags can be cached | CI deploys immutable commit-SHA tags. |

If you later move to a standard Container Apps environment, switch the
`secret` blocks back to `key_vault_secret_id` + `identity`, re-add the
`Key Vault Secrets User` role assignment, and remove the ACA secret values.

## 9. Operations and cost

- **Logs:** `az containerapp logs show -n ziggiz-app -g ziggiz-prod-rg --tail 200`.
- **Schema:** Flyway migrations live in `backend/src/main/resources/db/migration`.
  Production is baselined at `V1`; add `V2`, `V3`, ... for every entity change.
  `ddl-auto=validate` fails startup if the entities and schema diverge.
- **Connection pool:** Hikari starts with `minimum-idle=0`; idle connections
  are retired after 60 seconds, so a quiet app holds no Azure SQL sessions.
  `max-lifetime` is 20 minutes, below Azure SQL's 30-minute idle cutoff. The
  pool is capped at 5 connections per replica (10 across two replicas).
- **Scale:** `min_replicas = 1` keeps one replica warm around the clock, which
  removes the scale-to-zero cold start. Raise `max_replicas` or lower
  `concurrent_requests` if traffic grows. Set `min_replicas = 0` only if the
  first-hit wait matters less than the cost.
- **Cost:** ACA consumption (0.5 vCPU / 1 GiB), Basic ACR, Basic SQL (flat
  monthly cost, 2 GB), and 30-day Log Analytics retention. One always-warm
  replica is roughly **$33/month** before the monthly free grant; scale-to-zero
  removes that but adds the cold start back.
- **Static assets:** served from the JAR with long-lived immutable caching for
  `/assets/**`; images use a 30-day cache. JavaScript is gzip-compressed
  (`text/javascript` is in the compression mime list) and the hero/destination
  images are WebP. For very high traffic, move images to Blob Storage + CDN.
- **Cold start:** with `min_replicas = 1` the app is already running, so there
  is no scale-to-zero wait. On deploy or restart, Spring Boot still starts from
  scratch; Flyway now owns schema changes and `ddl-auto=validate` only checks
  them, instead of the previous `ddl-auto=update` scan and DDL pass. If you set
  `min_replicas = 0`, the first request after idle pays that startup cost.

## 10. Troubleshooting

| Symptom | Cause / fix |
| --- | --- |
| `RequestDisallowedByAzure` on create | Subscription region policy. Use an allowed region (see 5.2). |
| `TasksOperationsNotAllowed` from `az acr build` | ACR Tasks is blocked on the subscription. Build locally with Docker and push. |
| `ExpressKeyVaultSecretsNotSupported` | Express environment. Use ACA secrets as in this repo. |
| New image not running | Mutable tag cache. Push an immutable tag and update the app. |
| `The data types time and datetime are incompatible` | Hibernate binds `LocalTime` as datetime. The slot query uses a native `CAST(:sessionTime AS time)`. |
| Admin login 401 | Check the `admin-password` ACA secret matches the seeded password; the seeder updates the admin hash on boot when it differs. |
| App unhealthy after `terraform apply` | The image does not exist yet. Complete 5.4/5.5. |
| First visit after idle is slow | Only happens when `min_replicas = 0`; see section 9. |

## 11. Security hardening roadmap

1. Configure an encrypted remote Terraform backend; never commit state or
   `terraform.tfvars`.
2. Move to a standard ACA environment and use Key Vault references + managed
   identity instead of injected ACA secret values.
3. Restrict SQL networking (private endpoint or VNet integration) instead of
   the `AllowAzureServices` firewall rule.
4. Add a new Flyway migration for every entity change; never edit an applied
   migration or re-enable `ddl-auto=update`.
5. Rotate the SQL, JWT, and admin secrets; keep only hashes/Key Vault values.
6. Enable YouCan Pay only after real keys and webhook signature verification are
   configured.
7. Add a custom domain + managed certificate and optional Front Door/WAF.
