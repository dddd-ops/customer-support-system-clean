# 📚 【基礎編】Customer Support System - システム基盤解説

## 🎯 基礎編で学ぶこと

この基礎編では、システムの土台となる部分を理解します：
- **プロジェクト全体構成** - なぜこの構成にしたか
- **データベース設計** - テーブル設計の考え方
- **認証システム** - JWT・セッション管理の仕組み

**対象者:** システム開発初学者〜中級者
**前提知識:** 基本的なWeb開発知識、SQL基礎

---

## 🏗️ 1. プロジェクト全体構成解説

### **1.1 モノレポ構成の選択理由**

```
customer-support-system/
├── apps/          # アプリケーション層
├── packages/      # 共通パッケージ
├── tools/         # 開発ツール
└── docs/          # ドキュメント
```

**なぜモノレポにしたのか？**

✅ **型定義の共有**
```typescript
// packages/types/src/index.ts で定義
export interface User {
  id: number;
  email: string;
  role: UserRole;
}

// apps/api と apps/web の両方で使用可能
import type { User } from '@customer-support/types';
```

✅ **コードの重複排除**
- バリデーション関数
- ユーティリティ関数  
- UI コンポーネント

✅ **一括管理の利便性**
- 依存関係の統一管理
- 一括テスト・ビルド
- バージョン管理の簡素化

**商用システムでの実例:**
Google、Facebook、Microsoft などの大手企業もモノレポを採用

### **1.2 技術スタック選定理由**

| 技術 | 選定理由 | 代替案との比較 |
|------|----------|---------------|
| **TypeScript** | 型安全性、大規模開発対応 | JavaScript: 実行時エラーリスク |
| **PostgreSQL** | ACID特性、JSON対応、拡張性 | MySQL: JSON機能劣る |
| **Redis** | 高速キャッシュ、セッション管理 | Memcached: データ構造制限 |
| **JWT** | ステートレス、スケーラブル | セッションDB: スケール困難 |

**学習ポイント:**
> 技術選定は「なんとなく」ではなく、明確な理由がある

### **1.3 レイヤードアーキテクチャ**

```
┌─────────────────────────────────────┐
│        Presentation Layer           │  ← UI、コントローラー
├─────────────────────────────────────┤
│         Application Layer           │  ← ビジネスロジック
├─────────────────────────────────────┤
│           Domain Layer              │  ← エンティティ、ドメインサービス
├─────────────────────────────────────┤
│        Infrastructure Layer         │  ← データアクセス、外部API
└─────────────────────────────────────┘
```

**なぜレイヤー分離するのか？**

1. **関心の分離** - 各層の責任を明確化
2. **テストしやすさ** - 層ごとにテスト可能
3. **保守性** - 変更時の影響範囲を限定
4. **再利用性** - ビジネスロジックを他のUIでも利用可能

---

## 🗄️ 2. データベース設計解説

### **2.1 正規化レベルの決定**

**第3正規形を基本とした理由:**

✅ **データ整合性の確保**
```sql
-- ❌ 非正規化（問題あり）
CREATE TABLE tickets_bad (
  id SERIAL,
  title VARCHAR(500),
  user_email VARCHAR(255),
  user_name VARCHAR(100),      -- 重複データ
  company_name VARCHAR(255)    -- 重複データ
);

-- ✅ 第3正規形（推奨）
CREATE TABLE tickets (
  id SERIAL,
  title VARCHAR(500),
  user_id INTEGER REFERENCES users(id)  -- 外部キー参照
);
```

✅ **更新異常の防止**
- ユーザー名変更時、1箇所だけ更新すればOK
- データ不整合のリスクを排除

### **2.2 テーブル設計の考え方**

#### **usersテーブル設計例**

```sql
CREATE TABLE users (
  -- 主キー：システム内部ID
  id SERIAL PRIMARY KEY,
  
  -- 外部公開ID：UUIDを使用（推測不可）
  uuid UUID DEFAULT gen_random_uuid() UNIQUE,
  
  -- 基本情報
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255),  -- 平文保存は絶対NG
  role user_role_enum NOT NULL DEFAULT 'customer',
  
  -- 関連情報
  company_id INTEGER REFERENCES companies(id),
  
  -- 柔軟なデータ：JSON型使用
  profile JSONB DEFAULT '{}',
  preferences JSONB DEFAULT '{}',
  
  -- セキュリティ
  failed_login_attempts INTEGER DEFAULT 0,
  locked_until TIMESTAMPTZ,
  
  -- 監査証跡
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  deleted_at TIMESTAMPTZ  -- ソフトデリート
);
```

**設計判断のポイント:**

🔑 **主キー設計**
- `id`: 内部処理用（高速、順序性）
- `uuid`: 外部公開用（推測不可、セキュア）

📊 **データ型選択**
- `JSONB`: PostgreSQL最適化、インデックス可能
- `TIMESTAMPTZ`: タイムゾーン考慮

🔒 **セキュリティ考慮**
- パスワードはハッシュ化のみ
- アカウントロック機能
- ソフトデリート（物理削除回避）

### **2.3 インデックス戦略**

```sql
-- ✅ よく使われるクエリ用
CREATE INDEX idx_tickets_user_status 
ON tickets(user_id, status) 
WHERE deleted_at IS NULL;

-- ✅ 複合条件検索用
CREATE INDEX idx_tickets_status_priority 
ON tickets(status, priority) 
WHERE deleted_at IS NULL;

-- ✅ 全文検索用
CREATE INDEX idx_tickets_search 
ON tickets USING gin(to_tsvector('english', title || ' ' || content));
```

**インデックス設計原則:**

1. **SELECT性能 vs INSERT性能** のバランス
2. **よく使われるWHERE条件** を分析
3. **複合インデックスの順序** を最適化
4. **部分インデックス** で効率化

---

## 🔐 3. 認証システム解説

### **3.1 JWT vs セッション認証**

**なぜJWTを選んだのか？**

| 項目 | JWT | セッション |
|------|-----|-----------|
| **スケーラビリティ** | ✅ ステートレス | ❌ サーバー状態必要 |
| **分散システム対応** | ✅ 簡単 | ❌ セッション共有が複雑 |
| **セキュリティ** | ⚠️ トークン管理重要 | ✅ サーバー側制御 |
| **パフォーマンス** | ✅ DB不要 | ❌ DB/Redis必要 |

**JWT実装での重要ポイント:**

```typescript
interface TokenPayload {
  sub: string;        // ユーザーID
  email: string;      
  role: UserRole;     
  permissions: string[];
  company_id?: number;
  session_id: string; // セッション追跡用
  iss: string;        // 発行者
  aud: string;        // 対象者
  exp: number;        // 有効期限
  iat: number;        // 発行時刻
  jti: string;        // JWT ID（ブラックリスト用）
}
```

### **3.2 認証フローの仕組み**

```
1. ログイン
   ↓
2. 認証情報検証
   ↓
3. JWT生成（Access + Refresh）
   ↓
4. トークン返却
   ↓
5. 以降のAPIリクエストでトークン添付
   ↓
6. ミドルウェアでトークン検証
   ↓
7. 有効期限切れ時はRefreshトークンで更新
```

**実装コード例:**

```typescript
// ログイン処理
async login(loginRequest: LoginRequest): Promise<LoginResponse> {
  // 1. ユーザー存在確認
  const user = await this.getUserByEmail(email);
  
  // 2. パスワード検証
  const isValid = await this.verifyPassword(password, user.password_hash);
  
  // 3. JWTトークンペア生成
  const tokenPair = await this.generateTokenPair(user);
  
  // 4. セッション作成（管理用）
  const session = await this.createSession(user.id, tokenPair);
  
  return { access_token, refresh_token, user, permissions };
}
```

### **3.3 権限管理（RBAC）の実装**

**Role-Based Access Control (RBAC)**

```typescript
// 権限マトリックス
const rolePermissions = {
  customer: [
    'ticket:create',
    'ticket:read:own',
    'ticket:update:own'
  ],
  agent: [
    'ticket:read:assigned',
    'ticket:update:assigned', 
    'ticket:respond',
    'knowledge:read'
  ],
  admin: [
    'ticket:*',      // ワイルドカード
    'user:*',
    'system:*'
  ]
};
```

**ミドルウェアでの権限チェック:**

```typescript
requirePermission = (permission: string) => {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    // 1. 管理者は全権限
    if (req.user.role === 'admin') return next();
    
    // 2. 具体的権限チェック
    if (req.permissions.includes(permission)) return next();
    
    // 3. ワイルドカード権限チェック
    const permissionParts = permission.split(':');
    for (let i = permissionParts.length; i > 0; i--) {
      const parentPermission = permissionParts.slice(0, i).join(':') + ':*';
      if (req.permissions.includes(parentPermission)) return next();
    }
    
    // 4. アクセス拒否
    return res.status(403).json({ error: 'Insufficient permissions' });
  };
};
```

### **3.4 セキュリティ強化策**

**1. パスワードハッシュ化**
```typescript
// bcrypt + ソルト
const hash = await bcrypt.hash(password, 12);  // 12ラウンド
```

**2. アカウントロック**
```typescript
// 5回失敗で30分ロック
if (user.failed_login_attempts >= 5) {
  if (user.locked_until && new Date(user.locked_until) > new Date()) {
    throw new Error('Account locked');
  }
}
```

**3. JWTセキュリティ**
```typescript
// ブラックリスト対応
const isBlacklisted = await redis.get(`blacklist:${payload.jti}`);
if (isBlacklisted) throw new Error('Token blacklisted');
```

**4. セッション管理**
```typescript
// セッション情報をRedisとDBで二重管理
await redis.setex(`session:${sessionId}`, 3600, sessionData);
await db.query('INSERT INTO user_sessions...');
```

---

## 🎓 学習チェックポイント

### **理解度確認クイズ**

**Q1: モノレポのメリットを3つ挙げてください**
<details>
<summary>答え</summary>

1. 型定義・共通コードの共有
2. 依存関係の一括管理
3. 一括テスト・ビルドの効率化
</details>

**Q2: なぜ第3正規形を採用したのですか？**
<details>
<summary>答え</summary>

1. データ整合性の確保
2. 更新異常の防止
3. 冗長性の排除
</details>

**Q3: JWTとセッション認証の主な違いは？**
<details>
<summary>答え</summary>

- JWT: ステートレス、スケーラブル、トークン管理重要
- セッション: サーバー状態必要、分散困難、セキュア
</details>

### **実習課題**

**課題1: データベース設計**
```
要件: ブログシステムのUser, Post, Commentテーブルを設計
- 第3正規形で設計
- 適切なインデックスを設定
- セキュリティを考慮
```

**課題2: 権限設計**
```
要件: 3つのロール（reader, writer, admin）の権限マトリックスを作成
- reader: 記事読込のみ
- writer: 記事作成・編集
- admin: すべての権限
```

---

## 📖 次のステップ

基礎編を理解したら、**中級編**で以下を学習：
- チケット管理システムの設計思想
- RESTful API設計のベストプラクティス
- セキュリティ強化策の詳細

**学習のコツ:**
1. **なぜその設計にしたか**を常に考える
2. **代替案と比較**して理解を深める
3. **実際にコードを書いて**確認する
4. **商用システム事例**を調べる

---

## 🔗 関連リソース

### **参考文献**
- 「Web API設計」- 藤田正訓
- 「データベース設計論」- Date, C.J.
- 「認証技術入門」- Auth0

### **公式ドキュメント**
- [PostgreSQL公式](https://www.postgresql.org/docs/)
- [JWT.io](https://jwt.io/)
- [TypeScript公式](https://www.typescriptlang.org/)

**基礎編完了！中級編でより実践的な内容を学習しましょう。**