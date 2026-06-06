Use FinanceDB

-- OLD REGIME
INSERT INTO taxslabs (regime, min_income, max_income, rate)
VALUES
('old', 0, 250000, 0),
('old', 250001, 500000, 5),
('old', 500001, 1000000, 20),
('old', 1000001, 99999999, 30);

-- NEW REGIME
INSERT INTO taxslabs (regime, min_income, max_income, rate)
VALUES
('new', 0, 300000, 0),
('new', 300001, 600000, 5),
('new', 600001, 900000, 10),
('new', 900001, 1200000, 15),
('new', 1200001, 1500000, 20),
('new', 1500001, 99999999, 30);
GO
