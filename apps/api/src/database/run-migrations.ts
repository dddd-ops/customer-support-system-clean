// ============================================
// マイグレーション実行スクリプト
// ============================================

import { readFileSync } from 'fs';
import { join } from 'path';
import { DatabaseService } from './connection';
import { Logger } from '../utils/logger';

const logger = new Logger('Migration');

/**
 * マイグレーション実行
 */
async function runMigrations(): Promise<void> {
  const db = DatabaseService.getInstance();

  try {
    logger.info('Starting database migrations...');

    // データベース接続
    await db.connect();

    // マイグレーションテーブルが存在しない場合は作成
    await createMigrationTable(db);

    // マイグレーションファイルのパス
    const migrationsPath = join(__dirname, 'migrations');
    
    // 001_initial_schema.sqlを実行
    const migrationFile = '001_initial_schema.sql';
    const migrationPath = join(migrationsPath, migrationFile);

    // すでに実行済みかチェック
    const isExecuted = await isMigrationExecuted(db, migrationFile);

    if (isExecuted) {
      logger.info(`Migration ${migrationFile} already executed, skipping...`);
    } else {
      logger.info(`Executing migration: ${migrationFile}`);
      
      // SQLファイルを読み込んで実行
      const sql = readFileSync(migrationPath, 'utf-8');
      await db.query(sql);

      // マイグレーション実行記録を保存
      await recordMigration(db, migrationFile);

      logger.info(`Migration ${migrationFile} executed successfully`);
    }

    logger.info('✅ All migrations completed successfully');

  } catch (error) {
    logger.error('Migration failed', { error });
    throw error;
  } finally {
    await db.close();
  }
}

/**
 * マイグレーションテーブル作成
 */
async function createMigrationTable(db: DatabaseService): Promise<void> {
  const sql = `
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id SERIAL PRIMARY KEY,
      filename VARCHAR(255) UNIQUE NOT NULL,
      executed_at TIMESTAMPTZ DEFAULT NOW()
    );
  `;
  
  await db.query(sql);
  logger.debug('Migration table ensured');
}

/**
 * マイグレーションが実行済みかチェック
 */
async function isMigrationExecuted(
  db: DatabaseService,
  filename: string
): Promise<boolean> {
  const result = await db.query(
    'SELECT COUNT(*) as count FROM schema_migrations WHERE filename = $1',
    [filename]
  );
  
  return parseInt(result.rows[0].count, 10) > 0;
}

/**
 * マイグレーション実行記録を保存
 */
async function recordMigration(
  db: DatabaseService,
  filename: string
): Promise<void> {
  await db.query(
    'INSERT INTO schema_migrations (filename) VALUES ($1)',
    [filename]
  );
}

/**
 * シードデータ投入
 */
async function runSeeds(): Promise<void> {
  const db = DatabaseService.getInstance();

  try {
    logger.info('Starting seed data insertion...');

    // データベース接続
    await db.connect();

    // シードファイルのパス
    const seedsPath = join(__dirname, 'seeds');
    const seedFile = '001_seed_data.sql';
    const seedPath = join(seedsPath, seedFile);

    logger.info(`Executing seed: ${seedFile}`);

    // SQLファイルを読み込んで実行
    const sql = readFileSync(seedPath, 'utf-8');
    await db.query(sql);

    logger.info(`Seed ${seedFile} executed successfully`);
    logger.info('✅ All seeds completed successfully');

  } catch (error) {
    logger.error('Seed data insertion failed', { error });
    throw error;
  } finally {
    await db.close();
  }
}

/**
 * データベースリセット（開発環境のみ）
 */
async function resetDatabase(): Promise<void> {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Cannot reset database in production environment!');
  }

  const db = DatabaseService.getInstance();

  try {
    logger.warn('⚠️  Resetting database...');

    await db.connect();

    // すべてのテーブルを削除
    await db.query(`
      DROP SCHEMA public CASCADE;
      CREATE SCHEMA public;
      GRANT ALL ON SCHEMA public TO postgres;
      GRANT ALL ON SCHEMA public TO public;
    `);

    logger.info('Database reset completed');

  } catch (error) {
    logger.error('Database reset failed', { error });
    throw error;
  } finally {
    await db.close();
  }
}

// コマンドライン引数による実行
if (require.main === module) {
  const command = process.argv[2];

  (async () => {
    try {
      switch (command) {
        case 'migrate':
          await runMigrations();
          break;
        
        case 'seed':
          await runSeeds();
          break;
        
        case 'reset':
          await resetDatabase();
          await runMigrations();
          await runSeeds();
          break;
        
        default:
          logger.info('Usage:');
          logger.info('  npm run db:migrate  - Run migrations');
          logger.info('  npm run db:seed     - Run seeds');
          logger.info('  npm run db:reset    - Reset database (dev only)');
          process.exit(1);
      }
      
      process.exit(0);
    } catch (error) {
      logger.error('Command failed', { error });
      process.exit(1);
    }
  })();
}

export { runMigrations, runSeeds, resetDatabase };
