# HomeServ on Azure Kubernetes Service

The HomeServ AKS workflow tests pushes to `aks` and pull requests targeting
that branch. CI starts a temporary MongoDB instance, runs the Node tests,
builds both Linux amd64 images and calls Nginx on the runner. The checks cover
the React root page, API health and a database-backed category query.

## Azure prerequisites

Use an AKS cluster with Linux amd64 nodes and Microsoft Entra integration.
The deployment runner must reach the API endpoint. Use a trusted runner
inside the virtual network for a private cluster. Keep PRs on hosted runners.

1. Register Microsoft.ContainerService and Microsoft.ContainerRegistry in the
   intended subscription. Select the region and check VM quota and costs.
2. Use a private ACR registry and give the AKS kubelet identity pull access.
   For a registry using classic RBAC, grant AcrPull. For an ABAC-enabled
   registry use Container Registry Repository Reader for the two repositories.
3. Configure an Azure identity with a federated GitHub credential. Use issuer
   `https://token.actions.githubusercontent.com`, audience
   `api://AzureADTokenExchange` and this repository's branch subject
   `repo:Narasimha8780@112858631/homeserv@1399451797:ref:refs/heads/aks`.
   Confirm with `gh api repos/Narasimha8780/homeserv/actions/oidc/customization/sub`.
   Protect the branch. The workflow does not require an Azure client secret.
4. Grant the identity registry Reader and classic AcrPush or equivalent
   repository writer permissions, and AKS Cluster User on the target cluster.
   In the homeserv namespace, allow get/list/watch/create/patch on deployments
   and services, get/list on pods and create on pods/portforward. The last
   permission lets the workflow test the private service through the API.
5. From a verified administrator context, create the namespace and supply
   `MONGODB_URI` for a reachable MongoDB instance. Keep the file outside Git.
   Back up existing data first. The API initializes categories on startup.

   ```bash
   kubectl config current-context
   kubectl create namespace homeserv
   kubectl -n homeserv create secret generic homeserv-api-env \
     --from-env-file="$HOME/homeserv-aks.env"
   ```

## Release

Set the repository Actions variables `AZURE_CLIENT_ID`, `AZURE_TENANT_ID`,
`AZURE_SUBSCRIPTION_ID`, `AZURE_RESOURCE_GROUP`, `AKS_CLUSTER` and `ACR_NAME`
(registry resource name). Set `AKS_DEPLOY_ENABLED=true` last, then push to
`aks`. Leave it unset for CI only. Pull requests cannot deploy.

The deploy job loads the tested images, signs in via OIDC, pushes both to
ACR, resolves their digests, validates the Kubernetes manifest and waits
for both rollouts. The workflow reuses the Nginx Dockerfile and plain
Kubernetes manifests under `deploy/eks`. No AWS credentials are required.
The AKS configuration starts one replica per component for lab use.

## Verify and recover

Both Services are internal. From your verified AKS context run
`kubectl -n homeserv port-forward svc/homeserv-web 18080:80` and open
http://localhost:18080. In another terminal run `bash deploy/aks/check.sh`.
Check `kubectl -n homeserv get pods` and rollout history if a check fails.
Revert the failed release in Git and deploy again. A rollout undo affects
the pod template only. Check database and Secret changes separately.
