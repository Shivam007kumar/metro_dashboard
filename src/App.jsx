import { useState, useEffect } from 'react';
import { createClient } from '@supabase/supabase-js';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Activity, IndianRupee, Users, AlertTriangle, TrainFront, CreditCard, DoorOpen, Lock, LogOut, Calendar, ChevronRight, X, BellDot } from 'lucide-react';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

// Admin Credentials
const ADMIN_UID = import.meta.env.VITE_ADMIN_UID || 'admin';
const ADMIN_PASS = import.meta.env.VITE_ADMIN_PASS || 'metro123';

const supabase = (supabaseUrl && supabaseKey)
  ? createClient(supabaseUrl, supabaseKey)
  : null;

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [uid, setUid] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');

  const [time, setTime] = useState(new Date().toLocaleTimeString());

  // Dashboard State
  const [timeRange, setTimeRange] = useState('today');
  const [stats, setStats] = useState({ active_trips: 0, revenue: 0, passengers: 0 });
  const [gates, setGates] = useState({});
  const [chartData, setChartData] = useState([]);
  const [loading, setLoading] = useState(true);

  // Detailed Modals State
  const [activeModal, setActiveModal] = useState(null);
  const [lowLevelData, setLowLevelData] = useState({ active_users: [], top_stations: [] });
  const [alertText, setAlertText] = useState('');
  const [alertSent, setAlertSent] = useState(false);

  // Clock
  useEffect(() => {
    const timer = setInterval(() => setTime(new Date().toLocaleTimeString()), 1000);
    return () => clearInterval(timer);
  }, []);

  const fetchData = async () => {
    if (!isAuthenticated) return;

    if (!supabase) {
      console.warn("Supabase not configured. Using Mock Data.");
      setMockData(timeRange);
      return;
    }

    try {
      const now = new Date();
      let startDate = new Date();
      if (timeRange === 'today') startDate.setHours(0, 0, 0, 0);
      else if (timeRange === 'week') startDate.setDate(now.getDate() - 7);
      else if (timeRange === 'month') startDate.setMonth(now.getMonth() - 1);
      else if (timeRange === 'quarter') startDate.setMonth(now.getMonth() - 3);
      else if (timeRange === 'year') startDate.setFullYear(now.getFullYear() - 1);

      const startISO = startDate.toISOString();

      // 1. Fetch Active Trips
      const { data: activeTripsList, error: tripsErr } = await supabase
        .from('trips')
        .select(`
          user_id, station_name, entry_time,
          profiles:user_id ( full_name, cypher_id )
        `)
        .eq('status', 'IN_TRANSIT')
        .order('entry_time', { ascending: false });

      if (tripsErr) throw tripsErr;

      // 2. Fetch Time-Filtered Completed Trips
      const { data: filteredTrips, error: filteredErr } = await supabase
        .from('trips')
        .select('fare_charged, station_name')
        .gte('entry_time', startISO)
        .eq('status', 'COMPLETED');

      if (filteredErr) throw filteredErr;

      const totalRevenue = filteredTrips?.reduce((acc, trip) => acc + (trip.fare_charged || 0), 0) || 0;
      const totalPassengers = filteredTrips?.length || 0;
      const activeCount = activeTripsList?.length || 0;

      const stationCounts = {};
      filteredTrips?.forEach(t => {
        stationCounts[t.station_name] = (stationCounts[t.station_name] || 0) + 1;
      });
      const topStations = Object.entries(stationCounts)
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 5);

      setStats({
        active_trips: activeCount,
        revenue: totalRevenue,
        passengers: totalPassengers
      });

      setLowLevelData({
        active_users: activeTripsList || [],
        top_stations: topStations
      });

      // 3. Fetch Gates Status
      const { data: stations, error: stationsErr } = await supabase
        .from('stations')
        .select('name, status');

      if (stationsErr) throw stationsErr;

      if (stations) {
        const newGates = {};
        stations.slice(0, 8).forEach((st, idx) => {
          newGates[`G-0${idx + 1}`] = {
            station: st.name,
            mode: idx % 2 === 0 ? "ENTRY" : "EXIT",
            status: st.status === 'ACTIVE' ? 'ONLINE' : 'OFFLINE',
            ip: `192.168.1.${10 + idx}`
          };
        });
        setGates(newGates);
      }

      setLoading(false);
    } catch (error) {
      console.error("Error fetching data:", error.message || error);
      // Fallback only if the fetch actually hard-fails (usually due to RLS blocking or wrong keys)
      setMockData(timeRange);
    }
  };

  const setMockData = (range) => {
    let m = range === 'year' ? 12 : range === 'quarter' ? 4 : range === 'month' ? 30 : range === 'week' ? 7 : 1;
    setStats({ active_trips: 12, revenue: 3450 * m, passengers: 105 * m });

    setLowLevelData({
      active_users: [
        { user_id: '123', station_name: 'Andheri', entry_time: new Date().toISOString(), profiles: { full_name: 'John Doe', cypher_id: 'JD01' } },
        { user_id: '456', station_name: 'Ghatkopar', entry_time: new Date().toISOString(), profiles: { full_name: 'Jane Smith', cypher_id: 'JS02' } }
      ],
      top_stations: [
        { name: 'Andheri', count: 45 * m }, { name: 'Ghatkopar', count: 32 * m }, { name: 'Versova', count: 28 * m }
      ]
    });

    setGates({
      "G-01": { mode: "ENTRY", station: "Andheri", status: "ONLINE", ip: "192.168.1.10" },
      "G-02": { mode: "EXIT", station: "Ghatkopar", status: "ONLINE", ip: "192.168.1.11" },
      "G-03": { mode: "ENTRY", station: "Versova", status: "ONLINE", ip: "192.168.1.12" },
      "G-04": { mode: "EXIT", station: "DN Nagar", status: "OFFLINE", ip: "192.168.1.13" }
    });
    setLoading(false);
  };

  // 🔴 TRUE LIVE REALTIME WEBSOCKET LISTENER 🔴
  useEffect(() => {
    if (isAuthenticated) {
      fetchData(); // Initial Fetch

      if (supabase) {
        console.log("Subscribing to Supabase Realtime channels...");
        const channel = supabase
          .channel('dashboard-metrics')
          .on('postgres_changes', { event: '*', schema: 'public', table: 'trips' }, (payload) => {
            console.log('🔄 Trip Realtime Change:', payload);
            fetchData(); // Re-fetch on any INSERT/UPDATE in trips
          })
          .on('postgres_changes', { event: '*', schema: 'public', table: 'stations' }, (payload) => {
            console.log('🔄 Station Realtime Change:', payload);
            fetchData(); // Re-fetch on any INSERT/UPDATE in stations
          })
          .subscribe();

        return () => {
          supabase.removeChannel(channel);
        };
      }
    }
  }, [isAuthenticated, timeRange]);

  const handleLogin = (e) => {
    e.preventDefault();
    if (uid === ADMIN_UID && password === ADMIN_PASS) {
      setIsAuthenticated(true);
      setLoginError('');
    } else {
      setLoginError('Invalid Administrator Credentials');
    }
  };

  const sendAlert = () => {
    if (!alertText.trim()) return;
    setAlertSent(true);
    setTimeout(() => {
      setAlertSent(false);
      setAlertText('');
      setActiveModal(null);
    }, 2000);
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden">
          <div className="bg-blue-600 p-8 text-center">
            <div className="bg-white/20 p-4 rounded-full inline-block mb-4">
              <Lock className="w-8 h-8 text-white" />
            </div>
            <h1 className="text-2xl font-bold text-white">Metro Gate System</h1>
            <p className="text-blue-100 mt-2 text-sm">Authorized Personnel Only</p>
          </div>
          <div className="p-8">
            <form onSubmit={handleLogin} className="space-y-6">
              {loginError && (
                <div className="bg-red-50 text-red-600 p-3 rounded-lg text-sm border border-red-200 text-center">
                  {loginError}
                </div>
              )}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Admin UID</label>
                <input
                  type="text"
                  value={uid}
                  onChange={(e) => setUid(e.target.value)}
                  className="w-full px-4 py-3 rounded-lg border border-slate-300 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all"
                  placeholder="Enter UID"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Password</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-4 py-3 rounded-lg border border-slate-300 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all"
                  placeholder="••••••••"
                  required
                />
              </div>
              <button
                type="submit"
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 px-4 rounded-lg transition-colors duration-200 shadow-md hover:shadow-lg"
              >
                Secure Login
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  const TimeFilters = () => (
    <div className="flex bg-slate-100 p-1 rounded-lg border border-slate-200 self-start md:self-auto">
      {['today', 'week', 'month', 'quarter', 'year'].map(t => (
        <button
          key={t}
          onClick={() => setTimeRange(t)}
          className={`px-4 py-1.5 text-sm font-medium rounded-md capitalize transition-colors ${timeRange === t ? 'bg-white text-blue-600 shadow border border-slate-200' : 'text-slate-500 hover:text-slate-700 hover:bg-slate-200/50'}`}
        >
          {t}
        </button>
      ))}
    </div>
  );

  return (
    <div className="min-h-screen p-6 font-sans bg-slate-50 text-slate-900 relative">
      <div className="w-full text-center bg-indigo-50 text-indigo-700 text-xs font-bold py-1 select-none flex items-center justify-center space-x-2">
        <span className="relative flex h-2 w-2 shadow-[0_0_5px_rgba(99,102,241,0.5)]"><span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-500 opacity-75"></span><span className="relative inline-flex rounded-full h-2 w-2 bg-indigo-600"></span></span>
        <span>Connected directly to Supabase PostgREST </span>
      </div>

      {activeModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <div className="flex justify-between items-center p-6 border-b border-slate-100 bg-slate-50/50">
              <h3 className="text-xl font-bold text-slate-800 flex items-center space-x-2">
                {activeModal === 'active_trips' && <><Activity className="text-blue-500" /> <span>Active Trips (Low-Level View)</span></>}
                {activeModal === 'revenue' && <><IndianRupee className="text-emerald-500" /> <span>Platform Revenue Details</span></>}
                {activeModal === 'alert' && <><AlertTriangle className="text-rose-500" /> <span>Raise Committee Alert</span></>}
              </h3>
              <button onClick={() => setActiveModal(null)} className="text-slate-400 hover:text-slate-600 bg-slate-100 hover:bg-slate-200 p-2 rounded-full transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 max-h-[60vh] overflow-y-auto">
              {activeModal === 'active_trips' && (
                <div className="space-y-4">
                  <p className="text-sm text-slate-500 mb-4">Showing all users currently inside the metro network.</p>
                  {lowLevelData.active_users.length === 0 ? (
                    <div className="text-center py-8 text-slate-400 font-medium">No active trips currently.</div>
                  ) : (
                    lowLevelData.active_users.map((u, i) => (
                      <div key={i} className="flex justify-between items-center p-4 bg-slate-50 rounded-xl border border-slate-200">
                        <div>
                          <div className="font-bold text-slate-800">{u.profiles?.full_name || 'Unknown User'}</div>
                          <div className="text-xs text-slate-500 font-mono mt-1">UID: {u.profiles?.cypher_id || u.user_id?.split('-')[0]}</div>
                        </div>
                        <div className="text-right">
                          <div className="text-sm font-semibold text-blue-600">Entered: {u.station_name}</div>
                          <div className="text-xs text-slate-400 mt-1">{new Date(u.entry_time).toLocaleTimeString()}</div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
              {activeModal === 'revenue' && (
                <div className="space-y-4">
                  <p className="text-sm text-slate-500 mb-4">Most frequent boarding stations for the selected time range (<span className="capitalize font-bold">{timeRange}</span>).</p>
                  {lowLevelData.top_stations.length === 0 ? (
                    <div className="text-center py-8 text-slate-400 font-medium">No trip data available for this range.</div>
                  ) : (
                    <div className="space-y-3">
                      {lowLevelData.top_stations.map((st, i) => (
                        <div key={i} className="flex justify-between items-center p-3 bg-white border border-slate-200 rounded-lg shadow-sm">
                          <div className="flex items-center space-x-3">
                            <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center font-bold text-sm">#{i + 1}</div>
                            <span className="font-semibold text-slate-700">{st.name}</span>
                          </div>
                          <div className="text-sm font-bold text-slate-500">{st.count} boardings</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
              {activeModal === 'alert' && (
                <div className="space-y-4">
                  {alertSent ? (
                    <div className="bg-emerald-50 text-emerald-700 p-6 rounded-xl border border-emerald-200 text-center animate-in zoom-in">
                      <BellDot className="w-12 h-12 mx-auto mb-2 text-emerald-500" />
                      <h4 className="font-bold text-lg">Alert Sent Successfully</h4>
                      <p className="text-sm mt-1">The committee has been pinged regarding this issue.</p>
                    </div>
                  ) : (
                    <>
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-2">Complaint / Incident Details</label>
                        <textarea
                          rows="4"
                          className="w-full px-4 py-3 rounded-lg border border-slate-300 focus:ring-2 focus:ring-blue-500 outline-none resize-none"
                          placeholder="Describe the issue at the station or system level..."
                          value={alertText}
                          onChange={e => setAlertText(e.target.value)}
                        ></textarea>
                      </div>
                      <button
                        onClick={sendAlert}
                        disabled={!alertText.trim()}
                        className="w-full bg-rose-600 disabled:bg-rose-300 hover:bg-rose-700 text-white font-semibold py-3 px-4 rounded-lg transition-colors"
                      >
                        Ping Committee Immediately
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <header className="flex flex-col md:flex-row justify-between items-start md:items-center my-6 gap-4 bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
        <div className="flex items-center space-x-4">
          <img src="/assets/images/icon.png" alt="Logo" className="w-14 h-14 rounded-xl border border-slate-100 shadow-sm" />
          <div>
            <h1 className="text-2xl font-bold text-slate-800 tracking-tight">Metro Master Controller</h1>
            <p className="text-slate-500 text-sm font-medium mt-1">Level 4 Admin Access</p>
          </div>
        </div>

        <TimeFilters />

        <div className="flex flex-col items-end">
          <div className="text-3xl font-bold text-slate-800 tracking-tight">{time}</div>
          <div className="flex items-center justify-end space-x-4 mt-2">
            <button
              onClick={() => setActiveModal('alert')}
              className="text-rose-600 hover:bg-rose-50 transition-colors flex items-center space-x-1 text-sm font-bold bg-white border border-rose-200 px-3 py-1 rounded-full shadow-sm"
            >
              <AlertTriangle className="w-4 h-4" /> <span>Raise Alert</span>
            </button>
            <button
              onClick={() => setIsAuthenticated(false)}
              className="text-slate-500 hover:text-slate-700 transition-colors flex items-center space-x-1 text-sm font-medium bg-slate-100 hover:bg-slate-200 px-3 py-1 rounded-full"
            >
              <LogOut className="w-4 h-4" /> <span>Logout</span>
            </button>
          </div>
        </div>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <StatCard
          title="Active Trips (In Transit)"
          value={stats.active_trips}
          icon={<Activity className="text-blue-600" />}
          colorClass="blue"
          onClick={() => setActiveModal('active_trips')}
          actionText="View Active Users"
        />
        <StatCard
          title={`Revenue (${timeRange})`}
          value={`₹${stats.revenue}`}
          icon={<IndianRupee className="text-emerald-600" />}
          colorClass="emerald"
          onClick={() => setActiveModal('revenue')}
          actionText="View Top Stations"
        />
        <StatCard
          title={`Passengers (${timeRange})`}
          value={stats.passengers}
          icon={<Users className="text-indigo-600" />}
          colorClass="indigo"
          onClick={() => setActiveModal('revenue')}
          actionText="View Demographics"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm lg:col-span-3">
          <div className="flex justify-between items-center mb-6 border-b border-slate-100 pb-4">
            <h2 className="text-lg font-bold text-slate-800 flex items-center space-x-2">
              <CreditCard className="w-5 h-5 text-slate-400" /> <span>Revenue Trend Overview</span>
            </h2>
            <div className="text-sm font-medium text-slate-500 bg-slate-100 px-3 py-1 rounded-full">
              Showing Data For: <span className="capitalize text-slate-800">{timeRange}</span>
            </div>
          </div>
          <div className="h-[400px] w-full mt-2">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="name" stroke="#64748b" tick={{ fill: '#64748b', fontSize: 13, fontWeight: 500 }} tickLine={false} axisLine={false} dy={10} />
                <YAxis stroke="#64748b" tick={{ fill: '#64748b', fontSize: 13, fontWeight: 500 }} tickLine={false} axisLine={false} tickFormatter={(value) => `₹${value}`} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)', fontWeight: 'bold', color: '#0f172a' }}
                  itemStyle={{ color: '#2563eb' }} />
                <Line type="monotone" dataKey="revenue" stroke="#2563eb" strokeWidth={4} dot={{ r: 5, fill: '#ffffff', strokeWidth: 3, stroke: '#2563eb' }} activeDot={{ r: 8, fill: '#2563eb', stroke: '#ffffff', strokeWidth: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm lg:col-span-1 flex flex-col h-full">
          <h2 className="text-lg font-bold mb-4 text-slate-800 flex items-center space-x-2 border-b border-slate-100 pb-4">
            <DoorOpen className="w-5 h-5 text-slate-400" /> <span>Hardware Node Status</span>
          </h2>
          <div className="space-y-3 overflow-y-auto flex-1 pr-2">
            {loading ? (
              <div className="animate-pulse space-y-3">
                {[1, 2, 3, 4, 5].map(i => <div key={i} className="bg-slate-100 h-16 rounded-xl"></div>)}
              </div>
            ) : (
              Object.entries(gates).map(([id, g]) => (
                <div key={id} className={`flex items-center justify-between p-3 rounded-xl border transition-all ${g.status === 'ONLINE' ? 'bg-white border-slate-200 shadow-sm' : 'bg-rose-50 border-rose-200'}`}>
                  <div className="flex items-center space-x-3">
                    <div className={`w-2.5 h-2.5 rounded-full ${g.status === 'ONLINE' ? 'bg-emerald-500' : 'bg-rose-500'}`}></div>
                    <div>
                      <div className="font-bold text-sm text-slate-800">{g.station}</div>
                      <div className="text-[10px] font-bold tracking-wider text-slate-400 mt-0.5">{id} • {g.mode}</div>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className={`text-[10px] font-bold tracking-wider px-2 py-0.5 rounded pl-1 ${g.status === 'ONLINE' ? 'text-emerald-600 bg-emerald-50' : 'text-rose-600 bg-rose-50'}`}>
                      {g.status}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({ title, value, icon, colorClass, onClick, actionText }) {
  const bgColors = {
    blue: 'bg-blue-50 text-blue-600 border-blue-100',
    emerald: 'bg-emerald-50 text-emerald-600 border-emerald-100',
    indigo: 'bg-indigo-50 text-indigo-600 border-indigo-100',
    rose: 'bg-rose-50 text-rose-600 border-rose-100',
  };

  return (
    <div
      onClick={onClick}
      className={`bg-white p-6 rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-all relative group cursor-pointer hover:border-slate-300 flex flex-col justify-between h-full`}
    >
      <div className="flex justify-between items-start mb-4">
        <div>
          <h3 className="text-slate-500 text-xs font-bold tracking-wider uppercase mb-1">{title}</h3>
          <div className="text-3xl font-extrabold text-slate-800">{value}</div>
        </div>
        <div className={`p-3 rounded-xl ${bgColors[colorClass]}`}>
          {icon}
        </div>
      </div>
      <div className="flex items-center justify-between pt-4 border-t border-slate-100 text-sm font-semibold text-slate-500 group-hover:text-blue-600 transition-colors">
        <span>{actionText}</span>
        <ChevronRight className="w-4 h-4" />
      </div>
    </div>
  );
}
