import { readFile } from 'node:fs/promises';
import { Client } from 'pg';

const projectRef = 'eexsbypxhkfxqazwqgdq';
const connectionString = process.env.JZZ_SUPABASE_POOLER_URL;
const caCertificatePath = process.env.JZZ_SUPABASE_CA_CERT_PATH;
if (!connectionString) {
  console.error('未提供临时数据库连接。请通过配套 PowerShell 启动脚本运行。');
  process.exit(2);
}

const url = new URL(connectionString);
const username = decodeURIComponent(url.username);
if (!['postgres:', 'postgresql:'].includes(url.protocol) ||
    url.hostname !== 'aws-1-ap-southeast-1.pooler.supabase.com' ||
    !username.includes(projectRef) || url.pathname !== '/postgres') {
  console.error('目标校验失败：仅允许连接「记祝账」项目 Session Pooler；未连接任何数据库。');
  process.exit(2);
}

const ssl = { rejectUnauthorized: true };
if (caCertificatePath) ssl.ca = await readFile(caCertificatePath);
const client = new Client({ connectionString, ssl });
const migration = await readFile(new URL('../supabase/migrations/0010_monthly_budgets.sql', import.meta.url), 'utf8');

async function inspect() {
  const result = await client.query(`
    select
      to_regclass('public.monthly_budgets') is not null as table_exists,
      (select count(*)::int from information_schema.columns where table_schema='public' and table_name='monthly_budgets'
        and column_name = any(array['id','owner_id','ledger_id','month_start','category_id','limit_amount','created_at','updated_at'])) = 8 as has_columns,
      exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname='monthly_budgets' and c.relrowsecurity) as rls_enabled,
      exists(select 1 from pg_policies where schemaname='public' and tablename='monthly_budgets' and policyname='monthly_budgets_owner_all'
        and cmd='ALL' and qual like '%auth.uid()%' and with_check like '%auth.uid()%') as owner_policy,
      exists(select 1 from pg_indexes where schemaname='public' and tablename='monthly_budgets' and indexname='monthly_budgets_one_total_per_month') as total_unique_index,
      exists(select 1 from pg_indexes where schemaname='public' and tablename='monthly_budgets' and indexname='monthly_budgets_one_category_per_month') as category_unique_index,
      exists(select 1 from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace n on n.oid=c.relnamespace
        where n.nspname='public' and c.relname='monthly_budgets' and t.tgname='monthly_budgets_category_guard' and not t.tgisinternal) as category_guard,
      case when to_regclass('public.monthly_budgets') is null then false else has_table_privilege('authenticated','public.monthly_budgets','SELECT') end as authenticated_select,
      case when to_regclass('public.monthly_budgets') is null then false else has_table_privilege('authenticated','public.monthly_budgets','INSERT') end as authenticated_insert,
      case when to_regclass('public.monthly_budgets') is null then false else has_table_privilege('authenticated','public.monthly_budgets','UPDATE') end as authenticated_update,
      case when to_regclass('public.monthly_budgets') is null then false else has_table_privilege('authenticated','public.monthly_budgets','DELETE') end as authenticated_delete,
      case when to_regclass('public.monthly_budgets') is null then false else has_table_privilege('anon','public.monthly_budgets','SELECT') end as anon_select,
      case when to_regclass('public.monthly_budgets') is null then false else has_table_privilege('anon','public.monthly_budgets','INSERT') end as anon_insert,
      case when to_regclass('public.monthly_budgets') is null then false else has_table_privilege('anon','public.monthly_budgets','UPDATE') end as anon_update,
      case when to_regclass('public.monthly_budgets') is null then false else has_table_privilege('anon','public.monthly_budgets','DELETE') end as anon_delete,
      (exists(select 1 from pg_publication where pubname='supabase_realtime') and
        exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='monthly_budgets')) as realtime_enabled
  `);
  return result.rows[0];
}

const complete = state => state.table_exists && state.has_columns && state.rls_enabled && state.owner_policy &&
  state.total_unique_index && state.category_unique_index && state.category_guard &&
  state.authenticated_select && state.authenticated_insert && state.authenticated_update && state.authenticated_delete &&
  !state.anon_select && !state.anon_insert && !state.anon_update && !state.anon_delete && state.realtime_enabled;

try {
  await client.connect();
  console.log(`已连接目标项目 ${projectRef}（${url.hostname}）。只检查 schema/RLS/权限/publication 元数据，不读取账目数据。`);
  let state = await inspect();
  if (state.table_exists && !complete(state)) throw new Error('检测到不完整的 monthly_budgets 对象；为避免破坏既有结构，未自动重跑迁移。');
  if (!state.table_exists) {
    await client.query(migration);
    state = await inspect();
  }
  if (!complete(state)) throw new Error('0010 执行后表结构、RLS、唯一约束、权限或 Realtime 核验失败。');
  console.log('0010 成功：月度预算表、账本/所有者隔离、分类 guard、唯一月度限制、认证用户权限及 Realtime 均已核实；未读取账目。');
} catch (error) {
  const message = String(error.message ?? error).replace(connectionString, '[数据库连接已隐藏]');
  console.error(`0010 未确认成功：${error.code ?? 'ERROR'} ${message}`);
  if (error.code === 'SELF_SIGNED_CERT_IN_CHAIN' && !caCertificatePath) {
    console.error('TLS 验证未通过。请配置受信任的 Supabase 根证书；不要关闭证书校验。');
  }
  process.exitCode = 1;
} finally {
  await client.end().catch(() => {});
}
