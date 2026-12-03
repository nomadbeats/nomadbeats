# nomadbeats

Synchronized group music for Telegram. Everyone who opens the Mini App hears the same track in sync.

## Features

- Shared queue with play, pause, skip, loop and shuffle
- YouTube Music search, favorites and group chat inside the app
- Bot commands: `/play` `/playforce` `/queue` `/skip` `/stop` `/resume` `/loop` `/shuffle` `/search` `/q` `/end` `/help`
- Admin panel at `/admin` for sessions, stats, broadcasts and command menu push

## Setup

1. `npm install` and `pip install -r requirements.txt`
2. Copy `.env.example` to `.env` and fill it in
3. Deploy to Vercel and open `/set_webhook` once
4. In @BotFather, set the Mini App URL to your deployment and its short name to `play`

Community: [@nomadry](https://t.me/nomadry) · Support: [@nomadbots](https://t.me/nomadbots)
