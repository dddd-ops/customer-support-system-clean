# Cognito モジュール出力値

output "user_pool_id" {
  description = "Cognito User Pool ID"
  value       = aws_cognito_user_pool.main.id
}

output "user_pool_arn" {
  description = "Cognito User Pool ARN"
  value       = aws_cognito_user_pool.main.arn
}

output "user_pool_client_id" {
  description = "Cognito User Pool Client ID"
  value       = aws_cognito_user_pool_client.main.id
}

output "user_pool_client_secret" {
  description = "Cognito User Pool Client Secret"
  value       = aws_cognito_user_pool_client.main.client_secret
  sensitive   = true
}

output "user_pool_domain" {
  description = "Cognito User Pool Domain"
  value       = aws_cognito_user_pool_domain.main.domain
}

output "user_pool_endpoint" {
  description = "Cognito User Pool Endpoint"
  value       = aws_cognito_user_pool.main.endpoint
}

output "identity_pool_id" {
  description = "Cognito Identity Pool ID"
  value       = aws_cognito_identity_pool.main.id
}

output "identity_pool_arn" {
  description = "Cognito Identity Pool ARN"
  value       = aws_cognito_identity_pool.main.arn
}

output "admin_role_arn" {
  description = "Admin role ARN"
  value       = aws_iam_role.admin_role.arn
}

output "support_role_arn" {
  description = "Support role ARN"
  value       = aws_iam_role.support_role.arn
}

output "customer_role_arn" {
  description = "Customer role ARN"
  value       = aws_iam_role.customer_role.arn
}

output "authenticated_role_arn" {
  description = "Authenticated role ARN"
  value       = aws_iam_role.authenticated_role.arn
}

output "cognito_secret_arn" {
  description = "Cognito secret ARN"
  value       = aws_secretsmanager_secret.cognito.arn
  sensitive   = true
}

output "cognito_secret_name" {
  description = "Cognito secret name"
  value       = aws_secretsmanager_secret.cognito.name
}