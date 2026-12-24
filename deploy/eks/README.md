# HomeServ on Amazon EKS

Push to `eks` or open a pull request targeting it to run the HomeServ EKS workflow.
CI uses a disposable MongoDB database. Pull requests run CI only. For pushes to
`eks`, repository Actions variables enable each subsequent job.

| Variables configured | Result |
| --- | --- |
| None | Tests and container builds only |
| `ECR_ROLE_ARN` | Also publish both images to ECR and verify the digests |
| `ECR_ROLE_ARN`, `EKS_CLUSTER`, `EKS_ROLE_ARN` | Also apply the manifests and wait for both rollouts |

The workflow creates no cluster, database, ingress or load balancer. Publishing
uses unique release tags and leaves the ECS `latest` tags alone. Check the
publish job summary for both digests. Registry storage can incur charges.

## Publish to ECR in ap-southeast-2

1. Use the private `homeserv-api` and `homeserv-web` repositories.
2. Configure the GitHub IAM OIDC provider `token.actions.githubusercontent.com`.
   For each role, allow `sts:AssumeRoleWithWebIdentity` only for audience
   `sts.amazonaws.com` and subject
   `repo:Narasimha8780@112858631/homeserv@1399451797:ref:refs/heads/eks`.
   Protect the branch and review workflow changes.
3. Grant the publisher `ecr:GetAuthorizationToken` on * and the following
   permissions on both repositories in the selected account and region only.

   - `ecr:BatchCheckLayerAvailability`, `ecr:InitiateLayerUpload`, `ecr:DescribeImages`
   - `ecr:UploadLayerPart`, `ecr:CompleteLayerUpload`, `ecr:PutImage`, `ecr:BatchGetImage`

4. Set the repository variable `ECR_ROLE_ARN` to the publisher role ARN before
   pushing to `eks`. No static AWS keys are needed.

## Optional EKS setup in ap-southeast-2

1. Choose an EKS cluster with Linux amd64 nodes and enough capacity for two
   replicas per service plus rolling updates. The runner needs network access
   to the Kubernetes API. For a private endpoint use a trusted runner in the VPC
   for the deploy job. Keep the CI job on GitHub-hosted runners.
2. Verify the node role can pull from the private ECR repositories
   `homeserv-api` and `homeserv-web`. Apply a retention policy that keeps
   deployed versions available for rollback.
3. Create an EKS deployment role with the same OIDC trust conditions as above.
   Grant it `eks:DescribeCluster` on the selected cluster. Use its ARN as
   `ROLE_ARN` in the commands below.

4. As cluster administrator, select and verify the target context. Create
   an EKS standard access entry for the IAM role with group `homeserv-deployers`
   on a cluster with API access entries enabled. Prepare a private env file
   outside the repository containing `MONGODB_URI` for a reachable MongoDB
   instance, `CORS_ORIGIN` for the web origin and any required WhatsApp or Google
   settings. The API initializes categories on startup. Back up existing data first.

   ```bash
   aws eks update-kubeconfig --region ap-southeast-2 --name "$CLUSTER"
   kubectl config current-context
   aws eks create-access-entry --region ap-southeast-2 --cluster-name "$CLUSTER" \
     --principal-arn "$ROLE_ARN" --kubernetes-groups homeserv-deployers
   kubectl create namespace homeserv
   kubectl -n homeserv create role deployer --verb=get,list,watch,create,patch \
     --resource=deployments.apps,services
   kubectl -n homeserv create rolebinding deployer --role=deployer --group=homeserv-deployers
   kubectl -n homeserv create secret generic homeserv-api-env --from-env-file="$HOME/homeserv-api.env"
   ```

5. Set repository Actions variables `EKS_CLUSTER` and `EKS_ROLE_ARN` to the
   cluster name and IAM role ARN. Push to `eks`. GitHub publishes the tested
   images to ECR with a unique commit/run/attempt tag and waits for both rollouts.

## Verify and recover

Both Services are internal. Run `kubectl -n homeserv port-forward svc/homeserv-web 8080:80`
and open http://localhost:8080 and http://localhost:8080/api/health.
For public access, route HTTPS to the web Service on port 80. Nginx forwards
/api/ to the API Service. The separate admin console stays outside this workflow.

If a rollout fails, inspect `kubectl -n homeserv get pods` and deployment events.
Check `kubectl -n homeserv rollout history deployment/homeserv-api` and the web
history. Undo only the deployments that changed using
`kubectl -n homeserv rollout undo deployment/<name> --to-revision=<known-good-revision>`.
Revert the failing change on the branch before deploying again.
