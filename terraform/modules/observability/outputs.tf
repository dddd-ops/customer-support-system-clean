output "api_log_group_name" {
  description = "API CloudWatch log group name"
  value       = aws_cloudwatch_log_group.api.name
}

output "web_log_group_name" {
  description = "Web CloudWatch log group name"
  value       = aws_cloudwatch_log_group.web.name
}

output "ecs_api_cpu_alarm_arn" {
  description = "ARN of ECS API CPU high alarm (if created)"
  value       = try(aws_cloudwatch_metric_alarm.ecs_api_cpu_high[0].arn, null)
}

output "ecs_web_cpu_alarm_arn" {
  description = "ARN of ECS Web CPU high alarm (if created)"
  value       = try(aws_cloudwatch_metric_alarm.ecs_web_cpu_high[0].arn, null)
}

output "alb_5xx_alarm_arn" {
  description = "ARN of ALB 5xx high alarm (if created)"
  value       = try(aws_cloudwatch_metric_alarm.alb_5xx_high[0].arn, null)
}

output "alb_logs_bucket_id" {
  description = "S3 bucket id for ALB access logs (if created)"
  value       = try(aws_s3_bucket.alb_logs[0].id, null)
}

output "api_error_metric_alarm_arn" {
  description = "ARN of API error count alarm (if created)"
  value       = try(aws_cloudwatch_metric_alarm.api_error_rate_high[0].arn, null)
}

output "api_slow_req_metric_alarm_arn" {
  description = "ARN of API slow request count alarm (if created)"
  value       = try(aws_cloudwatch_metric_alarm.api_slow_req_high[0].arn, null)
}

output "dashboard_url" {
  description = "URL of the CloudWatch Dashboard (if created)"
  value       = try("https://${data.aws_region.current.name}.console.aws.amazon.com/cloudwatch/home?region=${data.aws_region.current.name}#dashboards:name=${aws_cloudwatch_dashboard.main[0].dashboard_name}", null)
}

output "dashboard_name" {
  description = "Name of the CloudWatch Dashboard (if created)"
  value       = try(aws_cloudwatch_dashboard.main[0].dashboard_name, null)
}

output "xray_sampling_rule_name" {
  description = "Name of X-Ray sampling rule (if created)"
  value       = try(aws_xray_sampling_rule.default[0].rule_name, null)
}

output "xray_write_policy_arn" {
  description = "ARN of IAM policy for X-Ray write access (attach to ECS task role)"
  value       = try(aws_iam_policy.xray_write[0].arn, null)
}

output "sns_topic_arn" {
  description = "ARN of SNS topic for alarm notifications (if created)"
  value       = try(aws_sns_topic.alarms[0].arn, null)
}


