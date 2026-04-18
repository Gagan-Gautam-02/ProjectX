import asyncio
import os
import uuid
import tempfile
from pathlib import Path
from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
from dotenv import load_dotenv
from realitydefender import RealityDefender
from realitydefender import RealityDefenderError
import sys

if sys.platform == "win32":
    asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())

load_dotenv()

app = Flask(__name__, static_folder="static", static_url_path="")
CORS(app)
app.secret_key = os.getenv("FLASK_SECRET_KEY", "propro_secret_2026")

API_KEY = os.getenv("REALITY_DEFENDER_API_KEY")

ALLOWED_EXTENSIONS = {
    # Images
    ".jpg", ".jpeg", ".png", ".gif", ".webp",
    # Video
    ".mp4", ".mov",
    # Audio
    ".flac", ".wav", ".mp3", ".m4a", ".aac", ".alac", ".ogg",
    # Text
    ".txt"
}

SIZE_LIMITS = {
    "video": 262_144_000,
    "image": 52_428_800,
    "audio": 20_971_520,
    "text": 5_242_880,
}

VIDEO_EXT = {".mp4", ".mov"}
IMAGE_EXT = {".jpg", ".jpeg", ".png", ".gif", ".webp"}
AUDIO_EXT = {".flac", ".wav", ".mp3", ".m4a", ".aac", ".alac", ".ogg"}
TEXT_EXT = {".txt"}


def get_media_type(ext: str) -> str:
    if ext in VIDEO_EXT:
        return "video"
    if ext in IMAGE_EXT:
        return "image"
    if ext in AUDIO_EXT:
        return "audio"
    if ext in TEXT_EXT:
        return "text"
    return "unknown"



# ─────────────────────────────────────────────
# Routes
# ─────────────────────────────────────────────

@app.route("/")
def index():
    return send_from_directory("static", "index.html")


@app.route("/api/health", methods=["GET"])
def health():
    return jsonify({"status": "ok", "api_key_set": bool(API_KEY)})


@app.route("/api/upload", methods=["POST"])
async def upload():
    """Upload a file to Reality Defender for analysis."""
    if "file" not in request.files:
        return jsonify({"error": "No file provided"}), 400

    file = request.files["file"]
    if not file.filename:
        return jsonify({"error": "No file selected"}), 400

    ext = Path(file.filename).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        return jsonify({
            "error": f"Unsupported file type '{ext}'. Supported: images, video, audio, text."
        }), 400

    media_type = get_media_type(ext)
    size_limit = SIZE_LIMITS.get(media_type, 0)

    # Save to a temp file so RD SDK can read it
    tmp_path = None
    try:
        with tempfile.NamedTemporaryFile(
            delete=False,
            suffix=ext,
            prefix=f"propro_{uuid.uuid4().hex}_"
        ) as tmp:
            file.save(tmp)
            tmp_path = tmp.name

        # Check size
        file_size = os.path.getsize(tmp_path)
        if file_size > size_limit:
            limit_mb = size_limit / (1024 * 1024)
            return jsonify({
                "error": f"File too large. {media_type.capitalize()} limit is {limit_mb:.0f} MB."
            }), 400

        rd = RealityDefender(api_key=API_KEY)
        response = await rd.upload(file_path=tmp_path)
        return jsonify({
            "request_id": response["request_id"],
            "media_id": response.get("media_id", ""),
            "filename": file.filename,
            "media_type": media_type,
            "file_size": file_size,
        })

    except RealityDefenderError as e:
        return jsonify({"error": e.message, "code": e.code}), 500
    except Exception as e:
        import traceback
        traceback.print_exc()
        return jsonify({"error": str(e)}), 500
    finally:
        if tmp_path and os.path.exists(tmp_path):
            os.unlink(tmp_path)


@app.route("/api/result/<request_id>", methods=["GET"])
async def get_result(request_id):
    """Poll Reality Defender for results of a given request ID."""
    try:
        rd = RealityDefender(api_key=API_KEY)
        result = await rd.get_result(request_id)
        return jsonify(result)

    except RealityDefenderError as e:
        return jsonify({"error": e.message, "code": e.code}), 500
    except Exception as e:
        import traceback
        traceback.print_exc()
        return jsonify({"error": str(e)}), 500


if __name__ == "__main__":
    print("ProPro - Deepfake Detection powered by Reality Defender")
    print(f"   API Key: {'SET' if API_KEY else 'MISSING - check .env file'}")
    print("   Running at http://localhost:5000")
    app.run(debug=True, host="0.0.0.0", port=5000)
