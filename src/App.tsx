import { useEffect, useRef, useState } from "react";
import "./App.css";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  Legend,
} from "recharts";

type Transaction = {
  id: number;
  date: string;
  description: string;
  category: string;
  amount: number;
};

const months = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const categoryNames = [
  "Income",
  "Bills",
  "Groceries",
  "Restaurants",
  "Transportation",
  "Entertainment",
  "Subscriptions",
  "Other",
];

// One fixed color per category, so colors never repeat or shift by month
const categoryColors: Record<string, string> = {
  Income: "#111827",
  Bills: "#2f3a4c",
  Groceries: "#4b5563",
  Restaurants: "#6b7280",
  Transportation: "#8791a1",
  Entertainment: "#a3acba",
  Subscriptions: "#c0c8d4",
  Other: "#dde2ea",
};

const API_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

function App() {
  // State & References
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  // "YYYY-MM" picked by the user; empty means the latest month with data
  const [chosenPeriod, setChosenPeriod] = useState("");
  const [uploadMode, setUploadMode] = useState("replace");

  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");

  const [uploadMessage, setUploadMessage] = useState("");
  const [uploadError, setUploadError] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [uploadedFileName, setUploadedFileName] = useState("");

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  // Load transactions from backend
  useEffect(() => {
    fetch(`${API_URL}/transactions`)
      .then((response) => {
        if (!response.ok) {
          throw new Error("Failed to fetch transactions");
        }

        return response.json();
      })
      .then((data) => {
        setTransactions(data);
        setLoadError("");
      })
      .catch((error) => {
        console.error("Error fetching transactions:", error);
        setLoadError("Could not load transaction data.");
      })
      .finally(() => {
        setIsLoading(false);
      });
  }, []);

  // Csv upload
  async function handleFileUpload(file: File, mode = uploadMode) {
    if (mode === "replace") {
      const confirmed = window.confirm(
        "Replace all existing transaction data with this CSV?",
      );

      if (!confirmed) {
        return;
      }
    }

    const formData = new FormData();

    formData.append("file", file);

    setIsUploading(true);
    setUploadMessage("");
    setUploadError("");

    try {
      const response = await fetch(`${API_URL}/upload?mode=${mode}`, {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json();

        throw new Error(errorData.detail || "Failed to upload CSV");
      }

      const data = await response.json();

      setTransactions(data);
      setChosenPeriod("");
      setUploadedFileName(file.name);
      setLoadError("");

      setUploadMessage(
        mode === "append"
          ? "Transactions appended successfully."
          : "Transactions replaced successfully.",
      );
    } catch (error) {
      if (error instanceof Error) {
        setUploadError(error.message);
      } else {
        setUploadError("Something went wrong while uploading the CSV.");
      }
    } finally {
      setIsUploading(false);

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }

  // Load the bundled sample CSV into an empty dashboard
  async function handleLoadSample() {
    setUploadError("");

    try {
      const response = await fetch("/sample_transactions.csv");

      if (!response.ok) {
        throw new Error("Failed to load sample data");
      }

      const file = new File(
        [await response.blob()],
        "sample_transactions.csv",
      );

      // Append, so this can never erase someone else's data
      await handleFileUpload(file, "append");
    } catch (error) {
      console.error("Error loading sample data:", error);
      setUploadError("Could not load the sample data.");
    }
  }

  // Update transaction category
  async function handleCategoryChange(
    transactionId: number,
    newCategory: string,
  ) {
    try {
      const response = await fetch(`${API_URL}/transactions/${transactionId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          category: newCategory,
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to update category");
      }

      setTransactions((currentTransactions) =>
        currentTransactions.map((transaction) =>
          transaction.id === transactionId
            ? {
                ...transaction,
                category: newCategory,
              }
            : transaction,
        ),
      );
    } catch (error) {
      console.error("Error updating category:", error);
      alert("Could not update the transaction category.");
    }
  }

  // Months that have data, oldest first
  const periods = [
    ...new Set(transactions.map((transaction) => transaction.date.slice(0, 7))),
  ].sort();

  const selectedPeriod = periods.includes(chosenPeriod)
    ? chosenPeriod
    : (periods.at(-1) ?? "");

  const selectedYear = selectedPeriod.slice(0, 4);
  const selectedLabel = selectedPeriod
    ? formatPeriod(selectedPeriod)
    : "No data";

  // Monthly spending for the selected year
  const monthlySpending = months.map((month, index) => {
    const period = `${selectedYear}-${String(index + 1).padStart(2, "0")}`;

    const spending = transactions
      .filter(
        (transaction) =>
          transaction.date.startsWith(period) && transaction.amount < 0,
      )
      .reduce((total, transaction) => total + Math.abs(transaction.amount), 0);

    return {
      month,
      spending,
    };
  });

  // Selected month transactions
  const selectedMonthTransactions = transactions.filter((transaction) =>
    transaction.date.startsWith(selectedPeriod),
  );

  // Spending by category
  const categorySpending = categoryNames
    .map((category) => {
      const amount = selectedMonthTransactions
        .filter(
          (transaction) =>
            transaction.category === category && transaction.amount < 0,
        )
        .reduce(
          (total, transaction) => total + Math.abs(transaction.amount),
          0,
        );

      return {
        category,
        amount,
      };
    })
    .filter((item) => item.amount > 0);

  // Selected month income & expenses
  const totalIncome = selectedMonthTransactions
    .filter((transaction) => transaction.amount > 0)
    .reduce((total, transaction) => total + transaction.amount, 0);

  const totalExpenses = selectedMonthTransactions
    .filter((transaction) => transaction.amount < 0)
    .reduce((total, transaction) => total + Math.abs(transaction.amount), 0);

  const netAmount = totalIncome - totalExpenses;

  const incomeVsExpenses = [
    {
      name: selectedLabel,
      income: totalIncome,
      expenses: totalExpenses,
    },
  ];

  // Filtered transactions
  const filteredTransactions = selectedMonthTransactions.filter(
    (transaction) => {
      const matchesSearch = transaction.description
        .toLowerCase()
        .includes(searchTerm.toLowerCase());

      const matchesCategory =
        selectedCategory === "All" || transaction.category === selectedCategory;

      return matchesSearch && matchesCategory;
    },
  );

  const displayedTransactions = [...filteredTransactions].sort((a, b) =>
    b.date.localeCompare(a.date),
  );

  // Dashboard UI
  return (
    <div className="dashboard">
      <header className="dashboard-header">
        <div>
          <p className="dashboard-label">FINANCE OVERVIEW</p>
          <h1>Personal Finance Dashboard</h1>
        </div>

        <div className="dashboard-controls">
          <select
            className="month-select"
            value={selectedPeriod}
            onChange={(event) => setChosenPeriod(event.target.value)}
            disabled={periods.length === 0}
          >
            {periods.length === 0 && <option value="">No data</option>}

            {periods.map((period) => (
              <option key={period} value={period}>
                {formatPeriod(period)}
              </option>
            ))}
          </select>

          <input
            ref={fileInputRef}
            type="file"
            accept=".csv"
            style={{ display: "none" }}
            onChange={(event) => {
              const file = event.target.files?.[0];

              if (file) {
                handleFileUpload(file);
              }
            }}
          />

          <select
            className="upload-mode-select"
            value={uploadMode}
            onChange={(event) => setUploadMode(event.target.value)}
          >
            <option value="replace">Replace Data</option>
            <option value="append">Append Data</option>
          </select>

          <button
            className="upload-button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isUploading}
          >
            {isUploading ? "Uploading..." : "Upload CSV"}
          </button>

          <a
            className="sample-download"
            href="/sample_transactions.csv"
            download
          >
            Download Sample CSV
          </a>
        </div>
      </header>

      {isLoading && <p className="loading-message">Loading transactions...</p>}

      {loadError && <p className="upload-error">{loadError}</p>}

      <div className="upload-feedback">
        {uploadedFileName && (
          <p className="uploaded-file">File: {uploadedFileName}</p>
        )}

        {uploadMessage && <p className="upload-success">{uploadMessage}</p>}

        {uploadError && <p className="upload-error">{uploadError}</p>}
      </div>

      {!isLoading && !loadError && transactions.length === 0 && (
        <div className="empty-state">
          <p>No transactions yet.</p>
          <button
            className="sample-download"
            onClick={handleLoadSample}
            disabled={isUploading}
          >
            {isUploading ? "Loading..." : "Load Sample Data"}
          </button>
        </div>
      )}

      {/* Summary Cards */}

      <section className="summary-grid">
        <div className="summary-card">
          <p>Income</p>
          <h2>{formatCurrency(totalIncome)}</h2>
        </div>

        <div className="summary-card">
          <p>Expenses</p>

          <h2>
            $
            {totalExpenses.toLocaleString("en-US", {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}
          </h2>
        </div>

        <div className="summary-card">
          <p>Net</p>
          <h2>{formatCurrency(netAmount)}</h2>
        </div>
      </section>

      {/* Monthly Spending */}

      <section className="dashboard-section">
        <div className="section-header">
          <h2>Monthly Spending {selectedYear}</h2>
        </div>

        <div className="chart-container">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={monthlySpending}>
              <CartesianGrid strokeDasharray="3 3" />

              <XAxis dataKey="month" />

              <YAxis />

              <Tooltip
                formatter={(value) => formatChartCurrency(Number(value))}
              />

              <Line
                type="monotone"
                dataKey="spending"
                stroke="#111827"
                strokeWidth={3}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Smaller Charts */}

      <section className="chart-grid">
        {/* Spending by Category */}

        <div className="dashboard-section">
          <div className="section-header">
            <h2>Spending by Category</h2>
          </div>

          <div className="chart-container">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={categorySpending}
                  dataKey="amount"
                  nameKey="category"
                  cx="50%"
                  cy="50%"
                  outerRadius={100}
                  label
                >
                  {categorySpending.map((entry) => (
                    <Cell
                      key={entry.category}
                      fill={categoryColors[entry.category]}
                    />
                  ))}
                </Pie>

                <Tooltip
                  formatter={(value) => formatChartCurrency(Number(value))}
                />

                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Income vs Expenses */}

        <div className="dashboard-section">
          <div className="section-header">
            <h2>Income vs Expenses</h2>
          </div>

          <div className="chart-container">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={incomeVsExpenses}>
                <CartesianGrid strokeDasharray="3 3" />

                <XAxis dataKey="name" />

                <YAxis />

                <Tooltip
                  formatter={(value) => formatChartCurrency(Number(value))}
                />

                <Legend />

                <Bar dataKey="income" fill="#111827" />

                <Bar dataKey="expenses" fill="#6b7280" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Transactions */}

      <section className="dashboard-section">
        <div className="transaction-section-header">
          <h2>{selectedLabel} Transactions</h2>

          <div className="transaction-filters">
            <input
              type="text"
              className="transaction-search"
              placeholder="Search transactions..."
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
            />

            <select
              className="category-filter"
              value={selectedCategory}
              onChange={(event) => setSelectedCategory(event.target.value)}
            >
              <option value="All">All Categories</option>

              {categoryNames.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>

            <button
              className="clear-filters-button"
              onClick={() => {
                setSearchTerm("");
                setSelectedCategory("All");
              }}
            >
              Clear Filters
            </button>
          </div>
        </div>

        <div className="transaction-table-wrapper">
          <table className="transaction-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Description</th>
                <th>Category</th>
                <th>Amount</th>
              </tr>
            </thead>

            <tbody>
              {displayedTransactions.length > 0 ? (
                displayedTransactions.map((transaction) => (
                  <tr key={transaction.id}>
                    <td>{formatDate(transaction.date)}</td>
                    <td>{transaction.description}</td>

                    <td>
                      <select
                        value={transaction.category}
                        onChange={(event) =>
                          handleCategoryChange(
                            transaction.id,
                            event.target.value,
                          )
                        }
                      >
                        {categoryNames.map((category) => (
                          <option key={category} value={category}>
                            {category}
                          </option>
                        ))}
                      </select>
                    </td>

                    <td>{formatCurrency(transaction.amount)}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={4} className="no-transactions">
                    No transactions found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

// Formatting helpers
function formatPeriod(period: string) {
  const [year, month] = period.split("-");

  return `${months[Number(month) - 1]} ${year}`;
}

function formatDate(date: string) {
  const [year, month, day] = date.split("-");

  return `${months[Number(month) - 1]} ${day}, ${year}`;
}

function formatCurrency(amount: number) {
  const formattedAmount = Math.abs(amount).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  return `${amount >= 0 ? "+" : "-"}$${formattedAmount}`;
}

function formatChartCurrency(value: number) {
  return `$${value.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default App;
