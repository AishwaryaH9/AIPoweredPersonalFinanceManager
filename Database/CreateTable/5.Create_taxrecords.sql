Use FinanceDB

CREATE TABLE taxrecords (
    id INT IDENTITY(1,1) PRIMARY KEY,
    user_id INT NOT NULL,
    financial_year NVARCHAR(10) NOT NULL,  -- e.g. "2025-26"
    regime NVARCHAR(10) CHECK (regime IN ('old','new')) NOT NULL,
    taxable_income DECIMAL(15,2),
    estimated_tax DECIMAL(15,2),
	provident_fund DECIMAL(15,2),
	ELSS DECIMAL(15,2),
	insurancePolicy NVARCHAR(100),
	NPS DECIMAL(15,2),
	HRA DECIMAL(15,2),
	medicalInsurance DECIMAL(15,2),
	totalDeductions DECIMAL(15,2),
	suggestions NVARCHAR(MAX),
    created_at DATETIME DEFAULT GETDATE(),

    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
GO
