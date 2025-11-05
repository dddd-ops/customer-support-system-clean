# ---------------------------------------------
# ALB アクセスログを S3 に出力する例（スニペット）
# このファイルはコメントのみ。`terraform apply` しても何も作成されません。
# 既存の ALB リソースに以下のような設定を追加してください。
# ---------------------------------------------

# 例: 既存の aws_lb に対してアクセスログを有効化
#
# resource "aws_lb" "this" {
#   name               = "${var.project_name}-alb"
#   internal           = false
#   load_balancer_type = "application"
#   security_groups    = [var.alb_sg_id]
#   subnets            = var.public_subnet_ids
#
#   access_logs {
#     bucket  = module.observability.alb_logs_bucket_id
#     enabled = true
#     prefix  = "alb"
#   }
# }






