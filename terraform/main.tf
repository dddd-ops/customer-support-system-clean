# Terraform メイン設定
# カスタマーサポートシステム用インフラ

terraform {
  required_version = ">= 1.0"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
    random = {
      source  = "hashicorp/random"
      version = "~> 3.1"
    }
  }
}

# プロバイダー設定
provider "aws" {
  region = var.aws_region
  
  default_tags {
    tags = {
      Project     = "CustomerSupportSystem"
      Environment = var.environment
      ManagedBy   = "Terraform"
    }
  }
}

# データソース
data "aws_availability_zones" "available" {
  state = "available"
}

data "aws_caller_identity" "current" {}

# ローカル値
locals {
  name_prefix = "customer-support-${var.environment}"
  common_tags = {
    Project     = "CustomerSupportSystem"
    Environment = var.environment
    ManagedBy   = "Terraform"
  }
  
  # 環境別設定
  environment_config = {
    development = {
      instance_type        = "t3.micro"
      database_instance    = "db.t3.micro"
      redis_node_type      = "cache.t3.micro"
      multi_az            = false
      backup_retention    = 7
      monitoring_interval = 0
    }
    staging = {
      instance_type        = "t3.small"
      database_instance    = "db.t3.small"
      redis_node_type      = "cache.t3.small"
      multi_az            = true
      backup_retention    = 14
      monitoring_interval = 60
    }
    production = {
      instance_type        = "t3.medium"
      database_instance    = "db.t3.medium"
      redis_node_type      = "cache.t3.small"
      multi_az            = true
      backup_retention    = 30
      monitoring_interval = 60
    }
  }
  
  config = local.environment_config[var.environment]
}

# VPC モジュール
module "vpc" {
  source = "./modules/vpc"
  
  name_prefix        = local.name_prefix
  vpc_cidr          = "10.0.0.0/16"
  availability_zones = data.aws_availability_zones.available.names
  
  public_subnet_cidrs   = ["10.0.1.0/24", "10.0.2.0/24"]
  private_subnet_cidrs  = ["10.0.10.0/24", "10.0.20.0/24"]
  database_subnet_cidrs = ["10.0.100.0/24", "10.0.200.0/24"]
  
  enable_nat_gateway = true
  tags              = local.common_tags
}

# データベース モジュール
module "database" {
  source = "./modules/database"
  
  name_prefix           = local.name_prefix
  vpc_id               = module.vpc.vpc_id
  database_subnet_ids  = module.vpc.database_subnet_ids
  # ECS security groupは後で追加するため、一旦空リストで作成
  allowed_security_groups = []
  
  instance_class = local.config.database_instance
  multi_az       = local.config.multi_az
  backup_retention_period = local.config.backup_retention
  monitoring_interval = local.config.monitoring_interval
  
  tags = local.common_tags
}

# ALB モジュール（ECSより先に定義 - ECSがALBの出力を参照するため）
module "alb" {
  source = "./modules/alb"
  
  name_prefix = local.name_prefix
  vpc_id      = module.vpc.vpc_id
  public_subnet_ids = module.vpc.public_subnet_ids
  
  domain_name = var.domain_name
  certificate_arn = var.certificate_arn
  
  tags = local.common_tags
}

# Redis モジュール
module "redis" {
  source = "./modules/redis"
  
  name_prefix          = local.name_prefix
  vpc_id              = module.vpc.vpc_id
  database_subnet_ids = module.vpc.database_subnet_ids
  # ECS security groupは後で参照されるため、一旦空リストで作成し、ECS作成後に更新が必要
  # または、ECSセキュリティグループを先に作成する必要がある
  allowed_security_groups = []
  
  node_type = local.config.redis_node_type
  num_cache_nodes = local.config.multi_az ? 2 : 1
  
  tags = local.common_tags
}

# ECS モジュール
module "ecs" {
  source = "./modules/ecs"
  
  name_prefix = local.name_prefix
  vpc_id      = module.vpc.vpc_id
  private_subnet_ids = module.vpc.private_subnet_ids
  
  database_secret_arn = module.database.db_secret_arn
  redis_secret_arn   = module.redis.redis_secret_arn
  cognito_secret_arn = module.cognito.cognito_secret_arn
  
  api_target_group_arn = module.alb.api_target_group_arn
  web_target_group_arn = module.alb.web_target_group_arn
  
  tags = local.common_tags
  
  depends_on = [module.alb, module.database, module.redis, module.cognito]
}

# データベースとRedisのセキュリティグループルールを追加（ECS作成後）
resource "aws_security_group_rule" "database_from_ecs" {
  type                     = "ingress"
  from_port                = 5432
  to_port                  = 5432
  protocol                 = "tcp"
  source_security_group_id = module.ecs.ecs_security_group_id
  security_group_id        = module.database.db_security_group_id
  description              = "Allow ECS to access database"
}

resource "aws_security_group_rule" "redis_from_ecs" {
  type                     = "ingress"
  from_port                = 6379
  to_port                  = 6379
  protocol                 = "tcp"
  source_security_group_id = module.ecs.ecs_security_group_id
  security_group_id        = module.redis.redis_security_group_id
  description              = "Allow ECS to access Redis"
}

# Cognito モジュール
module "cognito" {
  source = "./modules/cognito"
  
  name_prefix = local.name_prefix
  domain_name = var.domain_name
  
  tags = local.common_tags
}