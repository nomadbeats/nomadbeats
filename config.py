import os


def _require(name: str) -> str:
    val = os.getenv(name)
    if not val:
        raise RuntimeError(
            f"Missing required environment variable: {name}. "
            f"Set it in your Vercel project (Settings → Environment Variables) "
            f"or in a local .env file for local development."
        )
    return val


BOT_TOKEN = _require("BOT_TOKEN")

WEBAPP_BASE = os.getenv("WEBAPP_BASE")
if not WEBAPP_BASE:
    v_url = os.getenv("VERCEL_PROJECT_PRODUCTION_URL") or os.getenv("VERCEL_URL")
    WEBAPP_BASE = f"https://{v_url}" if v_url else "http://localhost:3000"

API_BASE = f"{WEBAPP_BASE}/api/session"

BOT_USERNAME = os.getenv("BOT_USERNAME", "nomadbeatsbot")

_HERE = os.path.dirname(os.path.abspath(__file__))
FONT = os.path.join(_HERE, "fonts", "BricolageGrotesque-Bold.ttf")

REDIS_URL = os.getenv("REDIS_URL")

ADMIN_KEY = os.getenv("ADMIN_KEY")

SUPPORT_CHANNEL = "@nomadbots"
COMMUNITY_CHANNEL = "@nomadry"

BUILD_VERSION = "gliffth.03.1"
