import React from 'react';

function csvFromArray(arr){
  if(!arr || !arr.length) return '';
  const keys = Object.keys(arr[0]);
  const rows = arr.map(r => keys.map(k=>JSON.stringify(r[k]||'')).join(','));
  return [keys.join(','), ...rows].join('\n');
}

export default function Reports(){
  // For demo we generate CSV from localStorage transactions (if present) or mock
  const download = (filename, text) => {
    const blob = new Blob([text], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename; a.click();
    URL.revokeObjectURL(url);
  };

  const exportTx = () => {
    const tx = JSON.parse(localStorage.getItem('ft_transactions')||'[]');
    const csv = csvFromArray(tx);
    download('transactions_export.csv', csv);
  };

  return (
    <div style={{padding:24}}>
      <h2>Reports</h2>
      <div className="card">
        <p>Generate PDF / CSV reports of transactions, budgets, and tax summaries.</p>
        <div style={{display:'flex',gap:12}}>
          <button className="btn" onClick={exportTx}>Export Transactions (CSV)</button>
          <button className="btn" onClick={()=>alert('Generate PDF report - integrate a PDF lib on server')}>Export Summary (PDF)</button>
        </div>
      </div>
    </div>
  );
}