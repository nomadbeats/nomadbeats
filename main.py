from telegram.ext import Application
from config import BOT_TOKEN
from bot import setup_handlers


def main():
    app = Application.builder().token(BOT_TOKEN).build()
    setup_handlers(app)
    print("nomadbeats bot running in polling mode... (Ctrl+C to stop)")
    app.run_polling()


if __name__ == "__main__":
    main()
