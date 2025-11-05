variable "aws_region" {
  description = "AWS region"
  type        = string
  default     = "ap-northeast-1"
}

variable "environment" {
  description = "Environment name"
  type        = string
  default     = "dev"
}

variable "project_name" {
  description = "Project name for naming"
  type        = string
  default     = "customer-support"
}

variable "ecs_cluster_name" {
  description = "ECS cluster name (for alarms)"
  type        = string
  default     = ""
}

variable "ecs_api_service_name" {
  description = "ECS API service name (for alarms)"
  type        = string
  default     = ""
}

variable "ecs_web_service_name" {
  description = "ECS Web service name (for alarms)"
  type        = string
  default     = ""
}






