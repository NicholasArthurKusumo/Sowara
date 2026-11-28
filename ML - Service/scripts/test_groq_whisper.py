import os
import sys
from groq import Groq

# Buat client, key diambil dari environment variable
client = Groq(api_key=os.environ.get("GROQ_API_KEY"))

def transcribe(filepath: str) -> str:
    # Buka file audio dalam mode binary ("rb")
    with open(filepath, "rb") as audio_file:
        result = client.audio.transcriptions.create(
            model="whisper-large-v3-turbo",
            file=audio_file,
            language="id",          # paksa bahasa Indonesia
            response_format="text"  # langsung dapat string, bukan objek
        )
    return result

if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Usage: python test_groq_whisper.py <path_ke_audio>")
        sys.exit(1)

    path = sys.argv[1]
    print(f"Mentranskripsikan: {path}")
    teks = transcribe(path)
    print(f"\nHasil: {teks}")