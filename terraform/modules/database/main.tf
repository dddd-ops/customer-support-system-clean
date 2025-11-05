# データベース モジュール
# RDS PostgreSQL の構築

# データベース用サブネットグループ
resource "aws_db_subnet_group" "main" {
  name       = "${var.name_prefix}-db-subnet-group"
  subnet_ids = var.database_subnet_ids

  tags = merge(var.tags, {
    Name = "${var.name_prefix}-db-subnet-group"
  })
}

# データベース用セキュリティグループ
resource "aws_security_group" "database" {
  name_prefix = "${var.name_prefix}-database"
  vpc_id      = var.vpc_id

  ingress {
    from_port       = 5432
    to_port         = 5432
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
    Name = "${var.name_prefix}-database-sg"
  })
}

# データベース用パスワードをSecrets Managerで管理
resource "aws_secretsmanager_secret" "database" {
  name                    = "${var.name_prefix}-database-credentials"
  description             = "Database credentials for ${var.name_prefix}"
  recovery_window_in_days = 7

  tags = merge(var.tags, {
    Name = "${var.name_prefix}-database-secret"
  })
}

resource "aws_secretsmanager_secret_version" "database" {
  secret_id = aws_secretsmanager_secret.database.id
  secret_string = jsonencode({
    username         = var.database_username
    password         = random_password.database_password.result
    engine           = "postgres"
    host             = aws_db_instance.main.endpoint
    port             = aws_db_instance.main.port
    dbname           = var.database_name
    connectionString = "postgresql://${var.database_username}:${random_password.database_password.result}@${aws_db_instance.main.endpoint}:${aws_db_instance.main.port}/${var.database_name}"
  })
}

# データベース用パスワード生成
resource "random_password" "database_password" {
  length  = 32
  special = true
}

# RDS PostgreSQL インスタンス
resource "aws_db_instance" "main" {
  identifier = "${var.name_prefix}-database"

  # エンジン設定
  engine         = "postgres"
  engine_version = var.engine_version
  instance_class = var.instance_class

  # ストレージ設定
  allocated_storage     = var.allocated_storage
  max_allocated_storage = var.max_allocated_storage
  storage_type         = var.storage_type
  storage_encrypted     = var.storage_encrypted

  # データベース設定
  db_name  = var.database_name
  username = var.database_username
  password = random_password.database_password.result

  # ネットワーク設定
  db_subnet_group_name   = aws_db_subnet_group.main.name
  vpc_security_group_ids = [aws_security_group.database.id]
  publicly_accessible    = false

  # バックアップ設定
  backup_retention_period = var.backup_retention_period
  backup_window          = var.backup_window
  maintenance_window     = var.maintenance_window

  # 可用性設定
  multi_az               = var.multi_az
  deletion_protection    = var.deletion_protection
  skip_final_snapshot    = var.skip_final_snapshot
  final_snapshot_identifier = var.skip_final_snapshot ? null : "${var.name_prefix}-final-snapshot-${formatdate("YYYY-MM-DD-hhmm", timestamp())}"

  # 監視設定
  monitoring_interval = var.monitoring_interval
  monitoring_role_arn = var.monitoring_interval > 0 ? aws_iam_role.rds_enhanced_monitoring[0].arn : null

  # パフォーマンス設定
  performance_insights_enabled = var.performance_insights_enabled
  performance_insights_retention_period = var.performance_insights_enabled ? var.performance_insights_retention_period : null

  # ログ設定
  enabled_cloudwatch_logs_exports = var.enabled_cloudwatch_logs_exports

  tags = merge(var.tags, {
    Name = "${var.name_prefix}-database"
  })

  depends_on = [
    aws_cloudwatch_log_group.database
  ]
}

# CloudWatch Log Group
resource "aws_cloudwatch_log_group" "database" {
  name              = "/aws/rds/instance/${var.name_prefix}-database/postgresql"
  retention_in_days = var.log_retention_days

  tags = merge(var.tags, {
    Name = "${var.name_prefix}-database-logs"
  })
}

# RDS Enhanced Monitoring用IAMロール
resource "aws_iam_role" "rds_enhanced_monitoring" {
  count = var.monitoring_interval > 0 ? 1 : 0

  name = "${var.name_prefix}-rds-enhanced-monitoring"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Action = "sts:AssumeRole"
        Effect = "Allow"
        Principal = {
          Service = "monitoring.rds.amazonaws.com"
        }
      }
    ]
  })

  tags = merge(var.tags, {
    Name = "${var.name_prefix}-rds-enhanced-monitoring"
  })
}

resource "aws_iam_role_policy_attachment" "rds_enhanced_monitoring" {
  count = var.monitoring_interval > 0 ? 1 : 0

  role       = aws_iam_role.rds_enhanced_monitoring[0].name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AmazonRDSEnhancedMonitoringRole"
}

# SSM Parameter Store
resource "aws_ssm_parameter" "database_endpoint" {
  name  = "/${var.name_prefix}/database/endpoint"
  type  = "String"
  value = aws_db_instance.main.endpoint

  tags = merge(var.tags, {
    Name = "${var.name_prefix}-database-endpoint"
  })
}

resource "aws_ssm_parameter" "database_port" {
  name  = "/${var.name_prefix}/database/port"
  type  = "String"
  value = aws_db_instance.main.port

  tags = merge(var.tags, {
    Name = "${var.name_prefix}-database-port"
  })
}

resource "aws_ssm_parameter" "database_name" {
  name  = "/${var.name_prefix}/database/name"
  type  = "String"
  value = aws_db_instance.main.db_name

  tags = merge(var.tags, {
    Name = "${var.name_prefix}-database-name"
  })
}

resource "aws_ssm_parameter" "database_secret_arn" {
  name  = "/${var.name_prefix}/database/secret-arn"
  type  = "String"
  value = aws_secretsmanager_secret.database.arn

  tags = merge(var.tags, {
    Name = "${var.name_prefix}-database-secret-arn"
  })
}

