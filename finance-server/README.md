# Tickerbook server

A small private server that lets Tickerbook update your broker holdings by itself. It runs in your own Cloudflare account and talks to [Plaid](https://plaid.com), which handles the broker sign-in.

You never give Tickerbook a broker password. The server asks Plaid for investment data only, so it cannot trade or move money.

## Set it up

1. **Plaid.** Create an account at [dashboard.plaid.com](https://dashboard.plaid.com), then apply for the free plan at [dashboard.plaid.com/trial-plan](https://dashboard.plaid.com/trial-plan). Once it is approved, open **Developers**, then **Keys**. You need the client ID and the **Production** secret.
2. **Cloudflare.** Create a free account at [dash.cloudflare.com](https://dash.cloudflare.com).
3. **Deploy.** Press the button. Cloudflare copies this folder to a new repository in your GitHub account and asks for three values: the two from Plaid, and a passcode you make up. Use at least 16 characters, and do not reuse another password. Make the new repository private if you are offered the choice.

   [![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/pheanis4-dev/play-meadow/tree/main/finance-server)

4. **Tickerbook.** Open **Settings**, then **Automatic account updates**. Enter the address Cloudflare gave you (it ends in `.workers.dev`) and your passcode.
5. **Connect.** In **Portfolio**, choose **Add** or **Update** beside a broker, then **Connect**.

Never put the Plaid secret or the passcode in a file, a chat or a GitHub page.

## Good to know

- The free Plaid plan allows 10 connections in total. Disconnecting does not give one back, so use **Sign in again** to repair an account.
- Plaid checks most brokers about once a day, usually overnight. Tickerbook updates prices itself.
- Crypto, options and bonds are listed by name with the value your broker last reported. Crypto is priced live from Yahoo Finance's unofficial feed.
- Accounts held in a currency other than US dollars are left out.
- The server also fetches headlines with pictures from Yahoo Finance. That feed is unofficial and can stop working; Tickerbook then uses Finnhub's.
- To stop completely, disconnect each broker in Tickerbook, then delete the server in Cloudflare.

## What it keeps

The Plaid access token and name of each connected broker, in your Cloudflare account. Holdings pass through and are not stored. Ten wrong passcodes from one address lock that address out for 15 minutes.

## Work on it

`npm install`, then `npm test`. For `npm run dev`, copy `.dev.vars.example` to `.dev.vars` and fill it in; add `PLAID_ENV=sandbox` and `APP_ORIGIN` to use Plaid's test data from a local copy of the app.
