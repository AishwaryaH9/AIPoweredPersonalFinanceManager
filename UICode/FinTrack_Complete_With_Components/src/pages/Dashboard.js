// Dashboard.js (updated)
// NOTE: keep your original imports and services (API, tryCall)
import React, { useEffect, useState } from "react";
import API, { tryCall } from "../services/api";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  Legend,
} from "recharts";

/* -------------------------
   (Your mock data + helpers)
   ------------------------- */
const mockTx = [
  { id: 1, date: "2025-10-05", category: "Groceries", amount: 5000, type: "Expense", description: "Weekly shopping" },
  { id: 2, date: "2025-10-10", category: "Salary", amount: 50000, type: "Income", description: "Monthly paycheck" },
  { id: 3, date: "2025-10-15", category: "Dining Out", amount: 2500, type: "Expense", description: "Dinner with friends" },
  { id: 4, date: "2025-10-18", category: "Groceries", amount: 7500, type: "Expense", description: "Large shopping trip" },
  { id: 5, date: "2025-10-22", category: "Rent", amount: 15000, type: "Expense", description: "Monthly rent" },
  { id: 6, date: "2025-10-25", category: "Utilities", amount: 3000, type: "Expense", description: "Electricity bill" },
  { id: 7, date: "2025-10-28", category: "Salary", amount: 20000, type: "Income", description: "Side gig payment" },
  { id: 8, date: "2025-10-30", category: "Dining Out", amount: 1200, type: "Expense", description: "Lunch" },
  { id: 9, date: "2025-10-12", category: "Travel", amount: 10000, type: "Expense", description: "Flight ticket" },
  { id: 10, date: "2025-10-17", category: "Travel", amount: 3500, type: "Expense", description: "Train fare" },
];

const aiSuggestions = {
  risk_analysis: "Your expense trend shows a 15% increase in spending compared to last month. Focus on reducing 'Groceries' and 'Travel'.",
  budget_management: "You're using 68% of your planned budget and exceeded the 'Travel' category cap.",
  alerts: [
    "Car service due next week.",
    "Credit card payment date is tomorrow.",
  ],
};

const TEST_VIDEO_URL = "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4";

const videoResources = [
  { url: TEST_VIDEO_URL, img: "https://placehold.co/220x140/3f3f46/ffffff?text=Investment+Basics", title: "Investment Basics" },
  { url: TEST_VIDEO_URL, img: "https://placehold.co/220x140/3f3f46/ffffff?text=Budgeting+Tips", title: "Budgeting Tips" },
  { url: TEST_VIDEO_URL, img: "https://placehold.co/220x140/3f3f46/ffffff?text=Tax+Strategies", title: "Tax Saving Strategies" },
  { url: TEST_VIDEO_URL, img: "https://placehold.co/220x140/3f3f46/ffffff?text=Insurance+Plan", title: "Insurance Planning" },
  { url: TEST_VIDEO_URL, img: "https://placehold.co/220x140/3f3f46/ffffff?text=Retirement", title: "Retirement Planning" },
];

const mockCards = [
  { id: 1, type: "VISA", name: "Aishwarya Pradhan", last4: 2442, balance: 100000, color: "from-purple-600 to-indigo-800", monthlyIncome:150000, monthlyExpense:10000 },
  { id: 2, type: "MASTERCARD", name: "Aishwarya Pradhan", last4: 5123, balance: 50000, color: "from-red-500 to-pink-700", monthlyIncome:120000, monthlyExpense:40000 },
  { id: 3, type: "RUPAY", name: "Aishwarya Pradhan", last4: 9876, balance: 25000, color: "from-yellow-500 to-orange-600", monthlyIncome:80000, monthlyExpense:30000 },
];

const scrollbarStyles = `/* example scrollbar CSS placeholder (add your real CSS elsewhere) */ .fancy-scrollbar::-webkit-scrollbar{height:8px;width:8px}.fancy-scrollbar::-webkit-scrollbar-thumb{background:#2dd4bf;border-radius:8px}`;

const datePickerStyles = `.date-input { /* placeholder */ }`;

const parseISO = (dateString) => new Date(dateString);

const differenceInMonths = (dateRight, dateLeft) => {
  let yearDiff = dateRight.getFullYear() - dateLeft.getFullYear();
  let monthDiff = dateRight.getMonth() - dateLeft.getMonth();
  return yearDiff * 12 + monthDiff;
};

const COLORS = ["#82ca9d", "#ffc658", "#ff7f50", "#a4de6c", "#d0ed57", "#8884d8"];

/* Tooltips */
const CustomTooltip = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    const expenseData = payload.find(p => p.dataKey === "expense");
    const budgetData = payload.find(p => p.dataKey === "budget");
    return (
      <div className="p-2 rounded-lg border border-teal-400 bg-gray-900 text-white shadow-xl text-xs">
        <p className="font-semibold m-0">{label}</p>
        {expenseData && <p className="m-0 text-red-400">Exp: ₹{Number(expenseData.value).toLocaleString()}</p>}
        {budgetData && <p className="m-0 text-green-400">Bgt: ₹{Number(budgetData.value).toLocaleString()}</p>}
      </div>
    );
  }
  return null;
};

const TrendTooltip = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    return (
      <div className="p-2 rounded-lg border border-teal-400 bg-gray-900 text-white shadow-xl text-xs">
        <p className="font-semibold m-0">Date: {label}</p>
        <p className="m-0 text-green-400">Amt: ₹{Number(payload[0].value).toLocaleString()}</p>
      </div>
    );
  }
  return null;
};

/* Simple markdown-like renderer */
const renderTextWithMarkdown = (text) => {
  if (!text) return null;
  const lines = text.split("\n");
  return lines.map((line, lineIndex) => {
    const listItemMatch = line.match(/^\s*-\s*\*\*(.*?)\*\*\s*:\s*(.*)/);
    if (listItemMatch) {
      const [, category, amount] = listItemMatch;
      const cleanAmount = amount.trim().replace(/\?/g, "₹");
      return (
        <div key={lineIndex} className="flex justify-between items-baseline py-1 border-b border-gray-700/50 last:border-b-0">
          <span className="text-gray-400 font-medium ml-4">{category.trim()}</span>
          <span className="text-white font-semibold">{cleanAmount}</span>
        </div>
      );
    }
    let processedLine = line.replace(/\?/g, "₹");
    const parts = processedLine.split(/(\*\*.*?\*\*)/g);
    return (
      <React.Fragment key={lineIndex}>
        {parts.map((part, partIndex) => {
          if (part.startsWith("**") && part.endsWith("**")) {
            return <strong key={partIndex}>{part.slice(2, -2)}</strong>;
          }
          return <span key={partIndex}>{part}</span>;
        })}
        {lineIndex < lines.length - 1 && <br />}
      </React.Fragment>
    );
  });
};

/* DetailedInsightsModal - made defensive */
const DetailedInsightsModal = ({ show, onClose, insights }) => {
  if (!show) return null;
  const safeInsights = insights || {};
  const spending_summary = safeInsights.spending_summary || safeInsights.summary || "";
  const actionable_items = safeInsights.actionable_items || [];
  const overspending_details = safeInsights.overspending_details || [];
  const overspent_categories = safeInsights.overspent_categories || [];

  const topSummaryText = (spending_summary || "").split("\n\n")[0];

  return (
    <div className="fixed inset-0 z-50 bg-black bg-opacity-80 flex items-center justify-center p-4" onClick={onClose}>
      <style>{scrollbarStyles}</style>
      <div className="bg-gray-900 rounded-2xl w-full max-w-2xl shadow-2xl p-6 md:p-8 border border-teal-600/50 max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="flex justify-between items-start mb-6 border-b border-gray-700/50 pb-4">
          <div className="flex flex-col">
            <h2 className="text-2xl font-extrabold text-lime-400 leading-tight">AI Financial Insights</h2>
            <p className="text-sm text-gray-400 mt-1">{(safeInsights.summary || "").replace(/\?/g, "₹")}</p>
          </div>
          <button onClick={onClose} aria-label="Close modal" className="text-gray-400 hover:text-white text-3xl p-1 rounded-full hover:bg-gray-700">&times;</button>
        </div>

        <div className="space-y-8 text-sm md:text-base">
          <div className="bg-gray-800 p-4 rounded-xl border border-gray-700">
            <h3 className="text-lg font-bold text-white mb-3 flex items-center">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2 text-teal-400" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-11a1 1 0 10-2 0v5a1 1 0 102 0V7zM9 5a1 1 0 112 0H9z" clipRule="evenodd" />
              </svg>
              Spending Narrative
            </h3>
            <p className="text-gray-300 leading-relaxed mb-4">{renderTextWithMarkdown(topSummaryText)}</p>
          </div>

          {overspending_details.length > 0 && (
            <div className="p-5 bg-red-900/40 rounded-xl border border-red-600 shadow-lg">
              <h3 className="text-xl font-extrabold text-red-300 mb-3 flex items-center">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 mr-2" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                </svg>
                WARNING: Overspending Summary
              </h3>

              <div className="mt-4 overflow-x-auto">
                <table className="min-w-full text-left text-sm text-gray-200">
                  <thead>
                    <tr className="border-b border-red-400/50 text-red-200 uppercase tracking-wider bg-red-800/20">
                      <th className="py-2 px-3">Category</th>
                      <th className="py-2 px-3 text-right hidden sm:table-cell">Budget Cap</th>
                      <th className="py-2 px-3 text-right">Actual Spend</th>
                    </tr>
                  </thead>
                  <tbody>
                    {overspending_details.map((item, idx) => {
                      const spent = parseFloat(String(item.spent_amount || "0").replace(/[₹,]/g, "")) || 0;
                      const cap = parseFloat(String(item.budget_cap || "0").replace(/[₹,]/g, "")) || 0;
                      const isOverspent = cap > 0 ? spent > cap : false;
                      return (
                        <tr key={idx} className={`border-b border-red-800 transition ${isOverspent ? "bg-red-800/30 font-bold" : "hover:bg-red-900/40"}`}>
                          <td className="py-2 px-3 whitespace-nowrap text-white">{item.category}</td>
                          <td className="py-2 px-3 text-right hidden sm:table-cell">{item.budget_cap ?? "N/A"}</td>
                          <td className="py-2 px-3 text-right">{item.spent_amount ?? "₹0"}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {overspent_categories && overspent_categories.length > 0 && (
                <p className="text-sm text-red-200 mt-4 pt-2 border-t border-red-800">
                  Categories Requiring Attention: {overspent_categories.join(", ")}
                </p>
              )}
            </div>
          )}

          <div>
            <h3 className="text-lg font-bold text-teal-400 mb-3 flex items-center">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" viewBox="0 0 20 20" fill="currentColor"><path d="M7.707 10.293a1 1 0 10-1.414 1.414l3 3a1 1 0 001.414 0l3-3a1 1 0 00-1.414-1.414L10 12.586l-2.293-2.293z"/></svg>
              Key Recommendations
            </h3>
            <ul className="list-none space-y-4 pl-0">
              {actionable_items.length ? actionable_items.map((it, i) => (
                <li key={i} className="p-3 bg-gray-800 rounded-lg border-l-4 border-lime-400 shadow-md">
                  <strong className="text-white block font-semibold mb-1">{i + 1}. {it.title}</strong>
                  <p className="text-gray-300 text-sm">{renderTextWithMarkdown(it.detail)}</p>
                </li>
              )) : <li className="text-xs text-gray-400">No recommendations available.</li>}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ---------------------------
   Top-level Dashboard component
   --------------------------- */
export default function Dashboard() {
  const [txns, setTxns] = useState([]);
  const [ai, setAi] = useState(null);
  const [selectedVideoUrl, setSelectedVideoUrl] = useState(null);
  const [summary, setSummary] = useState({ chartData: [], lineData: [] });
  const [showDetailsModal, setShowDetailsModal] = useState(false);

  const [filterCategory, setFilterCategory] = useState("All");
  const [dateRange, setDateRange] = useState({ from: "2025-10-01", to: "2025-10-31" });

  // Transaction slider state
  const [currentTxnIndex, setCurrentTxnIndex] = useState(0);
  const txnPerPage = 5;

  const [income,setincome] = useState(0)
  const [expense,setexpense] = useState(0)
  const [balance,setbalance] = useState(0)
  // load on mount and when filters change
  useEffect(() => {
    load();
    // reset slider when dateRange changes
    setCurrentTxnIndex(0);
  }, [filterCategory, dateRange.from, dateRange.to]);

  async function load() {
    try {
      // 1. transactions
      const txRes = await tryCall(() => API.get("/transactions"), { data: { transactiondetails: mockTx } });
      const transactionData = txRes?.data?.transactiondetails ?? txRes?.data ?? mockTx;
      setTxns(transactionData);

      const fromDate = parseISO(dateRange.from);
      const toDate = parseISO(dateRange.to);
      const monthsDiff = Math.max(1, differenceInMonths(toDate, fromDate) + 1);

      // 2. budgets
      const budgetRes = await tryCall(() => API.post("/budgets/getbudget", { fromdate: dateRange.from, todate: dateRange.to }), { data: { budgets: [] } });
      const fetchedBudgets = Array.isArray(budgetRes?.data?.budgets) ? budgetRes.data.budgets : [];
      const budgetMap = fetchedBudgets.reduce((acc, b) => { acc[b.category_name] = b.total_budget; return acc; }, {});

      // 3. ai suggestions
      const s = await tryCall(() => API.post("/insights/AI-Suggestions", { todate: dateRange.to, fromdate: dateRange.from, NoOfMonths: monthsDiff }), aiSuggestions);
      const aiData = s?.data ?? aiSuggestions;
      setAi(aiData);

      // 4. chart data
      const filteredTx = (transactionData || []).filter((t) => {
        const d = new Date(t.date);
        return d >= new Date(dateRange.from) && d <= new Date(dateRange.to);
      });

      const incomeTotal = filteredTx
  .filter((t) => t.type === "income")
  .reduce((sum, t) => sum + Number(t.amount || 0), 0);

const expenseTotal = filteredTx
  .filter((t) => t.type === "expense")
  .reduce((sum, t) => sum + Number(t.amount || 0), 0);

// --- Update State ---
setincome(incomeTotal);
setexpense(expenseTotal);
setbalance(incomeTotal - expenseTotal);


      const categorySummary = {};
      filteredTx.forEach((t) => {
        if (!t.type || t.type.toLowerCase() === "expense") {
          const categoryName = t.category || "Uncategorized";
          if (!categorySummary[categoryName]) categorySummary[categoryName] = { name: categoryName, expense: 0, budget: budgetMap[categoryName] || 0 };
          categorySummary[categoryName].expense += Number(t.amount || 0);
        }
      });

      Object.keys(budgetMap).forEach((categoryName) => {
        if (!categorySummary[categoryName]) categorySummary[categoryName] = { name: categoryName, expense: 0, budget: budgetMap[categoryName] };
      });

      const chartData = Object.values(categorySummary).filter(item => item.expense > 0 || item.budget > 0).sort((a, b) => b.expense - a.expense).slice(0, 6);

      const lineData = filteredTx.filter(t => !t.type || t.type.toLowerCase() === "expense").sort((a, b) => new Date(a.date) - new Date(b.date)).map((t) => ({ date: new Date(t.date).toISOString().split("T")[0], amount: Number(t.amount), category: t.category }));

      setSummary({ chartData, lineData });
    } catch (e) {
      console.error("Data loading failed, using fallback mock data", e);
      setTxns(mockTx);
      setAi(aiSuggestions);

      const filteredTx = mockTx.filter((t) => new Date(t.date) >= new Date(dateRange.from) && new Date(t.date) <= new Date(dateRange.to));
      const categorySummary = {};
      filteredTx.filter(t => !t.type || t.type.toLowerCase() === "expense").forEach(t => {
        categorySummary[t.category] = categorySummary[t.category] || { name: t.category, expense: 0, budget: 0 };
        categorySummary[t.category].expense += Number(t.amount || 0);
      });
      const chartData = Object.values(categorySummary).filter(item => item.expense > 0).sort((a, b) => b.expense - a.expense).slice(0, 6);
      const lineData = filteredTx.filter(t => !t.type || t.type.toLowerCase() === "expense").sort((a, b) => new Date(a.date) - new Date(b.date)).map((t) => ({ date: new Date(t.date).toISOString().split("T")[0], amount: Number(t.amount), category: t.category }));
      setSummary({ chartData, lineData });
    }
  }

  // filtered transactions for the table
  const filtered = txns.filter((t) => (filterCategory === "All" || t.category === filterCategory) && t.date >= dateRange.from && t.date <= dateRange.to).slice(0, 50); // increase slice to keep navigation consistent
  const visibleTxns = filtered.slice(currentTxnIndex, currentTxnIndex + txnPerPage);

  const nextTxns = () => {
    const maxStart = Math.max(0, filtered.length - txnPerPage);
    setCurrentTxnIndex(prev => Math.min(prev + txnPerPage, maxStart));
  };
  const prevTxns = () => setCurrentTxnIndex(prev => Math.max(prev - txnPerPage, 0));

  const handleViewDetails = () => setShowDetailsModal(true);

  /* --------------------
     Sub components below
     -------------------- */

  const BudgetSummaryPanel = ({ chartData }) => {
    const totalBalance = 450000;
    const currentIncome = 200000;
    const currentExpense = 224000;
    return (
      <div className="bg-gray-800 rounded-lg p-4 shadow-xl border border-gray-700 w-full lg:w-1/3 min-h-[350px]">
        <h2 className="text-lg font-bold text-lime-300 mb-3">Balance & Budget</h2>
        <div className="mb-4">
          <p className="text-xs text-gray-400">My Balance</p>
          <h3 className="text-2xl font-extrabold text-white inline-block">₹{balance.toLocaleString()}</h3>
          <span className="ml-2 text-xs font-semibold text-green-400">42.8% ▲</span>
        </div>

        <div className="grid grid-cols-2 gap-3 mb-4 text-sm">
          <div className="bg-gray-700/50 p-3 rounded-lg">
            <p className="text-gray-300 text-xs">Income</p>
            <p className="text-base font-bold text-green-400">₹{income.toLocaleString()}</p>
          </div>
          <div className="bg-gray-700/50 p-3 rounded-lg">
            <p className="text-gray-300 text-xs">Expense</p>
            <p className="text-base font-bold text-red-400">₹{expense.toLocaleString()}</p>
          </div>
        </div>

        <div className="h-32 relative text-xs">
          <h5 className="font-semibold text-gray-300 mb-1">Top Expenses</h5>
          {chartData?.length ? (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={chartData.map(d => ({ name: d.name, value: d.expense }))}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={50}
                  innerRadius={30}
                  paddingAngle={2}
                >
                  {chartData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Legend layout="vertical" align="right" verticalAlign="middle" wrapperStyle={{ fontSize: '9px' }} />
              </PieChart>
            </ResponsiveContainer>
          ) : <div className="text-center text-gray-500 pt-8">No expense data.</div>}
        </div>
      </div>
    );
  };

  const getCardColor = (cardType) => {
    switch ((cardType || "").toUpperCase()) {
      case "VISA": return "from-blue-500 to-indigo-700";
      case "MASTERCARD": return "from-red-500 to-pink-700";
      case "RUPAY": return "from-green-500 to-teal-700";
      case "AMEX": return "from-yellow-500 to-orange-600";
      default: return "from-gray-500 to-gray-700";
    }
  };

  const fetchCardsFromService = async () => {
    try {
      const res = await tryCall(() => API.get("/carddetails"), { data: { cardDetails: mockCards } });
      const cardData = res?.data?.cardDetails ?? res?.data ?? mockCards;
      return cardData.map(card => ({ ...card, color: getCardColor(card.type || card.type), monthlyIncome: card.monthlyIncome ?? 150000, monthlyExpense: card.monthExpense ?? 10000 }));
    } catch (e) {
      console.error("fetch cards failed:", e);
      return mockCards.map(card => ({ ...card, color: getCardColor(card.type) }));
    }
  };

  const AddCardModal = ({ isOpen, onClose, onAddCard }) => {
    const [cardBalance, setCardBalance] = useState('');
    const [cardLast4, setCardLast4] = useState('');
    const [cardType, setCardType] = useState('VISA');
    const [cardName, setCardName] = useState('Aishwarya Pradhan');

    const handleSubmit = (e) => {
      e.preventDefault();
      if (!cardBalance || !cardLast4 || cardLast4.length !== 4) return;
      const newCard = {
        id: Date.now(),
        type: cardType,
        name: cardName,
        last4: parseInt(cardLast4, 10),
        balance: parseInt(cardBalance, 10),
        color: getCardColor(cardType),
        monthlyIncome: 150000,
        monthlyExpense: 10000
      };
      onAddCard(newCard);
      setCardBalance('');
      setCardLast4('');
      setCardType('VISA');
      onClose();
    };

    if (!isOpen) return null;
    return (
      <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50">
        <div className="bg-gray-800 p-6 rounded-lg shadow-2xl w-full max-w-sm text-white">
          <h3 className="text-xl font-bold text-lime-300 mb-4">Add New Card</h3>
          <form onSubmit={handleSubmit} className="space-y-4">
            <input className="input bg-gray-700 border-gray-600 text-white w-full p-2 rounded" placeholder="Card Holder Name" value={cardName} onChange={(e) => setCardName(e.target.value)} required />
            <input className="input bg-gray-700 border-gray-600 text-white w-full p-2 rounded" placeholder="Last 4 Digits" maxLength="4" value={cardLast4} onChange={(e) => setCardLast4(e.target.value.replace(/[^0-9]/g, ''))} required />
            <input className="input bg-gray-700 border-gray-600 text-white w-full p-2 rounded" placeholder="Balance (e.g., 50000)" type="number" value={cardBalance} onChange={(e) => setCardBalance(e.target.value)} required />
            <select className="input bg-gray-700 border-gray-600 text-white w-full p-2 rounded appearance-none" value={cardType} onChange={(e) => setCardType(e.target.value)} required>
              <option value="VISA">VISA</option>
              <option value="MASTERCARD">MASTERCARD</option>
              <option value="RUPAY">RUPAY</option>
              <option value="AMEX">AMEX</option>
            </select>

            <div className="flex justify-end space-x-3 mt-4">
              <button type="button" onClick={onClose} className="px-4 py-2 bg-gray-600 text-white rounded hover:bg-gray-500">Cancel</button>
              <button type="submit" className="px-4 py-2 bg-lime-500 text-gray-900 font-semibold rounded hover:bg-lime-400">Add Card</button>
            </div>
          </form>
        </div>
      </div>
    );
  };

  function AccountsCardPanel() {
    const [cards, setCards] = useState([]);
    const [currentCardIndexLocal, setCurrentCardIndexLocal] = useState(0);
    const [isLoading, setIsLoading] = useState(true);
    const [isModalOpen, setIsModalOpen] = useState(false);

    useEffect(() => {
      let mounted = true;
      (async () => {
        setIsLoading(true);
        const fetched = await fetchCardsFromService();
        if (mounted) {
          setCards(fetched);
          setIsLoading(false);
        }
      })();
      return () => { mounted = false; };
    }, []);

    const nextCard = () => {
      if (cards.length) setCurrentCardIndexLocal(i => (i + 1) % cards.length);
    };
    const prevCard = () => {
      if (cards.length) setCurrentCardIndexLocal(i => (i - 1 + cards.length) % cards.length);
    };

    const handleAddCard = async (newCard) => {
      try {
        await tryCall(() => API.post("/addcard", { name: newCard.name, type: newCard.type, lastdigit: newCard.last4, balance: newCard.balance }), {});
      } catch (e) {
        console.error("API add card failed:", e);
      }
      setCards(prev => [...prev, newCard]);
      setCurrentCardIndexLocal(cards.length); // switch to newly added card
    };

    const currentCard = cards.length > 0 ? cards[currentCardIndexLocal] : null;

    if (isLoading) return (<div className="bg-gray-800 rounded-lg p-4 shadow-xl w-full lg:w-1/3 min-h-[350px] flex items-center justify-center"><p className="text-lime-300">Loading Cards...</p></div>);

    return (
      <div className="bg-gray-800 rounded-lg p-6 shadow-2xl border border-gray-700 w-full lg:w-1/3 min-h-[250px] flex flex-col">
        <div className="flex justify-between items-center mb-3">
          <h2 className="text-lg font-bold text-lime-300 mb-3">Accounts & Cards</h2>
          <button onClick={() => setIsModalOpen(true)} className="px-4 py-2 bg-lime-500 text-gray-900 font-bold rounded-lg hover:bg-lime-400 transition shadow-lg text-sm flex items-center space-x-1 flex-shrink-0">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4"></path></svg>
            <span>Add New Card</span>
          </button>
        </div>

        <div className="relative flex flex-col items-center flex-grow">
          {currentCard ? (
            <>
              <div className="flex justify-between w-full max-w-xs mb-4">
                <div className="text-left">
                  <label className="block text-xs font-medium text-gray-400 mb-0.5">Monthly Income 💰</label>
                  <p className="text-lg font-bold text-lime-300">₹{(currentCard.monthlyIncome || 0).toLocaleString('en-IN')}</p>
                </div>
                <div className="text-right">
                  <label className="block text-xs font-medium text-gray-400 mb-0.5">Monthly Expense 💸</label>
                  <p className="text-lg font-bold text-red-400">₹{(currentCard.monthlyExpense || 0).toLocaleString('en-IN')}</p>
                </div>
              </div>

              <div className={`w-full max-w-xs h-40 p-5 rounded-xl text-white shadow-2xl bg-gradient-to-br ${currentCard.color} transition-all duration-500 transform hover:scale-[1.02]`}>
                <div className="flex justify-between items-start text-sm">
                  <p className="text-2xl font-extrabold">₹{(currentCard.balance || 0).toLocaleString('en-IN')}</p>
                  <span className="font-bold text-xs bg-white/20 px-2 py-0.5 rounded-full backdrop-blur-sm">{currentCard.type}</span>
                </div>
                <div className="mt-8 text-left text-sm">
                  <p className="font-semibold">{currentCard.name}</p>
                  <p className="font-mono mt-1 tracking-widest">•••• {currentCard.last4}</p>
                </div>
              </div>

              <div className="flex items-center justify-between w-full max-w-[200px] mt-4">
                <button onClick={prevCard} className="p-2 rounded-full bg-gray-700 hover:bg-lime-500 hover:text-gray-900 text-white" disabled={cards.length <= 1}><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7"></path></svg></button>
                <span className="text-sm text-gray-400 font-semibold">{currentCardIndexLocal + 1} of {cards.length} Cards</span>
                <button onClick={nextCard} className="p-2 rounded-full bg-gray-700 hover:bg-lime-500 hover:text-gray-900 text-white" disabled={cards.length <= 1}><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7"></path></svg></button>
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center justify-center flex-grow w-full text-center">
              <p className="text-gray-400 text-lg mb-4">No accounts or cards linked yet.</p>
              <p className="text-gray-500">Click '+ Add New Card' to get started.</p>
            </div>
          )}
        </div>

        <AddCardModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} onAddCard={handleAddCard} />
      </div>
    );
  }

  const RecentTransactionsTable = ({ transactions, visibleTxns, currentTxnIndex, nextTxns, prevTxns, txnPerPage }) => {
    const isPrevDisabled = currentTxnIndex === 0;
    const isNextDisabled = currentTxnIndex + txnPerPage >= transactions.length;

    return (
      <div className="bg-gray-800 rounded-lg p-4 shadow-xl border border-gray-700 w-full lg:w-1/3 min-h-[350px]">
        <div className="flex justify-between items-center mb-2">
          <h4 className="text-lg font-bold text-lime-300">Recent Transactions</h4>
        </div>

        <div className="divide-y divide-gray-700 text-xs">
          <div className="min-h-[220px]">
            {visibleTxns.map((t) => (
              <div key={t.id} className="flex justify-between items-center py-2 hover:bg-gray-700/50 rounded-md px-1 transition">
                <div className="flex items-center space-x-2">
                  <div className="w-6 h-6 rounded-full bg-gray-700 flex items-center justify-center text-teal-400 text-xs font-bold">{t.category?.[0] || "?"}</div>
                  <div>
                    <p className="font-medium text-gray-200">{t.description || t.category}</p>
                    <p className="text-gray-400">{t.date}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className={`font-bold ${t.type?.toLowerCase() === "income" ? "text-green-400" : "text-red-400"}`}>₹{Number(t.amount).toLocaleString()}</p>
                </div>
              </div>
            ))}
            {!visibleTxns.length && <div className="py-4 text-center text-gray-500 text-xs">No transactions found in this range.</div>}
          </div>

          <div className="flex items-center justify-between w-full pt-3">
            <button onClick={prevTxns} disabled={isPrevDisabled} className={`p-1 rounded-full bg-gray-700 transition text-white ${isPrevDisabled ? "opacity-50 cursor-not-allowed" : "hover:bg-teal-400"}`}>
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7"></path></svg>
            </button>
            <span className="text-xs text-gray-400">{transactions.length > 0 ? `${Math.min(currentTxnIndex + 1, transactions.length)} - ${Math.min(currentTxnIndex + txnPerPage, transactions.length)} of ${transactions.length}` : "0 of 0"}</span>
            <button onClick={nextTxns} disabled={isNextDisabled} className={`p-1 rounded-full bg-gray-700 transition text-white ${isNextDisabled ? "opacity-50 cursor-not-allowed" : "hover:bg-teal-400"}`}>
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7"></path></svg>
            </button>
          </div>
        </div>
      </div>
    );
  };

  const VerticalAIPanel = ({ ai, handleViewDetails }) => (
    <div className="bg-gray-800 rounded-lg p-4 shadow-xl border border-gray-700 w-full lg:w-1/3">
      <div className="flex justify-between items-center mb-3">
        <h4 className="text-lg font-bold text-lime-300">AI Insights & Alerts</h4>
        <button onClick={handleViewDetails} className="px-4 py-2 bg-lime-500 text-gray-900 font-bold rounded-lg hover:bg-lime-400 transition shadow-lg text-sm flex items-center space-x-1">
          View Details
        </button>
      </div>

      <div className="mb-4">
        <h5 className="text-sm font-semibold text-yellow-400 mb-1">🚨 Important Alerts</h5>
        <ul className="text-xs text-gray-300 list-none p-0 space-y-1">
          {ai?.alerts?.length ? ai.alerts.map((a, i) => <li key={i} className="flex items-center"><span>•</span><span className="ml-1">{a}</span></li>) : <li className="text-gray-500">No immediate alerts.</li>}
        </ul>
      </div>

      <div className="mb-4 border-t border-gray-700/50 pt-3">
        <h5 className="text-sm font-semibold text-teal-400 mb-1">Risk Analysis</h5>
        <p className="text-xs text-gray-300">{ai?.risk_analysis ?? "Awaiting risk analysis data."}</p>
      </div>

      <div className="border-t border-gray-700/50 pt-3">
        <h5 className="text-sm font-semibold text-teal-400 mb-1">Budget Status</h5>
        <p className="text-xs text-gray-300">{ai?.budget_management ?? "Awaiting budget management data."}</p>
      </div>
    </div>
  );

  const VideoPlayerModal = () => {
    if (!selectedVideoUrl) return null;
    const lower = selectedVideoUrl.toLowerCase();
    const isMP4 = lower.endsWith(".mp4") || lower.includes("mp4");
    return (
      <div className="fixed inset-0 z-50 bg-black bg-opacity-90 flex items-center justify-center p-4" onClick={() => setSelectedVideoUrl(null)}>
        <div className="relative w-full max-w-4xl h-auto aspect-video rounded-xl shadow-2xl" onClick={(e) => e.stopPropagation()}>
          <button onClick={() => setSelectedVideoUrl(null)} className="absolute -top-10 right-0 text-white text-3xl font-bold p-2" aria-label="Close video player">&times;</button>
          {isMP4 ? (
            <video className="w-full h-full rounded-xl border-4 border-teal-400" src={selectedVideoUrl} controls autoPlay />
          ) : (
            <iframe className="w-full h-full rounded-xl border-4 border-teal-400" src={selectedVideoUrl + "?autoplay=1"} title="Training Video Player" frameBorder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen></iframe>
          )}
        </div>
      </div>
    );
  };

  /* --------------------------
     TAX DETAILS PANEL (updated)
     -------------------------- */
  const TaxDetailsPanel = () => {
    const [allRecords, setAllRecords] = useState([]);
    const [years, setYears] = useState([]);
    const [selectedYear, setSelectedYear] = useState("");
    const [record, setRecord] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const pickLowestEstimatedTax = (arr) => {
      if (!arr || !arr.length) return null;
      return arr.reduce((low, cur) => {
        if (!low) return cur;
        return (cur.estimated_tax ?? Infinity) < (low.estimated_tax ?? Infinity) ? cur : low;
      }, null);
    };

    useEffect(() => {
      let mounted = true;
      (async () => {
        setLoading(true);
        setError("");
        try {
          const resp = await tryCall(() => API.get("/taxrecords"), { data: { taxrecordDetails: [] } });
          const payload = resp?.data ?? resp ?? {};
          console.log(payload)
          const recs = payload?.taxrecordDetails ?? [];
          if (!mounted) return;
          setAllRecords(recs);
          const distinctYears = Array.from(new Set(recs.map(r => r.financial_year).filter(Boolean))).sort((a, b) => (a < b ? 1 : -1));
          if (!mounted) return;
          setYears(distinctYears);
          if (distinctYears.length > 0) setSelectedYear(prev => prev || distinctYears[0]);
        } catch (err) {
          console.error("fetchAll tax error", err);
          if (!mounted) return;
          setError("Failed to load tax records.");
        } finally {
          if (mounted) setLoading(false);
        }
      })();
      return () => { mounted = false; };
    }, []);

    useEffect(() => {
      if (!selectedYear) {
        setRecord(null);
        return;
      }
      let mounted = true;
      (async () => {
        setLoading(true);
        setError("");
        try {
          // Prefer server-side filtering if supported
          const resp = await tryCall(() => API.get("/taxrecords", { params: { financial_year: selectedYear } }), { data: { taxrecordDetails: [] } });
          const payload = resp?.data ?? resp ?? {};
          const recs = payload?.taxrecordDetails ?? [];
          if (recs.length > 0) {
            if (!mounted) return;
            setRecord(pickLowestEstimatedTax(recs));
            return;
          }
          // fallback to client-side
          const clientFiltered = (allRecords || []).filter((r) => r.financial_year === selectedYear);
          if (clientFiltered.length > 0) {
            if (!mounted) return;
            setRecord(pickLowestEstimatedTax(clientFiltered));
          } else {
            if (!mounted) return;
            setRecord(null);
          }
        } catch (err) {
          console.error("fetchForYear error", err);
          if (!mounted) return;
          setError("Failed to load tax details for the selected year.");
          setRecord(null);
        } finally {
          if (mounted) setLoading(false);
        }
      })();
      return () => { mounted = false; };
    }, [selectedYear, allRecords]);

    const buildRowsFromRecord = (rec) => {
      if (!rec) return { taxSavingOptions: [], otherDeductions: [], totals: {} };
      const num = (v) => (v === null || v === undefined ? 0 : Number(v));
      const taxSavingOptions = [
        { option: "Provident Fund", current: num(rec.provident_fund), suggested: num(rec.provident_fund) },
        { option: "ELSS Fund", current: num(rec.ELSS), suggested: num(rec.ELSS) },
        { option: "Insurance Policies", current: num(rec.medicalInsurance), suggested: num(rec.medicalInsurance) },
        { option: "NPS (80CCD-1b)", current: num(rec.NPS), suggested: num(rec.NPS) },
      ];
      const otherDeductions = [
        { exemption: "HRA", current: num(rec.HRA), suggested: num(rec.HRA) },
        { exemption: "Medical Insurance", current: num(rec.medicalInsurance), suggested: num(rec.medicalInsurance) },
      ];
      const totals = {
        totalAdmissible: num(rec.totalDeductions) || taxSavingOptions.reduce((s, i) => s + i.current, 0),
        totalAdmissibleSuggested: num(rec.totalDeductions) || taxSavingOptions.reduce((s, i) => s + i.suggested, 0),
        grandTotalCurrent: taxSavingOptions.reduce((s, i) => s + i.current, 0) + otherDeductions.reduce((s, i) => s + i.current, 0),
        grandTotalSuggested: taxSavingOptions.reduce((s, i) => s + i.suggested, 0) + otherDeductions.reduce((s, i) => s + i.suggested, 0),
      };
      return { taxSavingOptions, otherDeductions, totals };
    };

    const { taxSavingOptions, otherDeductions, totals } = buildRowsFromRecord(record ?? {});

    const renderRow = (item, isHeader = false) => (
      <div key={item.option || item.exemption || item.label} className={`grid grid-cols-3 gap-2 py-1 ${isHeader ? "bg-green-700/80 font-bold text-white" : "text-gray-300 border-b border-gray-700"}`}>
        <div className={`pl-2 truncate ${isHeader ? "text-sm" : "text-xs"}`}>{item.option || item.exemption || item.label}</div>
        <div className="text-right pr-2 text-xs">₹{(item.current ?? 0).toLocaleString("en-IN")}</div>
        <div className="text-right pr-2 text-xs">₹{(item.suggested ?? 0).toLocaleString("en-IN")}</div>
      </div>
    );

    return (
      <div className="p-3 bg-gray-900 min-h-screen text-gray-200 font-sans text-sm">
        <style>{scrollbarStyles}</style>
        <style>{datePickerStyles}</style>

        <div className="flex flex-wrap gap-2 mb-4 text-xs">
          <input type="date" value={dateRange.from} onChange={(e) => setDateRange({ ...dateRange, from: e.target.value })} className="date-input bg-gray-800 border border-gray-700 rounded-md p-1.5 focus:ring-teal-400 focus:border-teal-400 text-white" />
          <input type="date" value={dateRange.to} onChange={(e) => setDateRange({ ...dateRange, to: e.target.value })} className="date-input bg-gray-800 border border-gray-700 rounded-md p-1.5 focus:ring-teal-400 focus:border-teal-400 text-white" />
        </div>

        <div className="flex flex-col lg:flex-row gap-4 mb-4">
          <BudgetSummaryPanel chartData={summary.chartData} />

          <div className="bg-gray-800 rounded-lg p-4 shadow-xl border border-gray-700 w-full lg:w-1/3 min-h-[350px]">
            <h4 className="text-lg font-bold text-lime-300 mb-3">Spending vs. Budget</h4>
            <div className="w-full h-[280px]">
              {summary.chartData?.length ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={summary.chartData} margin={{ top: 5, right: 5, left: -10, bottom: 5 }}>
                    <XAxis dataKey="name" tick={{ fill: "#e8ffe8", fontSize: 9 }} angle={-45} textAnchor="end" height={40} />
                    <YAxis tick={{ fill: "#e8ffe8", fontSize: 9 }} />
                    <Tooltip content={<CustomTooltip />} cursor={false} />
                    <Bar dataKey="expense" name="Expense" fill="#f87171" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="budget" name="Budget Cap" fill="#34d399" radius={[4, 4, 0, 0]} />
                    <Legend wrapperStyle={{ paddingTop: '5px', fontSize: '10px' }} payload={[{ value: 'Expense', type: 'square', color: '#f87171' }, { value: 'Budget Cap', type: 'square', color: '#34d399' }]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : <div className="text-center py-12 text-gray-500 text-xs">No budget/expense data available.</div>}
            </div>
          </div>

          <AccountsCardPanel />
        </div>

        <div className="flex flex-col lg:flex-row gap-4 mb-4">
          <div className="bg-gray-800 rounded-lg p-4 shadow-xl border border-gray-700 w-full lg:w-1/3 min-h-[350px]">
            <h4 className="text-lg font-bold text-lime-300 mb-3">Spending Trend</h4>
            <div className="overflow-auto fancy-scrollbar">
              <div className="h-[280px] w-full">
                {summary.lineData?.length ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={summary.lineData} margin={{ top: 5, right: 5, left: -10, bottom: 10 }}>
                      <XAxis dataKey="date" tick={{ fill: "#e8ffe8", fontSize: 9 }} angle={-30} textAnchor="end" height={40} />
                      <YAxis tick={{ fill: "#e8ffe8", fontSize: 9 }} />
                      <Tooltip content={<TrendTooltip />} cursor={false} />
                      <Line type="monotone" dataKey="amount" stroke="#34d399" strokeWidth={2} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                ) : <div className="text-center py-12 text-gray-500 text-xs">No trend data available.</div>}
              </div>
            </div>
          </div>

          <RecentTransactionsTable transactions={filtered} visibleTxns={visibleTxns} currentTxnIndex={currentTxnIndex} nextTxns={nextTxns} prevTxns={prevTxns} txnPerPage={txnPerPage} />
          <VerticalAIPanel ai={ai} handleViewDetails={handleViewDetails} />
        </div>

        <div className="flex flex-col lg:flex-row gap-4 mb-4">
          <div className="bg-gray-800 rounded-lg p-4 shadow-xl border border-gray-700 w-full lg:w-2/3">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-lg font-bold text-lime-300">Tax Saving Investments</h2>
              <div className="flex items-center gap-2">
                <label className="text-xs text-gray-300">Financial Year:</label>
                <select value={selectedYear} onChange={(e) => setSelectedYear(e.target.value)} className="bg-gray-700 text-white text-xs rounded px-2 py-1" disabled={years.length === 0}>
                  {years.length === 0 ? <option>Loading...</option> : years.map((y) => <option key={y} value={y}>{y}</option>)}
                </select>
              </div>
            </div>

            {loading && <div className="text-sm text-gray-400 mb-2">Loading...</div>}
            {error && <div className="text-sm text-rose-400 mb-2">{error}</div>}
            {!loading && !record && <div className="text-sm text-gray-400 mb-2">No tax record found for the selected year.</div>}

            <div className="grid grid-cols-3 gap-2 py-1 mb-1 font-semibold text-xs text-gray-400 border-b border-gray-600">
              <div className="pl-2">Options</div>
              <div className="text-right pr-2">Current (₹)</div>
              <div className="text-right pr-2">Suggested (₹)</div>
            </div>

            <div className="mb-4">
              {taxSavingOptions.length > 0 ? (
                <>
                  {taxSavingOptions.map((item) => renderRow(item))}
                  {renderRow({ label: "Total Admissible", current: totals.totalAdmissible, suggested: totals.totalAdmissibleSuggested }, true)}
                </>
              ) : <div className="text-xs text-gray-400 py-2">No tax saving items available.</div>}
            </div>

            <h2 className="text-lg font-bold text-white mb-3">Other Deductions</h2>
            <div className="grid grid-cols-3 gap-2 py-1 mb-1 font-semibold text-xs text-gray-400 border-b border-gray-600">
              <div className="pl-2">Exemption</div>
              <div className="text-right pr-2">Current (₹)</div>
              <div className="text-right pr-2">Suggested (₹)</div>
            </div>

            <div className="mb-4">
              {otherDeductions.length > 0 ? (
                <>
                  {otherDeductions.map((item) => renderRow(item))}
                  {renderRow({ label: "Total", current: totals.grandTotalCurrent, suggested: totals.grandTotalSuggested }, true)}
                </>
              ) : <div className="text-xs text-gray-400 py-2">No other deductions available.</div>}
            </div>

            {record && (
              <div className="text-xs text-gray-400 mt-2">
                <div>Selected regime: <span className="text-white">{record.regime ?? "N/A"}</span></div>
                <div>Estimated tax: <span className="text-white">₹{(record.estimated_tax ?? 0).toLocaleString("en-IN")}</span></div>
              </div>
            )}
          </div>

          <div className="bg-gray-800 rounded-lg p-4 shadow-xl border border-gray-700 w-full lg:w-1/3">
            <h4 className="text-lg font-bold text-lime-300 mb-3">Training Videos & Resources</h4>
            <div className="flex flex-col space-y-3 pb-1 overflow-y-auto max-h-[300px]">
              {videoResources.map((v, i) => (
                <div key={i} onClick={() => setSelectedVideoUrl(v.url)} className="flex items-center space-x-2 cursor-pointer hover:bg-gray-700/50 rounded-md p-1 transition">
                  <img src={v.img} alt={v.title} className="w-16 h-10 object-cover rounded text-xs" onError={(e) => { e.target.onerror = null; e.target.src = `https://placehold.co/64x40/1e293b/ffffff?text=${encodeURIComponent(v.title.substring(0, 5))}`; }} />
                  <p className="text-xs font-semibold text-gray-300 truncate">{v.title}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        <VideoPlayerModal />
        <DetailedInsightsModal show={showDetailsModal} onClose={() => setShowDetailsModal(false)} insights={ai} />
      </div>
    );
  };

  // top-level render uses TaxDetailsPanel as main content
  return <TaxDetailsPanel />;
}
