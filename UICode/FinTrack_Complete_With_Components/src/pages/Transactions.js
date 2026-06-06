import React, { useState, useEffect, useMemo, useRef } from 'react';
import API from '../services/api'; 

// --- Helper Functions ---
const getDefaultFromDate = () => {
    const date = new Date();
    date.setDate(1);
    date.setMonth(date.getMonth() - 1);
    return date.toISOString().split('T')[0];
};
const getDefaultToDate = () => {
    const date = new Date();
    date.setDate(0);
    return date.toISOString().split('T')[0];
};

// --- Transaction Item Component ---
function TransactionItem({ tx, onUpdateCategory }) {
    const [isEditingCategory, setIsEditingCategory] = useState(false);
    const [editedCategory, setEditedCategory] = useState(tx.category);

    useEffect(() => setEditedCategory(tx.category), [tx.category]);

    const handleCategoryDoubleClick = () => { setIsEditingCategory(true); };
    const handleCategoryChange = (e) => { setEditedCategory(e.target.value); };
    const handleCategoryBlur = () => {
        if (editedCategory.trim() !== tx.category) {
            onUpdateCategory(tx.id, editedCategory.trim());
        }
        setIsEditingCategory(false);
    };
    const handleCategoryKeyPress = (e) => { if (e.key === 'Enter') handleCategoryBlur(); };
    const inputFocusStyle = { borderColor: '#90ee90' };

    return (
        <div style={{
            display: 'grid',
            gridTemplateColumns: '2fr 1.5fr 1fr 100px',
            padding: '12px 20px',
            borderBottom: '1px solid #333d52',
            alignItems: 'center',
            backgroundColor: 'transparent',
            color: '#e0e0e0',
            fontSize: '0.9em',
        }}>
            <div style={{fontWeight: '500'}}>{tx.description}</div>
            <div style={{color: '#b0b0b0', cursor: 'pointer'}} onDoubleClick={handleCategoryDoubleClick}>
                {isEditingCategory ? (
                    <input
                        type="text"
                        value={editedCategory}
                        onChange={handleCategoryChange}
                        onBlur={handleCategoryBlur}
                        onKeyPress={handleCategoryKeyPress}
                        autoFocus
                        style={{
                            background: '#333d52',
                            border: '1px solid #90ee90',
                            color: '#e0e0e0',
                            padding: '4px 6px',
                            borderRadius: '4px',
                            width: '90%',
                            outline: 'none',
                            fontSize: '1em',
                        }}
                    />
                ) : (
                    tx.category
                )}
            </div>
            <div style={{color: tx.type === 'expense' ? '#ff6b6b' : '#90ee90'}}>
                ₹{parseFloat(tx.amount).toFixed(2)}
            </div>
            <div style={{ fontSize: '0.8em', color: '#a0a0a0' }}>{tx.date}</div>
        </div>
    );
}

// --- Main Transactions Component (with auto-predict) ---
export default function Transactions(){
    const [allTransactions, setAllTransactions] = useState([]);
    const [desc, setDesc] = useState('');
    const [amount, setAmount] = useState('');
    const [category, setCategory] = useState('Miscellaneous');
    const [type, setType] = useState('expense');
    const [file, setFile] = useState(null);
    const [isLoading, setIsLoading] = useState(false);
    const [fromDate, setFromDate] = useState(getDefaultFromDate());
    const [toDate, setToDate] = useState(getDefaultToDate());
    const [date, setDate] = useState(new Date().toISOString().split('T')[0]);

    // prediction states
    const [predConfidence, setPredConfidence] = useState(null);
    const [predMethod, setPredMethod] = useState(null);
    const [isPredicting, setIsPredicting] = useState(false);

    // debounce ref
    const predictTimeout = useRef(null);
    const lastDescRef = useRef('');

    // --- Load transactions ---
    async function loadTransactions() {
        setIsLoading(true);
        try {
            const response = await API.get('/transactions');
            const transactionData = response.data.transactiondetails || response.data || [];
            setAllTransactions(Array.isArray(transactionData) ? transactionData : []);
        } catch (e) {
            console.error('Failed to load transactions:', e);
            setAllTransactions([]);
        } finally {
            setIsLoading(false);
        }
    }

    useEffect(() => { loadTransactions(); }, []);

    // --- Auto-predict when description changes (debounced) ---
    useEffect(() => {
        // skip empty or unchanged
        const text = desc.trim();
        if (!text) {
            setPredConfidence(null);
            setPredMethod(null);
            return;
        }

        // if description unchanged since last successful call, skip
        if (text === lastDescRef.current) return;

        // clear existing timeout
        if (predictTimeout.current) clearTimeout(predictTimeout.current);

        predictTimeout.current = setTimeout(async () => {
            setIsPredicting(true);
            try {
                const res = await API.post('/predictcategory', { description: text });
                const data = res.data || {};

                // response: predicted_category, type/transaction_type, confidence, method
                if (data.predicted_category) setCategory(data.predicted_category);
                // prefer explicit 'type' then 'transaction_type'
                const respType = data.type || data.transaction_type || data.transactionType || null;
                if (respType) setType(respType);

                setPredConfidence(typeof data.confidence === 'number' ? data.confidence : null);
                setPredMethod(data.method || null);

                // mark last successful text
                lastDescRef.current = text;
            } catch (err) {
                console.error('Predict API failed:', err);
                setPredConfidence(null);
                setPredMethod(null);
            } finally {
                setIsPredicting(false);
            }
        }, 650); // 650ms debounce

        return () => {
            if (predictTimeout.current) clearTimeout(predictTimeout.current);
        };
    }, [desc]);

    // --- Filtered transactions memo ---
    const filteredTransactions = useMemo(() => {
        const filterFromDate = fromDate ? new Date(fromDate) : null;
        const filterToDate = toDate ? new Date(toDate) : null;
        if (filterToDate) filterToDate.setDate(filterToDate.getDate() + 1);

        return allTransactions
            .filter(tx => {
                const txDate = new Date(tx.date);
                txDate.setHours(0,0,0,0);
                let meetsFrom = true, meetsTo = true;
                if (filterFromDate) meetsFrom = txDate >= filterFromDate;
                if (filterToDate) meetsTo = txDate < filterToDate;
                return meetsFrom && meetsTo;
            })
            .sort((a,b) => new Date(b.date) - new Date(a.date));
    }, [allTransactions, fromDate, toDate]);

    // --- CRUD Handlers ---
    const refreshAllTransactions = () => loadTransactions();

    const handleUpdateCategory = async (id, newCategory) => {
        const optimistic = allTransactions.map(tx => tx.id === id ? { ...tx, category: newCategory } : tx);
        setAllTransactions(optimistic);
        console.log(optimistic);
        try { await API.put(`/transactions/${id}`, { category: newCategory }); }
        catch(e){ console.error('Category update failed', e); refreshAllTransactions(); }
    };

    async function add(e){
        e.preventDefault();
        if (!desc.trim() || isNaN(parseFloat(amount)) || parseFloat(amount) <= 0) {
            alert('Please enter a valid description and amount.');
            return;
        }

        const tx = { description: desc.trim(), amount: parseFloat(amount), category: category.trim(), type, date };
        try {
            await API.post('/transactions/addtransaction', tx);
            setDesc(''); setAmount(''); setCategory('Miscellaneous'); setType('expense');
            setPredConfidence(null); setPredMethod(null); lastDescRef.current = '';
            refreshAllTransactions();
        } catch(e) {
            console.error('Add transaction failed', e);
            alert('Failed to add transaction.');
        }
    }

    async function upload(e){
        e.preventDefault();
        if (!file) return alert('Select a file to upload.');
        const fd = new FormData(); fd.append('file', file);
        try {
            const res = await API.post('/transactions/import', fd, { headers: {'Content-Type':'multipart/form-data'} });
            alert(res.data.message || 'Import successful!');
            setFile(null);
            if (res.data.fromdate) setFromDate(res.data.fromdate);
            if (res.data.todate) setToDate(res.data.todate);
            refreshAllTransactions();
        } catch(e){ console.error(e); alert('Import failed.'); }
    }

    const exportTx = () => {
        const tx = allTransactions;
        if (tx.length === 0) return alert('No transactions available to export.');
        const csv = tx.length ? Object.keys(tx[0]).join(',') + '\n' + tx.map(r=>Object.values(r).join(',')).join('\n') : '';
        const blob = new Blob([csv], { type: 'text/csv' });
        const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'transactions.csv'; a.click(); URL.revokeObjectURL(url);
    };

    // --- Styles (kept same) ---
    const buttonStyle = { background: '#90ee90', color: '#1a1a2e', padding: '10px 18px', borderRadius: '5px', border: 'none', cursor: 'pointer', fontSize: '0.9em', fontWeight: 'bold', transition: 'background 0.3s ease, transform 0.2s ease', boxShadow: '0 2px 4px rgba(0,200,0,0.3)', };
    const containerStyle = { minHeight: '100vh', background: '#1a1a2e', color: '#e0e0e0', fontFamily: 'Segoe UI, Arial, sans-serif', padding: '25px', display: 'flex', flexDirection: 'column', gap: '20px' };
    const cardStyle = { background: '#222d41', padding: '20px', borderRadius: '8px', boxShadow: '0 4px 8px rgba(0,0,0,0.4)', border: '1px solid #333d52', };
    const cardHeaderStyle = { marginTop: 0, color: '#e0e0e0', fontSize: '1.0em', fontWeight: '600', paddingBottom: '12px', marginBottom: '15px', borderBottom: '1px solid #333d52', };
    const inputFieldStyle = { padding: '10px', background: '#333d52', border: '1px solid #333d52', borderRadius: '5px', color: '#e0e0e0', fontSize: '0.9em', outline: 'none', transition: 'border-color 0.2s ease', };
    const inputFocusStyle = { borderColor: '#90ee90' };

    return (
        <div style={containerStyle}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(350px, 1fr))', gap: '20px', marginBottom: '20px' }}>
                <div style={cardStyle}>
                    <h3 style={cardHeaderStyle}>➕ Add New Transaction</h3>
                    <form onSubmit={add} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                        <input
                            style={inputFieldStyle}
                            placeholder="Description (e.g., Groceries, Salary)"
                            value={desc}
                            onChange={e=>setDesc(e.target.value)}
                            required
                            onFocus={(e) => e.target.style.borderColor = inputFocusStyle.borderColor}
                            onBlur={(e) => e.target.style.borderColor = inputFieldStyle.border}
                        />

                        {/* show prediction badge */}
                        <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                            <div style={{ fontSize: '0.85em', color: '#b0b0b0' }}>Predicted:</div>
                            <div style={{ background: '#1f2a3a', padding: '6px 10px', borderRadius: '999px', border: '1px solid #333d52', color: '#e0e0e0' }}>
                                <strong>{category}</strong>
                                {predConfidence !== null && (
                                    <span style={{ marginLeft: '8px', color: predConfidence >= 0.35 ? '#90ee90' : '#ffcc66' }}>({(predConfidence*100).toFixed(0)}%)</span>
                                )}
                                {isPredicting && <span style={{ marginLeft: '8px', color: '#90ee90' }}>• predicting…</span>}
                            </div>
                        </div>

                        <input
                            style={inputFieldStyle}
                            placeholder="Amount (e.g., 50.00)"
                            value={amount}
                            onChange={e=>setAmount(e.target.value.replace(/[^0-9.]/g, ''))}
                            type="text"
                            pattern="[0-9]*\.?[0-9]*"
                            required
                            onFocus={(e) => e.target.style.borderColor = inputFocusStyle.borderColor}
                            onBlur={(e) => e.target.style.borderColor = inputFieldStyle.border}
                        />

                        <input
                            style={inputFieldStyle}
                            placeholder="Category (editable)"
                            value={category}
                            onChange={e=>setCategory(e.target.value)}
                            onFocus={(e) => e.target.style.borderColor = inputFocusStyle.borderColor}
                            onBlur={(e) => e.target.style.borderColor = inputFieldStyle.border}
                        />

                        <input
                            type="date"
                            value={date}
                            onChange={e => setDate(e.target.value)}
                            style={inputFieldStyle}
                            required
                        />

                        <select
                            value={type}
                            onChange={e=>setType(e.target.value)}
                            style={inputFieldStyle}
                        >
                            <option value="expense">Expense</option>
                            <option value="income">Income</option>
                        </select>

                        <button type="submit" style={{ ...buttonStyle, marginTop: '8px' }} onMouseOver={(e) => e.currentTarget.style.transform = 'translateY(-1px)'} onMouseOut={(e) => e.currentTarget.style.transform = 'translateY(0)'}>Add Transaction</button>
                    </form>
                </div>

                <div style={{ ...cardStyle, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                    <div>
                        <h3 style={cardHeaderStyle}>📤 Data Management</h3>
                        <h3 style={{color: '#e0e0e0', marginBottom: '10px', fontWeight: '500', fontSize: '1em'}}>Import CSV or PDF</h3>
                        <div style={{ marginBottom: '20px', border: '1px dashed #44506c', padding: '15px', borderRadius: '8px', backgroundColor: '#2b364d', }}>
                            <input type="file" onChange={e=>setFile(e.target.files[0])} style={{ marginBottom: '10px', width: '100%', color: '#90ee90', backgroundColor: 'transparent', border: 'none', padding: '5px' }} />
                            <button onClick={upload} style={buttonStyle} onMouseOver={(e) => e.currentTarget.style.transform = 'translateY(-1px)'} onMouseOut={(e) => e.currentTarget.style.transform = 'translateY(0)'}>Upload & Import</button>
                        </div>
                    </div>
                    <div>
                        <h3 style={{color: '#e0e0e0', marginBottom: '10px', fontWeight: '500', fontSize: '1em'}}>Export Data</h3>
                        <button onClick={exportTx} style={buttonStyle} onMouseOver={(e) => e.currentTarget.style.transform = 'translateY(-1px)'} onMouseOut={(e) => e.currentTarget.style.transform = 'translateY(0)'}>Export All Transactions (CSV)</button>
                    </div>
                </div>
            </div>

            <div style={cardStyle}>
                <h2 style={cardHeaderStyle}>🔍 Filtered Transactions {isLoading && <span style={{color: '#90ee90', marginLeft: '10px'}}>(Loading...)</span>}</h2>

                <div style={{display: 'flex', gap: '20px', alignItems: 'center', marginBottom: '20px'}}>
                    <div style={{display: 'flex', alignItems: 'center', gap: '10px'}}>
                        <label>From:</label>
                        <input type="date" value={fromDate} onChange={e => setFromDate(e.target.value)} style={{...inputFieldStyle, width: '150px'}} />
                    </div>
                    <div style={{display: 'flex', alignItems: 'center', gap: '10px'}}>
                        <label>To:</label>
                        <input type="date" value={toDate} onChange={e => setToDate(e.target.value)} style={{...inputFieldStyle, width: '150px'}} />
                    </div>
                    <button onClick={refreshAllTransactions} style={{...buttonStyle, background: '#44506c', color: '#e0e0e0'}}>🔄 Refresh Data</button>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '2fr 1.5fr 1fr 100px', padding: '10px 20px', fontWeight: 'bold', borderBottom: '2px solid #333d52', color: '#90ee90', backgroundColor: '#2b364d', borderRadius: '5px 5px 0 0', marginBottom: '5px', fontSize: '0.9em' }}>
                    <div>Description</div>
                    <div>Category</div>
                    <div>Amount</div>
                    <div>Date</div>
                </div>

                <div style={{ maxHeight: '400px', overflowY: 'auto', paddingRight: '5px'}} className='fancy-scrollbar'>
                    {filteredTransactions.length > 0 ? (
                        filteredTransactions.map(tx => (
                            <TransactionItem key={tx.id} tx={tx} onUpdateCategory={handleUpdateCategory} />
                        ))
                    ) : (
                        <p style={{ textAlign: 'center', padding: '20px', color: '#a0a0a0', fontSize: '0.9em', background: '#2b364d', borderRadius: '0 0 5px 5px' }}>
                            {isLoading ? 'Fetching data from server...' : 'No transactions match the selected date filter.'}
                        </p>
                    )}
                </div>
            </div>
        </div>
    );
}
