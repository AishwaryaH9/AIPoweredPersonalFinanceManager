

Use FinanceDB

CREATE TABLE reports (
    id INT IDENTITY(1,1) PRIMARY KEY,
    user_id INT NOT NULL,
    report_type NVARCHAR(50) NOT NULL,  -- e.g. 'income-vs-expense'
    format NVARCHAR(10),                -- pdf/csv
    file_path NVARCHAR(255),
    generated_at DATETIME DEFAULT GETDATE(),

    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
GO
