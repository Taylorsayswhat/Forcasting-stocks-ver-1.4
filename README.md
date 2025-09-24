# Stock Forecasting Dashboard

A modern, responsive web experience for exploring daily stock prices, trend indicators, and a lightweight short-term
forecast. The dashboard consumes Alpha Vantage's daily adjusted time series endpoint, visualises the data with Chart.js,
and blends recent momentum into a quick projection to help you frame potential price paths.

## Features

- **Live market data** – Fetch the latest daily closes from Alpha Vantage using either the built-in demo key or your own
  API key.
- **Beautiful visualisation** – An interactive chart highlights price action, a 20-day moving average, and a projected
  trajectory for the next few trading sessions.
- **Actionable metrics** – At-a-glance cards call out the latest close, day-over-day change, short-term trend, and an
  outlook range derived from the forecast.
- **Forecast table** – Review each projected business day and its estimated closing price in a clean, scrollable table.
- **Responsive design** – Thoughtful spacing, typography, and adaptive layouts ensure a polished experience on phones,
  tablets, and desktops.

## Getting started

1. Open `index.html` directly in your browser. No build step is required.
2. Enter a ticker symbol (for example, `AAPL`).
3. Optional: provide your Alpha Vantage API key for unrestricted access. Without a key, the demo key is used and is
   limited to specific symbols such as `IBM`.
4. Click **Load data** to populate the chart, metrics, and forecast table.

> **Tip:** Alpha Vantage enforces a rate limit on free accounts. If you encounter a throttling message, wait a moment or
> add your personal API key for higher throughput.

## Project structure

```
.
├── index.html          # Main page markup
├── assets
│   ├── css
│   │   └── styles.css  # Global styles and layout system
│   └── js
│       └── app.js      # Fetching logic, chart rendering, and forecasting helpers
└── README.md
```

## Tech stack

- [Chart.js](https://www.chartjs.org/) with the date-fns adapter for interactive, time-series visualisation.
- Modern vanilla JavaScript with the Fetch API—no build tools required.
- Utility helpers for linear regression, moving averages, and business-day aware forecasting.

## Customising the experience

- Adjust `FORECAST_DAYS` or `MOVING_AVERAGE_PERIOD` in `assets/js/app.js` to experiment with different horizons.
- Tweak colours, spacing, or typography by updating the CSS custom properties defined near the top of
  `assets/css/styles.css`.
- Replace the data source by editing the `fetchTimeSeries` function inside `assets/js/app.js` if you prefer an
  alternative provider.

## License

This project is provided for educational use. Verify all investment decisions independently—no guarantee of accuracy or
fitness for a particular purpose is implied.
