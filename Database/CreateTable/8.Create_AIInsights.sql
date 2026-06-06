Use FinanceDB
CREATE TABLE AIinsights (
    id INT IDENTITY(1,1) PRIMARY KEY,
    prompt NVARCHAR(max) NOT NULL ,
	summary NVARCHAR(max) NOT NULL,
	fromdate NVARCHAR(255) NOT NULL, 
	todate NVARCHAR(255) NOT NULL, 
);
GO
