from datetime import date, datetime

# Formats that include a year
FULL_FORMATS = (
    "%Y-%m-%d",
    "%m/%d/%Y",
    "%m/%d/%y",
    "%b %d %Y",
    "%B %d %Y",
)

# Formats without a year, such as "Aug 05"
SHORT_FORMATS = ("%b %d %Y", "%B %d %Y")


def parse_date(value, today=None) -> str:
    """Return the date as YYYY-MM-DD, or raise ValueError.

    A date without a year gets the current year, unless that would put it
    in the future, in which case it gets the previous year.
    """
    text = " ".join(str(value).replace(",", " ").split())
    today = today or date.today()

    for date_format in FULL_FORMATS:
        try:
            return datetime.strptime(text, date_format).date().isoformat()
        except ValueError:
            pass

    for year in (today.year, today.year - 1):
        for date_format in SHORT_FORMATS:
            try:
                parsed = datetime.strptime(f"{text} {year}", date_format).date()
            except ValueError:
                continue

            if parsed <= today:
                return parsed.isoformat()

    raise ValueError(f"Unrecognized date: {value}")
