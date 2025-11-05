# Cognito モジュール
# 認証・認可の構築

# Cognito ユーザープール
resource "aws_cognito_user_pool" "main" {
  name = "${var.name_prefix}-users"

  # パスワードポリシー
  password_policy {
    minimum_length    = 8
    require_lowercase = true
    require_numbers   = true
    require_symbols   = true
    require_uppercase = true
  }

  # ユーザープール設定
  username_attributes      = ["email"]
  auto_verified_attributes = ["email"]

  # 自己登録設定
  admin_create_user_config {
    allow_admin_create_user_only = false
  }

  # メール設定
  email_configuration {
    email_sending_account = "COGNITO_DEFAULT"
  }

  # スキーマ設定
  schema {
    attribute_data_type = "String"
    name                = "email"
    required            = true
    mutable             = true
  }

  schema {
    attribute_data_type = "String"
    name                = "name"
    required            = true
    mutable             = true
  }

  # タグ
  tags = merge(var.tags, {
    Name = "${var.name_prefix}-user-pool"
  })
}

# Cognito ユーザープールクライアント
resource "aws_cognito_user_pool_client" "main" {
  name         = "${var.name_prefix}-client"
  user_pool_id = aws_cognito_user_pool.main.id

  # 認証フロー設定
  explicit_auth_flows = [
    "ALLOW_USER_SRP_AUTH",
    "ALLOW_REFRESH_TOKEN_AUTH",
    "ALLOW_USER_PASSWORD_AUTH"
  ]

  # トークン設定
  token_validity_units {
    access_token  = "minutes"
    id_token      = "minutes"
    refresh_token = "days"
  }

  access_token_validity  = 15
  id_token_validity     = 15
  refresh_token_validity = 7

  # 認証設定
  prevent_user_existence_errors = "ENABLED"
  enable_token_revocation       = true

  # コールバックURL設定
  callback_urls = var.domain_name != "" ? [
    "https://${var.domain_name}",
    "https://${var.domain_name}/auth/callback"
  ] : [
    "http://localhost:3000",
    "http://localhost:3000/auth/callback"
  ]

  logout_urls = var.domain_name != "" ? [
    "https://${var.domain_name}",
    "https://${var.domain_name}/auth/logout"
  ] : [
    "http://localhost:3000",
    "http://localhost:3000/auth/logout"
  ]

  # 認証設定
  supported_identity_providers = ["COGNITO"]
}

# Cognito ユーザープールドメイン
resource "aws_cognito_user_pool_domain" "main" {
  domain       = "${var.name_prefix}-${random_string.domain_suffix.result}"
  user_pool_id = aws_cognito_user_pool.main.id
}

# ドメイン用ランダム文字列
resource "random_string" "domain_suffix" {
  length  = 8
  special = false
  upper   = false
}

# Cognito ユーザープールグループ
resource "aws_cognito_user_pool_group" "admin" {
  name         = "admin"
  user_pool_id  = aws_cognito_user_pool.main.id
  description   = "Administrator group"
  precedence    = 1
  role_arn      = aws_iam_role.admin_role.arn
}

resource "aws_cognito_user_pool_group" "support" {
  name         = "support"
  user_pool_id = aws_cognito_user_pool.main.id
  description  = "Support agent group"
  precedence   = 2
  role_arn     = aws_iam_role.support_role.arn
}

resource "aws_cognito_user_pool_group" "customer" {
  name         = "customer"
  user_pool_id = aws_cognito_user_pool.main.id
  description  = "Customer group"
  precedence   = 3
  role_arn     = aws_iam_role.customer_role.arn
}

# IAM ロール
resource "aws_iam_role" "admin_role" {
  name = "${var.name_prefix}-admin-role"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Action = "sts:AssumeRoleWithWebIdentity"
        Effect = "Allow"
        Principal = {
          Federated = "cognito-identity.amazonaws.com"
        }
        Condition = {
          StringEquals = {
            "cognito-identity.amazonaws.com:aud" = aws_cognito_identity_pool.main.id
          }
          "ForAnyValue:StringLike" = {
            "cognito-identity.amazonaws.com:amr" = "authenticated"
          }
        }
      }
    ]
  })

  tags = merge(var.tags, {
    Name = "${var.name_prefix}-admin-role"
  })
}

resource "aws_iam_role" "support_role" {
  name = "${var.name_prefix}-support-role"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Action = "sts:AssumeRoleWithWebIdentity"
        Effect = "Allow"
        Principal = {
          Federated = "cognito-identity.amazonaws.com"
        }
        Condition = {
          StringEquals = {
            "cognito-identity.amazonaws.com:aud" = aws_cognito_identity_pool.main.id
          }
          "ForAnyValue:StringLike" = {
            "cognito-identity.amazonaws.com:amr" = "authenticated"
          }
        }
      }
    ]
  })

  tags = merge(var.tags, {
    Name = "${var.name_prefix}-support-role"
  })
}

resource "aws_iam_role" "customer_role" {
  name = "${var.name_prefix}-customer-role"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Action = "sts:AssumeRoleWithWebIdentity"
        Effect = "Allow"
        Principal = {
          Federated = "cognito-identity.amazonaws.com"
        }
        Condition = {
          StringEquals = {
            "cognito-identity.amazonaws.com:aud" = aws_cognito_identity_pool.main.id
          }
          "ForAnyValue:StringLike" = {
            "cognito-identity.amazonaws.com:amr" = "authenticated"
          }
        }
      }
    ]
  })

  tags = merge(var.tags, {
    Name = "${var.name_prefix}-customer-role"
  })
}

# Cognito アイデンティティプール
resource "aws_cognito_identity_pool" "main" {
  identity_pool_name = "${var.name_prefix}-identity-pool"
  allow_unauthenticated_identities = false

  cognito_identity_providers {
    client_id               = aws_cognito_user_pool_client.main.id
    provider_name           = aws_cognito_user_pool.main.endpoint
    server_side_token_check = true
  }

  tags = merge(var.tags, {
    Name = "${var.name_prefix}-identity-pool"
  })
}

# Cognito アイデンティティプールロール添付
resource "aws_cognito_identity_pool_roles_attachment" "main" {
  identity_pool_id = aws_cognito_identity_pool.main.id

  roles = {
    authenticated = aws_iam_role.authenticated_role.arn
  }
}

# 認証済みユーザー用IAMロール
resource "aws_iam_role" "authenticated_role" {
  name = "${var.name_prefix}-authenticated-role"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Action = "sts:AssumeRoleWithWebIdentity"
        Effect = "Allow"
        Principal = {
          Federated = "cognito-identity.amazonaws.com"
        }
        Condition = {
          StringEquals = {
            "cognito-identity.amazonaws.com:aud" = aws_cognito_identity_pool.main.id
          }
          "ForAnyValue:StringLike" = {
            "cognito-identity.amazonaws.com:amr" = "authenticated"
          }
        }
      }
    ]
  })

  tags = merge(var.tags, {
    Name = "${var.name_prefix}-authenticated-role"
  })
}

# Cognito用Secrets Manager
resource "aws_secretsmanager_secret" "cognito" {
  name                    = "${var.name_prefix}-cognito-credentials"
  description             = "Cognito credentials for ${var.name_prefix}"
  recovery_window_in_days = 7

  tags = merge(var.tags, {
    Name = "${var.name_prefix}-cognito-secret"
  })
}

resource "aws_secretsmanager_secret_version" "cognito" {
  secret_id = aws_secretsmanager_secret.cognito.id
  secret_string = jsonencode({
    userPoolId     = aws_cognito_user_pool.main.id
    clientId       = aws_cognito_user_pool_client.main.id
    clientSecret   = aws_cognito_user_pool_client.main.client_secret
    userPoolDomain = aws_cognito_user_pool_domain.main.domain
    identityPoolId = aws_cognito_identity_pool.main.id
    awsRegion      = data.aws_region.current.name
  })
}

# データソース
data "aws_region" "current" {}