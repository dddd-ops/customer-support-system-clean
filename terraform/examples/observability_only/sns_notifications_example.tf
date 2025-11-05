# ---------------------------------------------
# CloudWatch アラーム通知（SNS）設定の例（スニペット）
# このファイルはコメントのみ。`terraform apply` しても何も作成されません。
# ---------------------------------------------

# SNS トピックを作成し、アラームの alarm_actions に紐づけます。
# ChatOps 連携（Slack/Teams）や Email/Webhook は別途統合が必要です。

# resource "aws_sns_topic" "alerts" {
#   name = "${var.environment}-${var.project_name}-alerts"
# }

# resource "aws_cloudwatch_metric_alarm" "ecs_api_cpu_high" {
#   # ... 既存のアラームに追記
#   alarm_actions = [aws_sns_topic.alerts.arn]
# }






