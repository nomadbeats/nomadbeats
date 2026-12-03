import asyncio
import html
import random
import re
from io import BytesIO

import httpx

from curl_cffi import requests as cffi_requests

from PIL import (
    Image,
    ImageDraw,
    ImageFont,
    ImageFilter,
    ImageOps,
)

from telegram import (
    Update,
    InlineKeyboardButton,
    InlineKeyboardMarkup,
    WebAppInfo,
)
from telegram.ext import (
    Application,
    CommandHandler,
    MessageHandler,
    CallbackQueryHandler,
    ContextTypes,
    filters,
)

from config import API_BASE, WEBAPP_BASE, FONT, BOT_USERNAME, BUILD_VERSION


http = cffi_requests.Session(impersonate="chrome124")


def search_ytmusic_multi(query: str, limit: int = 20) -> dict:
    try:
        homepage = http.get("https://music.youtube.com", timeout=20).text

        api_key_match      = re.search(r'"INNERTUBE_API_KEY":"(.*?)"',        homepage)
        client_ver_match   = re.search(r'"INNERTUBE_CLIENT_VERSION":"(.*?)"', homepage)

        if not api_key_match or not client_ver_match:
            return {"success": False, "query": query, "error": "Failed to extract API credentials"}

        api_key        = api_key_match.group(1)
        client_version = client_ver_match.group(1)

        payload = {
            "query": query,
            "context": {
                "client": {
                    "clientName": "WEB_REMIX",
                    "clientVersion": client_version,
                }
            },
        }

        r    = http.post(
            f"https://music.youtube.com/youtubei/v1/search?key={api_key}",
            json=payload,
            timeout=30,
        )
        data = r.json()

        results = []

        def walk(obj):
            if isinstance(obj, dict):
                renderer = obj.get("musicResponsiveListItemRenderer")
                if renderer:
                    video_id  = renderer.get("playlistItemData", {}).get("videoId")
                    flex      = renderer.get("flexColumns", [])
                    title     = ""
                    artist_raw = ""
                    try:
                        title = flex[0]["musicResponsiveListItemFlexColumnRenderer"]["text"]["runs"][0]["text"]
                    except Exception:
                        pass
                    try:
                        artist_raw = " ".join(
                            x["text"]
                            for x in flex[1]["musicResponsiveListItemFlexColumnRenderer"]["text"]["runs"]
                        )
                    except Exception:
                        pass

                    if not (video_id and title):
                        return

                    title_l      = title.lower()
                    artist_raw_l = artist_raw.lower()
                    query_l      = query.lower()

                    order_bonus = max(0, 500 - (len(results) * 10))
                    score = order_bonus

                    if query_l == title_l:
                        score += 1000
                    elif query_l in title_l:
                        score += 200

                    query_words = query_l.split()
                    matched_words = sum(1 for w in query_words if w in title_l or w in artist_raw_l)
                    score += (matched_words / max(1, len(query_words))) * 100

                    bad = [
                        "lyrics", "reaction", "cover", "karaoke", "nightcore", "slowed", "reverb", "8d",
                        "podcast", "news", "remix", "mashup", "bootleg", "edit", "flip", "rework",
                        "extended mix", "club mix", "radio edit", "instrumental", "acoustic version",
                        "sped up", "bass boosted", "type beat", "fan made", "unofficial", "tribute",
                        "8d audio", "dj mix",
                    ]
                    for x in bad:
                        if x in artist_raw_l or x in title_l:
                            if x not in query_l:
                                score -= 500

                    official_signals = ["official video", "official audio", "official music video", "official"]
                    if any(sig in title_l for sig in official_signals):
                        score += 150

                    results.append({
                        "score":     score,
                        "title":     title,
                        "artist":    artist_raw,
                        "videoId":   video_id,
                        "thumbnail": f"https://i.ytimg.com/vi/{video_id}/hqdefault.jpg",
                        "url":       f"https://music.youtube.com/watch?v={video_id}",
                    })

                for v in obj.values():
                    walk(v)
            elif isinstance(obj, list):
                for i in obj:
                    walk(i)

        walk(data)

        unique: dict = {}
        for item in results:
            vid = item["videoId"]
            if vid not in unique or item["score"] > unique[vid]["score"]:
                unique[vid] = item

        final = sorted(unique.values(), key=lambda x: x["score"], reverse=True)
        for item in final:
            item.pop("score", None)

        if not final:
            return {"success": False, "query": query, "results": []}

        return {"success": True, "query": query, "results": final[:limit]}

    except Exception as e:
        return {"success": False, "query": query, "error": str(e), "results": []}


def _search_ytmusic_sync(query: str) -> dict:
    multi = search_ytmusic_multi(query, limit=1)
    if not multi.get("success") or not multi.get("results"):
        return {"success": False, "query": query, "error": multi.get("error", "No results found")}
    return {"success": True, "query": query, "result": multi["results"][0]}


def extract_video_id(url: str):
    if "youtube.com" not in url.lower() and "youtu.be" not in url.lower():
        return None
    match = re.search(r"(?:v=|\/)([0-9A-Za-z_-]{11})(?:\?|&|/|$)", url)
    if match:
        return match.group(1)
    return None


def fetch_from_oembed(video_id: str, original_query: str) -> dict:
    try:
        url = f"https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v={video_id}&format=json"
        r = http.get(url, timeout=10)
        if r.status_code != 200:
            return {"success": False, "query": original_query, "error": "Could not fetch YouTube link metadata."}
        data = r.json()
        return {
            "success": True,
            "query": original_query,
            "result": {
                "title": data.get("title", "Unknown Title"),
                "artist": data.get("author_name", "Unknown Artist"),
                "videoId": video_id,
                "thumbnail": f"https://i.ytimg.com/vi/{video_id}/hqdefault.jpg",
                "url": f"https://www.youtube.com/watch?v={video_id}"
            }
        }
    except Exception as e:
        return {"success": False, "query": original_query, "error": str(e)}


async def fetch_song(query: str) -> dict:
    video_id = extract_video_id(query)
    if video_id:
        return await asyncio.to_thread(fetch_from_oembed, video_id, query)
    return await asyncio.to_thread(_search_ytmusic_sync, query)


def _push_sync(group_id: str, payload: dict):
    try:
        http.post(f"{API_BASE}?groupId={group_id}", json=payload, timeout=10)
    except Exception as e:
        print(f"[API] push error: {e}")


async def push_to_api(group_id: str, payload: dict):
    await asyncio.to_thread(_push_sync, group_id, payload)


async def get_session(group_id: str) -> dict:
    try:
        r = await asyncio.to_thread(http.get, f"{API_BASE}?groupId={group_id}", timeout=5)
        return r.json()
    except Exception as e:
        print(f"[API] get session error: {e}")
        return {}


def create_thumb(thumb_url: str, title: str, artist: str) -> BytesIO:
    WIDTH, HEIGHT = 1280, 720

    bg   = Image.new("RGB", (WIDTH, HEIGHT))
    draw = ImageDraw.Draw(bg)

    top_col    = (255, 80,  160)
    bottom_col = (240, 40,  120)

    for y in range(HEIGHT):
        ratio = y / HEIGHT
        r = int(top_col[0] + (bottom_col[0] - top_col[0]) * ratio)
        g = int(top_col[1] + (bottom_col[1] - top_col[1]) * ratio)
        b = int(top_col[2] + (bottom_col[2] - top_col[2]) * ratio)
        draw.line((0, y, WIDTH, y), fill=(r, g, b))

    shadow = Image.new("RGBA", (WIDTH, HEIGHT), (0, 0, 0, 0))
    sd     = ImageDraw.Draw(shadow)
    sd.rounded_rectangle((110, 130, 1190, 610), radius=60, fill=(0, 0, 0, 100))
    shadow = shadow.filter(ImageFilter.GaussianBlur(25))
    bg     = Image.alpha_composite(bg.convert("RGBA"), shadow)
    draw   = ImageDraw.Draw(bg)
    draw.rounded_rectangle((90, 110, 1170, 590), radius=60, fill=(10, 10, 10))

    album  = Image.open(BytesIO(http.get(thumb_url, timeout=10).content)).convert("RGB")
    w, h   = album.size
    ar     = w / h

    if ar > 1.5:
        nw    = int(h * 1.2)
        left  = (w - nw) // 2
        album = album.crop((left, 0, left + nw, h))
    elif abs(ar - 4 / 3) < 0.05:
        nh    = int(w * 9 / 16)
        top   = (h - nh) // 2
        album = album.crop((0, top, w, top + nh))

    album = ImageOps.fit(album, (320, 320), method=Image.Resampling.LANCZOS, centering=(0.5, 0.5))

    mask = Image.new("L", (320, 320), 0)
    md   = ImageDraw.Draw(mask)
    md.rounded_rectangle((0, 0, 319, 319), radius=40, fill=255)
    album.putalpha(mask)
    bg.paste(album, (150, 190), mask)

    title_font  = ImageFont.truetype(FONT, 80)
    artist_font = ImageFont.truetype(FONT, 40)
    max_w       = 480

    def truncate(text, font, max_w):
        while draw.textbbox((0, 0), text, font=font)[2] > max_w and len(text) > 1:
            text = text[:-1]
        return text

    t_disp = truncate(title,  title_font,  max_w)
    a_disp = truncate(artist, artist_font, max_w)
    if len(t_disp) < len(title):  t_disp += "…"
    if len(a_disp) < len(artist): a_disp += "…"

    draw.text((540, 255), t_disp, fill="white",         font=title_font)
    draw.text((545, 385), a_disp, fill=(180, 180, 180), font=artist_font)

    out = BytesIO()
    bg.convert("RGB").save(out, "JPEG", quality=95)
    out.seek(0)
    return out


async def play_to_webapp(update: Update, query: str, action: str = "play"):
    status = "Searching…" if action == "play" else "Adding to queue…"
    loading = await update.message.reply_text(status)

    try:
        data = await fetch_song(query)
        if not data.get("success"):
            return await loading.edit_text(f"Error: {data.get('error', 'Song not found.')}")

        result  = data["result"]
        title   = result.get("title",     "Unknown")
        artist  = result.get("artist",    "Unknown")
        thumb   = result.get("thumbnail")
        vid     = result.get("videoId")
        chat_id = str(update.effective_chat.id)

        await push_to_api(chat_id, {
            "action":  action,
            "videoId": vid,
            "title":   title,
            "channel": artist,
            "thumb":   thumb,
        })

        mini_app_url = f"https://t.me/{BOT_USERNAME}/play?startapp={chat_id}"
        label       = "Now Playing" if action == "play" else "Added to Queue"

        caption = (
            f"<b>{label}</b>\n\n"
            f"<b>“{html.escape(title)}”</b>\n"
            f"<i>{html.escape(artist)}</i>"
        )

        keyboard = InlineKeyboardMarkup([[
            InlineKeyboardButton("Open App", url=mini_app_url),
            InlineKeyboardButton("Skip", callback_data="skip_track"),
        ]])

        custom_thumb = await asyncio.to_thread(create_thumb, thumb, title, artist)

        await update.message.reply_photo(
            photo=custom_thumb,
            caption=caption,
            parse_mode="HTML",
            reply_markup=keyboard,
        )
        await loading.delete()

    except Exception as e:
        await loading.edit_text(f"Error:\n{e}")


async def send_song(update: Update, query: str):
    loading = await update.message.reply_text("Searching...")

    try:
        data = await fetch_song(query)
        if not data.get("success"):
            return await loading.edit_text(
                f"Error: {data.get('error', 'Song not found.')}"
            )

        result    = data["result"]
        title     = result.get("title",     "Unknown")
        artist    = result.get("artist",    "Unknown")
        thumbnail = result.get("thumbnail")
        url       = result.get("url")

        custom_thumb = create_thumb(thumbnail, title, artist)

        caption = f"<b>“{html.escape(title)}”</b>\n<i>{html.escape(artist)}</i>"

        keyboard = InlineKeyboardMarkup([[
            InlineKeyboardButton("Listen", url=url)
        ]])

        await update.message.reply_photo(
            photo=custom_thumb,
            caption=caption,
            parse_mode="HTML",
            reply_markup=keyboard,
        )
        await loading.delete()

    except Exception as e:
        await loading.edit_text(f"Error:\n{e}")


START_MSG = "nomadbeats\n\nSend a song name, or open the app below."

START_PREVIEW_IMAGES = [
    "https://imagehost-pearl.vercel.app/i/1b11c400b744.png",
    "https://i.ibb.co/21Wf4Sfz/x.jpg",
]


def _start_message_html() -> str:
    img = random.choice(START_PREVIEW_IMAGES)
    invisible_link = f"<a href='{img}'>\u2060</a>"
    return f"{invisible_link}{START_MSG}"


async def start_command(update: Update, context: ContextTypes.DEFAULT_TYPE):
    chat_id = update.effective_chat.id
    mini_app_url = f"https://t.me/{BOT_USERNAME}/play?startapp={chat_id}"
    keyboard = InlineKeyboardMarkup([
        [InlineKeyboardButton("Open App", url=mini_app_url)],
        [InlineKeyboardButton("About", callback_data="about_nomadbeats")],
    ])
    await update.message.reply_text(_start_message_html(), parse_mode="HTML", reply_markup=keyboard)


async def about_callback(update: Update, context: ContextTypes.DEFAULT_TYPE):
    query = update.callback_query
    await query.answer()

    about_text = (
        "Shared music listening for Telegram groups — everyone hears the same track, in sync.\n\n"
        "Community: @nomadry · Support: @nomadbots\n"
        f"<i>build {BUILD_VERSION}</i>"
    )
    keyboard = InlineKeyboardMarkup([[
        InlineKeyboardButton("Back", callback_data="back_to_start")
    ]])
    await query.edit_message_text(about_text, parse_mode="HTML", reply_markup=keyboard)


async def back_callback(update: Update, context: ContextTypes.DEFAULT_TYPE):
    query = update.callback_query
    await query.answer()
    chat_id = update.effective_chat.id
    mini_app_url = f"https://t.me/{BOT_USERNAME}/play?startapp={chat_id}"
    keyboard = InlineKeyboardMarkup([
        [InlineKeyboardButton("Open App", url=mini_app_url)],
        [InlineKeyboardButton("About", callback_data="about_nomadbeats")],
    ])
    await query.edit_message_text(START_MSG, reply_markup=keyboard)


async def skip_callback(update: Update, context: ContextTypes.DEFAULT_TYPE):
    query = update.callback_query
    await push_to_api(str(update.effective_chat.id), {"action": "skip"})
    await query.answer("Skipped")


async def help_command(update: Update, context: ContextTypes.DEFAULT_TYPE):
    chat_id = update.effective_chat.id
    mini_app_url = f"https://t.me/{BOT_USERNAME}/play?startapp={chat_id}"
    help_text = (
        "/play &lt;song&gt; — play or queue\n"
        "/playforce &lt;song&gt; — play now\n"
        "/queue — show queue\n"
        "/skip — next track\n"
        "/stop · /resume — pause / resume\n"
        "/loop · /shuffle — toggle\n"
        "/q — reply to a message to quote it\n"
        "/end — clear session\n\n"
        "Or just send a song name."
    )
    keyboard = InlineKeyboardMarkup([[InlineKeyboardButton("Open App", url=mini_app_url)]])
    await update.message.reply_text(help_text, parse_mode="HTML", reply_markup=keyboard)


async def play_command(update: Update, context: ContextTypes.DEFAULT_TYPE):
    query = " ".join(context.args)
    if not query:
        return await update.message.reply_text(
            "Usage: /play &lt;song name&gt;", parse_mode="HTML"
        )
    await play_to_webapp(update, query, action="queue")


async def playforce_command(update: Update, context: ContextTypes.DEFAULT_TYPE):
    query = " ".join(context.args)
    if not query:
        return await update.message.reply_text(
            "Usage: /playforce &lt;song name&gt;", parse_mode="HTML"
        )
    await play_to_webapp(update, query, action="play")


async def queue_command(update: Update, context: ContextTypes.DEFAULT_TYPE):
    chat_id = str(update.effective_chat.id)
    session = await get_session(chat_id)

    current = session.get("current")
    queue = session.get("queue", [])

    if not current and not queue:
        return await update.message.reply_text("The queue is currently empty.")

    text = "<b>Now Playing:</b>\n"
    if current:
        text += f"{current.get('title', 'Unknown')} - {current.get('channel', 'Unknown')}\n"

    if queue:
        text += "\n<b>Up Next:</b>\n"
        for i, q in enumerate(queue, 1):
            text += f"{i}. {q.get('title', 'Unknown')} - {q.get('channel', 'Unknown')}\n"
            if i >= 10:
                text += f"...and {len(queue)-10} more.\n"
                break

    await update.message.reply_text(text, parse_mode="HTML")


async def skip_command(update: Update, context: ContextTypes.DEFAULT_TYPE):
    await push_to_api(str(update.effective_chat.id), {"action": "skip"})
    await update.message.reply_text("Skipped.")


async def stop_command(update: Update, context: ContextTypes.DEFAULT_TYPE):
    await push_to_api(str(update.effective_chat.id), {"action": "stop"})
    await update.message.reply_text("Paused.")


async def end_command(update: Update, context: ContextTypes.DEFAULT_TYPE):
    await push_to_api(str(update.effective_chat.id), {"action": "end_all"})
    await update.message.reply_text("Ending session...")


async def resume_command(update: Update, context: ContextTypes.DEFAULT_TYPE):
    await push_to_api(str(update.effective_chat.id), {"action": "resume"})
    await update.message.reply_text("Resumed.")


async def loop_command(update: Update, context: ContextTypes.DEFAULT_TYPE):
    await push_to_api(str(update.effective_chat.id), {"action": "loop"})
    await update.message.reply_text("Loop toggled.")


async def shuffle_command(update: Update, context: ContextTypes.DEFAULT_TYPE):
    await push_to_api(str(update.effective_chat.id), {"action": "shuffle"})
    await update.message.reply_text("Shuffle toggled.")


QUOTE_API_URI = "https://bot.lyo.su/quote/generate"


def _display_name(user) -> str:
    if user.first_name and user.last_name:
        return f"{user.first_name} {user.last_name}"
    return user.first_name or user.username or "Unknown"


async def quote_command(update: Update, context: ContextTypes.DEFAULT_TYPE):
    message = update.effective_message
    target = message.reply_to_message

    if target is None:
        await message.reply_text("Reply to a message with /q to quote it.")
        return

    if not target.text and not target.caption:
        await message.reply_text("That message has no text to quote.")
        return

    from_user = target.from_user
    payload = {
        "type": "quote",
        "backgroundColor": "#1b1429",
        "width": 512,
        "height": 768,
        "scale": 2,
        "messages": [
            {
                "entities": [],
                "avatar": True,
                "from": {
                    "id": from_user.id,
                    "name": _display_name(from_user),
                },
                "text": target.text or target.caption,
                "replyMessage": {},
            }
        ],
    }

    try:
        async with httpx.AsyncClient(timeout=20) as client:
            resp = await client.post(f"{QUOTE_API_URI}.png", json=payload)
            resp.raise_for_status()
            image_bytes = resp.content
    except httpx.HTTPError:
        await message.reply_text("Couldn't generate the quote — try again in a moment.")
        return

    await message.reply_photo(photo=image_bytes)


async def search_command(update: Update, context: ContextTypes.DEFAULT_TYPE):
    query = " ".join(context.args)
    if not query:
        return await update.message.reply_text("/search song_name")
    await send_song(update, query)


async def auto_search(update: Update, context: ContextTypes.DEFAULT_TYPE):
    chat_type = update.message.chat.type
    query     = update.message.text

    if chat_type in ("group", "supergroup"):
        bot          = await context.bot.get_me()
        bot_username = bot.username.lower()

        is_reply_to_bot = (
            update.message.reply_to_message
            and update.message.reply_to_message.from_user.id == bot.id
        )
        is_mention = f"@{bot_username}" in update.message.text.lower()

        if not (is_reply_to_bot or is_mention):
            return

        query = update.message.text.replace(f"@{bot.username}", "").strip()
        if not query:
            return

    await play_to_webapp(update, query, action="queue")


BOT_COMMANDS = [
    ("start", "Open app"),
    ("play", "Play a song"),
    ("playforce", "Play now"),
    ("queue", "View queue"),
    ("skip", "Skip track"),
    ("stop", "Pause"),
    ("resume", "Resume"),
    ("loop", "Toggle loop"),
    ("shuffle", "Toggle shuffle"),
    ("search", "Search only"),
    ("q", "Quote a replied message"),
    ("end", "End session"),
    ("help", "Help"),
]


async def push_bot_commands(app: Application):
    from telegram import BotCommand
    await app.bot.set_my_commands([BotCommand(cmd, desc) for cmd, desc in BOT_COMMANDS])


def setup_handlers(app: Application):
    app.add_handler(CommandHandler("start",   start_command))
    app.add_handler(CommandHandler("help",    help_command))
    app.add_handler(CallbackQueryHandler(about_callback, pattern="^about_nomadbeats$"))
    app.add_handler(CallbackQueryHandler(back_callback, pattern="^back_to_start$"))
    app.add_handler(CallbackQueryHandler(skip_callback, pattern="^skip_track$"))
    app.add_handler(CommandHandler("play",    play_command))
    app.add_handler(CommandHandler("playforce", playforce_command))
    app.add_handler(CommandHandler("queue",   queue_command))
    app.add_handler(CommandHandler("skip",    skip_command))
    app.add_handler(CommandHandler("stop",    stop_command))
    app.add_handler(CommandHandler("end",     end_command))
    app.add_handler(CommandHandler("resume",  resume_command))
    app.add_handler(CommandHandler("loop",    loop_command))
    app.add_handler(CommandHandler("shuffle", shuffle_command))
    app.add_handler(CommandHandler("search",  search_command))
    app.add_handler(CommandHandler("q",       quote_command))
    app.add_handler(MessageHandler(filters.TEXT & ~filters.COMMAND, auto_search))
