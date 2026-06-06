from flask import Flask, request, jsonify
from flask_sqlalchemy import SQLAlchemy
from werkzeug.security import generate_password_hash, check_password_hash
from flask_jwt_extended import JWTManager, create_access_token, jwt_required, get_jwt_identity
from datetime import datetime
from io import TextIOWrapper
import pyodbc
import csv
import pickle
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.calibration import CalibratedClassifierCV
from sklearn.pipeline import Pipeline
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import LabelEncoder
from sklearn.metrics import classification_report, accuracy_score
from datetime import timedelta
from sqlalchemy import func, text
from datetime import datetime
from flask_cors import CORS
from dotenv import load_dotenv
from openai import OpenAI
import os
import fitz
import numpy as np
import re
import json
from datetime import date
import re
from typing import Optional, Dict, Any, List, Tuple
import joblib
from pathlib import Path

app = Flask(__name__)
CORS(app)  # Enable CORS for all routes and origins

MODEL_PATH = Path("model.pkl")
REPORT_PATH = Path("train_report.txt")


# Load trained model
#with open("model.pkl", "rb") as f:
#   vectorizer, model = pickle.load(f)
        

# Load env
load_dotenv()
api_key = os.getenv("OPENAI_API_KEY")
if not api_key:
    raise ValueError("OPENAI_API_KEY is missing in .env file or environment variables")

# ---------- DB CONFIG ----------
app.config['SQLALCHEMY_DATABASE_URI'] = "mssql+pyodbc://sa:Password!23@FinIQ1093\\SQL_2019/FinanceDB?driver=ODBC+Driver+17+for+SQL+Server"
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
app.config['JWT_SECRET_KEY'] = "secretkey"

db = SQLAlchemy(app)
jwt = JWTManager(app)


# ---------- MODELS ----------

class User(db.Model):
    __tablename__ = 'users'
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120))
    email = db.Column(db.String(120), unique=True)
    phone = db.Column(db.String(20))
    password = db.Column(db.String(200))

class Category(db.Model):
    __tablename__ = 'categories'
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(50))
    type = db.Column(db.String(50))

class Transaction(db.Model):
    __tablename__ = 'transactions'
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer)
    category_id = db.Column(db.Integer)
    amount = db.Column(db.Float)
    type = db.Column(db.String(10))  # 'income' or 'expense'
    date = db.Column(db.Date)
    description = db.Column(db.String(200))

class Budget(db.Model):
    __tablename__ = 'budgets'
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer)
    category_id = db.Column(db.Integer)
    monthly_cap = db.Column(db.Float)
    month = db.Column(db.String(20))
    year = db.Column(db.String(20))


class CardDetails(db.Model):
    __tablename__ = 'cardDetails'
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer)
    name = db.Column(db.String(50))
    type = db.Column(db.String(50))
    lastdigit = db.Column(db.String(10))
    balance = db.Column(db.Float)

class TaxRecord(db.Model):
    __tablename__ = 'taxrecords'
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer)
    financial_year = db.Column(db.String(20))
    regime = db.Column(db.String(10))
    taxable_income = db.Column(db.Float)
    estimated_tax = db.Column(db.Float)
    provident_fund = db.Column(db.Float)
    ELSS = db.Column(db.Float)
    insurancePolicy = db.Column(db.String(100))
    NPS = db.Column(db.Float)
    HRA = db.Column(db.Float)
    medicalInsurance = db.Column(db.Float)
    totalDeductions = db.Column(db.Float)
    suggestions = db.Column(db.String(1000))
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    

class TaxSlab(db.Model):
    __tablename__ = 'tax_slabs'
    id = db.Column(db.Integer, primary_key=True)
    regime = db.Column(db.String(10))       # 'old' or 'new'
    min_income = db.Column(db.Float)
    max_income = db.Column(db.Float)
    rate = db.Column(db.Float)              # percentage (e.g. 5, 10, 20)

class AIInsights(db.Model):
    __tablename__ = 'AIinsights'
    id = db.Column(db.Integer, primary_key=True)
    # Corrected 'propmt' to 'prompt'
    prompt = db.Column(db.String(500))      
    # Harmonized to 'summary' to match usage in ai_suggestions()
    summary = db.Column(db.String(5000))
    fromdate = db.Column(db.DateTime, default=datetime.utcnow)
    todate = db.Column(db.DateTime, default=datetime.utcnow)             # percentage (e.g. 5, 10, 20)


# ---------- AUTHENTICATION ----------

@app.route('/auth/signup', methods=['POST'])
def signup():
    data = request.json
    hashed_pw = generate_password_hash(data['password'])
    new_user = User(name=data['name'], email=data['email'], phone=data['phone'], password=hashed_pw)
    db.session.add(new_user)
    db.session.commit()
    token = create_access_token(identity=str(new_user.id))
    return jsonify({"message": "User created", "token": token})



@app.route("/auth/protected", methods=["GET"])
@jwt_required()
def protected():
    current_user_identity = get_jwt_identity()
    return jsonify(logged_in_as=current_user_identity), 200




@app.route('/auth/login', methods=['POST'])
def login():
    data = request.json
    user = User.query.filter_by(email=data['email']).first()
    if not user or not check_password_hash(user.password, data['password']):
        return jsonify({"error": "Invalid credentials"}), 401
    token = create_access_token(identity=str(user.id))
    return jsonify({
        "token": token,
        "user": {"id": user.id, "name": user.name, "email": user.email}
    })

def get_user_by_email(email: str):
    """Fetch user record by email address."""
    user = User.query.filter(
                db.func.lower(User.email) == email.lower()
            ).first()
    return user

@app.route('/auth/request-password-reset', methods=['POST'])
def request_reset():
    data = request.json
    return jsonify({"message": "Password reset link sent"})

@app.route('/auth/reset-password', methods=['POST'])
def reset_password():
    data = request.json
    return jsonify({"message": "Password reset successful"})


#---------CardDetails----------------
@app.route('/carddetails', methods=['GET'])
@jwt_required()
def get_carddetails():
    user_id = get_jwt_identity()
    carddetails = CardDetails.query.all()
    result = []
    for c in carddetails:
        result.append({
            "name": c.name,
            "type":c.type,
            "lastdigit":c.lastdigit,
            "balance":c.balance,
            "monthlyIncome":150000,
            "monthlyExpense":10000
            
        })
    return jsonify({"cardDetails": result})



@app.route('/addcard', methods=['POST'])
@jwt_required()
def addcard():
    user_id = get_jwt_identity()
    data = request.json
    if not data:
        return jsonify({"message": "Invalid request body"}), 400

    new_card = CardDetails(
        user_id=user_id,
        name=data['name'],
        type=data['type'],
        lastdigit=data['lastdigit'],
        balance=data['balance']
    )
    db.session.add(new_card)
    db.session.commit()
    return jsonify({"message": "Card Details added"})

#----------Categories-----------------

@app.route('/categories', methods=['GET'])
@jwt_required()
def get_categories():
    user_id = get_jwt_identity()
    categories = Category.query.all()
    result = []
    for c in categories:
        result.append({
            "name": c.name,
            "type":c.type
        })
    return jsonify({"categorydetails": result})


@app.route('/budget/getmonthlybudget', methods=['POST'])
@jwt_required()
def get_monthlybudget():
    user_id = get_jwt_identity()
    data = request.json
    print(data['month'])
    print(data['year'])
    budget = Budget.query.filter(Budget.user_id == user_id,
                Budget.month == data['month'],
                Budget.year == data['year']
            ).all()
    result = []
    for b in budget:
        cat = Category.query.get(b.category_id)
        result.append({
            "monthly_cap": b.monthly_cap,
            "category": cat.name if cat else None,
            "category_id":b.category_id
        })
    return jsonify({"budgetdetails": result})




# ---------- TRANSACTIONS ----------

@app.route('/transactions/addtransaction', methods=['POST'])
@jwt_required()
def add_transaction():
    data = request.json
    if not data:
        return jsonify({"message": "Invalid request body"}), 400

    user_id = get_jwt_identity()
    #user_id = 3
    category = Category.query.filter(
                db.func.lower(Category.name) == data['category'].lower()
            ).first()
    new_txn = Transaction(
        user_id=user_id,
        category_id=category.id,
        amount=data['amount'],
        type=detect_debit_credit(data['description']),
        date=datetime.strptime(data['date'], '%Y-%m-%d'),
        description=data['description']
    )
    db.session.add(new_txn)
    db.session.commit()
    return jsonify({"message": "Transaction added"})


@app.route('/transactions/importOld', methods=['POST'])
@jwt_required()
def import_transactionsOld():
    """
    Import transactions from CSV and automatically create missing categories.
    Expected CSV columns: category, amount, type, date, description
    """
    
    user_id = get_jwt_identity()

    if 'file' not in request.files:
        return jsonify({"message": "No file uploaded"}), 400

    file = request.files['file']
    if not file.filename.endswith('.csv'):
        return jsonify({"message": "Invalid file format. Only CSV allowed"}), 400

    csv_file = TextIOWrapper(file, encoding='utf-8')
    reader = csv.DictReader(csv_file)

    imported_count = 0
    created_categories = []
    failed_rows = []

    for row in reader:
        try:
            category_name = row.get('category', '').strip()
            if not category_name:
                
                failed_rows.append({"row": row, "reason": "Missing category name"})
                continue

            # Check if category exists (case-insensitive)
            category = Category.query.filter(
                db.func.lower(Category.name) == category_name.lower()
            ).first()

            # If not, create it automatically
            if not category:
                category = Category(name=category_name)
                db.session.add(category)
                db.session.flush()  # Get new category.id before commit
                created_categories.append(category_name)

            # Validate type field
            txn_type = row.get('type', '').lower()
            if txn_type not in ['income', 'expense']:
                failed_rows.append({"row": row, "reason": "Invalid type"})
                continue

            transaction = Transaction(
                user_id=user_id,
                category_id=category.id,
                amount=float(row.get('amount')),
                type=txn_type,
                date=row.get('date'),
                description=row.get('description')
            )
            db.session.add(transaction)
            imported_count += 1

        except Exception as e:
            failed_rows.append({"row": row, "reason": str(e)})

    db.session.commit()

    response = {
        "message": f"{imported_count} transactions imported successfully.",
        "new_categories_added": list(set(created_categories)),
        "failed_rows": failed_rows
    }

    return jsonify(response), 201


def extract_transactions_from_pdf(file):
    """
    Extract date, description, and amount from structured bank/GPay PDF.
    Works with multi-line transactions like:
    01 Aug, 2025  Paid to Akash akash  ₹3,767
    09:04 AM  UPI Transaction ID: 15573434378234
               PaidbyKotakMahindraBank343094
    """
    transactions = []

    # --- Read text ---
    doc = fitz.open(stream=file.read(), filetype="pdf")
    text = ""
    for page in doc:
        text += page.get_text("text") + "\n"

    # --- Clean Unicode symbols ---
    text = (text.replace("\u20b9", "₹")
                .replace("\u202f", " ")
                .replace("\xa0", " ")
                .replace("\ufdfd", "₹")
                .replace("`", "₹"))

    # --- Split lines ---
    lines = [line.strip() for line in text.split("\n") if line.strip()]

    # --- Define patterns ---
    date_pattern = (
        r"(\b\d{1,2}[-/]\d{1,2}[-/]\d{2,4}\b|"     
        r"\b\d{1,2}\s*[A-Za-z]{3,9},?\s*\d{2,4}\b|" 
        r"\b\d{4}-\d{2}-\d{2}\b)"
    )
    amount_pattern = r"(₹|Rs\.?|INR)\s*([\d,]+(?:\.\d{1,2})?)"

    # --- Step 1: group lines into transaction blocks ---
    blocks = []
    current_block = []

    for line in lines:
        if re.search(date_pattern, line):
            if current_block:
                blocks.append("\n".join(current_block))
                current_block = []
        current_block.append(line)

    if current_block:
        blocks.append("\n".join(current_block))
    print("block")
    print(blocks)

    

    # --- Step 2: extract details from each block ---
    for block in blocks:
        print("Inside Blocks")
        lines_in_block = block.split("\n")
        print(lines_in_block)
        # Find first line with date + amount
        first_line = lines_in_block[0]
        #print(first_line)
        date_match = re.search(date_pattern, block)
        amount_match = re.search(amount_pattern, block)
        
        if not (date_match and amount_match):
            continue

        date_str = date_match.group(1)
        amount_str = amount_match.group(2)
        print(date_str)
        print(amount_str)

        # Parse date safely
        txn_date = None
        for fmt in ("%d-%m-%Y", "%d/%m/%Y", "%d-%b-%y", "%d-%b-%Y",
                    "%d %b, %Y", "%d %b %Y", "%d %B, %Y", "%Y-%m-%d"):
            try:
                txn_date = datetime.strptime(date_str.strip(), fmt).date()
                break
            except:
                continue
        if not txn_date:
            continue

        # Parse amount
        try:
            amount = float(amount_str.replace(",", ""))
        except ValueError:
            continue

        temp = re.sub(date_pattern, "", block)
        temp = re.sub(amount_pattern, "", temp)
        description = lines_in_block[2]
        #description = temp.strip()


        
        print(description)

        # Determine type (basic logic)
        txn_type = "income" if any(k in description.lower() for k in ["credited", "refund", "received"]) else "expense"

        transactions.append({
            "date": txn_date,
            "description": description,
            "amount": amount,
            "type": txn_type
        })

    print(f"✅ Extracted {len(transactions)} transactions")
    return transactions

@app.route('/transactions/import', methods=['POST'])
@jwt_required()
def import_transactions():
    """
    Import transactions from CSV or PDF.
    Auto-create missing categories.
    Category is predicted using a trained ML model.
    """
    user_id = get_jwt_identity()

    if 'file' not in request.files:
        return jsonify({"message": "No file uploaded"}), 400

    file = request.files['file']
    filename = file.filename.lower()

    imported_count = 0
    created_categories = []
    failed_rows = []
    transactions = []

    try:
        if filename.endswith('.csv'):
            csv_file = TextIOWrapper(file, encoding='utf-8')
            reader = csv.DictReader(csv_file)
            for row in reader:
                transactions.append({
                    'date': row.get('date'),
                    'description': row.get('description', ''),
                    'amount': float(row.get('amount', 0)),
                    'type': row.get('type', '').lower()
                    
                })
        elif filename.endswith('.pdf'):
            transactions = extract_transactions_from_pdf(file)
        else:
            return jsonify({"message": "Invalid file format. Only CSV or PDF allowed"}), 400

    except Exception as e:
        return jsonify({"message": f"Error reading file: {str(e)}"}), 500


    from_date = None
    to_date = None
    
    # Process and insert into DB
    for txn in transactions:
        try:
            description = txn['description']
            txn_type = txn['type']
            amount = txn['amount']
            date = txn['date']

            # Check for existing transaction (Duplicate Prevention)
            existing_transaction = Transaction.query.filter_by(
                user_id=user_id,
                amount=amount,
                date=date,
                description=description,
                type=txn_type
            ).first()

            if existing_transaction:
                failed_rows.append({"transaction": txn, "reason": "Duplicate transaction skipped"})
                continue # Skip to the next transaction

            current_date = date

            if from_date is None or current_date <= from_date:
                from_date = current_date
            
            # 3. Update the last_date (latest date)
            if to_date is None or current_date > to_date:
                to_date = current_date

            predictres= predict(description)
            data = json.loads(predictres.get_data(as_text=True))
            print(data["predicted_category"])
            predicted_category = data["predicted_category"]
            txn_type = data["transaction_type"]

            # Check if category exists
            category = Category.query.filter(
                db.func.lower(Category.name) == predicted_category.lower()
            ).first()

            # If not, create category automatically
            if not category:
                category = Category(name=predicted_category)
                db.session.add(category)
                db.session.flush()
                created_categories.append(predicted_category)

            # Create transaction
            transaction = Transaction(
                user_id=user_id,
                category_id=category.id,
                amount=amount,
                type=txn_type,
                date=date,
                description=description
            )
            db.session.add(transaction)
            imported_count += 1

        except Exception as e:
            failed_rows.append({"transaction": txn, "reason": str(e)})

    db.session.commit()

    response = {
        "message": f"{imported_count} transactions imported successfully.",
        "new_categories_added": list(set(created_categories)),
        "failed_rows": failed_rows,
        "fromdate": from_date,
        "todate": to_date
    }

    return jsonify(response), 201


@app.route('/transactions', methods=['GET'])
@jwt_required()
def get_transactions():
    user_id = get_jwt_identity()
    txns = Transaction.query.filter(Transaction.user_id == user_id).all()
    result = []
    for t in txns:
        cat = Category.query.get(t.category_id)
        result.append({
            "id": t.id,
            "category": cat.name if cat else None,
            "amount": t.amount,
            "type": t.type,
            "date": t.date.strftime('%Y-%m-%d'),
            "description": t.description
        })
    return jsonify({"transactiondetails": result})




@app.route('/transactions/<int:id>', methods=['PUT'])
@jwt_required()
def update_transaction(id):
    data = request.json
    txn = Transaction.query.get(id)
    if not txn:
        return jsonify({"error": "Transaction not found"}), 404
    txn.amount = data.get('amount', txn.amount)
    txn.description = data.get('description', txn.description)
    category = Category.query.filter(
                db.func.lower(Category.name) == data.get('category').lower()
            ).first()
    txn.category_id = category.id
    txn.date = datetime.strptime(data.get('date', txn.date.strftime('%Y-%m-%d')), '%Y-%m-%d')
    db.session.commit()
    return jsonify({"message": "Transaction updated"})

@app.route('/transactions/<int:id>', methods=['DELETE'])
@jwt_required()
def delete_transaction(id):
    txn = Transaction.query.get(id)
    if not txn:
        return jsonify({"error": "Transaction not found"}), 404
    db.session.delete(txn)
    db.session.commit()
    return jsonify({"message": "Transaction deleted"})

@app.route('/transactions/filter', methods=['GET'])
@jwt_required()
def filter_transactions():
    category = request.args.get('category')
    from_date = request.args.get('from')
    to_date = request.args.get('to')

    query = Transaction.query
    if category:
        cat = Category.query.filter_by(name=category).first()
        if cat:
            query = query.filter_by(category_id=cat.id)
    if from_date and to_date:
        query = query.filter(Transaction.date.between(from_date, to_date))

    txns = query.all()
    result = [{"id": t.id, "amount": t.amount, "type": t.type, "date": t.date.strftime('%Y-%m-%d')} for t in txns]
    return jsonify({"transactiondetails": result})

def make_calibrated(estimator, cv, method="sigmoid"):
    """Create CalibratedClassifierCV compatible with different sklearn versions."""
    sig = inspect.signature(CalibratedClassifierCV.__init__)
    if "estimator" in sig.parameters:
        return CalibratedClassifierCV(estimator=estimator, cv=cv, method=method)
    elif "base_estimator" in sig.parameters:
        return CalibratedClassifierCV(base_estimator=estimator, cv=cv, method=method)
    else:
        # fallback, let sklearn raise if unsupported
        return CalibratedClassifierCV(estimator=estimator, cv=cv, method=method)



@app.route('/model/trainmodel', methods=['POST'])
def trainModule():
    try:
        # optional JSON body: { "csv_path": "transactions.csv", "requested_cv": 3 }
        body = request.get_json(silent=True) or {}
        csv_path = body.get("csv_path", "transactions.csv")
        requested_cv = int(body.get("requested_cv", 3))

        if not os.path.exists(csv_path):
            return jsonify({"error": f"CSV not found at {csv_path}"}), 400

        df = pd.read_csv(csv_path)
        if "description" not in df.columns or "category" not in df.columns:
            return jsonify({"error": "CSV must contain 'description' and 'category' columns"}), 400

        # Preprocess
        df['description'] = df['description'].fillna("").astype(str).map(clean_text)
        df['category'] = df['category'].fillna("Miscellaneous").astype(str)

        # Diagnostics
        class_counts = df['category'].value_counts().to_dict()
        min_class_count = int(df['category'].value_counts().min())

        # Optional: merge ultra-rare classes into Miscellaneous to raise min count (uncomment if desired)
        # MIN_KEEP = 2
        # if min_class_count < MIN_KEEP:
        #     rare = df['category'].value_counts()[df['category'].value_counts() < MIN_KEEP].index.tolist()
        #     df['category'] = df['category'].apply(lambda x: 'Miscellaneous' if x in rare else x)
        #     class_counts = df['category'].value_counts().to_dict()
        #     min_class_count = int(df['category'].value_counts().min())

        X = df['description'].values
        y = df['category'].values

        le = LabelEncoder()
        y_enc = le.fit_transform(y)

        # dynamic test size so stratify works: ensure test_size * n_samples >= num_classes
        num_classes = len(np.unique(y_enc))
        n_samples = len(df)
        # compute minimal test_size needed to have at least one sample per class in test set
        min_test_size = num_classes / n_samples
        # pick a reasonable default (25%) but ensure >= min_test_size
        test_size = max(0.25, min_test_size)
        # also ensure test_size < 0.5 to keep enough training data
        test_size = min(test_size, 0.45)

        # Stratified split
        X_train, X_val, y_train, y_val = train_test_split(
            X, y_enc, test_size=test_size, stratify=y_enc, random_state=42
        )

        # Build base pipeline
        pipeline = Pipeline([
            ("tfidf", TfidfVectorizer(lowercase=True, ngram_range=(1,2), min_df=1, max_df=0.95)),
            ("clf", LogisticRegression(max_iter=2000, class_weight='balanced'))
        ])

        # Choose cv for calibration: must be <= min_class_count_in_train
        train_class_counts = pd.Series(y_train).value_counts()
        min_count_in_train = int(train_class_counts.min())

        chosen_cv = min(requested_cv, min_count_in_train) if min_count_in_train >= 2 else 0

        if chosen_cv >= 2:
            calibrator = make_calibrated(pipeline, cv=chosen_cv, method="sigmoid")
            calibrator.fit(X_train, y_train)
            final_model = calibrator
            used_calibration = True
        else:
            # Not enough samples for calibration — train pipeline directly
            pipeline.fit(X_train, y_train)
            final_model = pipeline
            used_calibration = False

        # Evaluate quickly
        y_pred = final_model.predict(X_val)
        acc = accuracy_score(y_val, y_pred)
        report = classification_report(y_val, y_pred, target_names=le.classes_, zero_division=0)

        # Save model + label encoder
        joblib.dump({"model": final_model, "label_encoder": le}, MODEL_PATH)

        # Save report
        with open(REPORT_PATH, "w", encoding="utf-8") as fh:
            fh.write(f"Accuracy: {acc}\n\nClass distribution (full): {class_counts}\n\n")
            fh.write(f"Train class counts: {train_class_counts.to_dict()}\n\n")
            fh.write(report)

        return jsonify({
            "message": "Model trained and saved",
            "accuracy": float(acc),
            "classes": le.classes_.tolist(),
            "class_counts": class_counts,
            "train_class_counts": train_class_counts.to_dict(),
            "test_size_used": test_size,
            "chosen_cv": int(chosen_cv),
            "used_calibration": used_calibration,
            "model_path": str(MODEL_PATH),
            "report_path": str(REPORT_PATH)
        })

    except Exception as e:
        # return full stack-like message (you can reduce verbosity in production)
        return jsonify({"error": str(e)}), 500



def detect_debit_credit(text: str) -> str:
    # keep your existing logic or a simple fallback:
    t = text.lower()
    if any(k in t for k in ["credited", "cr", "refund", "received", "inward"]):
        return "income"
    if any(k in t for k in ["paid to", "debited", "dr", "upi", "paid"]):
        return "expense"
    return "unknown"

def clean_text(text):
    text = text.lower()  # ensure case insensitivity
    text = re.sub(r'[^a-z\s]', '', text)  # keep only alphabets and spaces
    text = re.sub(r'\s+', ' ', text).strip()  # normalize spaces
    return text

# Simple rule map from keywords -> category (fallback)
KEYWORD_CATEGORY_MAP = {
    "salary": "Salary",
    "payroll": "Salary",
    "credit card": "Credit Card Payment",
    "grocery": "Groceries",
    "grocer": "Groceries",
    "pharmacy": "Pharmacy",
    "uber": "Transport",
    "ola": "Transport",
    "rent": "Rent",
    "electricity": "Utilities",
    "water": "Utilities",
    "dth": "Utilities",
    "netflix": "Entertainment",
    "amazon": "Shopping",
    "flipkart": "Shopping",
    "swiggy": "Food",
    "zomato": "Food",
}

def keyword_fallback(text: str, label_encoder: LabelEncoder):
    t = text.lower()
    for k, cat in KEYWORD_CATEGORY_MAP.items():
        if k in t:
            # return only if category exists in label encoder classes
            if cat in label_encoder.classes_:
                return cat
    return None


def predict(description):
        cleaned_desc = clean_text(description)
        txn_type = detect_debit_credit(cleaned_desc)

        # load model
        if not MODEL_PATH.exists():
            return jsonify({"error": "Model not found. Train first."}), 500

        obj = joblib.load(MODEL_PATH)
        model = obj["model"]
        le = obj["label_encoder"]

        # 1) Keyword fallback (explicit mapping) — strong signal first
        kb_cat = keyword_fallback(cleaned_desc, le)
        if kb_cat:
            return jsonify({
                "description": description,
                "cleaned_description": cleaned_desc,
                "transaction_type": txn_type,
                "predicted_category": kb_cat,
                "confidence": 1.0,
                "method": "keyword_fallback"
            })

        # 2) ML prediction
        X_new = [cleaned_desc]
        proba = model.predict_proba(X_new)  # shape (1, n_classes)
        best_idx = np.argmax(proba, axis=1)[0]
        best_proba = float(proba[0, best_idx])
        pred_label_enc = model.predict(X_new)[0]
        pred_category = le.inverse_transform([pred_label_enc])[0]

        # If model confidence is too low, fallback to 'Miscellaneous'
        CONFIDENCE_THRESHOLD = 0.10   # tune as needed
        if best_proba < CONFIDENCE_THRESHOLD:
            pred_category = "Miscellaneous"

        

        return jsonify({
            "description": description,
            "cleaned_description": cleaned_desc,
            "transaction_type": txn_type,
            "predicted_category": pred_category,
            "confidence": round(best_proba, 4),
            "method": "ml"
        })

@app.route('/predictcategory', methods=['POST'])
def predictcategory():
    try:
        payload = request.get_json() or {}
        description = payload.get("description", "")
        if not description:
            return jsonify({"error": "No transaction description provided"}), 400

        return predict(description)

    except Exception as e:
        return jsonify({"error": str(e)}), 500

    

# -----------------------
# Budgeting & Recommendations (simple heuristics)
# -----------------------
@app.route('/budgets', methods=['POST'])
@jwt_required()
def set_budget():
    user_id = get_jwt_identity()
    #current = user_by_identity()
    data = request.get_json()
    try:
        category = Category.query.filter(
                db.func.lower(Category.name) == data['category'].lower()
            ).first()
        category_id = category.id
        monthly_limit = float(data['monthly_limit'])
        month = int(data['month'])
        year = int(data['year'])
    except Exception as e:
        return jsonify({"error": "invalid payload", "details": str(e)}), 400
    b = Budget(user_id=user_id, category_id=category_id, monthly_cap=monthly_limit, month=month, year=year)
    db.session.add(b)
    db.session.commit()
    return jsonify({"message": "Budget set", "budget_id": b.id}), 201


@app.route('/budgets/compare/<int:month>/<int:year>', methods=['GET'])
@jwt_required()
def compare_budgets(month, year):
    current = user_by_identity()
    budgets = Budget.query.filter_by(user_id=current.id, month=month, year=year).all()
    out = []
    for b in budgets:
        # compute spent in that category this month
        start = date(year, month, 1)
        if month == 12:
            end = date(year + 1, 1, 1)
        else:
            end = date(year, month + 1, 1)
        spent = db.session.query(db.func.sum(Transaction.amount)).filter(
            Transaction.user_id == current.id,
            Transaction.category_id == b.category_id,
            Transaction.type == 'expense',
            Transaction.date >= start,
            Transaction.date < end
        ).scalar() or 0.0
        cat = Category.query.get(b.category_id)
        out.append({
            "category": cat.name if cat else None,
            "monthly_limit": b.monthly_limit,
            "spent": spent,
            "remaining": max(0, b.monthly_limit - spent)
        })
    return jsonify(out)

from flask import request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
# Assume Budget and Category are SQLAlchemy models and get_months_in_range is defined elsewhere

# --- Assumed Definitions for Context (Replace with your actual imports) ---
# class Budget:
#     # user_id, month, year, category_id, monthly_cap
#     pass
#
# class Category:
#     # id, name
#     pass
#
# def get_months_in_range(from_date, to_date):
#     """Returns a list of (month, year) tuples between the two dates."""
#     # Placeholder implementation - your actual function should be used
#     return [(9, 2024), (10, 2024), (11, 2024)]
# ------------------------------------------------------------------------


@app.route('/budgets/getbudget', methods=['POST'])
@jwt_required()
def get_budget():
    """
    Aggregates the total monthly_cap for each category across a specified date range.
    """
    user_id = get_jwt_identity()
    data = request.get_json()
    from_date = datetime.strptime(data['fromdate'], '%Y-%m-%d')
    to_date = datetime.strptime(data['todate'], '%Y-%m-%d')
    
    # Aggregation dictionary: {category_name: total_budget_amount}
    # This structure correctly uses the category name as the key and aggregates the total cap.
    combined_budgets_by_name = {}

    if not from_date or not to_date:
        return jsonify({"error": "Missing 'from' or 'to' date parameters"}), 400

    try:
        # get_months_in_range should parse dates and return iterable (e.g., [(9, 2024), (10, 2024)])
        month_year_pairs = get_months_in_range(from_date, to_date)
    except Exception:
        # Handle cases where the date utility fails due to bad input
        return jsonify({"error": "Invalid date format or range for calculation"}), 400

    # 1. Iterate over every month in the required range
    for month, year in month_year_pairs:
        # Retrieve all budget entries for the specific user, month, and year
        monthly_budgets = Budget.query.filter_by(
            user_id=user_id,
            month=month,
            year=year
        ).all()
        
    # 2. Iterate over the budgets found for this month and aggregate them
    for budget_entry in monthly_budgets:
        category_id = budget_entry.category_id
        monthly_cap = budget_entry.monthly_cap
            
        # Retrieve the Category name
        category = Category.query.get(category_id)
            
        if category:
            category_name = category.name
                
            # Safely get the current total (defaulting to 0) and add the new cap
            current_total = combined_budgets_by_name.get(category_name, 0)
            combined_budgets_by_name[category_name] = current_total + monthly_cap

    # 3. Format the final aggregated dictionary into a list of objects for JSON response
    result = []
    for category_name, total_amount in combined_budgets_by_name.items():
        result.append({
            "category_name": category_name,
            "total_budget": total_amount
        })
        
    # Return the aggregated results
    return jsonify({"budgets": result})


@app.route('/budgets/recommendations', methods=['GET'])
@jwt_required()
def budget_recommendations():
    """
    heuristic:
    - compute 3-month average expense per category and recommend 10% below average as starter budget
    """
    current = user_by_identity()
    today = datetime.utcnow().date()
    three_months_ago = today.replace(day=1) - timedelta(days=(data['NoOfMonth']*30))
    # group by category
    rows = db.session.query(
        Transaction.category_id,
        db.func.sum(Transaction.amount).label('total')
    ).filter(
        Transaction.user_id == current.id,
        Transaction.type == 'expense',
        Transaction.date >= three_months_ago
    ).group_by(Transaction.category_id).all()

    recs = []
    for r in rows:
        cat = Category.query.get(r.category_id)
        avg_monthly = r.total / 3.0
        recommended = round(avg_monthly * 0.9, 2)  # recommend 10% lower
        recs.append({
            "category_id": r.category_id,
            "category": cat.name if cat else None,
            "3_month_avg_monthly_spend": round(avg_monthly, 2),
            "recommended_monthly_budget": recommended
        })
    return jsonify({"recommendations": recs})


# -----------------------
# AI-Driven Insights (simple heuristics)
# -----------------------
@app.route('/insights/unusual-spending', methods=['POST'])
@jwt_required()
def unusual_spending():
    """
    Detect categories where this month's spending > 1.4 * average monthly spending (last 6 months).
    """
    data = request.json
    user_id = get_jwt_identity()
    #current = user_by_identity()
    today = datetime.utcnow().date()
    start_of_month = today.replace(day=1)
    six_months_ago = (start_of_month - timedelta(days=(data['NoOfMonth']*30)))
    six_months_ago = six_months_ago.strftime('%Y-%m-%d')
    start_of_month = start_of_month.strftime('%Y-%m-%d')
    today = today.strftime('%Y-%m-%d')
    
    # sum per category for last 6 months
    totals = db.session.query(
        Transaction.category_id,
        db.func.sum(Transaction.amount).label('total')
    ).filter(
        Transaction.user_id == user_id,
        Transaction.type == 'expense',
        Transaction.date >= six_months_ago,
        Transaction.date < start_of_month
    ).group_by(Transaction.category_id).all()

    avg_map = {r.category_id: (r.total / 6.0) for r in totals}

    # current month totals
    current_totals = db.session.query(
        Transaction.category_id,
        db.func.sum(Transaction.amount).label('total')
    ).filter(
        Transaction.user_id == user_id,
        Transaction.type == 'expense',
        Transaction.date >= start_of_month,
        Transaction.date <= today
    ).group_by(Transaction.category_id).all()
    

    alerts = []
    for r in current_totals:
        avg = avg_map.get(r.category_id, 0.0)
        if avg > 0 and r.total > 1.4 * avg:
            cat = Category.query.get(r.category_id)
            alerts.append(f"Spending on {cat.name if cat else 'Unknown'} is {round(((r.total/avg)-1)*100)}% higher than usual this month")
    return jsonify({"alerts": alerts})


# ---------- AI-POWERED INSIGHTS ----------
# ---------- AI-POWERED INSIGHTS ----------
@app.route('/insights/AI-Suggestions', methods=['POST'])
@jwt_required()
def ai_suggestions():
    """
    Generates personalized budgeting and savings suggestions using OpenAI.
    Summarizes recent transactions and budgets, then provides tailored advice.
    """
    try:
        data = request.json
        user_id = get_jwt_identity()
        client = OpenAI(api_key=api_key)
        
        # --- Date handling ---
        from_date = datetime.strptime(data['fromdate'], '%Y-%m-%d')
        to_date = datetime.strptime(data['todate'], '%Y-%m-%d')
        
        # Calculate approximate number of months for prompt
        noofmonths_raw = (to_date - from_date).days / 30
        noofmonths = round(noofmonths_raw)
        if noofmonths == 0: noofmonths = 1 # Prevent 0 months display
        
        # --- Transaction fetching and categorization (omitted for brevity, assume correct) ---
        txns = Transaction.query.filter(
            Transaction.user_id == user_id,
            Transaction.date >= from_date,
            Transaction.date <= to_date
        ).all()

        if not txns:
            return jsonify({"message": "No recent transactions found"}), 404

        spend_by_category = {}
        for t in txns:
            cat = Category.query.get(t.category_id)
            name = cat.name if cat else "Uncategorized"
            if t.type == "expense":
                spend_by_category[name] = spend_by_category.get(name, 0) + t.amount

        total_spent = sum(spend_by_category.values())
        top_category = max(spend_by_category, key=spend_by_category.get) if spend_by_category else "N/A"
        avg_spend = total_spent / max(1, len(spend_by_category))

        # --- Budget context (omitted for brevity, assume correct) ---
        month_year_pairs = get_months_in_range(from_date, to_date)
        combined_budgets = {}
        monthly_budgets = []
        for month, year in month_year_pairs:
             # Fetch all budgets for the month/year pair
            monthly_budgets.extend(Budget.query.filter_by(
                user_id=user_id, 
                month=month, 
                year=year
            ).all())
            
        for b in monthly_budgets:
            category_id = b.category_id
            combined_budgets[category_id] = combined_budgets.get(category_id, 0) + b.monthly_cap

        totalbudget = 0
        budget_summary = []
        for cat_id, total_cap in combined_budgets.items():
            cat = Category.query.get(cat_id)
            budget_summary.append({
                "category": cat.name if cat else f"Unknown (ID: {cat_id})",
                "period_cap": total_cap 
            })
            totalbudget += total_cap


        # --- Build prompt for AI ---
        prompt = f"""
        You are a personal finance assistant helping users improve budgeting.
        Analyze and summarize spending patterns.

        Last {noofmonths} total spend: ₹{total_spent:.2f}
        Average spend per category: ₹{avg_spend:.2f}
        Top spending category: {top_category}

        Category breakdown: {spend_by_category}
        Active budgets: {budget_summary}

        Provide:
        - Summary in plain English
        - 3 actionable saving/budgeting suggestions
        - If overspending detected, mention specific categories
        """

        # --- CACHING LOGIC FIX: Look up existing insight ---
        # FIX 1: Corrected model name from 'AIinsights' to 'AIInsights' (case sensitive)
        AIinsight = AIInsights.query.filter(
            AIInsights.prompt == prompt,
            AIInsights.fromdate == from_date,
            AIInsights.todate == to_date
        ).first()

        if AIinsight :
            # FIX 2: Corrected retrieval to use object attribute (AIinsight.summary) 
            # instead of list indexing ([0]) and the column name ('summary')
            ai_reply = AIinsight.summary
        else:
            # Call OpenAI GPT model
            response = client.chat.completions.create(
                model="gpt-4o-mini",  # or 'gpt-5' if available
                messages=[
                    {"role": "system", "content": "You are a helpful financial planning AI."},
                    {"role": "user", "content": prompt}
                ],
                temperature=0.4,
                max_tokens=500
            )

            ai_reply = response.choices[0].message.content

            # --- CACHING LOGIC FIX: Save new insight to DB ---
            # FIX 3: Corrected model instantiation name
            new_insight = AIInsights(
                prompt=prompt, 
                summary=ai_reply, 
                fromdate=from_date, 
                todate=to_date
            )
            db.session.add(new_insight)
            db.session.commit()
            
        # Extract structured data from the AI reply
        ai_details = extract_financial_data(ai_reply)
        
        # --- JSON RETURN FIX: Correcting dictionary keys to match extract_financial_data output ---
        return jsonify({
            # This is a high-level summary for the endpoint response
            "summary": f"Total spend ₹{total_spent:.2f}, top category: {top_category}", 
            
            # Using corrected keys from extract_financial_data function:
            "spending_summary": ai_details["spending_summary"], 
            "actionable_items": ai_details["actionable_items"],
            "overspending_detection": ai_details["overspending_detection"],
            "overspent_categories": ai_details["overspent_categories"]
        })

    except Exception as e:
        # Proper error handling
        print(f"Error in ai_suggestions: {e}")
        return jsonify({"error": str(e)}), 500

def extract_financial_data(text: str) -> Dict[str, Any]:
    """
    Extracts Spending Summary, Actionable Suggestions, and Overspending Detection
    from a structured text response using regular expressions based on the markdown headers (###).
    
    Args:
        text: The raw text output from the LLM.
        
    Returns:
        A dictionary containing the structured data.
    """
    
    # 1. Regex to find the three main sections
    # It looks for the headers and captures the content until the next header or end of string.
    
    # Extract Spending Summary
    summary_match = re.search(
        r"### (?:Spending\s*)?Summary\s*(.*?)(?=\s*### Actionable Saving/Budgeting Suggestions|\Z)",
        text, 
        re.DOTALL
    )
    summary = summary_match.group(1).strip() if summary_match else "N/A"

    # Extract Actionable Suggestions
    actions_match = re.search(
        r"### Actionable Saving/Budgeting Suggestions\s*(.*?)(?=\s*### Overspending Detection|\Z)",
        text, 
        re.DOTALL
    )
    action_text = actions_match.group(1).strip() if actions_match else "N/A"
    
    # Clean up and split Actionable Items into a list
    actionable_items = []
    if action_text != "N/A":
        # Find all numbered list items (1., 2., 3., etc.)
        # This captures the text following the number and bold text, removing the number/markdown.
        item_list = re.findall(r"\d+\.\s*\*\*(.*?)\*\*: (.*)", action_text)
        for title, detail in item_list:
            actionable_items.append({
                "title": title.strip(),
                "detail": detail.strip()
            })


    # Extract Overspending Detection
    overspending_match = re.search(
        r"### Overspending Detection\s*(.*?)\Z",
        text, 
        re.DOTALL
    )
    overspending_data = overspending_match.group(1).strip() if overspending_match else "N/A"
    
    # Optionally, extract the specific overspent categories (Miscellaneous, Health)
    categories_match = re.findall(r'\*\*(.*?)\*\*', overspending_data)
    
    
    return {
        "spending_summary": summary,
        "actionable_items": actionable_items,
        "overspending_detection": overspending_data,
        "overspent_categories": categories_match
    }

def get_months_in_range(start_date: date, end_date: date) -> list[tuple[int, int]]:
    """
    Generates a list of (month, year) tuples for every month 
    between and including the months of start_date and end_date.

    Args:
        start_date: The starting date object.
        end_date: The ending date object.

    Returns:
        A list of (month, year) tuples, e.g., [(10, 2025), (11, 2025), ...].
    """
    if start_date > end_date:
        # Handle cases where dates are provided in the wrong order
        start_date, end_date = end_date, start_date

    months = []
    
    # 1. Start the iteration at the first day of the start month
    current_date = date(start_date.year, start_date.month, 1)
    
    # 2. Determine the month/year to stop (first day of the end month)
    end_of_range = date(end_date.year, end_date.month, 1)
    
    # 3. Loop until the current month/year passes the end month/year
    while current_date <= end_of_range:
        
        # Add the current month and year (e.g., (10, 2025))
        months.append((current_date.month, current_date.year))
        
        # Move to the first day of the NEXT month
        if current_date.month == 12:
            # Roll over from December to January of the next year
            current_date = date(current_date.year + 1, 1, 1)
        else:
            # Increment the month within the same year
            current_date = date(current_date.year, current_date.month + 1, 1)
            
    return months



@app.route('/insights/suggestions', methods=['GET'])
@jwt_required()
def insights_suggestions():
    """
    Provide simple tips: if a category is >90% of budget, suggest reduce; general suggestions.
    """
    userid = get_jwt_identity()
    tips = []
    # Budget-adherence tips
    today = datetime.utcnow().date()
    month = today.month
    year = today.year
    budgets = Budget.query.filter_by(user_id=userid, month=month, year=year).all()
    for b in budgets:
        # compute spent
        start = date(year, month, 1)
        if month == 12:
            end = date(year+1, 1, 1)
        else:
            end = date(year, month+1, 1)
        spent = db.session.query(db.func.sum(Transaction.amount)).filter(
            Transaction.user_id == userid,
            Transaction.category_id == b.category_id,
            Transaction.type == 'expense',
            Transaction.date >= start,
            Transaction.date < end
        ).scalar() or 0.0
        print( b.monthly_cap)
        print(Category.query.get(b.category_id))
        print(spent)
        if spent > 0.9 * b.monthly_cap:
            cat = Category.query.get(b.category_id)
            if(cat == 'food'):
                tips.append("Prefer cooking at home to reduce dining expenses.")
            tips.append(f"You're close to budget limit for {cat.name if cat else 'Unknown'} {b.monthly_cap}. Consider reducing discretionary spends.")
    return jsonify({"tips": tips})


# ---------- TAX CALCULATION ----------





def process_form16_pdf(file):
    data = process_form16_and_extract_fields(file)
    slabs_obj = TaxSlab.query.all()

    # 2.FIX: Convert the list of objects into a Pandas DataFrame 🌟
    # We use a list comprehension to extract the relevant attributes from each object.
    slabs_data = [
        {'regime': s.regime, 'min_income': s.min_income, 'max_income': s.max_income, 'rate': s.rate}
        for s in slabs_obj
    ]
    slabs = pd.DataFrame(slabs_data)

    income = data['TotalTaxableIncome']

    print(income)

    old_slabs = slabs[slabs['regime'].str.lower() == 'old'].sort_values(by='min_income')
    new_slabs = slabs[slabs['regime'].str.lower() == 'new'].sort_values(by='min_income')

    
    old_tax = calculate_tax(income, old_slabs)
    new_tax = calculate_tax(income, new_slabs)

    
    data['OldRegimeTax'] = round(old_tax, 2)
    data['NewRegimeTax'] = round(new_tax, 2)
    data['BetterRegime'] = 'Old' if old_tax < new_tax else 'New'

    return data

try:
    from PIL import Image
    import pytesseract
    OCR_AVAILABLE = True
except Exception:
    OCR_AVAILABLE = False

# --------------------- Text extraction helpers ---------------------

def extract_text_with_fitz(file_stream) -> str:
    """
    Extract text from PDF using PyMuPDF (fitz). Returns concatenated page text.
    """
    file_stream.seek(0)
    doc = fitz.open(stream=file_stream.read(), filetype="pdf")
    pages = []
    for page in doc:
        pages.append(page.get_text())
    doc.close()
    text = "\n".join(pages)
    # normalize some whitespace
    text = text.replace('\xa0', ' ')
    text = re.sub(r'\r\n', '\n', text)
    text = re.sub(r'\n\s+', '\n', text)
    return text

def extract_text_with_ocr(file_stream) -> str:
    """
    Render pages to images and OCR each one using pytesseract.
    Requires Pillow and pytesseract installed and tesseract binary in PATH.
    """
    if not OCR_AVAILABLE:
        raise RuntimeError("OCR libraries not available (Pillow/pytesseract).")
    file_stream.seek(0)
    doc = fitz.open(stream=file_stream.read(), filetype="pdf")
    page_texts = []
    for page in doc:
        # render at higher resolution for better OCR
        mat = fitz.Matrix(2, 2)
        pix = page.get_pixmap(matrix=mat, alpha=False)
        img = Image.frombytes("RGB", [pix.width, pix.height], pix.samples)
        txt = pytesseract.image_to_string(img)
        page_texts.append(txt)
    doc.close()
    combined = "\n".join(page_texts)
    combined = combined.replace('\xa0', ' ')
    combined = re.sub(r'\s+', ' ', combined).strip()
    return combined

# --------------------- trimming logic ---------------------

def trim_between_annexure_and_verification(full_text: str) -> str:
    """
    Keep only the text between the first occurrence of 'Annexure - I' (or variants) and
    the first occurrence of 'Verification' (or variants). If headings not found,
    apply best-effort:
      - if Annexure not found, start from beginning
      - if Verification not found, go to end
    The match is case-insensitive and tolerant of spacing/dashes.
    """
    # normalize newlines for easier pattern search
    text = full_text

    # pattern for Annexure - I variants (Annexure - I, Annexure- I, Annexure -I, Annexure I, Annexure -  I)
    annexure_pattern = re.compile(r"annexure\s*[-\u2013\u2014]?\s*i\b", re.IGNORECASE)
    verification_pattern = re.compile(r"\bverification\b", re.IGNORECASE)

    start_idx = 0
    end_idx = len(text)

    m_ann = annexure_pattern.search(text)
    if m_ann:
        # start after the matched heading (we don't include the heading itself in cleaned text)
        start_idx = m_ann.end()
    # else keep start_idx = 0

    m_ver = verification_pattern.search(text, pos=start_idx)
    if m_ver:
        # end before the matched "Verification"
        end_idx = m_ver.start()

    cleaned = text[start_idx:end_idx].strip()
    # normalize whitespace (preserve newlines as single newlines)
    cleaned = re.sub(r'[ \t]+', ' ', cleaned)
    cleaned = re.sub(r'\n\s*\n+', '\n\n', cleaned)  # compress multiple blank lines
    cleaned = cleaned.strip()
    return cleaned

# --------------------- optional lightweight PII redaction ---------------------

PII_PATTERNS = [
    (re.compile(r"\b[A-Z]{5}\d{4}[A-Z]\b"), "[REDACTED_PAN]"),  # PAN
    (re.compile(r"\b\d{10}\b"), "[REDACTED_PHONE]"),            # 10-digit phone
    (re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b"), "[REDACTED_EMAIL]"),  # email
    (re.compile(r"\b\d{9,18}\b"), "[REDACTED_NUMBER]"),        # long numeric sequences
]

def redact_pii(text: str) -> str:
    t = text
    for pat, rep in PII_PATTERNS:
        t = pat.sub(rep, t)
    # redact explicit labeled Name/Address lines if present (simple heuristic)
    t = re.sub(r"(Employee\s*Name|Employee's\s*Name|Name)\s*[:\-]\s*[A-Za-z0-9,.\-/&\s]{1,120}", lambda m: m.group(1) + ": [REDACTED]", t, flags=re.I)
    t = re.sub(r"(Address|Residential Address|Office Address)\s*[:\-]\s*[A-Za-z0-9,.\-/&\s]{1,200}", lambda m: m.group(1) + ": [REDACTED]", t, flags=re.I)
    # normalize spaces
    t = re.sub(r'\s+', ' ', t).strip()
    return t

# --------------------- OpenAI prompt & call ---------------------

EXTRACTION_PROMPT_TEMPLATE = """
You are given cleaned textual content of a Form16 (Indian salary certificate).
Extract the following fields and return ONLY valid JSON with keys exactly as below (use null for missing values, and empty arrays if none) and for Suggestions field please suggestions to improve the tax saving
using multiple investments as alerts.
{{
  "GrossTotalIncome": null,
  "ProvidentFund": null,
  "ELSS": null,
  "InsurancePolicies": [ {{ "PolicyType": "", "Amount": null, "Notes": "" }} ],
  "NPS": null,
  "HRA": null,
  "MedicalInsurance": null,
  "TotalDeductions": null,
  "TotalTaxableIncome": null,
  "AssessmentYear":null,
  "Suggestions":null
}}

Rules:
1. Amounts should be integers (round if needed).
2. If multiple candidates exist, prefer values explicitly labelled in the text (e.g., "Gross total income", "Aggregate of deductible amount under Chapter VI-A", "Total taxable income").
3. Use null when a field is not present.
4. Return strictly valid JSON and nothing else.

---BEGIN CLEANED TEXT---
{cleaned_text}
---END CLEANED TEXT---
"""

def call_openai_extraction(cleaned_text: str, model: str = "gpt-4o-mini") -> dict:
    prompt = EXTRACTION_PROMPT_TEMPLATE.format(cleaned_text=cleaned_text)
    messages = [
        {"role": "system", "content": "You are a precise extraction assistant. Output only JSON."},
        {"role": "user", "content": prompt}
    ]
    client = OpenAI(api_key=api_key)
    # ChatCompletion call (adjust model to what you have access to)
    resp = client.chat.completions.create(
        model=model,
        messages=messages,
        max_tokens=800,
        temperature=0,
        n=1
    )
    out = resp.choices[0].message.content
    # extract JSON substring if model added commentary
    m = re.search(r"(\{[\s\S]*\})", out)
    if not m:
        raise RuntimeError("OpenAI response did not contain JSON. Raw response:\n" + out)
    parsed = json.loads(m.group(1))
    return parsed



# --------------------- main pipeline function ---------------------

def process_form16_and_extract_fields(file_stream,
                                                      ocr_if_scanned: bool = True,
                                                      redact_after_trim: bool = True,
                                                      openai_model: str = "gpt-4o-mini") -> dict:
    """
    1) Extract text (fitz). If PDF appears scanned and OCR allowed, use OCR instead.
    2) Trim everything before 'Annexure - I' and after 'Verification'.
    3) Optionally redact lightweight PII.
    4) Send to OpenAI to extract requested fields (JSON).
    """
    # 1) Extract text using fitz
    extracted = extract_text_with_fitz(file_stream)

    # If extracted text is very small and OCR is available, fallback to OCR
    if ocr_if_scanned and OCR_AVAILABLE:
        # heuristic: if we didn't find any comma-grouped number in extracted text and the extracted text is short,
        # it might be a scanned pdf
        if len(extracted) < 200 or len(re.findall(r"\d{1,3}(?:,\d{3})+", extracted)) == 0:
            try:
                ocr_text = extract_text_with_ocr(file_stream)
                if len(ocr_text) > len(extracted):
                    extracted = ocr_text
            except Exception:
                # if OCR fails, keep fitz text
                pass

    # 2) Trim between "Annexure - I" and "Verification"
    trimmed = trim_between_annexure_and_verification(extracted)

    # If trimming produced empty text, fallback to sending entire extracted text with a warning (but here we just fallback)
    if not trimmed or len(trimmed) < 20:
        # fallback: use full extracted text (but still redact if requested)
        trimmed = extracted

    # 3) Optional redaction
    if redact_after_trim:
        cleaned_for_model = redact_pii(trimmed)
    else:
        cleaned_for_model = trimmed
    

    # 4) Call OpenAI
    parsed = call_openai_extraction(cleaned_for_model, model=openai_model)
    print(parsed)
    return parsed

# Example usage:
# with open("form16.pdf", "rb") as f:
#     data = extract_form16_data(f)
#     print(data)

def calculate_tax(income, slabs):
    tax = 0.0
    for _, row in slabs.iterrows():
        min_inc = row['min_income']
        max_inc = row['max_income']
        rate = row['rate']

        if pd.isna(max_inc):
            max_inc = income

        if income > min_inc:
            taxable_amt = min(income, max_inc) - min_inc
            tax += taxable_amt * (rate / 100)
        else:
            break
    print(tax)
    return tax


@app.route('/taxes/calculateusingForm16', methods=['POST'])
@jwt_required()
def calculate_tax_from_form16():
    try:
        user_id = get_jwt_identity()

        if 'file' not in request.files:
            return jsonify({"message": "No file uploaded"}), 400

        file = request.files['file']
        filename = file.filename.lower()

        

        # Process Form 16 PDF to calculate taxes
        result = process_form16_pdf(file)
        
        print(result['Suggestions'])
        # Create two records for Old and New regime
        old_record = TaxRecord(
            user_id=user_id,
            financial_year=result['AssessmentYear'],
            regime="Old",
            taxable_income=result['TotalTaxableIncome'],
            estimated_tax=result['OldRegimeTax'],
            provident_fund=result['ProvidentFund'],
            ELSS=result['ELSS'],
            insurancePolicy=result['InsurancePolicies'],
            NPS=result['NPS'],
            HRA=result['HRA'],
            medicalInsurance=result['MedicalInsurance'],
            totalDeductions=result['TotalDeductions'],
            suggestions=", ".join(result["Suggestions"])
        )

        print(old_record)
        new_record = TaxRecord(
            user_id=user_id,
            financial_year=result['AssessmentYear'],
            regime="New",
            taxable_income=result['TotalTaxableIncome'],
            estimated_tax=result['NewRegimeTax'],
            provident_fund=result['ProvidentFund'],
            ELSS=result['ELSS'],
            insurancePolicy=result['InsurancePolicies'],
            NPS=result['NPS'],
            HRA=result['HRA'],
            medicalInsurance=result['MedicalInsurance'],
            totalDeductions=result['TotalDeductions'],
            suggestions=", ".join(result["Suggestions"])
        )

        print(old_record)


        
        
        db.session.add_all([old_record, new_record])
        db.session.commit()

        return jsonify({
            "message": "Tax calculated successfully",
            "data": result
        }), 200

    except Exception as e:
        db.session.rollback()
        return jsonify({"error": str(e)}), 500


@app.route('/taxes/calculate', methods=['POST'])
@jwt_required()
def calculate_tax_Manual():
    data = request.json
    user_id = get_jwt_identity()
    regime = data['regime']
    gross_income = data['gross_income']
    deductions = sum(data.get('deductions', {}).values())
    taxable_income = max(0, gross_income - deductions)

    slabs = TaxSlab.query.filter_by(regime=regime).order_by(TaxSlab.min_income).all()
    if not slabs:
        return jsonify({"error": "No tax slabs found in DB"}), 400

    tax = 0
    for slab in slabs:
        if taxable_income > slab.min_income:
            upper = min(taxable_income, slab.max_income)
            tax += (upper - slab.min_income) * (slab.rate / 100)
        else:
            break

    record = TaxRecord(
        user_id=user_id,
        financial_year=data['financial_year'],
        regime=regime,
        taxable_income=taxable_income,
        estimated_tax=tax
    )
    db.session.add(record)
    db.session.commit()

    return jsonify({
        "taxable_income": taxable_income,
        "estimated_tax": tax
    })


@app.route('/taxrecords', methods=['GET'])
@jwt_required()
def get_taxrecords():
    user_id = get_jwt_identity()
    
    # Subquery: for each year, get the minimum tax value
    subq = (
        db.session.query(
            TaxRecord.financial_year,
            db.func.min(TaxRecord.estimated_tax).label('min_tax')
        )
        .filter(TaxRecord.user_id == user_id)
        .group_by(TaxRecord.financial_year)
        .subquery()
    )

    # Join back: get the actual record with that min tax
    best_records = (
        db.session.query(TaxRecord)
        .join(subq, (TaxRecord.financial_year == subq.c.financial_year) &
                     (TaxRecord.estimated_tax == subq.c.min_tax))
        .filter(TaxRecord.user_id == user_id)
        .all()
    )
    result = []
    for t in best_records:
        print(t)
        result.append({
            "id": t.id,
            "financial_year": t.financial_year or [],
            "regime": t.regime or [],
            "taxable_income": t.taxable_income or 0,
            "estimated_tax": t.estimated_tax or 0,
            "provident_fund": t.provident_fund or 0,
            "ELSS":t.ELSS or 0,
            "NPS":t.NPS or 0,
            "HRA":t.HRA or 0,
            "medicalInsurance":t.medicalInsurance or 0,
            "totalDeductions":t.totalDeductions or 0,
            "suggestions":t.suggestions or []
        })
    return jsonify({"taxrecordDetails": result})




# ---------- MAIN ----------
if __name__ == '__main__':
    app.run(debug=True, use_reloader=False)
