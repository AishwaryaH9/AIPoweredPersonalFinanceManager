
// Mock data for offline UI demo and when backend is unavailable
const transactions = [
  { id: 1, date: '2025-10-01', category: 'Groceries', amount: 1200, type: 'expense' },
  { id: 2, date: '2025-10-03', category: 'Utilities', amount: 2500, type: 'expense' },
  { id: 3, date: '2025-10-05', category: 'Salary', amount: 75000, type: 'income' },
  { id: 4, date: '2025-10-07', category: 'Dining', amount: 800, type: 'expense' },
  { id: 5, date: '2025-10-09', category: 'Transport', amount: 320, type: 'expense' },
];

const categories = ['Groceries','Utilities','Dining','Transport','Entertainment','Salary'];

const aiSuggestions = { summary: "We detected a recurring increase in Dining expenses. Consider setting a monthly cap of ₹2,000." };

export { transactions, categories, aiSuggestions };
