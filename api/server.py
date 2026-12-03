import asyncio
import json
import logging
import os
import sys
import threading
from http.server import BaseHTTPRequestHandler
from urllib.parse import urlparse, parse_qs

logging.getLogger("httpx").setLevel(logging.WARNING)
logging.getLogger("httpcore").setLevel(logging.WARNING)

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from telegram import Update
from telegram.ext import Application

from config import BOT_TOKEN, ADMIN_KEY
from bot import setup_handlers, search_ytmusic_multi, push_bot_commands


telegram_app: Application = Application.builder().token(BOT_TOKEN).build()
setup_handlers(telegram_app)

_initialized = False


async def ensure_initialized():
    global _initialized
    if not _initialized:
        await telegram_app.initialize()
        _initialized = True


_loop = asyncio.new_event_loop()
asyncio.set_event_loop(_loop)
_loop_lock = threading.Lock()


def run_async(coro):
    with _loop_lock:
        return _loop.run_until_complete(coro)


def _bot_username_cached():
    if not hasattr(_bot_username_cached, "_value"):
        async def _fetch():
            await ensure_initialized()
            me = await telegram_app.bot.get_me()
            return me.username
        _bot_username_cached._value = run_async(_fetch())
    return _bot_username_cached._value


class handler(BaseHTTPRequestHandler):
    def _send_json(self, status, payload):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization")
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0")
        self.end_headers()
        self.wfile.write(body)

    def _read_json_body(self):
        try:
            length = int(self.headers.get("Content-Length", 0))
        except (TypeError, ValueError):
            length = 0
        raw = self.rfile.read(length) if length else b""
        try:
            return json.loads(raw) if raw else {}
        except json.JSONDecodeError:
            return {}

    def _check_admin_auth(self):
        if not ADMIN_KEY:
            return False
        auth = self.headers.get("Authorization", "")
        token = auth[7:] if auth.startswith("Bearer ") else ""
        return token == ADMIN_KEY

    def do_OPTIONS(self):
        self._send_json(200, {"ok": True})

    def do_GET(self):
        parsed = urlparse(self.path)
        path = parsed.path
        qs = parse_qs(parsed.query)

        if path == "/":
            return self._send_json(200, {"status": "nomadbeats bot is running"})

        if path == "/set_webhook":
            host = self.headers.get("host") or self.headers.get("Host")

            async def _set():
                await ensure_initialized()
                webhook_url = f"https://{host}/webhook"
                result = await telegram_app.bot.set_webhook(webhook_url)
                await push_bot_commands(telegram_app)
                return {"ok": result, "webhook_url": webhook_url, "commands_pushed": True}

            try:
                return self._send_json(200, run_async(_set()))
            except Exception as e:
                return self._send_json(500, {"ok": False, "error": str(e)})

        if path == "/api/search":
            query = (qs.get("q", [""])[0] or "").strip()
            if not query:
                return self._send_json(
                    200, {"success": False, "query": "", "results": [], "error": "Missing query parameter 'q'"}
                )
            try:
                result = run_async(asyncio.to_thread(search_ytmusic_multi, query, 20))
                return self._send_json(200, result)
            except Exception as e:
                return self._send_json(500, {"success": False, "query": query, "results": [], "error": str(e)})

        if path == "/api/bot_username":
            try:
                return self._send_json(200, {"username": _bot_username_cached()})
            except Exception as e:
                return self._send_json(500, {"error": str(e)})

        return self._send_json(404, {"error": "Not found"})

    def do_POST(self):
        parsed = urlparse(self.path)
        path = parsed.path
        data = self._read_json_body()

        if path == "/webhook":
            async def _wh():
                await ensure_initialized()
                update = Update.de_json(data, telegram_app.bot)
                await telegram_app.process_update(update)
                return {"ok": True}

            try:
                return self._send_json(200, run_async(_wh()))
            except Exception as e:
                print(f"[webhook] error processing update: {e}")
                return self._send_json(200, {"ok": False, "error": str(e)})

        if path == "/api/admin/push_commands":
            if not self._check_admin_auth():
                return self._send_json(401, {"error": "Unauthorized. Set ADMIN_KEY and pass it as a Bearer token."})

            async def _push():
                await ensure_initialized()
                await push_bot_commands(telegram_app)
                return {"ok": True}

            try:
                return self._send_json(200, run_async(_push()))
            except Exception as e:
                return self._send_json(500, {"error": str(e)})

        return self._send_json(404, {"error": "Not found"})
