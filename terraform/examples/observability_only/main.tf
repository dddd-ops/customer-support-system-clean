terraform {
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = ">= 5.0"
    }
  }
}

provider "aws" {
  region = var.aws_region
}

module "observability" {
  source = "../../modules/observability"

  environment               = var.environment
  api_log_group_name        = "/ecs/${var.project_name}/api"
  web_log_group_name        = "/ecs/${var.project_name}/web"
  log_retention_days        = 14

  # アラームを試す場合はtrueに（作成しても料金は通常発生しませんが、通知先を作ると費用がかかる場合があります）
  create_alarms             = false
  ecs_cluster_name          = var.ecs_cluster_name
  ecs_api_service_name      = var.ecs_api_service_name
  ecs_web_service_name      = var.ecs_web_service_name
  ecs_cpu_high_threshold    = 80

  # ALB 5xx アラームを使う場合、ALBのフルネーム（app/xxx/yyy）を設定
  alb_load_balancer_full_name = ""
  alb_5xx_threshold           = 50

  # ALBアクセスログをS3に出す場合（ALB側での設定連携は別途）
  enable_alb_access_logs    = false
  alb_logs_bucket_name      = null
  alb_logs_retention_days   = 30
}






