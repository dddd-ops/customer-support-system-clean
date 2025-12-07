-- ============================================
-- Customer Support System Seed Data
-- ============================================
-- シード番号: 001
-- 作成日: 2024-09-28
-- 説明: 初期データの投入（開発・テスト用）

-- -----------------------------------------
-- システム設定初期値
-- -----------------------------------------
INSERT INTO system_settings (key, value, description) VALUES
('ai_enabled', 'true', 'AI機能の有効/無効'),
('auto_assignment', 'true', '自動アサイン機能の有効/無効'),
('max_attachments_per_ticket', '5', 'チケットあたりの最大添付ファイル数'),
('max_file_size_mb', '10', '添付ファイルの最大サイズ（MB）'),
('default_sla_hours', '24', 'デフォルトSLA時間'),
('ai_confidence_threshold', '0.8', 'AI自動回答の信頼度閾値'),
('ai_model', '"gpt-4"', '使用するAIモデル'),
('notification_email_enabled', 'true', 'メール通知の有効/無効'),
('notification_slack_enabled', 'false', 'Slack通知の有効/無効'),
('session_timeout_minutes', '60', 'セッションタイムアウト時間（分）');

-- -----------------------------------------
-- テスト企業データ
-- -----------------------------------------
INSERT INTO companies (name, domain, subscription_plan, max_users, is_active) VALUES
('デモ株式会社', 'demo.example.com', 'enterprise', 100, true),
('テスト商事', 'test.example.com', 'premium', 50, true),
('サンプル工業', 'sample.example.com', 'basic', 10, true);

-- -----------------------------------------
-- デフォルトカテゴリ
-- -----------------------------------------
INSERT INTO categories (name, description, color, icon, ai_keywords, sla_hours, sort_order) VALUES
('技術サポート', '技術的な問題・不具合に関する問い合わせ', '#EF4444', 'wrench', 
 ARRAY['エラー', 'バグ', '動かない', '表示されない', '接続できない', 'error', 'bug'], 4, 1),
 
('請求・料金', '請求や料金に関する問い合わせ', '#F59E0B', 'credit-card',
 ARRAY['請求', '料金', '支払い', '領収書', 'クレジットカード', 'billing', 'payment'], 24, 2),
 
('一般質問', '一般的な質問・使い方に関する問い合わせ', '#10B981', 'help-circle',
 ARRAY['使い方', '方法', 'どうやって', 'できますか', 'how to', 'usage'], 48, 3),
 
('機能要望', '新機能の要望・改善提案', '#8B5CF6', 'lightbulb',
 ARRAY['機能', '追加', '改善', '提案', 'feature', 'improvement', 'suggestion'], 168, 4),
 
('アカウント管理', 'アカウント設定・パスワードリセットなど', '#3B82F6', 'user',
 ARRAY['パスワード', 'ログイン', 'アカウント', 'メール', 'password', 'login', 'account'], 12, 5);

-- -----------------------------------------
-- テストユーザーデータ
-- -----------------------------------------
-- 注意: パスワードは "password123" のbcryptハッシュ（開発/テスト環境専用）
-- 本番環境では使用しないでください
-- 本番環境では必ず変更してください

-- 管理者ユーザー
INSERT INTO users (email, password_hash, role, company_id, profile, is_active, email_verified_at) VALUES
('admin@demo.example.com', 
 '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewY5M7QVLC5oKC4q',
 'admin', 1,
 '{"first_name": "管理", "last_name": "太郎", "phone": "090-1234-5678"}'::jsonb,
 true, NOW()),

-- エージェントユーザー
('agent1@demo.example.com',
 '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewY5M7QVLC5oKC4q',
 'agent', 1,
 '{"first_name": "サポート", "last_name": "花子", "phone": "090-2345-6789"}'::jsonb,
 true, NOW()),

('agent2@demo.example.com',
 '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewY5M7QVLC5oKC4q',
 'agent', 1,
 '{"first_name": "サポート", "last_name": "次郎", "phone": "090-3456-7890"}'::jsonb,
 true, NOW()),

-- 顧客ユーザー
('customer1@test.example.com',
 '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewY5M7QVLC5oKC4q',
 'customer', 2,
 '{"first_name": "顧客", "last_name": "一郎", "phone": "090-4567-8901"}'::jsonb,
 true, NOW()),

('customer2@sample.example.com',
 '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewY5M7QVLC5oKC4q',
 'customer', 3,
 '{"first_name": "顧客", "last_name": "二郎", "phone": "090-5678-9012"}'::jsonb,
 true, NOW());

-- -----------------------------------------
-- サンプルナレッジベース記事
-- -----------------------------------------
INSERT INTO knowledge_articles (
  title, content, summary, category_id, tags, 
  keywords, status, publish_at, created_by
) VALUES
('ログイン方法について',
 E'## ログイン手順\n\n1. トップページの「ログイン」ボタンをクリック\n2. メールアドレスとパスワードを入力\n3. 「ログイン」ボタンをクリック\n\n## パスワードを忘れた場合\n\nログイン画面の「パスワードを忘れた方」リンクからリセット手続きを行ってください。',
 'システムへのログイン方法とパスワードリセットの手順を説明します。',
 5, -- アカウント管理カテゴリ
 ARRAY['ログイン', 'パスワード', 'アカウント'],
 ARRAY['ログイン', 'login', 'パスワード', 'password', 'アカウント', 'account'],
 'published', NOW(), 1),

('エラーメッセージが表示される場合の対処法',
 E'## よくあるエラーと対処法\n\n### 接続エラー\n- ネットワーク接続を確認してください\n- ファイアウォール設定を確認してください\n\n### 認証エラー\n- ログイン情報が正しいか確認してください\n- パスワードをリセットしてください\n\n### その他のエラー\n上記で解決しない場合は、サポートチームにお問い合わせください。',
 '各種エラーメッセージへの対処方法をまとめました。',
 1, -- 技術サポートカテゴリ
 ARRAY['エラー', 'トラブルシューティング', '問題解決'],
 ARRAY['エラー', 'error', 'トラブル', 'trouble', '問題', 'issue'],
 'published', NOW(), 1),

('料金プランの変更方法',
 E'## 料金プラン変更手順\n\n1. 設定画面を開く\n2. 「料金プラン」タブを選択\n3. 希望のプランを選択\n4. 「プラン変更」ボタンをクリック\n\n## 注意事項\n- プラン変更は即時反映されます\n- 差額は日割り計算されます\n- ダウングレード時はデータ制限にご注意ください',
 '料金プランの変更方法と注意事項について説明します。',
 2, -- 請求・料金カテゴリ
 ARRAY['料金', 'プラン', '変更'],
 ARRAY['料金', 'billing', 'プラン', 'plan', '変更', 'change'],
 'published', NOW(), 1),

('新機能のリクエスト方法',
 E'## 機能要望の送信方法\n\n新機能のご要望は以下の手順でお送りください：\n\n1. サポートチケットを作成\n2. カテゴリで「機能要望」を選択\n3. 要望内容を詳しく記述\n4. 送信\n\n## ご要望時に含めていただきたい情報\n- 機能の概要\n- 利用シーン\n- 期待される効果\n\nいただいたご要望は開発チームで検討し、実装可否を判断させていただきます。',
 '新機能のリクエスト方法について説明します。',
 4, -- 機能要望カテゴリ
 ARRAY['機能', '要望', 'リクエスト'],
 ARRAY['機能', 'feature', '要望', 'request', '提案', 'suggestion'],
 'published', NOW(), 1);

-- -----------------------------------------
-- サンプルチケットデータ（開発・テスト用）
-- -----------------------------------------
INSERT INTO tickets (
  ticket_number, title, content, status, priority,
  category_id, user_id, assigned_to, company_id,
  source, created_at
) VALUES
('TKT-' || LPAD(nextval('ticket_number_seq')::TEXT, 6, '0'),
 'ログインできない問題について',
 'パスワードを入力してもログインできません。「認証に失敗しました」というエラーメッセージが表示されます。',
 'open', 'high',
 5, 4, 2, 2,
 'web', NOW() - INTERVAL '2 hours'),

('TKT-' || LPAD(nextval('ticket_number_seq')::TEXT, 6, '0'),
 '請求書の発行をお願いします',
 '今月分の請求書を発行していただけますでしょうか。メールでの送付をお願いします。',
 'in_progress', 'medium',
 2, 5, 2, 3,
 'email', NOW() - INTERVAL '1 day'),

('TKT-' || LPAD(nextval('ticket_number_seq')::TEXT, 6, '0'),
 'データエクスポート機能の追加要望',
 'データをCSV形式でエクスポートできる機能を追加していただきたいです。',
 'open', 'low',
 4, 4, NULL, 2,
 'web', NOW() - INTERVAL '3 days');

-- サンプルチケットへの返信
INSERT INTO ticket_responses (ticket_id, content, type, created_by, is_internal) VALUES
(1, 'お問い合わせありがとうございます。パスワードのリセット手順をご案内いたします。', 'human', 2, false),
(2, '承知いたしました。請求書を作成してメールでお送りいたします。', 'human', 2, false),
(2, '請求書送付完了。確認待ち。', 'human', 2, true);

-- -----------------------------------------
-- 統計情報更新
-- -----------------------------------------
-- 最後に統計情報を更新
ANALYZE;

-- ============================================
-- シードデータ投入完了
-- ============================================
