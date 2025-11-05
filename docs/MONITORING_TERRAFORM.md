# Monitoring via Terraform (definition only)

This repo adds Terraform definitions for monitoring/logging without running them. No AWS costs are incurred until `terraform apply` is executed with your approval.

What was added
- Module: `terraform/modules/observability`
  - CloudWatch Log Groups (API/WEB)
  - Optional example CloudWatch Alarms (ECS CPU, ALB 5xx)
  - Optional S3 bucket for ALB access logs (ALB wiring is separate)
- Example usage: `terraform/examples/observability_only`

New (definition only)
- Log Metric Filters for app logs (JSON):
  - Count `level = error`
  - Count `duration_ms >= threshold` (slow requests)
- Alarms on those metrics with 5m windows and thresholds
- CloudWatch Dashboards:
  - ECS CPU/Memory utilization (API and Web services)
  - ALB request count, 4xx/5xx errors, response time
  - Application log metrics (error count, slow requests) - if log metric filters enabled
- X-Ray Tracing Setup (optional):
  - Sampling rule for distributed tracing (configurable rate, default 10%)
  - IAM policy for ECS tasks to write X-Ray traces (attach to task role)
- SNS Notifications (optional):
  - SNS topic for alarm notifications
  - Email and SMS subscriptions
  - All alarms automatically route to SNS when enabled

Notes on cost (when applied)
- CloudWatch Logs: ingestion/storage billed
- CloudWatch Alarms: small cost; notifications (SNS etc.) add costs
- S3 for ALB logs: storage and requests billed

Next steps (not executed yet)
- Wire ECS task definitions to use `awslogs` driver to these log groups
- Enable ALB access logs to the S3 bucket (if desired)
- Add SNS topics/ChatOps routing for alarm notifications
- Toggle `enable_log_metric_filters`, `create_alarms`, and `enable_dashboards` to study behavior (no apply here)

Usage (after terraform apply):
- View dashboard: CloudWatch Console > Dashboards > `CustomerSupport-{environment}`
- Dashboard URL is available via Terraform output: `dashboard_url`
- X-Ray: Attach IAM policy (`xray_write_policy_arn` output) to ECS task role, then enable X-Ray SDK in application code
