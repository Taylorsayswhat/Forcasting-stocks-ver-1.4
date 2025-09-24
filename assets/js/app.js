(() => {
  const API_URL = "https://www.alphavantage.co/query";
  const DEFAULT_SYMBOL = "AAPL";
  const DEFAULT_API_KEY = "demo";
  const FORECAST_DAYS = 5;
  const MOVING_AVERAGE_PERIOD = 20;

  const currencyFormatter = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  const dateFormatter = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  const percentFormatter = new Intl.NumberFormat("en-US", {
    style: "percent",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  let chartInstance = null;
  let submitButton;

  document.addEventListener("DOMContentLoaded", () => {
    if (window.Chart?.registerables) {
      window.Chart.register(...window.Chart.registerables);
    }

    const form = document.getElementById("symbol-form");
    const symbolInput = document.getElementById("symbol-input");
    const apiKeyInput = document.getElementById("api-key-input");
    submitButton = form.querySelector('button[type="submit"]');
    document.getElementById("current-year").textContent =
      new Date().getFullYear();

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const symbol = symbolInput.value.trim().toUpperCase();
      const apiKey = apiKeyInput.value.trim() || DEFAULT_API_KEY;
      if (!symbol) {
        updateStatus("Please enter a ticker symbol.", "error");
        return;
      }
      loadSymbol(symbol, apiKey);
    });

    loadSymbol(DEFAULT_SYMBOL, DEFAULT_API_KEY);
  });

  async function loadSymbol(symbol, apiKey) {
    try {
      updateStatus(`Loading ${symbol}...`, "info");
      toggleFormDisabled(true);

      const timeSeries = await fetchTimeSeries(symbol, apiKey);
      if (!timeSeries.length) {
        throw new Error("No pricing data is available for this symbol.");
      }

      const forecast = forecastPrices(timeSeries, FORECAST_DAYS);
      renderChart(timeSeries, forecast, symbol);
      renderMetrics(timeSeries, forecast);
      renderForecastTable(forecast);

      const mostRecent = timeSeries[timeSeries.length - 1];
      document.getElementById("chart-subtitle").textContent =
        `Last updated ${formatDate(
          mostRecent.date,
        )} • Data source: Alpha Vantage`;

      updateStatus(`Showing results for ${symbol}.`, "success");
    } catch (error) {
      console.error(error);
      updateStatus(
        error.message || "Something went wrong while fetching data.",
        "error",
      );
      clearVisualisations();
    } finally {
      toggleFormDisabled(false);
    }
  }

  function toggleFormDisabled(disabled) {
    const form = document.getElementById("symbol-form");
    const inputs = form.querySelectorAll("input, button");
    inputs.forEach((input) => {
      input.disabled = disabled;
    });
    if (submitButton) {
      submitButton.textContent = disabled ? "Loading..." : "Load data";
    }
  }

  async function fetchTimeSeries(symbol, apiKey) {
    const params = new URLSearchParams({
      function: "TIME_SERIES_DAILY_ADJUSTED",
      symbol,
      outputsize: "compact",
      apikey: apiKey,
    });

    const response = await fetch(`${API_URL}?${params.toString()}`);
    if (!response.ok) {
      throw new Error("Unable to reach the market data service.");
    }

    const payload = await response.json();

    if (payload["Error Message"]) {
      throw new Error(
        "The symbol could not be found. Double-check the ticker and try again.",
      );
    }

    if (payload["Note"]) {
      throw new Error(
        "API limit reached. Please wait a minute or use your own Alpha Vantage API key.",
      );
    }

    const series = payload["Time Series (Daily)"];
    if (!series) {
      throw new Error(
        "Unexpected response from the data provider. Try again in a moment.",
      );
    }

    const parsed = Object.entries(series).map(([date, values]) => ({
      date: new Date(date),
      close: Number(values["4. close"]),
      high: Number(values["2. high"]),
      low: Number(values["3. low"]),
      volume: Number(values["6. volume"]),
    }));

    parsed.sort((a, b) => a.date - b.date);
    return parsed;
  }

  function renderChart(history, forecast, symbol) {
    const ctx = document.getElementById("priceChart");
    if (symbol) {
      ctx.setAttribute(
        "aria-label",
        `Historical price chart and forecast for ${symbol}`,
      );
    }
    const actualData = history.map((point) => ({
      x: point.date,
      y: point.close,
    }));
    const movingAverageData = calculateMovingAverage(
      history,
      MOVING_AVERAGE_PERIOD,
    ).map((value, index) => ({
      x: history[index].date,
      y: value,
    }));

    const forecastData = [];
    if (history.length) {
      const lastPoint = history[history.length - 1];
      forecastData.push({ x: lastPoint.date, y: lastPoint.close });
    }
    forecast.forEach((point) => {
      forecastData.push({ x: point.date, y: point.close });
    });

    if (chartInstance) {
      chartInstance.destroy();
    }

    chartInstance = new window.Chart(ctx, {
      type: "line",
      data: {
        datasets: [
          {
            label: "Close price",
            data: actualData,
            borderColor: "rgba(37, 99, 235, 1)",
            backgroundColor: "rgba(37, 99, 235, 0.12)",
            tension: 0.28,
            borderWidth: 2.4,
            pointRadius: 0,
            pointHoverRadius: 4,
            fill: false,
          },
          {
            label: `${MOVING_AVERAGE_PERIOD}-day moving average`,
            data: movingAverageData,
            borderColor: "#f97316",
            backgroundColor: "transparent",
            tension: 0.2,
            borderWidth: 2,
            pointRadius: 0,
            pointHoverRadius: 0,
            spanGaps: true,
            borderDash: [6, 6],
          },
          {
            label: "Forecast",
            data: forecastData,
            borderColor: "#0f172a",
            backgroundColor: "transparent",
            tension: 0.15,
            borderWidth: 2,
            borderDash: [8, 6],
            pointRadius: (ctx) => (ctx.dataIndex === 0 ? 0 : 4),
            pointBackgroundColor: "#0f172a",
            pointHoverRadius: 5,
            fill: false,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: {
          mode: "index",
          intersect: false,
        },
        layout: {
          padding: {
            top: 12,
            right: 16,
            bottom: 0,
            left: 8,
          },
        },
        plugins: {
          legend: {
            display: false,
          },
          tooltip: {
            callbacks: {
              title: (items) =>
                items[0] ? formatDate(new Date(items[0].parsed.x)) : "",
              label: (context) =>
                `${context.dataset.label}: ${currencyFormatter.format(context.parsed.y)}`,
            },
          },
        },
        scales: {
          x: {
            type: "time",
            adapters: {
              date: { zone: "utc" },
            },
            time: {
              unit: "day",
              tooltipFormat: "MMM d, yyyy",
            },
            ticks: {
              maxTicksLimit: 10,
            },
            grid: {
              display: false,
            },
          },
          y: {
            ticks: {
              callback: (value) => currencyFormatter.format(value),
            },
            grid: {
              color: "rgba(15, 23, 42, 0.08)",
            },
          },
        },
      },
    });
  }

  function renderMetrics(history, forecast) {
    const latest = history[history.length - 1];
    const previous = history[history.length - 2] ?? latest;

    const change = latest.close - previous.close;
    const changePct = previous.close ? change / previous.close : 0;
    const lastFive = history.slice(-5);
    const prevFive = history.slice(-10, -5);
    const avgLastFive = average(lastFive.map((point) => point.close));
    const avgPrevFive = prevFive.length
      ? average(prevFive.map((point) => point.close))
      : avgLastFive;
    const trendDelta = avgLastFive - avgPrevFive;

    const dailyChangeElement = document.getElementById("daily-change");
    dailyChangeElement.textContent = formatCurrency(change, true);
    dailyChangeElement.classList.toggle("positive", change > 0);
    dailyChangeElement.classList.toggle("negative", change < 0);

    document.getElementById("latest-price").textContent =
      currencyFormatter.format(latest.close);
    document.getElementById("latest-date").textContent = formatDate(
      latest.date,
    );
    document.getElementById("daily-change-pct").textContent =
      `${formatPercent(changePct)} vs. prior close`;

    const trendSummary = document.getElementById("trend-summary");
    trendSummary.textContent =
      trendDelta > 0.15
        ? "Momentum building"
        : trendDelta < -0.15
          ? "Soft pullback"
          : "Sideways drift";
    trendSummary.classList.toggle("positive", trendDelta > 0);
    trendSummary.classList.toggle("negative", trendDelta < 0);

    document.getElementById("trend-details").textContent =
      `${formatCurrency(trendDelta, true)} vs. prior 5-day avg`;

    if (forecast.length) {
      const next = forecast[0];
      const values = forecast.map((point) => point.close);
      document.getElementById("forecast-next").textContent =
        currencyFormatter.format(next.close);
      document.getElementById("forecast-range").textContent =
        `${currencyFormatter.format(
          Math.min(...values),
        )} – ${currencyFormatter.format(Math.max(...values))} over ${forecast.length} sessions`;
    } else {
      document.getElementById("forecast-next").textContent = "--";
      document.getElementById("forecast-range").textContent = "--";
    }
  }

  function renderForecastTable(forecast) {
    const tbody = document.getElementById("forecast-table");
    tbody.innerHTML = "";

    if (!forecast.length) {
      const row = document.createElement("tr");
      const cell = document.createElement("td");
      cell.colSpan = 2;
      cell.textContent = "Run an analysis to view forecasted prices.";
      row.appendChild(cell);
      tbody.appendChild(row);
      return;
    }

    forecast.forEach((point) => {
      const row = document.createElement("tr");
      const dateCell = document.createElement("td");
      dateCell.textContent = formatDate(point.date);
      const priceCell = document.createElement("td");
      priceCell.textContent = currencyFormatter.format(point.close);
      row.append(dateCell, priceCell);
      tbody.appendChild(row);
    });
  }

  function forecastPrices(history, days) {
    const sampleSize = Math.min(history.length, Math.max(10, days * 3));
    const closes = history.slice(-sampleSize).map((point) => point.close);
    const { slope, intercept } = linearRegression(closes);
    const baselineIndex = closes.length - 1;
    const lastDate = history[history.length - 1].date;

    const movingAverage = average(
      closes.slice(-Math.min(MOVING_AVERAGE_PERIOD, closes.length)),
    );
    const results = [];

    for (let i = 1; i <= days; i += 1) {
      const x = baselineIndex + i;
      const projected = slope * x + intercept;
      const blended = (projected + movingAverage) / 2;
      const target = Number.isFinite(blended)
        ? blended
        : closes[closes.length - 1];
      results.push({
        date: addBusinessDays(lastDate, i),
        close: Number(target.toFixed(2)),
      });
    }

    return results;
  }

  function calculateMovingAverage(history, period) {
    const result = [];
    for (let i = 0; i < history.length; i += 1) {
      if (i < period - 1) {
        result.push(null);
        continue;
      }
      const windowSlice = history.slice(i - period + 1, i + 1);
      const averageValue = average(windowSlice.map((point) => point.close));
      result.push(Number(averageValue.toFixed(2)));
    }
    return result;
  }

  function average(values) {
    if (!values.length) {
      return 0;
    }
    const sum = values.reduce((acc, value) => acc + value, 0);
    return sum / values.length;
  }

  function linearRegression(values) {
    const n = values.length;
    if (!n) {
      return { slope: 0, intercept: 0 };
    }
    const xValues = Array.from({ length: n }, (_, index) => index);
    const sumX = xValues.reduce((acc, value) => acc + value, 0);
    const sumY = values.reduce((acc, value) => acc + value, 0);
    const sumXY = values.reduce(
      (acc, value, index) => acc + value * xValues[index],
      0,
    );
    const sumXX = xValues.reduce((acc, value) => acc + value * value, 0);
    const denominator = n * sumXX - sumX * sumX;

    const slope =
      denominator === 0 ? 0 : (n * sumXY - sumX * sumY) / denominator;
    const intercept = n ? sumY / n - (slope * sumX) / n : 0;

    return { slope, intercept };
  }

  function addBusinessDays(date, days) {
    const result = new Date(date);
    let added = 0;
    while (added < days) {
      result.setDate(result.getDate() + 1);
      const day = result.getDay();
      if (day !== 0 && day !== 6) {
        added += 1;
      }
    }
    return result;
  }

  function formatCurrency(value, includeSign = false) {
    if (!includeSign) {
      return currencyFormatter.format(value);
    }
    const sign = value > 0 ? "+" : value < 0 ? "-" : "";
    return `${sign}${currencyFormatter.format(Math.abs(value))}`;
  }

  function formatPercent(value) {
    if (!Number.isFinite(value)) {
      return "--";
    }
    const formatted = percentFormatter.format(Math.abs(value));
    return `${value > 0 ? "+" : value < 0 ? "-" : ""}${formatted}`;
  }

  function formatDate(date) {
    return dateFormatter.format(date);
  }

  function updateStatus(message, state) {
    const element = document.getElementById("status-message");
    element.textContent = message;
    element.className = "status-message";
    if (state === "success") {
      element.classList.add("status-message--success");
    } else if (state === "error") {
      element.classList.add("status-message--error");
    } else {
      element.classList.add("status-message--info");
    }
  }

  function clearVisualisations() {
    if (chartInstance) {
      chartInstance.destroy();
      chartInstance = null;
    }
    document.getElementById("chart-subtitle").textContent =
      "Waiting for data...";
    document.getElementById("latest-price").textContent = "--";
    document.getElementById("latest-date").textContent = "--";
    const dailyChangeElement = document.getElementById("daily-change");
    dailyChangeElement.textContent = "--";
    dailyChangeElement.classList.remove("positive", "negative");
    document.getElementById("daily-change-pct").textContent = "--";
    document.getElementById("trend-summary").textContent = "--";
    document
      .getElementById("trend-summary")
      .classList.remove("positive", "negative");
    document.getElementById("trend-details").textContent = "--";
    document.getElementById("forecast-next").textContent = "--";
    document.getElementById("forecast-range").textContent = "--";
    renderForecastTable([]);
  }
})();
