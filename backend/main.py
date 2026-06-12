from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import sqlite3
from apis import fetch_master_skin_list, fetch_skinport_prices, fetch_cs2_news

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], 
    allow_methods=["*"],
    allow_headers=["*"],
)

def init_db():
    conn = sqlite3.connect("cs2_tracker.db")
    cursor = conn.cursor()
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS skins (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT UNIQUE,
            collection_name TEXT,
            used_in_video BOOLEAN DEFAULT 0
        )
    ''')
    try:
        cursor.execute("ALTER TABLE skins ADD COLUMN min_price REAL")
        cursor.execute("ALTER TABLE skins ADD COLUMN suggested_price REAL")
    except sqlite3.OperationalError:
        pass
        
    conn.commit()
    conn.close()

init_db()

@app.get("/api/skins")
def get_skins():
    conn = sqlite3.connect("cs2_tracker.db")
    conn.row_factory = sqlite3.Row
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM skins ORDER BY name ASC")
    skins = [dict(row) for row in cursor.fetchall()]
    conn.close()
    return skins

@app.put("/api/skins/{skin_id}/used")
def mark_skin_used(skin_id: int, used: bool):
    conn = sqlite3.connect("cs2_tracker.db")
    cursor = conn.cursor()
    cursor.execute("UPDATE skins SET used_in_video = ? WHERE id = ?", (used, skin_id))
    conn.commit()
    conn.close()
    return {"status": "success"}

@app.post("/api/sync-skins")
async def sync_skins_to_db():
    skins_data = await fetch_master_skin_list()
    if not skins_data:
        return {"status": "error", "message": "Failed to fetch data."}

    conn = sqlite3.connect("cs2_tracker.db")
    cursor = conn.cursor()
    added_count = 0
    for skin in skins_data:
        skin_name = skin.get("name", "Unknown Skin")
        collections = skin.get("collections", [])
        collection_name = collections[0].get("name", "No Collection") if collections else "No Collection"
        try:
            cursor.execute("INSERT OR IGNORE INTO skins (name, collection_name) VALUES (?, ?)", (skin_name, collection_name))
            if cursor.rowcount > 0:
                added_count += 1
        except Exception:
            pass
    conn.commit()
    conn.close()
    return {"status": "success", "message": f"Sync complete. Added {added_count} new skins."}

# --- ENDPOINT ---

@app.post("/api/sync-prices")
async def sync_prices_to_db():
    """Fetches items from Skinport, aggregates variations, and updates DB."""
    market_items = await fetch_skinport_prices()
    if not market_items:
        return {"status": "error", "message": "Failed to fetch price updates from Skinport."}
    aggregated_prices = {}
    
    for item in market_items:
        hash_name = item.get("market_hash_name", "")
        min_p = item.get("min_price")
        sug_p = item.get("suggested_price")
        
        if not hash_name or min_p is None:
            continue
            
        base_name = hash_name
        if " (" in hash_name and hash_name.endswith(")"):
            base_name = hash_name.rsplit(" (", 1)[0]
            
        if base_name not in aggregated_prices:
            aggregated_prices[base_name] = {"min": min_p, "suggested": sug_p}
        else:
            if min_p < aggregated_prices[base_name]["min"]:
                aggregated_prices[base_name]["min"] = min_p
            if sug_p and (aggregated_prices[base_name]["suggested"] is None or sug_p < aggregated_prices[base_name]["suggested"]):
                aggregated_prices[base_name]["suggested"] = sug_p

    conn = sqlite3.connect("cs2_tracker.db")
    cursor = conn.cursor()
    updated_count = 0
    
    for name, data in aggregated_prices.items():
        cursor.execute(
            "UPDATE skins SET min_price = ?, suggested_price = ? WHERE name = ?",
            (data["min"], data["suggested"], name)
        )
        if cursor.rowcount > 0:
            updated_count += 1
            
    conn.commit()
    conn.close()
    return {"status": "success", "message": f"Updated market values across {updated_count} matching skins!"}

@app.get("/api/news")
async def get_cs2_news():
    """Endpoint for the React UI to grab the latest patch notes."""
    news_items = await fetch_cs2_news()
    return {"status": "success", "news": news_items}