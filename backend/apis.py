import httpx

async def fetch_master_skin_list():
    """Fetches the latest CS2 skin database from ByMykel."""
    url = "https://raw.githubusercontent.com/ByMykel/CSGO-API/main/public/api/en/skins.json"
    async with httpx.AsyncClient(follow_redirects=True) as client:
        response = await client.get(url)
        if response.status_code == 200:
            return response.json()
        return []

async def fetch_skinport_prices():
    """Fetches live market prices from Skinport, bypassing anti-bot 406 errors."""
    url = "https://api.skinport.com/v1/items"
    params = {
        "app_id": 730,
        "currency": "USD"
    }
    
    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "Accept": "application/json"
    }
    
    async with httpx.AsyncClient(follow_redirects=True, headers=headers) as client:
        response = await client.get(url, params=params)
        if response.status_code == 200:
            print("Successfully fetched live market prices from Skinport.")
            return response.json()
        else:
            print(f"Failed to fetch prices. Status code: {response.status_code}")
            return []
        
async def fetch_cs2_news():
    """Fetches the latest official CS2 news and patch notes from Valve."""
    url = "https://api.steampowered.com/ISteamNews/GetNewsForApp/v0002/"
    params = {
        "appid": 730,
        "count": 15,
        "maxlength": 800,
        "format": "json"
    }
    
    async with httpx.AsyncClient(follow_redirects=True) as client:
        response = await client.get(url, params=params)
        if response.status_code == 200:
            data = response.json()
            print("Successfully fetched CS2 News from Steam API.")
            return data.get("appnews", {}).get("newsitems", [])
        else:
            print(f"Failed to fetch news. Status code: {response.status_code}")
            return []