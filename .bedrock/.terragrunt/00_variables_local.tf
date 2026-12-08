################################
# LOCAL VARIABLES 
################################
locals {
  shortname                  = "futures-marketplace"
  log_group_name             = "bedrock-${local.shortname}-${substr(var.account_shortname, 8, 3)}"
  cloudwatch_event_retention = 90
  ecs_task_worker_qty        = 1

  alb_sg_marketplace_use1 = ["outb-all", "webu-all", "webs-all"]
  alb_sg_indexer_use1     = ["outb-all", "webu-all", "webs-all", "weba-all"]
  # alb_sg_notifications_use1 removed - using dedicated security groups now
  titanio_net_ecr  = "343351459450.dkr.ecr.us-east-1.amazonaws.com"
  titanio_role_arn = "arn:aws:iam::${var.account_number}:role/system/bedrock-foundation-role"
  s3_cf_website    = "futures"
  s3_cf_origin     = "s3futures"

  ################################
  # GITHUB ACTIONS CI/CD
  ################################
  # Name-only form (older repos). Transferred repos default to immutable
  # subjects (`org@id/repo@id`) — see github_org_repo_oidc. Trust both so
  # toggling GitHub's "use_immutable_subject" does not break
  # AssumeRoleWithWebIdentity.
  github_org_repo = "hashpower-io/futures-marketplace"

  # From GET /repos/hashpower-io/futures-marketplace/actions/oidc/customization/sub
  #   use_immutable_subject=true
  #   sub_claim_prefix=repo:hashpower-io@360758335/futures-marketplace@1133106861
  github_org_repo_oidc = "hashpower-io@360758335/futures-marketplace@1133106861"

  github_org_repo_trust = [
    local.github_org_repo_oidc,
    local.github_org_repo,
  ]

  # Auto-derive branch filter based on environment lifecycle
  # DEV uses a list to allow both dev and cicd/* branches; STG/PRD use single-item lists
  github_branch_filter = var.account_lifecycle == "dev" ? [
    "ref:refs/heads/dev",
    "ref:refs/heads/cicd/*"
    ] : (
    var.account_lifecycle == "stg" ? ["ref:refs/heads/stg"] : ["ref:refs/heads/main"]
  )

  ################################
  # DOMAIN CONSTRUCTION (from Route53 data lookups)
  ################################
  # Public zone apex (same hostname as the marketplace URL, e.g. https://dev.hashpower.exchange — not futures.dev…)
  domain_zone_name = local.hp_dns["exc"].name

  notifications_url = var.notifications_service.create ? "https://${var.notifications_service["alb_name"]}${local.domain_zone_name}/notifications" : ""

}