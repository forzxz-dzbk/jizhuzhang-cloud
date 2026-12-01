const MAX_INTEGER_DIGITS = 10;

export function pressQuickAmountKey(value, key) {
  const current = String(value ?? '');
  if (key === 'clear') return '';
  if (key === 'backspace') return current.slice(0, -1);
  if (key === '.') {
    if (current.includes('.')) return current;
    return current ? `${current}.` : '0.';
  }
  if (!/^\d{1,2}$/.test(key)) return current;
  const [whole = '', fraction] = current.split('.');
  if (fraction !== undefined) {
    if (fraction.length >= 2 || key.length > 1 && fraction.length + key.length > 2) return current;
    return `${whole}.${fraction}${key}`;
  }
  const digits = whole === '0' ? key.replace(/^0+/, '') || '0' : `${whole}${key}`;
  if (digits.length > MAX_INTEGER_DIGITS) return current;
  return digits;
}

export function formatQuickAmountDisplay(value) {
  const amount = String(value ?? '');
  if (!amount) return '0.00';
  const [whole = '0', fraction] = amount.split('.');
  const normalizedWhole = (whole || '0').replace(/^0+(?=\d)/, '');
  const grouped = (normalizedWhole || '0').replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  if (fraction === undefined) return `${grouped}.00`;
  if (fraction === '') return `${grouped}.`;
  return `${grouped}.${fraction.padEnd(2, '0')}`;
}
