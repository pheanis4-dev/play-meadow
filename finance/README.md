# Tickerbook

Follow the US stock market and see your M1 Finance, Robinhood, Wealthfront and SoFi holdings as one portfolio. It is a plain web app with no build step and no server.

## Set up

1. Make a free account at [finnhub.io](https://finnhub.io/register) and copy the API key.
2. Open the app, go to Settings and paste the key.
3. For volume, charts, returns and long ranges on each stock, make a free account at [twelvedata.com](https://twelvedata.com/register) and paste that key in Settings too.
4. Open Portfolio and choose Add beside each account. Pick a CSV file or paste lines such as `VTI 12.5 210.40` (symbol, shares, average cost of one share).

Do not put the key or a holdings file in this repository. It is public.

## How it works

- Choose an account to see its tickers, shares and market value.
- Holdings can update by themselves through your own private server: see [finance-server](../finance-server/README.md). Without it, update an account here after you buy or sell. Prices update by themselves either way.
- Robinhood holdings are worked out from the account activity report, so it must cover the whole life of the account. Other files need a symbol column and a shares or quantity column.
- Holdings, history and the key are kept in the browser's local storage. Each key goes only to its own service, together with the symbols being looked up.
- The strip of indexes, bitcoin and gold, the heat map, and stock charts when there is no history key are TradingView frames. The page's security policy blocks all outside scripts.
- `js/market.js` keeps calls under Finnhub's free limit and refreshes prices about once a minute while the market is open.
- The Dow, S&P 500 and Nasdaq tiles come through your own private server, from Yahoo Finance's unofficial feed. Without a server, a message there links to Settings.
- When any file changes, change `CACHE` in `sw.js` so phones pick up the new version.

Run the tests with `node --test` in this folder.
