import assert from 'node:assert/strict';
import { PGlite } from '@electric-sql/pglite';
import { readFile } from 'node:fs/promises';
const db = new PGlite();
const userA = '11111111-1111-4111-8111-111111111111';
const userB = '22222222-2222-4222-8222-222222222222';
try {
  await db.exec(`create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
    $$;
    create role anon;
    create role authenticated;
    grant usage on schema auth to authenticated;
    grant execute on function auth.uid() to authenticated;`);
  const migration = await readFile(new URL('../supabase/migrations/0001_cloud_foundation.sql', import.meta.url), 'utf8');
  await db.exec(migration.replace('create extension if not exists pgcrypto;', ''));
  const businessMigration = await readFile(new URL('../supabase/migrations/0002_business_order_costs_and_types.sql', import.meta.url), 'utf8');
  await db.exec(businessMigration);
  const receivedDateMigration = await readFile(new URL('../supabase/migrations/0003_daily_goal_by_received_date.sql', import.meta.url), 'utf8');
  await db.exec(receivedDateMigration);
  const savingsGoalsMigration = await readFile(new URL('../supabase/migrations/0004_savings_goals.sql', import.meta.url), 'utf8');
  await db.exec(savingsGoalsMigration);
  const shanghaiOptionalMigration = await readFile(new URL('../supabase/migrations/0005_shanghai_entry_time_optional_business_fields.sql', import.meta.url), 'utf8');
  await db.exec(shanghaiOptionalMigration);
  const optionalGoalMigration = await readFile(new URL('../supabase/migrations/0006_optional_custom_daily_revenue_goal.sql', import.meta.url), 'utf8');
  await db.exec(optionalGoalMigration);
  await db.exec(optionalGoalMigration);
  const realtimeGoalMigration = await readFile(new URL('../supabase/migrations/0007_realtime_goal_settings.sql', import.meta.url), 'utf8');
  await db.exec(realtimeGoalMigration);
  const transactionManagementMigration = await readFile(new URL('../supabase/migrations/0008_edit_delete_transactions.sql', import.meta.url), 'utf8');
  await db.exec(transactionManagementMigration);
  const coreRealtimeMigration = await readFile(new URL('../supabase/migrations/0009_enable_core_realtime.sql', import.meta.url), 'utf8');
  await db.exec(coreRealtimeMigration);
  const monthlyBudgetMigration = await readFile(new URL('../supabase/migrations/0010_monthly_budgets.sql', import.meta.url), 'utf8');
  await db.exec(monthlyBudgetMigration);
  await db.exec(`insert into auth.users values ('${userA}'),('${userB}');`);
  await db.exec(`select set_config('request.jwt.claim.sub','${userA}',false); set role authenticated;
    insert into public.ledgers(owner_id,kind,name) values (auth.uid(),'personal','生活');`);
  const aCount = await db.query('select count(*)::int as n from public.ledgers');
  assert.equal(aCount.rows[0].n, 1, 'user A can see own ledger');
  const personalLedger = (await db.query("select id from public.ledgers where kind='personal'")).rows[0].id;
  const savingsAccount = (await db.query(`insert into public.accounts(ledger_id,name,opening_balance) values ('${personalLedger}','应急储蓄',120) returning id`)).rows[0].id;
  const savingsGoal = (await db.query(`insert into public.savings_goals(ledger_id,account_id,name,target_amount,target_date) values ('${personalLedger}','${savingsAccount}','应急备用金',1000,'2027-06-01') returning id`)).rows[0].id;
  assert.equal((await db.query(`select count(*)::int as n from public.savings_goals where id='${savingsGoal}'`)).rows[0].n, 1, 'personal ledger owner can create a cloud savings goal');
  await db.exec(`reset role; select set_config('request.jwt.claim.sub','${userB}',false); set role authenticated;`);
  const bCount = await db.query('select count(*)::int as n from public.ledgers');
  assert.equal(bCount.rows[0].n, 0, 'user B cannot see user A ledger');
  let denied = false;
  try { await db.exec(`insert into public.ledgers(owner_id,kind,name) values ('${userA}','business','越权');`); }
  catch { denied = true; }
  assert.ok(denied, 'RLS rejects cross-account write');
  await db.exec(`reset role; select set_config('request.jwt.claim.sub','${userA}',false); set role authenticated;
    insert into public.ledgers(owner_id,kind,name) values (auth.uid(),'business','业务') returning id;`);
  const business = (await db.query("select id from public.ledgers where kind='business'")).rows[0].id;
  const account = (await db.query(`insert into public.accounts(ledger_id,name) values ('${business}','收款账户') returning id`)).rows[0].id;
  const category = (await db.query(`insert into public.categories(ledger_id,name,flow) values ('${business}','服务收入','income') returning id`)).rows[0].id;
  const requestId = '33333333-3333-4333-8333-333333333333';
  const request = `select public.create_transaction('${requestId}','${business}','income','${account}',500,'2026-11-18','', '${category}',null,'2026-11-17','订单')`;
  await db.exec(`${request}; ${request};`);
  const orderCount = await db.query("select count(*)::int as n from public.business_orders where title='订单'");
  assert.equal(orderCount.rows[0].n, 1, 'retry uses same idempotency key and does not duplicate order');
  const target = await db.query(`select revenue_date::text as revenue_date,revenue,goal_enabled,goal_amount,goal_reached from public.business_daily_revenue where ledger_id='${business}'`);
  assert.equal(Number(target.rows[0].revenue), 500);
  assert.equal(target.rows[0].revenue_date, '2026-11-18', 'daily target follows actual received transaction date, not order date');
  assert.equal(target.rows[0].goal_reached, false, 'revenue is not treated as target completion when the optional goal is off');
  const priorDefaultGoal = await db.query(`select goal_enabled,goal_amount from public.business_daily_revenue where ledger_id='${business}' and revenue_date='2026-11-18'`);
  assert.equal(priorDefaultGoal.rows[0].goal_enabled, false, 'daily target is optional and is disabled until explicitly enabled');
  assert.equal(priorDefaultGoal.rows[0].goal_amount, null, 'disabled target does not invent a target amount');
  const orderDay = await db.query(`select revenue_date from public.business_daily_revenue where ledger_id='${business}' and revenue_date='2026-11-17'`);
  assert.equal(orderDay.rows.length, 0, 'placing an order does not record cash received that day');
  await db.exec(`reset role; select set_config('request.jwt.claim.sub','${userB}',false); set role authenticated;`);
  const isolatedRevenue = await db.query(`select count(*)::int as n from public.business_daily_revenue where ledger_id='${business}'`);
  assert.equal(isolatedRevenue.rows[0].n, 0, 'security-invoker revenue view respects owner RLS');
  const isolatedGoal = await db.query(`select count(*)::int as n from public.savings_goals where id='${savingsGoal}'`);
  assert.equal(isolatedGoal.rows[0].n, 0, 'another user cannot read the savings goal');
  await db.exec(`reset role; select set_config('request.jwt.claim.sub','${userA}',false); set role authenticated;`);
  let businessSavingsGoalRejected=false;
  try { await db.exec(`insert into public.savings_goals(ledger_id,account_id,name,target_amount) values ('${business}','${account}','business goal',100)`); }
  catch { businessSavingsGoalRejected=true; }
  assert.ok(businessSavingsGoalRejected,'savings goals cannot be attached to a business ledger');
  let duplicateSavingsAccountRejected=false;
  try { await db.exec(`insert into public.savings_goals(ledger_id,account_id,name,target_amount) values ('${personalLedger}','${savingsAccount}','duplicate goal',200)`); }
  catch { duplicateSavingsAccountRejected=true; }
  assert.ok(duplicateSavingsAccountRejected,'an account cannot back multiple active savings goals');
  const orderId = (await db.query("select id from public.business_orders where title='订单'")).rows[0].id;
  const refundId='55555555-5555-4555-8555-555555555555';
  const refundRequest=`select public.create_transaction('${refundId}','${business}','refund','${account}',100,'2026-11-19','',null,null,null,null,'${orderId}')`;
  await db.exec(`${refundRequest}; ${refundRequest};`);
  let refundTooLarge=false;
  try{await db.exec(`select public.create_transaction('66666666-6666-4666-8666-666666666666','${business}','refund','${account}',401,'2026-11-20','',null,null,null,null,'${orderId}')`)}catch{refundTooLarge=true;}
  assert.ok(refundTooLarge,'refund cannot exceed original received amount');
  const refundDay = await db.query(`select revenue,has_revenue_record from public.business_daily_revenue where ledger_id='${business}' and revenue_date='2026-11-19'`);
  assert.equal(Number(refundDay.rows[0].revenue), -100, 'refund reduces revenue on refund occurrence date');
  assert.equal(refundDay.rows[0].has_revenue_record, false, 'refund-only date is not counted as a revenue day');
  let invalid = false;
  try { await db.exec(`insert into public.business_orders(ledger_id,order_date,title) values ('${(await db.query("select id from public.ledgers where kind='personal'")).rows[0].id}','2026-11-18','bad');`); }
  catch { invalid = true; }
  assert.ok(invalid, 'business orders cannot enter the personal ledger');
  const recurring = (await db.query(`insert into public.recurring_expenses(ledger_id,name,amount,due_day)
    values ('${business}','场地固定费',100,31) returning id`)).rows[0].id;
  const expenseCategory=(await db.query(`insert into public.categories(ledger_id,name,flow) values ('${business}','经营成本','expense') returning id`)).rows[0].id;
  const budgetBefore=(await db.query(`select count(*)::int as n from public.transactions where ledger_id='${business}' and type='expense'`)).rows[0].n;
  const totalBudgetId=(await db.query(`insert into public.monthly_budgets(owner_id,ledger_id,month_start,category_id,limit_amount) values ('${userA}','${personalLedger}','2026-11-01',null,1500) returning id`)).rows[0].id;
  const categoryBudgetId=(await db.query(`insert into public.monthly_budgets(owner_id,ledger_id,month_start,category_id,limit_amount) values ('${userA}','${business}','2026-11-01','${expenseCategory}',450) returning id`)).rows[0].id;
  assert.ok(totalBudgetId && categoryBudgetId,'owner can keep separate total and category limits per ledger/month');
  assert.equal((await db.query(`select count(*)::int as n from public.transactions where ledger_id='${business}' and type='expense'`)).rows[0].n,budgetBefore,'setting a budget does not create or change actual expenses');
  let duplicateTotalBudgetRejected=false;
  try { await db.exec(`insert into public.monthly_budgets(owner_id,ledger_id,month_start,category_id,limit_amount) values ('${userA}','${personalLedger}','2026-11-01',null,1600)`); }
  catch { duplicateTotalBudgetRejected=true; }
  assert.ok(duplicateTotalBudgetRejected,'only one total budget is allowed per ledger and month');
  let invalidBudgetMonthRejected=false;
  try { await db.exec(`insert into public.monthly_budgets(owner_id,ledger_id,month_start,category_id,limit_amount) values ('${userA}','${personalLedger}','2026-11-02',null,1600)`); }
  catch { invalidBudgetMonthRejected=true; }
  assert.ok(invalidBudgetMonthRejected,'budget period must start on the first calendar day');
  let incomeCategoryBudgetRejected=false;
  try { await db.exec(`insert into public.monthly_budgets(owner_id,ledger_id,month_start,category_id,limit_amount) values ('${userA}','${business}','2026-11-01','${category}',100)`); }
  catch { incomeCategoryBudgetRejected=true; }
  assert.ok(incomeCategoryBudgetRejected,'income categories cannot be used for spending budgets');
  await db.exec(`reset role; select set_config('request.jwt.claim.sub','${userB}',false); set role authenticated;`);
  assert.equal((await db.query(`select count(*)::int as n from public.monthly_budgets where id in ('${totalBudgetId}','${categoryBudgetId}')`)).rows[0].n,0,'another user cannot read monthly budgets');
  await db.exec(`reset role; select set_config('request.jwt.claim.sub','${userA}',false); set role authenticated;`);
  const editableExpense='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  await db.exec(`select public.create_transaction('${editableExpense}','${business}','expense','${account}',12,'2026-11-20','editable expense','${expenseCategory}')`);
  const originalTimestamp=(await db.query(`select occurred_on::text,occurred_at from public.transactions where id='${editableExpense}'`)).rows[0];
  assert.equal(originalTimestamp.occurred_on,'2026-11-20','new transaction persists its accounting day');
  assert.ok(originalTimestamp.occurred_at,'new transaction persists its occurrence timestamp');
  await db.exec(`select public.update_transaction('${editableExpense}',15,'2026-11-21T08:30:00Z'::timestamptz,'${account}','${expenseCategory}',null,'corrected amount and time')`);
  const edited=(await db.query(`select amount,occurred_on::text,note from public.transactions where id='${editableExpense}'`)).rows[0];
  assert.equal(Number(edited.amount),15,'edit changes amount atomically');
  assert.equal(edited.occurred_on,'2026-11-21','edited instant is converted to the Shanghai accounting date');
  assert.equal(edited.note,'corrected amount and time','edit updates optional note');
  assert.equal(Number((await db.query(`select expense from public.transaction_totals where ledger_id='${business}' and occurred_on='2026-11-21'`)).rows[0].expense),15,'edited transaction is included in daily expenses');
  let invalidEditRejected=false;
  try { await db.exec(`select public.update_transaction('${editableExpense}',0,'2026-11-21T08:30:00Z'::timestamptz,'${account}','${expenseCategory}',null,'invalid')`); }
  catch { invalidEditRejected=true; }
  assert.ok(invalidEditRejected,'invalid edit is rejected');
  await db.exec(`select public.delete_transaction('${editableExpense}')`);
  assert.equal((await db.query(`select count(*)::int as n from public.transactions where id='${editableExpense}'`)).rows[0].n,0,'delete removes the selected transaction');
  assert.equal(Number((await db.query(`select coalesce((select expense from public.transaction_totals where ledger_id='${business}' and occurred_on='2026-11-21'),0) as expense`)).rows[0].expense),0,'delete recalculates the daily expense total');
  const generated1 = await db.query(`select public.generate_recurring_instances('${business}','2026-02-01') as n`);
  const generated2 = await db.query(`select public.generate_recurring_instances('${business}','2026-02-01') as n`);
  assert.equal(generated1.rows[0].n, 1, 'monthly pending instance generated once');
  assert.equal(generated2.rows[0].n, 0, 'repeat generation is idempotent');
  const instance = (await db.query(`select id from public.recurring_expense_instances where recurring_expense_id='${recurring}'`)).rows[0].id;
  assert.equal((await db.query(`select due_on::text from public.recurring_expense_instances where id='${instance}'`)).rows[0].due_on, '2026-02-28', 'day 31 clamps to February end');
  assert.equal((await db.query(`select count(*)::int as n from public.transaction_totals where ledger_id='${business}' and occurred_on='2026-02-28'`)).rows[0].n, 0, 'pending plan is not actual expense');
  const expenseRequest='44444444-4444-4444-8444-444444444444';
  const confirm=`select public.confirm_recurring_instance('${instance}','${expenseRequest}','${account}','${expenseCategory}',105,'2026-02-28','confirmed bill')`;
  await db.exec(`${confirm}; ${confirm};`);
  const actual=(await db.query(`select expense from public.transaction_totals where ledger_id='${business}' and occurred_on='2026-02-28'`)).rows[0];
  assert.equal(Number(actual.expense),105,'only confirmed actual amount is counted once');
  await db.exec(`select public.delete_transaction('${expenseRequest}')`);
  const reopened=(await db.query(`select status,transaction_id from public.recurring_expense_instances where id='${instance}'`)).rows[0];
  assert.equal(reopened.status,'pending','deleting a confirmed recurring expense restores its pending state');
  assert.equal(reopened.transaction_id,null,'pending recurring instance no longer references the deleted transaction');

  const orderIncomeRequest='99999999-9999-4999-8999-999999999991';
  const orderIncome=`select public.create_business_income('${orderIncomeRequest}','${business}','${account}',400,'2026-11-20','','${category}','2026-11-20','代运营项目','内容服务')`;
  await db.exec(`${orderIncome}; ${orderIncome};`);
  const trackedOrder=(await db.query(`select id from public.business_orders where title='代运营项目'`)).rows[0].id;
  const noMetadataIncome=`select public.create_business_income('99999999-9999-4999-8999-999999999995','${business}','${account}',25,'2026-11-21','','${category}','2026-11-21',null,null)`;
  await db.exec(noMetadataIncome);
  const emptyMetadata=(await db.query(`select o.title,o.business_type from public.business_orders o join public.transactions t on t.business_order_id=o.id where t.id='99999999-9999-4999-8999-999999999995'`)).rows[0];
  assert.equal(emptyMetadata.title, null, 'business income can be saved without an order name');
  assert.equal(emptyMetadata.business_type, null, 'business income can be saved without a business type');
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const goalIncome = `select public.create_business_income('99999999-9999-4999-8999-999999999996','${business}','${account}',75,'${today}','','${category}','${today}','目标设置验证','验证')`;
  await db.exec(goalIncome);
  await db.exec(`insert into public.business_daily_goal_settings(ledger_id,effective_on,enabled,target_amount) values ('${business}','${today}',true,70)`);
  const todayGoal=(await db.query(`select goal_enabled,goal_amount,goal_reached from public.business_daily_revenue where ledger_id='${business}' and revenue_date='${today}'`)).rows[0];
  assert.equal(todayGoal.goal_enabled, true, 'a user can enable their own goal');
  assert.equal(Number(todayGoal.goal_amount), 70, 'daily goal amount is configurable per ledger');
  assert.equal(todayGoal.goal_reached, true, 'goal threshold compares actual received income against custom amount');
  const tomorrow = (await db.query(`select '${today}'::date + 1 as day`)).rows[0].day.toISOString().slice(0, 10);
  await db.exec(`insert into public.business_daily_goal_settings(ledger_id,effective_on,enabled,target_amount) values ('${business}','${tomorrow}',true,100)`);
  await db.exec(`select public.create_business_income('99999999-9999-4999-8999-999999999997','${business}','${account}',75,'${tomorrow}','','${category}','${tomorrow}','未来目标验证','验证')`);
  const tomorrowGoal=(await db.query(`select goal_amount,goal_reached from public.business_daily_revenue where ledger_id='${business}' and revenue_date='${tomorrow}'`)).rows[0];
  assert.equal(Number(tomorrowGoal.goal_amount), 100, 'a newly effective goal applies to its own future date');
  assert.equal(tomorrowGoal.goal_reached, false, 'custom goal uses the target effective on the receipt date');
  const unchangedPastGoal=(await db.query(`select goal_amount,goal_reached from public.business_daily_revenue where ledger_id='${business}' and revenue_date='${today}'`)).rows[0];
  assert.equal(Number(unchangedPastGoal.goal_amount), 70, 'a later setting does not rewrite the previous date target');
  assert.equal(unchangedPastGoal.goal_reached, true, 'a later setting does not change a completed achieved day');
  await db.exec(`reset role; select set_config('request.jwt.claim.sub','${userB}',false); set role authenticated;`);
  assert.equal((await db.query(`select count(*)::int as n from public.business_daily_goal_settings where ledger_id='${business}'`)).rows[0].n, 0, 'goal settings are isolated by owner RLS');
  await db.exec(`reset role; select set_config('request.jwt.claim.sub','${userA}',false); set role authenticated;`);
  let pastGoalSettingRejected=false;
  try { await db.exec(`insert into public.business_daily_goal_settings(ledger_id,effective_on,enabled,target_amount) values ('${business}','${today}'::date-1,true,5)`); }
  catch { pastGoalSettingRejected=true; }
  assert.ok(pastGoalSettingRejected, 'past goal records cannot be changed by backdating a setting');
  const costRequest='99999999-9999-4999-8999-999999999992';
  const cost=`select public.create_business_cost('${costRequest}','${business}','${account}',150,'2026-11-20','外包成本','${expenseCategory}','${trackedOrder}')`;
  await db.exec(`${cost}; ${cost};`);
  let mismatchedCostRetryRejected=false;
  try { await db.exec(`select public.create_business_cost('${costRequest}','${business}','${account}',151,'2026-11-20','外包成本','${expenseCategory}','${trackedOrder}')`); }
  catch { mismatchedCostRetryRejected=true; }
  assert.ok(mismatchedCostRetryRejected,'business cost retry with changed amount cannot overwrite the original request');
  const refundTracked=`select public.create_transaction('99999999-9999-4999-8999-999999999993','${business}','refund','${account}',100,'2026-11-21','',null,null,null,null,'${trackedOrder}')`;
  await db.exec(refundTracked);
  const orderStats=(await db.query(`select business_type,gross_revenue,refunds,actual_revenue,allocated_cost,operating_surplus from public.business_order_totals where id='${trackedOrder}'`)).rows[0];
  assert.equal(orderStats.business_type,'内容服务','each order retains its business type');
  assert.equal(Number(orderStats.gross_revenue),400);
  assert.equal(Number(orderStats.refunds),100);
  assert.equal(Number(orderStats.actual_revenue),300);
  assert.equal(Number(orderStats.allocated_cost),150);
  assert.equal(Number(orderStats.operating_surplus),150,'order surplus = actual receipts less refunds and allocated costs');
  const trackedIncomeId=(await db.query(`select id from public.transactions where business_order_id='${trackedOrder}' and type='income'`)).rows[0].id;
  let refundProtectedIncome=false;
  try { await db.exec(`select public.update_transaction('${trackedIncomeId}',99,'2026-11-20T08:30:00Z'::timestamptz,'${account}','${category}',null,'too low')`); }
  catch { refundProtectedIncome=true; }
  assert.ok(refundProtectedIncome,'income cannot be reduced below already-recorded refunds');
  let incomeWithRefundsDeleteRejected=false;
  try { await db.exec(`select public.delete_transaction('${trackedIncomeId}')`); }
  catch { incomeWithRefundsDeleteRejected=true; }
  assert.ok(incomeWithRefundsDeleteRejected,'original business income cannot be deleted before linked refunds');
  let businessTypeInPersonalRejected=false;
  try { await db.exec(`select public.create_business_income('99999999-9999-4999-8999-999999999994','${personalLedger}','${account}',10,'2026-11-20','','${category}','2026-11-20','非法订单','非法')`); }
  catch { businessTypeInPersonalRejected=true; }
  assert.ok(businessTypeInPersonalRejected,'business orders cannot enter personal ledgers');

  await db.exec('reset role');
  await db.exec(`select set_config('request.jwt.claim.sub','${userB}',false); set role authenticated;`);
  const recoveryLedger=(await db.query(`insert into public.ledgers(owner_id,kind,name) values (auth.uid(),'business','恢复验证账本') returning id`)).rows[0].id;
  const recoveryAccount=(await db.query(`insert into public.accounts(ledger_id,name) values ('${recoveryLedger}','恢复验证账户') returning id`)).rows[0].id;
  const recoveryCategory=(await db.query(`insert into public.categories(ledger_id,name,flow) values ('${recoveryLedger}','恢复验证支出','expense') returning id`)).rows[0].id;
  const recoveryTemplate=(await db.query(`insert into public.recurring_expenses(ledger_id,name,amount,due_day) values ('${recoveryLedger}','恢复验证固定费',105,1) returning id`)).rows[0].id;
  const recoveryInstance='77777777-7777-4777-8777-777777777777';
  const recoveryTransaction='88888888-8888-4888-8888-888888888888';
  await db.exec(`insert into public.recurring_expense_instances(id,ledger_id,recurring_expense_id,due_on,status) values ('${recoveryInstance}','${recoveryLedger}','${recoveryTemplate}','2026-11-01','pending');
    insert into public.transactions(id,ledger_id,account_id,category_id,recurring_instance_id,type,amount,occurred_on,note) values ('${recoveryTransaction}','${recoveryLedger}','${recoveryAccount}','${recoveryCategory}','${recoveryInstance}','expense',105,'2026-11-01','restored expense');
    update public.recurring_expense_instances set status='confirmed',transaction_id='${recoveryTransaction}',confirmed_at=now() where id='${recoveryInstance}';`);
  const restored=(await db.query(`select i.status,t.recurring_instance_id from public.recurring_expense_instances i join public.transactions t on t.id=i.transaction_id where i.id='${recoveryInstance}'`)).rows[0];
  assert.equal(restored.status,'confirmed','restored recurring instance returns to its confirmed state after transaction insertion');
  assert.equal(restored.recurring_instance_id,recoveryInstance,'restored transaction and instance preserve their reciprocal references');
  console.log('PASS migrations 0001-0010/RLS; split ledgers; owner-isolated goals and monthly budgets; optional daily target and core Realtime publication; Shanghai occurrence timestamps; transaction edit/delete with refund safeguards, accurate daily totals, and recurring reset; actual-received-date revenue; idempotent business flows; pending bill gates; cycle-safe restore.');
} finally { await db.close(); }
