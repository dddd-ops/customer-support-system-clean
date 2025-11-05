# Redis モジュール
# ElastiCache Redis の構築

# Redis用サブネットグループ
resource "aws_elasticache_subnet_group" "main" {
  name       = "${var.name_prefix}-redis-subnet-group"
  subnet_ids = var.database_subnet_ids

  tags = merge(var.tags, {
    Name = "${var.name_prefix}-redis-subnet-group"
  })
}

# Redis用セキュリティグループ
resource "aws_security_group" "redis" {
  name_prefix = "${var.name_prefix}-redis"
  vpc_id      = var.vpc_id

  ingress {
    from_port       = 6379
    to_port         = 6379
    protocol        = "tcp"
    security_groups = var.allowed_security_groups
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = merge(var.tags, {
    Name = "${var.name_prefix}-redis-sg"
  })
}

# Redis用パスワードをSecrets Managerで管理
resource "aws_secretsmanager_secret" "redis" {
  name                    = "${var.name_prefix}-redis-credentials"
  description             = "Redis credentials for ${var.name_prefix}"
  recovery_window_in_days = 7

  tags = merge(var.tags, {
    Name = "${var.name_prefix}-redis-secret"
  })
}

resource "aws_secretsmanager_secret_version" "redis" {
  secret_id = aws_secretsmanager_secret.redis.id
  secret_string = jsonencode({
    password         = random_password.redis_password.result
    host             = aws_elasticache_replication_group.main.primary_endpoint_address
    port             = aws_elasticache_replication_group.main.port
    connectionString = "redis://:${random_password.redis_password.result}@${aws_elasticache_replication_group.main.primary_endpoint_address}:${aws_elasticache_replication_group.main.port}"
  })
}

# Redis用パスワード生成
resource "random_password" "redis_password" {
  length  = 32
  special = true
}

# ElastiCache Redis レプリケーショングループ
resource "aws_elasticache_replication_group" "main" {
  replication_group_id       = "${var.name_prefix}-redis"
  description                = "Redis cluster for ${var.name_prefix}"

  # エンジン設定
  engine               = "redis"
  engine_version       = var.engine_version
  node_type            = var.node_type
  port                 = 6379

  # クラスター設定
  num_cache_clusters   = var.num_cache_nodes
  parameter_group_name = aws_elasticache_parameter_group.main.name

  # ネットワーク設定
  subnet_group_name  = aws_elasticache_subnet_group.main.name
  security_group_ids = [aws_security_group.redis.id]

  # 認証設定
  auth_token = random_password.redis_password.result
  transit_encryption_enabled = true
  at_rest_encryption_enabled = true

  # バックアップ設定
  snapshot_retention_limit = var.snapshot_retention_limit
  snapshot_window         = var.snapshot_window
  maintenance_window      = var.maintenance_window

  # ログ設定
  log_delivery_configuration {
    destination      = aws_cloudwatch_log_group.redis.name
    destination_type = "cloudwatch-logs"
    log_format       = "text"
    log_type         = "slow-log"
  }

  tags = merge(var.tags, {
    Name = "${var.name_prefix}-redis"
  })

  depends_on = [
    aws_cloudwatch_log_group.redis
  ]
}

# Redis パラメータグループ
resource "aws_elasticache_parameter_group" "main" {
  family = "redis7.x"
  name   = "${var.name_prefix}-redis-params"

  parameter {
    name  = "maxmemory-policy"
    value = var.maxmemory_policy
  }

  tags = merge(var.tags, {
    Name = "${var.name_prefix}-redis-params"
  })
}

# CloudWatch Log Group
resource "aws_cloudwatch_log_group" "redis" {
  name              = "/aws/elasticache/redis/${var.name_prefix}"
  retention_in_days = var.log_retention_days

  tags = merge(var.tags, {
    Name = "${var.name_prefix}-redis-logs"
  })
}

# SSM Parameter Store
resource "aws_ssm_parameter" "redis_endpoint" {
  name  = "/${var.name_prefix}/redis/endpoint"
  type  = "String"
  value = aws_elasticache_replication_group.main.primary_endpoint_address

  tags = merge(var.tags, {
    Name = "${var.name_prefix}-redis-endpoint"
  })
}

resource "aws_ssm_parameter" "redis_port" {
  name  = "/${var.name_prefix}/redis/port"
  type  = "String"
  value = aws_elasticache_replication_group.main.port

  tags = merge(var.tags, {
    Name = "${var.name_prefix}-redis-port"
  })
}

resource "aws_ssm_parameter" "redis_secret_arn" {
  name  = "/${var.name_prefix}/redis/secret-arn"
  type  = "String"
  value = aws_secretsmanager_secret.redis.arn

  tags = merge(var.tags, {
    Name = "${var.name_prefix}-redis-secret-arn"
  })
}

