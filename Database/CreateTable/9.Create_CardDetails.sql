Use FinanceDB
CREATE TABLE cardDetails (
    id INT IDENTITY(1,1) PRIMARY KEY,
	user_id int not null,
	name NVARCHAR(50) NOT NULL,
    type NVARCHAR(50) NOT NULL ,
	lastdigit NVARCHAR(10) NOT NULL, 
	balance float NOT NULL, 
);
GO
