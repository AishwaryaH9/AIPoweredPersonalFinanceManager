// TaxPage.jsx
import React, { useEffect, useState } from 'react';
import API from '../services/api';

// Reuse the same style constants so UI matches the Category page
const containerStyle = {
    padding: '20px',
    backgroundColor: '#1e2430', 
    minHeight: '100vh',
    color: '#f0f0f0', 
    fontFamily: 'Arial, sans-serif',
};

const inputFieldStyle = {
    padding: '10px',
    border: '1px solid #4a5568', 
    borderRadius: '4px',
    backgroundColor: '#2d3748', 
    color: '#f0f0f0',
    transition: 'border-color 0.2s',
};

const inputFocusStyle = {
    borderColor: '#90ee90', 
};

const buttonStyle = {
    padding: '10px 15px',
    border: 'none',
    borderRadius: '6px',
    backgroundColor: '#90ee90', 
    color: '#1e2430',
    fontWeight: 'bold',
    cursor: 'pointer',
    transition: 'background-color 0.2s, transform 0.1s',
    boxShadow: '0 4px 6px rgba(0,0,0,0.12)'
};

const cardStyle = {
    backgroundColor: '#2b364d',
    padding: '18px',
    borderRadius: '8px',
    boxShadow: '0 4px 6px rgba(0, 0, 0, 0.1)',
    border: '1px solid #333d52',
};

const cardHeaderStyle = {
    color: '#90ee90',
    borderBottom: '1px solid #4a5568',
    paddingBottom: '10px',
    marginBottom: '12px',
    fontWeight: 600,
};

// small helper to render currency
const money = (v) => {
    if (v === null || v === undefined || v === '') return '—';
    try { return '₹' + Number(v).toLocaleString('en-IN'); }
    catch { return String(v); }
};

export default function TaxPage() {
    const [file, setFile] = useState(null);
    const [extractResult, setExtractResult] = useState(null);
    const [message, setMessage] = useState('');
    const [error, setError] = useState('');
    const [loadingExtract, setLoadingExtract] = useState(false);

    const [records, setRecords] = useState([]);
    const [fetchingRecords, setFetchingRecords] = useState(false);
    const [selectedYear, setSelectedYear] = useState('');
    const [selectedRecord, setSelectedRecord] = useState(null);

    // Load existing tax records on mount
    useEffect(() => {
        loadTaxRecords();
    }, []);

    async function loadTaxRecords() {
        setFetchingRecords(true);
        setError('');
        try {
            const res = await API.get('/taxrecords');
            const recs = res?.data?.taxrecordDetails ?? res?.taxrecordDetails ?? [];
            const arr = Array.isArray(recs) ? recs : [];
            setRecords(arr);

            if (arr.length) {
                const years = [...new Set(arr.map(r => r.financial_year).filter(Boolean))]
                    .sort((a,b) => a < b ? 1 : -1);
                setSelectedYear(years[0] ?? '');
                setSelectedRecord(arr.find(r => r.financial_year === (years[0] ?? '')) ?? null);
            } else {
                setSelectedYear('');
                setSelectedRecord(null);
            }
        } catch (err) {
            console.error('Failed to fetch tax records:', err);
            setError('Failed to load tax records.');
            setRecords([]);
            setSelectedRecord(null);
        } finally {
            setFetchingRecords(false);
        }
    }

    useEffect(() => {
        if (!selectedYear) {
            setSelectedRecord(null);
            return;
        }
        const rec = records.find(r => r.financial_year === selectedYear) ?? null;
        setSelectedRecord(rec);
    }, [selectedYear, records]);

    const handleFileChange = (e) => {
        setFile(e.target.files?.[0] ?? null);
        setMessage('');
        setError('');
        setExtractResult(null);
    };

    const uploadAndExtract = async (e) => {
        e?.preventDefault();
        setError('');
        setMessage('');
        setExtractResult(null);

        if (!file) {
            setError('Please select a Form16 PDF to upload.');
            return;
        }

        const fd = new FormData();
        fd.append('file', file);

        setLoadingExtract(true);
        try {
            const res = await API.post('/taxes/calculateusingForm16', fd, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });
            const payload = res?.data ?? res;
            const data = payload?.data ?? null;
            setExtractResult(data);
            setMessage(payload?.message ?? 'Extraction successful');

            // Refresh records after extraction; server may have stored a new record
            await loadTaxRecords();
        } catch (err) {
            console.error('Form16 extraction failed:', err);
            setError(err?.response?.data?.message ?? 'Form16 upload/extraction failed.');
        } finally {
            setLoadingExtract(false);
        }
    };

    const combinedSuggestions = () => {
        const s = new Set();
        if (extractResult?.Suggestions && Array.isArray(extractResult.Suggestions)) {
            extractResult.Suggestions.forEach(x => x && s.add(x));
        }
        if (selectedRecord?.suggestions) {
            const arr = typeof selectedRecord.suggestions === 'string'
                ? selectedRecord.suggestions.split(',').map(s => s.trim())
                : selectedRecord.suggestions;
            Array.isArray(arr) && arr.forEach(a => a && s.add(a));
        }
        return Array.from(s);
    };

    return (
        <div style={containerStyle}>
            <h2 style={{ marginTop: 0, marginBottom: 16, color: '#eafaf1' }}>
                📄 Tax — Form16 Extraction & Saved Records
            </h2>

            {/* Top grid: Upload card + Quick summary (right) */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 360px', gap: 18, marginBottom: 18 }}>
                <div style={cardStyle}>
                    <div style={cardHeaderStyle}>Upload Form 16 (PDF)</div>
                    <p style={{ color: '#cbd5d9', marginTop: 0, marginBottom: 12 }}>
                        Upload your Form16 PDF. We'll extract GrossTotalIncome, TotalDeductions, tax estimates and suggestions.
                    </p>

                    <form onSubmit={uploadAndExtract} style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
                        <input
                            type="file"
                            accept="application/pdf"
                            onChange={handleFileChange}
                            style={{ ...inputFieldStyle, width: 320 }}
                        />
                        <div style={{ display: 'flex', gap: 8 }}>
                            <button
                                type="submit"
                                disabled={loadingExtract}
                                style={{ ...buttonStyle, backgroundColor: '#90ee90', color: '#0f1720' }}
                                onMouseOver={(e) => e.currentTarget.style.transform = 'translateY(-1px)'}
                                onMouseOut={(e) => e.currentTarget.style.transform = 'translateY(0)'}
                            >
                                {loadingExtract ? 'Extracting...' : 'Upload & Extract'}
                            </button>
                            <button
                                type="button"
                                onClick={() => { setFile(null); setExtractResult(null); setMessage(''); setError(''); }}
                                style={{ ...buttonStyle, backgroundColor: '#90ee90', color: '#0f1720' }}
                                 >
                                Clear
                            </button>
                        </div>
                    </form>

                    {error && <div style={{ marginTop: 12, color: '#ffb4b4' }}>{error}</div>}
                    {message && !error && <div style={{ marginTop: 12, color: '#90ee90' }}>{message}</div>}
                </div>

                <div style={cardStyle}>
                    <div style={cardHeaderStyle}>Quick Summary & Suggestions</div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 10 }}>
                        <div style={{ padding: 10, background: '#071622', borderRadius: 6 }}>
                            <div style={{ color: '#94a3b8', fontSize: 12 }}>Assessment Year</div>
                            <div style={{ fontWeight: 700 }}>{extractResult?.AssessmentYear ?? selectedRecord?.financial_year ?? '—'}</div>
                        </div>
                        <div style={{ padding: 10, background: '#071622', borderRadius: 6 }}>
                            <div style={{ color: '#94a3b8', fontSize: 12 }}>Recommended Regime</div>
                            <div style={{ fontWeight: 700 }}>{extractResult?.BetterRegime ?? selectedRecord?.regime ?? '—'}</div>
                        </div>
                    </div>

                    <div style={{ marginBottom: 8, color: '#cbd5d9', fontWeight: 600 }}>Actionable Suggestions</div>
                    <div style={{ maxHeight: 160, overflowY: 'auto', paddingRight: 6 }}>
                        {combinedSuggestions().length ? (
                            combinedSuggestions().map((s, i) => (
                                <div key={i} style={{ background: '#122133', padding: 8, borderRadius: 6, marginBottom: 8, color: '#e6f8ef' }}>
                                    {s}
                                </div>
                            ))
                        ) : (
                            <div style={{ color: '#9aa4b2' }}>No suggestions available.</div>
                        )}
                    </div>
                </div>
            </div>

            {/* Main area: Extracted details (left wide) and Existing Records (right) */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 420px', gap: 18 }}>
                <div style={cardStyle}>
                    <div style={cardHeaderStyle}>Extracted Details</div>

                    {!extractResult ? (
                        <div style={{ color: '#9aa4b2' }}>No Form16 extracted yet. Upload a PDF to see results here.</div>
                    ) : (
                        <div style={{ display: 'grid', gap: 14 }}>
                            {/* Top summary row */}
                            <div style={{ display: 'flex', gap: 12 }}>
                                <div style={{ padding: 12, borderRadius: 6, background: '#0b1720', flex: 1 }}>
                                    <div style={{ color: '#94a3b8', fontSize: 12 }}>Gross Total Income</div>
                                    <div style={{ fontWeight: 700, fontSize: 18 }}>{money(extractResult.GrossTotalIncome)}</div>
                                </div>
                                <div style={{ padding: 12, borderRadius: 6, background: '#0b1720', flex: 1 }}>
                                    <div style={{ color: '#94a3b8', fontSize: 12 }}>Total Deductions</div>
                                    <div style={{ fontWeight: 700, fontSize: 18 }}>{money(extractResult.TotalDeductions)}</div>
                                </div>
                                <div style={{ padding: 12, borderRadius: 6, background: '#0b1720', flex: 1 }}>
                                    <div style={{ color: '#94a3b8', fontSize: 12 }}>Taxable Income</div>
                                    <div style={{ fontWeight: 700, fontSize: 18 }}>{money(extractResult.TotalTaxableIncome)}</div>
                                </div>
                            </div>

                            {/* Tax comparison */}
                            <div style={{ display: 'flex', gap: 12 }}>
                                <div style={{ padding: 12, borderRadius: 6, background: '#071622', flex: 1 }}>
                                    <div style={{ color: '#94a3b8', fontSize: 12 }}>New Regime Tax</div>
                                    <div style={{ fontWeight: 700, fontSize: 16, color: '#ffd7a6' }}>{money(extractResult.NewRegimeTax)}</div>
                                </div>
                                <div style={{ padding: 12, borderRadius: 6, background: '#071622', flex: 1 }}>
                                    <div style={{ color: '#94a3b8', fontSize: 12 }}>Old Regime Tax</div>
                                    <div style={{ fontWeight: 700, fontSize: 16, color: '#c7f0ff' }}>{money(extractResult.OldRegimeTax)}</div>
                                </div>
                            </div>

                            {/* Investments grid */}
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10 }}>
                                <div style={{ padding: 10, background: '#071622', borderRadius: 6 }}>
                                    <div style={{ color: '#94a3b8', fontSize: 12 }}>NPS</div>
                                    <div style={{ fontWeight: 700 }}>{money(extractResult.NPS)}</div>
                                </div>
                                <div style={{ padding: 10, background: '#071622', borderRadius: 6 }}>
                                    <div style={{ color: '#94a3b8', fontSize: 12 }}>ELSS</div>
                                    <div style={{ fontWeight: 700 }}>{money(extractResult.ELSS)}</div>
                                </div>
                                <div style={{ padding: 10, background: '#071622', borderRadius: 6 }}>
                                    <div style={{ color: '#94a3b8', fontSize: 12 }}>Provident Fund</div>
                                    <div style={{ fontWeight: 700 }}>{money(extractResult.ProvidentFund)}</div>
                                </div>
                                <div style={{ padding: 10, background: '#071622', borderRadius: 6 }}>
                                    <div style={{ color: '#94a3b8', fontSize: 12 }}>Medical Insurance</div>
                                    <div style={{ fontWeight: 700 }}>{money(extractResult.MedicalInsurance)}</div>
                                </div>
                            </div>

                            {/* Raw JSON toggle for debug */}
                            <div>
                                <details style={{ background: '#12202b', padding: 8, borderRadius: 6 }}>
                                    <summary style={{ cursor: 'pointer', color: '#9aa4b2' }}>View raw extracted JSON</summary>
                                    <pre style={{ marginTop: 8, maxHeight: 240, overflow: 'auto', padding: 8, background: '#071622', borderRadius: 6 }}>
                                        {JSON.stringify(extractResult, null, 2)}
                                    </pre>
                                </details>
                            </div>
                        </div>
                    )}
                </div>

                <div style={cardStyle}>
                    <div style={cardHeaderStyle}>Existing Tax Records</div>

                    <div style={{ marginBottom: 12, display: 'flex', gap: 8, alignItems: 'center', justifyContent: 'space-between' }}>
                        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                            <label style={{ color: '#cbd5d9', fontSize: 13 }}>Financial Year</label>
                            <select
                                value={selectedYear}
                                onChange={(e) => setSelectedYear(e.target.value)}
                                style={{ ...inputFieldStyle, padding: '8px 10px', minWidth: 140 }}
                                disabled={fetchingRecords}
                                onFocus={(e) => e.target.style.borderColor = inputFocusStyle.borderColor}
                                onBlur={(e) => e.target.style.borderColor = inputFieldStyle.border}
                            >
                                {fetchingRecords && <option>Loading...</option>}
                                {!fetchingRecords && records.length === 0 && <option>No records</option>}
                                {!fetchingRecords && records.length > 0 && [...new Set(records.map(r => r.financial_year))]
                                    .sort((a,b) => a < b ? 1 : -1).map(y => <option key={y} value={y}>{y}</option>)}
                            </select>
                        </div>

                        <button
                            onClick={loadTaxRecords}
                             style={{ ...buttonStyle, backgroundColor: '#90ee90', color: '#0f1720' }}
                                 >
                            Refresh
                        </button>
                    </div>

                    {fetchingRecords ? (
                        <div style={{ color: '#9aa4b2' }}>Fetching saved records...</div>
                    ) : !selectedRecord ? (
                        <div style={{ color: '#9aa4b2' }}>No saved tax record selected.</div>
                    ) : (
                        <div style={{ display: 'grid', gap: 10 }}>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                                <div style={{ padding: 10, background: '#071622', borderRadius: 6 }}>
                                    <div style={{ color: '#94a3b8', fontSize: 12 }}>Regime</div>
                                    <div style={{ fontWeight: 700 }}>{selectedRecord.regime ?? '—'}</div>
                                </div>
                                <div style={{ padding: 10, background: '#071622', borderRadius: 6 }}>
                                    <div style={{ color: '#94a3b8', fontSize: 12 }}>Estimated Tax</div>
                                    <div style={{ fontWeight: 700 }}>{money(selectedRecord.estimated_tax)}</div>
                                </div>
                            </div>

                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                                <div style={{ padding: 10, background: '#071622', borderRadius: 6 }}>
                                    <div style={{ color: '#94a3b8', fontSize: 12 }}>Taxable Income</div>
                                    <div style={{ fontWeight: 700 }}>{money(selectedRecord.taxable_income)}</div>
                                </div>
                                <div style={{ padding: 10, background: '#071622', borderRadius: 6 }}>
                                    <div style={{ color: '#94a3b8', fontSize: 12 }}>Total Deductions</div>
                                    <div style={{ fontWeight: 700 }}>{money(selectedRecord.totalDeductions)}</div>
                                </div>
                            </div>

                            {selectedRecord.suggestions && (
                                <div>
                                    <div style={{ color: '#cbd5d9', fontSize: 13, marginBottom: 6 }}>Saved Suggestions</div>
                                    <ul style={{ margin: 0, paddingLeft: 18 }}>
                                        {(typeof selectedRecord.suggestions === 'string'
                                          ? selectedRecord.suggestions.split(',').map(s => s.trim())
                                          : selectedRecord.suggestions
                                        ).filter(Boolean).map((s, i) => (
                                            <li key={i} style={{ color: '#e6f8ef', marginBottom: 6 }}>{s}</li>
                                        ))}
                                    </ul>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
