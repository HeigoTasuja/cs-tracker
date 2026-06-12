import { useEffect, useState } from 'react';

interface Skin {
  id: number;
  name: string;
  collection_name: string;
  used_in_video: boolean;
  min_price: number | null;
  suggested_price: number | null;
}

interface NewsItem {
  gid: string;
  title: string;
  url: string;
  contents: string;
  date: number;
  feedlabel: string;
}

function App() {
  const [activeTab, setActiveTab] = useState<'skins' | 'news'>('skins');
  const [skins, setSkins] = useState<Skin[]>([]);
  const [news, setNews] = useState<NewsItem[]>([]);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [actionLoading, setActionLoading] = useState<boolean>(false);
  const [statusMsg, setStatusMsg] = useState<string>('');

  const loadSkinsFromDB = () => {
    fetch('http://localhost:8000/api/skins')
      .then(res => res.json())
      .then(data => setSkins(data))
      .catch(err => console.error("Database connection failure:", err));
  };

  const loadNewsFeed = () => {
    fetch('http://localhost:8000/api/news')
      .then(res => res.json())
      .then(data => {
        if (data.status === 'success') setNews(data.news);
      })
      .catch(err => console.error("Failed to load news feed:", err));
  };

  useEffect(() => {
    loadSkinsFromDB();
    loadNewsFeed();
  }, []);

  const toggleUsed = async (id: number, currentStatus: boolean) => {
    const newStatus = !currentStatus;
    setSkins(skins.map(s => s.id === id ? { ...s, used_in_video: newStatus } : s));
    await fetch(`http://localhost:8000/api/skins/${id}/used?used=${newStatus}`, { method: 'PUT' });
  };

  const handleSyncSkins = async () => {
    setActionLoading(true);
    setStatusMsg('Syncing skin database structural index...');
    try {
      const res = await fetch('http://localhost:8000/api/sync-skins', { method: 'POST' });
      const data = await res.json();
      setStatusMsg(data.message);
      loadSkinsFromDB();
    } catch {
      setStatusMsg('Error syncing core definitions.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleSyncPrices = async () => {
    setActionLoading(true);
    setStatusMsg('Querying Skinport live item feeds...');
    try {
      const res = await fetch('http://localhost:8000/api/sync-prices', { method: 'POST' });
      const data = await res.json();
      setStatusMsg(data.message);
      loadSkinsFromDB();
    } catch {
      setStatusMsg('Error downloading current pricing array.');
    } finally {
      setActionLoading(false);
    }
  };

  const formatDate = (unixTime: number) => {
    return new Date(unixTime * 1000).toLocaleDateString(undefined, { 
      year: 'numeric', month: 'short', day: 'numeric' 
    });
  };

  const filteredSkins = skins.filter(skin => 
    skin.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    skin.collection_name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div style={{ padding: '40px', fontFamily: 'system-ui, sans-serif', maxWidth: '900px', margin: '0 auto', color: '#222' }}>
      
      {/* Header */}
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '28px', fontWeight: '800' }}>CS2 Video Pipeline</h1>
          <h2 style={{ margin: '4px 0 0 0', color: '#666', fontSize: '16px', fontWeight: '400' }}>Production Asset Dashboard</h2>
        </div>
        
        {/* Only show sync buttons when on the Skins tab */}
        {activeTab === 'skins' && (
          <div style={{ display: 'flex', gap: '10px' }}>
            <button onClick={handleSyncSkins} disabled={actionLoading} style={btnStyle('#4CAF50', actionLoading)}>Sync Index</button>
            <button onClick={handleSyncPrices} disabled={actionLoading} style={btnStyle('#008CBA', actionLoading)}>Sync Prices</button>
          </div>
        )}
      </header>

      {/* Navigation Tabs */}
      <div style={{ display: 'flex', borderBottom: '2px solid #eee', marginBottom: '25px' }}>
        <button 
          onClick={() => setActiveTab('skins')}
          style={tabStyle(activeTab === 'skins')}
        >
          Skin Tracker
        </button>
        <button 
          onClick={() => setActiveTab('news')}
          style={tabStyle(activeTab === 'news')}
        >
          Patch Notes & News
        </button>
      </div>

      {statusMsg && activeTab === 'skins' && (
        <div style={{ padding: '12px 16px', background: '#e0f7fa', borderRadius: '6px', marginBottom: '20px', color: '#006064', fontWeight: '500' }}>
          {statusMsg}
        </div>
      )}

      {/* --- TAB 1: SKIN TRACKER --- */}
      {activeTab === 'skins' && (
        <>
          <input
            type="text"
            placeholder="Search skins or case collections..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{ width: '100%', padding: '14px 20px', marginBottom: '15px', border: '1px solid #ccc', borderRadius: '6px', fontSize: '16px', boxSizing: 'border-box' }}
          />

          <div style={{ marginBottom: '15px', color: '#666', fontSize: '14px', fontWeight: '500' }}>
            Displaying {filteredSkins.length} / {skins.length} items
          </div>

          <div style={{ background: '#fff', border: '1px solid #e0e0e0', borderRadius: '8px', maxHeight: '600px', overflowY: 'auto', boxShadow: '0 2px 4px rgba(0,0,0,0.02)' }}>
            {filteredSkins.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '40px', color: '#999' }}>No results match search queries.</div>
            ) : (
              filteredSkins.map(skin => (
                <div 
                  key={skin.id} 
                  style={{ 
                    padding: '12px 20px', 
                    borderBottom: '1px solid #eee',
                    backgroundColor: skin.used_in_video ? '#e6f4ea' : 'transparent',
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    transition: 'background-color 0.15s ease'
                  }}
                >
                  <label style={{ display: 'flex', alignItems: 'center', cursor: 'pointer', flexGrow: 1 }}>
                    <input
                      type="checkbox"
                      checked={skin.used_in_video}
                      onChange={() => toggleUsed(skin.id, skin.used_in_video)}
                      style={{ width: '19px', height: '19px', marginRight: '16px', cursor: 'pointer' }}
                    />
                    <span style={{ fontSize: '16px', color: skin.used_in_video ? '#137333' : '#111' }}>
                      <strong>{skin.name}</strong> 
                      <span style={{ color: skin.used_in_video ? '#137333' : '#666', fontSize: '14px', marginLeft: '8px' }}>— {skin.collection_name}</span>
                    </span>
                  </label>

                  {skin.min_price !== null && (
                    <div style={{ backgroundColor: skin.used_in_video ? '#34a853' : '#f1f3f4', color: skin.used_in_video ? '#fff' : '#3c4043', padding: '4px 10px', borderRadius: '12px', fontSize: '13px', fontWeight: 'bold' }}>
                      Skins from ${skin.min_price.toFixed(2)}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </>
      )}

      {/* --- TAB 2: NEWS & PATCH NOTES --- */}
      {activeTab === 'news' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {news.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '40px', color: '#999' }}>Loading latest CS2 intel...</div>
          ) : (
            news.map(item => (
              <div key={item.gid} style={{ background: '#fff', border: '1px solid #e0e0e0', borderRadius: '8px', padding: '20px', boxShadow: '0 2px 4px rgba(0,0,0,0.02)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '10px' }}>
                  <h3 style={{ margin: 0, fontSize: '20px', color: '#111' }}>{item.title}</h3>
                  <span style={{ backgroundColor: '#222', color: '#fff', padding: '4px 10px', borderRadius: '4px', fontSize: '12px', fontWeight: 'bold', whiteSpace: 'nowrap', marginLeft: '15px' }}>
                    {item.feedlabel}
                  </span>
                </div>
                
                <div style={{ color: '#666', fontSize: '13px', marginBottom: '15px', fontWeight: '500' }}>
                  Published: {formatDate(item.date)}
                </div>
                
                {/* Steam's API returns raw text/BBCode. We strip basic tags for the preview */}
                <p style={{ color: '#444', lineHeight: '1.6', fontSize: '15px', marginBottom: '20px' }}>
                  {item.contents.replace(/\[\/?(b|url|img|list|\*)[^\]]*\]/g, '').substring(0, 300)}...
                </p>
                
                <a 
                  href={item.url} 
                  target="_blank" 
                  rel="noopener noreferrer"
                  style={{ display: 'inline-block', backgroundColor: '#f1f3f4', color: '#111', padding: '8px 16px', borderRadius: '6px', textDecoration: 'none', fontWeight: '600', fontSize: '14px', border: '1px solid #ddd' }}
                >
                  Read Full Post on Steam ↗
                </a>
              </div>
            ))
          )}
        </div>
      )}

    </div>
  );
}

// Reusable Styles
const btnStyle = (color: string, disabled: boolean) => ({
  padding: '10px 18px', fontSize: '14px', fontWeight: 'bold' as const,
  backgroundColor: disabled ? '#dadce0' : color, color: disabled ? '#70757a' : 'white',
  border: 'none', borderRadius: '6px', cursor: disabled ? 'not-allowed' : 'pointer',
  boxShadow: '0 1px 2px rgba(0,0,0,0.05)'
});

const tabStyle = (isActive: boolean) => ({
  padding: '12px 24px',
  fontSize: '16px',
  fontWeight: isActive ? '700' : '500',
  color: isActive ? '#111' : '#666',
  backgroundColor: 'transparent',
  border: 'none',
  borderBottom: isActive ? '3px solid #111' : '3px solid transparent',
  cursor: 'pointer',
  transition: 'all 0.2s ease',
  marginBottom: '-2px'
});

export default App;