variable "environment" {
  description = "Deployment environment name (e.g., dev, staging, prod)"
  type        = string
}

variable "api_log_group_name" {
  description = "CloudWatch log group name for API"
  type        = string
  default     = "/ecs/customer-support/api"
}

variable "web_log_group_name" {
  description = "CloudWatch log group name for Web"
  type        = string
  default     = "/ecs/customer-support/web"
}

variable "log_retention_days" {
  description = "Retention days for CloudWatch log groups"
  type        = number
  default     = 14
}

variable "create_alarms" {
  description = "Whether to create example CloudWatch alarms"
  type        = bool
  default     = false
}

variable "enable_log_metric_filters" {
  description = "Enable creation of CloudWatch Log Metric Filters for app logs"
  type        = bool
  default     = false
}

variable "log_metric_namespace" {
  description = "Namespace for custom log-derived metrics"
  type        = string
  default     = "App/Logs"
}

variable "error_level_name" {
  description = "Log level string to count as error"
  type        = string
  default     = "error"
}

variable "slow_request_threshold_ms" {
  description = "Threshold in ms for slow request detection from logs"
  type        = number
  default     = 1000
}

variable "error_per5min_threshold" {
  description = "Alarm threshold for error count per 5 minutes"
  type        = number
  default     = 10
}

variable "slow_req_per5min_threshold" {
  description = "Alarm threshold for slow requests per 5 minutes"
  type        = number
  default     = 20
}

variable "ecs_cluster_name" {
  description = "ECS cluster name for metric alarms"
  type        = string
  default     = ""
}

variable "ecs_api_service_name" {
  description = "ECS API service name for metric alarms"
  type        = string
  default     = ""
}

variable "ecs_web_service_name" {
  description = "ECS Web service name for metric alarms"
  type        = string
  default     = ""
}

variable "ecs_cpu_high_threshold" {
  description = "CPU utilization threshold for alarms"
  type        = number
  default     = 80
}

variable "alb_load_balancer_full_name" {
  description = "ALB full name (e.g., app/my-alb/1234567890abcdef)"
  type        = string
  default     = ""
}

variable "alb_5xx_threshold" {
  description = "5xx count threshold over 5 minutes for ALB alarm"
  type        = number
  default     = 50
}

variable "enable_alb_access_logs" {
  description = "Whether to create S3 bucket for ALB access logs (wire ALB separately)"
  type        = bool
  default     = false
}

variable "alb_logs_bucket_name" {
  description = "S3 bucket name for ALB access logs (required if enable_alb_access_logs)"
  type        = string
  default     = null
}

variable "alb_logs_retention_days" {
  description = "Retention days for ALB access logs in S3"
  type        = number
  default     = 30
}

variable "enable_dashboards" {
  description = "Enable creation of CloudWatch Dashboards"
  type        = bool
  default     = false
}

variable "dashboard_name_prefix" {
  description = "Prefix for dashboard names"
  type        = string
  default     = "CustomerSupport"
}

variable "enable_xray" {
  description = "Enable X-Ray tracing setup (sampling rules and IAM)"
  type        = bool
  default     = false
}

variable "xray_sampling_rate" {
  description = "X-Ray sampling rate (0.0 to 1.0)"
  type        = number
  default     = 0.1
}

variable "enable_sns_notifications" {
  description = "Enable SNS topic for alarm notifications"
  type        = bool
  default     = false
}

variable "sns_topic_name" {
  description = "Name of SNS topic for alarms (required if enable_sns_notifications)"
  type        = string
  default     = null
}

variable "sns_subscription_emails" {
  description = "List of email addresses to subscribe to SNS topic"
  type        = list(string)
  default     = []
}

variable "sns_subscription_phone_numbers" {
  description = "List of phone numbers (SMS) to subscribe to SNS topic"
  type        = list(string)
  default     = []
}


