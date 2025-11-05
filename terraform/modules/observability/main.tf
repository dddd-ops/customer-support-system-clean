terraform {
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = ">= 5.0"
    }
  }
}

############################
# CloudWatch Log Groups
############################

resource "aws_cloudwatch_log_group" "api" {
  name              = var.api_log_group_name
  retention_in_days = var.log_retention_days
  tags = {
    Environment = var.environment
    Service     = "api"
    ManagedBy   = "terraform"
  }
}

resource "aws_cloudwatch_log_group" "web" {
  name              = var.web_log_group_name
  retention_in_days = var.log_retention_days
  tags = {
    Environment = var.environment
    Service     = "web"
    ManagedBy   = "terraform"
  }
}

############################
# Log Metric Filters (optional)
############################

locals {
  enable_alarms = var.create_alarms == true
  enable_lmfs   = var.enable_log_metric_filters == true
  enable_sns    = var.enable_sns_notifications == true && var.sns_topic_name != null
  # Create alarms without SNS if alarms enabled but SNS disabled
  # Create alarms with SNS if both enabled
  # This avoids duplicate alarms
  alarms_without_sns = local.enable_alarms && !local.enable_sns
  alarms_with_sns    = local.enable_alarms && local.enable_sns
}

# API: error level count
resource "aws_cloudwatch_log_metric_filter" "api_error_count" {
  count          = local.enable_lmfs ? 1 : 0
  name           = "${var.environment}-api-error-count"
  log_group_name = aws_cloudwatch_log_group.api.name
  # JSON log example supports pattern on fields (level == "error")
  pattern        = "{ $.level = \"${var.error_level_name}\" }"

  metric_transformation {
    name      = "ApiErrorCount"
    namespace = var.log_metric_namespace
    value     = "1"
    dimensions = {
      LogGroup = aws_cloudwatch_log_group.api.name
    }
  }
}

# WEB: error level count
resource "aws_cloudwatch_log_metric_filter" "web_error_count" {
  count          = local.enable_lmfs ? 1 : 0
  name           = "${var.environment}-web-error-count"
  log_group_name = aws_cloudwatch_log_group.web.name
  pattern        = "{ $.level = \"${var.error_level_name}\" }"

  metric_transformation {
    name      = "WebErrorCount"
    namespace = var.log_metric_namespace
    value     = "1"
    dimensions = {
      LogGroup = aws_cloudwatch_log_group.web.name
    }
  }
}

# API: slow request count from duration_ms >= threshold
resource "aws_cloudwatch_log_metric_filter" "api_slow_req" {
  count          = local.enable_lmfs ? 1 : 0
  name           = "${var.environment}-api-slow-requests"
  log_group_name = aws_cloudwatch_log_group.api.name
  # Numeric comparison is supported for JSON fields
  pattern        = "{ $.duration_ms >= ${var.slow_request_threshold_ms} }"

  metric_transformation {
    name      = "ApiSlowRequestCount"
    namespace = var.log_metric_namespace
    value     = "1"
    dimensions = {
      LogGroup = aws_cloudwatch_log_group.api.name
    }
  }
}

############################
# Example Alarms (optional)
############################

resource "aws_cloudwatch_metric_alarm" "ecs_api_cpu_high" {
  count               = local.alarms_without_sns ? 1 : 0
  alarm_name          = "${var.environment}-ecs-api-cpu-high"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 3
  metric_name         = "CPUUtilization"
  namespace           = "AWS/ECS"
  period              = 60
  statistic           = "Average"
  threshold           = var.ecs_cpu_high_threshold
  alarm_description   = "ECS API service CPU > ${var.ecs_cpu_high_threshold}%"

  dimensions = {
    ClusterName = var.ecs_cluster_name
    ServiceName = var.ecs_api_service_name
  }
}

resource "aws_cloudwatch_metric_alarm" "ecs_web_cpu_high" {
  count               = local.alarms_without_sns ? 1 : 0
  alarm_name          = "${var.environment}-ecs-web-cpu-high"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 3
  metric_name         = "CPUUtilization"
  namespace           = "AWS/ECS"
  period              = 60
  statistic           = "Average"
  threshold           = var.ecs_cpu_high_threshold
  alarm_description   = "ECS Web service CPU > ${var.ecs_cpu_high_threshold}%"

  dimensions = {
    ClusterName = var.ecs_cluster_name
    ServiceName = var.ecs_web_service_name
  }
}

resource "aws_cloudwatch_metric_alarm" "alb_5xx_high" {
  count               = local.alarms_without_sns && local.has_alb ? 1 : 0
  alarm_name          = "${var.environment}-alb-5xx-high"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 1
  metric_name         = "HTTPCode_Target_5XX_Count"
  namespace           = "AWS/ApplicationELB"
  period              = 300
  statistic           = "Sum"
  threshold           = var.alb_5xx_threshold
  alarm_description   = "ALB target 5xx count > ${var.alb_5xx_threshold} over 5m"

  dimensions = {
    LoadBalancer = var.alb_load_balancer_full_name
  }
}

# Alarms based on log-derived metrics (optional)
resource "aws_cloudwatch_metric_alarm" "api_error_rate_high" {
  count               = local.alarms_without_sns && local.enable_lmfs ? 1 : 0
  alarm_name          = "${var.environment}-api-error-count-high"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 1
  metric_name         = aws_cloudwatch_log_metric_filter.api_error_count[0].metric_transformation[0].name
  namespace           = var.log_metric_namespace
  period              = 300
  statistic           = "Sum"
  threshold           = var.error_per5min_threshold
  alarm_description   = "API error logs exceed threshold in 5 minutes"

  dimensions = {
    LogGroup = aws_cloudwatch_log_group.api.name
  }
}

resource "aws_cloudwatch_metric_alarm" "api_slow_req_high" {
  count               = local.alarms_without_sns && local.enable_lmfs ? 1 : 0
  alarm_name          = "${var.environment}-api-slow-requests-high"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 1
  metric_name         = aws_cloudwatch_log_metric_filter.api_slow_req[0].metric_transformation[0].name
  namespace           = var.log_metric_namespace
  period              = 300
  statistic           = "Sum"
  threshold           = var.slow_req_per5min_threshold
  alarm_description   = "API slow requests exceed threshold in 5 minutes"

  dimensions = {
    LogGroup = aws_cloudwatch_log_group.api.name
  }
}

############################
# Optional: S3 bucket for ALB access logs (wire to ALB separately)
############################

resource "aws_s3_bucket" "alb_logs" {
  count         = var.enable_alb_access_logs ? 1 : 0
  bucket        = var.alb_logs_bucket_name
  force_destroy = true

  tags = {
    Environment = var.environment
    ManagedBy   = "terraform"
  }
}

resource "aws_s3_bucket_lifecycle_configuration" "alb_logs" {
  count  = var.enable_alb_access_logs ? 1 : 0
  bucket = aws_s3_bucket.alb_logs[0].id

  rule {
    id     = "expire-logs"
    status = "Enabled"

    expiration {
      days = var.alb_logs_retention_days
    }
  }
}

############################
# CloudWatch Dashboards (optional)
############################

data "aws_region" "current" {}

locals {
  enable_dashboards = var.enable_dashboards == true
  has_alb          = var.alb_load_balancer_full_name != null && var.alb_load_balancer_full_name != ""
  
  # Base widgets for ECS and ALB
  base_widgets = concat(
    # Row 1: ECS Metrics
    [{
      type   = "metric"
      x      = 0
      y      = 0
      width  = 12
      height = 6
      properties = {
        metrics = [
          ["AWS/ECS", "CPUUtilization", { "stat" = "Average", "label" = "API CPU" }, { "ServiceName" = var.ecs_api_service_name, "ClusterName" = var.ecs_cluster_name }],
          [".", "MemoryUtilization", { "stat" = "Average", "label" = "API Memory" }, { "ServiceName" = var.ecs_api_service_name, "ClusterName" = var.ecs_cluster_name }],
          [".", "CPUUtilization", { "stat" = "Average", "label" = "Web CPU" }, { "ServiceName" = var.ecs_web_service_name, "ClusterName" = var.ecs_cluster_name }],
          [".", "MemoryUtilization", { "stat" = "Average", "label" = "Web Memory" }, { "ServiceName" = var.ecs_web_service_name, "ClusterName" = var.ecs_cluster_name }]
        ]
        view    = "timeSeries"
        stacked = false
        region  = data.aws_region.current.name
        title   = "ECS Resource Utilization"
        period  = 300
      }
    }],
    # Row 2: ALB Metrics (if ALB is configured)
    local.has_alb ? [{
      type   = "metric"
      x      = 0
      y      = 6
      width  = 12
      height = 6
      properties = {
        metrics = [
          ["AWS/ApplicationELB", "RequestCount", { "stat" = "Sum", "label" = "Requests" }, { "LoadBalancer" = var.alb_load_balancer_full_name }],
          [".", "HTTPCode_Target_4XX_Count", { "stat" = "Sum", "label" = "4xx Errors" }, { "LoadBalancer" = var.alb_load_balancer_full_name }],
          [".", "HTTPCode_Target_5XX_Count", { "stat" = "Sum", "label" = "5xx Errors" }, { "LoadBalancer" = var.alb_load_balancer_full_name }],
          [".", "TargetResponseTime", { "stat" = "Average", "label" = "Response Time" }, { "LoadBalancer" = var.alb_load_balancer_full_name }]
        ]
        view    = "timeSeries"
        stacked = false
        region  = data.aws_region.current.name
        title   = "ALB Request Metrics"
        period  = 300
      }
    }] : []
  )
  
  # Log-derived metrics widget (if log metric filters are enabled)
  log_metrics_widget = local.enable_lmfs ? [{
    type   = "metric"
    x      = 0
    y      = 12
    width  = 12
    height = 6
    properties = {
      metrics = [
        [var.log_metric_namespace, "ApiErrorCount", { "stat" = "Sum", "label" = "API Errors" }, { "LogGroup" = aws_cloudwatch_log_group.api.name }],
        [".", "ApiSlowRequestCount", { "stat" = "Sum", "label" = "API Slow Requests" }, { "LogGroup" = aws_cloudwatch_log_group.api.name }],
        [".", "WebErrorCount", { "stat" = "Sum", "label" = "Web Errors" }, { "LogGroup" = aws_cloudwatch_log_group.web.name }]
      ]
      view    = "timeSeries"
      stacked = false
      region  = data.aws_region.current.name
      title   = "Application Log Metrics"
      period  = 300
    }
  }] : []
  
  # Combined dashboard widgets
  dashboard_widgets = concat(local.base_widgets, local.log_metrics_widget)
}

resource "aws_cloudwatch_dashboard" "main" {
  count          = local.enable_dashboards ? 1 : 0
  dashboard_name = "${var.dashboard_name_prefix}-${var.environment}"

  dashboard_body = jsonencode({
    widgets = local.dashboard_widgets
  })
}

############################
# X-Ray Tracing Setup (optional)
############################

locals {
  enable_xray = var.enable_xray == true
}

# X-Ray Sampling Rule: Default rule for all services
resource "aws_xray_sampling_rule" "default" {
  count         = local.enable_xray ? 1 : 0
  rule_name     = "${var.environment}-xray-default-rule"
  priority      = 10000
  version       = 1
  fixed_rate    = var.xray_sampling_rate
  reservoir_size = 1
  service_name  = "*"
  service_type  = "*"
  host          = "*"
  http_method   = "*"
  url_path      = "*"
  resource_arn  = "*"
}

# IAM Policy Document for X-Ray write access
data "aws_iam_policy_document" "xray_write" {
  count = local.enable_xray ? 1 : 0
  statement {
    effect = "Allow"
    actions = [
      "xray:PutTraceSegments",
      "xray:PutTelemetryRecords",
      "xray:GetSamplingRules",
      "xray:GetSamplingTargets"
    ]
    resources = ["*"]
  }
}

# IAM Policy for X-Ray (to be attached to ECS task role)
resource "aws_iam_policy" "xray_write" {
  count       = local.enable_xray ? 1 : 0
  name        = "${var.environment}-xray-write-policy"
  description = "Policy for ECS tasks to write X-Ray traces"
  policy      = data.aws_iam_policy_document.xray_write[0].json
  tags = {
    Environment = var.environment
    ManagedBy   = "terraform"
  }
}

############################
# SNS Notifications for Alarms (optional)
############################

# SNS Topic for alarm notifications
resource "aws_sns_topic" "alarms" {
  count            = local.enable_sns ? 1 : 0
  name             = var.sns_topic_name
  display_name     = "${var.environment} Alarm Notifications"
  kms_master_key_id = "alias/aws/sns" # Use AWS managed key
  tags = {
    Environment = var.environment
    ManagedBy   = "terraform"
  }
}

# Email subscriptions
resource "aws_sns_topic_subscription" "email" {
  count     = local.enable_sns ? length(var.sns_subscription_emails) : 0
  topic_arn = aws_sns_topic.alarms[0].arn
  protocol  = "email"
  endpoint  = var.sns_subscription_emails[count.index]
}

# SMS subscriptions
resource "aws_sns_topic_subscription" "sms" {
  count     = local.enable_sns ? length(var.sns_subscription_phone_numbers) : 0
  topic_arn = aws_sns_topic.alarms[0].arn
  protocol  = "sms"
  endpoint  = var.sns_subscription_phone_numbers[count.index]
}

# Alarms with SNS notifications (replaces above alarms when SNS is enabled)
resource "aws_cloudwatch_metric_alarm" "ecs_api_cpu_high_with_sns" {
  count               = local.alarms_with_sns ? 1 : 0
  alarm_name          = "${var.environment}-ecs-api-cpu-high"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 3
  metric_name         = "CPUUtilization"
  namespace           = "AWS/ECS"
  period              = 60
  statistic           = "Average"
  threshold           = var.ecs_cpu_high_threshold
  alarm_description   = "ECS API service CPU > ${var.ecs_cpu_high_threshold}%"
  alarm_actions       = [aws_sns_topic.alarms[0].arn]

  dimensions = {
    ClusterName = var.ecs_cluster_name
    ServiceName = var.ecs_api_service_name
  }
}

resource "aws_cloudwatch_metric_alarm" "ecs_web_cpu_high_with_sns" {
  count               = local.alarms_with_sns ? 1 : 0
  alarm_name          = "${var.environment}-ecs-web-cpu-high"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 3
  metric_name         = "CPUUtilization"
  namespace           = "AWS/ECS"
  period              = 60
  statistic           = "Average"
  threshold           = var.ecs_cpu_high_threshold
  alarm_description   = "ECS Web service CPU > ${var.ecs_cpu_high_threshold}%"
  alarm_actions       = [aws_sns_topic.alarms[0].arn]

  dimensions = {
    ClusterName = var.ecs_cluster_name
    ServiceName = var.ecs_web_service_name
  }
}

resource "aws_cloudwatch_metric_alarm" "alb_5xx_high_with_sns" {
  count               = local.alarms_with_sns && local.has_alb ? 1 : 0
  alarm_name          = "${var.environment}-alb-5xx-high"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 1
  metric_name         = "HTTPCode_Target_5XX_Count"
  namespace           = "AWS/ApplicationELB"
  period              = 300
  statistic           = "Sum"
  threshold           = var.alb_5xx_threshold
  alarm_description   = "ALB target 5xx count > ${var.alb_5xx_threshold} over 5m"
  alarm_actions       = [aws_sns_topic.alarms[0].arn]

  dimensions = {
    LoadBalancer = var.alb_load_balancer_full_name
  }
}

resource "aws_cloudwatch_metric_alarm" "api_error_rate_high_with_sns" {
  count               = local.alarms_with_sns && local.enable_lmfs ? 1 : 0
  alarm_name          = "${var.environment}-api-error-count-high"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 1
  metric_name         = aws_cloudwatch_log_metric_filter.api_error_count[0].metric_transformation[0].name
  namespace           = var.log_metric_namespace
  period              = 300
  statistic           = "Sum"
  threshold           = var.error_per5min_threshold
  alarm_description   = "API error logs exceed threshold in 5 minutes"
  alarm_actions       = [aws_sns_topic.alarms[0].arn]

  dimensions = {
    LogGroup = aws_cloudwatch_log_group.api.name
  }
}

resource "aws_cloudwatch_metric_alarm" "api_slow_req_high_with_sns" {
  count               = local.alarms_with_sns && local.enable_lmfs ? 1 : 0
  alarm_name          = "${var.environment}-api-slow-requests-high"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 1
  metric_name         = aws_cloudwatch_log_metric_filter.api_slow_req[0].metric_transformation[0].name
  namespace           = var.log_metric_namespace
  period              = 300
  statistic           = "Sum"
  threshold           = var.slow_req_per5min_threshold
  alarm_description   = "API slow requests exceed threshold in 5 minutes"
  alarm_actions       = [aws_sns_topic.alarms[0].arn]

  dimensions = {
    LogGroup = aws_cloudwatch_log_group.api.name
  }
}


