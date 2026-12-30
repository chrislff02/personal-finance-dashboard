import unittest

from categorize import categorize_transaction


class CategorizeTransactionTests(unittest.TestCase):
    def check(self, category, *descriptions, amount=-10):
        for description in descriptions:
            with self.subTest(description=description):
                self.assertEqual(
                    categorize_transaction(description, amount), category
                )

    def test_keywords_inside_other_words_are_ignored(self):
        self.check("Other", "Car Rental", "Parent Teacher Fund", "Las Vegas Hotel")

    def test_uber_eats_is_a_restaurant(self):
        self.check("Restaurants", "Uber Eats", "UBER *EATS")
        self.check("Transportation", "Uber", "UBER TRIP 4821")

    def test_common_bank_spellings_still_match(self):
        self.check("Restaurants", "McDonald's #123", "McDonalds")
        self.check("Groceries", "WALMART1234", "Trader Joe\u2019s")
        self.check("Bills", "Rent", "Electricity")

    def test_income_requires_a_positive_amount(self):
        self.check("Income", "Salary", "Direct Deposit", amount=100)
        self.check("Other", "Deposit Fee")


if __name__ == "__main__":
    unittest.main()
