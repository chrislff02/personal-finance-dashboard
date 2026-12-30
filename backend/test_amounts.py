import unittest

from amounts import parse_amount


class ParseAmountTests(unittest.TestCase):
    def test_common_bank_formats(self):
        cases = {
            "-45.5": -45.5,
            "$1,400": 1400,
            "-$20.00": -20,
            "$-20.00": -20,
            "(1,234.56)": -1234.56,
            "+4820": 4820,
        }

        for text, expected in cases.items():
            with self.subTest(text=text):
                self.assertEqual(parse_amount(text), expected)

    def test_unclear_values_are_rejected(self):
        # "12,50" could mean 12.50, so it must not be read as 1250
        for text in ["abc", "12,50", "", "inf", "nan", "(-5)"]:
            with self.subTest(text=text):
                with self.assertRaises(ValueError):
                    parse_amount(text)


if __name__ == "__main__":
    unittest.main()
