Use FinanceDB

CREATE TABLE tax_slabs (
    id INT IDENTITY(1,1) PRIMARY KEY,
    regime NVARCHAR(10) CHECK (regime IN ('old','new')) NOT NULL,
    min_income DECIMAL(15,2) NOT NULL,
    max_income DECIMAL(15,2) NOT NULL,
    rate DECIMAL(5,2) NOT NULL  -- percentage (e.g., 5.00, 20.00)
);
GO
