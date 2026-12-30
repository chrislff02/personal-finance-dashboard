import re

INCOME_KEYWORDS = ["salary", "payroll", "deposit"]

# Checked in order, so "uber eats" must come before "uber"
CATEGORY_KEYWORDS = [
    ("Restaurants", ["uber eats", "chipotle", "mcdonald", "restaurant", "doordash"]),
    ("Groceries", ["trader joe", "whole foods", "walmart", "aldi"]),
    ("Transportation", ["uber", "lyft", "gas", "shell"]),
    ("Subscriptions", ["spotify", "netflix", "hulu", "disney"]),
    ("Bills", ["rent", "electric", "electricity", "water", "internet"]),
    ("Entertainment", ["amc", "cinema", "theatre", "theater"]),
]


# Every category a transaction can have
CATEGORIES = {"Income", "Other"} | {name for name, _ in CATEGORY_KEYWORDS}


def contains_keyword(description: str, keyword: str) -> bool:
    """Match whole words only, allowing a plural or possessive ending."""
    # Bank statements often write "UBER *EATS" or "UBER   EATS"
    words = r"[^a-z0-9]+".join(map(re.escape, keyword.split()))
    pattern = rf"(?<![a-z]){words}(?:'s|s)?(?![a-z])"

    return re.search(pattern, description) is not None


def categorize_transaction(description, amount: float) -> str:
    description = str(description).lower().replace("\u2019", "'")

    # Only money coming in can be income
    if amount > 0 and any(
        contains_keyword(description, keyword) for keyword in INCOME_KEYWORDS
    ):
        return "Income"

    for category, keywords in CATEGORY_KEYWORDS:
        if any(contains_keyword(description, keyword) for keyword in keywords):
            return category

    return "Other"
