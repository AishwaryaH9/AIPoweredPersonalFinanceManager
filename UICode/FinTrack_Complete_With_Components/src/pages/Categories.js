import React, { useState, useEffect, useMemo, useCallback } from 'react';
import API from '../services/api'; 

// --- Style and Utility Definitions (Keeping for context) ---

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
    borderRadius: '4px',
    backgroundColor: '#90ee90', 
    color: '#1e2430',
    fontWeight: 'bold',
    cursor: 'pointer',
    transition: 'background-color 0.2s, transform 0.1s',
};

const cardStyle = {
    backgroundColor: '#2b364d',
    padding: '20px',
    borderRadius: '8px',
    boxShadow: '0 4px 6px rgba(0, 0, 0, 0.1)',
};

const cardHeaderStyle = {
    color: '#90ee90',
    borderBottom: '1px solid #4a5568',
    paddingBottom: '10px',
    marginBottom: '15px',
};

// Define mock data and utility functions to allow the component to run in isolation
const mockCats = { 
    data: ['Food', 'Rent', 'Utilities', 'Transport', 'Entertainment'] 
};

// Mock the API call wrapper
async function tryCall(apiCall, mockData) {
    try {
        await new Promise(resolve => setTimeout(resolve, 500)); 
        const result = await apiCall();
        return result;
    } catch (e) {
        console.warn("API call failed, using mock data:", e);
        const match = apiCall.toString().match(/month: (\d+), year: (\d+)/);
        const [month, year] = match ? [parseInt(match[1]), parseInt(match[2])] : [0, 0];
        
        // Simulating Nov 2025 (e.g., current selected month)
        if (month === 11 && year === 2025) { 
            return {
                budgetdetails: [
                    { category: 'Food', monthly_cap: 5000.0 }, // Set in current month
                    { category: 'Rent', monthly_cap: 20000.0 } // Set in current month
                ]
            };
        } 
        // Simulating Oct 2025 (e.g., previous month)
        else if (month === 10 && year === 2025) { 
            return {
                budgetdetails: [
                    { category: 'Food', monthly_cap: 4800.0 }, // Different limit
                    { category: 'Rent', monthly_cap: 20000.0 }, // Same limit
                    { category: 'Utilities', monthly_cap: 3000.0 } // Set here, but NOT in current month
                ]
            };
        }
        return mockData;
    }
}


// Helper to generate the last 12 months/years for the dropdown
const getMonthsAndYears = (today) => {
    const options = [];
    for (let i = 0; i < 12; i++) {
        const date = new Date();
        date.setMonth(today.getMonth() - i);
        const month = date.getMonth() + 1; // 1-12
        const year = date.getFullYear();
        const label = date.toLocaleString('default', { month: 'long', year: 'numeric' });
        options.push({ value: `${month}-${year}`, label, month, year });
    }
    return options;
};


// Function to safely extract the budget array from the response object
const extractBudgetArray = (res) => {
    const rawData = res.data || res;
    
    if (rawData && rawData.budgetdetails && Array.isArray(rawData.budgetdetails)) {
        return rawData.budgetdetails;
    }
    
    if (Array.isArray(rawData)) {
        return rawData;
    }
    
    return [];
};


// --- Refactored Category Row Component ---
function CategoryBudgetRow({ 
    categoryName, 
    currentBudget, 
    draftLimit, 
    prevMonthBudget, 
    budgetMonth, 
    budgetYear, 
    onLimitChange 
}) {
    // --- DISPLAY LOGIC ---
    // 1. If unsaved draft exists, use it.
    // 2. Otherwise, use the current saved budget.
    // 3. Otherwise, use the previous month's budget as a *visual* placeholder.
    const displayLimit = draftLimit !== undefined 
        ? String(draftLimit) 
        : (currentBudget !== undefined 
            ? String(currentBudget) 
            : '' // If currentBudget is undefined, the input field should be empty, letting the placeholder show the suggestion.
            );
    
    // Determine the placeholder text
    const placeholderText = currentBudget !== undefined
        ? `Current: ₹${currentBudget.toFixed(2)}` // Show current saved value if available
        : (prevMonthBudget !== undefined 
            ? `Suggested: ₹${prevMonthBudget.toFixed(2)}` // Show previous month's suggestion if current is empty
            : "Set New Limit (₹)");

    // Highlight logic:
    // 1. Highlight if the input value (draftLimit) is different from the saved value (currentBudget).
    // 2. Highlight if the current month has NO saved budget, but the input is non-empty (meaning a new limit will be set).
    const isDifferentFromSaved = draftLimit !== undefined && currentBudget !== draftLimit;
    const isNewLimitSet = currentBudget === undefined && draftLimit !== undefined;
    
    const shouldHighlight = isDifferentFromSaved || isNewLimitSet;

    const handleInputChange = (e) => {
        const rawValue = e.target.value.replace(/[^0-9.]/g, '');
        onLimitChange(categoryName, rawValue);
    };

    return (
        <div style={{
            display: 'grid',
            // Adjusted grid: Name, Month/Year, Limit Input (Merged)
            gridTemplateColumns: '2fr 1fr 3fr', 
            padding: '12px 0',
            borderBottom: '1px dashed #333d52',
            alignItems: 'center',
            fontSize: '0.9em',
        }}>
            {/* Category Name */}
            <div style={{fontWeight: '500', color: '#90ee90'}}>{categoryName}</div>
            
            {/* Selected Month/Year Display */}
            <div style={{color: '#a0a0a0'}}>
                {new Date(budgetYear, budgetMonth - 1).toLocaleString('default', { month: 'long', year: 'numeric' })}
            </div>

            {/* Monthly Limit Input (Merged display) */}
            <input
                type="text"
                placeholder={placeholderText}
                value={displayLimit}
                onChange={handleInputChange}
                style={{ 
                    ...inputFieldStyle, 
                    padding: '6px', 
                    width: '90%', 
                    border: shouldHighlight ? '1px solid #ffcc00' : inputFieldStyle.border
                }}
                onFocus={(e) => e.target.style.borderColor = inputFocusStyle.borderColor}
                onBlur={(e) => e.target.style.borderColor = inputFieldStyle.border}
            />
        </div>
    );
}

// --- Main Categories Component ---
export default function Categories(){
    const today = new Date();
    const [newCategoryName, setNewCategoryName] = useState('');
    const [categories, setCategories] = useState([]);
    const [isLoading, setIsLoading] = useState(false);
    const [monthlyBudgets, setMonthlyBudgets] = useState({}); 
    const [prevMonthlyBudgets, setPrevMonthlyBudgets] = useState({}); 
    const [budgetChanges, setBudgetChanges] = useState({}); 
    const [isSaving, setIsSaving] = useState(false);

    const [budgetMonth, setBudgetMonth] = useState(today.getMonth() + 1); 
    const [budgetYear, setBudgetYear] = useState(today.getFullYear());
    
    const monthYearOptions = getMonthsAndYears(today);

    useEffect(() => {
        // Clear draft state on month/year change
        setBudgetChanges({}); 
        loadCategories(); 
    },[budgetMonth, budgetYear]); 
    
    const loadCategories = useCallback(async () => {
        setIsLoading(true);
        const prevDate = new Date(budgetYear, budgetMonth - 1);
        prevDate.setMonth(prevDate.getMonth() - 1);
        const prevMonth = prevDate.getMonth() + 1;
        const prevYear = prevDate.getFullYear();

        try{
            // A. Fetch categories
            const catRes = await tryCall(()=>API.get('/categories'), mockCats);
            const rawCategory = (catRes.data && catRes.data.categorydetails) || (catRes.categorydetails) || mockCats.data || [];
            const rawCategories = rawCategory.filter((t) => {
        return t.type.toLowerCase() === "expense" ;
      });
            
            const normalizedCategories = rawCategories.map(c => typeof c === 'string' ? c : c.name || c.category);
            setCategories(normalizedCategories);

            // B. Fetch SELECTED month budget
            const budgetRes = await tryCall(()=>API.post('/budget/getmonthlybudget',{ 
                month: budgetMonth, 
                year: budgetYear
            }), []); 
            
            const budgetItems = extractBudgetArray(budgetRes);
            const normalizedBudgets = budgetItems
                .reduce((acc, budgetItem) => {
                    const limit = budgetItem.monthly_cap !== undefined ? budgetItem.monthly_cap : budgetItem.monthly_limit;
                    if (budgetItem.category && limit !== undefined) {
                        acc[budgetItem.category] = parseFloat(limit);
                    }
                    return acc;
                }, {});
            setMonthlyBudgets(normalizedBudgets);


            // C. Fetch PREVIOUS month budget
            const prevBudgetRes = await tryCall(()=>API.post('/budget/getmonthlybudget',{ 
                month: prevMonth, 
                year: prevYear
            }), []); 

            const prevbudgetItems = extractBudgetArray(prevBudgetRes); 
            const normalizedPrevBudgets = prevbudgetItems
                .reduce((acc, budgetItem) => {
                    const limit = budgetItem.monthly_cap !== undefined ? budgetItem.monthly_cap : budgetItem.monthly_limit;
                    if (budgetItem.category && limit !== undefined) {
                        acc[budgetItem.category] = parseFloat(limit);
                    }
                    return acc;
                }, {});
            
            setPrevMonthlyBudgets(normalizedPrevBudgets);
            
            // --- Crucial Initialization Logic: Set draft based on current or previous month's budget ---
            const initialDraftState = {};
            
            normalizedCategories.forEach(category => {
                // If current month has a budget, use it
                if (normalizedBudgets[category] !== undefined) {
                    initialDraftState[category] = normalizedBudgets[category];
                } 
                // If current month does NOT have a budget, use previous month's budget as the initial draft/value to save
                else if (normalizedPrevBudgets[category] !== undefined) {
                    initialDraftState[category] = normalizedPrevBudgets[category];
                }
            });
            
            setBudgetChanges(initialDraftState); 

        }catch(e){ 
            console.error('Failed to load categories or budget:', e);
            setCategories([]);
            setMonthlyBudgets({});
            setPrevMonthlyBudgets({});
            setBudgetChanges({});
        } finally {
            setIsLoading(false);
        }
    }, [budgetMonth, budgetYear]);

    const handleLimitChange = useCallback((categoryName, rawValue) => {
        const limit = parseFloat(rawValue);
        
        if (rawValue === '' || isNaN(limit)) {
            // Remove from draft state if cleared
            setBudgetChanges(prev => {
                const newState = { ...prev };
                delete newState[categoryName];
                return newState;
            });
            return;
        }

        if (limit >= 0) {
            setBudgetChanges(prev => ({
                ...prev,
                [categoryName]: limit
            }));
        }
    }, []);

 const updateAllBudgets = async () => {
    const budgetsToSave = {};
    
    // 1. Identify which budgets need saving
    Object.keys(budgetChanges).forEach(categoryName => {
        const draftLimit = budgetChanges[categoryName];
        const savedLimit = monthlyBudgets[categoryName];
        
        // Save if the draft limit is different from the saved limit, 
        // OR if a new limit is set (savedLimit is undefined)
        if (draftLimit !== savedLimit) {
            budgetsToSave[categoryName] = draftLimit;
        }
    });

    const categoriesToUpdate = Object.keys(budgetsToSave);

    if (categoriesToUpdate.length === 0) {
        alert('No new changes to save.');
        return;
    }
    
    setIsSaving(true);
    let successCount = 0;
    let failureCount = 0;
    
    // --- Sequential Update Logic ---
    for (const categoryName of categoriesToUpdate) {
        const monthlyLimit = budgetsToSave[categoryName];

        try {
            // FIX: Pass the correct parameters (monthly_cap or monthly_limit, month, year)
            // Use tryCall to wrap the API interaction
            // Note: I'm using 'monthly_limit' for the mock, but your API might need 'monthly_cap'.
            // Ensure you use the correct key expected by your API's POST endpoint.
            const res = await tryCall(() => API.post('/budgets', { 
                category: categoryName,
                month: budgetMonth, // State variable from parent scope
                year: budgetYear,   // State variable from parent scope
                monthly_limit: monthlyLimit, // The value to save
            }), {}); // Pass an empty object/array for mock fallback if needed

            // Assuming a successful tryCall means the update worked
            successCount++;

        } catch (e) {
            console.error(`Failed to update budget for ${categoryName}:`, e);
            failureCount++;
        }
    }
    // --- End Sequential Update Logic ---

    setIsSaving(false);
    
    if (failureCount > 0) {
        alert(`Budget update complete: ${successCount} successful, ${failureCount} failed. Please check the console for details.`);
    } else if (successCount > 0) {
        alert(`Successfully updated budget for ${successCount} categories.`);
    } else {
        alert('No new changes were detected to save.');
    }

    loadCategories();
};

    // Check if any draft value differs from the actual saved monthly budget
    const hasUnsavedChanges = useMemo(() => {
        return Object.keys(budgetChanges).some(categoryName => {
            return monthlyBudgets[categoryName] !== budgetChanges[categoryName];
        });
    }, [budgetChanges, monthlyBudgets]);
    
    async function createCategory(e){
        e.preventDefault();
        const name = newCategoryName.trim();
        if(!name) return;

        try{
            await new Promise(resolve => setTimeout(resolve, 300));
            // await API.post('/categories', { name }); 
            setNewCategoryName(''); 
            loadCategories(); 
        }catch(err){ 
            console.error(err); 
            alert('Failed to add category to server. Please try again.'); 
        }
    }


    return (
        <div style={containerStyle}>
            <h2>📊 Category & Budget Management</h2>
            
            {/* Card: Add New Category */}
            <div style={{ 
                display: 'grid', 
                gridTemplateColumns: 'repeat(auto-fit, minmax(350px, 1fr))', 
                gap: '20px', 
                marginBottom: '20px' 
            }}>
                <div style={cardStyle}>
                    <h3 style={cardHeaderStyle}>✨ Create New Category</h3>
                    <form onSubmit={createCategory} style={{ display: 'flex', gap: '10px' }}>
                        <input 
                            style={{ ...inputFieldStyle, flex: 1 }} 
                            placeholder="New Category Name (e.g., Entertainment, Savings)" 
                            value={newCategoryName} 
                            onChange={e => setNewCategoryName(e.target.value)} 
                            required 
                            onFocus={(e) => e.target.style.borderColor = inputFocusStyle.borderColor}
                            onBlur={(e) => e.target.style.borderColor = inputFieldStyle.border}
                        />
                        <button 
                            type="submit" 
                            style={buttonStyle}
                            onMouseOver={(e) => e.currentTarget.style.transform = 'translateY(-1px)'}
                            onMouseOut={(e) => e.currentTarget.style.transform = 'translateY(0)'}
                        >
                            Add Category
                        </button>
                    </form>
                </div>
            </div>

            

            {/* Budget Management Section */}
            <div style={cardStyle}>
                <h2 style={cardHeaderStyle}>
                    💰 Monthly Budget Limits
                </h2>

                {/* Controls for Month/Year Selector and Update Button */}
                <div style={{ marginBottom: '15px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    
                    {/* Month/Year Selector */}
                    <div>
                        <label htmlFor="budget-month-select" style={{ marginRight: '10px', fontSize: '0.9em' }}>
                            Budget for: 
                            <span style={{ fontWeight: 'bold', marginLeft: '5px' }}>
                                {new Date(budgetYear, budgetMonth - 1).toLocaleString('default', { month: 'long', year: 'numeric' })}
                            </span>
                        </label>
                        <select
                            id="budget-month-select"
                            value={`${budgetMonth}-${budgetYear}`}
                            onChange={(e) => {
                                const [month, year] = e.target.value.split('-');
                                setBudgetMonth(parseInt(month));
                                setBudgetYear(parseInt(year));
                            }}
                            style={{ ...inputFieldStyle, padding: '8px', minWidth: '150px' }}
                            disabled={isLoading || isSaving}
                            onFocus={(e) => e.target.style.borderColor = inputFocusStyle.borderColor}
                            onBlur={(e) => e.target.style.borderColor = inputFieldStyle.border}
                        >
                            {monthYearOptions.map(opt => (
                                <option key={opt.value} value={opt.value}>{opt.label}</option>
                            ))}
                        </select>
                    </div>

                    {/* Global Update Button */}
                    <button
                        onClick={updateAllBudgets}
                        style={{ 
                            ...buttonStyle, 
                            backgroundColor: hasUnsavedChanges ? '#ffcc00' : buttonStyle.backgroundColor, 
                            color: hasUnsavedChanges ? '#1e2430' : buttonStyle.color,
                        }}
                        disabled={!hasUnsavedChanges || isSaving} 
                        onMouseOver={(e) => e.currentTarget.style.transform = 'translateY(-1px)'}
                        onMouseOut={(e) => e.currentTarget.style.transform = 'translateY(0)'}
                    >
                        {isSaving ? 'Saving...' : `Update ${hasUnsavedChanges ? 'All' : 'Budgets'}`}
                    </button>
                </div>
                
                {/* Header Row for Budgeting */}
                <div style={{ 
                    display: 'grid', 
                    // Grid adjusted to remove the separate "Current Saved Limit" column
                    gridTemplateColumns: '2fr 1fr 3fr', 
                    padding: '10px 0',
                    fontWeight: 'bold', borderBottom: '2px solid #333d52', color: '#e0e0e0', 
                    fontSize: '0.9em', marginBottom: '5px',
                }}>
                    <div>Category Name</div>
                    <div>Month/Year</div>
                    <div>Limit (Saved / Draft / Suggested)</div> {/* Merged column header */}
                </div>

                {/* List of Categories with Budget Input */}
                <div style={{ maxHeight: '450px', overflowY: 'auto', paddingRight: '5px' }} className="fancy-scrollbar">
                    {isLoading ? (
                        <p style={{ 
                            textAlign: 'center', padding: '20px', color: '#a0a0a0', 
                            fontSize: '0.9em', background: '#2b364d', borderRadius: '5px'
                        }}>
                            Fetching categories and budgets...
                        </p>
                    ) : categories.length > 0 ? (
                        categories.map((c, i) => (
                            <CategoryBudgetRow 
                                key={c} 
                                categoryName={c} 
                                currentBudget={monthlyBudgets[c]} 
                                draftLimit={budgetChanges[c]}
                                prevMonthBudget={prevMonthlyBudgets[c]}
                                budgetMonth={budgetMonth} 
                                budgetYear={budgetYear} 
                                onLimitChange={handleLimitChange}
                            />
                        ))
                    ) : (
                        <p style={{ 
                            textAlign: 'center', padding: '20px', color: '#a0a0a0', 
                            fontSize: '0.9em', background: '#2b364d', borderRadius: '5px'
                        }}>
                            No categories found. Please add one above.
                        </p>
                    )}
                </div>
            </div>
        </div>
    );
}