# MCP関連コードの整理計画

## 現状の分析

### 1. 現状のファイル構成と役割

#### auth-service側
- **`mcp.gateway.service.ts`**
  - **実態**: 外部システム（CRM、Billing、Knowledge Base）へのHTTP接続を管理
  - **役割**: 認証、レート制限、リトライ、キャッシュを提供する「外部API統合ゲートウェイ」
  - **問題点**: 名前が「MCP」だが、実態はMCPサーバではない

- **`mcp.ai.integration.service.ts`**
  - **実態**: MCPデータを活用したAI分析強化
  - **役割**: コンテキスト提供・AI分析の強化
  - **問題点**: 名前が「MCP」だが、実態は「Context Provider」または「AI Integration Service」

- **`crm.integration.service.ts`**, **`billing.integration.service.ts`**, **`knowledge.integration.service.ts`**
  - **実態**: 各外部システムの統合ロジック（ビジネスロジック含む）
  - **役割**: 外部システムとの統合、データ変換、ビジネスロジック

- **`mcp.routes.ts`**, **`mcp.controller.ts`**
  - **実態**: MCP関連のAPIエンドポイント（管理用）
  - **役割**: MCP接続の管理、テスト、統計情報の提供

#### ai-service側
- **`mcp_gateway_service.py`**
  - **実態**: 外部システムへのHTTP接続を管理（auth-serviceと同じ役割）
  - **役割**: 認証、レート制限、リトライ、キャッシュを提供する「外部API統合ゲートウェイ」
  - **問題点**: 
    1. 名前が「MCP」だが、実態はMCPサーバではない
    2. auth-serviceと重複している

- **`context_enrichment_service.py`**
  - **実態**: MCP Gateway経由で外部データを取得し、コンテキストを構築
  - **役割**: コンテキスト収集・統合サービス
  - **評価**: 役割が明確で問題なし

### 2. 役割の整理

| 現状の名前 | 実態の役割 | 正しい名前（案） |
|-----------|-----------|----------------|
| `mcp.gateway.service` | 外部API統合ゲートウェイ | `external.integration.gateway.service` または `integration.gateway.service` |
| `mcp.ai.integration.service` | AI分析用コンテキスト提供 | `ai.context.provider.service` または削除（ai-serviceに統合） |
| `mcp_gateway_service.py` (ai-service) | 外部API統合ゲートウェイ（重複） | 削除し、auth-serviceのAPIを呼ぶように変更 |
| `context_enrichment_service.py` | コンテキスト収集・統合 | そのまま（役割が明確） |

## 整理方針

### Phase 1: 役割の明確化とリネーム

#### 1.1 auth-service側の整理

**`mcp.gateway.service.ts` → `external.integration.gateway.service.ts`**
- 外部システム（CRM、Billing、Knowledge Base）へのHTTP接続を管理
- 認証、レート制限、リトライ、キャッシュを提供
- **役割**: 外部API統合ゲートウェイ

**`mcp.ai.integration.service.ts` → 削除または `ai.context.provider.service.ts`**
- 現状、ai-serviceの`context_enrichment_service.py`が同様の役割を担っている
- auth-service側では、内部API（`/internal/*`）として提供する方が適切
- **推奨**: 削除し、ai-serviceの`context_enrichment_service.py`を使用

**`mcp.routes.ts` → `integration.routes.ts`**
- 外部統合関連のAPIエンドポイント
- 接続管理、テスト、統計情報の提供

**`mcp.controller.ts` → `integration.controller.ts`**
- 外部統合関連のコントローラー

#### 1.2 ai-service側の整理

**`mcp_gateway_service.py` → 削除**
- auth-serviceの`external.integration.gateway.service.ts`と重複
- **推奨**: 削除し、auth-serviceの内部API（`/internal/integration/*`）を呼ぶように変更

**`context_enrichment_service.py` → そのまま**
- 役割が明確で問題なし
- ただし、`mcp_gateway_service.py`の代わりに、auth-serviceの内部APIを呼ぶように変更

### Phase 2: アーキテクチャの整理

#### 2.1 推奨アーキテクチャ

```
┌─────────────────┐
│   auth-service  │
│                 │
│  ┌───────────┐  │
│  │ External  │  │ 外部API統合ゲートウェイ
│  │Integration│  │ (CRM, Billing, Knowledge)
│  │  Gateway  │  │
│  └───────────┘  │
│        │        │
│  ┌───────────┐  │
│  │ Integration│ │ 統合ロジック
│  │  Services  │ │ (CRM, Billing, Knowledge)
│  └───────────┘  │
│        │        │
│  ┌───────────┐  │
│  │ Internal  │  │ 内部API (/internal/*)
│  │   API     │  │ (将来MCPサーバが呼ぶ)
│  └───────────┘  │
└─────────┬───────┘
          │
          │ HTTP API
          │
┌─────────▼───────┐
│   ai-service    │
│                 │
│  ┌───────────┐  │
│  │ Context   │  │ コンテキスト収集
│  │Enrichment │  │ (auth-serviceの内部APIを呼ぶ)
│  │  Service  │  │
│  └───────────┘  │
│        │        │
│  ┌───────────┐  │
│  │   AI      │  │ AI処理・エージェント
│  │ Services  │  │
│  └───────────┘  │
└─────────────────┘
          │
          │ (将来)
          │
┌─────────▼───────┐
│   mcp-server     │
│                 │
│  ┌───────────┐  │
│  │   Tools   │  │ LLMが呼ぶTool定義
│  │  (薄い層) │  │ (auth-serviceの内部APIを呼ぶだけ)
│  └───────────┘  │
└─────────────────┘
```

#### 2.2 内部APIの設計

auth-serviceに以下の内部APIを追加：

```
/internal/integration/crm/customers/:email
/internal/integration/billing/subscriptions/:email
/internal/integration/knowledge/search?query=...
/internal/integration/knowledge/articles/:id
```

これらのAPIは：
- 認証不要（内部サービス間通信）
- または、サービス間認証（API Key等）を使用
- 外部公開APIとは分離

### Phase 3: 実装手順

#### Step 1: auth-service側のリネーム
1. `mcp.gateway.service.ts` → `external.integration.gateway.service.ts`
2. `mcp.routes.ts` → `integration.routes.ts`
3. `mcp.controller.ts` → `integration.controller.ts`
4. 参照箇所の更新

#### Step 2: 内部APIの追加
1. auth-serviceに`/internal/integration/*`エンドポイントを追加
2. サービス間認証の実装（API Key等）

#### Step 3: ai-service側の修正
1. `mcp_gateway_service.py`を削除
2. `context_enrichment_service.py`を修正し、auth-serviceの内部APIを呼ぶように変更

#### Step 4: 不要ファイルの削除
1. `mcp.ai.integration.service.ts`を削除（ai-serviceに統合済みのため）

## 注意事項

1. **段階的な移行**: 一度にすべてを変更せず、段階的に移行
2. **後方互換性**: 既存のAPIエンドポイントは維持（内部実装のみ変更）
3. **テスト**: 各ステップでテストを実行し、動作確認
4. **ドキュメント**: 変更内容をドキュメント化

## 将来のMCPサーバ実装

将来的にMCPサーバを実装する場合：

1. **新規プロジェクト**: `apps/mcp-server/`を作成
2. **薄いTool層**: LLMが呼ぶToolのみを定義
3. **HTTP API呼び出し**: auth-serviceの内部API（`/internal/integration/*`）を呼ぶだけ
4. **ビジネスロジックなし**: DB直アクセスやビジネスロジックは持たない

## まとめ

- **現状**: 「MCP」という名前だが、実態は「外部API統合ゲートウェイ」や「コンテキスト提供サービス」
- **整理後**: 役割に応じた適切な命名と配置
- **将来**: MCPサーバは新規プロジェクトとして実装


