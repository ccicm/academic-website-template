"""Gets your citation counts from Google Scholar, using SerpApi.

GitHub runs this each time it builds your site. It does nothing until you add a
SERPAPI_KEY secret. If something goes wrong, the numbers in data/citations.json stay.
"""
import json
import os
import urllib.parse
import urllib.request
from datetime import date
from pathlib import Path

FILE = Path(__file__).resolve().parents[1] / "data" / "citations.json"


def main():
    key = os.environ.get("SERPAPI_KEY", "")
    if not key:
        print("No SERPAPI_KEY secret, so citation counts were left as they are.")
        return
    try:
        saved = json.loads(FILE.read_text(encoding="utf-8"))
        query = urllib.parse.urlencode({
            "engine": "google_scholar_author",
            "author_id": saved["scholar_id"],
            "api_key": key,
        })
        with urllib.request.urlopen("https://serpapi.com/search.json?" + query, timeout=30) as reply:
            table = json.load(reply)["cited_by"]["table"]
        today = date.today()
        saved.update({
            "citations": table[0]["citations"]["all"],
            "h_index": table[1]["h_index"]["all"],
            "i10_index": table[2]["i10_index"]["all"],
            "checked": f"{today.day} {today:%B %Y}",
        })
        FILE.write_text(json.dumps(saved, indent=2) + "\n", encoding="utf-8")
        print("Citation counts updated.")
    except Exception as problem:  # never stop the site from building
        # Only the kind of problem is printed, because the address includes the key
        print("Could not update citation counts:", type(problem).__name__)


if __name__ == "__main__":
    main()
