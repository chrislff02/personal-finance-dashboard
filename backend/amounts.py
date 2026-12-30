import re

# Digits with optional thousands separators and decimals
NUMBER = re.compile(r"(\d{1,3}(,\d{3})+|\d+)(\.\d*)?|\.\d+")


def parse_amount(value) -> float:
    """Read amounts such as -45.5, "$1,400", "-$20.00" or "(20.00)"."""
    text = str(value).strip()

    # Accounting style: parentheses mean a negative amount
    negative = text.startswith("(") and text.endswith(")")

    if negative:
        text = text[1:-1].strip()

    sign = ""

    if text.startswith(("-", "+")):
        sign, text = text[0], text[1:].strip()

    text = text.removeprefix("$").strip()

    if not sign and text.startswith(("-", "+")):
        sign, text = text[0], text[1:]

    if not NUMBER.fullmatch(text) or (negative and sign):
        raise ValueError(f"Unrecognized amount: {value}")

    amount = float(text.replace(",", ""))

    return -amount if negative or sign == "-" else amount
