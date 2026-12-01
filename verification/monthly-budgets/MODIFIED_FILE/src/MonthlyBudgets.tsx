import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from './supabase';
import { monthDateRange, summarizeBudgetUsage } from './monthly-budget.mjs';
import { shanghaiCurrentMonth } from './shanghai-time.mjs';

type Category = { id: string; name: string; flow: 'income' | 'expense' };
type Budget = { id: string; ledger_id: string; month_start: string; category_id: string | null; limit_amount: number | string };
type Expense = { id: string; amount: number | string; category_id: string | null };
const PAGE_SIZE = 500;

export function MonthlyBudgets({ ledgerId, ownerId, categories }: { ledgerId: string; ownerId: string; categories: Category[] }) {
  const [month, setMonth] = useState(shanghaiCurrentMonth());
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [categoryId, setCategoryId] = useState('');
  const [amountText, setAmountText] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const requestId = useRef(0);
  const expenseCategories = useMemo(() => categories.filter(item => item.flow === 'expense'), [categories]);

  const refresh = useCallback(async () => {
    if (!supabase) { setError('云端配置缺失，预算未读取。'); setLoading(false); return; }
    const id = ++requestId.current;
    setLoading(true); setError('');
    try {
      const { from, toExclusive } = monthDateRange(month);
      const budgetQuery = supabase.from('monthly_budgets')
        .select('id,ledger_id,month_start,category_id,limit_amount')
        .eq('ledger_id', ledgerId).eq('month_start', from).order('created_at');
      const firstPageQuery = supabase.from('transactions')
        .select('id,amount,category_id').eq('ledger_id', ledgerId).eq('type', 'expense')
        .gte('occurred_on', from).lt('occurred_on', toExclusive)
        .order('id').range(0, PAGE_SIZE - 1);
      const [budgetResult, firstPage] = await Promise.all([budgetQuery, firstPageQuery]);
      if (budgetResult.error) throw new Error(`月度预算读取失败：${budgetResult.error.message}`);
      if (firstPage.error) throw new Error(`实际支出读取失败：${firstPage.error.message}`);
      const actualExpenses = [...(firstPage.data ?? [])] as Expense[];
      let afterId = actualExpenses.length === PAGE_SIZE ? actualExpenses.at(-1)!.id : '';
      while (afterId) {
        const { data, error: pageError } = await supabase.from('transactions')
          .select('id,amount,category_id').eq('ledger_id', ledgerId).eq('type', 'expense')
          .gte('occurred_on', from).lt('occurred_on', toExclusive)
          .gt('id', afterId).order('id').range(0, PAGE_SIZE - 1);
        if (pageError) throw new Error(`实际支出读取失败：${pageError.message}`);
        const page = (data ?? []) as Expense[];
        actualExpenses.push(...page);
        afterId = page.length === PAGE_SIZE ? page.at(-1)!.id : '';
      }
      if (id !== requestId.current) return;
      setBudgets((budgetResult.data ?? []) as Budget[]);
      setExpenses(actualExpenses);
    } catch (cause) {
      if (id === requestId.current) {
        setBudgets([]); setExpenses([]);
        setError(cause instanceof Error ? cause.message : '月度预算读取失败，请检查网络后重试。');
      }
    } finally { if (id === requestId.current) setLoading(false); }
  }, [ledgerId, month]);

  useEffect(() => {
    void refresh();
    const client = supabase;
    if (!client) return;
    const channel = client.channel(`monthly-budgets-${ledgerId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'monthly_budgets', filter: `ledger_id=eq.${ledgerId}` }, () => void refresh())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'transactions', filter: `ledger_id=eq.${ledgerId}` }, () => void refresh())
      .subscribe();
    return () => { requestId.current++; void client.removeChannel(channel); };
  }, [ledgerId, refresh]);

  const usage = useMemo(() => summarizeBudgetUsage(budgets, expenses), [budgets, expenses]);
  const totalSpentCents = useMemo(() => expenses.reduce((sum, row) => sum + Math.round(Number(row.amount) * 100), 0), [expenses]);

  async function saveBudget(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    const amount = Number(amountText.trim());
    if (!amountText.trim() || !Number.isFinite(amount) || amount <= 0 || amount >= 1_000_000_000_000 || Math.abs(amount * 100 - Math.round(amount * 100)) > 1e-7) {
      setError('预算金额必须大于 0，且最多两位小数。'); return;
    }
    const selectedCategoryId = categoryId || null;
    const existing = budgets.find(row => row.category_id === selectedCategoryId);
    setBusy(true); setError(''); setNotice('');
    const result = existing
      ? await supabase.from('monthly_budgets').update({ limit_amount: amount }).eq('id', existing.id).eq('ledger_id', ledgerId)
      : await supabase.from('monthly_budgets').insert({ owner_id: ownerId, ledger_id: ledgerId, month_start: `${month}-01`, category_id: selectedCategoryId, limit_amount: amount });
    if (result.error) setError(`预算保存失败，未确认写入：${result.error.message}`);
    else { setAmountText(''); setNotice('月度预算已保存到云端；预算不会改变实际收支。'); await refresh(); }
    setBusy(false);
  }

  async function deleteBudget(budget: Budget) {
    if (!supabase) return;
    setBusy(true); setError(''); setNotice('');
    const { error: deleteError } = await supabase.from('monthly_budgets').delete().eq('id', budget.id).eq('ledger_id', ledgerId);
    if (deleteError) setError(`预算删除失败：${deleteError.message}`);
    else { setNotice('预算已删除；历史流水和统计未改变。'); await refresh(); }
    setBusy(false);
  }

  return <section className="panel monthly-budgets" aria-labelledby="monthly-budgets-title">
    <div className="section-heading"><div><h2 id="monthly-budgets-title">月度预算</h2><small>预算是计划上限，不计入实际收入或支出。</small></div><label className="budget-month-label">月份<input aria-label="预算月份" type="month" value={month} onChange={event => setMonth(event.target.value)}/></label></div>
    <p className="budget-actual-summary">本月真实支出：¥{(totalSpentCents / 100).toFixed(2)} · 仅统计已保存支出流水；转账、收入及未确认固定支出不计入。</p>
    <form className="budget-form" onSubmit={event => void saveBudget(event)}>
      <label>预算范围<select aria-label="预算范围" value={categoryId} onChange={event => setCategoryId(event.target.value)}><option value="">整月总支出</option>{expenseCategories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
      <label>预算上限（CNY）<input aria-label="预算上限" type="number" min="0.01" max="999999999999.99" step="0.01" inputMode="decimal" required value={amountText} onChange={event => setAmountText(event.target.value)} placeholder="例如 3000.00"/></label>
      <button disabled={busy || loading || expenseCategories.length === 0}>保存预算</button>
    </form>
    {expenseCategories.length === 0 && <p className="empty">当前账本暂无可用支出分类，预算仍不会生成虚假支出。</p>}
    {loading && <p role="status">正在读取云端预算与本月实际支出…</p>}
    {!loading && !error && budgets.length === 0 && <p className="empty">本月尚未设置预算；实际支出 ¥{(totalSpentCents / 100).toFixed(2)} 仍按真实流水展示。</p>}
    {!loading && usage.map(row => {
      const categoryName = row.category_id === null ? '整月总支出' : expenseCategories.find(item => item.id === row.category_id)?.name ?? '已归档分类';
      const progress = Math.min(100, Math.max(0, row.percent));
      return <article className="monthly-budget-row" key={row.id}>
        <div className="monthly-budget-heading"><strong>{categoryName}</strong><span>已用 ¥{(row.spentCents / 100).toFixed(2)} / ¥{(row.limitCents / 100).toFixed(2)}</span></div>
        <div className={`budget-progress ${row.remainingCents < 0 ? 'over-budget' : ''}`} role="progressbar" aria-label={`${categoryName}预算使用进度`} aria-valuemin={0} aria-valuemax={Math.max(100, row.percent)} aria-valuenow={row.percent}><span style={{ width: `${progress}%` }}/></div>
        <div className="monthly-budget-actions"><small className={row.remainingCents < 0 ? 'budget-over-label' : ''}>{row.remainingCents < 0 ? `超出 ¥${(-row.remainingCents / 100).toFixed(2)}` : `剩余 ¥${(row.remainingCents / 100).toFixed(2)}`}</small><button type="button" className="secondary" disabled={busy} onClick={() => { setCategoryId(row.category_id ?? ''); setAmountText((row.limitCents / 100).toFixed(2)); setError(''); }}>修改</button><button type="button" className="secondary delete-transaction" disabled={busy} onClick={() => void deleteBudget(row)}>删除预算</button></div>
      </article>;
    })}
    {error && <p className="error" role="alert">{error}</p>}{notice && <p className="notice" role="status">{notice}</p>}
    <button type="button" className="secondary" disabled={busy || loading} onClick={() => void refresh()}>刷新预算</button>
  </section>;
}
