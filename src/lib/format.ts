export const formatMoney = (value: number) =>
  value.toLocaleString('pl-PL', { style: 'currency', currency: 'PLN', maximumFractionDigits: 2 });

export const formatNumber = (value: number, decimals = 1) =>
  value.toLocaleString('pl-PL', { maximumFractionDigits: decimals });
