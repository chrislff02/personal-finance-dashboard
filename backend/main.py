from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import pandas as pd

from database import (
    create_table,
    get_all_transactions,
    replace_transactions,
    add_transactions,
    update_transaction_category,
    normalize_stored_dates,
)
from dates import parse_date
from amounts import parse_amount
from categorize import categorize_transaction, CATEGORIES

# Data models

class Transaction(BaseModel):
    id: int
    date: str
    description: str
    category: str
    amount: float


class CategoryUpdate(BaseModel):
    category: str

# FASTAPI setup

app = FastAPI()

# Create transactions table when backend starts
create_table()

# Convert dates saved by earlier versions to YYYY-MM-DD
normalize_stored_dates()


# CORS configurations

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "https://personal-finance-dashboard-iota-six.vercel.app",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Basic API routes

@app.get("/")
def read_root():
    return {"message": "Personal Finance API is running"}


@app.get("/transactions", response_model=list[Transaction])
def get_transactions():
    return get_all_transactions()

# CSV upload

@app.post("/upload")
async def upload_csv(
    file: UploadFile = File(...),
    mode: str = "replace",
):
    # Make sure uploaded file is a CSV
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(
            status_code=400,
            detail="Please upload a CSV file.",
        )

    # Read CSV file with Pandas
    try:
        dataframe = pd.read_csv(file.file)
    except Exception:
        raise HTTPException(
            status_code=400,
            detail="The CSV file could not be read.",
        )

    # Accept headers such as "Date" or " AMOUNT "
    dataframe.columns = [
        str(column).strip().lower() for column in dataframe.columns
    ]

    if dataframe.columns.duplicated().any():
        raise HTTPException(
            status_code=400,
            detail="The CSV has two columns with the same name.",
        )

    # Required columns for every uploaded CSV
    required_columns = {
        "date",
        "description",
        "amount",
    }

    missing_columns = required_columns - set(dataframe.columns)

    if missing_columns:
        raise HTTPException(
            status_code=400,
            detail=f"Missing required columns: {', '.join(sorted(missing_columns))}",
        )

    # Keep only columns used by app
    dataframe = dataframe[
        ["date", "description", "amount"]
    ]

    # Reject files containing missing transaction values
    if dataframe[
        ["date", "description", "amount"]
    ].isnull().any().any():
        raise HTTPException(
            status_code=400,
            detail="The CSV contains missing values.",
        )

    # Stop before an empty file can replace the existing data
    if dataframe.empty:
        raise HTTPException(
            status_code=400,
            detail="The CSV has no transactions.",
        )

    # Make sure every amount is numeric
    amounts = []

    for value in dataframe["amount"]:
        try:
            amounts.append(parse_amount(value))
        except ValueError:
            raise HTTPException(
                status_code=400,
                detail=f"Unrecognized amount: {value}. Use a format like -45.50 or \"$1,400\".",
            )

    dataframe = dataframe.assign(amount=amounts)

    # Store every date as YYYY-MM-DD. Reject the file if any date is
    # unreadable, before existing data is touched.
    dates = []

    for value in dataframe["date"]:
        try:
            dates.append(parse_date(value))
        except ValueError:
            raise HTTPException(
                status_code=400,
                detail=f"Unrecognized date: {value}. Use a format like 2026-08-05, 08/05/2026 or Aug 05.",
            )

    dataframe = dataframe.assign(date=dates)

    # Automatically assign a category using the description
    dataframe["category"] = [
        categorize_transaction(description, amount)
        for description, amount in zip(
            dataframe["description"], dataframe["amount"]
        )
    ]

    # Convert Pandas dataframe into transaction dictionaries
    uploaded_transactions = dataframe.to_dict(
        orient="records"
    )

    # Either add to the current data or replace it completely
    if mode == "append":
        add_transactions(uploaded_transactions)
    else:
        replace_transactions(uploaded_transactions)

    return get_all_transactions()

# Update transaction category

@app.patch("/transactions/{transaction_id}")
def update_category(
    transaction_id: int,
    category_update: CategoryUpdate,
):
    if category_update.category not in CATEGORIES:
        raise HTTPException(
            status_code=400,
            detail="Unknown category.",
        )

    updated = update_transaction_category(
        transaction_id,
        category_update.category,
    )

    if not updated:
        raise HTTPException(
            status_code=404,
            detail="Transaction not found.",
        )

    return {
        "message": "Category updated successfully"
    }