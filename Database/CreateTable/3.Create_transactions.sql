Use FinanceDB


CREATE TABLE transactions (
    id INT IDENTITY(1,1) PRIMARY KEY,
    user_id INT NOT NULL,
    category_id INT,
    amount DECIMAL(12,2) NOT NULL,
    type NVARCHAR(10) CHECK (type IN ('income','expense')) NOT NULL,
    date NVARCHAR(255) NOT NULL,
    description NVARCHAR(255),
    created_at DATETIME DEFAULT GETDATE(),

    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (category_id) REFERENCES categories(id)
);
GO

CREATE INDEX idx_transactions_userid ON transactions(user_id);
CREATE INDEX idx_transactions_date ON transactions(date);
GO
