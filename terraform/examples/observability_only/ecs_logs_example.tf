# ---------------------------------------------
# ECS タスク定義に awslogs を配線する例（スニペット）
# このファイルはコメントのみ。`terraform apply` しても何も作成されません。
# 既存の ECS タスク定義に以下の logConfiguration を追加してください。
# ---------------------------------------------

# 例: コンテナ定義（jsonencode で渡す場合）
#
# resource "aws_ecs_task_definition" "api" {
#   family                   = "${var.project_name}-api"
#   network_mode             = "awsvpc"
#   requires_compatibilities = ["FARGATE"]
#   cpu                      = "512"
#   memory                   = "1024"
#
#   container_definitions = jsonencode([
#     {
#       name      = "api"
#       image     = var.api_image
#       essential = true
#       portMappings = [{ containerPort = 3001, hostPort = 3001 }]
#       logConfiguration = {
#         logDriver = "awslogs"
#         options = {
#           awslogs-group         = module.observability.api_log_group_name
#           awslogs-region        = var.aws_region
#           awslogs-stream-prefix = "api"
#         }
#       }
#       environment = [
#         { name = "LOG_LEVEL", value = "info" }
#       ]
#     }
#   ])
# }






