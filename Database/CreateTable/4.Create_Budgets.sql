Use FinanceDB 

CREATE TABLE budgets (
    id INT IDENTITY(1,1) PRIMARY KEY,
    user_id INT NOT NULL,
    category_id INT NOT NULL,
    monthly_cap DECIMAL(12,2) NOT NULL,
    month INT NOT NULL, -- e.g. "2025-09"
	year INT NOT NULL,

    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (category_id) REFERENCES categories(id)
);
GO
